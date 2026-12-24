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
  } else if (turn === 4) { const G = all.filter(x => x.kind === 'grammar').sort((a, b) => a.rank - b.rank); c = G[Math.floor(G.length / 2)] || null; }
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
export function seeds(cards, hist, now, rnd = Math.random) {
  const out = [], T = new Map(hist.map(h => [h.id, h.ok]));
  for (const c of cards.values()) {
    if (c.kind === 'custom' || c.kind === 'phrase') continue; // phrases are always worth saying aloud
    let days = 0;
    if (T.has(c.id)) days = !T.get(c.id) ? 0 : c.kind === 'grammar' ? 10 : 60; // one sentence is thin evidence for a whole topic
    else if (c.kind === 'grammar') continue; // topics don't vouch for each other
    else { const p = chance(c, hist); days = p >= 0.85 ? 75 : p >= 0.75 ? 40 : p >= 0.65 ? 16 : p >= 0.58 ? 6 : 0; if (c.kind === 'mean' || c.kind === 'prod') days = Math.min(days, 20); if (c.kind === 'prod') days *= 0.6; // an untested word gets looked at within about three weeks
      if (c.cat === 'forms') { // be sceptical: a miss keeps the whole family close, and one hit only earns a short interval
        const h = hist.filter(x => x.fam === c.fam), miss = h.filter(x => !x.ok).length;
        days = miss * 2 >= h.length && miss ? 0 : miss ? Math.min(days, 6) : h.length < (c.kind === 'use' ? 4 : 2) && c.irr ? Math.min(days, 12) : days; } }
    if (days) out.push(seeded(c.id, days, now, 0.05 + rnd() * 0.7));
  }
  return out;
}
// Placement checks before version 0.3 assumed too much from too little. Brings those guesses forward, without touching anything you answered yourself since.
export const sooner = (recs, now, rnd = Math.random) => recs.filter(r => r.seeded && /^g:|:(mean|prod)$/.test(r.id) && r.due > now + 20 * 864e5).map(r => ({ ...r, due: Math.round(now + (2 + rnd() * 18) * 864e5) }));
export const SOLID = 16; // days: anything shorter is on probation
export function summary(hist) {
  const G = { 'Understanding words': ['mean'], 'Finding words': ['prod'], 'Plurals and articles': ['plural-irr', 'art'], 'Agreement and comparison': ['agree', 'comp'], 'Auxiliaries and participles': ['aux', 'pp-irr'], 'Verb + preposition': ['prep'], 'Choosing the tense': ['use'], 'Present and future': ['c-presente', 'c-spell', 'c-futuro', 'c-condizionale'], 'Subjunctive': ['c-congPresente', 'c-congImperfetto'], 'Past forms': ['c-imperfetto', 'c-passatoRemoto'], Grammar: ['g'] };
  return Object.entries(G).map(([k, f]) => { const h = hist.filter(x => f.includes(x.fam)); return { k, n: h.length, ok: h.filter(x => x.ok).length }; }).filter(x => x.n);
}
export { exercise };
