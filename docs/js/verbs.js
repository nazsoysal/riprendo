// One verb at a time, starting from what you already know. A short check finds which tenses are solid and marks them
// for every verb. Each tense that is left starts with one sentence: get it right and it's done. Only a miss leads to the
// table, filling it in, then sentences: first choosing the tense, then writing the form. Pure: state in, choices out.
export const LADDER = ['presente', 'passatoProssimo', 'imperfetto', 'futuro', 'condizionale', 'congPresente', 'congImperfetto'];
export const formId = (w, T) => `w:${w.id}:${T === 'passatoProssimo' ? 'pp' : 'c:' + T}`;
export const useId = (w, T) => `w:${w.id}:use:${T}`;
const AV = ['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno'], ES = ['sono', 'sei', 'è', 'siamo', 'siete', 'sono'];
// Every tense as a row of six, with other accepted forms and which ones are irregular.
export function row(w, T) {
  const v = w.verb;
  if (T !== 'passatoProssimo') return { row: v.conj[T], alt: v.conj[T].map((_, i) => v.alt?.[T]?.[i] || []), irr: v.irr[T] || [] };
  const st = v.pp.slice(0, -1), es = v.aux === 'essere', irr = v.ppIrr ? [0, 1, 2, 3, 4, 5] : [];
  if (!es) return { row: AV.map(a => `${a} ${v.pp}`), alt: AV.map(() => []), irr };
  return { row: ES.map((a, i) => `${a} ${st}${i < 3 ? 'o' : 'i'}`), alt: ES.map((a, i) => [`${a} ${st}${i < 3 ? 'a' : 'e'}`]), irr };
}
const blank = () => ({ tab: 0, use: 0, form: 0 });
export const get = (vs, id, T) => vs[id]?.[T] || blank();
const need = s => s.quick ? 1 : 2;
export const got = s => s.tab >= 2 && s.use >= need(s) && s.form >= need(s);
export const count = (vs, id) => LADDER.filter(T => got(get(vs, id, T))).length;
// Mastered here, or known already from the check. A slip on a tense that was only checked puts the verb back in line.
export const isDone = (vs, id) => !!vs[id]?.done || LADDER.every(T => got(get(vs, id, T)));
// The verb being worked on: the one you chose, or the most useful one you haven't mastered.
export function focus(verbs, vs, chosen) {
  const c = verbs.find(w => w.id === chosen); if (c && !isDone(vs, c.id)) return c;
  return [...verbs].sort((a, b) => a.rank - b.rank).find(w => !isDone(vs, w.id)) || null;
}
// The verb you've already started on, so that verbs added in an update don't cut in.
export const working = (verbs, vs) => verbs.filter(w => !isDone(vs, w.id)).map(w => [Math.max(0, ...LADDER.map(T => vs[w.id]?.[T]).filter(s => s && !s.chk).map(s => s.t || 1)), w.id]).filter(x => x[0]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
// Verbs whose cards may appear as new: the current one, those you know, and those already worked on.
export const opened = (vs, w) => new Set([...Object.keys(vs).filter(id => isDone(vs, id) || LADDER.some(T => vs[id][T] && !vs[id][T].chk)), ...(w ? [w.id] : [])]);
// rest(T): true when a tense has had enough sentences today, so the next open one gets a turn. Null when nothing is left to do now.
export function step(w, vs, rnd = Math.random, rest = () => false) {
  const T = LADDER.find(T => !got(get(vs, w.id, T)) && !rest(T)); if (!T) return null;
  const s = get(vs, w.id, T);
  if (!s.tab && !s.seen) return { type: s.tried ? 'study' : 'try', T };
  if (s.tab < 2) {
    const all = [0, 1, 2, 3, 4, 5]; if (s.tab === 1) return { type: 'table', T, blanks: all };
    const a = Math.floor(rnd() * 2); return { type: 'table', T, blanks: all.filter(i => i % 2 === a) }; // half the table first
  }
  // If every sentence used the tense you are studying, "which tense?" would answer itself. So some don't.
  if (s.use < need(s) && rnd() < 0.4) { const o = LADDER.filter(x => x !== T && !rest(x)); if (o.length) return { type: 'context', T: o[Math.floor(rnd() * o.length)], decoy: true }; }
  return { type: 'context', T };
}
// part: 'probe' (level check) | 'try' | 'seen' | 'tab' | 'use' | 'form'. Returns what was just achieved, if anything.
export function record(vs, w, T, part, ok, { full = true, now = 0 } = {}) {
  const v = vs[w.id] ||= {}, s = v[T] = { ...get(vs, w.id, T), t: now }, was = got(s);
  if (part === 'probe' || part === 'try') { // one sentence, with no hint about the tense
    v[T] = ok ? { ...s, tab: 2, use: 2, form: 2, ...(part === 'probe' ? { chk: 1 } : {}) } : { ...blank(), t: now, tried: 1, ...(part === 'probe' ? { chk: 1 } : {}) };
    if (part === 'probe') return null;
  } else if (part === 'seen' || part === 'tab') delete s.chk; // now being worked on, not just checked
  if (part === 'seen') s.seen = 1;
  else if (part === 'tab') { if (ok) s.tab = full ? 2 : Math.max(1, s.tab); else if (full) s.tab = Math.min(s.tab, 1); }
  else if (part !== 'try') { s[part] = ok ? Math.min(3, s[part] + 1) : 0; if (!ok && was) s.slip = 1; }
  if (!v.done && !was && LADDER.every(T => got(get(vs, w.id, T)))) { v.done = now || 1; return { done: true }; }
  return got(v[T]) && !was ? { got: T } : null;
}
// How many of a tense's sentences you've had since a moment (this morning), and how many there are.
export const had = (ctx, w, T, seen, since) => { const L = ctx?.verbs[w.id]?.[T] || []; return { n: L.filter((_, i) => seen[`v:${w.id}:${T}:${i}`]?.t >= since).length, of: L.length }; };
// Four sentences of one tense of one verb is enough for a day, and none comes back within four days: the tense waits, and another gets a turn.
export const GAP = 3 * 864e5;
export const rested = (ctx, w, T, seen, since) => { const h = had(ctx, w, T, seen, since), g = had(ctx, w, T, seen, since - GAP); return h.n >= 4 || g.n >= g.of; };
// A verb sentence you haven't had lately. With since: null rather than one you've already had since then.
export function sentence(ctx, w, T, seen = {}, rnd = Math.random, since = 0) {
  const L = (ctx?.verbs[w.id]?.[T] || []).map((s, i) => ({ s, k: `v:${w.id}:${T}:${i}` })).filter(x => !since || !(seen[x.k]?.t >= since)), n = L.map(x => seen[x.k]?.n || 0), m = Math.min(...n), A = L.filter((_, i) => n[i] === m).sort((a, b) => (seen[a.k]?.t || 0) - (seen[b.k]?.t || 0)), P = m > 0 && m < Infinity ? A.slice(0, Math.ceil(A.length / 2)) : A; // the longest unseen half
  return P.length ? P[Math.floor(rnd() * P.length) % P.length] : null;
}

// ---- Finding your level ----
// hist: [{ T, g, w, ok }], one entry per unhinted sentence. g: 'hard' = irregular in that tense, or takes essere; 'reg' = follows the rules.
export const LEVEL = { presente: 'A1', passatoProssimo: 'A2', imperfetto: 'A2', futuro: 'A2', condizionale: 'B1', congPresente: 'B1', congImperfetto: 'B2' };
export const groupOf = (w, T) => row(w, T).irr.length || (T === 'passatoProssimo' && w.verb.aux === 'essere') ? 'hard' : 'reg';
const of = (hist, T, g) => hist.filter(h => h.T === T && h.g === g);
// Nothing is carried over from one tense to another, or between regular and irregular: people coming back to a language are patchy.
// Irregular forms count as known after two different verbs right in a row. Regular ones follow a rule, so one is enough unless you've slipped.
export function knows(hist, T, g) {
  const h = of(hist, T, g), [a, b] = h.slice(-2), two = h.length > 1 && a.ok && b.ok && a.w !== b.w;
  return g === 'hard' ? two : two || (h.length === 1 && h[0].ok);
}
function wants(hist, T) {
  const H = of(hist, T, 'hard'); if (H.length < 2 && H.every(h => h.ok)) return 'hard';
  return of(hist, T, 'reg').length ? null : 'reg';
}
// The next question of the check, or null when it has seen enough: two or three sentences per tense, a different verb each time.
export function probe(verbs, hist, rnd = Math.random) {
  const n = T => hist.filter(h => h.T === T).length;
  const P = LADDER.map((T, i) => ({ T, g: wants(hist, T), n: n(T), o: n(T) ? rnd() : i })).filter(x => x.g).sort((a, b) => a.n - b.n || a.o - b.o)[0]; if (!P) return null;
  const used = new Set(hist.map(h => h.w)), hard = w => LADDER.filter(T => groupOf(w, T) === 'hard').length, L = verbs.filter(w => groupOf(w, P.T) === P.g), F = L.filter(w => !used.has(w.id)), last = new Set(hist.filter(h => h.T === P.T).map(h => h.w));
  // Verbs that are irregular everywhere are saved for the tenses that need them.
  const w = (F.length ? F : L.filter(w => !last.has(w.id))).map(w => [hard(w) + rnd() * 2, w]).sort((a, b) => a[0] - b[0])[0]?.[1]; return w ? { w, T: P.T, g: P.g } : null;
}
// Marks what the answers show you know, for every verb. A tense you missed on a particular verb stays open for that verb.
// Returns the pairs newly marked. redo: a fresh check also takes back what an earlier check assumed.
export function apply(vs, verbs, hist, now, redo = false) {
  const out = [];
  for (const w of verbs) for (const T of LADDER) {
    if (redo && vs[w.id]?.[T] && !got(vs[w.id][T]) && !vs[w.id][T].tried && !vs[w.id][T].slip) delete vs[w.id][T]; // half-finished work gets one sentence first, like everything else
    const s = vs[w.id]?.[T], k = knows(hist, T, groupOf(w, T));
    if (k && !(s && (got(s) || s.tried || s.slip))) { (vs[w.id] ||= {})[T] = { ...blank(), tab: 2, use: 2, form: 2, chk: 1, t: now }; out.push({ w, T }); }
    else if (!k && s?.chk && got(s) && (redo || doubt(hist, T, groupOf(w, T))) && !hist.some(h => h.w === w.id && h.T === T && h.ok)) delete vs[w.id][T];
  }
  return out;
}
export const tenses = hist => LADDER.map(T => { const h = knows(hist, T, 'hard'), r = knows(hist, T, 'reg'); return { T, k: h && r ? 3 : h ? 2 : r ? 1 : 0 }; });
// Where your verbs are. One level is only given when it's true all the way up; otherwise it says how patchy the picture is.
export function profile(hist) {
  const R = tenses(hist), solid = R.filter(r => r.k === 3), top = solid.map(r => LEVEL[r.T]).sort().at(-1) || null;
  return { solid: solid.length, top, patchy: R.some(r => r.k < 3 && LEVEL[r.T] <= (top || '')) || (!top && R.some(r => r.k)) };
}
// Two misses in the last four sentences of one kind: what was assumed about the other verbs of that kind can't be trusted.
export const doubt = (hist, T, g) => of(hist, T, g).slice(-4).filter(h => !h.ok).length > 1;
