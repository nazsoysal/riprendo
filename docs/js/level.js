// Turns memory strength into a level. A skill counts fully once it should last about two months.
// Skills the placement check only guessed at count for less until you answer them yourself.
export const strength = r => (!r || !r.state ? 0 : r.seeded === 2 ? 0 : Math.min(1, r.s / 60) * (r.seeded ? 0.4 : 1));
const WT = c => c.kind === 'mean' ? 0.5 : c.kind === 'grammar' ? 4 : c.fam === 'c-reg' || c.kind === 'custom' ? 0.5 : 1;
const VERB = new Set(['conj', 'pp', 'aux', 'prep', 'use']);
export const area = c => c.cat === 'grammar' ? 'grammar' : c.cat === 'talk' ? 'talk' : VERB.has(c.kind) ? 'verbs' : 'words';
export const levelOf = p => 1 + Math.floor(Math.sqrt(Math.max(0, p) / 3));
export const floorOf = L => 3 * (L - 1) ** 2;
export function skill(cards, recs) {
  const A = { verbs: [0, 0], words: [0, 0], grammar: [0, 0], talk: [0, 0] }; let points = 0;
  for (const c of cards.values()) { if (c.quiet && !recs.has(c.id)) continue; const w = WT(c), s = w * strength(recs.get(c.id)), a = A[area(c)]; points += s; a[0] += s; a[1] += w; }
  const level = levelOf(points), lo = floorOf(level), hi = floorOf(level + 1);
  return { points, level, next: (points - lo) / (hi - lo), areas: Object.fromEntries(Object.entries(A).map(([k, [x, n]]) => [k, n ? x / n : 0])) };
}
// Words you have shown you know, not ones the app only assumes.
export const knownWords = (words, recs) => words.filter(w => ['mean', 'prod'].some(k => { const r = recs.get(`w:${w.id}:${k}`); return r?.state === 2 && r.seeded !== 2; })).length;
// Vocabulary climbs five steps, from recognising a word to using it in a longer sentence.
export const STEPS = ['Recognise it', 'Understand it in a sentence', 'Recall it', 'Use it in a simple sentence', 'Use it in a harder sentence'];
// Memory strength opens a step, but you also have to have answered the easier ones: a guess from the placement check never skips ahead.
export const meanStep = r => r?.state && r.s >= 3 && r.reps >= 2 ? 2 : 1;
export const prodStep = r => !r?.state ? 3 : Math.min(r.s >= 12 ? 5 : r.s >= 4 ? 4 : 3, 2 + Math.max(1, r.reps));
export function wordStep(id, recs) {
  const m = recs.get(`w:${id}:mean`), p = recs.get(`w:${id}:prod`);
  if (p?.state && !p.seeded) return prodStep(p);
  return !m?.state || m.seeded === 2 ? 0 : m.seeded ? 1 : meanStep(m);
}
