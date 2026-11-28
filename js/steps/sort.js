// Zeitreise: Karten per Ziehen in die richtige Reihenfolge bringen.
import { h, tiles, sleep } from '../ui.js?v=mx0o4twv';

export function sort(step, ctx) {
  const wrap = h('div', { class: 'step step-sort' }, step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);
  const byId = Object.fromEntries(step.items.map((it) => [it.id, it]));
  const valid = (o) => Array.isArray(o) && o.length === step.items.length && o.every((id) => byId[id]);
  let order = valid(ctx.saved.order) ? [...ctx.saved.order] : step.items.map((it) => it.id);
  const t = tiles(step.order.map((id) => byId[id].l).join(''));
  const list = h('ol', { class: 'sort' });
  const status = h('div', { class: 'small center sort-status', 'aria-live': 'polite' });
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Reihenfolge prüfen');
  wrap.append(t.el, h('div', { class: 'sort-axis' }, h('span', {}, '⬆︎ ältester Moment'), h('span', {}, 'neuester ⬇︎')), list, status, btn);
  let locked = false;

  function render() {
    list.replaceChildren(...order.map((id) => h('li', { 'data-id': id },
      h('span', { class: 'ol' }, byId[id].l), h('span', { class: 'st' }, byId[id].t), h('span', { class: 'grip', 'aria-hidden': 'true' }, '⠿'))));
  }

  function showSolved() {
    order = [...step.order];
    render();
    [...list.children].forEach((li) => li.classList.add('right'));
    t.revealAll();
    locked = true;
    btn.disabled = true; btn.textContent = 'Richtig sortiert ✓';
  }
  if (ctx.done) { showSolved(); return wrap; }
  render();

  let drag = null;
  list.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('li');
    if (!li || locked) return;
    const items = [...list.children];
    const i = items.indexOf(li);
    const rects = items.map((x) => x.getBoundingClientRect());
    const slot = items.length > 1 ? rects[1].top - rects[0].top : rects[0].height + 10;
    drag = { li, i, y0: e.clientY, items, slot, target: i };
    try { li.setPointerCapture(e.pointerId); } catch { /* z. B. synthetische Events */ }
    li.classList.add('drag');
    ctx.sfx.tap();
  });
  list.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y0;
    drag.li.style.transform = `translateY(${dy}px) scale(1.03)`;
    const target = Math.max(0, Math.min(drag.items.length - 1, drag.i + Math.round(dy / drag.slot)));
    if (target !== drag.target) { drag.target = target; ctx.sfx.tap(); }
    drag.items.forEach((x, j) => {
      if (x === drag.li) return;
      let shift = 0;
      if (drag.i < target && j > drag.i && j <= target) shift = -drag.slot;
      if (drag.i > target && j < drag.i && j >= target) shift = drag.slot;
      x.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  });
  const drop = () => {
    if (!drag) return;
    const { i, target } = drag;
    drag = null;
    const [moved] = order.splice(i, 1);
    order.splice(target, 0, moved);
    ctx.save({ order });
    render();
    status.textContent = '';
  };
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', drop);

  btn.addEventListener('click', async () => {
    if (locked) return;
    const right = order.filter((id, i) => step.order[i] === id).length;
    if (right === order.length) {
      locked = true;
      btn.disabled = true;
      const lis = [...list.children];
      for (let i = 0; i < lis.length; i++) { lis[i].classList.add('right'); t.reveal(i); ctx.sfx.flip(); await sleep(180); }
      btn.textContent = 'Richtig sortiert ✓';
      ctx.solve();
    } else {
      status.textContent = right ? `${right} von ${order.length} stehen schon richtig.` : 'Noch keiner an der richtigen Stelle.';
      ctx.fail(list);
    }
  });
  return wrap;
}
