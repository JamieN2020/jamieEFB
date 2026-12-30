/* shell.js: status bar, dock, opening and closing apps, shortcuts, connection checks. */
(function () {
  'use strict';
  const { h } = EFB;
  const $ = (id) => document.getElementById(id);
  const views = {}; // id -> {el, ...}; kept alive so an embedded app keeps its place when you leave it
  const PAGES = {}; // built-in pages register {render(el), show?()}
  let current = 'home';
  EFB.page = (id, def) => (PAGES[id] = def);

  /* ---------- Clock ---------- */
  EFB.time = function (d, utc, withSeconds) {
    const c = EFB.state.clock;
    const o = { hour: '2-digit', minute: '2-digit', hourCycle: utc || c.h24 ? 'h23' : 'h12', timeZone: utc ? 'UTC' : undefined };
    if (withSeconds) o.second = '2-digit';
    return new Intl.DateTimeFormat('en-GB', o).format(d);
  };

  /* ---------- Connection status ---------- */
  EFB.up = { fenix: null, gsx: null };
  async function check() {
    if (document.hidden) return;
    await Promise.all(['fenix', 'gsx'].map(async (id) => {
      const url = EFB.linkUrl(id);
      const ok = url && !EFB.blockedByHttps(url) ? await EFB.probe(url) : false;
      if (url !== EFB.linkUrl(id)) return; // settings changed while we waited
      if (EFB.up[id] !== ok) { EFB.up[id] = ok; EFB.emit('up', id); }
    }));
  }

  /* ---------- Embedded apps ---------- */
  const isLink = (id) => id === 'fenix' || id === 'gsx';
  const urlOf = (a) => (isLink(a.id) ? EFB.linkUrl(a.id) : a.url);

  EFB.frame = function (url, title) {
    // Without allow-top-navigation, an embedded site cannot replace the EFB itself.
    return h('iframe', {
      src: url, title, referrerpolicy: 'no-referrer',
      sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-pointer-lock allow-storage-access-by-user-activation',
      allow: 'fullscreen; autoplay; clipboard-read; clipboard-write; gamepad; encrypted-media',
    });
  };
  EFB.zoomFrame = function (f, z) {
    const k = z / 100;
    f.style.width = f.style.height = 100 / k + '%';
    f.style.transform = `scale(${k})`;
  };

  function mountFrame(v, a) {
    v.url = urlOf(a);
    v.iframe = EFB.frame(v.url, a.name);
    EFB.zoomFrame(v.iframe, a.zoom);
    v.el.replaceChildren(v.iframe);
  }
  function offlinePanel(v, a, url) {
    const l = EFB.state.links[a.id];
    const tips = [];
    if (!url) tips.push(`Enter the IP address of the PC running ${a.name}.`);
    else if (EFB.blockedByHttps(url)) tips.push('This page was opened over https, and browsers block it from loading http addresses on your network. Open index.html from your device instead.');
    else {
      tips.push(a.id === 'fenix' ? 'Start the simulator and load the Fenix A320, then wait for the Fenix app to finish starting.' : 'Start the simulator with GSX running, and check that its remote control option is switched on.');
      if (l.mode === 'localhost') tips.push('“localhost” means this device. On a tablet, switch to the IP address of your simulator PC.');
      else tips.push('Check that this device is on the same network as the PC.', `Allow port ${l.port} through Windows Firewall for private networks.`);
      tips.push('If your browser asks to access devices on your local network, allow it.');
    }
    v.iframe = null;
    v.el.replaceChildren(h('div', { class: 'offline' }, h('div', { class: 'card' },
      EFB.tile(a), h('h2', {}, url ? `${a.name} isn’t answering` : `${a.name} needs an address`),
      url && h('p', { class: 'addr' }, url), h('ul', {}, tips.map((t) => h('li', {}, t))),
      h('div', { class: 'btns' },
        url && h('button', { class: 'btn primary', onclick: () => load(a.id) }, 'Try again'),
        h('button', { class: url ? 'btn' : 'btn primary', onclick: () => EFB.openSettings('connections') }, 'Connection settings'),
        url && h('button', { class: 'btn', onclick: () => mountFrame(v, a) }, 'Load anyway')))));
  }
  async function load(id) {
    const a = EFB.app(id), v = views[id];
    if (!a || !v) return;
    const url = urlOf(a), turn = (v.turn = (v.turn || 0) + 1);
    if (!isLink(id)) return mountFrame(v, a);
    if (!url || EFB.blockedByHttps(url)) return offlinePanel(v, a, url);
    v.iframe = null;
    v.el.replaceChildren(h('div', { class: 'offline' }, h('p', { class: 'connecting' }, `Connecting to ${url}`)));
    const ok = await EFB.probe(url);
    if (views[id] !== v || v.turn !== turn || v.iframe) return;
    if (EFB.up[id] !== ok) { EFB.up[id] = ok; EFB.emit('up', id); }
    ok ? mountFrame(v, a) : offlinePanel(v, a, url);
  }
  // When a simulator comes online while its "isn't answering" page is open, load it.
  EFB.on('up', (id) => { if (EFB.up[id] && views[id] && !views[id].iframe && current === id) load(id); });

  EFB.popout = (url) => { if (url) window.open(url, '_blank', 'noopener,noreferrer'); };

  /* ---------- Navigation ---------- */
  EFB.go = function (id) {
    const a = EFB.app(id);
    if (id === 'notes') return EFB.notes.toggle();
    if (a && !EFB.BUILTINS.includes(id) && a.open === 'window') return EFB.popout(a.url);
    const hash = '#/' + id;
    if (location.hash !== hash) location.hash = hash; // keeps the browser's Back button working
    route(id);
  };
  const hashId = () => { try { return decodeURIComponent(location.hash.replace(/^#\//, '')) || 'home'; } catch (e) { return 'home'; } };
  function route(id) {
    const a = EFB.app(id);
    if (id === 'notes' || (id !== 'home' && !a) || (a && !EFB.BUILTINS.includes(id) && a.open === 'window')) id = 'home';
    current = id;
    if (!views[id]) {
      views[id] = { el: h('section', { class: 'view view-' + (PAGES[id] ? id : 'frame'), 'aria-label': a ? a.name : 'Home' }) };
      $('stage').append(views[id].el);
      if (PAGES[id]) PAGES[id].render(views[id].el); else load(id);
    } else if (PAGES[id] && PAGES[id].show) PAGES[id].show();
    for (const [k, v] of Object.entries(views)) { v.el.classList.toggle('active', k === id); v.el.inert = k !== id; }
    if (EFB.notes.isCovering()) EFB.notes.toggle(false);
    document.title = a ? `${a.name} | ${EFB.state.title}` : EFB.state.title;
    status(); dock();
  }
  EFB.current = () => current;
  EFB.closeApp = function (id) {
    if (views[id]) { views[id].el.remove(); delete views[id]; }
    if (current === id) EFB.go('home'); else dock();
  };
  EFB.openSettings = (section, arg) => { EFB.settingsTarget = { section, arg }; EFB.go('settings'); };
  function reload() {
    const v = views[current];
    if (!v) return;
    if (PAGES[current]) { if (PAGES[current].reload) PAGES[current].reload(); return; }
    load(current);
  }
  function setZoom(delta) {
    const a = EFB.app(current), v = views[current];
    a.zoom = Math.min(200, Math.max(50, a.zoom + delta));
    if (v.iframe) EFB.zoomFrame(v.iframe, a.zoom);
    EFB.save(); status();
  }
  function fullscreen() {
    const d = document, el = d.documentElement;
    const on = d.fullscreenElement || d.webkitFullscreenElement;
    const fn = on ? d.exitFullscreen || d.webkitExitFullscreen : el.requestFullscreen || el.webkitRequestFullscreen;
    if (!fn) return EFB.toast('This browser does not support full screen.');
    const r = fn.call(on ? d : el);
    if (r && r.catch) r.catch(() => EFB.toast('The browser refused full screen.'));
  }

  /* ---------- Status bar ---------- */
  let clockEl;
  function status() {
    const a = EFB.app(current), framed = a && !PAGES[current];
    const dot = (id) => h('button', { class: 'link-dot', 'data-up': String(EFB.up[id]), title: 'Connection settings', onclick: () => EFB.openSettings('connections') },
      h('i'), h('span', {}, id === 'fenix' ? 'Fenix' : 'GSX'), h('span', { class: 'sr' }, EFB.up[id] ? 'connected' : 'not connected'));
    clockEl = h('span', { class: 'bar-clock' });
    $('status').replaceChildren(
      h('div', { class: 'bar-left' }, h('strong', {}, a ? a.name : 'Home'),
        framed && h('div', { class: 'bar-tools' },
          EFB.iconBtn('reload', 'Reload app', reload),
          EFB.iconBtn('minus', 'Smaller', () => setZoom(-10)), h('span', { class: 'zoom' }, a.zoom + '%'), EFB.iconBtn('plus', 'Larger', () => setZoom(10)),
          EFB.iconBtn('popout', 'Open in a new tab', () => EFB.popout(urlOf(a))),
          EFB.iconBtn('gear', 'App settings', () => (isLink(current) ? EFB.openSettings('connections') : EFB.openSettings('apps', current))),
          EFB.iconBtn('close', 'Close app', () => EFB.closeApp(current)))),
      h('div', { class: 'bar-right' }, dot('fenix'), dot('gsx'), clockEl, EFB.iconBtn('expand', 'Full screen', fullscreen), EFB.brand()));
    tick();
  }
  function tick() {
    if (clockEl) clockEl.textContent = EFB.time(new Date(), true, false) + 'z';
    EFB.emit('tick');
  }

  /* ---------- Dock ---------- */
  function dock() {
    const btn = (label, face, fn, on, running) => h('button', { class: 'dock-btn', 'aria-label': label, title: label, 'aria-current': on ? 'page' : null, 'data-running': running || null, onclick: fn }, face);
    $('dock').replaceChildren(
      h('button', { class: 'dock-btn home-btn', 'aria-label': 'Home', title: 'Home', 'aria-current': current === 'home' ? 'page' : null, onclick: () => EFB.go('home') }, EFB.icon('home')),
      h('div', { class: 'dock-apps' }, EFB.state.apps.filter((a) => a.dock && !a.hidden).map((a) =>
        btn(a.name, EFB.tile(a), () => EFB.go(a.id), a.id === 'notes' ? EFB.notes.isOpen() : current === a.id, !!views[a.id] && !PAGES[a.id]))),
      ...(EFB.state.osk.enabled ? [btn('On-screen keyboard', EFB.icon('keyboard'), () => EFB.osk.toggle(), EFB.osk.visible())] : []),
      h('button', { class: 'dock-btn notes-btn' + (EFB.state.apps.some((a) => a.id === 'notes' && a.dock && !a.hidden) ? ' spare' : ''), 'aria-label': 'Quick notes', title: 'Quick notes', 'aria-pressed': String(EFB.notes.isOpen()), onclick: () => EFB.notes.toggle() }, EFB.icon('pen')));
  }

  /* ---------- Keyboard shortcuts ---------- */
  EFB.comboOf = (e) => (/^(Control|Alt|Shift|Meta|OS|AltGraph)/.test(e.key) || /^(Control|Alt|Shift|Meta|OS)/.test(e.code) || !e.code ? null
    : (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.metaKey ? 'Meta+' : '') + e.code);
  EFB.comboText = (c) => (c ? c.replace(/Key|Digit/g, '').replace('Meta', 'Cmd/Win').replace(/\+/g, ' + ') : 'Not set');
  EFB.typing = (t) => !!t && (t.isContentEditable || (t.tagName === 'INPUT' && !/^(checkbox|radio|range|color|file|button)$/.test(t.type)) || t.tagName === 'TEXTAREA');
  const ACTIONS = {
    home: () => EFB.go('home'), notes: () => EFB.notes.toggle(), settings: () => EFB.go('settings'), fullscreen, reload,
    keyboard: () => { if (!EFB.state.osk.enabled) { EFB.state.osk.enabled = true; EFB.save('osk'); EFB.osk.toggle(true); } else EFB.osk.toggle(); },
  };
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || EFB.recording) return;
    const combo = EFB.comboOf(e);
    if (!combo) return;
    const typing = EFB.typing(e.target);
    if (!(typing && !/Ctrl|Alt|Meta/.test(combo) && !/^F\d/.test(combo))) {
      const hit = Object.entries(EFB.state.shortcuts).find(([, c]) => c === combo);
      if (hit) {
        e.preventDefault();
        if (e.repeat) return;
        return hit[0].startsWith('app:') ? EFB.go(hit[0].slice(4)) : ACTIONS[hit[0]]();
      }
    }
    if (EFB.notes.key(e, typing)) return;
    if (e.key === 'Escape') { if (EFB.osk.visible()) EFB.osk.toggle(false); else if (EFB.notes.isOpen()) EFB.notes.toggle(false); }
  });

  /* ---------- Keep the screen on ---------- */
  let lock = null;
  async function awake() {
    if (!navigator.wakeLock) return;
    if (EFB.state.awake && !document.hidden && !lock) {
      try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); } catch (e) { lock = null; }
    } else if (!EFB.state.awake && lock) lock.release();
  }

  EFB.shell = {
    init() {
      EFB.on('up', status); EFB.on('clock', status); EFB.on('flight', status); EFB.on('title', () => { document.title = EFB.state.title; status(); });
      EFB.on('apps', () => {
        for (const id of Object.keys(views)) {
          if (PAGES[id]) continue;
          const a = EFB.app(id), v = views[id];
          if (!a) EFB.closeApp(id); else if (!isLink(id) && v.url !== a.url) { v.el.remove(); delete views[id]; }
        }
        dock(); status();
      });
      EFB.on('links', () => { for (const id of ['fenix', 'gsx']) if (views[id] && views[id].url !== EFB.linkUrl(id)) { views[id].el.remove(); delete views[id]; } EFB.up.fenix = EFB.up.gsx = null; status(); dock(); check(); });
      EFB.on('dock', dock); EFB.on('osk', dock); EFB.on('awake', awake);
      addEventListener('hashchange', () => { if (hashId() !== current) route(hashId()); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { check(); awake(); } });
      setInterval(tick, 1000); setInterval(check, 15000);
      route(hashId()); check(); awake();
    },
  };
})();
