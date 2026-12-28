// Answer checking: separates a missing accent or a slip of the thumb from a real mistake.
const PRON = /^(io|tu|lui|lei|noi|voi|loro) /;
export const norm = s => (s || '').normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.,!?;:"“”«»…()]/g, ' ').replace(/(^| )e'(?= |$)/g, '$1è').replace(/' +/g, "'").replace(/\s+/g, ' ').trim();
export const strip = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function dist(a, b) { // edits, counting a swapped pair as one
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const ART = /^(il |lo |la |l'|i |gli |le |un |uno |una |un')/;
const noArt = s => s.replace(ART, '');
const words = s => s.replace(/'/g, "' ").split(' ').filter(Boolean);
// An h after c or g changes the sound (amici / *amichi), so that is always a mistake.
// known: real Italian forms. Typing a different real word is a mistake, never a typo.
export function grade(input, answers, { known = new Set(), siblings = new Set(), article = false } = {}) {
  const u = norm(input);
  if (!u) return { kind: 'empty', ok: false, answer: answers[0] };
  const list = answers.map(a => ({ a, n: norm(a) }));
  let hit = list.find(x => x.n === u) || list.find(x => x.n.replace(PRON, '') === u.replace(PRON, '') && x.n.includes(' '));
  if (!hit && !/ /.test(list[0].n)) hit = list.find(x => x.n === u.replace(PRON, ''));
  if (!hit && article) hit = list.find(x => !ART.test(x.n) && x.n === noArt(u)); // a synonym listed without its article
  if (hit) return { kind: 'exact', ok: true, answer: hit.a };
  for (const { a, n } of list) if (strip(n) === strip(u)) {
    const uw = words(u), nw = words(n), i = nw.findIndex((w, k) => w !== uw[k]);
    if (uw.length === 1 && siblings.has(uw[i])) return { kind: 'wrong', ok: false, answer: a, note: `The accent changes the word: ${uw[i]} and ${nw[i]} are different forms.` };
    const wrongWay = /[àèéìòù]/.test(uw[i] || '');
    return { kind: 'accent', ok: true, answer: a, note: wrongWay ? `Check the accent: ${nw[i]}.` : `Missing accent: ${nw[i]}.` };
  }
  for (const { a, n } of list) if (/[' ]/.test(n) && n.length > 4 && n.replace(/[' ]/g, '') === u.replace(/[' ]/g, ''))
    return { kind: 'typo', ok: true, answer: a, note: `Watch the apostrophe or spacing: ${a}.` };
  if (article) for (const { a, n } of list) if (ART.test(n) && noArt(n) === noArt(u))
    return ART.test(u) ? { kind: 'article', ok: false, answer: a, note: `Right word, wrong article: ${a}.` } : { kind: 'noarticle', ok: true, answer: a, note: `Learn it with its article: ${a}.` };
  let best = null;
  for (const { a, n } of list) {
    const uw = words(u), nw = words(n);
    if (uw.length !== nw.length) continue;
    const diff = nw.map((w, k) => k).filter(k => nw[k] !== uw[k]);
    if (!best || diff.length < best.diff.length) best = { a, uw, nw, diff };
  }
  if (best && best.diff.length === 1) {
    const x = best.uw[best.diff[0]], w = best.nw[best.diff[0]], sx = strip(x), sw = strip(w), e = dist(sx, sw);
    const real = known.has(x) || siblings.has(x) || sx.replace(/h/g, '') === sw.replace(/h/g, ''), ending = sx.slice(-1) !== sw.slice(-1) || (e && sx.slice(0, -2) === sw.slice(0, -2) && sx.length === sw.length);
    if (!real && !ending && w.length >= 4 && (e === 1 || (e === 2 && w.length >= 9))) {
      const dbl = /(.)\1/.test(sw) !== /(.)\1/.test(sx) && sw.replace(/(.)\1/g, '$1') === sx.replace(/(.)\1/g, '$1');
      return { kind: 'typo', ok: true, answer: best.a, note: dbl ? `Mind the double consonant: ${w}.` : `Small slip: ${w}.` };
    }
  }
  const near = best ? best.a : answers[0];
  return { kind: 'wrong', ok: false, answer: near, diff: best ? best.diff : null };
}
// A meaning typed in English. Each way a word can be put counts, with or without to, the or a note in brackets. Small typing slips pass, unless they make another word's meaning.
const plain = s => strip(norm(s.replace(/\([^)]*\)/g, ' '))).replace(/-/g, ' ').replace(/^(to be|to|the|an?|it means) (?=.)/, '').replace(/ (something|someone|somebody|sth|sb)$/, '').replace(/\s+/g, ' ').trim();
export const senses = en => [...new Set([].concat(en).flatMap(e => [e, ...e.replace(/\([^)]*\)/g, ' ').split(/[,;/]| or /)]).map(plain).filter(Boolean))];
export function means(input, en, others = new Set()) {
  const A = senses(en), U = senses(input || ''); if (!U.length) return { kind: 'empty', ok: false };
  if (U.some(u => A.includes(u))) return { kind: 'exact', ok: true };
  return U.some(u => !others.has(u) && A.some(a => a.length >= 5 && a[0] === u[0] && dist(a, u) <= (a.length >= 9 ? 2 : 1))) ? { kind: 'typo', ok: true } : { kind: 'wrong', ok: false };
}
// What rating to suggest. The learner can always pick another.
export const suggest = (g, secs, fast = 5) => !g.ok ? (g.kind === 'article' ? 2 : 1) : g.kind === 'typo' || g.kind === 'accent' ? 3 : secs <= fast ? 4 : secs > fast * 5 ? 2 : 3;
