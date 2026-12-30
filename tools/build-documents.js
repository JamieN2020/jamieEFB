// Packs every PDF in documents/ into js/documents-data.js, so they open with no folder access
// and travel inside the single-file version. Run: node tools/build-documents.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), dir = path.join(root, 'documents');
const KNOWN = [
  ['UKV-PRD-A320-CHECKLIST-V4.pdf', 'A320/A321 normal checklist', 'Fly UK (flyuk.aero), version 4'],
  ['NT-02_A320_SOP_Normal_Checklist.pdf', 'A320 SOP normal checklist', 'Nettleton Air NT-02, issue 1'],
  ['JamieEFB_QRH.pdf', 'JamieEFB QRH', 'How to use this app, and what to do when something fails'],
];
const files = fs.readdirSync(dir).filter((f) => /\.pdf$/i.test(f));
const rank = (f) => { const i = KNOWN.findIndex((k) => k[0] === f); return i < 0 ? 99 : i; };
files.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
const list = files.map((file) => {
  const k = KNOWN.find((x) => x[0] === file);
  return { file, name: k ? k[1] : file.replace(/\.pdf$/i, '').replace(/_+/g, ' '), desc: k ? k[2] : '', data: fs.readFileSync(path.join(dir, file)).toString('base64') };
});
fs.writeFileSync(path.join(root, 'js/documents-data.js'), '/* Made by tools/build-documents.js from the documents folder. Do not edit. */\nEFB.DOCS = ' + JSON.stringify(list) + ';\n');
console.log(`js/documents-data.js: ${list.map((d) => d.file).join(', ')}`);
