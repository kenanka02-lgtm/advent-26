// Entschlüsselung der Türchen (läuft im Browser und in den Node-Tests).
// Aufbau pro Türchen: p = Inhalt (AES-256-GCM mit Türchen-Schlüssel K),
// q = K verpackt mit dem QR-Token (HKDF), b = K verpackt mit dem Notfall-Code (PBKDF2).
const te = new TextEncoder();
const td = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

export function b64uEnc(bytes) {
  const b = new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64uDec(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function aesOpen(key, box) {
  const k = key instanceof CryptoKey ? key : await subtle().importKey('raw', key, 'AES-GCM', false, ['decrypt']);
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv: b64uDec(box.iv) }, k, b64uDec(box.ct));
  return new Uint8Array(plain);
}

export async function keyFromToken(door, token, entry) {
  const ikm = await subtle().importKey('raw', b64uDec(token), 'HKDF', false, ['deriveKey']);
  const kek = await subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: te.encode('advent26'), info: te.encode('qr:' + door) },
    ikm, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return aesOpen(kek, entry.q);
}

export const normCode = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function keyFromBackup(door, code, entry, iterations) {
  const pw = await subtle().importKey('raw', te.encode(normCode(code)), 'PBKDF2', false, ['deriveKey']);
  const kek = await subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('advent26:backup:' + door), iterations },
    pw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return aesOpen(kek, entry.b);
}

export async function openPayload(entry, rawKey) {
  return JSON.parse(td.decode(await aesOpen(rawKey, entry.p)));
}

export async function openProbe(entry, token) {
  const ikm = await subtle().importKey('raw', b64uDec(token), 'HKDF', false, ['deriveKey']);
  const kek = await subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: te.encode('advent26'), info: te.encode('probe') },
    ikm, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(td.decode(await aesOpen(kek, entry)));
}
