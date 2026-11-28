// Antwortprüfung: großzügig bei Groß/Klein, Umlauten, Emojis, Artikeln, Zahlwörtern und Tippfehlern.
const STOP = new Set(['der', 'die', 'das', 'ein', 'eine', 'einen', 'einem', 'mein', 'meine', 'meinen', 'dein', 'deine',
  'deinen', 'im', 'in', 'den', 'dem', 'mit', 'zum', 'zur', 'so', 'am', 'an', 'the', 'a']);
const NUM = { null: '0', eins: '1', zwei: '2', drei: '3', vier: '4', fuenf: '5', sechs: '6', sieben: '7', acht: '8',
  neun: '9', zehn: '10', elf: '11', zwoelf: '12', siebzehn: '17', hundert: '100' };

export function norm(input) {
  let s = String(input).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/ı/g, 'i');
  s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  s = s.replace(/[^a-z0-9]+/g, ' ').trim();
  const words = s ? s.split(' ') : [];
  while (words.length > 1 && STOP.has(words[0])) words.shift();
  return words.map((w) => NUM[w] ?? w).join(' ');
}

export function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function matches(input, answers) {
  const x = norm(input);
  if (!x) return false;
  const xs = x.replace(/ /g, '');
  for (const a of answers) {
    const y = norm(a);
    if (!y) continue;
    const ys = y.replace(/ /g, '');
    if (x === y || xs === ys) return true;
    const tol = ys.length >= 9 ? 2 : ys.length >= 5 ? 1 : 0;
    if (tol && lev(xs, ys) <= tol) return true;
    if (ys.length >= 4 && (' ' + x + ' ').includes(' ' + y + ' ')) return true;
  }
  return false;
}

export const isFreeAnswer = (input) => String(input).replace(/\s/g, '').length >= 2;
