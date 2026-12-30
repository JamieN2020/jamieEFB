/* navigraph.js: Navigraph's SimBrief Dispatch site.
   The site can be embedded, but Navigraph's login page cannot: its cookies only work in a page of
   its own. So in an ordinary browser "Sign in" opens a window, and the embedded page then shares
   that login. The desktop version has a real mini browser and needs none of this. */
(function () {
  'use strict';
  const { h } = EFB, SITE = 'https://dispatch.simbrief.com/';
  let root, frame, web, win = null, watch;

  const load = () => { const f = EFB.frame(SITE, 'Navigraph Dispatch'); frame.replaceChildren(f); };
  function signIn() {
    win = EFB.floatWindow('navigraph', 'Navigraph', SITE, root);
    if (!win) return;
    clearInterval(watch);
    watch = setInterval(() => { if (win.closed) { clearInterval(watch); load(); } }, 500); // pick up the new login
  }
  EFB.page('navigraph', {
    render(el) {
      root = el;
      if (EFB.desktop) {
        web = EFB.browser({ url: SITE, name: 'Navigraph', partition: 'persist:navigraph', home: { icon: 'home', label: 'Dispatch home', url: () => SITE } });
        return el.append(web.el);
      }
      frame = h('div', { class: 'web-view' });
      el.append(h('div', { class: 'web' }, h('div', { class: 'cf-tools' },
        h('button', { class: 'btn small primary', onclick: signIn }, 'Sign in'), h('span', { class: 'web-hint' }, 'Use this button, then close the window.'),
        EFB.iconBtn('reload', 'Reload page', load), EFB.iconBtn('popout', 'Open in a new tab', () => EFB.popout(SITE))), frame));
      load();
    },
    reload: () => (web ? web.reload() : load()),
  });
})();
