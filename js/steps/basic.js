// Einfache Rätsel-Bausteine: Antwortfelder, Auswahl, Schätz-Regler, Aufdeck-Karten, Knopf, Finale.
import { h, shake, tiles, fmt, countUp, splitEmoji, toast, sleep } from '../ui.js?v=mx2epq62';
import { matches, isFreeAnswer } from '../match.js?v=mx2epq62';

const intro = (step) => (step.intro ? h('div', { class: 'step-intro', html: step.intro }) : null);

// ---------- Antwortfelder ----------
export function fields(step, ctx) {
  const wrap = h('div', { class: 'step step-fields' }, intro(step));
  const t = step.tiles ? tiles(step.tiles) : null;
  if (t) wrap.append(t.el);
  const okSet = new Set(ctx.saved.ok || []);
  const values = { ...(ctx.saved.v || {}) };
  const persist = () => ctx.save({ ok: [...okSet], v: values });

  const rows = step.fields.map((f, i) => {
    const attrs = { autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': f.label.replace(/<[^>]+>/g, ' ') };
    const input = f.multiline ? h('textarea', { rows: 3, ...attrs }) : h('input', { type: 'text', ...attrs });
    input.value = values[i] || '';
    const row = h('label', { class: 'field' },
      h('span', { class: 'flabel', html: f.label }),
      f.sub ? h('span', { class: 'fsub' }, f.sub) : null,
      h('span', { class: 'fwrap' }, input, h('span', { class: 'fmark' })));
    input.addEventListener('input', () => { values[i] = input.value; row.classList.remove('bad'); persist(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !f.multiline) { e.preventDefault(); input.blur(); check(); } });
    wrap.append(row);
    return { f, input, row };
  });

  const btn = h('button', { class: 'btn primary', type: 'button', onclick: () => check() }, step.button || 'Prüfen');
  wrap.append(btn);

  const markOk = (i, live) => {
    const r = rows[i];
    r.row.classList.add('ok');
    r.input.readOnly = true;
    if (t && r.f.letter) {
      if (live) setTimeout(() => { t.reveal(i); ctx.sfx.flip(); }, 250);
      else t.reveal(i);
    }
  };
  const finish = () => { btn.disabled = true; btn.textContent = 'Gelöst ✓'; };

  if (ctx.done) {
    rows.forEach((_, i) => markOk(i, false));
    t?.revealAll();
    finish();
    return wrap;
  }
  okSet.forEach((i) => markOk(i, false));

  function check() {
    let bad = false; let newOk = 0; let empty = 0;
    rows.forEach((r, i) => {
      if (okSet.has(i)) return;
      const val = r.input.value;
      if (!val.trim()) { empty++; return; }
      const good = r.f.free ? isFreeAnswer(val) : matches(val, r.f.answers);
      if (good) { okSet.add(i); newOk++; markOk(i, true); } else { bad = true; r.row.classList.add('bad'); shake(r.row); }
    });
    persist();
    if (okSet.size === rows.length) { finish(); ctx.solve(); return; }
    if (bad) ctx.fail();
    else if (newOk) ctx.good();
    else if (empty) toast('Erst was eintippen :)');
  }
  return wrap;
}

// ---------- Auswahl (Multiple Choice) ----------
export function choice(step, ctx) {
  const wrap = h('div', { class: 'step step-choice' }, intro(step));
  const t = step.tiles ? tiles(step.tiles) : null;
  if (t) wrap.append(t.el);
  const okSet = new Set(ctx.saved.ok || []);
  const badMap = { ...(ctx.saved.bad || {}) };
  const persist = () => ctx.save({ ok: [...okSet], bad: badMap });

  step.questions.forEach((q, qi) => {
    const box = h('div', { class: 'opts' + (step.layout === 'grid' ? ' grid' : '') });
    const buttons = q.options.map((o, oi) => {
      const { e, t: text } = step.layout === 'grid' ? splitEmoji(o.t) : { e: '', t: o.t };
      const b = h('button', { class: 'opt', type: 'button' },
        o.l ? h('span', { class: 'ol' }, o.l) : null,
        e ? h('span', { class: 'oe' }, e) : null,
        h('span', { class: 'ot' }, text));
      b.addEventListener('click', () => pick(oi, b));
      box.append(b);
      return b;
    });
    const solvedView = () => {
      buttons.forEach((b, oi) => { b.disabled = true; if (q.options[oi].ok) b.classList.add('ok'); });
      if (t) t.reveal(qi);
    };
    if (ctx.done || okSet.has(qi)) solvedView();
    else (badMap[qi] || []).forEach((oi) => { buttons[oi].classList.add('bad'); buttons[oi].disabled = true; });

    function pick(oi, b) {
      if (okSet.has(qi) || ctx.done) return;
      if (q.options[oi].ok) {
        okSet.add(qi);
        buttons.forEach((x) => { x.disabled = true; });
        b.classList.add('ok', 'pop');
        if (t) setTimeout(() => { t.reveal(qi); ctx.sfx.flip(); }, 200);
        persist();
        if (okSet.size === step.questions.length) ctx.solve(); else ctx.good();
      } else {
        badMap[qi] = [...(badMap[qi] || []), oi];
        b.classList.add('bad');
        b.disabled = true;
        persist();
        ctx.fail(b);
      }
    }
    wrap.append(h('div', { class: 'q', html: q.q }), box);
  });
  return wrap;
}

// ---------- Schätz-Regler ----------
export function slider(step, ctx) {
  const wrap = h('div', { class: 'step step-slider' }, intro(step));
  const vals = ctx.saved.v || step.items.map((it) => it.start ?? Math.round((it.min + it.max) / 2));
  const items = step.items.map((it, i) => {
    const out = h('div', { class: 'sl-val' }, 'ca. ' + fmt(vals[i]));
    const input = h('input', { type: 'range', min: it.min, max: it.max, step: it.step, 'aria-label': it.q });
    input.value = vals[i];
    const res = h('div', { class: 'sl-res' });
    const paint = () => input.style.setProperty('--p', ((input.value - it.min) / (it.max - it.min)) * 100 + '%');
    input.addEventListener('input', () => {
      vals[i] = +input.value; out.textContent = 'ca. ' + fmt(vals[i]); paint();
      res.textContent = ''; res.className = 'sl-res';
      ctx.save({ v: vals });
    });
    paint();
    wrap.append(h('div', { class: 'sl' }, h('div', { class: 'sl-q' }, it.q), out, input, res));
    return { it, input, out, res };
  });
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Schätzung abgeben');
  wrap.append(btn);

  const hit = (it, v) => Math.abs(v - it.answer) <= (it.abs ? it.tol : it.answer * it.tol);
  const reveal = (animate) => {
    items.forEach(({ it, input, res }, i) => {
      input.disabled = true;
      const ok = hit(it, vals[i]);
      res.className = 'sl-res ' + (ok ? 'hit' : 'miss');
      const num = h('b', {}, animate ? '0' : fmt(it.answer));
      res.replaceChildren(ok ? '✓ Richtig: ' : '✗ Richtig wäre: ', num);
      if (animate) countUp(num, it.answer);
    });
    btn.disabled = true; btn.textContent = 'Geschätzt ✓';
  };
  if (ctx.done || ctx.saved.passed) { reveal(false); return wrap; }

  btn.addEventListener('click', () => {
    const hits = items.filter(({ it }, i) => hit(it, vals[i])).length;
    if (hits >= (step.need || items.length)) {
      ctx.save({ v: vals, passed: true });
      reveal(true);
      setTimeout(() => ctx.solve(), 1400);
    } else {
      items.forEach(({ it, res }, i) => {
        const ok = hit(it, vals[i]);
        res.className = 'sl-res ' + (ok ? 'hit' : 'miss');
        res.textContent = ok ? '✓ Nah dran' : vals[i] > it.answer ? '📉 Zu hoch' : '📈 Zu niedrig';
      });
      ctx.fail(btn);
    }
  });
  return wrap;
}

// ---------- Aufdeck-Karten (Beweisstücke) ----------
export function reveal(step, ctx) {
  const wrap = h('div', { class: 'step step-reveal' }, intro(step));
  const open = new Set(ctx.saved.open || []);
  const grid = h('div', { class: 'cards' });
  step.cards.forEach((c, i) => {
    const card = h('button', { class: 'card', type: 'button', 'aria-label': c.front },
      h('div', { class: 'card-in' },
        h('div', { class: 'card-front' }, h('span', { class: 'card-ico' }, '🔎'), c.front),
        h('div', { class: 'card-back', html: c.back })));
    if (ctx.done || open.has(i)) card.classList.add('open');
    card.addEventListener('click', () => {
      if (card.classList.contains('open') || ctx.done) return;
      card.classList.add('open');
      ctx.sfx.flip();
      open.add(i);
      ctx.save({ open: [...open] });
      if (open.size === step.cards.length) setTimeout(() => ctx.solve(), 700);
    });
    grid.append(card);
  });
  wrap.append(grid);
  return wrap;
}

// ---------- Knopf (z. B. WhatsApp öffnen) ----------
export function action(step, ctx) {
  const wrap = h('div', { class: 'step step-action' }, intro(step));
  if (ctx.done) { wrap.append(h('p', { class: 'small done-note' }, '✓ Erledigt')); return wrap; }
  const box = h('div', { class: 'action' });
  const finish = (delay) => setTimeout(() => {
    box.replaceWith(h('p', { class: 'small done-note pop' }, '✓ Erledigt'));
    ctx.solve();
  }, delay);
  const go = h('a', { class: 'btn wa', href: step.href }, step.label);
  go.addEventListener('click', () => finish(400));
  const alt = h('button', { class: 'btn ghost', type: 'button', onclick: () => finish(0) }, step.alt || 'Weiter');
  box.append(go, alt);
  wrap.append(box);
  return wrap;
}

// ---------- Finale (Türchen 24) ----------
export function final(step, ctx) {
  const wrap = h('div', { class: 'step step-final' }, intro(step));
  const btn = h('button', { class: 'btn primary gold', type: 'button' }, step.button || 'Fertig');
  if (ctx.done) { btn.disabled = true; btn.textContent = '✓'; }
  btn.addEventListener('click', async () => { btn.disabled = true; await sleep(150); ctx.solve(); });
  wrap.append(btn);
  return wrap;
}
