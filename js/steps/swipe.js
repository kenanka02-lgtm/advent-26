// „Wer hat's gesagt?“ – Karten nach links oder rechts wischen.
import { h } from '../ui.js?v=mx2g739k';

export function swipe(step, ctx) {
  const wrap = h('div', { class: 'step step-swipe' }, step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);
  const total = step.cards.length;
  let idx = Math.min(ctx.saved.i || 0, total);
  const L = step.left, R = step.right;

  const done = () => h('div', { class: 'sw-done pop' }, `✓ Alle ${total} richtig zugeordnet`);
  if (ctx.done || idx >= total) { wrap.append(done()); return wrap; }

  const labels = h('div', { class: 'sw-labels' },
    h('span', { class: 'sw-side l' }, `← ${L.emoji} ${L.label}`),
    h('span', { class: 'sw-side r' }, `${R.label} ${R.emoji} →`));
  const stage = h('div', { class: 'swipe' });
  const count = h('div', { class: 'sw-count' });
  const bL = h('button', { class: 'btn ghost', type: 'button' }, `← ${L.emoji} ${L.label}`);
  const bR = h('button', { class: 'btn ghost', type: 'button' }, `${R.emoji} ${R.label} →`);
  const btns = h('div', { class: 'sw-btns' }, bL, bR);
  wrap.append(labels, stage, count, btns);

  let busy = false;
  function render() {
    stage.replaceChildren();
    for (let k = Math.min(total - 1, idx + 2); k >= idx; k--) {
      const depth = k - idx;
      const card = h('div', { class: 'sw-card', style: { transform: `translateY(${depth * 12}px) scale(${1 - depth * 0.05})`, zIndex: String(10 - depth), opacity: depth > 1 ? '0.7' : '1' } },
        h('div', { class: 'sw-tag l' }, `${L.emoji} ${L.label}`),
        h('div', { class: 'sw-tag r' }, `${R.label} ${R.emoji}`),
        h('div', { class: 'sw-text' }, step.cards[k].t));
      stage.append(card);
      if (!depth) attach(card);
    }
    count.textContent = `${idx + 1} / ${total}`;
  }

  function decide(card, side) {
    if (busy) return;
    const dir = side === 'left' ? -1 : 1;
    if (step.cards[idx].side === side) {
      busy = true;
      card.style.transition = 'transform .45s cubic-bezier(.5,0,.75,0), opacity .45s';
      card.style.transform = `translateX(${dir * innerWidth}px) rotate(${dir * 28}deg)`;
      card.style.opacity = '0';
      idx++;
      ctx.save({ i: idx });
      if (idx >= total) {
        setTimeout(() => { stage.replaceWith(done()); btns.remove(); count.remove(); labels.remove(); ctx.solve(); }, 380);
      } else {
        ctx.good();
        setTimeout(() => { busy = false; render(); }, 300);
      }
    } else {
      card.style.transition = 'transform .55s cubic-bezier(.3,1.7,.5,1)';
      card.style.transform = 'translateX(0) rotate(0)';
      card.classList.add('nope');
      ctx.fail(null);
      setTimeout(() => card.classList.remove('nope'), 800);
    }
  }

  function attach(card) {
    let x0 = null, y0 = 0, dx = 0, pid = null, locked = false;
    const tagL = card.querySelector('.sw-tag.l');
    const tagR = card.querySelector('.sw-tag.r');
    const resetTags = () => { tagL.style.opacity = '0'; tagR.style.opacity = '0'; };
    card.addEventListener('pointerdown', (e) => { if (busy) return; x0 = e.clientX; y0 = e.clientY; dx = 0; pid = e.pointerId; locked = false; card.style.transition = 'none'; });
    card.addEventListener('pointermove', (e) => {
      if (x0 === null || e.pointerId !== pid) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!locked) {
        if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) { locked = true; try { card.setPointerCapture(pid); } catch { /* z. B. synthetische Events */ } }
        else if (Math.abs(my) > 12) { x0 = null; return; }
        else return;
      }
      dx = mx;
      card.style.transform = `translateX(${dx}px) rotate(${dx / 16}deg)`;
      tagL.style.opacity = String(Math.min(1, Math.max(0, -dx / 90)));
      tagR.style.opacity = String(Math.min(1, Math.max(0, dx / 90)));
    });
    const end = () => {
      if (x0 === null) return;
      x0 = null;
      resetTags();
      if (Math.abs(dx) > 85) decide(card, dx < 0 ? 'left' : 'right');
      else { card.style.transition = 'transform .35s cubic-bezier(.3,1.5,.5,1)'; card.style.transform = 'translateX(0) rotate(0)'; }
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', () => { x0 = null; resetTags(); card.style.transition = 'transform .3s'; card.style.transform = 'translateX(0) rotate(0)'; });
  }

  const top = () => stage.lastElementChild;
  bL.addEventListener('click', () => top() && decide(top(), 'left'));
  bR.addEventListener('click', () => top() && decide(top(), 'right'));
  render();
  return wrap;
}
