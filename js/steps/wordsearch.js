// Buchstabensalat: Wörter mit dem Finger markieren; übrige Buchstaben ergeben die Nachricht.
import { h, svg, sleep, cellFromEvent } from '../ui.js?v=mx0o4twv';

const COLORS = ['#f2c14e', '#7fc8a9', '#f49ac1', '#8ab6ff', '#ffb36b', '#b39ddb', '#90d26d', '#ff8a80', '#6fd3e0', '#e6b3ff'];
const k = (cells) => cells.map((p) => p.join(',')).join('|');

export function wordsearch(step, ctx) {
  const n = step.grid.length;
  const wrap = h('div', { class: 'step step-ws' }, step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);
  const chips = h('div', { class: 'ws-words' }, step.words.map((w) => h('span', { class: 'wchip', 'data-w': w.w }, w.w)));
  const board = h('div', { class: 'ws', style: { '--n': String(n) } });
  const lay = svg('svg', { viewBox: `0 0 ${n} ${n}`, class: 'ws-lines', preserveAspectRatio: 'none' });
  const gridEl = h('div', { class: 'ws-grid' });
  const cells = [];
  step.grid.forEach((row) => [...row].forEach((ch) => { const el = h('div', { class: 'ws-cell' }, ch); gridEl.append(el); cells.push(el); }));
  board.append(lay, gridEl);
  const msg = h('div', { class: 'ws-msg', 'aria-live': 'polite' });
  const counter = h('div', { class: 'small center' });
  wrap.append(chips, board, counter, msg);

  const found = new Set(ctx.saved.found || []);
  let finished = false;
  const capsule = (a, b, color, cls) => svg('line', { x1: a[1] + 0.5, y1: a[0] + 0.5, x2: b[1] + 0.5, y2: b[0] + 0.5, stroke: color, class: cls });
  const updateCounter = () => { counter.textContent = `${found.size} von ${step.words.length} gefunden`; };

  function markFound(w, live) {
    const i = step.words.findIndex((x) => x.w === w);
    const cw = step.words[i].cells;
    lay.append(capsule(cw[0], cw[cw.length - 1], COLORS[i % COLORS.length], 'cap' + (live ? ' grow' : '')));
    chips.querySelector(`[data-w="${w}"]`)?.classList.add('found');
    if (live) cw.forEach(([r, c], j) => setTimeout(() => cells[r * n + c].classList.add('bump'), j * 40));
  }
  step.words.forEach((w) => { if (found.has(w.w)) markFound(w.w, false); });
  updateCounter();

  function leftovers() {
    const used = new Set(step.words.flatMap((w) => w.cells.map((p) => p.join(','))));
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!used.has(r + ',' + c)) out.push(r * n + c);
    return out;
  }

  async function finish(live) {
    finished = true;
    counter.textContent = 'Alle gefunden! Jetzt lies die übrigen Buchstaben …';
    const left = leftovers();
    let text = '';
    for (const idx of left) {
      if (live) await sleep(110);
      cells[idx].classList.add('left');
      text += cells[idx].textContent;
      msg.textContent = text;
      if (live) ctx.sfx.tap();
    }
    if (live) await sleep(400);
    msg.innerHTML = '';
    msg.append(h('span', { class: 'ws-label' }, (step.messageLabel || 'Nachricht') + ':'), h('b', { class: live ? 'pop' : '' }, step.messageText || text));
    if (live) ctx.solve();
  }

  if (ctx.done || found.size === step.words.length) {
    step.words.forEach((w) => { if (!found.has(w.w)) { found.add(w.w); markFound(w.w, false); } });
    finish(false);
    return wrap;
  }

  // Auswahl: Linie in 8 Richtungen einrasten
  let start = null, sel = [], temp = null;
  function line(a, b) {
    const dr = b[0] - a[0], dc = b[1] - a[1];
    const len = Math.max(Math.abs(dr), Math.abs(dc));
    if (!len) return [a];
    const oct = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
    const sr = Math.round(Math.sin((oct * Math.PI) / 4)), sc = Math.round(Math.cos((oct * Math.PI) / 4));
    const out = [];
    for (let i = 0; i <= len; i++) {
      const r = a[0] + sr * i, c = a[1] + sc * i;
      if (r < 0 || c < 0 || r >= n || c >= n) break;
      out.push([r, c]);
    }
    return out;
  }
  function drawTemp() {
    temp?.remove();
    temp = capsule(sel[0], sel[sel.length - 1], 'rgba(210,58,47,.32)', 'cap temp');
    lay.append(temp);
  }
  board.addEventListener('pointerdown', (e) => {
    if (finished) return;
    const p = cellFromEvent(e, board, n, n);
    if (!p) return;
    try { board.setPointerCapture(e.pointerId); } catch { /* z. B. synthetische Events */ }
    start = p; sel = [p]; drawTemp();
  });
  board.addEventListener('pointermove', (e) => {
    if (!start) return;
    const p = cellFromEvent(e, board, n, n);
    if (!p) return;
    const next = line(start, p);
    if (k(next) !== k(sel)) { sel = next; drawTemp(); }
  });
  const end = () => {
    if (!start) return;
    start = null;
    temp?.remove(); temp = null;
    if (sel.length < 2) return;
    const ks = k(sel), kr = k([...sel].reverse());
    const hit = step.words.find((w) => !found.has(w.w) && (k(w.cells) === ks || k(w.cells) === kr));
    if (hit) {
      found.add(hit.w);
      ctx.save({ found: [...found] });
      markFound(hit.w, true);
      updateCounter();
      if (found.size === step.words.length) finish(true); else ctx.good();
    } else if (sel.length >= 3) {
      ctx.fail(null);
    }
  };
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', () => { start = null; temp?.remove(); temp = null; });
  return wrap;
}
