// Browser checks, run from file:// like a real user. Needs Playwright: node tests/e2e.js
const { chromium } = require('playwright'), http = require('http'), path = require('path'), assert = require('assert'), fs = require('fs');
const FILE = 'file://' + path.join(__dirname, '..', process.env.PAGE || 'index.html');
const SHOT = process.env.SHOT;
const serve = (port, name) => new Promise((ok) => { const s = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>${name}</title><body style="background:#123;color:#fff"><h1>${name}</h1><input id=i>`); }).listen(port, '0.0.0.0', () => ok(s)); });
const tests = [];
const test = (n, f) => tests.push([n, f]);
const only = process.argv[2];

test('home, clock, and offline panel that recovers', async ({ page, shot }) => {
  assert.equal(await page.locator('.app').count(), 5); assert.doesNotMatch(await page.innerText('body'), /false|undefined|null|NaN/);
  assert.match(await page.locator('.big-clock').innerText(), /^\d\d:\d\d:\d\d/);
  await shot('home');
  await page.click('[data-app=fenix]');
  await page.waitForSelector('text=Fenix EFB isn’t answering'); await shot('offline');
  const s = await serve(8083, 'FENIX');
  await page.click('text=Try again');
  await page.frameLocator('iframe').locator('h1:has-text("FENIX")').waitFor();
  await page.frameLocator('iframe').locator('#i').fill('kept');
  await page.click('#dock [aria-label=Home]'); await page.click('[data-app=fenix]');
  assert.equal(await page.frameLocator('iframe').locator('#i').inputValue(), 'kept');
  await page.setViewportSize({ width: 375, height: 700 }); await shot('phone-app'); await page.setViewportSize({ width: 1180, height: 820 }); await page.click('[aria-label=Larger]'); assert.equal(await page.locator('.zoom').innerText(), '110%');
  await page.click('[aria-label="Close app"]'); assert.equal(await page.locator('iframe').count(), 0);
  s.closeAllConnections(); s.close();
});
test('LAN address, port, pasted url, validation, test button, persistence', async ({ page, shot }) => {
  const s = await serve(9123, 'GSX');
  await page.keyboard.press('Alt+s');
  const c = page.locator('.card', { hasText: 'GSX Remote' });
  assert.equal(await c.getByLabel('Port').inputValue(), '8744');
  await c.getByText('Another PC').click();
  const ip = c.getByLabel('IP address', { exact: true });
  await ip.fill('300.1.1.1'); await ip.blur(); assert.match(await c.locator('.err').first().innerText(), /valid address/);
  await ip.fill('http://127.0.0.1:9123/'); await ip.blur();
  assert.equal(await ip.inputValue(), '127.0.0.1'); assert.equal(await c.getByLabel('Port').inputValue(), '9123');
  await c.getByText('Test connection').click(); await c.getByText('Connected to http://127.0.0.1:9123/').waitFor(); await shot('connections');
  await c.getByLabel('Port').fill('99999'); await c.getByLabel('Port').blur(); assert.match(await c.locator('.err').nth(1).innerText(), /65535/);
  await page.reload(); await page.keyboard.press('Alt+Digit2');
  await page.frameLocator('iframe').locator('h1:has-text("GSX")').waitFor(); await shot('gsx');
  s.closeAllConnections(); s.close();
});
test('add, edit, delete, undo a custom app; bad urls refused', async ({ page, shot }) => {
  const s = await serve(9124, 'MINE');
  await page.click('[data-app=settings]'); await page.click('.set-nav >> text=Apps'); await page.click('text=Add app');
  await page.getByLabel('Name', { exact: true }).fill('My <b>app</b>'); await page.getByLabel('Description').fill('Test thing');
  await page.getByLabel('Website').fill('javascript:alert(1)'); await page.click('form >> button[type=submit]');
  assert.match(await page.locator('.err').nth(2).innerText(), /web address/);
  await page.getByLabel('Website').fill('localhost:9124'); await page.click('text=Letters or emoji'); await page.getByLabel('Letters or emoji').fill('MET'); await page.getByLabel('Colour 5').click(); await shot('editor');
  await page.click('form >> button[type=submit]');
  await page.keyboard.press('Alt+h'); await page.click('.app:has-text("My <b>app</b>")');
  await page.frameLocator('iframe').locator('h1:has-text("MINE")').waitFor();
  await page.click('[aria-label="App settings"]'); await page.getByLabel('Name', { exact: true }).fill('Renamed'); await page.click('form >> text=Save');
  await page.click('[aria-label="Edit Renamed"]'); await page.click('text=Delete app'); assert.equal(await page.locator('.app-row').count(), 5);
  await page.click('.toast >> text=Undo'); assert.equal(await page.locator('.app-row').count(), 6); await shot('apps');
  s.closeAllConnections(); s.close();
});
const ink = (page) => page.evaluate(() => { const n = EFB.notesData(); return n.pages[n.cur].strokes.length; });
const draw = async (page, dy = 0) => { const b = await page.locator('.pad').boundingBox(); await page.mouse.move(b.x + 40, b.y + 90 + dy); await page.mouse.down(); for (let i = 0; i < 24; i++) await page.mouse.move(b.x + 40 + i * 9, b.y + 90 + dy + 22 * Math.sin(i / 2)); await page.mouse.up(); };
test('notes: draw, undo, erase, forms, pages, persistence', async ({ page, shot }) => {
  await page.keyboard.press('Alt+n'); await page.click('text=Clearance');
  await draw(page); await draw(page, 120); assert.equal(await ink(page), 2);
  await page.keyboard.press('Control+z'); assert.equal(await ink(page), 1); await page.keyboard.press('Control+y'); assert.equal(await ink(page), 2);
  await shot('notes');
  await page.keyboard.press('e'); await draw(page); assert.equal(await ink(page), 1);
  await page.click('[aria-label="New page"]'); assert.equal(await page.locator('.count').innerText(), '1 / 1'.replace(/1/g, '2'));
  await page.waitForTimeout(500); await page.reload(); await page.keyboard.press('Alt+n');
  await page.waitForFunction(() => EFB.notesData().pages.length === 2);
  await page.click('[aria-label="Previous page"]'); assert.equal(await ink(page), 1);
  const g = await page.locator('.grip').boundingBox(); await page.mouse.move(g.x + 5, 400); await page.mouse.down(); await page.mouse.move(400, 400); await page.mouse.up();
  assert(await page.evaluate(() => EFB.state.notes.size) > 55); await shot('notes-wide');
  const d = page.waitForEvent('download'); await page.click('[aria-label="Save page as image"]'); assert.match((await d).suggestedFilename(), /png$/);
});
test('notes: palm rejection after stylus use', async ({ page }) => {
  await page.keyboard.press('Alt+n'); await page.waitForSelector('.count');
  const go = (type, id) => page.evaluate(([type, id]) => { const c = document.querySelector('.pad'), b = c.getBoundingClientRect(); const f = (n, x) => c.dispatchEvent(new PointerEvent(n, { pointerId: id, pointerType: type, clientX: b.x + x, clientY: b.y + 80, pressure: 0.5, bubbles: true, buttons: 1, button: 0 })); f('pointerdown', 30); f('pointermove', 90); f('pointerup', 90); }, [type, id]);
  await go('touch', 5); assert.equal(await ink(page), 1);
  await go('pen', 6); assert.equal(await ink(page), 2);
  await go('touch', 7); assert.equal(await ink(page), 2);
});
test('chartfox: search, pin, open tab, embed, simbrief', async ({ page, ctx, shot }) => {
  await ctx.route('https://chartfox.org/**', (r) => r.fulfill({ contentType: 'text/html', body: 'CF ' + r.request().url() }));
  await ctx.route('https://www.simbrief.com/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { general: { icao_airline: 'EZY', flight_number: '12', route: 'BPK Q295 BRAIN', initial_altitude: '37000' }, origin: { icao_code: 'EGLL' }, destination: { icao_code: 'EHAM' }, alternate: [{ icao_code: 'EHRD' }], aircraft: { icaocode: 'A320' }, atc: { callsign: 'EZY12AB' } } }));
  await page.evaluate(() => { EFB.state.simbrief.user = 'someone'; EFB.save(); });
  await page.keyboard.press('Alt+Digit3'); await page.click('text=Import from SimBrief'); await page.waitForSelector('.airport-open:has-text("EHRD")');
  const pop = ctx.waitForEvent('page'); await page.getByLabel('Airport ICAO code').fill('egkk'); await page.keyboard.press('Enter'); assert.equal((await pop).url(), 'https://chartfox.org/EGKK'); await (await pop).close();
  await page.click('[aria-label="Pin EGKK"]'); await page.waitForSelector('text=Pinned'); await shot('chartfox');
  await page.click('text=Inside the EFB'); await page.click('.airport-open:has-text("EGLL")'); await page.frameLocator('iframe').locator('text=CF https://chartfox.org/EGLL').waitFor();
  await page.keyboard.press('Alt+h'); assert.match(await page.locator('.strip').innerText(), /EZY12AB[\s\S]*EGLL[\s\S]*EHAM[\s\S]*EHRD/); await shot('home-flight');
});
test('keyboard: arrows on home, recorded shortcut', async ({ page }) => {
  await page.focus('[data-app=fenix]'); await page.keyboard.press('ArrowRight'); assert.equal(await page.evaluate(() => document.activeElement.dataset.app), 'gsx');
  await page.keyboard.press('Alt+s'); await page.click('.set-nav >> text=Shortcuts'); await page.click('[aria-label^="Shortcut for Home"]'); await page.keyboard.press('F9'); await page.keyboard.press('F9');
  await page.waitForFunction(() => EFB.current() === 'home');
});
test('on-screen keyboard types, commits, hides', async ({ page, shot }) => {
  await page.keyboard.press('Alt+s'); await page.click('.set-nav >> text=Keyboard'); await page.getByRole('switch').click(); await page.click('text=Always');
  await page.click('.set-nav >> text=Appearance'); await page.getByLabel('EFB name').fill(''); await page.getByLabel('EFB name').click();
  await page.waitForSelector('#osk:not([hidden])'); assert.equal(await page.getByLabel('EFB name').getAttribute('inputmode'), 'none');
  for (const k of ['Shift', 'J', 'e', 't', 'x', 'Backspace']) await page.locator('#osk').getByLabel(k, { exact: true }).click();
  await shot('osk'); await page.locator('#osk').getByLabel('Enter').click();
  assert.equal(await page.evaluate(() => EFB.state.title), 'Jet'); await page.waitForSelector('#osk', { state: 'hidden' });
});
test('backup restores; junk and hostile files are handled', async ({ page }) => {
  await page.keyboard.press('Alt+n'); await draw(page); await page.keyboard.press('Alt+n');
  await page.keyboard.press('Alt+s'); await page.click('.set-nav >> text=Backup');
  const d = page.waitForEvent('download'); await page.click('text=Save backup'); const f = await (await d).path();
  const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.settings.title = 'Restored'; j.settings.apps.push({ id: 'app-x', name: 'x', url: 'javascript:alert(1)' }); j.settings.links.gsx.port = 'zz';
  const restore = async (buf) => { const c = page.waitForEvent('filechooser'); await page.click('text=Restore backup'); await (await c).setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(buf) }); };
  await restore('nope'); await page.waitForSelector('text=isn’t a JamieEFB backup');
  await restore(JSON.stringify(j)); await Promise.all([page.waitForEvent('load'), page.click('text=Replace and restore')]);
  await page.waitForFunction(() => EFB.notesData().pages.length === 1);
  assert.deepEqual(await page.evaluate(() => [EFB.state.title, EFB.state.apps.length, EFB.state.links.gsx.port]), ['Restored', 5, 8744]); assert.equal(await ink(page), 1);
});
test('themes, wallpaper photo, and layouts fit every screen', async ({ page, shot }) => {
  await page.evaluate(() => { EFB.state.flight = { callsign: 'BAW123', dep: 'EGLL', arr: 'LFPG', alt: 'LFPO', type: 'A320', level: 'FL250', route: 'BPK Q295 SOMVA' }; EFB.save('flight'); });
  for (const [t, w, a] of [['day', 'enroute', 'cyan'], ['night', 'approach', 'amber'], ['red', 'enroute', 'green'], ['deck', 'dusk', 'magenta']]) { await page.evaluate(([t, w, a]) => { Object.assign(EFB.state.theme, { mode: t, wallpaper: w, accent: a }); EFB.save('theme'); }, [t, w, a]); await shot('theme-' + t); }
  await page.keyboard.press('Alt+s'); await page.click('.set-nav >> text=Appearance');
  const c = page.waitForEvent('filechooser'); await page.click('text=Your photo'); await (await c).setFiles({ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="teal"/></svg>') });
  await page.waitForSelector('#wallpaper img'); await page.reload(); await page.waitForSelector('#wallpaper img', { state: 'attached' });
  for (const [n, w, h] of [['phone', 375, 700], ['phone-land', 740, 360], ['tab-port', 820, 1180], ['tab-land', 1180, 820], ['desk', 1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const s of ['home', 'settings', 'chartfox']) for (const sec of s === 'settings' ? ['connections', 'appearance', 'sizes', 'apps', 'shortcuts', 'notes', 'flight', 'keyboard', 'data'] : [0]) {
      await page.evaluate(([s, sec]) => (sec ? EFB.openSettings(sec) : EFB.go(s)), [s, sec]); await page.waitForTimeout(40);
      const over = await page.evaluate(() => [...document.querySelectorAll('.view.active, .view.active .set-body, #status')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.id));
      assert.deepEqual(over, [], `${n} ${s} ${sec} overflows`);
      if (!sec || ['connections', 'sizes', 'apps'].includes(sec)) await shot(`${n}-${s}${sec || ''}`);
    }
    if (n.startsWith('phone') || n === 'tab-port') { await page.evaluate(() => EFB.notes.toggle(true)); await page.waitForTimeout(80); await shot(n + '-notes'); await page.evaluate(() => EFB.notes.toggle(false)); }
  }
});

(async () => {
  const browser = await chromium.launch(), queue = tests.filter(([n]) => !only || n.includes(only)); let bad = 0;
  const run = async ([name, fn]) => {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [];
    page.setDefaultTimeout(8000); page.on('pageerror', (e) => errs.push(e.stack));
    const shot = (n) => SHOT && page.screenshot({ path: `${SHOT}/${n}.png` });
    try { await page.goto(FILE); await fn({ page, ctx, shot }); assert.deepEqual(errs, []); console.log('ok   ' + name); }
    catch (e) { bad++; console.log('FAIL ' + name + '\n' + e.message + '\n' + errs.join('\n') + '\n' + (e.stack.match(/e2e\.js:\d+/) || '')); if (SHOT) await page.screenshot({ path: `${SHOT}/FAIL.png` }).catch(() => {}); }
    await ctx.close();
  };
  // Each test has its own browser context and port, so a few can run at once.
  await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await run(queue.shift()); }));
  await browser.close(); process.exit(bad ? 1 : 0);
})();
