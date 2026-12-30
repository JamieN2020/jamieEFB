// Browser checks, run from file:// like a real user. Needs Playwright: node tests/e2e.js
const { chromium } = require('playwright'), http = require('http'), path = require('path'), assert = require('assert'), fs = require('fs');
const FILE = 'file://' + path.join(__dirname, '..', process.env.PAGE || 'index.html');
const SHOT = process.env.SHOT;
const serve = (port, name) => new Promise((ok) => { const s = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>${name}</title><body style="background:#123;color:#fff"><h1>${name}</h1><input id=i>`); }).listen(port, '0.0.0.0', () => ok(s)); });
const tests = [];
const test = (n, f) => tests.push([n, f]);
const only = process.argv[2];

test('home, clock, and offline panel that recovers', async ({ page, shot }) => {
  assert.equal(await page.locator('.app').count(), 8); assert.doesNotMatch(await page.innerText('body'), /false|undefined|null|NaN/);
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
  await page.click('[aria-label="Edit Renamed"]'); await page.click('text=Delete app'); assert.equal(await page.locator('.app-row').count(), 8);
  await page.click('.toast >> text=Undo'); assert.equal(await page.locator('.app-row').count(), 9); await shot('apps');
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
  await page.click('[aria-label="New page"]'); assert.equal(await page.locator('.count').innerText(), 'Page 2 / 2');
  await page.waitForTimeout(500); await page.reload(); await page.keyboard.press('Alt+n');
  await page.waitForFunction(() => EFB.notesData().pages.length === 2);
  await page.click('[aria-label="Previous page"]'); assert.equal(await ink(page), 1);
  await page.click('[aria-label="Show beside the app"]');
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
test('chartfox: search, pin, open tab, simbrief', async ({ page, ctx, shot }) => {
  await ctx.route('https://chartfox.org/**', (r) => r.fulfill({ contentType: 'text/html', body: 'CF ' + r.request().url() }));
  await ctx.route('https://www.simbrief.com/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { general: { icao_airline: 'EZY', flight_number: '12', route: 'BPK Q295 BRAIN', initial_altitude: '37000' }, origin: { icao_code: 'EGLL' }, destination: { icao_code: 'EHAM' }, alternate: [{ icao_code: 'EHRD' }], aircraft: { icaocode: 'A320' }, atc: { callsign: 'EZY12AB' } } }));
  await page.evaluate(() => { EFB.state.simbrief.user = 'someone'; EFB.save(); });
  await page.keyboard.press('Alt+Digit3'); await page.click('text=Import from SimBrief'); await page.waitForSelector('.airport-open:has-text("EHRD")');
  const pop = ctx.waitForEvent('page'); await page.getByLabel('Airport ICAO code').fill('egkk'); await page.keyboard.press('Enter'); assert.equal((await pop).url(), 'https://chartfox.org/EGKK');   assert.match(await page.locator('.cf-pane.on').innerText(), /EGKK is open in the ChartFox window/); await shot('cf-tab'); await page.click('.cf-tab >> text=Airports');
  await page.getByLabel('Airport ICAO code').fill('EGLL'); await page.keyboard.press('Enter'); for (let i = 0; i < 40 && ctx.pages().map((p) => p.url()).slice(1).join() !== 'https://chartfox.org/EGLL'; i++) await page.waitForTimeout(50);
  assert.deepEqual(ctx.pages().map((p) => p.url()).slice(1), ['https://chartfox.org/EGLL']); // the same window was reused
  assert.deepEqual(await page.locator('.cf-tab').allInnerTexts(), ['Airports', 'EGKK', 'EGLL']);
  await page.click('[aria-label="Close EGKK tab"]'); await page.click('[aria-label="Close EGLL tab"]'); await page.waitForSelector('text=Your flight'); await page.waitForTimeout(100); assert.equal(ctx.pages().length, 1); // closing the last tab closes the window
  await page.click('[aria-label="Pin EGKK"]'); await page.waitForSelector('text=Pinned'); await shot('chartfox');
    assert.equal(await page.locator('.brand').getAttribute('data-airline'), 'easyJet'); assert.doesNotMatch(await page.innerText('#status'), /EFB/);
  await page.keyboard.press('Alt+h'); assert.match(await page.locator('.strip').innerText(), /EZY12AB[\s\S]*EGLL[\s\S]*EHAM[\s\S]*EHRD/); await shot('home-flight');
});
test('navigraph: embedded, and signing in shares the login with it', async ({ page, ctx, shot }) => {
  await ctx.route('https://dispatch.simbrief.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="font:20px sans-serif"><script>document.write(/sso=1/.test(document.cookie) ? "Welcome back" : "Signed out")</script>' }));
  await page.click('[data-app=navigraph]'); const f = page.frameLocator('.view-navigraph iframe'); await f.locator('text=Signed out').waitFor();
  const pop = ctx.waitForEvent('page'); await page.click('.view-navigraph >> text="Sign in"'); const w = await pop; await w.waitForSelector('text=Signed out');
  await w.evaluate(() => { document.cookie = 'sso=1; path=/; secure; samesite=none; max-age=9999'; }); await w.close();
  await f.locator('text=Welcome back').waitFor(); await shot('navigraph');
  await page.setViewportSize({ width: 375, height: 700 }); await shot('navigraph-phone');
  await page.reload(); await f.locator('text=Welcome back').waitFor();
});
test('scratchpad fills the screen, sits in the dock, and closes', async ({ page, shot }) => {
  await page.click('.dock-apps [aria-label="Quick notes"]'); await page.waitForSelector('.count');
  assert.deepEqual(await page.evaluate(() => { const r = document.getElementById('notes').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), [0, 0, 1180, 820]);
  await draw(page); await draw(page, 200); await page.click('text=Undo'); assert.equal(await ink(page), 1);
  await page.click('text=Eraser'); await draw(page); assert.equal(await ink(page), 0); await page.click('text=Undo'); await page.click('text=New page'); await page.click('text=ATIS');
  assert.match(await page.locator('.count').innerText(), /Page 2 \/ 2/); await page.click('[aria-label="Pen (P)"]'); await draw(page); await shot('pad');
  await page.keyboard.press('Escape'); await page.click('[data-app=gsx]');
});
test('airline from callsign, with logo off switch', async ({ page, shot }) => {
  const of = (callsign, airline = '') => page.evaluate((f) => (EFB.airlineOf(f) || {}).name || null, { callsign, airline });
  for (const [c, n] of [['BAW12AB', 'British Airways'], ['SHT4K', 'British Airways'], ['EJU33TV', 'easyJet'], ['BA123', 'British Airways'], ['U28001', 'easyJet'], ['EXS1AB', 'Jet2'], ['RYR99', 'Ryanair'], ['GABCD', null], ['', null], ['ZZZ1', null]]) assert.equal(await of(c), n, c);
  assert.equal(await of('ZZZ1', 'DLH'), 'Lufthansa');
  const say = (c) => page.evaluate((x) => { EFB.state.flight.callsign = x; EFB.save('flight'); return document.querySelector('.brand').dataset.airline || document.querySelector('.brand').innerText; }, c);
  assert.deepEqual([await say('SWR8K'), await say('XYZ123'), await say('')], ['SWISS', 'JamieEFB', 'JamieEFB']);
  await page.evaluate(() => { document.body.innerHTML = '<div id=g style="display:grid;grid-template-columns:repeat(5,225px);gap:14px;padding:20px;position:relative;--bar-now:4.75rem;justify-items:start"></div>'; const seen = new Set(); for (let a = 0; a < 17576; a++) { const c = String.fromCharCode(65 + a / 676, 65 + (a / 26) % 26, 65 + a % 26); const x = EFB.airlineOf({ callsign: c + '1' }); if (!x || seen.has(x.name)) continue; seen.add(x.name); EFB.state.flight.callsign = c + '1'; EFB.state.title = x.name; const b = EFB.brand(); b.style.fontSize = '12px'; document.getElementById('g').append(b); } window.n = seen.size; });
  assert.equal(await page.evaluate(() => window.n), 46); assert.deepEqual(await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().then(() => i.naturalWidth > 0, () => false)))), Array(46).fill(true)); await shot('airlines');
});
test('home button size setting', async ({ page, shot }) => {
  const w = async () => (await page.locator('.home-btn').boundingBox()).width;
  assert.equal(await w(), 72); await page.evaluate(() => EFB.openSettings('sizes')); await page.click('text=Extra large'); assert.equal(await w(), 96); await shot('sizes'); await page.click('text=Normal'); assert.equal(await w(), 52);
});
test('flappy bird: playable, scores, saves best, pauses', async ({ page, shot }) => {
  await page.click('[data-app=flappy]'); await page.waitForTimeout(150); await shot('flappy-ready'); await page.keyboard.press('Space');
  await page.evaluate(() => { window.pilot = setInterval(() => { const s = EFB.flappy.peek(); if (s.mode !== 'play') return; const p = s.pipes.find((q) => q.x + 62 > s.x - 13); if (s.y > (p ? p.y + 22 : 240) && s.v > -100) EFB.flappy.flap(); }, 8); });
  await page.waitForFunction(() => EFB.flappy.peek().score >= 5, null, { timeout: 20000 }); await shot('flappy');
  await page.keyboard.press('Alt+n'); await page.waitForTimeout(100); assert.equal(await page.evaluate(() => EFB.flappy.peek().mode), 'paused'); await page.keyboard.press('Escape');
  await page.evaluate(() => { clearInterval(window.pilot); EFB.flappy.flap(); }); await page.waitForFunction(() => EFB.flappy.peek().mode === 'dead'); await shot('flappy-dead');
  await page.reload(); assert(await page.evaluate(() => EFB.state.flappyBest) >= 5);
});
test('settings saved by the first version still load', async ({ page }) => {
  await page.evaluate(() => { const s = EFB.state; s.apps = s.apps.filter((a) => !['flappy', 'navigraph'].includes(a.id)); delete s.docsDark; delete s.shortcuts['app:navigraph']; for (const k of ['airlineLogo', 'flappyBest']) delete s[k]; delete s.notes.view; delete s.size.home; delete s.chartfox.view; s.links.gsx.port = 9000; EFB.save(); });
  await page.reload(); assert.deepEqual(await page.evaluate(() => [EFB.state.apps.map((a) => a.id).slice(-2), EFB.state.links.gsx.port, EFB.state.notes.view, EFB.state.airlineLogo, EFB.state.shortcuts['app:navigraph']]), [['flappy', 'settings'], 9000, 'full', true, 'Alt+Digit5']);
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
  assert.deepEqual(await page.evaluate(() => [EFB.state.title, EFB.state.apps.length, EFB.state.links.gsx.port]), ['Restored', 8, 8744]); assert.equal(await ink(page), 1);
});
test('themes, wallpaper photo, and layouts fit every screen', async ({ page, shot }) => {
  await page.evaluate(() => { EFB.state.flight = { callsign: 'BAW123', dep: 'EGLL', arr: 'LFPG', alt: 'LFPO', type: 'A320', level: 'FL250', route: 'BPK Q295 SOMVA' }; EFB.save('flight'); });
  for (const [t, w, a] of [['day', 'enroute', 'cyan'], ['night', 'approach', 'amber'], ['red', 'enroute', 'green'], ['deck', 'dusk', 'magenta']]) { await page.evaluate(([t, w, a]) => { Object.assign(EFB.state.theme, { mode: t, wallpaper: w, accent: a }); EFB.save('theme'); }, [t, w, a]); await shot('theme-' + t); }
  await page.keyboard.press('Alt+s'); await page.click('.set-nav >> text=Appearance');
  const c = page.waitForEvent('filechooser'); await page.click('text=Upload image'); await (await c).setFiles({ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="teal"/></svg>') });
  await page.waitForSelector('#wallpaper img'); await page.reload(); await page.waitForSelector('#wallpaper img', { state: 'attached' });
  for (const [n, w, h] of [['phone', 375, 700], ['phone-land', 740, 360], ['tab-port', 820, 1180], ['tab-land', 1180, 820], ['desk', 1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const s of ['home', 'settings', 'chartfox', 'navigraph', 'documents']) for (const sec of s === 'settings' ? ['connections', 'appearance', 'sizes', 'apps', 'shortcuts', 'notes', 'flight', 'keyboard', 'data'] : [0]) {
      await page.evaluate(([s, sec]) => (sec ? EFB.openSettings(sec) : EFB.go(s)), [s, sec]); await page.waitForTimeout(40);
      const over = await page.evaluate(() => [...document.querySelectorAll('.view.active, .view.active .set-body, #status')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.id));
      assert.deepEqual(over, [], `${n} ${s} ${sec} overflows`);
      if (!sec || ['connections', 'sizes', 'apps'].includes(sec)) await shot(`${n}-${s}${sec || ''}`);
    }
    if (n.startsWith('phone') || n === 'tab-port') { await page.evaluate(() => EFB.notes.toggle(true)); await page.waitForTimeout(80); await shot(n + '-notes'); await page.evaluate(() => EFB.notes.toggle(false)); }
  }
});
// How much of the visible page is ink rather than blank paper.
const drawn = (page) => page.waitForFunction(() => { const c = document.querySelector('.doc-page canvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) if (d[i] + d[i + 1] + d[i + 2] < 600) n++; return n > d.length / 40 / 200; });
const QRH = path.join(__dirname, '..', 'documents', 'JamieEFB_QRH.pdf');
test('documents: included PDFs open, pages, zoom, dark', async ({ page, shot }) => {
  await page.keyboard.press('Alt+Digit4'); await page.waitForSelector('.doc-row >> nth=2'); await shot('docs');
  assert.deepEqual(await page.locator('.doc-row b').allInnerTexts(), ['A320/A321 normal checklist', 'A320 SOP normal checklist', 'JamieEFB QRH']);
  for (const [n, pages] of [['A320/A321 normal', 2], ['A320 SOP', 2], ['JamieEFB QRH', 7]]) {
    await page.click(`.doc-open:has-text("${n}")`); await drawn(page); assert.equal(await page.locator('.doc-reader .count').innerText(), `1 / ${pages}`); await shot('doc-' + pages + n.length);
    if (pages === 7) { await page.click('[title="Page 6"] >> nth=0'); await page.waitForFunction(() => document.querySelector('.doc-reader .count').textContent === '6 / 7'); await page.evaluate(() => { document.querySelector('.doc-scroll').scrollTop = 0; }); break; } await page.click('.doc-reader >> text=Documents');
  }
  await page.click('[aria-label="Next page"]'); await page.waitForFunction(() => document.querySelector('.doc-reader .count').textContent === '2 / 7');
  const w = () => page.evaluate(() => document.querySelector('.doc-page').offsetWidth); const before = await w();
  await page.click('[aria-label="Zoom in"]'); assert(await w() > before * 1.15); await page.click('[aria-label="Fit to width"]'); assert.equal(await w(), before);
  await page.click('[aria-label="Dark pages"]'); await shot('doc-dark'); assert(await page.evaluate(() => EFB.state.docsDark));
  await page.setViewportSize({ width: 375, height: 700 }); await page.waitForTimeout(400); await shot('doc-phone'); assert(await page.evaluate(() => document.querySelector('.doc-reader .cf-tools').scrollWidth <= 376));
  await page.reload(); await page.waitForSelector('.doc-row >> nth=2'); // opening straight into Documents works too
});
test('documents: add, keep, remove, undo; bad files refused', async ({ page, shot }) => {
  await page.keyboard.press('Alt+Digit4'); await page.waitForSelector('.doc-row >> nth=2');
  const add = async (files) => { const c = page.waitForEvent('filechooser'); await page.click('text=Add PDFs'); await (await c).setFiles(files); };
  await add([{ name: 'My_<b>chart</b>.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync(QRH) }, { name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hello') }, { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 rubbish') }]);
  await page.waitForSelector('text=fake.pdf is not a PDF'); await page.waitForSelector('.doc-row >> nth=4');
  await page.reload(); await page.waitForSelector('.doc-row >> nth=4'); await page.click('.doc-open:has-text("My <b>chart</b>")'); await drawn(page); await page.click('.doc-reader >> text=Documents');
  await page.click('.doc-open:has-text("broken")'); await page.waitForSelector('text=could not be opened'); await page.click('.doc-reader >> text=Documents'); await shot('docs-added');
  await page.click('[aria-label="Remove broken"]'); assert.equal(await page.locator('.doc-row').count(), 4); await page.click('.toast >> text=Undo'); await page.waitForSelector('.doc-row >> nth=4');
});
test('documents: connected folder lists new PDFs', async ({ page, shot }) => {
  await page.keyboard.press('Alt+Digit4'); await page.waitForSelector('.doc-row >> nth=2');
  assert(await page.evaluate(() => isSecureContext && 'showDirectoryPicker' in window), 'file:// pages can pick folders');
  // A stand-in for the folder dialog, which a test cannot click.
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), file = (name) => ({ kind: 'file', name, getFile: async () => new File([bytes], name) });
    window.files = [file('Route 10.pdf'), file('Route 2.PDF'), file('notes.txt'), file('JamieEFB_QRH.pdf'), { kind: 'directory', name: 'x.pdf' }]; window.allowed = 'granted';
    window.showDirectoryPicker = async () => ({ queryPermission: async () => allowed, requestPermission: async () => (allowed = 'granted'), async *values() { yield* files; } });
  }, fs.readFileSync(QRH).toString('base64'));
  await page.click('text=Connect folder'); await page.waitForSelector('text=Route 10');
  assert.deepEqual(await page.locator('.doc-row b').allInnerTexts(), ['A320/A321 normal checklist', 'A320 SOP normal checklist', 'JamieEFB QRH', 'Route 2', 'Route 10']); await shot('docs-folder');
  await page.click('.doc-open:has-text("Route 2")'); await drawn(page); await page.click('.doc-reader >> text=Documents');
  await page.evaluate(() => { files.push({ ...files[0], name: 'New.pdf' }); }); await page.click('text=Refresh'); await page.waitForSelector('.doc-open:has-text("New")');
  await page.evaluate(() => { allowed = 'prompt'; }); await page.click('text=Refresh'); await page.click('text=Reconnect folder'); await page.waitForSelector('.doc-open:has-text("New")');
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
