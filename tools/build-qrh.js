// Prints docs/qrh/qrh.html to documents/JamieEFB_QRH.pdf. Needs Playwright.
// Run: node tools/build-qrh.js, then build-documents.js and build-standalone.js
const { chromium } = require('playwright'), path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + path.join(root, 'docs/qrh/qrh.html')); await p.evaluate(() => document.fonts.ready);
  const over = await p.evaluate(() => [...document.querySelectorAll('.p')].map((s, i) => { const foot = s.querySelector('.foot').getBoundingClientRect().top, low = Math.max(...[...s.querySelectorAll('.box')].map((x) => x.getBoundingClientRect().bottom)); return { page: i + 1, spareMm: Math.round((foot - low) / 3.78) }; }));
  console.log(over.map((o) => `p${o.page}: ${o.spareMm} mm spare`).join(', '));
  if (over.some((o) => o.spareMm < 2)) throw new Error('a page is too full');
  await p.pdf({ path: path.join(root, 'documents/JamieEFB_QRH.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
