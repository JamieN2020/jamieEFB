/* osk.js: optional on-screen keyboard for JamieEFB's own text boxes.
   Browsers do not let a page type into another site, so embedded apps use the device's keyboard. */
(function () {
  'use strict';
  const { h } = EFB;
  const LETTERS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const SYMBOLS = ['1234567890', '!@#$%^&*()', '-_=+[]{}\\|', ';:\'"<>?~`'];
  let box, target = null, shown = false, shift = false, sym = false, lastTouch = matchMedia('(pointer: coarse)').matches, changed = false, rep;
  const on = () => EFB.state.osk.enabled;
  const inputs = () => document.querySelectorAll('#efb input[type=text]');

  function type(ch) {
    if (!target || !target.isConnected) return;
    const t = target, a = t.selectionStart, b = t.selectionEnd;
    if (ch === null) { if (a === b && a === 0) return; t.setRangeText('', a === b ? a - 1 : a, b, 'end'); }
    else {
      if (t.maxLength > 0 && t.value.length - (b - a) + ch.length > t.maxLength) return;
      t.setRangeText(ch, a, b, 'end');
    }
    changed = true;
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function caret(d) { if (target) { const p = Math.max(0, Math.min(target.value.length, (d < 0 ? target.selectionStart : target.selectionEnd) + d)); target.setSelectionRange(p, p); } }
  // Browsers only fire "change" for real typing, so send it when our own typing is finished.
  function done() { if (changed && target) { changed = false; target.dispatchEvent(new Event('change', { bubbles: true })); } }
  function enter() {
    const t = target; done();
    if (t && t.form && t.isConnected) t.form.requestSubmit(); else if (t) t.blur();
  }
  function key(face, label, fn, cls, repeat) {
    const stop = () => { clearTimeout(rep); clearInterval(rep); };
    return h('button', {
      class: 'key ' + (cls || ''), 'aria-label': label, tabindex: '-1',
      onpointerdown: (e) => { e.preventDefault(); stop(); fn(); if (repeat) rep = setTimeout(() => (rep = setInterval(fn, 60)), 400); }, // preventDefault keeps focus in the text box
      onpointerup: stop, onpointercancel: stop, onpointerleave: stop, onmousedown: (e) => e.preventDefault(),
      onclick: (e) => { if (e.detail === 0) fn(); }, // assistive technology clicks have no pointer event
    }, face);
  }
  function draw() {
    const rows = (sym ? SYMBOLS : LETTERS).map((r) => [...r].map((c) => { const x = shift && !sym ? c.toUpperCase() : c; return key(x, x, () => { type(x); if (shift) { shift = false; draw(); } }); }));
    if (!sym) rows[3].unshift(key(EFB.icon('shift'), 'Shift', () => { shift = !shift; draw(); }, 'wide' + (shift ? ' on' : '')));
    rows[3].push(key(EFB.icon('backspace'), 'Backspace', () => type(null), 'wide', true));
    rows.push([key(sym ? 'ABC' : '#+=', sym ? 'Letters' : 'Symbols', () => { sym = !sym; draw(); }, 'wide'), key('/', 'Slash', () => type('/')), key(':', 'Colon', () => type(':')),
      key('', 'Space', () => type(' '), 'space'), key('.', 'Full stop', () => type('.')), key('-', 'Hyphen', () => type('-')),
      key(EFB.icon('left'), 'Move left', () => caret(-1), '', true), key(EFB.icon('right'), 'Move right', () => caret(1), '', true),
      key(EFB.icon('enter'), 'Enter', enter, 'wide accent'), key(EFB.icon('down'), 'Hide keyboard', () => EFB.osk.toggle(false), 'wide')]);
    box.replaceChildren(...rows.map((r) => h('div', { class: 'krow' }, r)));
    box.style.setProperty('--k', EFB.state.osk.size / 100);
  }
  function reveal() { if (target) requestAnimationFrame(() => target && target.scrollIntoView({ block: 'center' })); }

  EFB.osk = {
    visible: () => shown,
    // inputmode=none stops the device's own keyboard appearing over ours.
    prepare(el) { if (el.type !== 'text') return; if (on()) el.setAttribute('inputmode', 'none'); else if (el.getAttribute('inputmode') === 'none') el.setAttribute('inputmode', el.dataset.mode || 'text'); },
    toggle(v) {
      const next = (v === undefined ? !shown : v) && on();
      if (next === shown) return;
      shown = next; box.hidden = !shown;
      if (shown) { shift = sym = false; draw(); reveal(); }
      EFB.emit('dock');
    },
    init() {
      box = document.getElementById('osk');
      addEventListener('pointerdown', (e) => {
        if (box.contains(e.target)) return;
        lastTouch = e.pointerType !== 'mouse';
        if (e.target === target && on() && lastTouch) EFB.osk.toggle(true); // tapping a focused box again brings it back
      }, true);
      document.addEventListener('focusin', (e) => {
        if (e.target.tagName !== 'INPUT' || e.target.type !== 'text') return;
        target = e.target; changed = false;
        if (on() && (EFB.state.osk.when === 'always' || lastTouch)) { EFB.osk.toggle(true); reveal(); }
      });
      document.addEventListener('focusout', (e) => {
        if (e.target !== target) return;
        done(); target = null;
        setTimeout(() => { if (!target && !EFB.typing(document.activeElement)) EFB.osk.toggle(false); }, 120);
      });
      EFB.on('osk', () => { inputs().forEach(EFB.osk.prepare); if (!on()) EFB.osk.toggle(false); else if (shown) draw(); });
    },
  };
})();
