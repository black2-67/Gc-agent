// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
// Extra features: welcome, anti-link, anti-spam, bad-words, photo, sticker,
// voice reply, quiz, reminders, birthdays.
const { data, save } = require('./store')('features.json');
const { num, isOwner, isAdmin } = require('./utils');
data.groups ||= {};      // jid -> {welcome, antilink, antispam, badwords}
data.reminders ||= [];   // {jid, sender, text, at}
data.birthdays ||= {};   // jid|sender -> {name, day, month, wishedYear}
data.scores ||= {};      // jid|sender -> points
const spam = new Map();  // jid|sender -> [{text, at}]
const quizzes = new Map(); // jid -> {q, answers, at}

const DEFAULTS = { welcome: true, antilink: true, antispam: true, badwords: true };
const settingsFor = jid => ({ ...DEFAULTS, ...(data.groups[jid] || {}) });
function setFeature(jid, key, on) {
  data.groups[jid] = { ...settingsFor(jid), [key]: on };
  save();
}

const LINK = /(https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me\/|t\.me\/|\b[a-z0-9-]+\.(com|net|org|io|xyz|app|link)\b)/i;
const BAD = /\b(bc|mc|bhenchod|madarchod|chutiya|harami|kutta|kamina|lanat|fuck|shit|bitch)\b/i;

const QUESTIONS = [
  { q: 'Pakistan ka darul hukumat kya hai?', a: ['islamabad'] },
  { q: 'Messi kis mulk se hai?', a: ['argentina'] },
  { q: '2 + 2 x 2 = ?', a: ['6'] },
  { q: 'Duniya ka sab se bara janwar konsa hai?', a: ['blue whale', 'whale'] },
  { q: 'Cricket me ek over me kitni balls hoti hain?', a: ['6', 'chhe', 'che'] },
  { q: 'Suraj kis taraf se nikalta hai?', a: ['mashriq', 'east', 'purab'] },
  { q: 'Pakistan kab azad hua? (saal batao)', a: ['1947'] },
  { q: 'Ek saal me kitne din hote hain?', a: ['365'] },
];

// ---- moderation: returns true if message was handled/deleted ----
async function moderate(sock, msg, text) {
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant;
  const s = settingsFor(jid);
  const owner = await isOwner(sock, msg.key).catch(() => false);
  const admin = owner || await isAdmin(sock, jid, sender).catch(() => false);

  // quiz answer check (everyone)
  const quiz = quizzes.get(jid);
  if (quiz && Date.now() - quiz.at < 120_000) {
    const ans = text.trim().toLowerCase();
    if (quiz.a.some(a => ans === a || ans.includes(a))) {
      quizzes.delete(jid);
      const key = `${jid}|${sender}`;
      data.scores[key] = (data.scores[key] || 0) + 10;
      save();
      await sock.sendMessage(jid, {
        text: `🎉 Sahi jawab @${num(sender)}! +10 points. Total: ${data.scores[key]} points 🌚`,
        mentions: [sender],
      }, { quoted: msg });
      return true;
    }
  }
  if (admin) return false;

  const warn = async why => {
    await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
    await sock.sendMessage(jid, {
      text: `⚠️ @${num(sender)} ${why} — message delete kar diya. GC ke rules follow karo 🌚`,
      mentions: [sender],
    });
    return true;
  };

  if (s.antilink && LINK.test(text)) return warn('link bhejna mana hai');
  if (s.badwords && BAD.test(text)) return warn('gaali wala lafz mana hai');
  if (s.antispam) {
    const key = `${jid}|${sender}`;
    const now = Date.now();
    const list = (spam.get(key) || []).filter(x => now - x.at < 60_000);
    list.push({ text: text.toLowerCase(), at: now });
    spam.set(key, list);
    const same = list.filter(x => x.text === text.toLowerCase()).length;
    if (same >= 4 || list.length >= 12) {
      spam.set(key, []);
      return warn('spam mana hai');
    }
  }
  return false;
}

