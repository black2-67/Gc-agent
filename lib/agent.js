// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const config = require('../config');
const settings = require('./settings');
const memory = require('./memory');
const { num, botIds, isOwner } = require('./utils');
const { handleAction } = require('./actions');
const { handleFeature } = require('./features');

const FAIL = 'Sorry bro, abhi jawab nahi aa raha, thodi der baad phir tag karo 🌚';
const lastUse = new Map(); // member -> time
const usage = new Map();   // group -> reply times
const sleep = ms => new Promise(r => setTimeout(r, ms));

function used(jid) {
  const list = (usage.get(jid) || []).filter(t => Date.now() - t < 3600_000);
  usage.set(jid, list);
  return list;
}

async function askAI(jid, name, text, apiKey = config.apiKey, baseUrl = config.baseUrl, model = config.model) {
  const messages = [{ role: 'system', content: `${settings.personality()}\n\n${config.rules}` }];
  for (const m of memory.get(jid)) {
    messages.push({ role: 'user', content: `${m.name}: ${m.q}` }, { role: 'assistant', content: m.a });
  }
  messages.push({ role: 'user', content: `${name}: ${text.slice(0, 2000)}` });
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_tokens: 1200 }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const out = (await res.json()).choices?.[0]?.message?.content?.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!out) throw new Error('API returned an empty answer');
  return out;
}

// Free fallback (no key): used when the main AI key hits its daily limit
async function askFreeAI(name, text) {
  const prompt = `${settings.personality()}\n\n${name}: ${text.slice(0, 1000)}\nAXO-VENOM:`;
  const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`, {
    signal: AbortSignal.timeout(45_000),
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) throw new Error(`Free AI ${res.status}`);
  const out = (await res.text()).trim();
  if (!out) throw new Error('Free AI returned an empty answer');
  return out;
}

function split(text, size = 1500) {
  const parts = [];
  while (text.length > size) {
    let cut = Math.max(text.lastIndexOf('\n', size), text.lastIndexOf(' ', size));
    if (cut < size / 2) cut = size;
    parts.push(text.slice(0, cut));
    text = text.slice(cut).trim();
  }
  return [...parts, text];
}

async function handleAgent(sock, msg, text, context) {
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant;
  const mine = botIds(sock);
  const tagged = (context?.mentionedJid || []).some(j => mine.includes(num(j)));
  const quoted = Boolean(context?.quotedMessage) && mine.includes(num(context.participant));
  if (!tagged && !quoted) return;
  if (!settings.isOn(jid)) return;

  const owner = await isOwner(sock, msg.key);
  let question = text;
  for (const id of mine) question = question.replaceAll(`@${id}`, '');
  question = question.trim();
  const name = msg.pushName || 'Member';

  // Admin actions work even without an AI key
  const actionReply = await handleAction(sock, msg, question, context, owner);
  if (actionReply !== null) {
    if (actionReply) {
      await sock.sendMessage(jid, { text: `@${num(sender)} ${actionReply}`, mentions: [sender] }, { quoted: msg });
    }
    console.log(`[${new Date().toISOString()}] action | ${name} | ${question.slice(0, 120)}`);
    return;
  }
  if (!config.apiKey) {
    // photo/sticker/voice/quiz/reminder/birthday work without an AI key
    await handleFeature(sock, msg, question, context, owner);
    return;
  }
  const who = `${jid}|${sender}`;
  if (!owner) {
    if (Date.now() - (lastUse.get(who) || 0) < config.cooldown * 1000) return console.log('Cooldown:', num(sender));
    if (used(jid).length >= config.hourlyLimit) return console.log('Hourly limit:', jid);
  }
  lastUse.set(who, Date.now());
  used(jid).push(Date.now());

  if (await handleFeature(sock, msg, question, context, owner)) return;

  await sock.sendPresenceUpdate('composing', jid);
  const wait = sleep(1000 + Math.random() * 2000);
  let answer = 'Ji bolo, kya help chahiye? / What do you need? 🌚';
  if (question) {
    try {
      answer = null;
      for (const key of config.apiKeys) {
        try { answer = await askAI(jid, name, question, key); break; }
        catch (e1) { console.error('AI key failed, trying next:', e1.message); }
      }
      if (!answer && config.apiKey2) {
        try { answer = await askAI(jid, name, question, config.apiKey2, config.baseUrl2, config.model2); }
        catch (e2) { console.error('Second provider failed:', e2.message); }
      }
      if (!answer) answer = await askFreeAI(name, question);
      memory.add(jid, name, question, answer);
    } catch (e) {
      console.error('AI error:', e.message);
      answer = FAIL;
    }
  }
  await wait;

  const parts = split(answer);
  for (let i = 0; i < parts.length; i++) {
    const content = i ? { text: parts[i] } : { text: `@${num(sender)} ${parts[i]}`, mentions: [sender] };
    await sock.sendMessage(jid, content, i ? {} : { quoted: msg });
  }
  await sock.sendPresenceUpdate('paused', jid);

  const group = await sock.groupMetadata(jid).then(g => g.subject).catch(() => jid);
  console.log(`[${new Date().toISOString()}] ${group} | ${name} | Q: ${question.slice(0, 200)} | reply ${answer.length} chars`);
}

module.exports = { handleAgent, used };
