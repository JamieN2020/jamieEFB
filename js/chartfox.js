/* chartfox.js: the ChartFox app. A home tab picks airports, and each airport opens in its own tab.
   ChartFox sends X-Frame-Options: SAMEORIGIN, so a web page cannot show it inside itself.
   In the desktop version (see desktop/) every tab is a real embedded browser. In an ordinary
   browser each tab steers one ChartFox window placed over the EFB instead. */
(function () {
  'use strict';
  const { h } = EFB;
  let root, strip, tools, panes, home;
  let tabs = [], current = null, seq = 0; // current: the open tab, or null for the home tab
  const cf = () => EFB.state.chartfox;
  const urlFor = (icao) => cf().link.replace('{ICAO}', encodeURIComponent(icao));

  /* ---------- Tabs ---------- */
  // One named window, reused for every airport, sized to cover the tab's area of the EFB.
  let win = null;
  function floatWindow(url) {
    const r = panes.getBoundingClientRect(), edge = Math.max(0, (outerWidth - innerWidth) / 2);
    const x = Math.round(screenX + edge + r.left), y = Math.round(screenY + Math.max(0, outerHeight - innerHeight - edge) + r.top);
    win = window.open(url, 'jamieefb-chartfox', `popup=yes,left=${x},top=${y},width=${Math.max(360, Math.round(r.width))},height=${Math.max(320, Math.round(r.height - 40))}`);
    if (win) win.focus(); else EFB.toast('Your browser blocked the ChartFox window. Allow pop-ups for this page, or choose a new tab in Settings.');
  }
  const showOutside = (t) => (cf().view === 'window' ? floatWindow(t.url) : EFB.popout(t.url));

  function browser(t) {
    const v = document.createElement('webview');
    v.setAttribute('partition', 'persist:chartfox'); // keeps you logged in between flights
    v.setAttribute('allowpopups', '');
    v.src = t.url;
    const on = (names, fn) => names.split(' ').forEach((n) => v.addEventListener(n, fn));
    on('dom-ready', () => { t.ready = true; });
    on('did-start-loading', () => { t.loading = true; t.failed = false; toolbar(); });
    on('did-stop-loading', () => { t.loading = false; toolbar(); });
    on('did-navigate did-navigate-in-page', (e) => { if (e.isMainFrame !== false) t.url = e.url; toolbar(); });
    on('page-title-updated', (e) => { t.title = e.title; toolbar(); });
    on('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3) { t.failed = true; EFB.toast('ChartFox did not load. Check your internet connection, then press Reload.'); } });
    t.view = v;
    return v;
  }
  function outside(t) {
    return h('div', { class: 'offline' }, h('div', { class: 'card' }, h('h2', {}, `${t.icao} is open in ${cf().view === 'window' ? 'the ChartFox window' : 'another browser tab'}`),
      h('p', {}, 'ChartFox does not let web pages show it inside them, so an ordinary browser has to open it separately. The desktop version of JamieEFB shows it right here. The README explains how to start it.'),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => showOutside(t) }, 'Show charts'), h('button', { class: 'btn', onclick: () => close(t) }, 'Close tab'))));
  }
  function select(t) {
    current = t;
    for (const p of panes.children) { const on = p === (t ? t.pane : home); p.classList.toggle('on', on); p.inert = !on; }
    if (!t) drawHome();
    tabStrip(); toolbar();
  }
  function close(t) {
    const i = tabs.indexOf(t);
    tabs.splice(i, 1); t.pane.remove();
    if (!tabs.length && win && !win.closed) win.close();
    if (current === t) select(tabs[i] || tabs[i - 1] || null); else tabStrip();
  }
  function openAirport(raw) {
    const icao = EFB.icao(raw);
    if (!EFB.isIcao(icao)) return EFB.toast('Enter a four-letter ICAO code, such as EGLL.');
    cf().recent = [icao, ...cf().recent.filter((x) => x !== icao)].slice(0, 8);
    EFB.save();
    let t = tabs.find((x) => x.icao === icao);
    if (!t) {
      t = { id: ++seq, icao, url: urlFor(icao), title: '' };
      t.pane = h('div', { class: 'cf-pane' });
      tabs.push(t); panes.append(t.pane);
      t.pane.append(EFB.desktop ? browser(t) : outside(t));
    }
    select(t);
    if (!EFB.desktop) showOutside(t);
  }
  function tabStrip() {
    const tab = (on, face, label, fn, shut) => h('div', { class: 'cf-tab' + (on ? ' on' : '') }, h('button', { 'aria-label': label, 'aria-current': on ? 'page' : null, onclick: fn }, face), shut && EFB.iconBtn('close', 'Close ' + label, shut));
    strip.replaceChildren(tab(!current, [EFB.icon('home'), 'Airports'], 'Airports', () => select(null)),
      ...tabs.map((t) => tab(t === current, h('b', {}, t.icao), t.icao + ' tab', () => { select(t); if (!EFB.desktop) showOutside(t); }, () => close(t))));
    const on = strip.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function toolbar() {
    const t = current;
    tools.hidden = !t || !t.view;
    if (tools.hidden) return tools.replaceChildren();
    const v = t.view, can = (fn) => { try { return t.ready && v[fn](); } catch (e) { return false; } };
    tools.replaceChildren(
      EFB.iconBtn('left', 'Back', () => v.goBack(), { disabled: !can('canGoBack') || null }), EFB.iconBtn('right', 'Forward', () => v.goForward(), { disabled: !can('canGoForward') || null }),
      EFB.iconBtn(t.loading ? 'close' : 'reload', t.loading ? 'Stop loading' : 'Reload page', () => (t.loading ? v.stop() : reloadTab())),
      EFB.iconBtn('map', `${t.icao} charts`, () => { v.src = urlFor(t.icao); }),
      h('div', { class: 'cf-addr', title: t.url }, (t.title ? t.title + '  ' : '') + t.url.replace(/^https:\/\//, '')),
      EFB.iconBtn('minus', 'Smaller page', () => zoom(-0.5)), EFB.iconBtn('plus', 'Larger page', () => zoom(0.5)),
      EFB.iconBtn('popout', 'Open in your web browser', () => EFB.popout(t.url)));
    tools.classList.toggle('loading', !!t.loading);
  }
  const zoom = (d) => { const v = current.view; if (current.ready) v.setZoomLevel(Math.max(-3, Math.min(5, v.getZoomLevel() + d))); };
  function reloadTab() { if (current && current.view) { if (current.failed || !current.ready) current.view.src = current.url; else current.view.reload(); } }

  EFB.importSimBrief = async function () {
    const user = EFB.state.simbrief.user.trim();
    if (!user) { EFB.toast('Add your SimBrief username first.'); EFB.openSettings('flight'); return; }
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
    try {
      const key = /^\d+$/.test(user) ? 'userid' : 'username';
      const r = await fetch(`https://www.simbrief.com/api/xml.fetcher.php?${key}=${encodeURIComponent(user)}&json=v2`, { signal: c.signal, credentials: 'omit' });
      if (r.status === 400) return EFB.toast('SimBrief has no flight plan for that username or pilot ID.');
      if (!r.ok) throw new Error(r.status);
      const o = await r.json();
      const s = (x) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '');
      const alt = Array.isArray(o.alternate) ? o.alternate[0] : o.alternate;
      const g = o.general || {}, ft = +s(g.initial_altitude);
      const f = {
        callsign: (s(o.atc && o.atc.callsign) || s(g.icao_airline) + s(g.flight_number)).slice(0, 12),
        dep: EFB.icao(s(o.origin && o.origin.icao_code)), arr: EFB.icao(s(o.destination && o.destination.icao_code)), alt: EFB.icao(s(alt && alt.icao_code)),
        type: s(o.aircraft && (o.aircraft.icaocode || o.aircraft.icao_code)).slice(0, 8), level: ft ? 'FL' + String(Math.round(ft / 100)).padStart(3, '0') : '', route: s(g.route).slice(0, 2000),
        airline: /^[A-Z]{3}$/.test(s(g.icao_airline)) ? s(g.icao_airline) : '',
      };
      if (!f.dep || !f.arr) throw new Error('unexpected reply');
      EFB.state.flight = f; EFB.save('flight');
      EFB.toast(`Imported ${f.callsign} ${f.dep} to ${f.arr}`);
    } catch (e) { EFB.toast('Could not reach SimBrief. Check your internet connection, or type the flight in by hand.'); }
    finally { clearTimeout(t); }
  };

  function airport(icao, role) {
    const pinned = cf().pins.includes(icao);
    return h('div', { class: 'airport' },
      h('button', { class: 'airport-open', onclick: () => openAirport(icao) }, role && h('small', {}, role), h('b', {}, icao)),
      EFB.iconBtn('star', pinned ? `Unpin ${icao}` : `Pin ${icao}`, () => {
        cf().pins = pinned ? cf().pins.filter((x) => x !== icao) : [...cf().pins, icao].slice(-24);
        EFB.save(); drawHome();
      }, { 'aria-pressed': String(pinned) }));
  }
  function flightForm() {
    const f = EFB.state.flight;
    const field = (k, label, max, icao) => h('label', { class: 'mini' }, h('span', {}, label), h('input', {
      type: 'text', value: f[k], maxlength: max, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done',
      onchange: (e) => { f[k] = icao ? EFB.icao(e.target.value) : e.target.value.trim().toUpperCase(); e.target.value = f[k]; if (k === 'callsign') f.airline = ''; EFB.save('flight'); },
    }));
    return h('form', { class: 'flight-form', onsubmit: (e) => { e.preventDefault(); document.activeElement.blur(); } },
      field('callsign', 'Callsign', 12), field('dep', 'Departure', 4, true), field('arr', 'Arrival', 4, true), field('alt', 'Alternate', 4, true), field('type', 'Aircraft', 8), field('level', 'Level', 8),
      h('button', { hidden: true, type: 'submit' }));
  }
  const search = () => {
    const input = h('input', { type: 'text', placeholder: 'ICAO code', maxlength: 4, 'aria-label': 'Airport ICAO code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    return h('form', { class: 'search', onsubmit: (e) => { e.preventDefault(); openAirport(input.value); } }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Open charts'));
  };

  function drawHome() {
    if (!root) return;
    const f = EFB.state.flight, c = cf();
    const quick = [[f.dep, 'Departure'], [f.arr, 'Arrival'], [f.alt, 'Alternate']].filter(([x]) => EFB.isIcao(x));
    const group = (title, list) => list.length ? h('section', {}, h('h2', {}, title), h('div', { class: 'airports' }, list)) : null;
    home.replaceChildren(h('div', { class: 'page' },
      h('section', { class: 'card' }, h('div', { class: 'head' }, h('h2', {}, 'Your flight'),
        h('div', { class: 'btns' },
          h('button', { class: 'btn small', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Importing'; await EFB.importSimBrief(); drawHome(); } }, 'Import from SimBrief'),
          (f.dep || f.arr || f.callsign) && h('button', { class: 'btn small', onclick: () => { const old = f; EFB.state.flight = EFB.defaults().flight; EFB.save('flight'); EFB.toast('Flight cleared', 'Undo', () => { EFB.state.flight = old; EFB.save('flight'); }); } }, 'Clear'))),
        flightForm(), f.route && h('p', { class: 'route' }, f.route)),
      search(),
      group('This flight', quick.map(([x, r]) => airport(x, r))),
      group('Pinned', c.pins.map((x) => airport(x))),
      group('Recent', c.recent.filter((x) => !c.pins.includes(x)).map((x) => airport(x))),
      h('p', { class: 'hint' }, EFB.desktop ? 'Each airport opens in its own tab above. Log in to ChartFox once and it is remembered.' : 'Each airport gets a tab above. ChartFox does not let web pages show it inside them, so the charts open in a window over the EFB. The desktop version shows them inside the tab.')));
  }
  EFB.page('chartfox', { render(el) {
    root = el;
    strip = h('nav', { class: 'cf-tabs', 'aria-label': 'Chart tabs' }); tools = h('div', { class: 'cf-tools' });
    home = h('div', { class: 'cf-pane' }); panes = h('div', { class: 'cf-panes' }, home);
    el.append(h('div', { class: 'cf' }, strip, tools, panes)); select(null);
  }, show: () => { if (!current) drawHome(); }, reload: reloadTab });
  EFB.on('flight', () => {
    if (!root) return;
    // Keep the caret where it is when a field in the form triggered this.
    const i = [...root.querySelectorAll('.flight-form input')].indexOf(document.activeElement);
    drawHome();
    if (i >= 0) root.querySelectorAll('.flight-form input')[i].focus();
  });
})();
