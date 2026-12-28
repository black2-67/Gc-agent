// AXO GC Agent | Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN
const fs = require('fs');
const path = require('path');
const { dataDir } = require('../config');

module.exports = function store(name) {
  const file = path.join(dataDir, name);
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const save = () => {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(data));
    fs.renameSync(file + '.tmp', file);
  };
  return { data, save };
};
