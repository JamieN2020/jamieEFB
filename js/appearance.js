/* appearance.js: themes, sizes, wallpaper. */
(function () {
  'use strict';
  const root = document.documentElement;
  const light = window.matchMedia('(prefers-color-scheme: light)');

  // London-area VORs at their approximate real positions. Decorative, not for navigation.
  const VOR = {
    BPK: [51.75, -0.107], LAM: [51.646, 0.152], BNN: [51.726, -0.55], OCK: [51.305, -0.447], BIG: [51.331, 0.035], DVR: [51.163, 1.359],
    DET: [51.304, 0.597], CLN: [51.848, 1.148], MID: [51.054, -0.625], GWC: [50.855, -0.757], SAM: [50.955, -1.345], CPT: [51.492, -1.22],
    DTY: [52.18, -1.114], BKY: [51.99, 0.062], SFD: [50.76, 0.122], LYD: [50.999, 0.879], HON: [52.357, -1.663],
  };
  const LEGS = ['BPK-LAM', 'LAM-CLN', 'LAM-DET', 'DET-DVR', 'BIG-DET', 'BIG-LYD', 'LYD-DVR', 'OCK-BIG', 'OCK-MID', 'MID-GWC', 'MID-SFD', 'SFD-LYD', 'GWC-SAM', 'SAM-CPT', 'CPT-BNN', 'CPT-OCK', 'BNN-BPK', 'BPK-BKY', 'BKY-CLN', 'BNN-DTY', 'DTY-CPT', 'DTY-HON', 'DTY-BKY', 'HON-CPT', 'MID-SAM', 'CLN-DVR'];

  function enroute() {
    const xy = (id) => [((VOR[id][1] + 1.9) / 3.5) * 1600, ((52.45 - VOR[id][0]) / 1.95) * 1430 - 160];
    let o = '';
    for (let x = 0; x <= 1600; x += 229) o += `<path class="w-grid" d="M${x} -200V1300"/>`;
    for (let y = -160; y <= 1300; y += 183) o += `<path class="w-grid" d="M0 ${y}H1600"/>`;
    for (const leg of LEGS) {
      const [a, b] = leg.split('-');
      const [x1, y1] = xy(a), [x2, y2] = xy(b);
      const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const [la1, lo1] = VOR[a].map((d) => (d * Math.PI) / 180), [la2, lo2] = VOR[b].map((d) => (d * Math.PI) / 180);
      const brg = Math.round(((Math.atan2(Math.sin(lo2 - lo1) * Math.cos(la2), Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(lo2 - lo1)) * 180) / Math.PI + 360) % 360);
      const nm = Math.round(3440 * Math.acos(Math.min(1, Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(lo2 - lo1))));
      let ang = (Math.atan2(uy, ux) * 180) / Math.PI; if (ang > 90 || ang < -90) ang += 180;
      o += `<path class="w-leg" d="M${x1 + ux * 16} ${y1 + uy * 16}L${x2 - ux * 16} ${y2 - uy * 16}"/>`;
      if (len > 150) o += `<text class="w-dist" transform="translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${ang})" y="-7">${String(brg).padStart(3, '0')}° ${nm}</text>`;
    }
    for (const id of Object.keys(VOR)) {
      const [x, y] = xy(id);
      const r = 11, hx = [0, 1, 2, 3, 4, 5].map((i) => `${x + r * Math.cos((i * Math.PI) / 3)},${y + r * Math.sin((i * Math.PI) / 3)}`).join(' ');
      if (['LAM', 'OCK', 'DTY', 'LYD'].includes(id)) {
        o += `<circle class="w-rose" cx="${x}" cy="${y}" r="76"/>`;
        for (let d = 0; d < 360; d += 10) { const c = Math.cos((d * Math.PI) / 180), s = Math.sin((d * Math.PI) / 180), k = d % 30 ? 70 : 63; o += `<path class="w-rose" d="M${x + c * k} ${y + s * k}L${x + c * 76} ${y + s * 76}"/>`; }
      }
      o += `<polygon class="w-vor" points="${hx}"/><circle class="w-dot" cx="${x}" cy="${y}" r="2.5"/><text class="w-id" x="${x + 18}" y="${y + 5}">${id}</text>`;
    }
    return o;
  }
  function approach() {
    let o = '<rect class="w-ground" y="430" width="1600" height="570"/><path class="w-hor" d="M0 430H1600"/>';
    o += '<path class="w-rwy" d="M770 470L830 470L980 760L620 760Z"/>';
    const p = (t) => 470 + 290 * t; // t: 0 far end, 1 threshold
    for (let i = 0; i <= 14; i++) { const t = Math.pow(i / 14, 1.8), y = p(t), hw = 32 + 152 * t; o += `<circle class="w-edge" cx="${800 - hw}" cy="${y}" r="${1.2 + 3 * t}"/><circle class="w-edge" cx="${800 + hw}" cy="${y}" r="${1.2 + 3 * t}"/>`; }
    for (let i = 0; i <= 12; i++) o += `<circle class="w-thr" cx="${620 + i * 30}" cy="764" r="4"/>`;
    for (let i = 1; i <= 5; i++) { const y = 764 + i * 42 + i * i * 3, n = i === 3 ? 11 : 3, g = 14 + i * 4; for (let j = 0; j < n; j++) o += `<circle class="w-app" cx="${800 + (j - (n - 1) / 2) * g}" cy="${y}" r="${4 + i * 0.6}"/>`; }
    for (let i = 0; i < 4; i++) o += `<circle class="${i < 2 ? 'w-app' : 'w-papi'}" cx="${505 + i * 24}" cy="690" r="5"/>`;
    return o;
  }

  let photo = null;
  function wallpaper() {
    const t = EFB.state.theme, el = document.getElementById('wallpaper');
    const kind = t.wallpaper === 'image' && !photo ? 'plain' : t.wallpaper;
    el.className = 'wp-' + kind;
    el.replaceChildren();
    el.style.background = kind === 'color' ? t.color : '';
    if (kind === 'enroute' || kind === 'approach') {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', '0 0 1600 1000'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      s.innerHTML = kind === 'enroute' ? enroute() : approach();
      el.append(s);
    }
    if (kind === 'image') el.append(EFB.h('img', { src: photo, alt: '' }));
    el.style.setProperty('--blur', t.blur + 'px');
    el.style.setProperty('--dim', t.dim / 100);
  }
  EFB.setPhoto = async (data) => { photo = data; return data ? EFB.big.set('wallpaper', data) : EFB.big.del('wallpaper'); };
  EFB.getPhoto = () => photo;

  function theme() {
    const t = EFB.state.theme;
    root.dataset.theme = t.mode === 'auto' ? (light.matches ? 'day' : 'deck') : t.mode;
    root.dataset.accent = t.accent;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bar').trim();
    wallpaper();
  }
  function size() {
    const s = EFB.state.size;
    root.style.fontSize = (16 * s.ui) / 100 + 'px';
    root.style.setProperty('--icon-set', s.icon / 16 + 'rem');
    root.style.setProperty('--home', { normal: 3.25, large: 4.5, huge: 6 }[s.home] + 'rem');
    root.style.setProperty('--bar-h', { normal: 3.25, large: 4.75, huge: 6 }[s.bar] + 'rem');
    root.classList.toggle('no-labels', !s.labels);
    layout();
  }
  function layout() {
    const d = EFB.state.size.dock, w = innerWidth, h = innerHeight;
    root.dataset.dock = d === 'auto' ? (w > h && w >= 700 ? 'left' : 'bottom') : d;
    root.classList.toggle('narrow', w / (EFB.state.size.ui / 100) < 720);
    root.classList.toggle('short', h / (EFB.state.size.ui / 100) < 480);
    EFB.emit('layout');
  }
  EFB.appearance = {
    async init() {
      theme(); size();
      EFB.on('theme', theme); EFB.on('size', size);
      light.addEventListener('change', theme);
      addEventListener('resize', layout);
      photo = (await EFB.big.get('wallpaper')) || null;
      if (EFB.state.theme.wallpaper === 'image') wallpaper();
    },
  };
})();
