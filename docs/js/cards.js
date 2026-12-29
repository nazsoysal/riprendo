// Turns content into cards (one per skill, each with its own schedule) and cards into exercises.
// Exercises still carry `say`, the text to read aloud, for when audio comes back. Nothing plays it now.
import { row as tenseRow, sentence, LADDER } from './verbs.js';
import { NAME } from './diagnose.js';
import { meanStep, prodStep } from './level.js';
import { senses } from './check.js';
let CTX = null, RULES = null, WORDS = [], MORE = {}, SENSES = new Set();
export const TENSE = { presente: 'present', imperfetto: 'imperfetto', passatoRemoto: 'passato remoto', futuro: 'future', condizionale: 'conditional', congPresente: 'present subjunctive', congImperfetto: 'imperfect subjunctive', imperativo: 'imperative' };
const PERS = ['io', 'tu', 'lui / lei', 'noi', 'voi', 'loro'], IMP = ['tu', 'Lei', 'noi', 'voi', 'Loro'];
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const PATTERN = {
  'pl-co-go': '-co / -go plurals', 'pl-cia-gia': '-cia / -gia plurals', 'pl-io': '-io plurals', 'pl-ma': 'Masculine nouns in -ma', 'pl-ista': 'One form, two genders (il / la collega)', 'pl-invariable': 'Plurals that never change', 'pl-gender-change': 'Plurals that change gender', 'pl-double': 'Two plurals, two meanings', 'pl-irregular': 'One-off plurals', 'pl-regular': 'Regular plurals',
  'art-lo-gli': 'lo, gli and l\'', gender: 'Hidden gender', 'adj-co-go': 'Adjectives in -co / -go', 'adj-e': 'Adjectives in -e', 'adj-invariable': 'Invariable adjectives', 'adj-comparative': 'Irregular comparatives', 'adj-prenominal': 'bel, bell\', begli, buon', 'adj-regular': 'Adjective agreement',
  aux: 'essere vs. avere', 'v-participle': 'Irregular participles', 'v-isc': '-isc- verbs', 'v-spelling': 'Spelling changes (cerchi, mangi)', preps: 'Verb + preposition', accents: 'Missing accents', doubles: 'Spelling slips',
  't-presente': 'Irregular present', 't-imperfetto': 'Imperfetto forms', 't-passatoRemoto': 'Passato remoto forms', 't-futuro': 'Future stems', 't-condizionale': 'Conditional forms', 't-congPresente': 'Present subjunctive forms', 't-congImperfetto': 'Imperfect subjunctive forms', 't-imperativo': 'Imperatives', 'use-presente': 'When to use the present', 'use-passatoProssimo': 'When to use the passato prossimo', 'use-imperfetto': 'When to use the imperfetto', 'use-futuro': 'When to use the future', 'use-condizionale': 'When to use the conditional', 'use-congPresente': 'When to use the present subjunctive', 'use-congImperfetto': 'When to use the imperfect subjunctive', 'reg': 'Regular endings',
};
const WHY = {
  'pl-gender-change': 'Masculine in the singular, feminine in the plural.', 'pl-double': 'This noun has two plurals with different meanings.', 'pl-invariable': 'It never changes: accented endings, -i endings, short forms and loanwords stay the same.',
  'pl-ma': 'Nouns in -ma from Greek are masculine and take -i.', 'pl-ista': 'One singular for both genders; the masculine plural takes -i.', 'pl-cia-gia': 'Keep the i after a vowel (camicie) or when it is stressed (farmacie). Drop it after a consonant (spiagge).', 'pl-io': 'An unstressed -io becomes -i; a stressed one becomes -ii (zii).', 'pl-both': 'Both plurals are correct.', 'pl-irregular': 'An irregular one to learn by heart.', 'pl-regular': '-o and -e become -i; -a becomes -e.',
  'art-lo-gli': 'lo / gli before s + consonant, z, gn, ps, y. l\' / gli before a vowel.', 'adj-e': 'Adjectives in -e have two forms: -e and -i.', 'adj-invariable': 'This adjective never changes.', 'adj-regular': 'The adjective matches the noun in gender and number.',
  'v-isc': 'Add -isc- everywhere except noi and voi.', 'v-spelling': 'Spelling protects the sound: add h in -care / -gare verbs, drop the double i in -ciare / -giare verbs.',
};
const coGo = (it, pl) => /[cg]h[ie]$/.test(pl) ? `${it} keeps its hard sound, so add h: ${pl}.` : `${it} softens in the masculine plural: ${pl}. Common when the stress falls two syllables before -co.`;
const OWN = new Set(['essere', 'avere', 'sapere', 'dare', 'stare']); // subjunctives with their own stem
const tenseWhy = (v, t, i, irr, it) => irr ? {
  presente: 'Irregular present: learn it with its partner forms.', congPresente: OWN.has(it) ? `One of the five that ignore the io form: ${v.conj.congPresente[0]}. The others are ${[...OWN].filter(x => x !== it).join(', ')}.` : `The subjunctive follows the io form of the present: ${v.conj.presente[0]}, ${v.conj.congPresente[0]}.`, futuro: `Irregular stem: ${v.conj.futuro[0].slice(0, -1)}-. The conditional uses the same stem.`, condizionale: `Same stem as the future: ${v.conj.futuro[0].slice(0, -1)}-.`, passatoRemoto: 'Most irregular ones change only for io, lui / lei and loro.', imperfetto: `Built on ${v.conj.imperfetto[0].slice(0, -2)}-.`, congImperfetto: `Built on ${v.conj.congImperfetto[0].slice(0, -3)}-.`, imperativo: 'Irregular imperative. The Lei form is the subjunctive.' }[t] : v.isc && /^(presente|congPresente|imperativo)$/.test(t) ? WHY['v-isc'] : /[cg]i?are$/.test(it) && /^(presente|congPresente|futuro|condizionale|imperativo)$/.test(t) ? WHY['v-spelling'] : 'Regular endings.';
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
const lc = s => s.toLowerCase();
export function buildCards(C, custom = []) {
  CTX = C.context || null; RULES = C.rules || null; WORDS = C.words; SENSES = new Set(C.words.flatMap(w => senses(w.en))); MORE = C.examples || {};
  const M = new Map(), add = (id, o) => M.set(id, { id, ...o, ...(o.solo && (o.kind === 'conj' || ((o.kind === 'aux' || o.kind === 'pp') && !o.irr)) ? { quiet: 1 } : {}) });
  for (const w of C.words) {
    const b = { w, level: w.level, rank: w.rank, ...(w.verb && CTX && !CTX.verbs[w.id] ? { solo: 1 } : {}) }, k = 'w:' + w.id + ':';
    add(k + 'mean', { ...b, kind: 'mean', cat: 'words', fam: 'mean', pats: [] });
    add(k + 'prod', { ...b, kind: 'prod', cat: 'words', fam: 'prod', pats: [] });
    if (w.noun) {
      const n = w.noun, P = n.pat.filter(p => p !== 'art-lo-gli');
      if (!n.noPl) add(k + 'plural', { ...b, kind: 'plural', cat: 'forms', fam: P.length ? 'plural-irr' : 'plural', irr: P.length > 0, pats: P.length ? P : ['pl-regular'], type: 'plurals' });
      const hidden = /e$/.test(w.it) || (/a$/.test(w.it) && n.g !== 'f') || (/o$/.test(w.it) && n.g === 'f') || /[^oa]$/.test(w.it);
      if (hidden || n.pat.includes('art-lo-gli')) add(k + 'art', { ...b, kind: 'art', cat: 'forms', fam: 'art', irr: hidden, pats: [...(n.pat.includes('art-lo-gli') ? ['art-lo-gli'] : []), ...(hidden ? ['gender'] : [])], type: 'articles' });
    }
    if (w.adj) {
      const P = w.adj.pat.filter(p => /co-go|adj-e|invariable/.test(p));
      add(k + 'agree', { ...b, kind: 'agree', cat: 'forms', fam: 'agree', irr: P.includes('adj-co-go') || P.includes('adj-invariable'), pats: P.length ? P : ['adj-regular'], type: 'agreement' });
      if (w.adj.comp) add(k + 'comp', { ...b, kind: 'comp', cat: 'forms', fam: 'comp', irr: true, pats: ['adj-comparative'], type: 'agreement' });
      if (w.adj.pre?.ex.length) add(k + 'pre', { ...b, kind: 'pre', cat: 'forms', fam: 'comp', irr: true, pats: ['adj-prenominal'], type: 'agreement' });
    }
    if (w.verb) {
      const v = w.verb;
      if (!v.refl) add(k + 'aux', { ...b, kind: 'aux', cat: 'forms', fam: 'aux', irr: v.aux !== 'avere', pats: ['aux'], type: 'auxiliaries' });
      if (!v.refl) add(k + 'pp', { ...b, kind: 'pp', cat: 'forms', fam: v.ppIrr ? 'pp-irr' : 'pp', irr: !!v.ppIrr, pats: [v.ppIrr ? 'v-participle' : 'reg', 'aux'], type: 'participles' });
      v.preps.forEach((p, i) => add(k + 'prep' + i, { ...b, kind: 'prep', i, cat: 'forms', fam: 'prep', irr: false, pats: ['preps'], type: 'prepositions' }));
      if (CTX?.verbs[w.id]) for (const t of LADDER) add(k + 'use:' + t, { ...b, kind: 'use', tense: t, cat: 'forms', fam: 'use', irr: true, pats: ['use-' + t], type: 'tense choice' });
      for (const t in v.conj) if (v.conj[t]) {
        const irr = !!v.irr[t], sp = (v.isc && /^(presente|congPresente|imperativo)$/.test(t)) || (v.pat.includes('v-spelling') && t !== 'imperfetto' && t !== 'passatoRemoto' && t !== 'congImperfetto');
        add(k + 'c:' + t, { ...b, kind: 'conj', tense: t, cat: 'forms', fam: irr ? 'c-' + t : sp ? 'c-spell' : 'c-reg', irr, pats: irr ? ['t-' + t] : sp ? [v.isc ? 'v-isc' : 'v-spelling'] : ['reg'], type: 'conjugations' });
      }
    }
  }
  const nth = {}; // new phrases take turns between situations instead of finishing all the greetings first
  for (const p of C.phrases) add('p:' + p.id, { p, kind: 'phrase', cat: 'talk', fam: 'talk', level: p.reg === 'formal' ? 'B2' : 'B1', rank: 1000, step: nth[p.cat] = (nth[p.cat] || 0) + 1, pats: [] });
  const path = grammarPath(C.grammar);
  for (const g of C.grammar) add('g:' + g.id, { g, step: path.indexOf(g.id), refresher: basic(g), kind: 'grammar', cat: 'grammar', fam: 'g', level: g.level, rank: g.order, pats: ['g-' + g.id] });
  for (const u of custom) add('u:' + u.id, { u, kind: 'custom', cat: 'words', fam: 'custom', level: 'B1', rank: 0, pats: [] });
  return M;
}
const basic = g => g.level === 'A1' || g.level === 'A2';
// The order new topics come in: a quick A1-A2 refresher, then two topics from B1 up, and so on.
export function grammarPath(G) {
  const by = (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.order - b.order, A = G.filter(basic).sort(by), B = G.filter(g => !basic(g)).sort(by), out = [];
  while (A.length || B.length) out.push(...A.splice(0, 1), ...B.splice(0, 2)); return out.map(g => g.id);
}
export const patternName = (p, C) => p.startsWith('g-') ? C.grammar.find(g => 'g-' + g.id === p)?.title || p : PATTERN[p] || p;
export const knownForms = C => {
  const S = new Set('il lo la i gli le un uno una e o a di da in con su per tra fra che non ci ne si mi ti vi è ho hai ha sono sei se ma'.split(' '));
  for (const w of C.words) {
    S.add(lc(w.it)); const n = w.noun, v = w.verb;
    if (n) [n.pl, n.fem, n.fpl, ...(n.double || []).map(d => d.it)].forEach(x => x && S.add(x));
    if (w.adj) w.adj.f.forEach(x => S.add(x));
    if (v) { for (const t in v.conj) (v.conj[t] || []).forEach(x => x && S.add(x)); [v.ger, ...['o', 'a', 'i', 'e'].map(e => v.pp.slice(0, -1) + e)].forEach(x => S.add(x)); }
  }
  return S;
};
const join = (art, w) => art.endsWith("'") ? art + w : art + ' ' + w;
export const withArticle = w => w.noun ? join(w.noun.def, w.it) : w.it;
// Nouns the agreement trainer attaches adjectives to: [gender, number index, Italian, English]
const HOSTS = {
  things: [['la casa', 1, 'the house'], ['i libri', 2, 'the books'], ['le case', 3, 'the houses'], ['le mani', 3, 'the hands'], ['i problemi', 2, 'the problems'], ['le foto', 3, 'the photos'], ['la mano', 1, 'the hand'], ['gli alberghi', 2, 'the hotels'], ['le strade', 3, 'the streets']],
  people: [['le mie amiche', 3, 'my (female) friends'], ['i miei amici', 2, 'my friends'], ['mia zia', 1, 'my aunt'], ['i miei colleghi', 2, 'my colleagues'], ['le mie sorelle', 3, 'my sisters']],
};
const PEOPLE = new Set(['simpatico', 'stanco', 'felice', 'educato', 'sensibile']);
// ---- Verbs in context ----
const NEAR = { presente: ['imperfetto', 'futuro', 'congPresente'], passatoProssimo: ['presente', 'imperfetto', 'condizionale'], imperfetto: ['passatoProssimo', 'condizionale', 'congImperfetto'], futuro: ['imperfetto', 'condizionale', 'congPresente'], condizionale: ['imperfetto', 'futuro', 'congImperfetto'], congPresente: ['presente', 'futuro', 'congImperfetto'], congImperfetto: ['imperfetto', 'condizionale', 'congPresente'] };
const cap = s => s[0].toUpperCase() + s.slice(1);
const person = (s, T) => s.i === 2 && /^(would|could|will) you\b/i.test(s.en) && !/^(Vi|Ti|Mi) /.test(s.it) ? 'Lei (formal you)' : PERS[s.i];
const rowOf = (w, T, i) => { const r = tenseRow(w, T); return { P: PERS.slice(0, r.row.length), row: r.row, irr: r.irr, i, T, w }; };
const cueOf = s => RULES?.cues[s.cue] || '';
// Part one: which tense does this sentence need?
export function whenEx(w, T, { s, k }, only = null) {
  const opts = LADDER.filter(t => (only || [T, ...NEAR[T]]).includes(t));
  return { mode: 'choice', ask: 'Which tense does it need?', q: s.q, sub: s.en, hint: w.it, opts: opts.map(t => cap(NAME[t])), enOpts: true, answers: [cap(NAME[T])], say: s.it, also: s.also, cue: cueOf(s), why: `${cueOf(s)} ${RULES?.tenses[T].use || ''}`, dx: { k: 'when', w, T, i: s.i }, skey: k };
}
// Part two: the right form. Without a label you have to work out the tense as well.
export function formEx(w, T, { s, k }, label = false) {
  const r = tenseRow(w, T), alts = T === 'passatoProssimo' ? (/^(sono|sei|siamo|siete) /.test(s.f) ? [s.f.slice(0, -1) + { o: 'a', a: 'o', i: 'e', e: 'i' }[s.f.slice(-1)]] : []) : r.alt[s.i];
  return { mode: 'type', ask: label ? `Now write it: ${NAME[T]}` : 'Put the verb in the right tense', q: s.q, sub: s.en, hint: `${w.it}, ${person(s, T)}`, answers: [s.f, ...alts], siblings: Object.values(w.verb.conj).flat().filter(x => x && x !== s.f), say: s.it, also: label ? null : s.also, cue: cueOf(s), why: T === 'passatoProssimo' ? `${w.verb.ppIrr ? 'Irregular participle' : 'Participle'}: ${w.verb.pp}.` : tenseWhy(w.verb, T, s.i, r.irr.includes(s.i), w.it), row: rowOf(w, T, s.i), dx: { k: 'verb', w, T, i: s.i }, skey: k };
}
export function tableEx(w, T, blanks) {
  const r = tenseRow(w, T), irr = r.irr.length ? tenseWhy(w.verb, T, r.irr[0], true, w.it) : null;
  return { mode: 'table', ask: cap(NAME[T]), q: w.it, sub: w.en[0], cells: r.row.map((f, i) => ({ p: PERS[i], f, alt: r.alt[i], irr: r.irr.includes(i), blank: blanks.includes(i) })), answers: r.row, why: T === 'passatoProssimo' ? (w.verb.auxNote || RULES?.aux[w.verb.aux === 'essere' ? 'essere' : 'avere']) : irr || tenseWhy(w.verb, T, 0, false, w.it), dx: { k: 'table', w, T } };
}
const LET = 'a-zA-ZàèéìòùÀÈÉÌÒÙ';
const hide = (s, f) => s.replace(new RegExp(`(^|[^${LET}])(${f})(?=[^${LET}]|$)`, 'gi'), '$1___'), has = (s, f) => hide(s, f) !== s;
// Every example sentence a word has, its own first.
export const examples = w => [w.ex, ...(MORE[w.id] || []).map(([it, en]) => ({ it, en }))];
// since: verb sentences seen after this moment aren't used again. Word sentences rest longer: a week in all.
const WORD_REST = 4 * 864e5;
export function exercise(card, n = 0, rnd = Math.random, seen = {}, rec = null, since = 0) {
  const { w, kind } = card; let v = w?.verb, say;
  if (kind === 'use') return whenEx(w, card.tense, sentence(CTX, w, card.tense, seen, rnd, since) || sentence(CTX, w, card.tense, seen, rnd));
  // Words get harder as they get stronger: recognise, understand, recall, use in a simple sentence, then a harder one.
  // A sentence is shown at most once a week, longest unseen first. A word that comes back sooner is asked on its own, without a sentence.
  const E = w && (kind === 'mean' || kind === 'prod') ? examples(w) : null, key = i => `s:${w.id}:${i}`, at0 = i => seen[key(i)]?.t || 0, rested = i => !since || at0(i) < since - WORD_REST;
  const xi = E ? E.map((_, j) => (n + (kind === 'prod' ? 1 : 0) + j) % E.length).filter(rested).sort((a, b) => at0(a) - at0(b))[0] : undefined, X = E?.[xi], wkey = X ? key(xi) : null;
  if (kind === 'mean') {
    const base = { q: w.it, big: true, say: withArticle(w), ex: X, wkey };
    if (meanStep(rec) === 1) { // step 1: pick the meaning
      const P = WORDS.filter(x => x !== w && x.pos === w.pos && !x.en.some(e => w.en.includes(e)) && !w.syn?.includes(x.it) && !x.syn?.includes(w.it)), F = P.length >= 3 ? P : WORDS.filter(x => x !== w), o = new Set([w.en[0]]); for (let g = 0; o.size < 4 && g < 60; g++) o.add(pick(F, rnd).en[0]);
      return { ...base, mode: 'choice', ask: 'What does it mean?', opts: [...o].map(x => [x, rnd()]).sort((a, b) => a[1] - b[1]).map(x => x[0]), enOpts: true, answers: [w.en[0]], shown: withArticle(w), why: w.false || w.note || '', info: w.en.length > 1 ? `It can mean: ${w.en.join('; ')}.` : '', dx: { k: 'mean', w } };
    }
    const m = { ...base, mode: 'mean', means: w.en, others: SENSES, shown: withArticle(w), why: w.false || w.note || '' }; // then type it, on its own or in a sentence
    return X ? { ...m, ask: `What does “${w.it}” mean here?`, q: X.it, big: false } : { ...m, ask: 'What does it mean?' };
  }
  if (kind === 'prod') {
    const at = prodStep(rec), x2 = CTX?.words[w.id], why = w.false || w.note || '', info = `${withArticle(w)}: ${w.en.join('; ')}`, dx = { k: 'word', w };
    if (at === 5 && X && rec.s >= 30 && n % 2 && !/["“”:]|[.?!] /.test(X.it) && X.it.split(' ').length > 3) return { ...grammarExercise({ id: 'x' }, { id: w.id, t: 'build', q: X.en, a: [X.it.replace(/[.!?]$/, '')], extra: [pick(WORDS.filter(x => x !== w && !X.it.toLowerCase().includes(x.it)), rnd).it], why }, rnd), gkey: null, wkey, dx: null };
    if (at === 5 && x2 && rested('x') && (!X || n % (E.length + 1) === 0)) return { wkey: key('x'), mode: 'type', ask: 'Complete the harder sentence', q: x2.q, sub: x2.en, answers: [x2.f], alt: x2.f === w.it ? w.also || [] : [], say: x2.it, why, info, dx };
    if (at >= 4 && X && has(X.it, w.it)) return { wkey, mode: 'type', ask: 'Complete the sentence', q: hide(X.it, w.it), sub: X.en, answers: [w.it], alt: new RegExp(`'${w.it}`, 'i').test(X.it) ? [] : w.also || [], say: X.it, why, info, dx };
    const inf = at >= 4 && X && !w.verb && [w.noun?.pl, w.noun?.fem, ...(w.adj?.f || [])].find(f => f && has(X.it, f)); // the example uses the plural or the feminine
    if (inf) return { wkey, mode: 'type', ask: 'Complete the sentence', q: hide(X.it, inf), sub: X.en, answers: [inf], siblings: [w.it, w.noun?.pl, ...(w.adj?.f || [])].filter(f => f && f !== inf), say: X.it, why, info, dx };
    if (at >= 4 && X && w.verb) { // the example uses some form of the verb: that form is the answer
      const F = [...new Set([...Object.values(w.verb.conj).flat(), w.verb.pp, ...['a', 'i', 'e'].map(e => w.verb.pp.slice(0, -1) + e), w.verb.ger])].filter(Boolean), f = F.filter(f => has(X.it, f)).sort((a, b) => b.length - a.length)[0];
      if (f) return { wkey, mode: 'type', ask: `Complete the sentence with the right form of “${w.en[0]}”`, q: hide(X.it, f), sub: X.en, answers: [f], siblings: [w.it, ...F].filter(x => x !== f), say: X.it, why, info, dx };
    }
    const a = w.noun ? [withArticle(w), ...(w.also || []), ...(w.syn || []), ...(w.noun.common ? ['la ' + w.it] : [])] : [w.it, ...(w.also || []), ...(w.syn || [])];
    return { mode: 'type', ask: 'Say it in Italian', q: w.en.join('; '), en: true, sub: w.noun ? 'with the article' : '', answers: a, article: !!w.noun, say: a[0], ex: X, wkey, why, dx };
  }
  if (kind === 'plural') {
    const d = w.noun, D = d.double, p = d.pat.find(x => x !== 'art-lo-gli');
    let target = d, m = '';
    if (D && w.it !== 'ginocchio' && w.it !== 'orecchio') { const x = D[n % 2]; m = x.en; target = { plDef: x.def, pl: x.it }; }
    const both = D && !m; const main = join(target.plDef, target.pl), alts = [main, ...(d.plAlt || []).map(x => join(d.plDef, x))];
    if (D && !m) D.forEach(x => alts.push(join(x.def, x.it)));
    return { mode: 'type', ask: 'Plural, with the article', q: withArticle(w), sub: m || w.en[0], answers: [...new Set(alts)], strictArticle: true, dx: { k: 'plural', w }, say: main, why: d.plNote || (p === 'pl-co-go' ? coGo(w.it, d.pl) : WHY[both ? 'pl-both' : p || 'pl-regular']) + (D ? ' ' + D.map(x => `${join(x.def, x.it)}: ${x.en}`).join('; ') + '.' : '') };
  }
  if (kind === 'art') {
    const d = w.noun, pl = n % 2 === 1 && !d.noPl, f = pl ? d.pl : w.it, opts = pl ? ['i', 'gli', 'le'] : ['il', 'lo', 'la', "l'"], a = pl ? d.plDef : d.def;
    return { mode: 'choice', ask: 'Which article?', q: '___ ' + f, sub: d.common ? 'masculine' : w.en[0], opts, answers: [a], dx: { k: 'art', w, f, pl }, say: join(a, f), fast: 3, why: d.pat.includes('art-lo-gli') ? WHY['art-lo-gli'] : `${w.it} is ${d.g === 'f' ? 'feminine' : d.g === 'm' ? 'masculine' : 'masculine or feminine'}.` };
  }
  if (kind === 'agree') {
    const f = w.adj.f, H = HOSTS[w.adj.who || PEOPLE.has(w.it) ? 'people' : 'things'], h = w.adj.pat.includes('adj-co-go') ? H.filter(x => x[1] > 1) : H, [host, i, en] = h[n % h.length];
    return { mode: 'type', ask: 'Make it agree', q: `${host} ___`, sub: `${w.it} · ${w.en[0]}`, answers: [f[i]], dx: { k: 'adj', w }, say: `${host} ${f[i]}`, why: w.adj.pat.includes('adj-co-go') ? coGo(w.it, f[2]) + ' The feminine plural always keeps the hard sound: ' + f[3] + '.' : WHY[card.pats[0]], siblings: f };
  }
  if (kind === 'comp') {
    const c = w.adj.comp, s = n % 2;
    return { mode: 'type', ask: s ? 'One-word superlative' : 'One-word comparative', q: s ? `very ${w.en[0].split(',')[0]}, extremely ${w.en[0].split(',')[0]}` : `${{ buono: 'better', cattivo: 'worse', grande: 'bigger, older', piccolo: 'smaller, younger' }[w.it]}`, en: true, sub: `from ${w.it}`, answers: s ? [c.s, c.s2] : [c.c], alt: s ? [] : [c.c2], say: s ? c.s : c.c, why: `${w.it}: ${c.c}, ${c.s}. The regular ${c.c2} and ${c.s2} also exist.` };
  }
  if (kind === 'pre') { const [q, a] = w.adj.pre.ex[n % w.adj.pre.ex.length]; return { mode: 'type', ask: `Put ${w.it} before the noun`, q, sub: w.en[0], answers: [a], say: q.replace('___', a).replace("' ", "'"), why: w.adj.pre.rule }; }
  if (kind === 'aux') return { mode: 'choice', ask: 'Which auxiliary?', q: w.it, big: true, sub: w.en[0], opts: ['avere', 'essere', 'it depends'], answers: [v.aux === 'both' ? 'it depends' : v.aux], dx: { k: 'aux', w }, fast: 3, say: v.aux === 'essere' ? `sono ${v.pp}` : `ho ${v.pp}`, why: v.auxNote || (v.aux === 'essere' ? `${w.it} takes essere, so the participle agrees: sono ${v.pp}, siamo ${v.pp.slice(0, -1)}i.` : `${w.it} takes avere: ho ${v.pp}.`) };
  if (kind === 'pp') {
    const c = n % 4 !== 3 && sentence(CTX, w, 'passatoProssimo', seen, rnd, since); if (c) return formEx(w, 'passatoProssimo', c);
    const i = v.third ? [2, 5][n % 2] : [0, 2, 3, 1, 5, 4][n % 6], A = ['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno'], S = ['sono', 'sei', 'è', 'siamo', 'siete', 'sono'], st = v.pp.slice(0, -1);
    const E = (i < 3 ? ['o', 'a'] : ['i', 'e']).map(e => `${S[i]} ${st}${e}`), answers = v.aux === 'essere' ? E : [`${A[i]} ${v.pp}`];
    return { mode: 'type', ask: 'Passato prossimo', q: w.it, big: true, sub: `${PERS[i]} · ${w.en[0]}`, answers, alt: [...(v.aux === 'both' ? E : []), ...(v.ppAlt || []).flatMap(p => answers.map(x => x.replace(st, p.slice(0, -1))))], say: answers[0], row: rowOf(w, 'passatoProssimo', i), dx: { k: 'verb', w, T: 'passatoProssimo', i }, why: (v.ppIrr ? `Irregular participle: ${v.pp}. ` : `Participle: ${v.pp}. `) + (v.auxNote || `It takes ${v.aux}.`) };
  }
  if (kind === 'prep') { const p = v.preps[card.i]; return { mode: 'type', ask: 'Which preposition?', q: p.gap, sub: p.gapEn, answers: [p.p], dx: { k: 'prep', w, p: p.p }, say: p.gap.replace('___', p.p), why: /\(/.test(p.en) ? p.en[0].toUpperCase() + p.en.slice(1) + '.' : `${w.it} ${p.p}: ${p.en}.` }; }
  if (kind === 'conj') {
    const c = LADDER.includes(card.tense) && n % 4 !== 3 && sentence(CTX, w, card.tense, seen, rnd, since); if (c) return formEx(w, card.tense, c);
    const t = card.tense, row = v.conj[t], imp = t === 'imperativo', irr = v.irr[t] || [], P = imp ? IMP : PERS;
    let pool = row.map((_, i) => i).filter(i => !(imp && i === 4) && (!v.third || i === 2 || i === 5)); const bad = pool.filter(i => irr.includes(i)); if (bad.length && n % 4 !== 3) pool = bad;
    const i = pool[n % pool.length], alt = v.alt?.[t]?.[i] || [], pre = t.startsWith('cong') ? (t === 'congPresente' ? 'che ' : 'se / che ') : '';
    return { mode: 'type', ask: TENSE[t][0].toUpperCase() + TENSE[t].slice(1), q: w.it, big: true, sub: `${pre}${P[i]} · ${w.en[0]}`, answers: [row[i], ...alt], siblings: Object.values(v.conj).flat().filter(x => x && x !== row[i]), say: row[i], why: tenseWhy(v, t, i, irr.includes(i), w.it), row: { P: P.slice(0, row.length), row, irr, i, T: t, w }, dx: { k: 'verb', w, T: t, i } };
  }
  if (kind === 'phrase') { const p = card.p; return { mode: 'type', whole: true, ask: 'What would you say?', q: p.en, en: true, sub: `${p.sit || ''}${p.reg && p.reg !== 'neutral' ? ` (${p.reg})` : ''}`.trim(), answers: [p.it], alt: p.also || [], say: p.it, why: p.note || '', dx: { k: 'sentence' } }; }
  if (kind === 'custom') { const u = card.u; return n % 2 ? { mode: 'mean', ask: 'What does it mean?', q: u.it, big: true, say: u.it, means: [u.en], shown: u.it, why: u.note || '' } : { mode: 'type', ask: 'Say it in Italian', q: u.en, en: true, answers: u.it.split(';').map(s => s.trim()), say: u.it.split(';')[0], why: u.note || '' }; }
  if (kind === 'grammar') { // the least-used sentence of the topic, never the last one seen
    const g = card.g, L = playable(g).map(e => ({ e, s: seen[g.id + '#' + e.id] || { n: 0, t: 0 } })), min = Math.min(...L.map(x => x.s.n)), P = L.filter(x => x.s.n === min).sort((a, b) => (a.s.t || 0) - (b.s.t || 0)), pool = min ? P.slice(0, Math.ceil(P.length / 2)) : P; // the longest unseen half
    return grammarExercise(g, pick(pool, rnd).e, rnd);
  }
}
// Listening questions stay in the content but are skipped while audio is off.
export const playable = g => g.ex.filter(e => e.t !== 'listen');
export function grammarExercise(g, e, rnd = Math.random) {
  const base = { dx: { k: 'sentence' }, gkey: g.id + '#' + e.id, answers: e.a, why: e.why, say: e.t === 'gap' || e.t === 'choice' ? e.q.replace(/ \([^)]*\)$/, '').replace('___', e.a[0]).replace("' ", "'") : e.a[0], ask: { gap: 'Fill the gap', en2it: 'Say it in Italian', build: 'Build the sentence', transform: e.task, choice: 'Choose' }[e.t], sub: e.en || '' };
  if (e.t === 'build') { const T = [...e.a[0].split(' '), ...(e.extra || [])].map((x, i) => [i ? x : e.a[0].split(' ')[0].toLowerCase() === x.toLowerCase() ? x[0].toLowerCase() + x.slice(1) : x, rnd()]).sort((a, b) => a[1] - b[1]).map(x => x[0]); return { ...base, mode: 'build', q: e.q, en: true, tiles: T }; }
  if (e.t === 'choice') return { ...base, mode: 'choice', q: e.q, opts: e.opts, enOpts: e.enOpts };
  return { ...base, mode: 'type', q: e.q, en: e.t === 'en2it' };
}
