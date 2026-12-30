/* chartfox.js: flight details, SimBrief import, and ChartFox airport pages. */
(function () {
  'use strict';
  const { h } = EFB;
  let root, shown = null;
  const cf = () => EFB.state.chartfox;
  const urlFor = (icao) => cf().link.replace('{ICAO}', encodeURIComponent(icao));

  function openAirport(raw) {
    const icao = EFB.icao(raw);
    if (!EFB.isIcao(icao)) return EFB.toast('Enter a four-letter ICAO code, such as EGLL.');
    cf().recent = [icao, ...cf().recent.filter((x) => x !== icao)].slice(0, 8);
    EFB.save();
    if (cf().open === 'embed') shown = icao; else EFB.popout(urlFor(icao));
    draw();
  }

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
      };
      if (!f.dep || !f.arr) throw new Error('unexpected reply');
      EFB.state.flight = f; EFB.save('flight');
      EFB.toast(`Imported ${f.callsign} ${f.dep} to ${f.arr}`);
    } catch (e) { EFB.toast('Could not reach SimBrief. Check your internet connection, or type the flight in by hand.'); }
    finally { clearTimeout(t); }
  };

  function airport(icao, role) {
    const pinned = cf().pins.includes(icao);
    return h('div', { class: 'airport' + (shown === icao ? ' on' : '') },
      h('button', { class: 'airport-open', onclick: () => openAirport(icao) }, role && h('small', {}, role), h('b', {}, icao)),
      EFB.iconBtn('star', pinned ? `Unpin ${icao}` : `Pin ${icao}`, () => {
        cf().pins = pinned ? cf().pins.filter((x) => x !== icao) : [...cf().pins, icao].slice(-24);
        EFB.save(); draw();
      }, { 'aria-pressed': String(pinned) }));
  }
  function flightForm() {
    const f = EFB.state.flight;
    const field = (k, label, max, icao) => h('label', { class: 'mini' }, h('span', {}, label), h('input', {
      type: 'text', value: f[k], maxlength: max, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done',
      onchange: (e) => { f[k] = icao ? EFB.icao(e.target.value) : e.target.value.trim().toUpperCase(); e.target.value = f[k]; EFB.save('flight'); },
    }));
    return h('form', { class: 'flight-form', onsubmit: (e) => { e.preventDefault(); document.activeElement.blur(); } },
      field('callsign', 'Callsign', 12), field('dep', 'Departure', 4, true), field('arr', 'Arrival', 4, true), field('alt', 'Alternate', 4, true), field('type', 'Aircraft', 8), field('level', 'Level', 8),
      h('button', { hidden: true, type: 'submit' }));
  }
  const search = () => {
    const input = h('input', { type: 'text', placeholder: 'ICAO code', maxlength: 4, 'aria-label': 'Airport ICAO code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    return h('form', { class: 'search', onsubmit: (e) => { e.preventDefault(); openAirport(input.value); } }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Open charts'));
  };

  function draw() {
    if (!root) return;
    const f = EFB.state.flight, c = cf();
    if (c.open !== 'embed') shown = null;
    const quick = [[f.dep, 'Departure'], [f.arr, 'Arrival'], [f.alt, 'Alternate']].filter(([x]) => EFB.isIcao(x));
    if (shown) {
      const old = root.querySelector('iframe');
      const keep = old && old.dataset.icao === shown ? old : null;
      const strip = h('div', { class: 'cf-strip' },
        h('button', { class: 'btn small', onclick: () => { shown = null; draw(); } }, 'Back'),
        [...new Set([shown, ...quick.map(([x]) => x), ...c.pins])].map((x) => h('button', { class: 'chip', 'aria-pressed': String(x === shown), onclick: () => openAirport(x) }, x)),
        h('span', { class: 'grow' }), h('button', { class: 'btn small', onclick: () => EFB.popout(urlFor(shown)) }, 'Open in a new tab'));
      if (keep) { root.querySelector('.cf-strip').replaceWith(strip); return; }
      const fr = EFB.frame(urlFor(shown), 'ChartFox ' + shown); fr.dataset.icao = shown;
      root.replaceChildren(h('div', { class: 'cf-view' }, strip, h('div', { class: 'cf-frame' }, fr)));
      return;
    }
    const group = (title, list) => list.length ? h('section', {}, h('h2', {}, title), h('div', { class: 'airports' }, list)) : null;
    const seg = EFB.seg([['window', 'In a new tab'], ['embed', 'Inside the EFB']], c.open, (v) => { c.open = v; EFB.save(); draw(); }, 'Open charts');
    root.replaceChildren(h('div', { class: 'page' },
      h('section', { class: 'card' }, h('div', { class: 'head' }, h('h2', {}, 'Your flight'),
        h('div', { class: 'btns' },
          h('button', { class: 'btn small', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Importing'; await EFB.importSimBrief(); draw(); } }, 'Import from SimBrief'),
          (f.dep || f.arr || f.callsign) && h('button', { class: 'btn small', onclick: () => { const old = f; EFB.state.flight = EFB.defaults().flight; EFB.save('flight'); EFB.toast('Flight cleared', 'Undo', () => { EFB.state.flight = old; EFB.save('flight'); }); } }, 'Clear'))),
        flightForm(), f.route && h('p', { class: 'route' }, f.route)),
      search(),
      group('This flight', quick.map(([x, r]) => airport(x, r))),
      group('Pinned', c.pins.map((x) => airport(x))),
      group('Recent', c.recent.filter((x) => !c.pins.includes(x)).map((x) => airport(x))),
      h('section', { class: 'cf-how' }, h('h2', {}, 'Open charts'), seg,
        h('p', { class: 'hint' }, c.open === 'embed' ? 'If ChartFox stays blank or won’t let you log in here, switch back to a new tab. Browsers often block logins for sites shown inside another page.' : 'You stay logged in to ChartFox in your browser as normal.'))));
  }
  EFB.page('chartfox', { render(el) { root = el; draw(); }, show: () => { if (!shown) draw(); }, reload() { const f = root.querySelector('iframe'); if (f) f.src = f.src; } });
  EFB.on('flight', () => {
    if (!root) return;
    // Keep the caret where it is when a field in the form triggered this.
    const i = [...root.querySelectorAll('.flight-form input')].indexOf(document.activeElement);
    draw();
    if (i >= 0) root.querySelectorAll('.flight-form input')[i].focus();
  });
})();
