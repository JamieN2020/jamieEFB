/* home.js: clock, flight strip and app grid. */
(function () {
  'use strict';
  const { h } = EFB;
  let root, big, local, date;

  // The current flight, laid out like an ATC flight progress strip.
  EFB.strip = function () {
    const f = EFB.state.flight;
    if (!f.dep && !f.arr) {
      return h('div', { class: 'strip empty' }, h('p', {}, 'No flight loaded'),
        h('button', { class: 'btn small', onclick: () => EFB.go('chartfox') }, 'Add a flight'));
    }
    const cell = (label, val, cls) => h('div', { class: 'cell ' + (cls || '') }, h('small', {}, label), h('b', {}, val || '–'));
    return h('div', { class: 'strip' },
      h('div', { class: 'strip-id' }, h('b', {}, f.callsign || 'FLIGHT'), h('span', {}, [f.type, f.level].filter(Boolean).join('  '))),
      cell('Dep', f.dep), cell('Arr', f.arr), cell('Altn', f.alt),
      f.route && h('div', { class: 'strip-route' }, f.route));
  };

  function grid() {
    return h('div', { class: 'grid', onkeydown: arrows }, EFB.state.apps.filter((a) => !a.hidden).map((a) =>
      h('button', { class: 'app', title: a.desc || null, 'data-app': a.id, onclick: () => EFB.go(a.id) },
        h('span', { class: 'app-face' }, EFB.tile(a), (a.id === 'fenix' || a.id === 'gsx') && h('i', { class: 'dot', 'data-up': String(EFB.up[a.id]) })),
        h('span', { class: 'app-name' }, a.name), a.desc && h('span', { class: 'app-desc' }, a.desc))));
  }
  function arrows(e) {
    const all = [...e.currentTarget.querySelectorAll('.app')], i = all.indexOf(document.activeElement);
    if (i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const top = all[0].offsetTop, cols = Math.max(1, all.filter((x) => x.offsetTop === top).length);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (all[to]) all[to].focus();
  }
  function draw() {
    if (!root) return;
    big = h('div', { class: 'big-clock' }); local = h('span', {}); date = h('span', {});
    root.replaceChildren(h('div', { class: 'home' },
      h('div', { class: 'home-top' },
        h('div', { class: 'clock' }, big, h('div', { class: 'clock-sub' }, local, date)),
        EFB.strip()),
      grid()));
    tick();
  }
  function tick() {
    if (!big) return;
    const d = new Date();
    big.replaceChildren(EFB.time(d, true, EFB.state.clock.seconds), h('small', {}, 'UTC'));
    local.textContent = EFB.time(d, false, false) + ' local';
    date.textContent = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  }
  EFB.page('home', { render(el) { root = el; draw(); } });
  EFB.on('tick', tick);
  for (const t of ['apps', 'clock', 'flight']) EFB.on(t, draw);
  EFB.on('up', (id) => { const d = root && root.querySelector(`[data-app="${id}"] .dot`); if (d) d.dataset.up = String(EFB.up[id]); });
  EFB.on('links', () => root && root.querySelectorAll('.dot').forEach((d) => (d.dataset.up = 'null')));
})();
