// The starting check: six short parts, each looking at a different kind of knowing. Every part gets harder or easier as you answer, and
// can be stopped and picked up again. Pure: state in, choices out.
import { LEVELS } from './cards.js';
export const PARTS = ['spot', 'words', 'verbs', 'grammar', 'text', 'talk'];
export const NAMES = { spot: 'Words you recognise', words: 'Words you can find', verbs: 'Verb tenses', grammar: 'Grammar', text: 'Verbs in a text', talk: 'Conversation' };
export const COUNT = { words: 10, grammar: 12 }, PER_LEVEL = 5;
export const begin = now => ({ part: 0, spot: null, words: [], grammar: [], text: null, talk: null, t: now });
const mix = (L, rnd) => L.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
// Five words from each level, in random order. A yes only counts once you've given the meaning. Words that look English are left out: anyone could work them out.
export function spotList(words, rnd = Math.random) {
  const like = w => w.en.some(e => { const a = e.replace(/^(to|the|an?) /, '').toLowerCase(), b = w.it.toLowerCase(); return a.slice(0, 4) === b.slice(0, 4); });
  return mix(LEVELS.flatMap((l, i) => mix(words.filter(w => w.level === l && !w.it.includes(' ') && !like(w)), rnd).slice(0, PER_LEVEL).map(w => ({ w: w.id, it: w.it, l: i }))), rnd);
}
// Where the answers put you, from 0 (starting A1) to 6 (past C2): the average of every possible level, weighted by how well it explains
// what you got right and wrong. guess: how often an answer is right by luck. sd: how unsure that is.
export function ability(items, guess = 0, at = 2.5) {
  let W = 0, M = 0, V = 0; const G = [];
  for (let x = 0; x <= 6.001; x += 0.1) { let p = Math.exp(-((x - at) ** 2) / (2 * 1.8 ** 2)); for (const i of items) { const q = guess + (0.96 - guess) / (1 + Math.exp(-2.2 * (x - i.l - 0.5))); p *= i.ok ? q : 1 - q; } G.push([x, p]); W += p; }
  for (const [x, p] of G) M += x * p / W; for (const [x, p] of G) V += (x - M) ** 2 * p / W; return { at: M, sd: Math.sqrt(V) };
}
export const label = a => LEVELS[Math.max(0, Math.min(5, Math.floor(a.at + 0.15)))];
const real = st => (st.spot || []).filter(x => x.ok != null);
export const knowing = st => ability([...real(st), ...st.words.filter(h => h.kind === 'mean')], 0.05);
export const finding = st => ability(st.words.filter(h => h.kind === 'prod'), 0, Math.max(0.5, knowing(st).at - 0.7));
export const rules = st => ability(st.grammar, 0.12, finding(st).at);
const nearest = (L, a, rnd) => { const d = c => Math.abs(LEVELS.indexOf(c.level) + 0.5 - a), m = Math.min(...L.map(d)), P = L.filter(c => d(c) === m); return P[Math.floor(rnd() * P.length) % P.length] || null; };
// The next word or topic to ask about: the one whose answer would say most, at the edge of what you've shown so far.
export function nextWord(st, cards, rnd = Math.random) {
  if (st.words.length >= COUNT.words) return null; const kind = st.words.length % 3 === 2 ? 'mean' : 'prod', used = new Set([...st.words.map(h => h.id.split(':')[1]), ...(st.spot || []).map(x => x.w)]);
  return nearest([...cards.values()].filter(c => c.kind === kind && !used.has(c.w.id)), (kind === 'mean' ? knowing(st) : finding(st)).at, rnd);
}
export function nextTopic(st, cards, rnd = Math.random) {
  if (st.grammar.length >= COUNT.grammar) return null; const used = new Set(st.grammar.map(h => h.id));
  return nearest([...cards.values()].filter(c => c.kind === 'grammar' && !used.has(c.id)), rules(st).at + [0, 0.8, -0.8][st.grammar.length % 3], rnd); // some above and some below: gaps can be anywhere
}
// Answers in the form placement.js uses to set starting intervals.
export const history = st => [...real(st).map(x => ({ id: `w:${x.w}:mean`, fam: 'mean', level: x.l, ok: x.ok })), ...st.words.map(h => ({ id: h.id, fam: h.kind, level: h.l, ok: h.ok })), ...st.grammar.map(h => ({ id: h.id, fam: 'g', level: h.l, ok: h.ok }))];
// verbs: tenses solid out of 7, from the verb check
export function result(st, solid = 0) {
  const a = knowing(st), b = finding(st), g = rules(st), of = x => x ? { ok: x.ok, n: x.n } : null, rate = x => x?.n ? x.ok / x.n : null, t = rate(st.text), k = rate(st.talk);
  const lt = st.text?.n ? ability(Array.from({ length: st.text.n }, (_, i) => ({ l: st.text.l, ok: i < st.text.ok })), 0, g.at).at : null, lk = st.talk?.n ? ability(Array.from({ length: st.talk.n }, (_, i) => ({ l: st.talk.l, ok: i < st.talk.ok })), 0, b.at).at : null;
  const lv = { words: (a.at + b.at) / 2, forms: solid / 7 * 5, grammar: g.at, talk: lt != null && lk != null ? (lt + lk) / 2 : lt ?? lk };
  return { spot: { level: label(a), at: a.at, sd: a.sd }, words: { level: label(b), at: b.at, sd: b.sd }, grammar: { level: label(g), at: g.at, sd: g.sd }, text: of(st.text), talk: of(st.talk), missed: st.grammar.filter(h => !h.ok).map(h => h.id.slice(2)), lv, t, k };
}
