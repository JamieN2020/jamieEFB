// Checks the desktop version against the live ChartFox site. Needs Playwright, and Electron
// installed in desktop/. On Linux without a screen: xvfb-run -a node tests/desktop.js
const { _electron } = require('playwright'), path = require('path'), assert = require('assert'), fs = require('fs'), os = require('os');
const dir = path.join(__dirname, '..', 'desktop'), SHOT = process.env.SHOT;
(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'jamieefb-'));
  const args = [dir, '--user-data-dir=' + profile];
  if (process.getuid && process.getuid() === 0) args.push('--no-sandbox');
  if (process.env.HTTPS_PROXY) args.push('--proxy-server=' + process.env.HTTPS_PROXY);
  const app = await _electron.launch({ executablePath: require(path.join(dir, 'node_modules/electron')), args });
  try {
    const page = await app.firstWindow(); page.setDefaultTimeout(20000);
    const errs = []; page.on('pageerror', (e) => errs.push(e.stack));
    await page.click('[data-app=chartfox]');
    for (const c of ['EGLL', 'EHAM']) { await page.click('.cf-tab >> text=Airports'); await page.getByLabel('Airport ICAO code').fill(c); await page.keyboard.press('Enter'); await page.waitForSelector('.cf-pane.on webview'); }
    await page.waitForFunction(() => [...document.querySelectorAll('webview')].every((v) => { try { return !v.isLoading() && v.getURL().startsWith('https://chartfox.org/'); } catch (e) { return false; } }));
    const text = await page.evaluate(() => document.querySelector('.cf-pane.on webview').executeJavaScript('new Promise(r => setTimeout(() => r(document.body.innerText), 2500))'));
    console.log('page inside the tab:', JSON.stringify(text.slice(0, 160)), '|', await page.locator('.cf-addr').innerText());
    assert(text.trim().length > 20);
    assert.doesNotMatch(await page.innerText('#efb'), /false|undefined|null/);
    if (SHOT) await app.evaluate(async ({ BrowserWindow }, f) => { const i = await BrowserWindow.getAllWindows()[0].webContents.capturePage(); process.getBuiltinModule('fs').writeFileSync(f, i.toPNG()); }, SHOT + '/desktop.png');
    // The guest page gets no access to Node, and a second tab keeps the first one alive.
    assert.equal(await page.evaluate(() => document.querySelector('webview').executeJavaScript('typeof require + typeof process')), 'undefinedundefined');
    await page.click('.cf-tab >> text=EGLL'); assert.equal(await page.locator('webview').count(), 2);
    await page.evaluate(() => { document.querySelector('.cf-pane.on webview').src = 'https://chartfox.org/legal/terms'; });
    await page.waitForFunction(() => /legal\/terms/.test(document.querySelector('.cf-addr').textContent)); await page.click('[aria-label=Back]:not([disabled])');
    await page.waitForFunction(() => !/legal\/terms/.test(document.querySelector('.cf-addr').textContent));
    await page.click('[aria-label="Close EGLL tab"]'); assert.equal(await page.locator('webview').count(), 1);
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1);
    // A PDF dropped into the documents folder shows up; the page cannot reach files outside it.
    const mine = path.join(__dirname, '..', 'documents', `zz test ${process.pid}.pdf`);
    try {
      fs.copyFileSync(path.join(__dirname, '..', 'documents', 'JamieEFB_QRH.pdf'), mine);
      await page.keyboard.press('Alt+Digit4'); await page.click('.doc-open:has-text("zz test")'); await page.waitForSelector('.doc-page canvas');
    } finally { fs.rmSync(mine, { force: true }); }
    for (const n of ['../index.html', '../README.md', path.join(dir, 'main.js'), 'nope.pdf']) assert(await page.evaluate((x) => jamieDesktop.readDocument(x).then(() => false, () => true), n), n);
    assert.equal(await page.evaluate(() => document.querySelector('webview').executeJavaScript('typeof jamieDesktop')), 'undefined');
    assert.deepEqual(errs, []); console.log('ok   desktop: ChartFox loads inside tabs, back works, tabs close; documents folder works');
  } finally { await app.close(); fs.rmSync(profile, { recursive: true, force: true }); }
})().catch((e) => { console.log('FAIL desktop\n' + e.stack); process.exit(1); });
