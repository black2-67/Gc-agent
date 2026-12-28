// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const { data, save } = require('./store')('settings.json');
const config = require('../config');
data.groups ||= {};

module.exports = {
  isOn: jid => data.groups[jid] ?? config.defaultOn,
  setOn(jid, on) { data.groups[jid] = on; save(); },
  personality: () => data.personality || config.personality,
  setPersonality(text) { data.personality = text; save(); },
};
