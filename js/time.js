// Datumssperre: Türchen d öffnet am d. Dezember um 00:00 deutscher Zeit (im Dezember MEZ = UTC+1).
export const YEAR = 2026;
export const DOORS = 24;

export const unlockAt = (d) => (d === 0 ? 0 : Date.UTC(YEAR, 11, d) - 3600e3);
export const isOpen = (d, now) => d === 0 || now >= unlockAt(d);

export function currentDay(now) {
  let today = 0;
  for (let d = 1; d <= DOORS; d++) if (now >= unlockAt(d)) today = d;
  return today;
}

export function nextUnlock(now) {
  for (let d = 1; d <= DOORS; d++) if (now < unlockAt(d)) return { door: d, at: unlockAt(d) };
  return null;
}

export function split(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export function dayLabel(d) {
  if (!d) return 'Generalprobe';
  return `${WD[new Date(Date.UTC(YEAR, 11, d, 12)).getUTCDay()]}, ${d}. Dezember`;
}
