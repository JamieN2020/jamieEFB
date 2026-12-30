/* icons.js: line icons (24x24) and the app-tile icon renderer. */
(function () {
  'use strict';
  const P = {
    plane: '<path d="M12 2.5c.9 0 1.5 1 1.5 2.5v4l7 4.5v2l-7-2.2v4.2l2.2 1.7v1.5L12 19.7l-3.7 1v-1.5l2.2-1.7v-4.2l-7 2.2v-2l7-4.5V5c0-1.5.6-2.5 1.5-2.5z"/>',
    truck: '<path d="M3 16V7h10v9M13 10h4l4 3.5V16h-2M3 16h1.5M9.5 16H14"/><circle cx="7" cy="17" r="2.2"/><circle cx="16.5" cy="17" r="2.2"/>',
    map: '<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/>',
    pen: '<path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19zM14.5 6l3.5 3.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
    reload: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5"/>',
    popout: '<path d="M14 4h6v6M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    close: '<path d="M5 5l14 14M19 5L5 19"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    undo: '<path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3"/>', redo: '<path d="M16 5l4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h3"/>',
    eraser: '<path d="M8.5 19.5l-5-5a1.5 1.5 0 0 1 0-2l8-8a1.5 1.5 0 0 1 2 0l6 6a1.5 1.5 0 0 1 0 2l-7 7zM8 8.5l7.5 7.5M8.5 19.5H20"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M4 20h16"/>',
    star: '<path d="M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.8l6-.8z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    radio: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M6 9l11-5"/><circle cx="8" cy="14.5" r="2.5"/><path d="M14 13h4M14 16h4"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.3 1.5A3.3 3.3 0 0 1 17.5 18z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    book: '<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>',
    fuel: '<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M7.5 7.5h4v3h-4zM14 11h2a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
    headset: '<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6.5M12 3v2M12 19v2M3 12h2M19 12h2"/>',
    camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.6-1.5.3-3 2-3H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10z"/><path d="M7.5 12h.01M9.5 8h.01M14.5 8h.01"/>',
    size: '<path d="M4 20V10M4 20h10M20 4v10M20 4H10M4 20L20 4"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    save: '<path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    command: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 16V8l6 8V8"/>',
    backspace: '<path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/>',
    shift: '<path d="M12 4l7 8h-4v7H9v-7H5z"/>', enter: '<path d="M20 5v8H5M9 9l-4 4 4 4"/>',
    eye: '<path d="M2.5 12c5-8 14-8 19 0-5 8-14 8-19 0z"/><circle cx="12" cy="12" r="2.5"/>',
    eyeoff: '<path d="M2.5 12c5-8 14-8 19 0-5 8-14 8-19 0zM4 20L20 4"/>',
    bird: '<path d="M4 13a7 6 0 0 1 13-3l4 1.5-3.5 2A7 6 0 0 1 4 13zM4 13l-1.5-3M8 13c1 2 4 2 5 0"/><path d="M14 9.5h.01"/>',
    side: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14 5v14"/>',
    pin: '<path d="M9 3h6l-1 7 3 3v2H7v-2l3-3zM12 15v6"/>',
  };
  EFB.GLYPHS = ['globe', 'plane', 'map', 'radar', 'radio', 'headset', 'cloud', 'compass', 'fuel', 'truck', 'list', 'book', 'clock', 'camera', 'music', 'star', 'link', 'grid', 'pen', 'gear'];
  EFB.icon = function (name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = P[name] || P.globe; // constant strings from this file only
    return s;
  };
  EFB.tile = function (a) {
    const i = a.icon;
    const inner = i.type === 'image' ? EFB.h('img', { src: i.value, alt: '', draggable: 'false' })
      : i.type === 'text' ? EFB.h('span', { class: 'tile-text' }, i.value) : EFB.icon(i.value);
    return EFB.h('span', { class: 'tile' + (i.type === 'image' ? ' has-img' : ''), style: { '--tile': a.color } }, inner);
  };
  EFB.iconBtn = (icon, label, fn, extra) => EFB.h('button', { class: 'ibtn', 'aria-label': label, title: label, onclick: fn, ...(extra || {}) }, EFB.icon(icon));
})();
