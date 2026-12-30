/* notes.js: Quick notes, a drawing pad for ATC clearances that sits beside any app.
   Ink is stored as vectors in page units (page width = 1000), so it stays sharp and
   lined up with its form at any panel size. */
(function () {
  'use strict';
  const { h } = EFB;
  const W = 1000;
  const INK = {
    dark: { ink: '#f3f6f8', cyan: '#62cfe8', green: '#7be08f', amber: '#ffc552', red: '#ff7a70', bg: '#161d24', rule: '#33414d', label: '#8fa3b3' },
    light: { ink: '#17222b', cyan: '#0a6f8f', green: '#1d7a37', amber: '#9a5b00', red: '#c22a20', bg: '#fbfaf4', rule: '#cfd3cc', label: '#66727a' },
  };
  const TEMPLATES = { blank: 'Blank', grid: 'Grid', craft: 'Clearance', atis: 'ATIS', vectors: 'Vectors', taxi: 'Taxi' };
  EFB.NOTE_TEMPLATES = TEMPLATES;
  const MAX_UNDO = 60;

  let panel, canvas, ctx, bar, pageLabel;
  let open = false, tool = 'pen', penSeen = false;
  let pages = [], cur = 0, hist = new Map(), live = null, view = { s: 1, ox: 0, oy: 0 };
  let ready = false;

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const newPage = (template) => ({ id: uid(), template: template || EFB.state.notes.template, h: aspect(), strokes: [] });
  const page = () => pages[cur];
  const past = () => { const id = page().id; if (!hist.has(id)) hist.set(id, { undo: [], redo: [] }); return hist.get(id); };
  function aspect() {
    if (!canvas || !canvas.clientWidth) return 1300;
    return Math.round(Math.min(2600, Math.max(200, (W * canvas.clientHeight) / canvas.clientWidth)));
  }
  EFB.cleanPages = (raw) => (Array.isArray(raw) ? raw : []).filter((p) => p && Array.isArray(p.strokes)).slice(0, 500).map((p) => ({
    id: uid(), template: TEMPLATES[p.template] ? p.template : 'blank', h: Number.isFinite(p.h) ? Math.min(2600, Math.max(200, p.h)) : 1300,
    strokes: p.strokes.filter((s) => s && Array.isArray(s.p) && s.p.length >= 3 && s.p.length % 3 === 0 && s.p.every(Number.isFinite))
      .map((s) => ({ c: INK.dark[s.c] ? s.c : 'ink', w: Number.isFinite(s.w) ? Math.min(20, Math.max(1, s.w)) : 4, p: s.p })),
  }));

  /* ---------- Saving ---------- */
  let timer;
  const flush = async () => { clearTimeout(timer); timer = null; if (ready) await EFB.big.set('notes', { pages, cur }); };
  const saveSoon = () => { clearTimeout(timer); timer = setTimeout(flush, 350); };
  EFB.notesData = () => ({ pages, cur });

  /* ---------- Drawing ---------- */
  const width = (s, pr) => s.w * (0.45 + 1.1 * pr);
  // Draws the part of a stroke that point i completes: a curve between midpoints.
  function seg(c, s, i) {
    const p = s.p, x = p[i * 3], y = p[i * 3 + 1], r = p[i * 3 + 2];
    c.lineWidth = width(s, r);
    c.beginPath();
    if (i === 0) { c.moveTo(x, y); c.lineTo(x + 0.01, y); }
    else {
      const x1 = p[i * 3 - 3], y1 = p[i * 3 - 2];
      if (i === 1) c.moveTo(x1, y1); else c.moveTo((p[i * 3 - 6] + x1) / 2, (p[i * 3 - 5] + y1) / 2);
      c.quadraticCurveTo(x1, y1, (x1 + x) / 2, (y1 + y) / 2);
    }
    c.stroke();
  }
  function stroke(c, s, pal) {
    c.strokeStyle = pal[s.c]; c.lineCap = c.lineJoin = 'round';
    const n = s.p.length / 3;
    for (let i = 0; i < n; i++) seg(c, s, i);
    tail(c, s);
  }
  function tail(c, s) {
    const p = s.p, n = p.length;
    if (n < 6) return;
    c.beginPath(); c.moveTo((p[n - 6] + p[n - 3]) / 2, (p[n - 5] + p[n - 2]) / 2); c.lineTo(p[n - 3], p[n - 2]); c.stroke();
  }
  function form(c, pg, pal) {
    const H = pg.h;
    c.strokeStyle = pal.rule; c.lineWidth = 2; c.fillStyle = pal.label; c.textBaseline = 'top';
    c.font = '600 24px system-ui, sans-serif';
    const line = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    const rows = (labels, y0, y1) => labels.forEach((t, i) => {
      const y = y0 + ((y1 - y0) * i) / labels.length;
      if (i || y0 > 0) line(0, y, W, y);
      c.fillText(t, 20, y + 14);
    });
    if (pg.template === 'grid') { for (let x = 50; x < W; x += 50) line(x, 0, x, H); for (let y = 50; y < H; y += 50) line(0, y, W, y); }
    if (pg.template === 'craft') rows(['Cleared to', 'Route / SID', 'Altitude', 'Frequency', 'Squawk'], 0, H);
    if (pg.template === 'atis') {
      const y = H / 5; line(W / 2, 0, W / 2, y); c.fillText('Runway', W / 2 + 20, 14);
      rows(['Information', 'Wind', 'Visibility / cloud', 'Temp / dew point', 'QNH'], 0, H);
    }
    if (pg.template === 'vectors') {
      ['Heading', 'Altitude', 'Speed', 'Frequency'].forEach((t, i) => { if (i) line((W / 4) * i, 0, (W / 4) * i, H); c.fillText(t, (W / 4) * i + 16, 14); });
      const n = Math.max(3, Math.round((H - 56) / 130)); for (let i = 0; i < n; i++) line(0, 56 + ((H - 56) * i) / n, W, 56 + ((H - 56) * i) / n);
    }
    if (pg.template === 'taxi') { const y = Math.min(260, H * 0.25); line(W / 2, 0, W / 2, y); c.fillText('Runway', 20, 14); c.fillText('Holding point', W / 2 + 20, 14); line(0, y, W, y); c.fillText('Taxi via', 20, y + 14); }
  }
  const palette = () => INK[EFB.state.notes.paper];
  function redraw() {
    if (!open || !canvas.clientWidth || !page()) return;
    const cw = canvas.clientWidth, ch = canvas.clientHeight, r = Math.min(3, devicePixelRatio || 1);
    if (canvas.width !== Math.round(cw * r) || canvas.height !== Math.round(ch * r)) { canvas.width = Math.round(cw * r); canvas.height = Math.round(ch * r); }
    const pg = page(), pal = palette();
    if (!pg.strokes.length && !live) pg.h = aspect(); // an empty page takes the shape of the panel
    const s = Math.min(cw / W, ch / pg.h);
    view = { s, ox: (cw - W * s) / 2, oy: (ch - pg.h * s) / 2 };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(s * r, 0, 0, s * r, view.ox * r, view.oy * r);
    paint(ctx, pg, pal);
    if (live) stroke(ctx, live, pal);
  }
  function paint(c, pg, pal) {
    c.save(); c.beginPath(); c.rect(0, 0, W, pg.h); c.clip();
    c.fillStyle = pal.bg; c.fillRect(0, 0, W, pg.h);
    form(c, pg, pal);
    for (const s of pg.strokes) stroke(c, s, pal);
    c.restore();
  }

  /* ---------- Editing ---------- */
  function commit(strokes) {
    const p = past();
    p.undo.push(page().strokes); if (p.undo.length > MAX_UNDO) p.undo.shift();
    p.redo = [];
    page().strokes = strokes;
    after();
  }
  function step(from, to) {
    const p = past();
    if (!p[from].length) return;
    p[to].push(page().strokes); page().strokes = p[from].pop();
    after();
  }
  function after() { redraw(); toolbar(); saveSoon(); }

  let active = null, erasing = false, before = null;
  const at = (e) => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left - view.ox) / view.s, (e.clientY - b.top - view.oy) / view.s]; };
  function rub(x, y) {
    const r = 14 / Math.max(view.s, 0.2) / 1.5;
    const keep = page().strokes.filter((s) => {
      const p = s.p, lim = r + s.w;
      for (let i = 0; i < p.length; i += 3) {
        const ax = p[i], ay = p[i + 1], bx = i + 3 < p.length ? p[i + 3] : ax, by = i + 3 < p.length ? p[i + 4] : ay;
        const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
        if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < lim) return false;
      }
      return true;
    });
    if (keep.length !== page().strokes.length) { page().strokes = keep; redraw(); }
  }
  function down(e) {
    if (!ready) return; // saved pages are still loading
    const mode = EFB.state.notes.input;
    if (e.pointerType === 'pen') penSeen = true;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    // Palm rejection: once a stylus has been used, fingers and palms are ignored.
    if (e.pointerType === 'touch' && (mode === 'pen' || (mode === 'auto' && penSeen))) return;
    if (active !== null) { if (e.pointerType !== 'pen') return; cancel(); }
    active = e.pointerId;
    try { canvas.setPointerCapture(active); } catch (x) { /* pointer already gone */ }
    const [x, y] = at(e);
    erasing = tool === 'eraser' || (e.pointerType === 'pen' && (e.buttons & 32) !== 0);
    if (erasing) { before = page().strokes; rub(x, y); return; }
    live = { c: EFB.state.notes.color, w: EFB.state.notes.width, p: [] };
    ctx.strokeStyle = palette()[live.c]; ctx.lineCap = ctx.lineJoin = 'round';
    add(e);
  }
  function add(e) {
    const [x, y] = at(e), p = live.p, n = p.length;
    if (x < 0 || y < 0 || x > W || y > page().h) return;
    if (n && Math.hypot(x - p[n - 3], y - p[n - 2]) < 1.2) return;
    const pr = e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5;
    p.push(+x.toFixed(1), +y.toFixed(1), +pr.toFixed(2));
    seg(ctx, live, p.length / 3 - 1);
  }
  function move(e) {
    if (e.pointerId !== active) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const v of evs.length ? evs : [e]) { if (erasing) rub(...at(v)); else add(v); }
  }
  function up(e) {
    if (e.pointerId !== active) return;
    active = null;
    if (erasing) {
      const now = page().strokes; erasing = false;
      if (now !== before) { page().strokes = before; commit(now); }
    } else if (live) { const s = live; live = null; if (s.p.length) commit([...page().strokes, s]); }
  }
  function cancel(e) {
    if (e && e.pointerId !== active) return;
    active = null; live = null;
    if (erasing) { page().strokes = before; erasing = false; }
    redraw();
  }

  /* ---------- Pages ---------- */
  function turn(i) { cancel(); cur = Math.max(0, Math.min(pages.length - 1, i)); after(); }
  function addPage(t) {
    cancel();
    if (!page().strokes.length) { page().template = t || EFB.state.notes.template; return after(); } // reuse an unused page
    pages.push(newPage(t)); cur = pages.length - 1; after();
  }
  function removePage() {
    cancel();
    const gone = page(), i = cur;
    pages.splice(i, 1); if (!pages.length) pages.push(newPage()); cur = Math.min(i, pages.length - 1);
    after();
    if (gone.strokes.length) EFB.toast('Page deleted', 'Undo', () => { pages.splice(i, 0, gone); cur = i; after(); });
  }
  function exportPng() {
    const pg = page(), c = document.createElement('canvas'), k = 1.6;
    c.width = W * k; c.height = pg.h * k;
    const x = c.getContext('2d'); x.scale(k, k); paint(x, pg, palette());
    c.toBlob((b) => EFB.download(b, `atc-note-${new Date().toISOString().slice(0, 16).replace(/:/g, '')}.png`));
  }

  /* ---------- Panel ---------- */
  const set = (k, v) => { EFB.state.notes[k] = v; EFB.save(); after(); };
  function toolbar() {
    if (!bar || !page()) return;
    const n = EFB.state.notes, pal = palette(), p = past();
    const tb = (icon, label, fn, on, off, word) => {
      const b = EFB.iconBtn(icon, label, fn, { 'aria-pressed': on === undefined ? null : String(on), disabled: off || null });
      if (word) { b.classList.add('worded'); b.append(h('span', {}, word)); } // the word shows when there is room
      return b;
    };
    const small = isSmall(), narrow = document.documentElement.classList.contains('narrow');
    const close = () => tb('close', 'Close notes', () => EFB.notes.toggle(false));
    const short = document.documentElement.classList.contains('short'); // no height to spare: forms share the bottom row
    const chips = () => h('div', { class: 'chips' }, Object.entries(TEMPLATES).map(([k, t]) => h('button', { class: 'chip', 'aria-label': t + ' form', 'aria-pressed': String(page().template === k), onclick: () => { if (page().strokes.length && page().template !== k) addPage(k); else { page().template = k; after(); } } }, t)));
    const focus = bar.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    bar.replaceChildren(...[
      h('div', { class: 'nt-row' },
        tb('pen', 'Pen (P)', () => { tool = 'pen'; toolbar(); }, tool === 'pen', false, 'Pen'), tb('eraser', 'Eraser (E)', () => { tool = 'eraser'; toolbar(); }, tool === 'eraser', false, 'Eraser'),
        tb('undo', 'Undo (Ctrl+Z)', () => step('undo', 'redo'), undefined, !p.undo.length, 'Undo'), tb('redo', 'Redo (Ctrl+Y)', () => step('redo', 'undo'), undefined, !p.redo.length, 'Redo'),
        narrow && h('span', { class: 'grow' }), narrow && close(),
        h('span', { class: 'swatches' }, ['ink', 'cyan', 'green', 'amber', 'red'].map((c) => h('button', { class: 'swatch', style: { '--c': pal[c] }, 'aria-label': c === 'ink' ? 'Default ink' : c + ' ink', 'aria-pressed': String(n.color === c && tool === 'pen'), onclick: () => { tool = 'pen'; set('color', c); } }))),
        h('span', { class: 'swatches' }, [[2.5, 'Fine'], [4, 'Medium'], [8, 'Thick']].map(([w, t]) => h('button', { class: 'nib', style: { '--w': w + 1 + 'px' }, 'aria-label': t + ' line', 'aria-pressed': String(n.width === w), onclick: () => { tool = 'pen'; set('width', w); } }))),
        h('span', { class: 'grow' }),
        small ? null : full() ? tb('side', 'Show beside the app', () => EFB.notes.setView('side')) : tb('expand', 'Fill the screen', () => EFB.notes.setView('full')), !narrow && close()),
      !short && h('div', { class: 'nt-row' }, chips())].filter(Boolean));
    if (focus) { const b = [...bar.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === focus); if (b) b.focus({ preventScroll: true }); }
    pageLabel.replaceChildren(
      tb('left', 'Previous page', () => turn(cur - 1), undefined, cur === 0), h('span', { class: 'count' }, h('span', { class: 'count-word' }, 'Page '), `${cur + 1} / ${pages.length}`), tb('right', 'Next page', () => turn(cur + 1), undefined, cur === pages.length - 1),
      h('button', { class: 'btn small', 'aria-label': 'New page', onclick: () => addPage() }, EFB.icon('plus'), 'New page'), short ? chips() : h('span', { class: 'grow' }),
      h('button', { class: 'btn small', disabled: !page().strokes.length || null, onclick: () => commit([]) }, 'Clear'),
      tb('download', 'Save page as image', exportPng), tb('trash', 'Delete page', removePage));
  }
  const isSmall = () => { const c = document.documentElement.classList; return c.contains('narrow') || c.contains('short'); };
  const full = () => EFB.state.notes.view === 'full';
  const covering = () => full() || isSmall();
  function place() {
    const n = EFB.state.notes, over = open && covering();
    document.getElementById('work').dataset.notes = !open ? 'off' : full() ? 'full' : over ? 'over' : n.side;
    for (const id of ['status', 'dock']) document.getElementById(id).inert = open && full();
    panel.style.setProperty('--np', n.size + '%');
    panel.hidden = !open;
    document.getElementById('stage').inert = over;
    requestAnimationFrame(redraw);
  }
  function resizer() {
    const move = (e) => {
      const b = document.getElementById('work').getBoundingClientRect(), s = EFB.state.notes.side;
      const f = s === 'right' ? (b.right - e.clientX) / b.width : s === 'left' ? (e.clientX - b.left) / b.width : (b.bottom - e.clientY) / b.height;
      nudge(f * 100);
    };
    const nudge = (v) => { EFB.state.notes.size = Math.round(Math.max(20, Math.min(80, v))); grip.setAttribute('aria-valuenow', EFB.state.notes.size); place(); };
    const grip = h('div', {
      class: 'grip', role: 'separator', tabindex: '0', 'aria-label': 'Resize notes', 'aria-valuemin': 20, 'aria-valuemax': 80, 'aria-valuenow': EFB.state.notes.size,
      onpointerdown: (e) => { grip.setPointerCapture(e.pointerId); grip.addEventListener('pointermove', move); e.preventDefault(); },
      onlostpointercapture: () => { grip.removeEventListener('pointermove', move); EFB.save(); },
      onkeydown: (e) => {
        const grow = { right: 'ArrowLeft', left: 'ArrowRight', bottom: 'ArrowUp' }[EFB.state.notes.side], shrink = { right: 'ArrowRight', left: 'ArrowLeft', bottom: 'ArrowDown' }[EFB.state.notes.side];
        if (e.key === grow || e.key === shrink) { e.preventDefault(); nudge(EFB.state.notes.size + (e.key === grow ? 4 : -4)); EFB.save(); }
      },
    });
    return grip;
  }

  EFB.notes = {
    isOpen: () => open, isCovering: () => open && covering(),
    toggle(v) {
      open = v === undefined ? !open : v;
      if (!open) { cancel(); flush(); }
      place(); if (open && ready) toolbar();
      EFB.emit('dock');
    },
    async replace(raw) { pages = EFB.cleanPages(raw.pages); if (!pages.length) pages = [newPage()]; cur = Math.min(pages.length - 1, Math.max(0, raw.cur | 0)); hist = new Map(); await flush(); },
    setView(v) { EFB.state.notes.view = v; EFB.save(); place(); toolbar(); EFB.emit('dock'); },
    key(e, typing) {
      if (!open || typing || !ready) return false;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      const run = mod && k === 'z' ? () => (e.shiftKey ? step('redo', 'undo') : step('undo', 'redo')) : mod && k === 'y' ? () => step('redo', 'undo')
        : mod || e.altKey ? null : { p: () => { tool = 'pen'; toolbar(); }, e: () => { tool = 'eraser'; toolbar(); }, pageup: () => turn(cur - 1), pagedown: () => turn(cur + 1) }[k];
      if (!run) return false;
      e.preventDefault(); run(); return true;
    },
    async init() {
      panel = document.getElementById('notes');
      canvas = h('canvas', { class: 'pad', 'aria-label': 'Drawing area', onpointerdown: down, onpointermove: move, onpointerup: up, onpointercancel: cancel });
      ctx = canvas.getContext('2d');
      // iPadOS starts Scribble, selection and the magnifier from raw touch events.
      for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, (e) => e.preventDefault(), { passive: false });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      bar = h('div', { class: 'nt-bar' }); pageLabel = h('div', { class: 'nt-row nt-foot' });
      panel.append(resizer(), h('div', { class: 'nt-main' }, bar, h('div', { class: 'pad-wrap' }, canvas), pageLabel));
      new ResizeObserver(() => redraw()).observe(canvas);
      EFB.on('layout', () => { place(); toolbar(); }); EFB.on('notes', () => { place(); toolbar(); });
      addEventListener('pagehide', flush);
      document.addEventListener('visibilitychange', () => { if (document.hidden && timer) flush(); });
      const saved = (await EFB.big.get('notes')) || {};
      pages = EFB.cleanPages(saved.pages); if (!pages.length) pages = [newPage()];
      cur = Math.min(pages.length - 1, Math.max(0, saved.cur | 0));
      ready = true;
      if (open) { toolbar(); redraw(); }
    },
  };
})();
