// Adventskalender – Hauptprogramm: Startseite, Scan-Verarbeitung, Datumssperre, Türchen, Finale.
import { keyFromToken, keyFromBackup, openPayload, b64uEnc, b64uDec, openProbe } from './crypto.js?v=mx2gtyvp';
import { isOpen, unlockAt, currentDay, nextUnlock, split, dayLabel, DOORS } from './time.js?v=mx2gtyvp';
import { startSnow, snowColor, burst, sfx, sound, unlockAudio, music, musicStart, musicStop } from './fx.js?v=mx2gtyvp';
import { STEPS } from './steps/index.js?v=mx2gtyvp';
import { startWorld, askMotion, needsMotionPermission, tilt } from './world.js?v=mx2gtyvp';
import { h, shake, toast, sleep, reduced } from './ui.js?v=mx2gtyvp';

// ---------- Zeit (nur lokal per ?now=… verstellbar, online nie) ----------
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const params = new URLSearchParams(location.search);
// Probemodus (nur mit Kenans geheimem Probe-Link): alles offen, eigener Speicher, zählt nicht
const PROBE_KEY = 'advent26probe';
function loadProbe() { try { const p = JSON.parse(localStorage.getItem(PROBE_KEY)); return p && p.until > Date.now() && p.keys ? p : null; } catch { return null; } }
const PROBE = loadProbe();
const offset = PROBE ? Date.parse('2026-12-24T10:00:00+01:00') - Date.now()
  : LOCAL && params.get('now') ? Date.parse(params.get('now')) - Date.now() : 0;
const now = () => Date.now() + offset;

// ---------- Speicher ----------
const STORE = PROBE ? 'advent26probe-state' : 'advent26';
if (LOCAL && params.has('reset')) { try { localStorage.removeItem(STORE); } catch { /* egal */ } }
function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
const S = Object.assign({ tokens: {}, keys: {}, solved: {}, prog: {}, sound: true, intro: false }, load());
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* privater Modus */ } };
if (PROBE) Object.assign(S.keys, PROBE.keys);
sound.on = S.sound !== false;
music.on = S.music !== false;

// ---------- Daten ----------
let DATA = null;
async function data() {
  if (DATA) return DATA;
  const r = await fetch('data/doors.json?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('Daten nicht ladbar');
  DATA = await r.json();
  return DATA;
}
const payloads = {};

const app = document.getElementById('app');
const pad = (n) => String(n).padStart(2, '0');
const cd = (p) => (p.d ? `${p.d} ${p.d === 1 ? 'Tag' : 'Tage'} ${pad(p.h)}:${pad(p.m)}:${pad(p.s)}` : `${pad(p.h)}:${pad(p.m)}:${pad(p.s)}`);

// ---------- Spiel-Ebene: Level, Titel, Serie ----------
const TITLES = [[0, 'Neuling'], [1, 'Anfängerin'], [4, 'Spürnase'], [8, 'Detektivin'], [12, 'Rätselprofi'], [16, 'Meisterin'], [20, 'Legende'], [24, 'Rätselkönigin 👑']];
const solvedN = () => Object.keys(S.solved).filter((k) => +k >= 1).length;
const rank = (n) => TITLES.filter(([m]) => n >= m).at(-1);
const nextRank = (n) => TITLES.find(([m]) => m > n);
function streak() {
  const today = currentDay(now());
  let n = 0;
  for (let d = S.solved[today] ? today : today - 1; d >= 1; d--) {
    const at = S.solved[d]?.at;
    if (!at || at < unlockAt(d) || at >= unlockAt(d) + 864e5) break;
    n++;
  }
  return n;
}
function hud() {
  const n = solvedN();
  const [from, title] = rank(n);
  const nx = nextRank(n);
  const pct = nx ? ((n - from) / (nx[0] - from)) * 100 : 100;
  const st = streak();
  return h('div', { class: 'hud' },
    h('div', { class: 'hud-lvl' }, h('b', {}, String(n)), h('span', {}, 'Level')),
    h('div', { class: 'hud-main' },
      h('div', { class: 'hud-top' }, h('span', { class: 'hud-title' }, title), st >= 2 ? h('span', { class: 'hud-streak' }, `🔥 ${st} Tage`) : null),
      h('div', { class: 'hud-bar' }, h('i', { style: { '--w': pct + '%' } })),
      h('div', { class: 'hud-sub' }, nx ? `noch ${nx[0] - n} bis ${nx[1]}` : 'Alles geschafft 🎄')));
}

// ---------- Startseite ----------
const SAG = (x) => 4 + 88 * x * (1 - x); // Durchhang der Girlande (Bézier M0 4 Q50 48 100 4; y in px bei x in 0..1)
let statusEl = null;
let homeDay = -1;
let lastBagRect = null;

function garland() {
  const g = h('div', { class: 'garland', 'aria-hidden': 'true' });
  g.append(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), {}));
  const s = g.firstChild;
  s.setAttribute('viewBox', '0 0 100 30');
  s.setAttribute('preserveAspectRatio', 'none');
  s.innerHTML = '<path d="M0 4 Q50 48 100 4" />';
  const colors = ['gold', 'red', 'green', 'blue', 'gold', 'red', 'green', 'gold', 'blue'];
  colors.forEach((c, i) => {
    const x = 0.06 + (i * 0.88) / (colors.length - 1);
    g.append(h('span', { class: `light ${c}`, style: { left: x * 100 + '%', top: SAG(x) + 'px', animationDelay: `${-(i * 0.73) % 3}s` } }));
  });
  return g;
}

