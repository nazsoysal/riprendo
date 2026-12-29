// Backup file format. Pure functions, so they can be tested without a phone.
export const FORMAT = 1;
export const makeBackup = (s, now) => JSON.stringify({ app: 'riprendo', format: FORMAT, exportedAt: new Date(now).toISOString(), cards: s.cards, log: s.log, custom: s.custom, kv: s.kv });
const num = x => typeof x === 'number' && isFinite(x);
export function readBackup(text) {
  let b; try { b = JSON.parse(text); } catch { throw new Error("This file isn't a Riprendo backup: it can't be read."); }
  if (!b || b.app !== 'riprendo') throw new Error("This file isn't a Riprendo backup.");
  if (b.format > FORMAT) throw new Error('This backup was made by a newer version. Update the app first, then import it.');
  for (const k of ['cards', 'log', 'custom']) if (!Array.isArray(b[k])) throw new Error('This backup is incomplete, so nothing was changed.');
  for (const c of b.cards) if (typeof c.id !== 'string' || !['due', 's', 'd', 'reps', 'state'].every(k => num(c[k]))) throw new Error('This backup has a damaged card, so nothing was changed.');
  for (const l of b.log) if (!num(l.t) || typeof l.id !== 'string') throw new Error('This backup has a damaged history, so nothing was changed.');
  if (!b.custom.every(c => c.id && c.it && c.en)) throw new Error('This backup has a damaged custom card, so nothing was changed.');
  return { cards: b.cards, log: b.log, custom: b.custom, kv: b.kv || {}, exportedAt: b.exportedAt };
}
// Verb progress keeps the further of the two copies; the level history keeps every day; slips, conversations and stories keep the latest.
function both(a = {}, b = {}) {
  const out = {};
  if (a.verbs || b.verbs) { const V = out.verbs = structuredCopy(a.verbs || {}); for (const id in b.verbs || {}) { const v = V[id] ||= {}; for (const T in b.verbs[id]) { const x = b.verbs[id][T]; if (T === 'done') v.done = v.done || x; else if (!v[T] || (x.t || 0) > (v[T].t || 0)) v[T] = x; } } }
  if (a.hist || b.hist) out.hist = { ...b.hist, ...a.hist };
  for (const k of ['fixed', 'chats', 'tells', 'texts', 'reads', 'want']) if (a[k] || b[k]) { out[k] = { ...a[k] }; for (const id in b[k] || {}) if (!out[k][id] || b[k][id].t > out[k][id].t) out[k][id] = b[k][id]; }
  if (a.best || b.best) out.best = Math.max(a.best || 0, b.best || 0);
  return out;
}
const structuredCopy = o => JSON.parse(JSON.stringify(o));
// Merge keeps whichever copy of each card was reviewed last, and every review once.
export function merge(cur, inc) {
  const cards = new Map(cur.cards.map(c => [c.id, c]));
  for (const c of inc.cards) { const o = cards.get(c.id); if (!o || (c.last || 0) > (o.last || 0)) cards.set(c.id, c); }
  const log = new Map([...cur.log, ...inc.log].map(l => [l.t + '|' + l.id, l]));
  const custom = new Map([...inc.custom, ...cur.custom].map(c => [c.id, c]));
  return { cards: [...cards.values()], log: [...log.values()].sort((a, b) => a.t - b.t), custom: [...custom.values()], kv: { ...inc.kv, ...cur.kv, ...both(cur.kv, inc.kv) } };
}
