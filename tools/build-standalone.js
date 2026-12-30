// Inlines css/ and js/ into one file for tablets that can only open a single .html.
// Run: node tools/build-standalone.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const out = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, f) => `<style>\n${read(f)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => { const s = read(f); if (/<\/script/i.test(s)) throw new Error(f + ' contains </script'); return `<script>\n${s}</script>`; });
fs.writeFileSync(path.join(root, 'JamieEFB-standalone.html'), out);
console.log(`JamieEFB-standalone.html, ${(out.length / 1024).toFixed(0)} KB`);