// ---- welcome / goodbye ----
async function onParticipants(sock, { id, participants, action }) {
  const s = settingsFor(id);
  if (!s.welcome) return;
  const meta = await sock.groupMetadata(id).catch(() => null);
  const name = meta?.subject || 'GC';
  for (const p of participants) {
    const jid = typeof p === 'string' ? p : p.id;
    if (!jid || num(jid) === num(sock.user?.id)) continue;
    if (action === 'add') {
      await sock.sendMessage(id, {
        text: `Assalam o Alaikum @${num(jid)} 🌚\n*${name}* me khush amdeed!\nRules: izzat se baat karo, link aur spam mana hai.\nMujhe tag karke kuch bhi pooch sakte ho — main AXO-VENOM hoon, THE-BOOGYMAN ka bot.`,
        mentions: [jid],
      }).catch(() => {});
    } else if (action === 'remove') {
      await sock.sendMessage(id, { text: `@${num(jid)} GC chor gaya. Allah Hafiz 🌚`, mentions: [jid] }).catch(() => {});
    }
  }
}

// ---- natural feature actions (any member unless noted) ----
const IMG = /(?:photo|tasveer|image|pic)\s+(?:banao|bnao|bana do|bna do|bana|bna|banado|bnado)|(?:banao|bnao|bana do|bna do)\s+(?:ek\s+)?(?:photo|tasveer|image)/i;
const STICKER = /sticker\s+(?:banao|bnao|bana do|bna do|bana|bna|banado|bnado)/i;
const VOICE = /voice\s+(?:me|mein)\s+(?:bolo|batao|jawab)|voice note/i;
const QUIZ = /quiz\s+(?:shuru|start|khelo|khelte)|sawal\s+poocho|next question|agla sawal|aur sawal/i;
const SCORE = /mere points|mera score|points batao/i;
const REMIND = /yaad\s+dilana|reminder\s+laga/i;
const BIRTHDAY = /meri birthday\s+(\d{1,2})\s+([a-z]+)/i;
const MONTHS = { january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5, june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9, october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12 };
const TOGGLE = /(welcome|anti ?link|anti ?spam|bad ?words?|gaali filter)\s+(on|off|band|chalu|khol)/i;

