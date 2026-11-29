// Effekte: Schnee, Konfetti, Töne (alles selbst gezeichnet bzw. synthetisiert, keine Dateien).
import { reduced } from './ui.js?v=mx2gtyvp';

const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

function fitCanvas(c) {
  const d = DPR();
  c.width = Math.round(innerWidth * d);
  c.height = Math.round(innerHeight * d);
  c.style.width = innerWidth + 'px';
  c.style.height = innerHeight + 'px';
}

// ---------- Schnee ----------
const snow = { flakes: [], color: '255,255,255', running: false, last: 0, wind: 0, storm: 0, make: null };
export function startSnow(canvas) {
  const ctx = canvas.getContext('2d');
  const make = (init) => ({
    x: Math.random() * innerWidth,
    y: init ? Math.random() * innerHeight : -10,
    r: 0.8 + Math.random() * 2.6,
    vy: 18 + Math.random() * 38,
    sway: 10 + Math.random() * 25,
    ph: Math.random() * Math.PI * 2,
    a: 0.35 + Math.random() * 0.55,
  });
  snow.make = make;
  const count = () => (reduced() ? 18 : Math.round(Math.min(110, innerWidth * innerHeight / 9000)));
  let lastW = 0;
  const reset = () => {
    fitCanvas(canvas);
    if (Math.abs(innerWidth - lastW) > 2) { lastW = innerWidth; snow.flakes = Array.from({ length: count() }, () => make(true)); }
  };
  reset();
  addEventListener('resize', reset);
  snow.running = true;
  const loop = (t) => {
    const dt = Math.min(0.05, (t - (snow.last || t)) / 1000);
    snow.last = t;
    if (!document.hidden) {
      const d = DPR();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const k = 1 + snow.storm * 2.6;
      const gust = snow.wind + snow.storm * 320 * Math.sin(t / 420);
      let dead = false;
      for (const f of snow.flakes) {
        f.y += f.vy * dt * (reduced() ? 0.3 : 1) * k;
        f.x += gust * dt * (0.4 + f.r / 3);
        if (f.x < -30) f.x += innerWidth + 60; else if (f.x > innerWidth + 30) f.x -= innerWidth + 60;
        f.ph += dt * 0.8;
        const x = f.x + Math.sin(f.ph) * f.sway;
        if (f.y > innerHeight + 10) { if (f.tmp && snow.storm < 0.3) { f.dead = dead = true; continue; } Object.assign(f, make(false)); }
        ctx.beginPath();
        ctx.fillStyle = `rgba(${snow.color},${f.a})`;
        ctx.arc(x * d, f.y * d, f.r * d, 0, Math.PI * 2);
        ctx.fill();
      }
      if (dead) snow.flakes = snow.flakes.filter((f) => !f.dead);
      snow.storm = Math.max(0, snow.storm - dt / 3.2);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
export const snowWind = (v) => { snow.wind = v; };
// Schneesturm (beim Schütteln): kurz viel mehr Flocken, schneller, mit Böen
export function snowStorm() {
  if (reduced() || !snow.make) return;
  snow.storm = 1;
  if (snow.flakes.filter((f) => f.tmp).length < 150) for (let i = 0; i < 140; i++) snow.flakes.push({ ...snow.make(true), tmp: true });
}
export const snowColor = (rgb) => { snow.color = rgb; };

// ---------- Konfetti ----------
const PAPER = ['#d23a2f', '#f2c14e', '#2f8f5b', '#fff3d6', '#e86a8a', '#7aa7ff'];
let parts = [];
let cctx;
let running = false;
export function burst({ x, y, emoji = [], count = 110, power = 1, gravity = 0.32 } = {}) {
  const canvas = document.getElementById('confetti');
  if (!canvas) return;
  if (!cctx) { cctx = canvas.getContext('2d'); fitCanvas(canvas); addEventListener('resize', () => fitCanvas(canvas)); }
  const d = DPR();
  const ox = (x ?? innerWidth / 2) * d;
  const oy = (y ?? innerHeight * 0.35) * d;
  const n = reduced() ? Math.round(count / 4) : count;
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const sp = (7 + Math.random() * 11) * power * d;
    const isEmoji = emoji.length && Math.random() < 0.35;
    parts.push({
      x: ox, y: oy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      g: gravity * d, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      w: (6 + Math.random() * 6) * d, hgt: (10 + Math.random() * 8) * d,
      color: PAPER[i % PAPER.length], emoji: isEmoji ? emoji[i % emoji.length] : null,
      size: (20 + Math.random() * 14) * d, life: 0, max: 150 + Math.random() * 60,
    });
  }
  if (!running) { running = true; requestAnimationFrame(confettiLoop); }
}
function confettiLoop() {
  const canvas = cctx.canvas;
  cctx.clearRect(0, 0, canvas.width, canvas.height);
  parts = parts.filter((p) => p.life < p.max && p.y < canvas.height + 60);
  for (const p of parts) {
    p.life++;
    p.vx *= 0.985; p.vy = p.vy * 0.985 + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    const alpha = Math.min(1, (p.max - p.life) / 40);
    cctx.save();
    cctx.globalAlpha = alpha;
    cctx.translate(p.x, p.y);
    cctx.rotate(p.rot);
    if (p.emoji) {
      cctx.font = `${p.size}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      cctx.textAlign = 'center'; cctx.textBaseline = 'middle';
      cctx.fillText(p.emoji, 0, 0);
    } else {
      cctx.fillStyle = p.color;
      cctx.scale(1, Math.cos(p.life * 0.12));
      cctx.fillRect(-p.w / 2, -p.hgt / 2, p.w, p.hgt);
    }
    cctx.restore();
  }
  if (parts.length) requestAnimationFrame(confettiLoop);
  else { running = false; cctx.clearRect(0, 0, canvas.width, canvas.height); }
}

// ---------- Töne ----------
let ac = null;
export const sound = { on: true };
function audio() {
  if (!sound.on) return null;
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
export function unlockAudio() { audio(); }

function tone(freq, start, dur, { type = 'sine', vol = 0.18, to = null } = {}) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function bell(freq, start, dur = 0.9, vol = 0.14) {
  tone(freq, start, dur, { vol });
  tone(freq * 2.01, start, dur * 0.6, { vol: vol * 0.35 });
  tone(freq * 3.02, start, dur * 0.35, { vol: vol * 0.15, type: 'triangle' });
}
function noise(start, dur, vol = 0.3, freq = 140) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.round(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  tap: () => tone(900, 0, 0.05, { vol: 0.05, type: 'triangle' }),
  pop: () => tone(520, 0, 0.12, { vol: 0.12, to: 980 }),
  flip: () => { tone(1200, 0, 0.08, { vol: 0.07, type: 'triangle' }); tone(1600, 0.05, 0.1, { vol: 0.05 }); },
  ok: () => { bell(880, 0, 0.5); bell(1318.5, 0.09, 0.7); },
  bad: () => { tone(230, 0, 0.18, { type: 'triangle', vol: 0.16, to: 150 }); tone(180, 0.12, 0.22, { type: 'triangle', vol: 0.12, to: 120 }); },
  win: () => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(f, i * 0.11, 1.1, 0.13));
    for (let i = 0; i < 8; i++) tone(2000 + Math.random() * 2500, 0.55 + i * 0.07, 0.25, { vol: 0.03 });
  },
  unlock: () => [392, 523.25, 659.25, 783.99].forEach((f, i) => bell(f, i * 0.07, 0.6, 0.1)),
  stamp: () => { noise(0, 0.25, 0.9, 180); tone(70, 0, 0.25, { vol: 0.35, to: 45 }); },
  whoosh: () => { noise(0, 1.5, 0.45, 520); noise(0.25, 1.3, 0.3, 900); },
  level: () => [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => bell(f, i * 0.075, 0.9, 0.11)),
  magic: () => { for (let i = 0; i < 14; i++) bell(700 + i * 120 + Math.random() * 60, i * 0.09, 1.4, 0.06); },
};

// ---------- Spieluhr: „Stille Nacht“ (1818, gemeinfrei), selbst synthetisiert ----------
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46 };
const MELODY = [
  ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6], ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
  ['D5', 4], ['D5', 2], ['B4', 6], ['C5', 4], ['C5', 2], ['G4', 6],
  ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2], ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
  ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2], ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
  ['D5', 4], ['D5', 2], ['F5', 3], ['D5', 1], ['B4', 2], ['C5', 6], ['E5', 6],
  ['C5', 3], ['G4', 1], ['E4', 2], ['G4', 3], ['F4', 1], ['D4', 2], ['C4', 12],
];
const BASS = { C4: 130.81, G4: 98, F4: 87.31 };
export const music = { on: true, playing: false };
let mTimer = null;
let mNext = 0;
let mIdx = 0;
const EIGHTH = 0.34;
function box(freq, at, dur) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const o2 = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine'; o2.type = 'triangle';
  o.frequency.value = freq * 2; o2.frequency.value = freq * 4.01;
  const g2 = a.createGain(); g2.gain.value = 0.18;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.05, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(1.2, dur));
  o.connect(g); o2.connect(g2).connect(g); g.connect(a.destination);
  o.start(at); o2.start(at); o.stop(at + Math.max(1.3, dur + 0.1)); o2.stop(at + Math.max(1.3, dur + 0.1));
}
function schedule() {
  const a = audio();
  if (!a || !music.playing) return;
  while (mNext < a.currentTime + 1.2) {
    if (mIdx >= MELODY.length) { mIdx = 0; mNext += EIGHTH * 10; continue; }
    const [n, len] = MELODY[mIdx];
    box(N[n], mNext, len * EIGHTH);
    if (mIdx % 4 === 0) box((BASS[n] || N[n] / 2) / 2, mNext, len * EIGHTH * 1.5);
    mNext += len * EIGHTH;
    mIdx++;
  }
}
export function musicStart() {
  if (!music.on || music.playing || !sound.on) return;
  const a = audio();
  if (!a) return;
  music.playing = true;
  mNext = a.currentTime + 0.3;
  mIdx = 0;
  mTimer = setInterval(schedule, 250);
  schedule();
}
export function musicStop() {
  music.playing = false;
  clearInterval(mTimer);
  mTimer = null;
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (music.playing) { musicStop(); music.resume = true; } }
  else if (music.resume) { music.resume = false; musicStart(); }
});
