// Five-minute check: samples each kind of knowledge, then sets starting intervals for everything.
import { LEVELS, exercise } from './cards.js';
import { seeded } from './srs.js';
import { newOrder } from './session.js';
export const LIMIT = 300;
// Verb tenses are covered by the verb level check (verbs.js), which runs alongside this.
const FORMS = ['plural-irr', 'aux', 'art', 'prep', 'agree', 'pp-irr', 'comp', 'c-passatoRemoto'];
export const verbTurn = st => [1, 3, 6, 9].includes(st.hist.length % 10); // the other form questions get turn 8
export const start = () => ({ level: 2, hist: [], used: [], fi: 0, gi: 0 });
export function nextItem(st, cards, rnd = Math.random) {
  const all = [...cards.values()].filter(c => !st.used.includes(c.id) && !st.used.some(u => c.w && u.startsWith('w:' + c.w.id + ':'))), n = st.hist.length, turn = n % 5;
  const any = L => L.length ? L[Math.floor(rnd() * L.length) % L.length] : null;
  let c = null;
  if (turn === 0 || turn === 2) { // vocabulary, moving up or down a level with each answer
    const kind = turn === 0 ? 'mean' : 'prod';
    for (let d = 0; d < 6 && !c; d++) for (const l of [st.level + d, st.level - d]) { c = c || any(all.filter(x => x.kind === kind && x.level === LEVELS[l])); }
  } else if (turn === 4) { const G = all.filter(x => x.kind === 'grammar'), far = x => Math.abs(LEVELS.indexOf(x.level) - st.level), near = Math.min(...G.map(far)); c = any(G.filter(x => far(x) === near)); } // a topic at the level you seem to be
  if (!c) for (let k = 0; k < FORMS.length && !c; k++) { c = any(all.filter(x => x.fam === FORMS[st.fi % FORMS.length]).sort((a, b) => newOrder(a) - newOrder(b)).slice(0, 6)); st.fi++; }
  return c;
}
export function record(st, card, ok) {
  st.hist.push({ id: card.id, fam: card.fam, level: LEVELS.indexOf(card.level), ok }); st.used.push(card.id);
  if (card.kind === 'mean' || card.kind === 'prod') st.level = Math.max(0, Math.min(5, st.level + (ok ? 1 : -1)));
}
// Chance you know a card: answers from the same family, nearer levels counting more, with a mild prior.
export function chance(card, hist) {
  const L = LEVELS.indexOf(card.level), prior = { mean: 0.8, prod: 0.6, 'c-reg': 0.75, plural: 0.8, pp: 0.75 }[card.fam] ?? 0.45;
  const rel = { 'c-reg': ['c-imperfetto', 'c-presente', 'c-spell'], plural: ['plural-irr', 'agree'], pp: ['pp-irr', 'aux'] }[card.fam] || [card.fam];
  // How the whole check went shifts the starting guess for things it did not cover.
  const all = (hist.filter(h => h.ok).length + 1.8) / (hist.length + 3), shift = Math.min(1.12, 0.4 + all);
  let a = (prior - 0.06 * (L - 2)) * shift * 1.5, b = 1.5;
  for (const h of hist) {
    let w = 0;
    if (rel.includes(h.fam)) w = 1 / (1 + Math.abs(h.level - L) * 0.6);
    else if (card.cat === 'forms' && /^c-|^pp|^aux|^plural|^agree|^art|^comp|^prep|^use/.test(h.fam)) w = 0.2; // one lucky answer should not vouch for a whole family
    else if (card.kind === 'prod' && h.fam === 'mean') w = 0.25; else if (card.kind === 'mean' && h.fam === 'prod') w = h.ok ? 0.5 : 0.1;
    // Knowing something harder, or missing something easier, tells us more.
    if (w && ((h.ok && h.level >= L) || (!h.ok && h.level <= L))) w *= 1.5;
    a += h.ok ? w : 0; b += w;
  }
  return Math.max(0, Math.min(1, a / b));
}
// How long an untested card can probably wait, in days. 0 means teach it as new.
function wait(c, hist, memo) {
  const key = `${c.fam}|${c.level}|${c.kind}|${c.irr}`; if (memo.has(key)) return memo.get(key);
  const p = chance(c, hist); let days = p >= 0.85 ? 75 : p >= 0.75 ? 40 : p >= 0.65 ? 16 : p >= 0.58 ? 6 : 0;
  if (c.kind === 'mean' || c.kind === 'prod') {
    days = Math.min(days, 20); // an untested word gets looked at fairly soon
    const L = LEVELS.indexOf(c.level), E = hist.filter(h => (h.fam === 'mean' || h.fam === 'prod') && h.level >= L);
    if (L >= 2 && (E.length < 4 || E.filter(h => h.ok).length < E.length * 0.75)) days = 0; // easy words say nothing about harder ones
  }
  if (c.kind === 'prod') days *= 0.6;
  if (c.cat === 'forms') { // be sceptical: a miss keeps the whole family close, and one hit only earns a short interval
    const h = hist.filter(x => x.fam === c.fam), miss = h.filter(x => !x.ok).length;
    days = miss * 2 >= h.length && miss ? 0 : miss ? Math.min(days, 6) : h.length < (c.kind === 'use' ? 4 : 2) && c.irr ? Math.min(days, 12) : days;
  }
  memo.set(key, days); return days;
}
// Words you probably know still get checked, but a few a day: the shakiest and most useful first, over up to a year.
export const PER_DAY = { prod: 5, other: 3 }, YEAR = 365;
function spread(L, now, rnd) {
  const n = { prod: 0, other: 0 }, prods = new Set(L.filter(x => x.c.kind === 'prod').map(x => x.c.w.id));
  return L.sort((a, b) => a.days - b.days || newOrder(a.c) - newOrder(b.c)).map(({ c, days }) => {
    const k = c.kind === 'prod' ? 'prod' : 'other';
    // Recalling a word also shows you understand it, so its easier card can wait.
    const at = c.kind === 'mean' && prods.has(c.w.id) ? YEAR : 1 + n[k]++ / PER_DAY[k];
    return { ...seeded(c.id, days, now, 0.5), due: Math.round(now + (at >= YEAR ? YEAR + rnd() * 180 : at) * 864e5), seeded: 2 };
  });
}
// Forms of a harder word wait until the word itself is known.
function drop(L) {
  const known = new Set(L.filter(x => x.c.kind === 'mean').map(x => x.c.w.id));
  for (let i = L.length; i--;) { const c = L[i].c; if (c.cat === 'forms' && c.kind !== 'conj' && c.kind !== 'use' && LEVELS.indexOf(c.level) >= 2 && !known.has(c.w.id)) L.splice(i, 1); }
  return L;
}
const CORE = 300; // cards the check itself speaks for; the rest are spread out
export function seeds(cards, hist, now, rnd = Math.random) {
  const out = [], T = new Map(hist.map(h => [h.id, h.ok])), memo = new Map(), rest = [];
  for (const c of cards.values()) {
    if (c.quiet || c.kind === 'custom' || c.kind === 'phrase') continue; // phrases are always worth saying aloud
    if (T.has(c.id)) { const days = !T.get(c.id) ? 0 : c.kind === 'grammar' ? 10 : 60; if (days) out.push(seeded(c.id, days, now, 0.05 + rnd() * 0.7)); } // one sentence is thin evidence for a whole topic
    else if (c.kind !== 'grammar') { const days = wait(c, hist, memo); if (days) rest.push({ c, days }); } // topics don't vouch for each other
  }
  drop(rest); rest.sort((a, b) => newOrder(a.c) - newOrder(b.c));
  for (const { c, days } of rest.slice(0, CORE)) out.push(seeded(c.id, days, now, 0.05 + rnd() * 0.7));
  return [...out, ...spread(rest.slice(CORE), now, rnd)];
}
// New words arrived in an update. Your own answers say which ones you probably know. Nothing you already have is touched.
export function widen(cards, recs, log, now, rnd = Math.random) {
  const last = new Map(); for (const l of log) if (l.r && cards.has(l.id)) last.set(l.id, l.r > 1);
  if (last.size < 20) return null; // too little to go on yet
  const hist = [...last].map(([id, ok]) => { const c = cards.get(id); return { id, fam: c.fam, level: LEVELS.indexOf(c.level), ok }; }), memo = new Map(), L = [];
  const started = new Set([...recs.keys()].filter(id => id.startsWith('w:')).map(id => id.split(':')[1]));
  for (const c of cards.values()) { if (!c.w || c.quiet || recs.has(c.id) || started.has(c.w.id)) continue; const days = wait(c, hist, memo); if (days) L.push({ c, days }); }
  return spread(drop(L), now, rnd);
}
// Placement checks before version 0.3 assumed too much from too little. Brings those guesses forward, without touching anything you answered yourself since.
export const sooner = (recs, now, rnd = Math.random) => recs.filter(r => r.seeded && /^g:|:(mean|prod)$/.test(r.id) && r.due > now + 20 * 864e5).map(r => ({ ...r, due: Math.round(now + (2 + rnd() * 18) * 864e5) }));
export const SOLID = 16; // days: anything shorter is on probation
export function summary(hist) {
  const G = { 'Understanding words': ['mean'], 'Finding words': ['prod'], 'Plurals and articles': ['plural-irr', 'art'], 'Agreement and comparison': ['agree', 'comp'], 'Auxiliaries and participles': ['aux', 'pp-irr'], 'Verb + preposition': ['prep'], 'Choosing the tense': ['use'], 'Present and future': ['c-presente', 'c-spell', 'c-futuro', 'c-condizionale'], 'Subjunctive': ['c-congPresente', 'c-congImperfetto'], 'Past forms': ['c-imperfetto', 'c-passatoRemoto'], Grammar: ['g'] };
  return Object.entries(G).map(([k, f]) => { const h = hist.filter(x => f.includes(x.fam)); return { k, n: h.length, ok: h.filter(x => x.ok).length }; }).filter(x => x.n);
}
export { exercise };
