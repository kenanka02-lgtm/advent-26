// Labyrinth: mit dem Finger vom Start zum Ziel ziehen; Buchstaben auf dem Weg werden eingesammelt.
import { h, svg } from '../ui.js?v=mx0o4twv';

const S = 10;
const STEP = { E: [0, 1], S: [1, 0], W: [0, -1], N: [-1, 0] };
const key = (p) => p[0] + ',' + p[1];

export function maze(step, ctx) {
  const { rows, cols, open, letters, goal } = step;
  const wrap = h('div', { class: 'step step-maze' }, step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);
  const bar = h('div', { class: 'maze-bar', 'aria-live': 'polite' });
  const root = svg('svg', { viewBox: `-1 -1 ${cols * S + 2} ${rows * S + 2}`, class: 'maze-svg', role: 'img', 'aria-label': 'Labyrinth' });

  let d = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * S, y = r * S, o = open[r][c];
      if (r === 0) d += `M${x} ${y}h${S}`;
      if (c === 0) d += `M${x} ${y}v${S}`;
      if (!o.includes('E')) d += `M${x + S} ${y}v${S}`;
      if (!o.includes('S')) d += `M${x} ${y + S}h${S}`;
    }
  }
  root.append(
    svg('rect', { x: 0.4, y: 0.4, width: S - 0.8, height: S - 0.8, rx: 2, class: 'm-start' }),
    svg('rect', { x: goal[1] * S + 0.4, y: goal[0] * S + 0.4, width: S - 0.8, height: S - 0.8, rx: 2, class: 'm-goal' }));
  const trail = svg('polyline', { class: 'm-trail', points: '' });
  root.append(trail, svg('path', { d, class: 'm-walls' }));
  const letterEls = {};
  for (const [k, ch] of Object.entries(letters)) {
    const [r, c] = k.split(',').map(Number);
    letterEls[k] = svg('text', { x: c * S + S / 2, y: r * S + S / 2 + 2.2, class: 'm-letter' }, ch);
    root.append(letterEls[k]);
  }
  root.append(svg('text', { x: goal[1] * S + S / 2, y: goal[0] * S + S / 2 + 2.8, class: 'm-emoji m-goalemoji' }, step.goalEmoji || '🐹'));
  const head = svg('text', { class: 'm-emoji m-head', x: S / 2, y: S / 2 + 2.8 }, step.startEmoji || '🦫');
  root.append(head);
  wrap.append(bar, root, h('p', { class: 'small center' }, 'Zieh mit dem Finger. In Sackgassen einfach zurückfahren.'));

  let stack = [[0, 0]];
  let finished = false;

  const canMove = (a, b) => {
    const dr = b[0] - a[0], dc = b[1] - a[1];
    if (Math.abs(dr) + Math.abs(dc) !== 1) return false;
    const dir = dr === 1 ? 'S' : dr === -1 ? 'N' : dc === 1 ? 'E' : 'W';
    return open[a[0]][a[1]].includes(dir);
  };

  function draw() {
    trail.setAttribute('points', stack.map((p) => `${p[1] * S + S / 2},${p[0] * S + S / 2}`).join(' '));
    const top = stack[stack.length - 1];
    head.setAttribute('x', top[1] * S + S / 2);
    head.setAttribute('y', top[0] * S + S / 2 + 2.8);
    const onPath = new Set(stack.map(key));
    const collected = stack.map(key).filter((k) => letters[k]).map((k) => letters[k]).join('');
    if (bar.dataset.s !== collected) {
      const grew = collected.length > (bar.dataset.s || '').length;
      bar.dataset.s = collected;
      bar.replaceChildren(...(collected
        ? [...collected].map((ch, i) => h('span', { class: 'mb' + (grew && i === collected.length - 1 ? ' pop' : '') }, ch))
        : [h('em', {}, 'Sammle die Buchstaben auf deinem Weg')]));
    }
    for (const [k, el] of Object.entries(letterEls)) el.classList.toggle('on', onPath.has(k));
  }

  function stepTo(cell) {
    const top = stack[stack.length - 1];
    if (key(cell) === key(top)) return false;
    const prev = stack[stack.length - 2];
    if (prev && key(prev) === key(cell)) { stack.pop(); return true; }
    if (canMove(top, cell) && !stack.some((p) => key(p) === key(cell))) {
      stack.push(cell);
      if (letters[key(cell)]) ctx.sfx.pop();
      return true;
    }
    return false;
  }

  // Schnelle Finger überspringen Felder: kurzen Weg (max. 4 Schritte) durch offene Gänge suchen.
  function moveToward(cell) {
    if (stepTo(cell)) return;
    const top = stack[stack.length - 1];
    const prev = new Map([[key(top), null]]);
    const depth = new Map([[key(top), 0]]);
    const q = [top];
    let found = null;
    for (let i = 0; i < q.length && !found; i++) {
      const p = q[i];
      if (depth.get(key(p)) >= 4) continue;
      for (const dir of open[p[0]][p[1]]) {
        const n = [p[0] + STEP[dir][0], p[1] + STEP[dir][1]];
        const k = key(n);
        if (prev.has(k)) continue;
        prev.set(k, p); depth.set(k, depth.get(key(p)) + 1);
        if (k === key(cell)) { found = n; break; }
        q.push(n);
      }
    }
    if (!found) return;
    const route = [];
    for (let p = found; p && key(p) !== key(top); p = prev.get(key(p))) route.unshift(p);
    route.forEach(stepTo);
  }

  function cellAt(e) {
    const r = root.getBoundingClientRect();
    const ux = ((e.clientX - r.left) / r.width) * (cols * S + 2) - 1;
    const uy = ((e.clientY - r.top) / r.height) * (rows * S + 2) - 1;
    const c = Math.floor(ux / S), rr = Math.floor(uy / S);
    return rr >= 0 && rr < rows && c >= 0 && c < cols ? [rr, c] : null;
  }

  function solvedPath() {
    const prev = new Map([['0,0', null]]);
    const q = [[0, 0]];
    for (let i = 0; i < q.length; i++) {
      const p = q[i];
      for (const dir of open[p[0]][p[1]]) {
        const n = [p[0] + STEP[dir][0], p[1] + STEP[dir][1]];
        if (!prev.has(key(n))) { prev.set(key(n), p); q.push(n); }
      }
    }
    const path = [];
    for (let p = goal; p; p = prev.get(key(p))) path.unshift(p);
    return path;
  }

  function win() {
    finished = true;
    root.classList.add('won');
    ctx.save({ done: true });
    ctx.solve();
  }

  if (ctx.done || ctx.saved.done) {
    stack = solvedPath();
    finished = true;
    root.classList.add('won');
    draw();
    return wrap;
  }

  let active = false;
  const handle = (e) => {
    const cell = cellAt(e);
    if (!cell || finished) return;
    moveToward(cell);
    draw();
    if (key(stack[stack.length - 1]) === key(goal)) win();
  };
  root.addEventListener('pointerdown', (e) => { if (finished) return; active = true; try { root.setPointerCapture(e.pointerId); } catch { /* z. B. synthetische Events */ } handle(e); });
  root.addEventListener('pointermove', (e) => { if (active) handle(e); });
  root.addEventListener('pointerup', () => { active = false; });
  root.addEventListener('pointercancel', () => { active = false; });
  draw();
  return wrap;
}
