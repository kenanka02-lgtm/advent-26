// Tausch-Puzzle: zwei Teile antippen, sie tauschen den Platz. Das Bild wird im Browser gezeichnet.
import { h } from '../ui.js?v=mx2hg0u5';

function paint(step) {
  const c = document.createElement('canvas');
  c.width = c.height = 600;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 600, 600);
  bg.addColorStop(0, '#fff3dc');
  bg.addColorStop(1, '#ffd6b0');
  g.fillStyle = bg;
  g.fillRect(0, 0, 600, 600);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const emoji = (t, x, y, size) => { g.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.fillText(t, x, y); };
  const text = (t, x, y, size, color) => { g.font = `900 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.fillStyle = color; g.fillText(t, x, y); };
  const [tl, tr, bl, br] = step.corners;
  emoji(tl, 80, 80, 80); emoji(tr, 520, 80, 80); emoji(bl, 78, 545, 70); emoji(br, 522, 545, 70);
  text(step.top, 300, 92, 62, '#c8322a');
  emoji(step.center, 300, 300, 210);
  text(step.bottom, 300, 458, 64, '#8c1c13');
  return c.toDataURL();
}

function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  do {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  } while (a.filter((v, i) => v === i).length > 2);
  return a;
}

export function puzzle(step, ctx) {
  const n = step.size || 3;
  const total = n * n;
  const wrap = h('div', { class: 'step step-puzzle' }, step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);
  const url = paint(step);
  const valid = (o) => Array.isArray(o) && o.length === total && [...o].sort((a, b) => a - b).every((v, i) => v === i);
  let order = valid(ctx.saved.order) ? [...ctx.saved.order] : shuffled(total);
  const board = h('div', { class: 'pz', style: { '--n': String(n) } });
  const counter = h('div', { class: 'small center pz-count', 'aria-live': 'polite' });
  wrap.append(board, counter);
  let sel = null;
  let finished = false;

  const tileStyle = (piece) => ({
    backgroundImage: `url(${url})`,
    backgroundPosition: `${((piece % n) / (n - 1)) * 100}% ${(Math.floor(piece / n) / (n - 1)) * 100}%`,
  });

  function render() {
    board.replaceChildren(...order.map((piece, pos) => {
      const t = h('button', { class: 'pz-t', type: 'button', 'aria-label': `Puzzleteil ${pos + 1}`, 'data-piece': String(piece), style: tileStyle(piece) });
      t.addEventListener('click', () => tap(pos, t));
      return t;
    }));
    const right = order.filter((v, i) => v === i).length;
    counter.textContent = finished ? 'Fertig :)' : `${right} von ${total} liegen richtig`;
  }

  function tap(pos, el) {
    if (finished) return;
    if (sel === null) { sel = pos; el.classList.add('sel'); ctx.sfx.tap(); return; }
    if (sel === pos) { sel = null; el.classList.remove('sel'); return; }
    [order[sel], order[pos]] = [order[pos], order[sel]];
    sel = null;
    ctx.sfx.flip();
    ctx.save({ order });
    render();
    if (order.every((v, i) => v === i)) win();
  }

  function win() {
    finished = true;
    board.classList.add('done');
    ctx.save({ order, done: true });
    render();
    setTimeout(() => ctx.solve(), 800);
  }

  if (ctx.done || ctx.saved.done) { order = Array.from({ length: total }, (_, i) => i); finished = true; board.classList.add('done'); }
  render();
  return wrap;
}
