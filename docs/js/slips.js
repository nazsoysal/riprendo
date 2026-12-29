// Your own wrong answers, kept with their question until you've put them right on two separate days. Pure.
const DAY = 864e5, GAP = 0.6 * DAY, KEEP = 90 * DAY;
export const NEED = 2;
const norm = s => String(s).toLowerCase().replace(/’/g, "'").replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
// What the history keeps of a question. The word is stored by its id, so later corrections to the content still apply.
export function pack(x, why) {
  if (x.mode !== 'type' || !x.q) return null; const o = { ask: x.ask, q: x.q, a: x.answers };
  for (const k of ['sub', 'hint', 'en', 'big', 'alt', 'also', 'cue', 'strictArticle', 'article', 'whole']) if (x[k] && !(Array.isArray(x[k]) && !x[k].length)) o[k] = x[k];
  if (why || x.why) o.why = why || x.why; if (x.dx) { const { w, ...d } = x.dx; o.dx = w ? { ...d, id: w.id } : d; } return o;
}
export function unpack(o, words, was) {
  const { a, dx, ...x } = o, w = dx?.id && words.find(w => w.id === dx.id), d = !dx ? null : dx.id ? w && { ...dx, w } : dx;
  const sib = d?.k === 'verb' ? Object.values(w.verb?.conj || {}).flat() : d?.k === 'adj' ? w.adj?.f || [] : [];
  return { ...x, mode: 'type', answers: a, was, ...(d ? { dx: d } : { also: null }), siblings: sib.filter(f => f && !a.includes(f)) };
}
export const keyOf = l => norm(l.x.q) + '|' + (l.x.hint || l.x.sub || '') + '|' + norm(l.a);
// due: ready to fix now, newest first. later: fixed once, waiting for another day.
export function slips(log, fixed, now) {
  const M = new Map(); for (const l of log) if (l.x && l.u && l.a && now - l.t < KEEP) { const k = keyOf(l), o = M.get(k); if (!o || l.t >= o.t) M.set(k, { k, t: l.t, u: l.u, a: l.a, x: l.x, n: (o?.n || 0) + 1 }); }
  const due = [], later = []; let done = 0;
  for (const s of M.values()) { const f = fixed[s.k], ok = f && f.t >= s.t ? f.n : 0; if (ok >= NEED) done++; else if (ok && now - f.t < GAP) later.push(s); else due.push({ ...s, ok }); }
  return { due: due.sort((a, b) => b.t - a.t), later, done };
}
export function mark(fixed, s, ok, now) { const f = fixed[s.k], n = f && f.t >= s.t ? f.n : 0; return { ...fixed, [s.k]: { n: ok ? n + 1 : 0, t: now } }; }