async function fetchBuf(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000), headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function handleFeature(sock, msg, text, context, owner) {
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant;
  const reply = (t, extra = {}) => sock.sendMessage(jid, { text: `@${num(sender)} ${t}`, mentions: [sender], ...extra }, { quoted: msg });
  let m;

  if ((m = text.match(TOGGLE))) {
    const admin = owner || await isAdmin(sock, jid, sender).catch(() => false);
    if (!admin) { await reply('Ye setting sirf owner ya admin badal sakta hai 🌚'); return true; }
    const key = m[1].toLowerCase().replace(/\s/g, '');
    const map = { welcome: 'welcome', antilink: 'antilink', antispam: 'antispam', badword: 'badwords', badwords: 'badwords', gaalifilter: 'badwords' };
    const on = /on|chalu|khol/i.test(m[2]);
    setFeature(jid, map[key], on);
    await reply(`${m[1]} ${on ? 'ON' : 'OFF'} kar diya 🌚`);
    return true;
  }

  if (IMG.test(text)) {
    const prompt = text.replace(IMG, '').replace(/ki photo|photo/gi, '').trim() || 'a white wolf with a sword, dark royal style';
    await reply('Photo bana raha hoon, thoda wait karo 🎨');
    try {
      const buf = await fetchBuf(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`);
      await sock.sendMessage(jid, { image: buf, caption: `🎨 ${prompt}\nMade by THE-BOOGYMAN - SPONS BY DSP-AZHAN` }, { quoted: msg });
    } catch (e) {
      console.error('Image error:', e.message);
      await reply('Sorry bro, photo nahi ban saki, thodi der baad phir bolo 🌚');
    }
    return true;
  }

  if (STICKER.test(text)) {
    const quoted = context?.quotedMessage;
    const img = quoted?.imageMessage || msg.message?.imageMessage;
    if (!img) { await reply('Bro, photo bhej kar us par reply karke bolo "sticker banao" 🌚'); return true; }
    try {
      const sharp = require('sharp');
      const raw = await sock.downloadMedia({ key: msg.key, message: { imageMessage: img } }, 'buffer', {});
      const webp = await sharp(raw).resize(512, 512, { fit: 'inside' }).webp().toBuffer();
      await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
    } catch (e) {
      console.error('Sticker error:', e.message);
      await reply('Sorry bro, sticker nahi ban saka 🌚');
    }
    return true;
  }

  if (VOICE.test(text)) {
    const say = text.replace(VOICE, '').replace(/^(bolo|batao)\s*/i, '').trim() || 'Assalam o Alaikum, main AXO VENOM hoon, THE BOOGYMAN ka bot';
    try {
      const buf = await fetchBuf(`https://translate.google.com/translate_tts?ie=UTF-8&tl=ur&client=tw-ob&q=${encodeURIComponent(say.slice(0, 180))}`);
      await sock.sendMessage(jid, { audio: buf, mimetype: 'audio/mpeg', ptt: true }, { quoted: msg });
    } catch (e) {
      console.error('Voice error:', e.message);
      await reply('Sorry bro, voice note nahi ban saka 🌚');
    }
    return true;
  }

  if (QUIZ.test(text)) {
    const item = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    quizzes.set(jid, { ...item, at: Date.now() });
    await sock.sendMessage(jid, { text: `🧠 *Quiz time!*\n${item.q}\n\nPehla sahi jawab dene wale ko 10 points. 2 minute hain!` });
    return true;
  }

  if (SCORE.test(text)) {
    await reply(`tumhare points: ${data.scores[`${jid}|${sender}`] || 0} 🌚`);
    return true;
  }

  if (REMIND.test(text)) {
    const mins = text.match(/(\d+)\s*(minute|min|ghante|ghanta|hour)/i);
    const note = text.replace(/.*yaad\s+dilana\s*(ke|k|hai)?\s*/i, '').replace(/reminder\s+laga\s*(do)?\s*/i, '').trim() || 'yaad dilaya hai';
    let at = null;
    if (mins) at = Date.now() + Number(mins[1]) * (/ghant|hour/i.test(mins[2]) ? 3600_000 : 60_000);
    else if (/kal/i.test(text)) at = Date.now() + 24 * 3600_000;
    if (!at) { await reply('Bro, time bhi batao, jaisay "10 minute baad yaad dilana ke namaz parhni hai" 🌚'); return true; }
    data.reminders.push({ jid, sender, text: note, at });
    save();
    await reply(`Theek hai, yaad dila doon ga: "${note}" ⏰`);
    return true;
  }

  if ((m = text.match(BIRTHDAY))) {
    const month = MONTHS[m[2].toLowerCase()];
    if (!month) { await reply('Bro, mahina English me likho, jaisay "meri birthday 5 January hai" 🌚'); return true; }
    data.birthdays[`${jid}|${sender}`] = { name: msg.pushName || 'Member', day: Number(m[1]), month, wishedYear: 0 };
    save();
    await reply(`Note kar liya 🎂 ${m[1]} ${m[2]} ko wish karoon ga!`);
    return true;
  }

  return false;
}

// ---- timers: reminders + birthdays ----
function startTimers(sockRef) {
  setInterval(async () => {
    const sock = sockRef();
    if (!sock?.user) return;
    const now = Date.now();
    const due = data.reminders.filter(r => r.at <= now);
    if (due.length) {
      data.reminders = data.reminders.filter(r => r.at > now);
      save();
      for (const r of due) {
        await sock.sendMessage(r.jid, {
          text: `⏰ @${num(r.sender)} yaad dilaya hai: ${r.text} 🌚`,
          mentions: [r.sender],
        }).catch(() => {});
      }
    }
    const pk = new Date(now + 5 * 3600_000); // Asia/Karachi
    if (pk.getUTCHours() === 9) {
      for (const [key, b] of Object.entries(data.birthdays)) {
        if (b.day === pk.getUTCDate() && b.month === pk.getUTCMonth() + 1 && b.wishedYear !== pk.getUTCFullYear()) {
          b.wishedYear = pk.getUTCFullYear();
          save();
          const [jid, sender] = key.split('|');
          await sock.sendMessage(jid, {
            text: `🎂🎉 Happy Birthday @${num(sender)}! Allah tumhe lambi aur khushiyon bhari zindagi de. — AXO-VENOM 🌚`,
            mentions: [sender],
          }).catch(() => {});
        }
      }
    }
  }, 30_000);
}

module.exports = { moderate, onParticipants, handleFeature, startTimers, settingsFor };
