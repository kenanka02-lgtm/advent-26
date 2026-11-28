// Kleine DOM-Helfer, die alle Ansichten und Spiele benutzen.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [prop, val] of Object.entries(v)) {
        if (prop.startsWith('--')) el.style.setProperty(prop, val); else el.style[prop] = val;
      }
    }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function shake(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

export const fmt = (n) => Math.round(n).toLocaleString('de-DE');

export function countUp(el, to, ms = 1300) {
  const t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Buchstaben-Kacheln, die sich einzeln umdrehen (KERZE, MASKE, DATE …)
export function tiles(word) {
  const el = h('div', { class: 'tiles', 'aria-label': 'Lösungswort' },
    [...word].map((ch) => h('div', { class: 'tile' },
      h('div', { class: 'tile-in' }, h('span', { class: 'front' }, '?'), h('span', { class: 'back' }, ch)))));
  return {
    el,
    reveal(i) { el.children[i]?.classList.add('on'); },
    revealAll() { [...el.children].forEach((c) => c.classList.add('on')); },
    isComplete() { return [...el.children].every((c) => c.classList.contains('on')); },
  };
}

let toastTimer;
export function toast(text, ms = 2600) {
  let el = document.querySelector('.toast');
  if (!el) { el = h('div', { class: 'toast', role: 'status' }); document.body.append(el); }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// Teilt „🐹 Dino“ in Emoji und Text (für große Emoji-Karten)
export function splitEmoji(t) {
  const m = String(t).match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}‍️]*)\s+(.*)$/u);
  return m ? { e: m[1], t: m[2] } : { e: '', t };
}

// Feld-Koordinaten aus einem Pointer-Event (für Labyrinth und Buchstabensalat)
export function cellFromEvent(e, el, rows, cols) {
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  if (x < 0 || y < 0 || x >= 1 || y >= 1) return null;
  return [Math.floor(y * rows), Math.floor(x * cols)];
}