function bag(d, t, today, col) {
  const open = isOpen(d, t);
  const solved = !!S.solved[d];
  const isToday = d === today && !solved;
  const x = (col + 0.5) / 4;
  const cls = ['bag', open ? 'open' : 'locked', solved ? 'solved' : '', isToday ? 'today' : ''].join(' ').trim();
  const b = h('button', {
    class: cls, type: 'button',
    'aria-label': `Türchen ${d}${solved ? ', gelöst' : open ? ', offen' : ', noch geschlossen'}`,
    style: { '--sl': `${34 - SAG(x)}px`, '--delay': `${-((d * 0.77) % 6)}s` },
  },
  h('span', { class: 'string' }),
  h('span', { class: 'body' },
    h('span', { class: 'fold' }),
    h('span', { class: 'label' }, String(d)),
    solved ? h('span', { class: 'seal' }, '✓') : null,
    !open ? h('span', { class: 'lock' }, '🔒') : null),
  isToday ? h('span', { class: 'today-tag' }, 'Heute') : null);
  b.addEventListener('animationend', (e) => { if (e.animationName === 'wobble') b.classList.remove('wobble'); });
  b.addEventListener('click', () => {
    sfx.tap();
    if (!isOpen(d, now())) {
      b.classList.remove('wobble'); void b.offsetWidth; b.classList.add('wobble');
      const p = split(unlockAt(d) - now());
      toast(`🔒 Türchen ${d} öffnet sich ${p.d ? `in ${p.d} ${p.d === 1 ? 'Tag' : 'Tagen'}` : `in ${cd(p)}`}`);
      return;
    }
    lastBagRect = b.getBoundingClientRect();
    location.hash = '#/t/' + d;
  });
  return b;
}

function statusText() {
  const t = now();
  const today = currentDay(t);
  const nx = nextUnlock(t);
  if (!today) return [`🎄 Türchen 1 öffnet sich in`, cd(split(nx.at - t))];
  if (!S.solved[today]) return [`✨ Türchen ${today} wartet auf dich`, nx ? `Nächstes in ${cd(split(nx.at - t))}` : 'Das letzte Türchen 🎄'];
  if (nx) return ['✅ Heute geschafft', `Türchen ${nx.door} in ${cd(split(nx.at - t))}`];
  return ['🎄 Frohe Weihnachten', 'Alle 24 Türchen sind offen'];
}
function paintStatus() {
  if (!statusEl) return;
  const [a, b] = statusText();
  statusEl.replaceChildren(h('span', { class: 'st-a' }, a), b ? h('span', { class: 'st-b' }, b) : null);
}

function renderHome() {
  const t = now();
  const today = currentDay(t);
  homeDay = today;
  statusEl = h('div', { class: 'status', role: 'status' });
  const rows = [];
  for (let r = 0; r < DOORS / 4; r++) {
    const bags = h('div', { class: 'bags' });
    for (let c = 0; c < 4; c++) bags.append(bag(r * 4 + c + 1, t, today, c));
    rows.push(h('div', { class: 'row', style: { '--i': String(r) } }, garland(), bags));
  }
  const soundBtn = h('button', { class: 'pill', type: 'button', 'aria-pressed': String(sound.on) }, sound.on ? '🔊 Ton an' : '🔇 Ton aus');
  soundBtn.addEventListener('click', () => {
    sound.on = !sound.on; S.sound = sound.on; persist();
    soundBtn.textContent = sound.on ? '🔊 Ton an' : '🔇 Ton aus';
    soundBtn.setAttribute('aria-pressed', String(sound.on));
    if (sound.on) { unlockAudio(); sfx.ok(); musicStart(); } else musicStop();
  });
  const musicBtn = h('button', { class: 'pill', type: 'button', 'aria-pressed': String(music.on) }, music.on ? '🎵 Musik an' : '🎵 Musik aus');
  musicBtn.addEventListener('click', () => {
    music.on = !music.on; S.music = music.on; persist();
    musicBtn.textContent = music.on ? '🎵 Musik an' : '🎵 Musik aus';
    musicBtn.setAttribute('aria-pressed', String(music.on));
    if (music.on) { unlockAudio(); musicStart(); } else musicStop();
  });
  const wrappedBtn = S.solved[24] && S.keys[24] ? h('button', { class: 'pill gold-pill', type: 'button', onclick: openWrapped }, '🎞️ Unser 2026') : null;
  const albumBtn = h('button', { class: 'pill album-pill', type: 'button', onclick: () => { sfx.pop(); openAlbum(); } }, `📒 Sammelalbum ${Object.keys(S.stick || {}).length}/24`);
  const solvedCount = Object.keys(S.solved).filter((k) => +k >= 1).length;
  const probeBar = PROBE ? h('div', { class: 'probe-bar' }, h('span', {}, '🧪 Probemodus · alles offen · zählt nicht'),
    h('button', { class: 'pill', type: 'button', onclick: endProbe }, 'Beenden')) : null;
  app.replaceChildren(h('main', { class: 'home' },
    probeBar,
    h('header', { class: 'hero' },
      h('div', { class: 'kicker' }, 'Advent 2026'),
      h('h1', {}, 'Dein Adventskalender'),
      h('p', { class: 'sub' }, '24 Tüten · 24 Rätsel · 1 Geheimnis'),
      statusEl,
      hud(),
      h('div', { class: 'wrapped-row' }, wrappedBtn, albumBtn)),
    h('section', { class: 'rows' }, rows),
    h('footer', { class: 'foot' },
      h('div', { class: 'progress' }, h('div', { class: 'bar', style: { width: (solvedCount / 24) * 100 + '%' } })),
      h('p', { class: 'small' }, `${solvedCount} von 24 Türchen gelöst`),
      h('div', { class: 'foot-btns' }, soundBtn, musicBtn))));
  paintStatus();
}

