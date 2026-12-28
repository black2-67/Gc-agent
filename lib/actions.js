// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
// Natural-language admin actions: tag the bot and say it in your own words.
const { num, isAdmin } = require('./utils');

const CLOSE = /\b(gc|group|chat)\b.*\b(off|band|close|lock|chup)\b|\b(off|band|close|lock)\b.*\b(gc|group|chat)\b|sab ko chup|only admin|admins? only/i;
const OPEN = /\b(gc|group|chat)\b.*\b(on|khol|open|unlock|chalao)\b|\b(on|khol|open|unlock)\b.*\b(gc|group|chat)\b|sab ko bolne|sab message kar/i;
const TAGALL = /sab ko tag|tag ?all|everyone ko tag|sab ko bula/i;
const SETDP = /\b(dp|photo|tasveer|picture|profile pic)\b.*\b(laga|lagao|set|change|badal|karo|kar do)\b|\b(laga|set|change|badal)\b.*\b(dp|photo|tasveer|picture)\b/i;
const SETNAME = /(?:gc|group|chat) ka naam\s+(.+?)\s*(?:kar do|karo|rakh do|rakho|set karo|change karo)?$/i;
const SETDESC = /(?:gc|group|chat) ki description\s+(.+?)\s*(?:kar do|karo|rakh do|rakho|set karo|change karo)?$/i;

function detect(text) {
  const t = text.trim();
  let m;
  if (SETNAME.test(t) && (m = t.match(SETNAME)) && m[1]) return { action: 'setname', value: m[1].trim() };
  if (SETDESC.test(t) && (m = t.match(SETDESC)) && m[1]) return { action: 'setdesc', value: m[1].trim() };
  if (SETDP.test(t)) return { action: 'setdp' };
  if (TAGALL.test(t)) {
    const note = t.replace(/.*?(sab ko tag karke|tag ?all|everyone ko tag karke|sab ko bula kar)\s*(bolo|batao|kaho)?\s*/i, '').trim();
    return { action: 'tagall', value: note };
  }
  if (CLOSE.test(t)) return { action: 'close' };
  if (OPEN.test(t)) return { action: 'open' };
  return null;
}

async function botIsAdmin(sock, jid) {
  const { participants } = await sock.groupMetadata(jid);
  const mine = [sock.user?.id, sock.user?.lid].filter(Boolean).map(num);
  return participants.some(p => p.admin && [p.id, p.lid, p.phoneNumber].some(i => i && mine.includes(num(i))));
}

async function quotedImage(sock, msg, context) {
  const quoted = context?.quotedMessage;
  const img = quoted?.imageMessage || msg.message?.imageMessage;
  if (!img) return null;
  const fake = { key: msg.key, message: { imageMessage: img } };
  return sock.downloadMedia(fake, 'buffer', {});
}

// Returns a reply string if an action was handled, or null to fall through to AI chat.
async function handleAction(sock, msg, text, context, owner) {
  const found = detect(text);
  if (!found) return null;
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant;

  const allowed = owner || await isAdmin(sock, jid, sender).catch(() => false);
  if (!allowed) return 'Sorry bro, ye admin wala kaam sirf owner ya GC admin ke kehne par hota hai 🌚';
  if (!await botIsAdmin(sock, jid).catch(() => false)) {
    return 'Bro, mujhe is GC me admin banao, phir ye kaam kar sakoon ga 🌚';
  }

  try {
    switch (found.action) {
      case 'close':
        await sock.groupSettingUpdate(jid, 'announcement');
        return 'Ho gaya bhai, GC off kar diya 🔒 Ab sirf admins message kar sakte hain.';
      case 'open':
        await sock.groupSettingUpdate(jid, 'not_announcement');
        return 'Ho gaya bhai, GC on kar diya 🔓 Ab sab message kar sakte hain.';
      case 'setname':
        await sock.groupUpdateSubject(jid, found.value.slice(0, 100));
        return `Ho gaya bhai, GC ka naam "${found.value.slice(0, 100)}" kar diya 🌚`;
      case 'setdesc':
        await sock.groupUpdateDescription(jid, found.value.slice(0, 512));
        return 'Ho gaya bhai, GC ki description badal di 🌚';
      case 'setdp': {
        const buf = await quotedImage(sock, msg, context);
        if (!buf) return 'Bro, photo bhej kar us par reply/tag karo, ya photo ke caption me mujhe tag karke bolo DP laga do 🌚';
        await sock.updateProfilePicture(jid, buf);
        return 'Ho gaya bhai, GC ki DP laga di 📸🌚';
      }
      case 'tagall': {
        const { participants } = await sock.groupMetadata(jid);
        const mentions = participants.map(p => p.id);
        const note = found.value || 'Sab suno bhaiyo 📢';
        await sock.sendMessage(jid, { text: `📢 ${note}\n\n${mentions.map(id => `@${num(id)}`).join(' ')}`, mentions }, { quoted: msg });
        return ''; // announcement already sent
      }
    }
  } catch (e) {
    console.error('Action error:', found.action, e.message);
    return 'Sorry bro, ye kaam nahi ho saka. Shayad main admin nahi hoon ya WhatsApp ne rok diya 🌚';
  }
  return null;
}

module.exports = { handleAction, detect };
