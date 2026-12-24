// What you know, worked out only from answers you gave. Guesses from the placement check never count. Pure, and only ever reads.
import { DAY, recall } from './srs.js';
import { LEVELS } from './cards.js';
import { tenses, LADDER } from './verbs.js';
export const dayOf = t => { const d = new Date(t - 4 * 36e5); return d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate(); };
// One result per card per day: the first try, because a repeat minutes later proves little. A grammar topic is a set of sentences, so there it's two in three right.
export function evidence(log) {
  const E = new Map();
  for (const l of [...log].sort((a, b) => a.t - b.t)) {
    if (!l.r || !l.id || l.p?.[0] === 'accents') continue; // a missing accent is logged as an extra line, not as a second answer
    const d = dayOf(l.t), D = E.get(l.id) || []; if (!D.length) E.set(l.id, D);
    let x = D.at(-1); if (!x || x.d !== d) D.push(x = { d, t: l.t, n: 0, good: 0 });
    if (x.n && !l.id.startsWith('g:')) continue;
    x.n++; if (l.r > 1) x.good++; else if (l.u && !x.u) x.u = l.u;
  }
  for (const [id, D] of E) { D.forEach(x => { x.ok = x.good * 3 >= x.n * 2; }); const z = D.at(-1); E.set(id, { days: D, ok: z.ok, t: z.t, u: z.u, right: D.filter(x => x.ok).length, first: D.find(x => x.ok)?.t || null }); }
  return E;
}
// known: right last time, and it should still be there. nearly: right last time, too recent or too long ago to rely on. missed: wrong last time.
export const STATES = { missed: 'Missed', nearly: 'Nearly', known: 'Known', untested: 'Not tested' };
export function stateOf(c, E, recs, now) {
  let e = E.get(c.id), id = c.id;
  if (c.kind === 'mean') { const p = c.id.replace(/mean$/, 'prod'), q = E.get(p); if (q?.ok && (!e || q.t >= e.t)) { e = q; id = p; } } // saying a word shows you understand it
  if (!e) return 'untested'; if (!e.ok) return 'missed';
  const r = recs.get(id); return r?.state === 2 && r.s >= (c.kind === 'grammar' ? 12 : 7) && recall(r, now) >= 0.75 ? 'known' : 'nearly';
}
// Too few answers and it says so, instead of showing a percentage that means nothing.
export const enough = (kind, total) => kind === 'grammar' ? Math.ceil(total / 2) : Math.min(total, 10);
export function tallyUp(L, E, recs, now) {
  const n = { missed: 0, nearly: 0, known: 0, untested: 0 }; for (const c of L) n[stateOf(c, E, recs, now)]++;
  const asked = L.length - n.untested, rate = asked ? (n.known + n.nearly) / asked : 0;
  return { ...n, total: L.length, asked, rate, v: !L.length || asked < enough(L[0].kind, L.length) ? null : rate >= 0.85 ? 'solid' : rate >= 0.6 ? 'patchy' : 'weak' };
}
export const MAP = { mean: 'Understanding words', prod: 'Saying words', grammar: 'Grammar' };
export const FORMS = {
  plural: ['Plurals', c => c.kind === 'plural'], art: ['Gender and articles', c => c.kind === 'art'], agree: ['Adjective endings', c => c.kind === 'agree'], comp: ['Comparatives, bel and buon', c => c.kind === 'comp' || c.kind === 'pre'],
  aux: ['essere or avere', c => c.kind === 'aux'], pp: ['Irregular participles', c => c.kind === 'pp' && c.irr], prep: ['Verb + preposition', c => c.kind === 'prep'], remoto: ['Passato remoto', c => c.tense === 'passatoRemoto'], phrase: ['Phrases', c => c.kind === 'phrase'],
};
const asked = c => !c.quiet; // cards the app never brings up don't belong in a count of what's untested
export const pick = (cards, k, level) => [...cards.values()].filter(c => (asked(c) || c.kind === 'pp') && (FORMS[k] ? FORMS[k][1](c) : c.kind === k && c.level === level));
export function standing(cards, recs, log, hist, now) {
  const E = evidence(log), B = {}, all = [...cards.values()];
  for (const c of all) if (MAP[c.kind]) (B[c.kind + c.level] ||= []).push(c);
  const map = Object.keys(MAP).map(k => ({ k, name: MAP[k], cells: LEVELS.map(level => ({ level, ...tallyUp(B[k + level] || [], E, recs, now) })) }));
  const forms = Object.entries(FORMS).map(([k, [name]]) => ({ k, name, ...tallyUp(pick(cards, k), E, recs, now) }));
  const K = tenses(hist), verbs = LADDER.map((T, i) => { const h = g => { const L = hist.filter(x => x.T === T && x.g === g); return { n: L.length, ok: L.filter(x => x.ok).length, known: !!(K[i].k & (g === 'reg' ? 1 : 2)) }; }, reg = h('reg'), hard = h('hard'); return { T, reg, hard, v: K[i].k === 3 ? 'solid' : !(reg.n + hard.n) ? null : K[i].k || (reg.ok + hard.ok) / (reg.n + hard.n) >= 0.6 ? 'patchy' : 'weak' }; });
  return { E, map, forms, verbs };
}
// "A1 to B1, C1" from a list of levels.
export function span(L) {
  const I = L.map(l => LEVELS.indexOf(l)).sort(), R = []; for (const i of I) { const r = R.at(-1); if (r && r[1] === i - 1) r[1] = i; else R.push([i, i]); }
  return R.map(([a, b]) => a === b ? LEVELS[a] : b === a + 1 ? `${LEVELS[a]}, ${LEVELS[b]}` : `${LEVELS[a]} to ${LEVELS[b]}`).join(', ');
}
// This week against the one before, on first tries only.
export function lately(E, log, now) {
  const W = [0, 1].map(k => { const a = now - (k + 1) * 7 * DAY, b = now - k * 7 * DAY, tries = [...E.values()].flatMap(e => e.days).filter(x => x.t > a && x.t <= b), L = log.filter(l => l.r && l.t > a && l.t <= b && l.p?.[0] !== 'accents'); return { days: new Set(L.map(l => dayOf(l.t))).size, answers: L.length, rate: tries.length ? tries.filter(x => x.ok).length / tries.length : null }; });
  const ids = f => [...E].filter(([, e]) => f(e)).sort((a, b) => b[1].t - a[1].t).map(x => x[0]);
  return { now: W[0], before: W[1], gained: ids(e => e.ok && e.first > now - 7 * DAY), lost: ids(e => !e.ok && e.right && e.t > now - 7 * DAY) };
}
// Questions for the squares with too few answers: a few from each, easiest level first, nothing you've been asked before.
export function gaps(cards, recs, E, now, n = 12, rnd = Math.random) {
  const B = {}; for (const c of cards.values()) { if (c.quiet) continue; const k = MAP[c.kind] ? c.kind + LEVELS.indexOf(c.level) : Object.keys(FORMS).find(k => k !== 'phrase' && FORMS[k][1](c)); if (k) (B[k] ||= []).push(c); }
  const Q = Object.values(B).filter(L => L.length && tallyUp(L, E, recs, now).v === null).map(L => { const A = L.filter(c => !E.has(c.id)).map(c => [rnd(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); return A.slice(0, enough(L[0].kind, L.length) - L.length + A.length); }).filter(L => L.length);
  const left = Q.reduce((s, L) => s + L.length, 0), out = [], used = new Set(); Q.sort((a, b) => LEVELS.indexOf(a[0].level) - LEVELS.indexOf(b[0].level) || rnd() - .5);
  while (out.length < n && Q.some(L => L.length)) for (const L of Q) { const c = L.pop(); if (c && out.length < n && !(c.w && used.has(c.w.id))) { out.push(c); if (c.w) used.add(c.w.id); } }
  return { items: out, left };
}
