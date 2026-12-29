// A whole phrase or sentence, typed freely. Italian allows many wordings and only some are listed, so an unknown one is never
// marked wrong: what matched is kept, and the rest is asked again as a gap that can be judged. Pure.
import { grade, norm } from './check.js';
const bare = s => norm(s).replace(/(^| )(io|tu)(?= )/g, '$1').replace(/\s+/g, ' ').trim(), cut = s => s.trim().split(/\s+/), key = w => norm(w);
// The verb of the sentence was the only thing different, and it's another form of the same verb: a real mistake.
function verbOnly(input, slot) {
  const [a, b] = bare(slot.q.replace('___', 'xgapx')).split('xgapx'), u = bare(input); if (!u.startsWith(a) || !u.endsWith(b) || u.length <= a.length + b.length) return null;
  const mid = u.slice(a.length, u.length - b.length).trim(); return mid && slot.siblings.some(s => norm(s) === mid) ? mid : null;
}
// Keep the words that match at both ends of the closest wording, and leave a gap for the rest.
export function narrow(input, answers) {
  const U = cut(input).map(key).filter(Boolean); let best = null;
  for (const full of answers) {
    const T = cut(full), K = T.map(key); let p = 0, s = 0;
    while (p < K.length - 1 && p < U.length && K[p] === U[p]) p++;
    while (s < K.length - 1 - p && s < U.length - p && K[K.length - 1 - s] === U[U.length - 1 - s]) s++;
    if (!best || p + s > best.p + best.s) best = { T, p, s, full };
  }
  const { T, full } = best; let { p, s } = best; if (!p && !s && T.length > 1) p = 1; // nothing matched: give the first word
  const mid = T.slice(p, T.length - s).join(' '), a = mid.replace(/[.,!?;:…]+$/, ''), end = mid.slice(a.length);
  return { q: [...T.slice(0, p), '___' + end, ...T.slice(T.length - s)].join(' '), a, full, first: T.length === 1 ? a[0].toUpperCase() : '' };
}
// -> { g } when it can be judged now, or { ask } with what to fill in.
export function whole(input, x, known) {
  const L = [...x.answers, ...(x.alt || [])]; if (!norm(input)) return { g: { kind: 'empty', ok: false, answer: x.answers[0] } };
  const g = grade(input, L, { known }); if (g.ok) return { g }; const same = L.find(a => bare(a) === bare(input)); if (same) return { g: { kind: 'exact', ok: true, answer: same } };
  const v = x.slot && verbOnly(input, x.slot); if (v) return { g: { kind: 'wrong', ok: false, answer: x.answers[0] }, verb: v };
  return { ask: narrow(input, L) };
}
export const second = (input, n, x, known) => { const L = [...x.answers, ...(x.alt || [])]; return grade(input, [n.a], { known }).ok || grade(input, L, { known }).ok; };