// ---------- Overlay (Türchen-Ansicht) ----------
let overlay = null;
function closeOverlay() {
  if (!overlay) return;
  const o = overlay;
  overlay = null;
  o.classList.add('closing');
  setTimeout(() => o.remove(), 280);
  document.documentElement.classList.remove('noscroll');
}
function openOverlay(paper, label) {
  if (overlay) overlay.remove();
  const back = h('button', { class: 'pill back', type: 'button' }, '‹ Kalender');
  back.addEventListener('click', () => { sfx.tap(); location.hash = '#/'; });
  overlay = h('div', { class: 'overlay' },
    h('div', { class: 'sheet' }, h('div', { class: 'topbar' }, back, label ? h('span', { class: 'pill chip' }, label) : null), paper));
  document.body.append(overlay);
  document.documentElement.classList.add('noscroll');
  if (lastBagRect) {
    const r = paper.getBoundingClientRect();
    paper.style.transformOrigin = `${lastBagRect.left + lastBagRect.width / 2 - r.left}px ${lastBagRect.top + lastBagRect.height / 2 - r.top}px`;
    lastBagRect = null;
  }
  return overlay;
}

function head(d, title, emoji) {
  return h('div', { class: 'door-head' },
    h('div', { class: 'badge' }, d ? String(d) : '0'),
    h('div', {}, h('div', { class: 'date' }, dayLabel(d)), h('h1', { class: 'title' }, title, emoji ? h('span', { class: 'temoji' }, ' ' + emoji) : null)));
}

function countdownWidget(el, door) {
  const paint = () => {
    const ms = unlockAt(door) - now();
    if (ms <= 0) { el.textContent = `Türchen ${door} ist offen ✨`; return false; }
    const p = split(ms);
    el.replaceChildren(...[['d', 'Tage'], ['h', 'Std'], ['m', 'Min'], ['s', 'Sek']]
      .filter(([k]) => k !== 'd' || p.d)
      .map(([k, l]) => h('div', {}, h('b', {}, k === 'd' ? String(p.d) : pad(p[k])), h('span', {}, l))));
    return true;
  };
  el.classList.add('count');
  paint();
  const iv = setInterval(() => { if (!el.isConnected || !paint()) clearInterval(iv); }, 1000);
}

function showCaught(d, fromScan) {
  const paper = h('article', { class: 'paper center' },
    h('div', { class: 'big-emoji' }, fromScan ? '🚨' : '🔒'),
    h('h1', { class: 'title' }, fromScan ? 'Ey erwischt hahahaha' : `Türchen ${d}`),
    h('p', {}, `Türchen ${d} geht erst am ${dayLabel(d)} auf`), h('p', {}, 'Bisschen Geduld 🐹'),
    h('div', { 'data-count': '' }),
    h('p', { class: 'small' }, fromScan ? 'Den Code hab ich mir gemerkt. Ab dann kannst du das Türchen auch direkt hier öffnen' : 'Bis dahin bleibt es zu'));
  openOverlay(paper, `Türchen ${d}`);
  countdownWidget(paper.querySelector('[data-count]'), d);
  if (fromScan) { sfx.bad(); shake(paper.querySelector('.big-emoji')); }
}

