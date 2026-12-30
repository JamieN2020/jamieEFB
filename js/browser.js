/* browser.js: shows websites that refuse to load in a frame, such as ChartFox, or whose login does.
   EFB.browser is a real mini browser and needs the desktop version (see desktop/main.js).
   EFB.floatWindow is what an ordinary web page can do instead: a window placed over the EFB. */
(function () {
  'use strict';
  const { h } = EFB;

  // o: { url, name, partition, home: { icon, label, url() } }. The partition keeps that site's login.
  EFB.browser = function (o) {
    const t = { url: o.url, title: '', ready: false, loading: false, failed: false };
    const bar = h('div', { class: 'cf-tools' }), v = document.createElement('webview');
    v.setAttribute('partition', o.partition);
    v.setAttribute('allowpopups', '');
    v.src = o.url;
    const can = (fn) => { try { return t.ready && v[fn](); } catch (e) { return false; } };
    const zoom = (d) => { if (t.ready) v.setZoomLevel(Math.max(-3, Math.min(5, v.getZoomLevel() + d))); };
    const reload = () => { if (t.failed || !t.ready) v.src = t.url; else v.reload(); };
    function draw() {
      bar.replaceChildren(
        EFB.iconBtn('left', 'Back', () => v.goBack(), { disabled: !can('canGoBack') || null }), EFB.iconBtn('right', 'Forward', () => v.goForward(), { disabled: !can('canGoForward') || null }),
        EFB.iconBtn(t.loading ? 'close' : 'reload', t.loading ? 'Stop loading' : 'Reload page', () => (t.loading ? v.stop() : reload())),
        EFB.iconBtn(o.home.icon, o.home.label, () => { v.src = o.home.url(); }),
        h('div', { class: 'cf-addr', title: t.url }, (t.title ? t.title + '  ' : '') + t.url.replace(/^https:\/\//, '')),
        EFB.iconBtn('minus', 'Smaller page', () => zoom(-0.5)), EFB.iconBtn('plus', 'Larger page', () => zoom(0.5)),
        EFB.iconBtn('popout', 'Open in your web browser', () => EFB.popout(t.url)));
      bar.classList.toggle('loading', t.loading);
    }
    const on = (names, fn) => names.split(' ').forEach((n) => v.addEventListener(n, (e) => { fn(e); draw(); }));
    on('dom-ready', () => { t.ready = true; });
    on('did-start-loading', () => { t.loading = true; t.failed = false; });
    on('did-stop-loading', () => { t.loading = false; });
    on('did-navigate did-navigate-in-page', (e) => { if (e.isMainFrame !== false) t.url = e.url; });
    on('page-title-updated', (e) => { t.title = e.title; });
    on('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3) { t.failed = true; EFB.toast(`${o.name} did not load. Check your internet connection, then press Reload.`); } });
    draw();
    return { el: h('div', { class: 'web' }, bar, h('div', { class: 'web-view' }, v)), reload };
  };

  // Opens or reuses the named window, sized to cover part of the EFB. Returns null if it was blocked.
  EFB.floatWindow = function (id, name, url, over) {
    const r = over.getBoundingClientRect(), edge = Math.max(0, (outerWidth - innerWidth) / 2);
    const x = Math.round(screenX + edge + r.left), y = Math.round(screenY + Math.max(0, outerHeight - innerHeight - edge) + r.top);
    const win = window.open(url, 'jamieefb-' + id, `popup=yes,left=${x},top=${y},width=${Math.max(360, Math.round(r.width))},height=${Math.max(320, Math.round(r.height - 40))}`);
    if (win) win.focus(); else EFB.toast(`Your browser blocked the ${name} window. Allow pop-ups for this page, or choose a new tab in Settings.`);
    return win;
  };
})();
