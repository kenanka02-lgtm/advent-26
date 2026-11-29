// Rubbellos: Silberschicht mit dem Finger freirubbeln.
import { h } from '../ui.js?v=mx2g739k';

export function scratch(step, ctx) {
  const wrap = h('div', { class: 'step step-scratch' }, step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);
  const box = h('div', { class: 'scratch', html: step.html });
  wrap.append(box);
  if (ctx.done || ctx.saved.done) { box.classList.add('done'); return wrap; }

  const canvas = h('canvas', { 'aria-label': 'Rubbelfeld, mit dem Finger darüberwischen' });
  box.append(canvas);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  let w = 0, hh = 0, last = null, moves = 0, finished = false, down = false;

  function paint() {
    const r = box.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; hh = r.height;
    canvas.width = Math.round(w * d); canvas.height = Math.round(hh * d);
    c.setTransform(d, 0, 0, d, 0, 0);
    c.globalCompositeOperation = 'source-over';
    const g = c.createLinearGradient(0, 0, w, hh);
    [['#c9bfae', 0], ['#f4efe7', 0.3], ['#b9ae9c', 0.5], ['#efe8dd', 0.72], ['#b0a491', 1]].forEach(([col, s]) => g.addColorStop(s, col));
    c.fillStyle = g;
    c.fillRect(0, 0, w, hh);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(255,255,255,${Math.random() * 0.55})`;
      c.fillRect(Math.random() * w, Math.random() * hh, 1.6, 1.6);
    }
    c.fillStyle = 'rgba(80,62,45,.78)';
    c.font = '700 19px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('✨ Rubbel mich frei ✨', w / 2, hh / 2);
  }

  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function rub(p) {
    c.globalCompositeOperation = 'destination-out';
    c.lineWidth = 44; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    if (last) { c.moveTo(last[0], last[1]); c.lineTo(p[0], p[1]); } else { c.moveTo(p[0], p[1]); c.lineTo(p[0] + 0.1, p[1]); }
    c.stroke();
    last = p;
    if (++moves % 6 === 0) check();
  }
  function check() {
    const data = c.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0, total = 0;
    for (let i = 3; i < data.length; i += 4 * 23) { total++; if (data[i] < 40) clear++; }
    if (clear / total > 0.55) finish();
  }
  function finish() {
    if (finished) return;
    finished = true;
    box.classList.add('done');
    ctx.save({ done: true });
    ctx.sfx.magic();
    setTimeout(() => ctx.solve(), 900);
  }
  canvas.addEventListener('pointerdown', (e) => { down = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* z. B. synthetische Events */ } last = null; rub(pos(e)); });
  canvas.addEventListener('pointermove', (e) => { if (down) rub(pos(e)); });
  canvas.addEventListener('pointerup', () => { down = false; last = null; check(); });
  canvas.addEventListener('pointercancel', () => { down = false; last = null; });
  requestAnimationFrame(paint);
  // iOS feuert „resize“ auch beim Ein-/Ausblenden der Adressleiste – nur bei echter Breitenänderung neu malen.
  addEventListener('resize', () => { if (!finished && Math.abs(box.getBoundingClientRect().width - w) > 2) paint(); });
  return wrap;
}
