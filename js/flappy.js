/* flappy.js: Flappy Bird, for the cruise. Tap, click, or press Space to flap. */
(function () {
  'use strict';
  const { h } = EFB;
  const H = 512, FLOOR = 56, R = 13, GRAVITY = 1500, FLAP = -430, SPACING = 235, PIPE = 62, STEP = 1 / 120;
  let canvas, ctx, W = 400, k = 1, bird, pipes, score, mode = 'ready', dist = 0, diedAt = 0, last = 0, raf = 0, left = 0, wing = 0;
  const best = () => EFB.state.flappyBest;
  const gapAt = (n) => Math.max(118, 152 - n * 1.2);
  const speed = () => Math.min(215, 150 + score * 1.6);

  function reset() { bird = { x: Math.min(150, W * 0.3), y: 220, v: 0 }; pipes = []; score = 0; dist = 0; mode = 'ready'; }
  function addPipe(x, n) { const g = gapAt(n), lo = 60 + g / 2, hi = H - FLOOR - 50 - g / 2; pipes.push({ x, y: lo + Math.random() * (hi - lo), g, done: false }); }
  function flap() {
    if (mode === 'dead') { if (performance.now() - diedAt < 450) return; reset(); return; } // a late tap must not skip the score
    if (mode !== 'play') { if (mode === 'ready') addPipe(bird.x + 340, 0); mode = 'play'; }
    bird.v = FLAP; wing = 0.18;
  }
  function die() {
    mode = 'dead'; diedAt = performance.now();
    if (score > best()) { EFB.state.flappyBest = score; EFB.save(); }
  }
  function step(dt) {
    wing = Math.max(0, wing - dt);
    if (mode === 'dead') { if (bird.y < H - FLOOR - R) { bird.v += GRAVITY * dt; bird.y = Math.min(H - FLOOR - R, bird.y + bird.v * dt); } return; }
    if (mode !== 'play') return;
    const dx = speed() * dt; dist += dx;
    bird.v += GRAVITY * dt; bird.y += bird.v * dt;
    if (bird.y < R) { bird.y = R; bird.v = 0; }
    for (const p of pipes) {
      p.x -= dx;
      if (!p.done && p.x + PIPE < bird.x) { p.done = true; score++; }
      const nx = Math.max(p.x, Math.min(bird.x, p.x + PIPE)), top = p.y - p.g / 2, bot = p.y + p.g / 2; // nearest point of each pipe to the bird
      if (Math.hypot(bird.x - nx, bird.y - Math.min(bird.y, top)) < R || Math.hypot(bird.x - nx, bird.y - Math.max(bird.y, bot)) < R) return die();
    }
    pipes = pipes.filter((p) => p.x > -PIPE - 10);
    const end = pipes[pipes.length - 1];
    if (end.x < W + 40) addPipe(end.x + SPACING, score + pipes.length);
    if (bird.y > H - FLOOR - R) { bird.y = H - FLOOR - R; die(); }
  }
  function draw() {
    const c = ctx; c.setTransform(k, 0, 0, k, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3f9fd0'); sky.addColorStop(1, '#cdeef2'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < W / 170 + 2; i++) { const span = Math.ceil(W / 170 + 2) * 170, x = ((((i * 170 - dist * 0.15) % span) + span) % span) - 90, y = 70 + ((i * 67) % 130); c.beginPath(); c.ellipse(x, y, 34, 13, 0, 0, 7); c.ellipse(x + 20, y - 10, 20, 14, 0, 0, 7); c.fill(); }
    c.fillStyle = '#8fcf8a'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, H - FLOOR - 34 - 18 * Math.sin((x + dist * 0.35) / 70) - 9 * Math.sin((x + dist * 0.35) / 27)); c.lineTo(W + 20, H); c.fill();
    for (const p of pipes) for (const [y, hh, lip] of [[0, p.y - p.g / 2, p.y - p.g / 2 - 22], [p.y + p.g / 2, H - FLOOR - p.y - p.g / 2, p.y + p.g / 2]]) {
      const box = (x, yy, w, t) => { c.fillStyle = '#4fae45'; c.fillRect(x, yy, w, t); c.fillStyle = '#8bdc72'; c.fillRect(x + 6, yy, 8, t); c.fillStyle = '#35852f'; c.fillRect(x + w - 10, yy, 10, t); c.strokeStyle = '#1f4f1e'; c.lineWidth = 2; c.strokeRect(x, yy, w, t); };
      box(p.x, y, PIPE, hh); box(p.x - 5, lip, PIPE + 10, 22);
    }
    c.fillStyle = '#dcc98a'; c.fillRect(0, H - FLOOR, W, FLOOR); c.fillStyle = '#6fbf4b'; c.fillRect(0, H - FLOOR, W, 12);
    c.fillStyle = '#579c39'; for (let x = -(dist % 24); x < W; x += 24) { c.beginPath(); c.moveTo(x, H - FLOOR + 12); c.lineTo(x + 8, H - FLOOR); c.lineTo(x + 16, H - FLOOR); c.lineTo(x + 8, H - FLOOR + 12); c.fill(); }
    const bob = mode === 'ready' ? 7 * Math.sin(performance.now() / 260) : 0;
    c.save(); c.translate(bird.x, bird.y + bob); c.rotate(mode === 'ready' ? 0 : Math.max(-0.45, Math.min(1.3, bird.v / 520)));
    c.strokeStyle = '#4a2d10'; c.lineWidth = 2; c.fillStyle = '#ffc93c'; c.beginPath(); c.ellipse(0, 0, 17, 13, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -5, 5.5, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(10, -5, 2, 0, 7); c.fill();
    c.fillStyle = '#f2743a'; c.beginPath(); c.moveTo(13, 0); c.lineTo(25, 3); c.lineTo(13, 8); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(-7, wing ? -3 : 3, 9, 6, wing ? 0.5 : -0.3, 0, 7); c.fill(); c.stroke(); c.restore();
    const say = (t, y, s) => { c.font = `700 ${s}px system-ui, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = s / 6; c.strokeStyle = '#1c3442'; c.strokeText(t, W / 2, y); c.fillStyle = '#fff'; c.fillText(t, W / 2, y); };
    if (mode === 'ready') { say('Flappy Bird', 120, 40); say('Tap, click or press Space', 310, 20); if (best()) say(`Best ${best()}`, 345, 20); }
    else if (mode === 'dead') { say(String(score), 150, 60); say(`Best ${best()}`, 190, 22); say('Tap to play again', 300, 20); }
    else { say(String(score), 80, 48); if (mode === 'paused') say('Paused. Tap to carry on', 250, 22); }
  }
  function frame(t) {
    raf = 0;
    if (!visible()) { if (mode === 'play') mode = 'paused'; draw(); return; }
    left += Math.min(0.1, (t - last) / 1000 || 0); last = t;
    while (left >= STEP) { step(STEP); left -= STEP; }
    draw(); raf = requestAnimationFrame(frame);
  }
  const visible = () => EFB.current() === 'flappy' && !document.hidden && !EFB.notes.isCovering();
  const run = () => { if (canvas && !raf && visible()) { last = performance.now(); left = 0; raf = requestAnimationFrame(frame); } };
  function fit() {
    if (!canvas.clientHeight) return;
    const r = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * r; canvas.height = canvas.clientHeight * r;
    k = canvas.height / H; W = canvas.width / k;
    if (mode === 'ready') reset();
    draw();
  }
  EFB.page('flappy', {
    render(el) {
      canvas = h('canvas', { class: 'game', tabindex: '0', role: 'img', 'aria-label': 'Flappy Bird. Press Space to flap.', onpointerdown: (e) => { if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); canvas.focus({ preventScroll: true }); flap(); } });
      ctx = canvas.getContext('2d'); el.append(canvas); reset();
      new ResizeObserver(fit).observe(canvas);
      setTimeout(() => { run(); canvas.focus({ preventScroll: true }); });
    },
    show() { setTimeout(() => { run(); canvas.focus({ preventScroll: true }); }); },
  });
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !canvas || !visible() || EFB.typing(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target !== canvas && e.target !== document.body) return; // Space still presses a focused button
    if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'KeyW') return;
    e.preventDefault(); if (!e.repeat) flap();
  });
  document.addEventListener('visibilitychange', run); EFB.on('dock', run);
  EFB.flappy = { peek: () => ({ mode, score, y: bird.y, v: bird.v, x: bird.x, pipes }), flap }; // read by the tests
})();
