// Checks the desktop version against the live ChartFox and Navigraph sites. Needs Playwright, and Electron
// installed in desktop/. On Linux without a screen: xvfb-run -a node tests/desktop.js
const { _electron } = require('playwright'), path = require('path'), assert = require('assert'), fs = require('fs'), os = require('os');
const dir = path.join(__dirname, '..', 'desktop'), SHOT = process.env.SHOT;
(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'jamieefb-'));
  const args = [dir, '--user-data-dir=' + profile];
  if (process.getuid && process.getuid() === 0) args.push('--no-sandbox');
  if (process.env.HTTPS_PROXY) args.push('--proxy-server=' + process.env.HTTPS_PROXY);
  const launch = () => _electron.launch({ executablePath: require(path.join(dir, 'node_modules/electron')), args });
  let app = await launch();
  try {
    const page = await app.firstWindow(); page.setDefaultTimeout(20000);
    const errs = []; page.on('pageerror', (e) => errs.push(e.stack));
    await page.click('[data-app=chartfox]');
    for (const c of ['EGLL', 'EHAM']) { await page.click('.cf-tab >> text=Airports'); await page.getByLabel('Airport ICAO code').fill(c); await page.keyboard.press('Enter'); await page.waitForSelector('.cf-pane.on webview'); }
    await page.waitForFunction(() => [...document.querySelectorAll('webview')].every((v) => { try { return !v.isLoading() && v.getURL().startsWith('https://chartfox.org/'); } catch (e) { return false; } }));
    const text = await page.evaluate(() => document.querySelector('.cf-pane.on webview').executeJavaScript('new Promise(r => setTimeout(() => r(document.body.innerText), 2500))'));
    console.log('page inside the tab:', JSON.stringify(text.slice(0, 160)), '|', await page.locator('.cf-pane.on .cf-addr').innerText());
    assert(text.trim().length > 20);
    assert.doesNotMatch(await page.innerText('#efb'), /false|undefined|null/);
    if (SHOT) await app.evaluate(async ({ BrowserWindow }, f) => { const i = await BrowserWindow.getAllWindows()[0].webContents.capturePage(); process.getBuiltinModule('fs').writeFileSync(f, i.toPNG()); }, SHOT + '/desktop.png');
    // The guest page gets no access to Node, and a second tab keeps the first one alive.
    assert.equal(await page.evaluate(() => document.querySelector('webview').executeJavaScript('typeof require + typeof process')), 'undefinedundefined');
    await page.click('.cf-tab >> text=EGLL'); assert.equal(await page.locator('webview').count(), 2);
    await page.evaluate(() => { document.querySelector('.cf-pane.on webview').src = 'https://chartfox.org/legal/terms'; });
    await page.waitForFunction(() => /legal\/terms/.test(document.querySelector('.cf-pane.on .cf-addr').textContent)); await page.click('.cf-pane.on [aria-label=Back]:not([disabled])');
    await page.waitForFunction(() => !/legal\/terms/.test(document.querySelector('.cf-pane.on .cf-addr').textContent));
    await page.click('[aria-label="Close EGLL tab"]'); assert.equal(await page.locator('webview').count(), 1);
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1);
    await page.click('.dock-apps [aria-label=Navigraph]');
    const inNav = (p, js) => p.evaluate((x) => document.querySelector('.view-navigraph webview').executeJavaScript(x), js);
    const navUp = (p) => p.waitForFunction(() => { try { const v = document.querySelector('.view-navigraph webview'); return !v.isLoading() && /simbrief|navigraph/.test(v.getURL()); } catch (e) { return false; } });
    await navUp(page); await page.waitForTimeout(3000);
    console.log('navigraph:', await page.locator('.view-navigraph .cf-addr').innerText(), '|', JSON.stringify((await inNav(page, 'document.body.innerText')).slice(0, 200)));
    if (SHOT) await app.evaluate(async ({ BrowserWindow }, f) => { const i = await BrowserWindow.getAllWindows()[0].webContents.capturePage(); process.getBuiltinModule('fs').writeFileSync(f, i.toPNG()); }, SHOT + '/desktop-nav.png');
    // Navigraph's own login form has to appear inside the app.
    await inNav(page, "document.getElementById('login-button').click()");
    await page.waitForFunction(() => { try { const v = document.querySelector('.view-navigraph webview'); return !v.isLoading() && /identity\.api\.navigraph\.com/.test(v.getURL()); } catch (e) { return false; } }); await page.waitForTimeout(1500);
    const form = await inNav(page, 'JSON.stringify([location.pathname, !!document.querySelector("input[type=password]"), document.body.innerText.slice(0, 200)])'); console.log('login page:', form);
    console.log('cookies:', await app.evaluate(async ({ session }) => (await session.fromPartition('persist:navigraph').cookies.get({})).map((c) => `${c.domain} ${c.name.slice(0, 24)} ${c.session ? 'session' : 'kept'}`).join(', ')));
    assert.doesNotMatch(form, /Cookies are disabled/);
    if (SHOT) await app.evaluate(async ({ BrowserWindow }, f) => { const i = await BrowserWindow.getAllWindows()[0].webContents.capturePage(); process.getBuiltinModule('fs').writeFileSync(f, i.toPNG()); }, SHOT + '/desktop-login.png');
    await page.click('.view-navigraph [aria-label="Dispatch home"]'); await page.waitForFunction(() => { const v = document.querySelector('.view-navigraph webview'); return !v.isLoading() && /dispatch\.simbrief/.test(v.getURL()); });
    // A PDF dropped into the documents folder shows up; the page cannot reach files outside it.
    const mine = path.join(__dirname, '..', 'documents', `zz test ${process.pid}.pdf`);
    try {
      fs.copyFileSync(path.join(__dirname, '..', 'documents', 'JamieEFB_QRH.pdf'), mine);
      await page.keyboard.press('Alt+Digit4'); await page.click('.doc-open:has-text("zz test")'); await page.waitForSelector('.doc-page canvas');
    } finally { fs.rmSync(mine, { force: true }); }
    for (const n of ['../index.html', '../README.md', path.join(dir, 'main.js'), 'nope.pdf']) assert(await page.evaluate((x) => jamieDesktop.readDocument(x).then(() => false, () => true), n), n);
    assert.equal(await page.evaluate(() => document.querySelector('webview').executeJavaScript('typeof jamieDesktop')), 'undefined');
    // Logins survive quitting, even when a site marks its cookie "until the browser closes".
    const plant = `document.cookie = 'efb_test=kept; path=/; secure'; localStorage.efb_test = 'kept'; 1`, look = `[/efb_test=kept/.test(document.cookie), localStorage.efb_test]`;
    const nav = await page.evaluate(() => new URL(document.querySelector('.view-navigraph webview').getURL()).origin);
    await inNav(page, plant); await page.evaluate((x) => document.querySelector('.cf-pane webview').executeJavaScript(x), plant);
    const gone = app.waitForEvent('close'); await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].close(); }).catch(() => {}); await gone;
    app = await launch(); const again = await app.firstWindow(); again.setDefaultTimeout(20000);
    await again.click('.dock-apps [aria-label=Navigraph]'); await navUp(again);
    await again.click('[data-app=chartfox], .dock-apps [aria-label=ChartFox]'); await again.getByLabel('Airport ICAO code').fill('EGLL'); await again.keyboard.press('Enter');
    await again.waitForFunction(() => { try { const v = document.querySelector('.cf-pane webview'); return !v.isLoading() && v.getURL().startsWith('https://chartfox.org/'); } catch (e) { return false; } });
    assert.deepEqual(await again.evaluate((x) => document.querySelector('.cf-pane webview').executeJavaScript(x), look), [true, 'kept'], 'ChartFox login kept');
    const kept = await app.evaluate(async ({ session }) => (await session.fromPartition('persist:navigraph').cookies.get({ name: 'efb_test' })).map((c) => [c.value, !c.session]));
    assert.deepEqual(kept, [['kept', true]], 'Navigraph login kept on ' + nav);
    assert.deepEqual(errs, []); console.log('ok   desktop: ChartFox loads inside tabs, back works, tabs close; documents folder works; logins survive a restart');
  } finally { await app.close().catch(() => {}); fs.rmSync(profile, { recursive: true, force: true }); }
})().catch((e) => { console.log('FAIL desktop\n' + e.stack); process.exit(1); });
