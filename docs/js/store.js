// Progress lives in IndexedDB on the phone. Everything is read into memory once, then written through.
import { makeBackup, readBackup, merge } from './backup.js';
let db; const S = { cards: new Map(), log: [], custom: [], kv: {} };
export const state = S;
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function open() {
  const r = indexedDB.open('riprendo', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('cards', { keyPath: 'id' }); d.createObjectStore('log', { autoIncrement: true }); d.createObjectStore('custom', { keyPath: 'id' }); d.createObjectStore('kv'); };
  db = await req(r); await load();
  try { S.persisted = await navigator.storage?.persist?.(); } catch { S.persisted = false; }
}
async function load() {
  const t = db.transaction(['cards', 'log', 'custom', 'kv']), [c, l, u, k, v] = await Promise.all([req(t.objectStore('cards').getAll()), req(t.objectStore('log').getAll()), req(t.objectStore('custom').getAll()), req(t.objectStore('kv').getAllKeys()), req(t.objectStore('kv').getAll())]);
  S.cards = new Map(c.map(x => [x.id, x])); S.log = l; S.custom = u; S.kv = Object.fromEntries(k.map((x, i) => [x, v[i]]));
}
export let onError = () => {}; export const setOnError = f => { onError = f; };
function write(stores, fn) { const t = db.transaction(stores, 'readwrite'); fn(t); t.onerror = t.onabort = () => onError(t.error); return new Promise(r => { t.oncomplete = r; }); }
export const set = (k, v) => { S.kv[k] = v; return write(['kv'], t => t.objectStore('kv').put(v, k)); };
// A review writes the card and its history together, so a crash can never split them.
export const saveReview = (rec, entry) => { if (rec) S.cards.set(rec.id, rec); if (entry) S.log.push(entry); return write(['cards', 'log'], t => { if (rec) t.objectStore('cards').put(rec); if (entry) t.objectStore('log').add(entry); }); };
export const saveCards = L => { L.forEach(c => S.cards.set(c.id, c)); return write(['cards'], t => L.forEach(c => t.objectStore('cards').put(c))); };
export const saveCustom = c => { S.custom = [...S.custom.filter(x => x.id !== c.id), c]; return write(['custom'], t => t.objectStore('custom').put(c)); };
export const deleteCustom = id => { S.custom = S.custom.filter(x => x.id !== id); S.cards.delete('u:' + id); return write(['custom', 'cards'], t => { t.objectStore('custom').delete(id); t.objectStore('cards').delete('u:' + id); }); };
const snap = () => ({ cards: [...S.cards.values()], log: S.log, custom: S.custom, kv: S.kv });
export const exportText = () => makeBackup(snap(), Date.now());
export async function importText(text, replace) {
  const b = readBackup(text), m = replace ? b : merge(snap(), b); // throws before anything is touched
  await write(['cards', 'log', 'custom', 'kv'], t => { for (const s of ['cards', 'log', 'custom', 'kv']) t.objectStore(s).clear(); m.cards.forEach(c => t.objectStore('cards').put(c)); m.log.forEach(l => t.objectStore('log').add(l)); m.custom.forEach(c => t.objectStore('custom').put(c)); for (const k in m.kv) t.objectStore('kv').put(m.kv[k], k); });
  await load(); return { cards: b.cards.length, log: b.log.length };
}
