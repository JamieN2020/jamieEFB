/* settings.js: the Settings app, including the add-an-app form. */
(function () {
  'use strict';
  const { h } = EFB;
  const S = () => EFB.state;
  let root, body, nav, section = 'connections', editing = null;

  /* ---------- Controls ---------- */
  EFB.seg = function (opts, value, fn, label) {
    const el = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([v, t]) => el.append(h('button', { 'aria-pressed': String(v === value), onclick: (e) => { for (const b of el.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fn(v); } }, t)));
    return el;
  };
  const toggle = (value, fn, label) => h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!value), 'aria-label': label, onclick: (e) => { const v = e.currentTarget.getAttribute('aria-checked') !== 'true'; e.currentTarget.setAttribute('aria-checked', String(v)); fn(v); } }, h('i'));
  const slider = (value, min, max, step, unit, fn, label, live = true) => {
    const out = h('output', {}, value + unit);
    const inp = h('input', { type: 'range', min, max, step, 'aria-label': label, oninput: (e) => { out.textContent = e.target.value + unit; if (live) fn(+e.target.value); }, onchange: (e) => fn(+e.target.value) });
    inp.value = value;
    return h('div', { class: 'slider' }, inp, out);
  };
  const row = (title, hint, control, stack) => h('div', { class: 'row' + (stack ? ' stack' : '') }, h('div', { class: 'row-text' }, h('span', {}, title), hint && h('small', {}, hint)), control);
  const card = (title, ...kids) => h('section', { class: 'card' }, title && h('h2', {}, title), kids);
  const text = (props) => h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', ...props });
  function field(label, input, hint) {
    const id = 'f' + Math.random().toString(36).slice(2), err = h('small', { class: 'err', id: id + 'e', role: 'alert' });
    input.id = id; input.setAttribute('aria-describedby', id + 'e');
    const el = h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('small', {}, hint), err);
    return { el, input, error(m) { err.textContent = m || ''; input.toggleAttribute('aria-invalid', !!m); if (m) input.setAttribute('aria-invalid', 'true'); } };
  }
  const pick = (accept, fn) => { const i = h('input', { type: 'file', accept, onchange: () => i.files[0] && fn(i.files[0]) }); i.click(); };
  const confirmTwice = (label, sure, fn) => h('button', { class: 'btn danger', onclick: (e) => { const b = e.currentTarget; if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = sure; setTimeout(() => { delete b.dataset.sure; b.textContent = label; }, 4000); } }, label);

  /* ---------- Connections ---------- */
  function connection(id) {
    const a = EFB.app(id), l = S().links[id];
    const status = h('p', { class: 'addr', role: 'status' });
    const show = (m) => { const u = EFB.linkUrl(id); status.textContent = m || u || 'Enter an IP address to finish setting this up.'; };
    const ip = field('IP address', text({ value: l.ip, placeholder: '192.168.1.20', inputmode: 'decimal', 'data-mode': 'decimal' }), 'On the simulator PC, open Command Prompt, run ipconfig, and use the IPv4 address.');
    const port = field('Port', text({ value: l.port, maxlength: 5, inputmode: 'numeric', 'data-mode': 'numeric' }), `Default ${EFB.defaults().links[id].port}`);
    const save = () => { EFB.save('links'); show(); };
    ip.input.addEventListener('change', () => {
      const v = ip.input.value.trim(), p = v && EFB.parseHost(v);
      if (v && !p) return ip.error('That isn’t a valid address. Use four numbers from 0 to 255, such as 192.168.1.20.');
      ip.error(); l.ip = p ? p.host : ''; ip.input.value = l.ip;
      if (p && p.port) { l.port = p.port; port.input.value = p.port; port.error(); }
      save();
    });
    port.input.addEventListener('change', () => {
      const p = EFB.parsePort(port.input.value);
      if (!p) return port.error('Use a number from 1 to 65535.');
      port.error(); l.port = p; port.input.value = p; save();
    });
    const fields = h('div', { class: 'fields' }, ip.el, port.el);
    const sync = () => { ip.el.hidden = l.mode !== 'lan'; };
    sync(); show();
    return card(a.name,
      row('Where it runs', null, EFB.seg([['localhost', 'This device (localhost)'], ['lan', 'Another PC (IP address)']], l.mode, (v) => { l.mode = v; sync(); save(); }, 'Where ' + a.name + ' runs'), true),
      fields, status,
      h('div', { class: 'btns' },
        h('button', { class: 'btn primary', onclick: async (e) => {
          const b = e.currentTarget, u = EFB.linkUrl(id);
          if (!u) return show();
          if (EFB.blockedByHttps(u)) return show('Blocked: this page was opened over https. Open index.html from your device instead.');
          b.disabled = true; show(`Testing ${u}`);
          const ok = await EFB.probe(u); b.disabled = false;
          if (u !== EFB.linkUrl(id)) return;
          show(ok ? `Connected to ${u}` : `Nothing answered at ${u}`); status.dataset.ok = ok;
          if (EFB.up[id] !== ok) { EFB.up[id] = ok; EFB.emit('up', id); }
        } }, 'Test connection'),
        h('button', { class: 'btn', onclick: () => EFB.go(id) }, 'Open ' + a.name)));
  }
  const connections = () => [connection('fenix'), connection('gsx')];

  /* ---------- Appearance ---------- */
  function appearance() {
    const t = S().theme, set = (k) => (v) => { t[k] = v; EFB.save('theme'); };
    const papers = [['enroute', 'Enroute chart'], ['approach', 'Approach'], ['dusk', 'Dusk'], ['plain', 'Plain'], ['color', 'Colour'], ['image', 'Your image']];
    const choose = () => pick('image/*', async (f) => {
      try {
        const ok = await EFB.setPhoto(await EFB.shrinkImage(f, 2560));
        t.wallpaper = 'image'; EFB.save('theme'); draw();
        if (!ok) EFB.toast('Image set, but this browser could not store it for next time.');
      } catch (e) { EFB.toast('That file could not be read as an image. Try a JPEG or PNG.'); }
    });
    return [
      card('Theme',
        row('Colours', 'Red protects your night vision in a dark room.', EFB.seg([['deck', 'Flight deck'], ['day', 'Day'], ['night', 'Night'], ['red', 'Red'], ['auto', 'Match device']], t.mode, set('mode'), 'Theme'), true),
        row('Accent', null, h('div', { class: 'swatches' }, ['cyan', 'blue', 'green', 'amber', 'magenta'].map((c) => h('button', { class: 'swatch', style: { '--c': `var(--${c})` }, 'aria-label': c, 'aria-pressed': String(t.accent === c), onclick: () => { set('accent')(c); draw(); } }))))),
      card('Background',
        h('div', { class: 'papers' }, papers.map(([v, n]) => h('button', { class: 'paper p-' + v, style: { '--c': t.color }, 'aria-pressed': String(t.wallpaper === v), onclick: () => { if (v === 'image' && !EFB.getPhoto()) return choose(); set('wallpaper')(v); draw(); } }, h('i'), n))),
        t.wallpaper === 'color' && row('Background colour', null, h('input', { type: 'color', value: t.color, 'aria-label': 'Background colour', oninput: (e) => set('color')(e.target.value) })),
        row('Your own image', 'JPEG or PNG. Stored only on this device.', h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: choose }, EFB.getPhoto() ? 'Replace image' : 'Upload image'), EFB.getPhoto() && h('button', { class: 'btn small', onclick: async () => { await EFB.setPhoto(null); if (t.wallpaper === 'image') t.wallpaper = 'enroute'; EFB.save('theme'); draw(); } }, 'Remove'))),
        row('Dim', null, slider(t.dim, 0, 80, 5, '%', set('dim'), 'Dim background')),
        row('Blur', null, slider(t.blur, 0, 30, 1, 'px', set('blur'), 'Blur background'))),
      card('Clock and name',
        row('Show the airline’s logo', 'Replaces the JamieEFB logo when your callsign matches an airline.', toggle(S().airlineLogo, (v) => { S().airlineLogo = v; EFB.save('title'); }, 'Show the airline’s logo')),
        row('Name', 'Shown in the top bar.', text({ value: S().title, maxlength: 30, 'aria-label': 'EFB name', onchange: (e) => { S().title = e.target.value.trim() || 'JamieEFB'; e.target.value = S().title; EFB.save('title'); } })),
        row('24-hour local time', 'UTC is always 24-hour.', toggle(S().clock.h24, (v) => { S().clock.h24 = v; EFB.save('clock'); }, '24-hour local time')),
        row('Show seconds', null, toggle(S().clock.seconds, (v) => { S().clock.seconds = v; EFB.save('clock'); }, 'Show seconds'))),
    ];
  }

  /* ---------- Sizes ---------- */
  function sizes() {
    const z = S().size, set = (k) => (v) => { z[k] = v; EFB.save('size'); };
    return [card('Sizes',
      // Applied on release: resizing the page under a finger would move the slider away from it.
      row('Interface', 'Text, buttons and bars.', slider(z.ui, 75, 160, 5, '%', set('ui'), 'Interface size', false)),
      row('Home icons', null, slider(z.icon, 56, 150, 2, 'px', set('icon'), 'Home icon size')),
      row('Home button', 'The button at the start of the dock.', EFB.seg([['normal', 'Normal'], ['large', 'Large'], ['huge', 'Extra large']], z.home, set('home'), 'Home button size'), true),
      row('Top bar', 'A taller bar shows a bigger logo.', EFB.seg([['normal', 'Normal'], ['large', 'Large'], ['huge', 'Extra large']], z.bar, set('bar'), 'Top bar size'), true),
      row('App names on the home screen', null, toggle(z.labels, set('labels'), 'App names on the home screen')),
      row('Dock position', 'Automatic uses the left on wide screens and the bottom on tall ones.', EFB.seg([['auto', 'Automatic'], ['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']], z.dock, set('dock'), 'Dock position'), true),
      h('p', { class: 'hint' }, 'Embedded apps have their own size. Use the minus and plus buttons in the top bar while the app is open.')),
    card('Screen', row('Keep the screen on', navigator.wakeLock ? 'Uses more battery on a tablet.' : 'This browser does not support this.', toggle(S().awake, (v) => { S().awake = v; EFB.save('awake'); }, 'Keep the screen on')))];
  }

  /* ---------- Apps ---------- */
  const COLORS = ['#2c6e9b', '#3b7d57', '#b3661e', '#8a7a2c', '#a0433c', '#7a4f8f', '#2f7f86', '#566472'];
  function apps() {
    if (editing) return editor();
    const list = S().apps;
    const move = (i, d) => { const [a] = list.splice(i, 1); list.splice(i + d, 0, a); EFB.save('apps'); draw(); const b = body.querySelectorAll('.app-row')[i + d]; const btn = b && b.querySelector(d < 0 ? '[data-m=up]:not(:disabled)' : '[data-m=down]:not(:disabled)'); if (btn) btn.focus(); };
    return [
      h('button', { class: 'btn primary add', onclick: () => { editing = { id: null, name: '', desc: '', url: '', icon: { type: 'glyph', value: 'globe' }, color: COLORS[0], open: 'embed', zoom: 100, dock: true, hidden: false }; draw(true); } }, EFB.icon('plus'), 'Add app'),
      card('Your apps', list.map((a, i) => h('div', { class: 'app-row' + (a.hidden ? ' off' : '') }, EFB.tile(a),
        h('div', { class: 'row-text' }, h('span', {}, a.name), h('small', {}, a.url || a.desc)),
        h('div', { class: 'app-actions' },
          EFB.iconBtn('up', `Move ${a.name} up`, () => move(i, -1), { 'data-m': 'up', disabled: i === 0 || null }),
          EFB.iconBtn('down', `Move ${a.name} down`, () => move(i, 1), { 'data-m': 'down', disabled: i === list.length - 1 || null }),
          EFB.iconBtn('pin', `Show ${a.name} in the dock`, () => { a.dock = !a.dock; EFB.save('apps'); draw(); }, { 'aria-pressed': String(a.dock) }),
          a.id !== 'settings' && EFB.iconBtn(a.hidden ? 'eyeoff' : 'eye', a.hidden ? `Show ${a.name}` : `Hide ${a.name}`, () => { a.hidden = !a.hidden; EFB.save('apps'); draw(); }),
          EFB.iconBtn('pen', `Edit ${a.name}`, () => { editing = JSON.parse(JSON.stringify(a)); draw(true); }))))),
    ];
  }
  function editor() {
    const e = editing, builtin = EFB.BUILTINS.includes(e.id);
    const back = () => { editing = null; draw(true); };
    const preview = h('div', { class: 'preview' });
    const paint = () => preview.replaceChildren(EFB.tile(e), h('b', {}, name.input.value || 'App name'), h('small', {}, desc.input.value));
    const name = field('Name', text({ value: e.name, maxlength: 40, autocapitalize: 'words', oninput: () => { name.error(); paint(); } }));
    const desc = field('Description', text({ value: e.desc, maxlength: 120, autocapitalize: 'sentences', oninput: () => paint() }));
    const url = field('Website', text({ value: e.url, placeholder: 'https://example.com', inputmode: 'url', 'data-mode': 'url', oninput: () => url.error() }), 'A website, or a local address such as 192.168.1.20:8080.');
    const iconBox = h('div', { class: 'icon-box' });
    const letters = text({ value: e.icon.type === 'text' ? e.icon.value : '', maxlength: 8, placeholder: 'MET', 'aria-label': 'Letters or emoji', oninput: (x) => { const v = x.target.value.trim(); if (v) { e.icon = { type: 'text', value: v }; paint(); } } });
    const drawIcon = (kind) => {
      if (kind === 'glyph') iconBox.replaceChildren(h('div', { class: 'glyphs' }, EFB.GLYPHS.map((g) => EFB.iconBtn(g, g + ' icon', () => { e.icon = { type: 'glyph', value: g }; drawIcon('glyph'); paint(); }, { 'aria-pressed': String(e.icon.type === 'glyph' && e.icon.value === g) }))));
      if (kind === 'text') { iconBox.replaceChildren(letters, h('small', {}, 'Up to four letters or one emoji look best.')); }
      if (kind === 'image') iconBox.replaceChildren(h('button', { class: 'btn', onclick: () => pick('image/*', async (f) => { try { e.icon = { type: 'image', value: await EFB.shrinkImage(f, 192, true) }; paint(); } catch (x) { EFB.toast('That file could not be read as an image. Try a PNG or JPEG.'); } }) }, e.icon.type === 'image' ? 'Change picture' : 'Choose picture'));
    };
    const save = (ev) => {
      ev.preventDefault();
      const n = name.input.value.trim(), u = builtin ? '' : EFB.parseUrl(url.input.value);
      name.error(n ? '' : 'Give the app a name.');
      if (!builtin) url.error(u ? '' : 'Enter a web address, such as https://example.com.');
      if (!n) return name.input.focus();
      if (!builtin && !u) return url.input.focus();
      Object.assign(e, { name: n, desc: desc.input.value.trim(), url: u });
      const added = !e.id;
      if (e.id) S().apps[S().apps.findIndex((a) => a.id === e.id)] = e;
      else { e.id = 'app-' + Date.now().toString(36); const at = S().apps.findIndex((a) => a.id === 'settings'); S().apps.splice(at === -1 ? S().apps.length : at, 0, e); }
      EFB.save('apps'); EFB.toast(added ? `${e.name} is on your home screen` : `${e.name} saved`); back();
    };
    const remove = () => {
      const i = S().apps.findIndex((a) => a.id === e.id), gone = S().apps[i], sc = S().shortcuts['app:' + e.id];
      S().apps.splice(i, 1); delete S().shortcuts['app:' + e.id]; EFB.save('apps'); back();
      EFB.toast(`${gone.name} deleted`, 'Undo', () => { S().apps.splice(i, 0, gone); if (sc) S().shortcuts['app:' + gone.id] = sc; EFB.save('apps'); draw(); });
    };
    drawIcon(e.icon.type); paint();
    return [h('form', { class: 'card editor', onsubmit: save, novalidate: true },
      h('div', { class: 'head' }, h('h2', {}, e.id ? 'Edit app' : 'Add app'), preview),
      name.el, desc.el, !builtin && url.el,
      h('div', { class: 'field' }, h('label', {}, 'Icon'), EFB.seg([['glyph', 'Symbol'], ['text', 'Letters or emoji'], ['image', 'Picture']], e.icon.type, drawIcon, 'Icon type'), iconBox),
      h('div', { class: 'field' }, h('label', {}, 'Icon colour'), h('div', { class: 'swatches' }, COLORS.map((c, i) => h('button', { class: 'swatch', style: { '--c': c }, 'aria-label': 'Colour ' + (i + 1), 'aria-pressed': String(e.color === c), onclick: (x) => { e.color = c; for (const b of x.currentTarget.parentNode.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === x.currentTarget)); paint(); } })), h('input', { type: 'color', value: e.color, 'aria-label': 'Custom colour', oninput: (x) => { e.color = x.target.value; for (const b of x.target.parentNode.querySelectorAll('button')) b.setAttribute('aria-pressed', 'false'); paint(); } }))),
      !builtin && row('Open', 'Some sites refuse to load inside another page. If yours stays blank, use a new tab.', EFB.seg([['embed', 'Inside the EFB'], ['window', 'In a new tab']], e.open, (v) => (e.open = v), 'Open'), true),
      row('Show in the dock', null, toggle(e.dock, (v) => (e.dock = v), 'Show in the dock')),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary', type: 'submit' }, e.id ? 'Save' : 'Add app'), h('button', { class: 'btn', onclick: back }, 'Cancel'),
        e.id && !builtin && h('span', { class: 'grow' }), e.id && !builtin && h('button', { class: 'btn danger', onclick: remove }, 'Delete app')))];
  }

  /* ---------- Shortcuts ---------- */
  function shortcuts() {
    const sc = S().shortcuts;
    const names = { home: 'Home', notes: 'Quick notes', settings: 'Settings', keyboard: 'On-screen keyboard', fullscreen: 'Full screen', reload: 'Reload app' };
    const label = (k) => names[k] || (EFB.app(k.slice(4)) || {}).name;
    const line = (k) => {
      const b = h('button', { class: 'btn small combo', 'aria-label': `Shortcut for ${label(k)}: ${EFB.comboText(sc[k])}`, onclick: () => record(b, k) }, EFB.comboText(sc[k]));
      return row(label(k), null, h('div', { class: 'btns' }, b, EFB.iconBtn('close', `Clear shortcut for ${label(k)}`, () => { delete sc[k]; EFB.save(); draw(); }, { disabled: !sc[k] || null })));
    };
    function record(b, k) {
      if (EFB.recording) EFB.recording();
      b.textContent = 'Press keys'; b.classList.add('on');
      const stop = () => { removeEventListener('keydown', on, true); removeEventListener('pointerdown', stop, true); EFB.recording = null; draw(); };
      const on = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Escape') return stop();
        const c = EFB.comboOf(e);
        if (!c) return;
        const used = Object.keys(sc).find((x) => sc[x] === c && x !== k);
        if (used) delete sc[used];
        sc[k] = c; EFB.save(); stop();
        if (used) EFB.toast(`${EFB.comboText(c)} moved here from ${label(used)}`);
      };
      EFB.recording = stop;
      addEventListener('keydown', on, true); setTimeout(() => EFB.recording === stop && addEventListener('pointerdown', stop, true));
    }
    return [
      card('General', Object.keys(names).map(line)),
      card('Apps', S().apps.filter((a) => a.id !== 'notes' && a.id !== 'settings').map((a) => line('app:' + a.id))),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { const own = Object.fromEntries(Object.entries(sc).filter(([k]) => k.startsWith('app:app-'))); const d = EFB.defaults().shortcuts, taken = Object.values(d); for (const k of Object.keys(own)) if (taken.includes(own[k])) delete own[k]; S().shortcuts = { ...d, ...own }; EFB.save(); draw(); } }, 'Restore default shortcuts')),
      h('p', { class: 'hint' }, 'While you are typing or clicking inside an embedded app, the browser sends keys to that app. Click the top bar or dock first to use a shortcut. Some combinations, such as Ctrl + T, belong to the browser and can’t be used.'),
    ];
  }

  /* ---------- Notes, flight, keyboard ---------- */
  function notes() {
    const n = S().notes, set = (k) => (v) => { n[k] = v; EFB.save('notes'); };
    return [card('Quick notes',
      row('Open notes', 'You can also switch with the button at the top of the notes.', EFB.seg([['full', 'Full screen'], ['side', 'Beside the app']], n.view, set('view'), 'Open notes'), true),
      row('Panel position', 'Used when notes open beside the app.', EFB.seg([['left', 'Left'], ['right', 'Right'], ['bottom', 'Bottom']], n.side, set('side'), 'Panel position'), true),
      row('Panel size', 'You can also drag its edge.', slider(n.size, 20, 80, 1, '%', set('size'), 'Panel size')),
      row('New pages use', null, EFB.seg(Object.entries(EFB.NOTE_TEMPLATES), n.template, set('template'), 'New pages use'), true),
      row('Paper', null, EFB.seg([['dark', 'Dark'], ['light', 'Light']], n.paper, set('paper'), 'Paper')),
      row('Draw with', 'Automatic ignores your palm once a stylus has touched the page.', EFB.seg([['auto', 'Automatic'], ['pen', 'Stylus only'], ['any', 'Anything']], n.input, set('input'), 'Draw with'), true),
      h('button', { class: 'btn', onclick: () => EFB.notes.toggle(true) }, 'Open quick notes'))];
  }
  function flight() {
    const link = field('Airport page address', text({ value: S().chartfox.link, inputmode: 'url', 'data-mode': 'url', onchange: (e) => {
      const v = e.target.value.trim();
      if (!v.includes('{ICAO}') || !EFB.parseUrl(v.replace('{ICAO}', 'EGLL'))) return link.error('Enter a web address that contains {ICAO}.');
      link.error(); S().chartfox.link = v; EFB.save();
    } }), '{ICAO} is replaced with the airport code. Change this only if ChartFox moves its pages.');
    return [
      card('SimBrief', row('Username or pilot ID', 'Used to import your latest flight plan. It is sent only to simbrief.com, when you press Import.', text({ value: S().simbrief.user, maxlength: 60, 'aria-label': 'SimBrief username or pilot ID', onchange: (e) => { S().simbrief.user = e.target.value.trim(); EFB.save(); } })),
        h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => EFB.importSimBrief() }, 'Import latest flight'))),
      card('ChartFox', row('Open charts', EFB.desktop ? 'In this desktop version, charts open in tabs inside the ChartFox app.' : 'ChartFox does not let web pages show it inside them. The desktop version of JamieEFB can.', !EFB.desktop && EFB.seg([['window', 'Window over the EFB'], ['tab', 'New tab']], S().chartfox.view, (v) => { S().chartfox.view = v; EFB.save(); }, 'Open charts'), true), link.el),
    ];
  }
  function keyboard() {
    const o = S().osk, set = (k, again) => (v) => { o[k] = v; EFB.save('osk'); if (again) draw(); };
    return [card('On-screen keyboard',
      row('Use the on-screen keyboard', 'Appears when you tap a text box, and replaces your device’s own keyboard there.', toggle(o.enabled, set('enabled', true), 'Use the on-screen keyboard')),
      o.enabled && row('Show it', null, EFB.seg([['touch', 'When using touch'], ['always', 'Always']], o.when, set('when'), 'Show it'), true),
      o.enabled && row('Key size', null, slider(o.size, 70, 140, 5, '%', set('size'), 'Key size')),
      o.enabled && row('Try it', null, text({ placeholder: 'Tap here to type', 'aria-label': 'Try the keyboard' })),
      h('p', { class: 'hint' }, 'It types into this EFB’s own text boxes. Browsers don’t let one page type into another, so Fenix, GSX and other embedded apps use your device’s keyboard.'))];
  }

  /* ---------- Backup ---------- */
  function data() {
    return [card('Backup',
      h('p', {}, 'Everything is stored in this browser on this device. Save a backup to move your setup to a tablet, or before clearing browser data. PDFs you added in Documents are not in the backup.'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn primary', onclick: () => EFB.download(new Blob([JSON.stringify({ jamieefb: 1, settings: S(), notes: EFB.notesData(), photo: EFB.getPhoto() })], { type: 'application/json' }), `jamieefb-backup-${new Date().toISOString().slice(0, 10)}.json`) }, 'Save backup'),
        h('button', { class: 'btn', onclick: () => pick('.json,application/json', restore) }, 'Restore backup'))),
    card('Reset', h('p', {}, 'Settings go back to how they started, including your added apps. Notes are kept.'),
      confirmTwice('Reset settings', 'Press again to reset', async () => { S().theme.wallpaper = 'enroute'; await EFB.setPhoto(null); EFB.state = EFB.defaults(); EFB.save(); location.hash = ''; location.reload(); }))];
  }
  async function restore(file) {
    let d;
    try { d = JSON.parse(await EFB.readFile(file, 'readAsText')); } catch (e) { d = null; }
    if (!d || d.jamieefb !== 1 || !d.settings) return EFB.toast('That file isn’t a JamieEFB backup. Nothing was changed.');
    const go = async () => {
      if (d.notes) await EFB.notes.replace(d.notes);
      const ok = typeof d.photo === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(d.photo);
      await EFB.setPhoto(ok ? d.photo : null);
      EFB.state = EFB.sanitize(d.settings); EFB.save(); location.reload();
    };
    body.replaceChildren(card('Restore this backup?', h('p', {}, 'This replaces your current settings and notes on this device.'),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: go }, 'Replace and restore'), h('button', { class: 'btn', onclick: () => draw() }, 'Cancel'))));
  }

  /* ---------- Layout ---------- */
  const SECTIONS = [['connections', 'Connections', 'link', connections], ['appearance', 'Appearance', 'palette', appearance], ['sizes', 'Sizes', 'size', sizes], ['apps', 'Apps', 'grid', apps],
    ['shortcuts', 'Shortcuts', 'command', shortcuts], ['notes', 'Quick notes', 'pen', notes], ['flight', 'Flight and charts', 'map', flight], ['keyboard', 'Keyboard', 'keyboard', keyboard], ['data', 'Backup and reset', 'save', data]];
  function draw(top) {
    if (!root) return;
    nav.replaceChildren(...SECTIONS.map(([id, n, i]) => h('button', { 'aria-current': id === section ? 'page' : null, onclick: () => { section = id; editing = null; draw(true); } }, EFB.icon(i), n)));
    const act = body.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    body.replaceChildren(...SECTIONS.find((s) => s[0] === section)[3]().filter(Boolean));
    if (top) { body.scrollTop = 0; const c = nav.querySelector('[aria-current]'); c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    else if (act) { const el = [...body.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === act); if (el) el.focus({ preventScroll: true }); }
  }
  function show() {
    const t = EFB.settingsTarget; EFB.settingsTarget = null;
    if (t) { section = t.section; editing = t.arg && EFB.app(t.arg) ? JSON.parse(JSON.stringify(EFB.app(t.arg))) : null; draw(true); }
    else if (!editing) draw(); // keep a half-finished form as it was
  }
  EFB.page('settings', {
    render(el) { root = el; nav = h('nav', { class: 'set-nav', 'aria-label': 'Settings sections' }); body = h('div', { class: 'set-body' }); el.append(h('div', { class: 'settings' }, nav, body)); show(); },
    show,
  });
})();
