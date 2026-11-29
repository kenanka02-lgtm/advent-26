// Winterwelt unten auf der Startseite: Berge, Wald, Dorf, Vordergrund.
// Die Ebenen verschieben sich mit der Neigung vom Handy (Parallax), Schütteln macht einen Schneesturm,
// dreimal auf den Mond tippen gibt Sternschnuppen.
import { reduced, toast, h } from './ui.js?v=mx2hg0u5';
import { burst, sfx, snowWind, snowStorm } from './fx.js?v=mx2hg0u5';

const W = 1000;
const TAU = Math.PI * 2;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r1 = (n) => Math.round(n * 10) / 10;

// Tanne aus drei Dreiecken, optional mit Schnee auf den Spitzen
function pine(x, base, hgt, fill, snowy) {
  let d = '';
  let s = '';
  for (let k = 0; k < 3; k++) {
    const top = base - hgt + k * hgt * 0.27;
    const bw = hgt * (0.2 + k * 0.08);
    const bot = top + hgt * 0.42;
    d += `M${r1(x)} ${r1(top)}L${r1(x + bw)} ${r1(bot)}L${r1(x - bw)} ${r1(bot)}Z`;
    if (snowy) s += `M${r1(x)} ${r1(top)}L${r1(x + bw * 0.32)} ${r1(top + hgt * 0.13)}L${r1(x - bw * 0.32)} ${r1(top + hgt * 0.13)}Z`;
  }
  d += `M${r1(x - hgt * 0.03)} ${r1(base - hgt * 0.16)}h${r1(hgt * 0.06)}v${r1(hgt * 0.16)}h${r1(-hgt * 0.06)}Z`;
  return `<path d="${d}" fill="${fill}"/>` + (s ? `<path d="${s}" fill="#c9d2ff" opacity=".55"/>` : '');
}

const curve = (f, step = 20) => { let d = `M0 300L0 ${r1(f(0))}`; for (let x = step; x <= W; x += step) d += `L${x} ${r1(f(x))}`; return d + `L${W} 300Z`; };

function far() {
  const P = [[0, 200], [70, 165], [130, 185], [210, 120], [290, 170], [370, 105], [450, 160], [520, 130], [600, 175], [680, 110], [760, 165], [840, 135], [920, 180], [1000, 200]];
  let caps = '';
  P.forEach(([x, y], i) => {
    if (y > 150) return;
    const [lx, ly] = P[i - 1];
    const [rx, ry] = P[i + 1];
    const tl = 24 / (ly - y);
    const tr = 24 / (ry - y);
    const ax = x + (lx - x) * tl;
    const bx = x + (rx - x) * tr;
    caps += `M${x} ${y}L${r1(bx)} ${y + 24}L${r1(x + (bx - x) * 0.4)} ${y + 18}L${x} ${y + 27}L${r1(x + (ax - x) * 0.45)} ${y + 17}L${r1(ax)} ${y + 24}Z`;
  });
  return `<defs><linearGradient id="gfar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34407f"/><stop offset="1" stop-color="#1c2252"/></linearGradient></defs>`
    + `<path d="M0 300${P.map(([x, y]) => `L${x} ${y}`).join('')}L1000 300Z" fill="url(#gfar)" opacity=".92"/><path d="${caps}" fill="#d6ddff" opacity=".42"/>`;
}

function mid() {
  const y = (x) => 222 - 10 * Math.sin(TAU * x / W * 2) - 6 * Math.sin(TAU * x / W * 3 + 1);
  let t = '';
  seed = 23;
  for (let i = 0; i < 40; i++) {
    const x = (i + 0.1 + rnd() * 0.8) * (W / 40);
    t += pine(x, y(x) + 6, 26 + rnd() * 30, '#121a42', true);
  }
  return `<path d="${curve(y)}" fill="#1a2253"/>${t}`;
}

function house(x, w, hh, g, hue) {
  const top = g - hh;
  const roof = top - w * 0.42;
  const win = (wx, wy, d) => `<rect x="${r1(wx - 4)}" y="${r1(wy - 4)}" width="16" height="16" rx="3" fill="#ffc861" opacity=".18"/><rect class="lit" style="animation-delay:${d}s" x="${r1(wx)}" y="${r1(wy)}" width="8" height="8" rx="1" fill="#ffd27a"/>`;
  const cx = x + w * 0.22;
  return `<rect x="${r1(cx - 4)}" y="${r1(roof + 4)}" width="8" height="${r1(w * 0.3)}" fill="#141938"/>`
    + [0, 1.3, 2.6].map((d) => `<circle class="smk" style="animation-delay:${d + hue}s" cx="${r1(cx)}" cy="${r1(roof + 2)}" r="3.5" fill="#c3cbef"/>`).join('')
    + `<rect x="${r1(x - w / 2)}" y="${r1(top)}" width="${w}" height="${hh}" fill="#1d2454"/>`
    + `<path d="M${r1(x - w / 2 - 5)} ${r1(top + 1)}L${r1(x)} ${r1(roof)}L${r1(x + w / 2 + 5)} ${r1(top + 1)}Z" fill="#151a3d"/>`
    + `<path d="M${r1(x - w / 2 - 6)} ${r1(top + 2)}L${r1(x)} ${r1(roof - 2)}L${r1(x + w / 2 + 6)} ${r1(top + 2)}L${r1(x + w / 2 - 2)} ${r1(top - 3)}L${r1(x)} ${r1(roof + 4)}L${r1(x - w / 2 + 2)} ${r1(top - 3)}Z" fill="#cfd7ff" opacity=".9"/>`
    + win(x - w * 0.3, top + hh * 0.22, hue) + win(x + w * 0.3 - 8, top + hh * 0.22, hue + 2.1)
    + `<rect x="${r1(x - 5)}" y="${r1(g - 15)}" width="10" height="15" rx="1.5" fill="#ff9e4a" opacity=".75"/>`;
}

