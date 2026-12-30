/* documents.js: the Documents app, a PDF library and viewer.
   PDFs come from three places: the ones built into js/documents-data.js, the documents folder
   (read by the desktop version, or by Chrome and Edge once connected), and copies added on this device. */
(function () {
  'use strict';
  const { h } = EFB;
  const desk = window.jamieDesktop; // set by desktop/preload.js
  let root, listEl, readerEl, folder = [], added = [], handle = null, folderState = 'none', doc = null, busy = null;

  /* ---------- Loading the viewer ---------- */
  const script = (src) => new Promise((ok, no) => { const s = h('script', { src }); s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  let engine;
  // Loaded on first use. The single-file version has all of this inside it already.
  const loadEngine = () => (engine = engine || (async () => {
    if (document.readyState === 'loading') await new Promise((ok) => addEventListener('DOMContentLoaded', ok, { once: true }));
    if (!EFB.DOCS) await script('js/documents-data.js');
    if (!window.pdfjsWorker) await script('js/vendor/pdf.worker.min.js'); // on file:// pages it has to run in the page, not as a worker
    if (!window.pdfjsLib) await script('js/vendor/pdf.min.js');
  })().catch((e) => { engine = null; throw e; }));

  /* ---------- Where documents come from ---------- */
  const isPdf = (name) => /\.pdf$/i.test(name) && !name.startsWith('.');
  const title = (file) => file.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim() || file;
  const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });

  async function readFolder(ask) {
    try {
      if (desk) {
        folder = (await desk.listDocuments()).filter(isPdf).map((f) => ({ file: f, name: title(f), read: () => desk.readDocument(f) }));
        folderState = 'on';
      } else if (handle) {
        let p = await handle.queryPermission({ mode: 'read' });
        if (p !== 'granted' && ask) p = await handle.requestPermission({ mode: 'read' });
        if (p !== 'granted') { folderState = 'paused'; folder = []; return; }
        const found = [];
        for await (const f of handle.values()) if (f.kind === 'file' && isPdf(f.name)) found.push({ file: f.name, name: title(f.name), read: async () => new Uint8Array(await (await f.getFile()).arrayBuffer()) });
        folder = found; folderState = 'on';
      }
    } catch (e) { folder = []; folderState = 'lost'; }
    folder.sort(byName);
  }
  async function connect() {
    let picked;
    try { picked = await window.showDirectoryPicker({ id: 'jamieefb-documents', mode: 'read' }); }
    catch (e) { if (e.name !== 'AbortError') EFB.toast('The browser would not open that folder.'); return; }
    handle = picked; await EFB.big.set('docs-folder', handle);
    await readFolder(true); drawList();
    if (folderState === 'on') EFB.toast(folder.length ? `Connected. ${folder.length} PDF${folder.length === 1 ? '' : 's'} found.` : 'Connected, but there are no PDFs in that folder yet.');
  }
  async function add(files) {
    let ok = 0, lost = false;
    for (const f of files) {
      const buf = await EFB.readFile(f, 'readAsArrayBuffer').catch(() => null);
      if (!buf || !new TextDecoder('latin1').decode(buf.slice(0, 1024)).includes('%PDF-')) { EFB.toast(`${f.name} is not a PDF, so it was skipped.`); continue; }
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (!(await EFB.big.set('doc:' + id, buf))) lost = true;
      added.push({ id, file: f.name, name: title(f.name) }); ok++;
    }
    if (!ok) return;
    added.sort(byName); await EFB.big.set('docs', added); drawList();
    EFB.toast(lost ? 'Added for now, but this browser could not store it for next time.' : ok === 1 ? 'Document added' : `${ok} documents added`);
  }
  const choose = () => { const i = h('input', { type: 'file', accept: '.pdf,application/pdf', multiple: true, onchange: () => add([...i.files]) }); i.click(); };
  async function remove(d) {
    added = added.filter((x) => x !== d); drawList(); await EFB.big.set('docs', added);
    // The file itself goes once Undo is no longer on offer.
    const t = setTimeout(() => EFB.big.del('doc:' + d.id), 9000);
    EFB.toast(`${d.name} removed`, 'Undo', async () => { clearTimeout(t); added.push(d); added.sort(byName); drawList(); await EFB.big.set('docs', added); });
  }

  /* ---------- Library ---------- */
  function drawList() {
    const row = (d, extra) => h('div', { class: 'doc-row' }, h('button', { class: 'doc-open', onclick: () => open(d) }, h('span', { class: 'doc-ico' }, EFB.icon('book')), h('span', { class: 'row-text' }, h('b', {}, d.name), h('small', {}, d.desc || d.file))), extra);
    const inFolder = new Set(folder.map((f) => f.file));
    const built = (EFB.DOCS || []).map((d) => ({ ...d, read: async () => fromBase64(d.data), ...(inFolder.has(d.file) ? { read: folder.find((f) => f.file === d.file).read } : {}) })); // the folder's copy wins
    const extra = folder.filter((f) => !built.some((d) => d.file === f.file));
    const section = (name, rows, after) => (rows.length || after) && h('section', {}, h('h2', {}, name), rows.length ? h('div', { class: 'docs' }, rows) : null, after);
    const canPick = !desk && 'showDirectoryPicker' in window;
    const note = desk ? h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => desk.openDocuments() }, 'Open the documents folder'), h('button', { class: 'btn', onclick: refresh }, 'Refresh'))
      : folderState === 'on' ? h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: refresh }, 'Refresh'), h('button', { class: 'btn', onclick: connect }, 'Choose another folder'))
        : folderState === 'paused' ? h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: async () => { await readFolder(true); drawList(); } }, 'Reconnect folder'), h('span', { class: 'hint' }, 'Your browser asks again when you reopen the EFB.'))
          : canPick ? h('div', {}, h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: connect }, 'Connect folder')),
            h('p', { class: 'hint' }, folderState === 'lost' ? 'The folder could not be read. It may have been moved. Connect it again.' : 'Choose the documents folder inside your JamieEFB folder. Any PDF you put there will show here.')) : null;
    const empty = folderState === 'on' && !extra.length && h('p', { class: 'hint' }, 'Put PDFs in the documents folder, then press Refresh.');
    listEl.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'head' }, h('h2', {}, 'Documents'), h('button', { class: 'btn primary', onclick: choose }, EFB.icon('plus'), 'Add PDFs')),
      section('Included', built.map((d) => row(d))),
      (note || extra.length > 0) && section('Documents folder', extra.map((d) => row(d)), h('div', { class: 'doc-note' }, empty, note)),
      added.length > 0 && section('Added on this device', added.map((d) => row({ ...d, read: async () => { const b = await EFB.big.get('doc:' + d.id); if (!b) throw new Error('missing'); return new Uint8Array(b.slice(0)); } }, EFB.iconBtn('trash', 'Remove ' + d.name, () => remove(d)))))));
  }
  async function refresh() { await readFolder(false); if (listEl) drawList(); }

  /* ---------- Viewer ---------- */
  let scale = 1, fit = true, pages = [], watcher, timer, scroller, label, zoomLabel;
  const show = (reading) => { listEl.hidden = reading; readerEl.hidden = !reading; };
  function closeDoc() {
    busy = null; clearTimeout(timer); if (watcher) watcher.disconnect();
    if (doc) doc.destroy(); doc = null; pages = [];
    readerEl.replaceChildren(); show(false); drawList();
  }
  async function open(d) {
    const turn = (busy = {});
    show(true);
    const dark = () => EFB.state.docsDark;
    label = h('span', { class: 'count' }); zoomLabel = h('span', { class: 'zoom' });
    scroller = h('div', { class: 'doc-scroll' + (dark() ? ' dark' : ''), tabindex: '0', 'aria-label': d.name, onscroll: where });
    const darkBtn = EFB.iconBtn('eye', 'Dark pages', () => { EFB.state.docsDark = !dark(); EFB.save(); scroller.classList.toggle('dark', dark()); darkBtn.setAttribute('aria-pressed', String(dark())); }, { 'aria-pressed': String(!!dark()) });
    readerEl.replaceChildren(h('div', { class: 'cf-tools' }, h('button', { class: 'btn small', onclick: closeDoc }, EFB.icon('left'), 'Documents'), h('strong', { class: 'doc-title' }, d.name),
      EFB.iconBtn('up', 'Previous page', () => jump(-1)), label, EFB.iconBtn('down', 'Next page', () => jump(1)),
      EFB.iconBtn('minus', 'Zoom out', () => zoom(scale / 1.2)), zoomLabel, EFB.iconBtn('plus', 'Zoom in', () => zoom(scale * 1.2)), EFB.iconBtn('expand', 'Fit to width', () => { fit = true; layout(); }), darkBtn), scroller);
    scroller.append(h('p', { class: 'doc-msg' }, 'Opening'));
    try {
      await loadEngine();
      const data = await d.read();
      if (busy !== turn) return;
      // isEvalSupported off: fonts inside a PDF must never be able to run as code.
      const opened = await pdfjsLib.getDocument({ data, isEvalSupported: false, enableXfa: false }).promise;
      if (busy !== turn) return opened.destroy();
      doc = opened; fit = true; pages = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const p = await doc.getPage(n);
        if (busy !== turn) return;
        const v = p.getViewport({ scale: 1 });
        pages.push({ p, w: v.width, h: v.height, el: h('div', { class: 'doc-page', role: 'group', 'aria-label': `Page ${n}` }), at: 0 });
      }
      scroller.replaceChildren(...pages.map((x) => x.el)); pinch(scroller);
      watcher = new IntersectionObserver((es) => { for (const e of es) { const x = pages.find((q) => q.el === e.target); if (!x) continue; x.near = e.isIntersecting; if (x.near) paint(x); else if (x.at) { x.el.replaceChildren(); x.at = 0; } } }, { root: scroller, rootMargin: '100% 0px' });
      layout(); pages.forEach((x) => watcher.observe(x.el));
      scroller.focus({ preventScroll: true });
    } catch (e) {
      if (busy !== turn) return;
      scroller.replaceChildren(h('p', { class: 'doc-msg' }, e.name === 'PasswordException' ? 'This PDF is locked with a password, so it can’t be opened here.' : 'This PDF could not be opened. It may be damaged, moved or deleted.'));
    }
  }
  function layout() {
    if (!pages.length || !scroller.clientWidth) return;
    const widest = Math.max(...pages.map((x) => x.w)), top = scroller.scrollTop / (scroller.scrollHeight || 1);
    if (fit) scale = Math.min(2.2, (scroller.clientWidth - 24) / widest);
    for (const x of pages) { x.el.style.width = x.w * scale + 'px'; x.el.style.height = x.h * scale + 'px'; }
    scroller.scrollTop = top * scroller.scrollHeight;
    zoomLabel.textContent = Math.round(scale * 100) + '%'; where();
    clearTimeout(timer); timer = setTimeout(() => pages.forEach((x) => x.near && paint(x)), 180);
  }
  const zoom = (z) => { fit = false; scale = Math.max(0.25, Math.min(5, z)); layout(); };
  async function paint(x) {
    const want = Math.min(scale * Math.min(3, devicePixelRatio || 1), Math.sqrt(16e6 / (x.w * x.h))); // tablets refuse canvases over about 16 megapixels
    if (Math.abs(x.at - want) < 0.01 || x.job) return;
    x.job = true;
    const v = x.p.getViewport({ scale: want }), c = h('canvas'), links = h('div', { class: 'doc-links' }, await linksOf(x)); c.width = Math.floor(v.width); c.height = Math.floor(v.height);
    try { await x.p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; x.at = want; if (x.near) x.el.replaceChildren(c, links); else x.at = 0; }
    catch (e) { return; } finally { x.job = null; }
    if (x.near && doc) paint(x); // the zoom may have changed while this was drawing
  }
  // Links inside the PDF: page links jump, web links open in the browser.
  async function linksOf(x) {
    const here = doc, out = [];
    for (const a of await x.p.getAnnotations().catch(() => [])) {
      if (a.subtype !== 'Link') continue;
      const web = /^https?:\/\//i.test(a.url || '') ? a.url : null;
      let n = -1;
      if (!web && a.dest) try { const d = typeof a.dest === 'string' ? await here.getDestination(a.dest) : a.dest; n = typeof d[0] === 'number' ? d[0] : await here.getPageIndex(d[0]); } catch (e) { continue; }
      if (!web && !pages[n]) continue;
      const [x1, y1, x2, y2] = x.p.getViewport({ scale: 1 }).convertToViewportRectangle(a.rect), pc = (v, of) => (v / of) * 100 + '%';
      out.push(h('button', { 'aria-label': web ? 'Open ' + web : `Go to page ${n + 1}`, title: web || `Page ${n + 1}`, style: { left: pc(Math.min(x1, x2), x.w), top: pc(Math.min(y1, y2), x.h), width: pc(Math.abs(x2 - x1), x.w), height: pc(Math.abs(y2 - y1), x.h) }, onclick: () => (web ? EFB.popout(web) : (scroller.scrollTop = pages[n].el.offsetTop - 12)) }));
    }
    return out;
  }
  const currentPage = () => { const mid = scroller.scrollTop + scroller.clientHeight / 3; let n = 0; pages.forEach((x, i) => { if (x.el.offsetTop <= mid) n = i; }); return n; };
  function where() { if (pages.length) label.textContent = `${currentPage() + 1} / ${pages.length}`; }
  function jump(d) { const x = pages[Math.max(0, Math.min(pages.length - 1, currentPage() + d))]; if (x) scroller.scrollTop = x.el.offsetTop - 12; }
  function pinch(el) {
    let from = 0, base = 1;
    const gap = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    el.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { from = gap(e); base = scale; } }, { passive: true });
    el.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && from) { e.preventDefault(); zoom((base * gap(e)) / from); } }, { passive: false });
    el.addEventListener('touchend', () => { from = 0; }, { passive: true });
    el.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); zoom(scale * Math.exp(-e.deltaY / 300)); } }, { passive: false });
  }

  EFB.page('documents', {
    async render(el) {
      root = el;
      listEl = h('div', { class: 'doc-list', ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); if (e.dataTransfer.files.length) add([...e.dataTransfer.files]); } });
      readerEl = h('div', { class: 'doc-reader', hidden: true });
      root.append(listEl, readerEl);
      new ResizeObserver(() => { if (fit) layout(); }).observe(readerEl);
      added = ((await EFB.big.get('docs')) || []).filter((d) => d && d.id && d.name);
      handle = desk ? null : (await EFB.big.get('docs-folder')) || null;
      await Promise.all([readFolder(false), loadEngine().catch(() => EFB.toast('Part of the app is missing. Download the whole JamieEFB folder again.'))]);
      drawList();
    },
    show() { if (listEl && !listEl.hidden && EFB.DOCS) refresh(); },
  });
})();
