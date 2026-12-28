// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const config = require('../config');

// "92300...:12@s.whatsapp.net" -> "92300..."
const num = jid => (jid || '').split('@')[0].split(':')[0];

// The bot has two identities in WhatsApp: phone number and LID
const botIds = sock => [sock.user?.id, sock.user?.lid].filter(Boolean).map(num);

async function isOwner(sock, key) {
  const ids = [key.participant, key.participantAlt];
  if (key.participant?.endsWith('@lid')) {
    ids.push(await sock.signalRepository?.lidMapping?.getPNForLID(key.participant).catch(() => null));
  }
  return ids.some(id => id && !id.endsWith('@lid') && config.owners.includes(num(id)));
}

async function isAdmin(sock, jid, sender) {
  const { participants } = await sock.groupMetadata(jid);
  return participants.some(p => p.admin && [p.id, p.lid, p.phoneNumber].some(i => i && num(i) === num(sender)));
}

module.exports = { num, botIds, isOwner, isAdmin };
