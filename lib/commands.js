// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const config = require('../config');
const settings = require('./settings');
const memory = require('./memory');
const { used } = require('./agent');
const { isOwner, isAdmin } = require('./utils');

const MENU = `*AXO GC Agent*
/agent on - enable (owner/admin)
/agent off - disable (owner/admin)
/agent status - show status
/agent personality <text> - owner only
/agent reset - clear group memory (owner)
/ping - speed and uptime
/menu - this list

Tag me and just say it (owner/admin, bot must be admin):
"bhai gc off kar do" / "gc on kar do"
"ye photo dp laga do" (reply to a photo)
"gc ka naam ... kar do"
""sab ko tag karke bolo ..."
"wolf ki photo banao" / "sticker banao" (photo par reply)
"voice me bolo ..." / "quiz shuru karo" / "mere points"
"10 minute baad yaad dilana ke ..." / "meri birthday 5 January hai"
Welcome, anti-link, anti-spam, gaali filter khud chalte hain.
Band karna ho to bolo: "anti link off""

Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN`;

async function handleCommand(sock, msg, text) {
  const jid = msg.key.remoteJid;
  const reply = t => sock.sendMessage(jid, { text: t }, { quoted: msg });
  const [cmd, sub = '', ...rest] = text.slice(1).split(' ');
  const name = cmd.toLowerCase();

  if (name === 'menu') return reply(MENU);
  if (name === 'ping') {
    const start = Date.now();
    const sent = await reply('Pong...');
    const s = Math.floor(process.uptime());
    return sock.sendMessage(jid, { edit: sent.key, text: `Pong! ${Date.now() - start} ms\nUptime: ${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m ${s % 60}s` });
  }
  if (name !== 'agent') return;

  const action = sub.trim().toLowerCase();
  if (action === 'status') {
    return reply(`Agent: ${settings.isOn(jid) ? 'ON' : 'OFF'}${config.apiKey ? '' : ' (AI key missing)'}\nReplies this hour: ${used(jid).length}/${config.hourlyLimit}\nCooldown: ${config.cooldown}s\nModel: ${config.model}`);
  }
  if (!['on', 'off', 'personality', 'reset'].includes(action)) return reply(MENU);

  const owner = await isOwner(sock, msg.key);
  if (action === 'on' || action === 'off') {
    if (!owner && !(await isAdmin(sock, jid, msg.key.participant))) return reply('Sirf owner ya group admin ye kar sakta hai.');
    settings.setOn(jid, action === 'on');
    return reply(`Agent ${action.toUpperCase()} ho gaya ✅`);
  }
  if (!owner) return reply('Ye sirf owner ke liye hai.');
  if (action === 'reset') { memory.clear(jid); return reply('Is group ki memory clear ✅'); }
  const value = rest.join(' ').trim();
  if (!value) return reply('Likho: /agent personality <text>');
  settings.setPersonality(value.slice(0, 2000));
  return reply('Personality save ho gayi ✅ (all groups)');
}

module.exports = { handleCommand };
