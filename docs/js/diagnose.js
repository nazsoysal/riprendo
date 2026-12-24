// Works out what a wrong answer was mixed up with, so the app can explain it. Pure and tested.
import { norm, strip } from './check.js';
import { LADDER, row } from './verbs.js';
export const NAME = { presente: 'present', passatoProssimo: 'passato prossimo', imperfetto: 'imperfetto', futuro: 'future', condizionale: 'conditional', congPresente: 'present subjunctive', congImperfetto: 'imperfect subjunctive', passatoRemoto: 'passato remoto', imperativo: 'imperative' };
const PERS = ['io', 'tu', 'lui / lei', 'noi', 'voi', 'loro'], IMP = ['tu', 'Lei', 'noi', 'voi', 'Loro'];
const PRON = /^(io|tu|lui|lei|noi|voi|loro|che) /, ART = new Set(['il', 'lo', 'la', "l'", 'i', 'gli', 'le', 'un', 'uno', 'una', "un'"]), PREP = new Set(['a', 'di', 'da', 'in', 'con', 'su', 'per', 'tra', 'fra']);
const it = s => `*${s}*`;
// How to build a tense, for this verb: its own class of endings, or what is irregular about it.
export function buildRule(w, T, R) {
  const t = R.tenses[T], v = w.verb; if (T !== 'passatoProssimo' && v.irr[T]?.length && t.irr) return t.irr;
  const k = w.it.slice(-3), b = typeof t.build === 'string' ? t.build : t.build[k] || t.build.ere; const sp = !['presente', 'futuro', 'condizionale', 'congPresente'].includes(T) ? '' : /[cg]are$/.test(w.it) ? R.spelling.h : /[cg]iare$/.test(w.it) ? R.spelling.i : '';
  return b + (v.isc && t.isc ? ' ' + t.isc : '') + (sp && ' ' + sp);
}
export const pairKey = (a, b) => [a, b].sort().join('|');
export const who = (T, i) => T === 'imperativo' ? IMP[i] : PERS[i];
export function makeIndex(C) {
  const verb = new Map(), word = new Map(), put = (M, k, v) => { if (!k) return; k = norm(k); M.has(k) ? M.get(k).push(v) : M.set(k, [v]); };
  for (const w of C.words) {
    put(word, w.it, { w, f: 'base' });
    if (w.noun) { put(word, w.noun.pl, { w, f: 'plural' }); put(word, w.noun.fem, { w, f: 'feminine' }); }
    if (w.adj) w.adj.f.forEach((f, i) => put(word, f, { w, f: 'adj', i }));
    if (w.verb) for (const T of [...LADDER.filter(T => T !== 'passatoProssimo'), 'passatoRemoto', 'imperativo']) (w.verb.conj[T] || []).forEach((f, i) => { put(verb, f, { w, T, i }); (w.verb.alt?.[T]?.[i] || []).forEach(a => put(verb, a, { w, T, i })); });
  }
  return { verb, word, rules: C.rules, reg: C.context?.reg || {}, words: C.words };
}
const END = { presente: { are: ['o', 'i', 'a', 'iamo', 'ate', 'ano'], ere: ['o', 'i', 'e', 'iamo', 'ete', 'ono'], ire: ['o', 'i', 'e', 'iamo', 'ite', 'ono'] }, imperfetto: { are: ['avo', 'avi', 'ava', 'avamo', 'avate', 'avano'], ere: ['evo', 'evi', 'eva', 'evamo', 'evate', 'evano'], ire: ['ivo', 'ivi', 'iva', 'ivamo', 'ivate', 'ivano'] }, congPresente: { are: ['i', 'i', 'i', 'iamo', 'iate', 'ino'], ere: ['a', 'a', 'a', 'iamo', 'iate', 'ano'] }, congImperfetto: { are: ['assi', 'assi', 'asse', 'assimo', 'aste', 'assero'], ere: ['essi', 'essi', 'esse', 'essimo', 'este', 'essero'], ire: ['issi', 'issi', 'isse', 'issimo', 'iste', 'issero'] } };
export function tenseMix(T, T2, D) {
  const R = D.rules, k = pairKey(T, T2);
  return R.pairs[k] || `${R.tenses[T2]?.use || ''} ${R.tenses[T]?.use || ''}`.trim();
}
const cap = s => s[0].toUpperCase() + s.slice(1), the = T => `the ${NAME[T]}`;
// What did they write instead of this verb form?
export function verbMix(w, T, i, input, D, answer) {
  const u = norm(input).replace(PRON, ''), R = D.rules, right = answer || row(w, T).row[i], build = buildRule(w, T, R);
  if (!u) return null;
  if (T === 'passatoProssimo') return ppMix(w, i, u, D, right);
  if (u === w.it) return { what: `${it(u)} is the infinitive. The sentence needs a form that shows who and when: ${it(right)}.`, rule: build, mix: 'infinitive' };
  const H = (D.verb.get(u) || []).filter(h => h.w === w);
  if (H.length) {
    const same = H.filter(h => h.T === T);
    if (same.length) return { what: `Right tense, wrong person. ${it(u)} is the ${it(who(T, same[0].i))} form. Here the subject is ${it(who(T, i))}: ${it(right)}.`, rule: build, mix: 'person:' + T, cell: same[0].i };
    const h = H.find(h => h.i === i && LADDER.includes(h.T)) || H.find(h => LADDER.includes(h.T)) || H[0], other = h.T !== 'imperativo' && !H.some(x => x.i === i);
    return { what: `You mixed up two tenses. ${it(u)} is ${the(h.T)}${other ? ` (and the ${it(who(h.T, h.i))} form)` : ''}. This needs ${the(T)}: ${it(right)}.`, rule: tenseMix(T, h.T, D), mix: `t:${T}>${h.T}`, T2: h.T, cell2: h.i };
  }
  const first = u.split(' ')[0]; if (/ /.test(u) && [...D.verb.get(first) || []].some(h => /^(avere|essere)$/.test(h.w.it))) return { what: `${it(u)} is the passato prossimo or another tense with an auxiliary. This needs ${the(T)}, one word: ${it(right)}.`, rule: tenseMix(T, 'passatoProssimo', D), mix: `t:${T}>passatoProssimo`, T2: 'passatoProssimo', cell2: i };
  if (norm(D.reg[w.id]?.[T]?.[i] || '') === u) return { what: `${it(u)} is what a regular verb would do, but ${it(w.it)} is irregular here: ${it(right)}.`, rule: null, why: true, mix: 'regular:' + T };
  if (w.verb.isc && right.replace('isc', '') === u) return { what: `The ending is right, but ${it(w.it)} adds ${it('-isc-')} before it: ${it(right)}.`, rule: `Verbs like ${it('capire')} and ${it('finire')} add ${it('-isc-')} everywhere except ${it('noi')} and ${it('voi')}.`, mix: 'isc' };
  const O = D.verb.get(u); if (O) { const h = O.find(h => h.T === T && h.i === i) || O[0]; return { what: `${it(u)} comes from a different verb, ${it(h.w.it)} (${h.w.en[0]}). From ${it(w.it)} it is ${it(right)}.`, rule: null, why: true, mix: `w:${w.it}>${h.w.it}` }; }
  const kl = w.it.slice(-3), st = w.it.slice(0, -3), mine = T === 'congPresente' && kl === 'ire' ? 'ere' : kl;
  for (const k in END[T] || {}) if (k !== mine && END[T][k][i] !== END[T][mine]?.[i] && u === st + END[T][k][i]) return { what: `You used the ending for ${it('-' + k)} verbs. ${it(w.it)} is an ${it('-' + kl)} verb: ${it(right)}.`, rule: build, mix: 'class:' + T };
  const n = [...right].findIndex((c, j) => c !== u[j]); // how much of the start is right
  if (n > 2 && n >= right.length - 5) return { what: `The start is right, but the ending for ${it(who(T, i))} here is ${it('-' + right.slice(n))}: ${it(right)}.`, rule: build, mix: 'ending:' + T };
  return { what: `${it(u)} isn't a form of ${it(w.it)}. For ${it(who(T, i))}, ${the(T)} is ${it(right)}.`, rule: build, why: true, mix: 'form:' + T };
}
const AUXT = { imperfetto: 'the trapassato prossimo (had done)', futuro: 'the future perfect (will have done)', condizionale: 'the past conditional (would have done)', congPresente: 'the past subjunctive', congImperfetto: 'the pluperfect subjunctive' };
function ppMix(w, i, u, D, right) {
  const v = w.verb, R = D.rules, [ra, rp] = norm(right).split(' '), P = u.split(' '), st = v.pp.slice(0, -1), T = 'passatoProssimo', re = new RegExp(`^${st}[oaie]$`);
  if (P.length === 1) {
    if (re.test(u)) return { what: `You left out the auxiliary. The passato prossimo has two parts: ${it(right)}.`, rule: R.tenses[T].build, mix: 'aux-missing' };
    if (u === w.it) return { what: `${it(u)} is the infinitive. This needs two parts, an auxiliary and a participle: ${it(right)}.`, rule: R.tenses[T].build, mix: 'infinitive' };
    const H = (D.verb.get(u) || []).filter(h => h.w === w), h = H.find(h => h.i === i) || H[0];
    if (h) return { what: `You mixed up two tenses. ${it(u)} is ${the(h.T)}. This needs the passato prossimo: ${it(right)}.`, rule: tenseMix(T, h.T, D), mix: `t:${T}>${h.T}`, T2: h.T, cell2: h.i };
    return { what: `This needs two parts, an auxiliary and a participle: ${it(right)}.`, rule: R.tenses[T].build, mix: 'aux-missing' };
  }
  const [a, p] = [P[0], P.at(-1)], want = (D.verb.get(ra) || []).find(h => /^(avere|essere)$/.test(h.w.it)), A = (D.verb.get(a) || []).filter(h => /^(avere|essere)$/.test(h.w.it)), h = A.find(h => h.T === 'presente' && h.i === i) || A.find(h => h.T === 'presente') || A[0];
  if (h && want && h.w !== want.w) return { what: `Wrong auxiliary. Here ${it(w.it)} takes ${it(want.w.it)}, not ${it(h.w.it)}: ${it(right)}.`, rule: v.auxNote || R.aux[want.w.it], mix: 'aux' };
  if (h && h.T !== 'presente' && AUXT[h.T]) return { what: `${it(u)} is ${AUXT[h.T]}. The passato prossimo uses the present of ${it(h.w.it)}: ${it(right)}.`, rule: R.tenses[T].use, mix: 'aux-tense' };
  if (p === norm(D.reg[w.id]?.pp || '')) return { what: `${it(p)} is what a regular verb would do, but the participle of ${it(w.it)} is irregular: ${it(v.pp)}.`, rule: null, mix: 'regular:pp' };
  if (h && re.test(p) && p !== rp && a === ra) return { what: want?.w.it === 'essere' ? `The participle has to match the subject: ${it(right)}.` : `The ending of the participle should be ${it(rp)} here.`, rule: want?.w.it === 'essere' ? R.aux.essere : `With ${it('avere')} the participle stays in ${it('-o')}, unless ${it('lo, la, li, le')} comes before it.`, mix: 'agree' };
  if (h && a !== ra && re.test(p)) return { what: `Right participle, wrong person. ${it(a)} goes with ${it(PERS[h.i])}; here the subject is ${it(PERS[i])}: ${it(right)}.`, rule: R.tenses[T].build, mix: 'person:' + T, cell: h.i };
  if (!h) return { what: `${it(a)} isn't the auxiliary this needs: ${it(right)}.`, rule: R.tenses[T].build, mix: 'aux' };
  return { what: `The auxiliary is right. The participle of ${it(w.it)} is ${it(v.pp)}.`, rule: null, why: true, mix: 'participle' };
}
const artOf = s => { const m = s.match(/^(l'|un'|\S+ )/); return m && ART.has(m[0].trim()) ? m[0].trim() : ''; }, bare = s => { const a = artOf(s); return a ? s.slice(a.length).trim() : s; };
function artRule(noun, w, plural) {
  const n = w?.noun, s = norm(noun);
  const how = /^(s[^aeiouàèéìòùh]|sh|z|ps|pn|gn|x|y|i[aeou])/.test(s) ? 'starts with s + consonant, z, gn, ps or y, so the masculine article is ' + it(plural ? 'gli' : 'lo') : /^[aeiouàèéìòùh]/.test(s) ? 'starts with a vowel, so ' + (plural ? `the masculine article is ${it('gli')}` : `the article shortens to ${it("l'")}`) : `starts with an ordinary consonant, so the masculine article is ${it(plural ? 'i' : 'il')}`;
  const f = n && (plural ? n.plG : n.g) === 'f'; return f ? `${it(noun)} is feminine${plural ? ' plural, so it takes ' + it('le') : ''}.` : `${it(noun)} ${how}.`;
}
function nounMix(w, input, D, answer) {
  const u = norm(input), n = w.noun, a = norm(answer), ub = bare(u), ab = bare(a), ua = artOf(u), aa = artOf(a);
  if (ub === ab && ua !== aa) return { what: `Right plural, wrong article: ${it(answer)}.`, rule: artRule(ab, w, true), mix: 'article' };
  if (n.double?.some(d => d.it === ub)) { const d = n.double.find(d => d.it === ub), o = n.double.find(d => d.it === ab); return { what: `You chose the other plural. ${it(d.it)}: ${d.en}. ${it(o.it)}: ${o.en}.`, rule: null, mix: 'double' }; }
  if (ub === norm(w.it)) return { what: `That is still the singular. The plural is ${it(answer)}.`, rule: null, why: true, mix: 'number' };
  const reg = /a$/.test(w.it) && n.g === 'f' ? w.it.slice(0, -1) + 'e' : w.it.slice(0, -1) + 'i';
  if (ub === norm(reg) || ub === norm(w.it.slice(0, -1) + 'e') || ub === norm(w.it.slice(0, -1) + 'hi')) return { what: n.pat.includes('pl-invariable') ? `You changed the ending, but ${it(w.it)} stays the same in the plural.` : `You used an ending that fits other nouns. For ${it(w.it)} it is ${it(answer)}.`, rule: null, why: true, mix: 'plural' };
  return null;
}
const ADJ = ['masculine singular', 'feminine singular', 'masculine plural', 'feminine plural'];
function adjMix(w, input, answer) {
  const u = norm(input), F = w.adj.f, i = F.findIndex(f => norm(f) === u), j = F.findIndex(f => norm(f) === norm(answer));
  return i < 0 || j < 0 ? null : { what: `${it(F[i])} is the ${ADJ[i]}. The noun here is ${ADJ[j]}, so it is ${it(F[j])}.`, rule: null, why: true, mix: 'agree' };
}
function wordMix(w, input, D, answer) {
  const u = norm(input), H = D.word.get(u) || D.word.get(bare(u)) || [];
  const own = H.find(h => h.w === w); if (own) return { what: `Right word, wrong form. This needs ${it(answer)}.`, rule: null, why: true, mix: 'agree' };
  const h = H[0] || (D.verb.get(u) || [])[0]; if (!h || h.w === w) return null;
  const c = (w.confuse || []).find(c => norm(c[0]) === norm(h.w.it)) || (h.w.confuse || []).find(c => norm(c[0]) === norm(w.it));
  return { what: `You wrote a different word. ${it(h.w.it)} means "${h.w.en[0]}"; "${w.en[0]}" is ${it(w.it)}.`, rule: c ? c[1] + '.' : null, why: true, mix: `w:${w.it}>${h.w.it}` };
}
// Grammar sentences: find the word that differs and explain it if we can.
function sentenceMix(input, answer, D) {
  const cut = s => norm(s).replace(/'/g, "' ").split(' ').filter(Boolean), U = cut(input), A = cut(answer);
  if (U.length !== A.length) {
    const [L, S, more] = U.length > A.length ? [U, A, 1] : [A, U, 0]; if (L.length - S.length > 1) return null;
    const j = S.findIndex((x, k) => x !== L[k]), k = j < 0 ? L.length - 1 : j; if (S.slice(k).join() !== L.slice(k + 1).join()) return null;
    return { what: more ? `There is one word too many: ${it(L[k])}.` : `One word is missing: ${it(L[k])}.`, rule: null, why: true, mix: more ? 'extra' : 'missing' };
  }
  const d = A.map((_, k) => k).filter(k => A[k] !== U[k]); if (!d.length || d.length > 2) return null; const u = U[d[0]], a = A[d[0]];
  if (d.length === 1) {
    const Ha = D.verb.get(a) || [], Hu = D.verb.get(u) || [];
    for (const h of Ha) { const same = Hu.filter(x => x.w === h.w); if (same.length && !same.some(x => x.T === h.T && x.i === h.i)) { const m = verbMix(h.w, h.T, h.i, u, D, a); return m && { ...m, w: h.w, T: h.T, i: h.i, why: true }; } }
    if (ART.has(u) && ART.has(a)) { const n = A[d[0] + 1] || '', H = D.word.get(n)?.find(h => h.w.noun); return { what: `Wrong article: ${it(a + (a.endsWith("'") ? '' : ' ') + n)}.`, rule: n ? artRule(n, H?.w, H?.f === 'plural' || ['i', 'gli', 'le'].includes(a)) : null, why: true, mix: 'article' }; }
    if (PREP.has(u) && PREP.has(a)) return { what: `Wrong preposition: ${it(a)}, not ${it(u)}.`, rule: null, why: true, mix: 'prep' };
  }
  return null;
}
// x: the exercise, g: the graded answer. Returns { what, rule, why, mix, ... } or null.
export function explain(x, g, D) {
  if (!x?.dx || g.ok || !g.val || !norm(g.val)) return null; const d = x.dx, w = d.w;
  if (d.k === 'when') { const T2 = Object.keys(NAME).find(k => norm(NAME[k]) === norm(g.val)); return T2 && { what: `${cap(NAME[T2])} doesn't fit here. ${x.cue}`, rule: tenseMix(d.T, T2, D), mix: `t:${d.T}>${T2}`, T2, w, T: d.T, i: d.i, cell2: d.i }; }
  if (d.k === 'verb') { const m = verbMix(w, d.T, d.i, g.val, D, g.answer); return m && { ...m, w, T: d.T, i: d.i, cue: m.T2 ? x.cue : null }; }
  if (d.k === 'aux') return { what: `${it(w.it)} takes ${w.verb.aux === 'both' ? 'either one' : it(w.verb.aux)}, not ${it(g.val)}.`, rule: w.verb.auxNote || D.rules.aux[w.verb.aux], mix: 'aux' };
  if (d.k === 'prep') { const u = norm(g.val), p = d.p; return { what: PREP.has(u) ? `You used ${it(u)}, but ${it(w.it)} goes with ${it(p)} here.` : `${it(w.it)} needs a preposition here: ${it(p)}.`, rule: D.rules.preps[p] || null, why: true, mix: 'prep' }; }
  if (d.k === 'plural') return nounMix(w, g.val, D, g.answer);
  if (d.k === 'art') return { what: `${it(g.val)} doesn't go with ${it(d.f)}.`, rule: artRule(d.f, w, d.pl), mix: 'article' };
  if (d.k === 'adj') return adjMix(w, g.val, g.answer);
  if (d.k === 'word') return wordMix(w, g.val, D, g.answer);
  if (d.k === 'mean') { const o = D.words.find(o => o !== w && norm(o.en[0]) === norm(g.val)); return o && { what: `"${o.en[0]}" is ${it(o.it)}. ${it(w.it)} means "${w.en.join('; ')}".`, rule: null, why: true, mix: `w:${w.it}>${o.it}` }; }
  if (d.k === 'sentence') return sentenceMix(g.val, g.answer, D);
  return null;
}
// The pairs you mix up most, from the review history.
export function mixUps(log, now, min = 2) {
  const M = {};
  for (const l of log) if (l.m?.startsWith('t:') || l.m?.startsWith('w:')) { if (now - l.t > 45 * 864e5) continue; const k = l.m.slice(0, 2) + l.m.slice(2).split('>').sort().join('|'), o = M[k] ||= { k, n: 0, last: 0 }; o.n++; o.last = Math.max(o.last, l.t); }
  return Object.values(M).filter(o => o.n >= min).sort((a, b) => b.n - a.n || b.last - a.last);
}

// Another tense often makes good Italian in the same sentence, and only the English decides. An answer like that is not a mistake.
// Returns { T, right } for the tense used: right = it fits the English as well. Null if the answer simply doesn't work.
export function alsoFits(x, val) {
  const d = x.dx; if (!x.also || !d) return null;
  for (const T of Object.keys(x.also)) {
    if (d.k === 'when') { if (norm(NAME[T]) !== norm(val)) continue; }
    else { const r = row(d.w, T), F = [r.row[d.i], ...r.alt[d.i]].map(f => strip(norm(f))); if (!F.includes(strip(norm(val)).replace(/^(io|tu|lui|lei|noi|voi|loro) /, ''))) continue; }
    return { T, right: x.also[T] === '=' };
  }
  return null;
}
// What to say before the free second try. It never names the tense wanted, unless your answer was right as it stood.
export const alsoSays = (x, val, f) => {
  const you = x.dx.k === 'when' ? `The ${NAME[f.T]}` : `*${norm(val)}*`;
  return f.right ? `${you} is right here too. This question is practising the ${NAME[x.dx.T]}, so give that one a go.` : `${you} makes good Italian here, but it doesn't match the English. Look at the English again. This doesn't count as a miss.`;
};
// Misses recorded before the app knew this: was the answer in this log entry good Italian after all?
export function unfair(l, w, T, ctx) {
  if (l.r !== 1 || !l.u) return false;
  return (ctx.verbs[w.id]?.[T] || []).some(s => { if (!s.also) return false; const when = l.id.includes(':use:'); return (when || norm(s.f) === norm(l.a)) && !!alsoFits({ also: s.also, dx: { k: when ? 'when' : 'verb', w, T, i: s.i } }, l.u) && (!when || (ctx.verbs[w.id][T].every(o => o.also?.[Object.keys(NAME).find(k => norm(NAME[k]) === norm(l.u))]))); });
}
