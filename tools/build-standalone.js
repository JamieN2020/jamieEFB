// Inlines css/ and js/ into one file for tablets that can only open a single .html.
// Run: node tools/build-standalone.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let out = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, f) => `<style>\n${read(f)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => { const s = read(f); if (/<\/script/i.test(s)) throw new Error(f + ' contains </script'); return `<script>\n${s}</script>`; });
// These load on demand in the folder version. Here they go inside the page.
const late = ['js/documents-data.js', 'js/vendor/pdf.worker.min.js', 'js/vendor/pdf.min.js'].map((f) => { const s = read(f); if (/<\/script|<!--/i.test(s)) throw new Error(f + ' cannot be inlined'); return `<script>\n${s}</script>`; }).join('\n');
out = out.replace('</body>', () => late + '\n</body>');
fs.writeFileSync(path.join(root, 'JamieEFB-standalone.html'), out);
console.log(`JamieEFB-standalone.html, ${(out.length / 1024).toFixed(0)} KB`);