function village() {
  const g = (x) => 252 - 5 * Math.sin(TAU * x / W * 2 + 0.5);
  const H = [[120, 54, 36, 0.4], [330, 50, 38, 0], [410, 60, 44, 1.7], [605, 56, 40, 0.9], [690, 48, 34, 2.4], [870, 58, 40, 1.2]];
  const houses = H.map(([x, w, hh, d]) => house(x, w, hh, g(x) + 2, d)).join('');
  // geschmückter Baum
  const tx = 500;
  const tb = g(tx) + 2;
  const colors = ['#ff5b4f', '#ffd66b', '#7aa7ff', '#5fe08a', '#ff8ad8'];
  let lights = '';
  seed = 5;
  for (let i = 0; i < 14; i++) {
    const k = rnd();
    const yy = tb - 12 - k * 52;
    const half = (1 - k) * 20 + 3;
    lights += `<circle class="bl" style="animation-delay:${r1(rnd() * 1.6)}s" cx="${r1(tx + (rnd() * 2 - 1) * half)}" cy="${r1(yy)}" r="2" fill="${colors[i % 5]}"/>`;
  }
  const tree = pine(tx, tb, 74, '#14402c', true) + lights + `<text x="${tx}" y="${r1(tb - 70)}" font-size="14" text-anchor="middle" class="tstar">⭐</text>`;
  // Biber und Hamster im Schnee, mit Herz
  const duo = `<text x="540" y="${r1(g(540) + 1)}" font-size="17" text-anchor="middle">🦫</text><text x="560" y="${r1(g(560) + 1)}" font-size="15" text-anchor="middle">🐹</text>`
    + `<text class="hrt" x="550" y="${r1(g(550) - 20)}" font-size="9" text-anchor="middle">❤️</text>`;
  // Schneefigur
  const sx = 770;
  const sb = g(sx) + 1;
  const man = `<circle cx="${sx}" cy="${sb - 9}" r="10" fill="#dfe5ff"/><circle cx="${sx}" cy="${sb - 24}" r="7" fill="#e8ecff"/><circle cx="${sx - 2.4}" cy="${sb - 25.5}" r="1" fill="#1b1f3a"/><circle cx="${sx + 2.4}" cy="${sb - 25.5}" r="1" fill="#1b1f3a"/><path d="M${sx} ${sb - 23.5}l6 1.2-6 1.2Z" fill="#ff8c3a"/><rect x="${sx - 7}" y="${sb - 19}" width="14" height="3" rx="1.5" fill="#c8322a"/>`;
  return `<defs><linearGradient id="gsnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d4a8c"/><stop offset="1" stop-color="#20275a"/></linearGradient></defs>`
    + `<path d="${curve(g)}" fill="url(#gsnow)"/>` + houses + tree + duo + man;
}

function fore() {
  const y = (x) => 286 - 7 * Math.sin(TAU * x / W * 3);
  const P = [[20, 150], [285, 125], [722, 135], [975, 110]].map(([x, hh]) => pine(x, y(x) + 8, hh, '#0b1030', true)).join('');
  return `<path d="${curve(y)}" fill="#2a3470"/><path d="${curve(y).replace(/L1000 300Z$/, '').replace(/^M0 300L/, 'M')}" fill="none" stroke="#9aa7ea" stroke-opacity=".25" stroke-width="2"/>` + P;
}

const LAYERS = [['far', far, 10], ['mid', mid, 20], ['vil', village, 34], ['fore', fore, 56]];

// ---------- Bewegung ----------
export const tilt = { x: 0, y: 0 };
let target = { x: 0, y: 0 };
let lastGyro = 0;
let lastPointer = 0;
let listening = false;
let layerEls = [];
let moon = null;
let aurora = null;

function onOrient(e) {
  if (e.gamma == null) return;
  lastGyro = performance.now();
  target.x = Math.max(-1, Math.min(1, e.gamma / 22));
  target.y = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 25));
}

