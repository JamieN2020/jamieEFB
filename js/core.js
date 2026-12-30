/* core.js: shared helpers, saved state, and connection logic. */
(function () {
  'use strict';
  const EFB = (window.EFB = {});

  // True in the desktop version, which can show ChartFox inside a tab (see desktop/main.js).
  EFB.desktop = / Electron\//.test(navigator.userAgent);

  /* ---------- DOM helper ---------- */
  // h('button', {class, onclick, 'aria-label'}, ...children). Text is always inserted as text.
  EFB.h = function (tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c);
    if (tag === 'button' && !el.hasAttribute('type')) el.type = 'button';
    if (tag === 'input' && EFB.osk) EFB.osk.prepare(el);
    return el;
  };

  /* ---------- Events ---------- */
  const bus = {};
  EFB.on = (name, fn) => (bus[name] = bus[name] || []).push(fn);
  EFB.emit = (name, arg) => (bus[name] || []).forEach((fn) => fn(arg));

  /* ---------- Defaults ---------- */
  EFB.BUILTINS = ['fenix', 'gsx', 'chartfox', 'navigraph', 'notes', 'documents', 'flappy', 'settings'];
  const app = (id, name, desc, glyph, color) => ({ id, name, desc, icon: { type: 'glyph', value: glyph }, color, url: '', open: 'embed', zoom: 100, dock: true, hidden: false });
  EFB.defaults = () => ({
    v: 1,
    title: 'JamieEFB',
    links: {
      fenix: { mode: 'localhost', ip: '', port: 8083 },
      gsx: { mode: 'localhost', ip: '', port: 8744 },
    },
    theme: { mode: 'deck', accent: 'cyan', wallpaper: 'enroute', color: '#31506b', dim: 0, blur: 0 },
    size: { ui: 100, icon: 84, labels: true, dock: 'auto', home: 'large', bar: 'large' },
    clock: { h24: true, seconds: true },
    awake: false,
    airlineLogo: true,
    flappyBest: 0,
    docsDark: false,
    apps: [
      app('fenix', 'Fenix EFB', 'A320 tablet', 'plane', '#2c6e9b'),
      app('gsx', 'GSX Remote', 'Ground services', 'truck', '#b3661e'),
      app('chartfox', 'ChartFox', 'Airport charts', 'map', '#3b7d57'),
      app('navigraph', 'Navigraph', 'Dispatch and flight plans', 'compass', '#7a4fa3'),
      app('notes', 'Quick notes', 'ATC scratchpad', 'pen', '#8a7a2c'),
      app('documents', 'Documents', 'Checklists and PDFs', 'book', '#a0433c'),
      { ...app('flappy', 'Flappy Bird', 'For the cruise', 'bird', '#2f7f86'), dock: false },
      app('settings', 'Settings', 'Set up your EFB', 'gear', '#566472'),
    ],
    shortcuts: {
      home: 'Alt+KeyH', notes: 'Alt+KeyN', settings: 'Alt+KeyS', keyboard: 'Alt+KeyK', fullscreen: 'Alt+KeyF', reload: 'Alt+KeyR',
      'app:fenix': 'Alt+Digit1', 'app:gsx': 'Alt+Digit2', 'app:chartfox': 'Alt+Digit3', 'app:documents': 'Alt+Digit4', 'app:navigraph': 'Alt+Digit5',
    },
    notes: { view: 'full', side: 'right', size: 42, template: 'blank', input: 'auto', paper: 'dark', color: 'ink', width: 4 },
    osk: { enabled: false, when: 'touch', size: 100 },
    chartfox: { view: 'window', link: 'https://chartfox.org/{ICAO}', pins: [], recent: [] },
    simbrief: { user: '' },
    flight: { callsign: '', dep: '', arr: '', alt: '', type: '', level: '', route: '', airline: '' },
  });

  /* ---------- Validation (saved data and imported backups both pass through here) ---------- */
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const oneOf = (v, list, d) => (list.includes(v) ? v : d);
  const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== '' && v !== null ? Math.min(hi, Math.max(lo, +v)) : d);
  const str = (v, max, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
  const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
  EFB.icao = (v) => str(v, 40).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  EFB.isIcao = (v) => /^[A-Z][A-Z0-9]{3}$/.test(v);

  EFB.parsePort = (v) => { const s = String(v).trim(); return /^\d{1,5}$/.test(s) && +s >= 1 && +s <= 65535 ? +s : null; };

  // Accepts "192.168.1.20", "gaming-pc.local", or a pasted "http://192.168.1.20:8083/".
  EFB.parseHost = (v) => {
    let s = String(v).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    let port = null;
    const m = s.match(/^(.*):(\d+)$/);
    if (m) { port = EFB.parsePort(m[2]); if (port === null) return null; s = m[1]; }
    if (/^[\d.]+$/.test(s)) {
      const p = s.split('.');
      if (p.length !== 4 || !p.every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && +x <= 255)) return null;
      if (s === '0.0.0.0') return null;
      return { host: s, port };
    }
    return /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/.test(s) ? { host: s, port } : null;
  };

  // Only http(s) addresses are allowed, which rules out javascript: and data: links.
  EFB.parseUrl = (v) => {
    let s = String(v || '').trim();
    if (!s || /\s/.test(s)) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
      if (/^(javascript|data|vbscript|file|blob|about|mailto):/i.test(s)) return null;
      const local = /^(localhost|\d+\.\d+\.\d+\.\d+|[^/:]+\.local)([:/]|$)/i.test(s);
      s = (local ? 'http://' : 'https://') + s;
    }
    try {
      const u = new URL(s);
      if (!/^https?:$/.test(u.protocol) || !u.hostname) return null;
      if (u.hostname !== 'localhost' && !u.hostname.includes('.') && !u.port && !u.hostname.startsWith('[')) return null;
      return u.href;
    } catch (e) { return null; }
  };

  function cleanIcon(i, d) {
    if (!isObj(i)) return d;
    if (i.type === 'image' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(i.value)) return { type: 'image', value: i.value };
    if (i.type === 'text' && str(i.value, 16)) return { type: 'text', value: str(i.value, 16) };
    if (i.type === 'glyph' && /^[a-z]+$/.test(i.value)) return { type: 'glyph', value: i.value };
    return d;
  }

  EFB.sanitize = function (raw) {
    const d = EFB.defaults();
    if (!isObj(raw)) return d;
    const g = (k) => (isObj(raw[k]) ? raw[k] : {});
    const s = d;
    s.title = str(raw.title, 30).trim() || d.title;
    for (const id of ['fenix', 'gsx']) {
      const l = isObj(g('links')[id]) ? g('links')[id] : {};
      const host = l.ip ? EFB.parseHost(l.ip) : null;
      s.links[id] = { mode: oneOf(l.mode, ['localhost', 'lan'], 'localhost'), ip: host ? host.host : '', port: EFB.parsePort(l.port) || d.links[id].port };
    }
    const t = g('theme');
    s.theme = {
      mode: oneOf(t.mode, ['deck', 'day', 'night', 'red', 'auto'], 'deck'),
      accent: oneOf(t.accent, ['cyan', 'green', 'amber', 'magenta', 'blue'], 'cyan'),
      wallpaper: oneOf(t.wallpaper, ['enroute', 'approach', 'dusk', 'plain', 'color', 'image'], 'enroute'),
      color: hex(t.color, d.theme.color), dim: num(t.dim, 0, 80, 0), blur: num(t.blur, 0, 30, 0),
    };
    const z = g('size');
    s.size = { ui: num(z.ui, 75, 160, 100), icon: num(z.icon, 56, 150, 84), labels: z.labels !== false, dock: oneOf(z.dock, ['auto', 'left', 'right', 'bottom'], 'auto'), home: oneOf(z.home, ['normal', 'large', 'huge'], 'large'), bar: oneOf(z.bar, ['normal', 'large', 'huge'], 'large') };
    s.clock = { h24: g('clock').h24 !== false, seconds: g('clock').seconds !== false };
    s.awake = raw.awake === true;
    s.docsDark = raw.docsDark === true;
    s.airlineLogo = raw.airlineLogo !== false;
    s.flappyBest = Math.floor(num(raw.flappyBest, 0, 1e6, 0));

    const saved = Array.isArray(raw.apps) ? raw.apps.filter(isObj) : [];
    const seen = new Set();
    const list = [];
    for (const a of saved) {
      const id = str(a.id, 40);
      const base = d.apps.find((x) => x.id === id);
      const url = base ? '' : EFB.parseUrl(a.url);
      if (!/^[a-z0-9-]+$/.test(id) || seen.has(id) || (!base && !url)) continue;
      seen.add(id);
      list.push({
        id, url, name: str(a.name, 40).trim() || (base ? base.name : 'App'), desc: str(a.desc, 120, base ? base.desc : ''),
        icon: cleanIcon(a.icon, base ? base.icon : { type: 'glyph', value: 'globe' }), color: hex(a.color, base ? base.color : '#566472'),
        open: oneOf(a.open, ['embed', 'window'], 'embed'), zoom: num(a.zoom, 50, 200, 100), dock: a.dock === true,
        hidden: a.hidden === true && id !== 'settings',
      });
    }
    // Built-in apps added since this was saved go in just before Settings.
    for (const a of d.apps) if (!seen.has(a.id)) { const at = list.findIndex((x) => x.id === 'settings'); list.splice(at < 0 ? list.length : at, 0, a); }
    s.apps = list;

    if (isObj(raw.shortcuts)) {
      s.shortcuts = {};
      for (const [k, v] of Object.entries(raw.shortcuts)) {
        const okKey = /^(home|notes|settings|keyboard|fullscreen|reload)$/.test(k) || (k.startsWith('app:') && list.some((a) => 'app:' + a.id === k));
        if (okKey && typeof v === 'string' && /^((Ctrl|Alt|Shift|Meta)\+)*[A-Za-z0-9]+$/.test(v)) s.shortcuts[k] = v;
      }
    }
    // Built-in apps added since this was saved get their shortcut if it is free.
    for (const a of d.apps) {
      const k = 'app:' + a.id, c = EFB.defaults().shortcuts[k];
      if (c && !seen.has(a.id) && !Object.values(s.shortcuts).includes(c)) s.shortcuts[k] = c;
    }
    const n = g('notes');
    s.notes = {
      view: oneOf(n.view, ['full', 'side'], 'full'),
      side: oneOf(n.side, ['left', 'right', 'bottom'], 'right'), size: num(n.size, 20, 80, 42),
      template: oneOf(n.template, ['blank', 'grid', 'craft', 'atis', 'vectors', 'taxi'], 'blank'),
      input: oneOf(n.input, ['auto', 'pen', 'any'], 'auto'), paper: oneOf(n.paper, ['dark', 'light'], 'dark'),
      color: oneOf(n.color, ['ink', 'cyan', 'green', 'amber', 'red'], 'ink'), width: num(n.width, 1, 20, 4),
    };
    const o = g('osk');
    s.osk = { enabled: o.enabled === true, when: oneOf(o.when, ['touch', 'always'], 'touch'), size: num(o.size, 70, 140, 100) };
    const c = g('chartfox');
    const codes = (x, max) => (Array.isArray(x) ? [...new Set(x.map(EFB.icao).filter(EFB.isIcao))].slice(0, max) : []);
    s.chartfox = {
      view: oneOf(c.view, ['window', 'tab'], 'window'),
      link: EFB.parseUrl(str(c.link, 300).replace('{ICAO}', 'ICAO')) && /\{ICAO\}/.test(c.link) ? c.link : d.chartfox.link,
      pins: codes(c.pins, 24), recent: codes(c.recent, 8),
    };
    s.simbrief = { user: str(g('simbrief').user, 60) };
    const f = g('flight');
    s.flight = { callsign: str(f.callsign, 12), dep: EFB.icao(f.dep), arr: EFB.icao(f.arr), alt: EFB.icao(f.alt), type: str(f.type, 8), level: str(f.level, 8), route: str(f.route, 2000), airline: /^[A-Z]{3}$/.test(f.airline) ? f.airline : '' };
    return s;
  };

  /* ---------- Saving ---------- */
  const KEY = 'jamieefb.settings';
  let storageOk = true;
  function load() {
    try { return EFB.sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); }
    catch (e) { if (!(e instanceof SyntaxError)) storageOk = false; return EFB.defaults(); }
  }
  EFB.state = load();
  EFB.storageOk = () => storageOk;
  // Mutate EFB.state, then call save(topic). Listeners re-render from the topic.
  EFB.save = function (topic) {
    try { localStorage.setItem(KEY, JSON.stringify(EFB.state)); storageOk = true; }
    catch (e) {
      if (storageOk) EFB.toast('Settings could not be saved. This browser is blocking storage, or it is full.');
      storageOk = false;
    }
    if (topic) EFB.emit(topic);
  };
  EFB.app = (id) => EFB.state.apps.find((a) => a.id === id);

  /* Larger items (notes, wallpaper photo) live in IndexedDB, with memory as the fallback. */
  const mem = {};
  let dbp;
  const db = () => (dbp = dbp || new Promise((ok, no) => {
    const r = indexedDB.open('jamieefb', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => no(r.error);
  }));
  const tx = async (mode, fn) => {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction('kv', mode);
      const r = fn(t.objectStore('kv'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  EFB.big = {
    async get(k) { try { const v = await tx('readonly', (s) => s.get(k)); return v === undefined ? mem[k] : v; } catch (e) { return mem[k]; } },
    async set(k, v) { mem[k] = v; try { await tx('readwrite', (s) => s.put(v, k)); return true; } catch (e) { return false; } },
    async del(k) { delete mem[k]; try { await tx('readwrite', (s) => s.delete(k)); } catch (e) { /* memory copy is gone already */ } },
  };

  /* ---------- Connections ---------- */
  EFB.linkUrl = (id) => {
    const l = EFB.state.links[id];
    if (l.mode === 'lan' && !l.ip) return null;
    return `http://${l.mode === 'lan' ? l.ip : 'localhost'}:${l.port}/`;
  };
  // An https page is not allowed to load http addresses on the network.
  EFB.blockedByHttps = (url) => location.protocol === 'https:' && /^http:/.test(url) && !/^http:\/\/(localhost|127\.)/.test(url);
  // The reply is opaque, but it only resolves when something is answering at that address.
  EFB.probe = async (url, ms = 4000) => {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), ms);
    try { await fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: c.signal }); return true; }
    catch (e) { return false; }
    finally { clearTimeout(t); }
  };

  /* ---------- Toasts and downloads ---------- */
  EFB.toast = function (text, action, fn) {
    const box = document.getElementById('toasts');
    const el = EFB.h('div', { class: 'toast' }, EFB.h('span', {}, text),
      action && EFB.h('button', { class: 'btn small', onclick: () => { el.remove(); fn(); } }, action));
    box.append(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), action ? 8000 : 4500);
  };
  EFB.download = function (blob, name) {
    const a = EFB.h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  EFB.readFile = (file, how) => new Promise((ok, no) => {
    const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r[how](file);
  });
  // Shrinks a picked picture so it stores compactly. square=true pads it for app icons.
  EFB.shrinkImage = async function (file, max, square) {
    const src = await EFB.readFile(file, 'readAsDataURL');
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('not an image')); img.src = src; });
    const iw = img.naturalWidth || max, ih = img.naturalHeight || max;
    const k = Math.min(1, max / Math.max(iw, ih)) || 1;
    const w = Math.max(1, Math.round(iw * k)), hh = Math.max(1, Math.round(ih * k)), side = Math.max(w, hh);
    const c = document.createElement('canvas');
    c.width = square ? side : w; c.height = square ? side : hh;
    c.getContext('2d').drawImage(img, (c.width - w) / 2, (c.height - hh) / 2, w, hh);
    return square ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
  };
})();
