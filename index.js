// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const fs = require('fs');
const path = require('path');
const express = require('express');
const pino = require('pino');
const config = require('./config');
const { handleAgent } = require('./lib/agent');
const { handleCommand } = require('./lib/commands');
const { moderate, onParticipants, startTimers } = require('./lib/features');

let sock, status = 'starting', ready = false, lastPair = 0;

function clearSession() {
  fs.rmSync(config.sessionDir, { recursive: true, force: true });
}

async function startBot() {
  const baileys = await import('@whiskeysockets/baileys');
  const { state, saveCreds } = await baileys.useMultiFileAuthState(config.sessionDir);
  const logger = pino({ level: 'silent' });
  const sent = new Map(); // lets WhatsApp re-request a message that failed to decrypt

  sock = baileys.default({
    auth: { creds: state.creds, keys: baileys.makeCacheableSignalKeyStore(state.keys, logger) },
    logger,
    browser: baileys.Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    getMessage: async key => sent.get(key.id),
  });
  const current = sock;
  current.downloadMedia = baileys.downloadMediaMessage;
  const send = current.sendMessage.bind(current);
  current.sendMessage = async (...args) => {
    const m = await send(...args);
    if (m) sent.set(m.key.id, m.message);
    if (sent.size > 200) sent.delete(sent.keys().next().value);
    return m;
  };

  current.ev.on('creds.update', saveCreds);

  current.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    // "qr" only tells us the socket is ready for a pairing code. No QR is shown.
    if (qr) { ready = true; status = 'waiting for pairing'; }
    if (connection === 'open') { status = 'connected'; console.log('Bot is live'); }
    if (connection === 'close') {
      ready = false;
      const code = lastDisconnect?.error?.output?.statusCode;
      console.log('Disconnected, code:', code);
      if (code === baileys.DisconnectReason.loggedOut) {
        clearSession();
        console.log('Logged out. Session cleared, pair again.');
      }
      status = 'reconnecting';
      setTimeout(boot, code === baileys.DisconnectReason.restartRequired ? 500 : 3000);
    }
  });

  current.ev.on('group-participants.update', ev => {
    onParticipants(current, ev).catch(e => console.error('Welcome error:', e.message));
  });

  current.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      try {
        const jid = msg.key.remoteJid;
        if (!jid?.endsWith('@g.us') || msg.key.fromMe || !msg.message) continue;
        if (Date.now() / 1000 - Number(msg.messageTimestamp) > 120) continue; // skip old messages
        const content = baileys.normalizeMessageContent(msg.message);
        const part = content?.extendedTextMessage || content?.imageMessage || content?.videoMessage;
        const text = (content?.conversation || part?.text || part?.caption || '').trim();
        if (!text) continue;
        // moderation + quiz answers first (not for commands)
        if (!text.startsWith('/') && await moderate(current, msg, text).catch(() => false)) continue;
        // not awaited, so one slow AI reply does not block other groups
        const job = text.startsWith('/') ? handleCommand(current, msg, text) : handleAgent(current, msg, text, part?.contextInfo);
        job.catch(e => console.error('Message error:', e.message));
      } catch (e) {
        console.error('Message error:', e.message);
      }
    }
  });
}

function boot() {
  startBot().catch(e => {
    console.error('Start failed:', e.message);
    setTimeout(boot, 5000);
  });
}

const app = express();
app.use(express.json({ limit: '1kb' }));
app.use(express.static(path.join(__dirname, 'pair-site'), { index: false }));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'pair-site', 'index.html')));
app.get('/api/status', (req, res) => res.json({ status }));

app.post('/api/pair', async (req, res) => {
  const fail = (code, error) => res.status(code).json({ error });
  if (config.pairKey && req.body?.key !== config.pairKey) return fail(403, 'Wrong key. Open the site as /?key=YOUR_PAIR_KEY');
  const number = String(req.body?.number || '').replace(/\D/g, '');
  if (!/^[1-9]\d{9,14}$/.test(number)) return fail(400, 'Enter the number with country code, like 923001234567');
  if (sock?.authState.creds.registered || status === 'connected') return fail(409, 'A number is already paired');
  if (!ready) return fail(503, 'Bot is still starting. Try again in a few seconds');
  if (Date.now() - lastPair < 30_000) return fail(429, 'Wait 30 seconds before asking again');
  lastPair = Date.now();
  try {
    res.json({ code: await sock.requestPairingCode(number) });
  } catch (e) {
    console.error('Pairing error:', e.message);
    fail(500, 'Could not get a code. Try again');
  }
});

app.listen(config.port, '0.0.0.0', () => console.log('Web server on port', config.port));
if (!config.apiKey) console.warn('WARNING: AI_API_KEY is missing. Agent replies are OFF.');
if (!config.pairKey) console.warn('WARNING: PAIR_KEY is empty. Anyone with your URL can pair an unpaired bot.');
boot();
startTimers(() => sock);