function showNeedScan(d, err) {
  const input = h('input', { type: 'text', placeholder: 'XXXX-XXXX', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Notfall-Code' });
  const msg = h('p', { class: 'err' }, err || '');
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Türchen öffnen');
  const form = h('div', { class: 'backup-form' }, input, btn);
  btn.addEventListener('click', async () => {
    if (!input.value.trim()) return shake(form);
    btn.disabled = true; btn.textContent = 'Prüfe …';
    try {
      await data();
      const raw = await keyFromBackup(String(d), input.value, DATA.doors[d], DATA.iter);
      S.keys[d] = b64uEnc(raw); persist();
      showDoor(d, true);
    } catch {
      btn.disabled = false; btn.textContent = 'Türchen öffnen';
      msg.textContent = `Der Code passt nicht zu Türchen ${d}`;
      sfx.bad(); shake(form);
    }
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
  const paper = h('article', { class: 'paper center' },
    h('div', { class: 'big-emoji' }, '📷'),
    h('h1', { class: 'title' }, `Türchen ${d} ist offen ✨`),
    h('p', {}, `Scann den Code an Tüte ${d} mit deiner Kamera`),
    msg,
    h('details', { class: 'backup' }, h('summary', {}, 'Code verloren? Dann gib den Notfall Code von mir ein'), form));
  openOverlay(paper, `Türchen ${d}`);
}

function showError(text) {
  openOverlay(h('article', { class: 'paper center' }, h('div', { class: 'big-emoji' }, '🙈'), h('h1', { class: 'title' }, 'Ups'),
    h('p', {}, text || 'Da hakt grad was. Lad die Seite nochmal neu und wenn es dann immer noch nicht geht schreib mir')));
}

async function typewriter(el) {
  const lines = el.innerHTML.split(/<br\s*\/?>/i).map((s) => { const t = document.createElement('textarea'); t.innerHTML = s.replace(/<[^>]+>/g, ''); return t.value.trim(); });
  el.textContent = '';
  el.classList.add('typing');
  for (const [i, line] of lines.entries()) {
    if (i) el.append(document.createElement('br'));
    const span = document.createElement('span');
    el.append(span);
    for (const ch of line) { span.textContent += ch; if (!reduced()) await sleep(36); }
  }
  el.classList.remove('typing');
}

function bubbles(root, start = 200, step = 330, sound = false) {
  root.querySelectorAll('.chat p').forEach((p, i) => {
    const d = start + i * step;
    p.style.setProperty('--d', d + 'ms');
    p.classList.add('pop-in');
    if (sound) setTimeout(() => sfx.tap(), d);
  });
}

function renderWin(d, p, box, live) {
  const parts = [h('h2', {}, live ? 'Jaaa geschafft 🥳' : 'Gelöst ✓'), h('div', { class: 'win-body', html: p.win.html })];
  const st = S.solved[d];
  const seenAt = S.seen?.[d];
  if (d > 0 && st) {
    const bits = [];
    if (typeof seenAt === 'number' && st.at > seenAt) {
      const sec = Math.round((st.at - seenAt) / 1000);
      bits.push(sec < 3600 ? `⏱️ ${Math.floor(sec / 60)}:${pad(sec % 60)} min` : `⏱️ ${Math.floor(sec / 3600)} Std ${Math.floor(sec / 60) % 60} min`);
    }
    const hints = S.prog[d]?.hints || 0;
    bits.push(hints ? `💡 ${hints} ${hints === 1 ? 'Tipp' : 'Tipps'}` : '💡 ohne Tipps');
    if (S.stick?.[d]) bits.push(`+1 Sticker ${S.stick[d].e}`);
    parts.splice(1, 0, h('div', { class: 'stats' }, bits.map((b) => h('span', {}, b))));
  }
  if (p.gift) parts.push(h('div', { class: 'gift', html: p.gift }));
  if (p.code) {
    parts.push(h('div', { class: 'numrem' + (live ? ' live' : '') },
      h('div', { class: 'nr-label' }, '🔢 Deine Zahl für heute'),
      h('div', { class: 'nr-tile' }, h('div', { class: 'nr-in' }, h('span', { class: 'nr-front' }, '?'), h('span', { class: 'nr-back' }, String(p.code)))),
      h('div', { class: 'nr-sub' }, 'Trag sie in deine Sammelkarte ein')));
  }
  box.replaceChildren(h('section', { class: 'win' + (live ? ' live' : '') }, parts));
  if (live) bubbles(box, 500, 300);
  const tile = box.querySelector('.nr-tile');
  if (tile) setTimeout(() => { tile.classList.add('on'); if (live) sfx.flip(); }, live ? 1600 : 0);
  if (live) box.querySelectorAll('blockquote.write').forEach((bq) => typewriter(bq));
  box.querySelectorAll('[data-countdown]').forEach((el) => countdownWidget(el, +el.dataset.countdown));
  box.querySelectorAll('[data-wrapped]').forEach((b) => b.addEventListener('click', () => showWrapped(p.wrapped || [])));
}

async function finale(d, p, box) {
  const stage = h('div', { class: 'f-stage' });
  const el = h('div', { class: 'finale' }, stage);
  document.body.append(el);
  snowColor('255,214,140');
  sfx.magic();
  for (const text of ['12 Zahlen', '12 Buchstaben', 'Ein Satz', 'Den schreib ich dir nicht', 'Den sag ich dir']) {
    const ln = h('div', { class: 'f-line' }, text);
    stage.replaceChildren(ln);
    await sleep(80);
    ln.classList.add('show');
    await sleep(2200);
    ln.classList.remove('show');
    await sleep(800);
  }
  const meet = h('div', { class: 'f-meet' }, h('span', { class: 'f-b' }, '🦫'), h('span', { class: 'f-spark' }, '✨'), h('span', { class: 'f-h' }, '🐹'));
  const last = h('div', { class: 'f-line big' }, 'Schau jetzt zu mir');
  stage.replaceChildren(meet, last);
  await sleep(60);
  meet.classList.add('go');
  setTimeout(() => { last.classList.add('show'); sfx.win(); burst({ emoji: ['⭐', '✨', '🎄'], count: 160, y: innerHeight * 0.55 }); }, 1700);
  setTimeout(() => {
    const close = h('button', { class: 'pill f-close', type: 'button' }, 'Schließen');
    close.addEventListener('click', () => { el.classList.add('out'); setTimeout(() => el.remove(), 900); snowColor('255,255,255'); });
    stage.append(close);
  }, 6000);
  renderWin(d, p, box, true);
}

function stampDoc() {
  const doc = overlay?.querySelector('.doc');
  if (!doc) return;
  sfx.stamp();
  doc.append(h('div', { class: 'stamp' }, 'BEZAHLT'));
  shake(doc);
}

async function fillNumbers(el) {
  const days = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23];
  const vals = await Promise.all(days.map(async (d) => {
    try {
      if (!S.keys[d] || !S.solved[d]) return null;
      payloads[d] ||= await openPayload(DATA.doors[d], b64uDec(S.keys[d]));
      return payloads[d].code ?? null;
    } catch { return null; }
  }));
  el.className = 'numbers';
  el.replaceChildren(h('div', { class: 'nums-title' }, 'Falls dir auf der Karte was fehlt, hier sind alle deine Zahlen'),
    h('div', { class: 'nums' }, days.map((d, i) => h('div', { class: 'num' + (vals[i] == null ? ' missing' : '') },
      h('span', {}, 'Tag ' + d), h('b', {}, vals[i] == null ? '?' : String(vals[i]))))));
  if (vals.some((v) => v == null)) el.append(h('p', { class: 'small' }, 'Bei ? fehlt dir noch ein Türchen. Scann die Tüte und lös das Rätsel, dann kommt die Zahl'));
}

// ---------- „Unser 2026“ (Story zum Durchtippen) ----------
async function openWrapped() {
  try {
    await data();
    payloads[24] ||= await openPayload(DATA.doors[24], b64uDec(S.keys[24]));
    showWrapped(payloads[24].wrapped || []);
  } catch { toast('Ups da hat was gehakt'); }
}

function showWrapped(slides) {
  if (!slides.length) return;
  let i = 0;
  let timer = null;
  const bars = h('div', { class: 'wr-bars' }, slides.map(() => h('div', { class: 'wr-bar' }, h('i', {}))));
  const stage = h('div', { class: 'wr-stage' });
  const close = h('button', { class: 'wr-close', type: 'button', 'aria-label': 'Schließen' }, '✕');
  const el = h('div', { class: 'wrapped' }, bars, close, stage, h('div', { class: 'wr-hint' }, 'Tippen zum Weitermachen'));
  document.body.append(el);
  const end = () => { clearTimeout(timer); el.classList.add('out'); setTimeout(() => el.remove(), 500); };
  const show = (k) => {
    i = Math.max(0, Math.min(slides.length - 1, k));
    const sl = slides[i];
    el.style.setProperty('--hue', String((i * 37) % 360));
    [...bars.children].forEach((b, j) => b.className = 'wr-bar' + (j < i ? ' done' : j === i ? ' now' : ''));
    const num = h('div', { class: 'wr-big' }, sl.count != null ? '0' : sl.big || '');
    stage.replaceChildren(h('div', { class: 'wr-slide' }, h('div', { class: 'wr-emoji' }, sl.emoji || ''), num, h('div', { class: 'wr-small', html: sl.small || '' })));
    if (sl.count != null) {
      const t0 = performance.now();
      const tick = (t) => { const q = Math.min(1, (t - t0) / 1400); num.textContent = Math.round(sl.count * (1 - Math.pow(1 - q, 3))).toLocaleString('de-DE'); if (q < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }
    sfx.pop();
    if (i === slides.length - 1) { burst({ emoji: ['✨', '⭐', '🐹', '🦫'], count: 140 }); sfx.win(); }
    clearTimeout(timer);
    if (i < slides.length - 1) timer = setTimeout(() => show(i + 1), 4600);
  };
  el.addEventListener('click', (e) => {
    if (e.target === close) return end();
    if (e.clientX < innerWidth * 0.3) show(i - 1); else if (i < slides.length - 1) show(i + 1); else end();
  });
  show(0);
}

// ---------- „Geschafft“-Banner ----------
function mission(d, before) {
  const n = solvedN();
  const up = rank(n)[1] !== rank(before)[1];
  const el = h('div', { class: 'mission' + (up ? ' up' : '') },
    h('div', { class: 'ms-band' },
      h('div', { class: 'ms-k' }, `Türchen ${d}`),
      h('div', { class: 'ms-big' }, 'Geschafft'),
      h('div', { class: 'ms-sub' }, `Level ${n} · ${S.stick?.[d]?.e || '⭐'} Sticker eingeklebt`),
      up ? h('div', { class: 'ms-rank' }, `🎖️ Neuer Titel: ${rank(n)[1]}`) : null));
  document.body.append(el);
  if (up) setTimeout(() => sfx.level(), 500);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, up ? 3400 : 2600);
}

// ---------- Sammelalbum mit Holo-Stickern ----------
function openAlbum() {
  const stick = S.stick || {};
  const n = Object.keys(stick).length;
  const close = h('button', { class: 'wr-close', type: 'button', 'aria-label': 'Schließen' }, '✕');
  const grid = h('div', { class: 'al-grid' });
  for (let d = 1; d <= 24; d++) {
    const s = stick[d];
    if (s) {
      const b = h('button', { class: 'stk', type: 'button', style: { '--i': String(d) }, 'aria-label': `Sticker ${d}: ${s.t}` }, h('span', { class: 'stk-e' }, s.e), h('span', { class: 'stk-n' }, String(d)));
      b.addEventListener('click', () => zoomSticker(d, s));
      grid.append(b);
    } else grid.append(h('div', { class: 'stk empty' }, h('span', { class: 'stk-n' }, String(d))));
  }
  const el = h('div', { class: 'album' }, close, h('div', { class: 'al-in' },
    h('div', { class: 'kicker' }, 'Sammelalbum'),
    h('h2', {}, n === 24 ? 'Komplett 👑' : `${n} von 24`),
    h('p', { class: 'al-sub' }, n ? 'Tipp auf einen Sticker' : 'Jedes gelöste Türchen gibt einen Sticker :)'),
    grid));
  const end = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
  close.addEventListener('click', end);
  document.body.append(el);
}

function zoomSticker(d, s) {
  sfx.flip();
  const card = h('div', { class: 'holo' }, h('div', { class: 'holo-e' }, s.e), h('div', { class: 'holo-t' }, s.t), h('div', { class: 'holo-d' }, dayLabel(d)), h('div', { class: 'holo-n' }, String(d)), h('div', { class: 'holo-foil' }));
  const el = h('div', { class: 'zoom' }, card, h('p', { class: 'small dim' }, 'Kipp dein Handy :)'));
  let px = null;
  let alive = true;
  el.addEventListener('pointermove', (e) => { const r = card.getBoundingClientRect(); px = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 }; });
  const loop = () => {
    if (!alive) return;
    const x = px ? px.x : tilt.x;
    const y = px ? px.y : tilt.y;
    card.style.transform = `rotateY(${(x * 18).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg)`;
    card.style.setProperty('--mx', (50 + x * 40).toFixed(1) + '%');
    card.style.setProperty('--my', (50 + y * 40).toFixed(1) + '%');
    requestAnimationFrame(loop);
  };
  if (!reduced()) requestAnimationFrame(loop);
  el.addEventListener('click', () => { alive = false; el.classList.add('out'); setTimeout(() => el.remove(), 350); });
  document.body.append(el);
}

// ---------- Kino-Vorspann (erster Besuch) ----------
function opening() {
  return new Promise((resolve) => {
    const stage = h('div', { class: 'op-stage' });
    const skip = h('button', { class: 'op-skip', type: 'button' }, 'Überspringen ›');
    const gate = h('button', { class: 'op-gate', type: 'button' },
      h('span', { class: 'op-ham' }, '🐹'), h('span', { class: 'op-tap' }, 'Mach Ton an und tipp hier :)'), h('span', { class: 'op-ring' }));
    const el = h('div', { class: 'opening' }, h('div', { class: 'op-stars' }), h('div', { class: 'op-bar top' }), h('div', { class: 'op-bar bot' }), stage, gate);
    document.body.append(el);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      S.intro = true; S.cine = true; persist();
      el.classList.add('out');
      setTimeout(() => { el.remove(); resolve(); }, 900);
    };
    skip.addEventListener('click', (e) => { e.stopPropagation(); sfx.tap(); finish(); });
    const line = async (html, ms) => {
      if (done) return;
      const l = h('div', { class: 'op-line', html });
      stage.replaceChildren(l);
      await sleep(80);
      l.classList.add('show');
      await sleep(ms);
      l.classList.remove('show');
      await sleep(900);
    };
    gate.addEventListener('click', async () => {
      unlockAudio();
      if (needsMotionPermission()) askMotion((r) => { S.motion = r; persist(); });
      sfx.unlock();
      gate.remove();
      el.classList.add('rolling');
      el.append(skip);
      setTimeout(() => musicStart(), 600);
      await sleep(1100);
      await line('Kenan präsentiert', 2300);
      await line('eine Biber und Hamster Produktion<br><b>🦫 🐹</b>', 2400);
      await line('24 Tage<br>24 Rätsel<br>1 Geheimnis', 2700);
      if (done) return;
      const go = h('button', { class: 'btn primary gold op-go', type: 'button' }, 'Los gehts ✨');
      go.addEventListener('click', () => { sfx.ok(); finish(); });
      stage.replaceChildren(h('div', { class: 'op-title' },
        h('div', { class: 'op-kicker' }, 'Nur für dich 🐹'),
        h('div', { class: 'op-big' }, 'Advent', h('span', {}, '2026')),
        h('p', { class: 'op-sub' }, currentDay(now()) ? 'Jeden Tag wartet hier ein neues Rätsel' : 'Ab 1. Dezember wartet hier jeden Tag ein Rätsel'),
        h('p', { class: 'op-hint' }, 'Kleiner Tipp: kipp mal dein Handy und schüttel es'),
        go));
      skip.remove();
      sfx.magic();
      burst({ emoji: ['✨', '⭐', '❄️'], count: 130, y: innerHeight * 0.42 });
    });
  });
}

// ---------- Kino-Moment, wenn ein neues Türchen zum ersten Mal aufgeht ----------
function unlockScene(d) {
  if (reduced()) return;
  const el = h('div', { class: 'unlock' }, h('div', { class: 'ul-rays' }), h('div', { class: 'ul-ring' }), h('div', { class: 'ul-num' }, String(d)), h('div', { class: 'ul-label' }, `Türchen ${d}`));
  document.body.append(el);
  sfx.magic();
  setTimeout(() => burst({ emoji: ['✨', '⭐'], count: 90, y: innerHeight * 0.45, power: 1.1 }), 450);
  const gone = () => { el.classList.add('out'); setTimeout(() => el.remove(), 600); };
  el.addEventListener('click', gone);
  setTimeout(gone, 1900);
}

// ---------- Mitternacht: neues Türchen geht auf, während die Seite offen ist ----------
function midnight(d) {
  sfx.unlock();
  [0, 350, 700, 1100].forEach((ms, k) => setTimeout(() => burst({ x: innerWidth * (0.2 + 0.2 * k), y: innerHeight * 0.35, emoji: ['✨', '⭐', '🎄'], count: 80 }), ms));
  toast(`🎉 Türchen ${d} ist offen`, 4000);
}

function renderDoor(d, p) {
  const prog = (S.prog[d] ||= { step: 0, data: {}, tries: 0, hints: 0 });
  const solved = () => !!S.solved[d];
  const stepsBox = h('div', { class: 'steps' });
  const hintBox = h('div', { class: 'hints' });
  const winBox = h('div', { class: 'win-slot' });
  const paper = h('article', { class: 'paper' }, head(d, p.title, p.emoji), h('div', { class: 'story', html: p.story }), stepsBox, hintBox, winBox);
  openOverlay(paper, d ? `Türchen ${d}` : 'Test');
  bubbles(paper.querySelector('.story'), 250, 330, !S.solved[d]);
  const numEl = paper.querySelector('[data-numbers]');
  if (numEl) fillNumbers(numEl);

  function updateHints() {
    const total = p.hints?.length || 0;
    const avail = Math.min(total, p.hintsFree ? total : prog.tries >= 4 ? 2 : prog.tries >= 2 ? 1 : 0);
    hintBox.replaceChildren(...(p.hints || []).slice(0, prog.hints).map((t, i) => h('div', { class: 'hint', html: `<b>💡 Tipp ${i + 1}</b><br>${t}` })));
    if (!solved() && prog.hints < avail) {
      const b = h('button', { class: 'btn ghost hint-btn', type: 'button' }, `💡 Tipp anzeigen (${prog.hints + 1}/${total})`);
      b.addEventListener('click', () => { prog.hints++; persist(); sfx.pop(); updateHints(); });
      hintBox.append(b);
    }
  }

  function mount(i, animate) {
    const step = p.steps[i];
    const fn = STEPS[step.type];
    if (!fn) return null;
    let fired = false;
    const ctx = {
      door: d,
      saved: prog.data[i] || {},
      done: solved() || i < prog.step,
      sfx,
      save: (obj) => { prog.data[i] = obj; persist(); },
      good: () => sfx.ok(),
      fail: (el) => { prog.tries++; persist(); sfx.bad(); if (el) shake(el); updateHints(); },
      solve: () => { if (!fired) { fired = true; stepSolved(i); } },
    };
    const el = fn(step, ctx);
    if (animate) { el.classList.add('enter'); bubbles(el, 350, 300); }
    stepsBox.append(el);
    return el;
  }

  function stepSolved(i) {
    if (solved() || i < prog.step) return;
    prog.step = i + 1;
    persist();
    if (prog.step < p.steps.length) {
      sfx.ok();
      const el = mount(prog.step, true);
      setTimeout(() => el?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 450);
      return;
    }
    const before = solvedN();
    S.solved[d] = { at: now(), tries: prog.tries };
    if (d > 0) (S.stick ||= {})[d] = { e: p.emoji || '⭐', t: p.title };
    persist();
    updateHints();
    celebrate();
    if (d > 0 && p.win.fx !== 'finale') setTimeout(() => mission(d, before), 350);
  }

  function celebrate() {
    const fx = p.win.fx;
    if (fx === 'finale') { finale(d, p, winBox); return; }
    sfx.win();
    if (fx === 'stamp') stampDoc();
    const emoji = p.win.emoji || ['✨', '⭐'];
    burst({ emoji, y: innerHeight * 0.42 });
    setTimeout(() => burst({ x: innerWidth * 0.15, y: innerHeight * 0.6, emoji, count: 55, power: 0.85 }), 260);
    setTimeout(() => burst({ x: innerWidth * 0.85, y: innerHeight * 0.6, emoji, count: 55, power: 0.85 }), 480);
    if (fx === 'popcorn') setTimeout(() => burst({ emoji: ['🍿', '🍿', '🍿'], count: 90, power: 1.1 }), 700);
    renderWin(d, p, winBox, true);
    setTimeout(() => winBox.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 650);
  }

  if (solved()) {
    if (d > 0 && !S.stick?.[d]) { (S.stick ||= {})[d] = { e: p.emoji || '⭐', t: p.title }; persist(); }
    p.steps.forEach((_, i) => mount(i, false));
    renderWin(d, p, winBox, false);
    if (p.win.fx === 'stamp') paper.querySelector('.doc')?.append(h('div', { class: 'stamp still' }, 'BEZAHLT'));
  } else {
    for (let i = 0; i <= Math.min(prog.step, p.steps.length - 1); i++) mount(i, false);
  }
  updateHints();
}

// ---------- Ablauf ----------
async function showDoor(d, fromScan) {
  if (!(d >= 0 && d <= DOORS)) { location.hash = '#/'; return; }
  if (!isOpen(d, now())) return showCaught(d, fromScan);
  try { await data(); } catch { return showError('Ich komm grad nicht an die Rätsel. Hast du Internet'); }
  const entry = DATA.doors[d];
  if (!entry) return showError();
  let raw = S.keys[d] ? b64uDec(S.keys[d]) : null;
  if (!raw && S.tokens[d]) {
    try { raw = await keyFromToken(String(d), S.tokens[d], entry); S.keys[d] = b64uEnc(raw); persist(); }
    catch { delete S.tokens[d]; persist(); return showNeedScan(d, 'Der Code gehört nicht zu diesem Türchen'); }
  }
  if (!raw) return showNeedScan(d);
  try { payloads[d] ||= await openPayload(entry, raw); }
  catch { delete S.keys[d]; persist(); return showNeedScan(d, 'Da ist was schiefgelaufen. Scann den Code nochmal'); }
  S.seen ||= {};
  const first = d > 0 && !S.seen[d] && !S.solved[d];
  if (first) { S.seen[d] = now(); persist(); unlockScene(d); } else if (fromScan && !S.solved[d]) sfx.unlock();
  renderDoor(d, payloads[d]);
}

async function startProbe(token) {
  try {
    await data();
    const { keys } = await openProbe(DATA.probe, token);
    localStorage.setItem(PROBE_KEY, JSON.stringify({ keys, until: Date.now() + 24 * 3600e3 }));
    history.replaceState(null, '', location.pathname);
    location.reload();
  } catch {
    history.replaceState(null, '', location.pathname + '#/');
    toast('Der Probe-Link passt nicht');
    renderHome();
  }
}

function endProbe() {
  try { localStorage.removeItem(PROBE_KEY); localStorage.removeItem('advent26probe-state'); } catch { /* egal */ }
  history.replaceState(null, '', location.pathname);
  location.reload();
}

function route() {
  const hash = location.hash;
  const probe = hash.match(/^#probe\.([A-Za-z0-9_-]{16,40})$/);
  if (probe) return startProbe(probe[1]);
  const scan = hash.match(/^#(\d{1,2})\.([A-Za-z0-9_-]{16,40})$/);
  if (scan) {
    const d = +scan[1];
    if (d >= 0 && d <= DOORS) { S.tokens[d] = scan[2]; persist(); }
    history.replaceState(null, '', location.pathname + location.search + '#/t/' + d);
    if (!app.querySelector('.home')) renderHome();
    return showDoor(d, true);
  }
  const m = hash.match(/^#\/t\/(\d{1,2})$/);
  if (m) {
    if (!app.querySelector('.home')) renderHome();
    return showDoor(+m[1], false);
  }
  closeOverlay();
  renderHome();
}

async function boot() {
  startSnow(document.getElementById('snow'));
  try { startWorld({ motion: S.motion }); } catch { /* Deko, darf nie stören */ }
  addEventListener('pointerdown', () => { unlockAudio(); if (S.cine) musicStart(); }, { once: true });
  addEventListener('click', () => { if (S.cine && S.motion === 'granted' && needsMotionPermission()) askMotion(); }, { once: true });
  window.addEventListener('unhandledrejection', () => toast('Ups da hat was gehakt. Lad die Seite neu falls was fehlt'));
  if (!S.cine) { renderHome(); await opening(); }
  route();
  addEventListener('hashchange', route);
  addEventListener('pageshow', (e) => { if (e.persisted) route(); });
  let lastDay = currentDay(now());
  setInterval(() => {
    const today = currentDay(now());
    if (today > lastDay && today > 0) midnight(today);
    lastDay = today;
    if (today !== homeDay && !overlay) renderHome();
    else paintStatus();
  }, 1000);
}

boot();
