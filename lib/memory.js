// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const { data, save } = require('./store')('memory.json');

module.exports = {
  get: jid => data[jid] || [],
  add(jid, name, q, a) {
    const list = [...(data[jid] || []), { name, q: q.slice(0, 500), a: a.slice(0, 500) }].slice(-10);
    delete data[jid];
    data[jid] = list;
    const keys = Object.keys(data);
    if (keys.length > 200) delete data[keys[0]]; // size cap: 200 groups
    save();
  },
  clear(jid) { delete data[jid]; save(); },
};