let lastShake = 0;
let hits = [];
let prevG = null;
function onMotion(e) {
  const a = e.acceleration;
  let mag = 0;
  if (a && a.x != null) mag = Math.hypot(a.x, a.y, a.z);
  else if (e.accelerationIncludingGravity?.x != null) {
    const g = e.accelerationIncludingGravity;
    if (prevG) mag = Math.hypot(g.x - prevG.x, g.y - prevG.y, g.z - prevG.z);
    prevG = { x: g.x, y: g.y, z: g.z };
  }
  if (mag < 17) return;
  const t = performance.now();
  hits = hits.filter((x) => t - x < 700);
  hits.push(t);
  if (hits.length >= 3 && t - lastShake > 2500) {
    lastShake = t;
    hits = [];
    snowStorm();
    sfx.whoosh();
    if (!document.documentElement.classList.contains('noscroll')) toast('❄️ Schneesturm hahahaha');
  }
}

function listen() {
  if (listening) return;
  listening = true;
  addEventListener('deviceorientation', onOrient);
  addEventListener('devicemotion', onMotion);
}

// Muss direkt in einem Tipp-Handler aufgerufen werden (iPhone fragt sonst nicht nach)
export function askMotion(cb) {
  const DO = window.DeviceOrientationEvent;
  const DM = window.DeviceMotionEvent;
  if (typeof DO?.requestPermission === 'function') {
    Promise.all([DO.requestPermission(), typeof DM?.requestPermission === 'function' ? DM.requestPermission() : 'granted'])
      .then(([a]) => { if (a === 'granted') listen(); cb?.(a); })
      .catch(() => cb?.('denied'));
  } else { listen(); cb?.('granted'); }
}
export const hasGyro = () => lastGyro > 0;
export const needsMotionPermission = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';

function frame(t) {
  if (!document.hidden && !document.documentElement.classList.contains('noscroll')) {
    const now = performance.now();
    if (now - lastGyro > 1500 && now - lastPointer > 3000) {
      target.x = Math.sin(t / 5200) * 0.45;
      target.y = Math.sin(t / 7300) * 0.2;
    }
    tilt.x += (target.x - tilt.x) * 0.07;
    tilt.y += (target.y - tilt.y) * 0.07;
    for (const [el, depth] of layerEls) el.style.transform = `translate3d(calc(-50% + ${(-tilt.x * depth).toFixed(1)}px), ${(-tilt.y * depth * 0.35).toFixed(1)}px, 0)`;
    if (moon) moon.style.transform = `translate3d(${(tilt.x * 7).toFixed(1)}px, ${(tilt.y * 4).toFixed(1)}px, 0)`;
    if (aurora) aurora.style.translate = `${(tilt.x * -14).toFixed(1)}px 0`;
    snowWind(tilt.x * 55);
  }
  requestAnimationFrame(frame);
}

// ---------- Easter Eggs ----------
let moonTaps = 0;
let moonTimer = null;
function shootingStars() {
  const sky = document.querySelector('.sky');
  if (!sky) return;
  for (let i = 0; i < 6; i++) {
    const s = h('i', { class: 'shoot fast', style: { top: 4 + Math.random() * 30 + '%', left: 40 + Math.random() * 60 + '%', animationDelay: i * 0.22 + 's' } });
    sky.append(s);
    setTimeout(() => s.remove(), 2600 + i * 220);
  }
}
const BUSY = 'button, a, input, textarea, select, label, summary, details, .overlay, .unlock, .wrapped, .album, .opening, .intro, .finale, .mission, .probe-bar, .status';
function onClick(e) {
  if (e.target.closest?.(BUSY)) return;
  if (document.documentElement.classList.contains('noscroll')) return;
  const r = moon?.getBoundingClientRect();
  if (r && e.clientX >= r.left - 10 && e.clientX <= r.right + 10 && e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10) {
    moonTaps++;
    moon.classList.remove('boop'); void moon.offsetWidth; moon.classList.add('boop');
    sfx.pop();
    clearTimeout(moonTimer);
    moonTimer = setTimeout(() => { moonTaps = 0; }, 1600);
    if (moonTaps >= 3) { moonTaps = 0; shootingStars(); sfx.magic(); toast('🌠 Wünsch dir was'); }
    return;
  }
  burst({ x: e.clientX, y: e.clientY, emoji: ['✨', '❄️'], count: 14, power: 0.45, gravity: 0.2 });
  sfx.tap();
}

export function startWorld({ motion } = {}) {
  const el = h('div', { class: 'world', 'aria-hidden': 'true' });
  for (const [name, fn, depth] of LAYERS) {
    const tile = `<svg viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">${fn()}</svg>`;
    const layer = h('div', { class: 'wl wl-' + name, html: tile.repeat(3) });
    el.append(layer);
    layerEls.push([layer, depth]);
  }
  document.querySelector('.sky')?.after(el);
  moon = document.querySelector('.moon');
  aurora = document.querySelector('.aurora');
  addEventListener('click', onClick);
  if (!needsMotionPermission() || motion === 'granted') listen();
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    lastPointer = performance.now();
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = (e.clientY / innerHeight - 0.5) * 1.2;
  });
  if (!reduced()) requestAnimationFrame(frame);
}
