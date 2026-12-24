// Decides what comes next. Pure: takes state, returns choices.
import { recall, DAY } from './srs.js';
export const SHARE = { words: 0.28, forms: 0.38, grammar: 0.17, talk: 0.17 };
export const PACE0 = { words: 10, forms: 13, grammar: 60, talk: 20 }; // seconds; grammar counts a set of 3 sentences
const LV = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4, C2: 5 };
const TW = { presente: 0, futuro: 1.2, condizionale: 1, congPresente: 1, imperfetto: 0.6, congImperfetto: 1.8, imperativo: 1.4, passatoRemoto: 2.6 };
// Lower comes first. Useful and irregular before rare and regular.
export function newOrder(c) {
  let s = LV[c.level] + Math.log10((c.rank || 1) + 10) / 2;
  if (c.kind === 'custom') return -5;
  if (c.step != null) return c.step; // grammar and phrases have an order of their own
  if (c.kind === 'use') return s + TW[c.tense === 'passatoProssimo' ? 'imperfetto' : c.tense];
  if (c.cat === 'forms') s += c.irr ? -0.6 : c.fam === 'c-spell' || c.kind === 'prep' ? 0 : 2.5;
  if (c.kind === 'conj') s += TW[c.tense];
  return s;
}
export function status(cards, recs, now, { secs = 900, pace = PACE0, lastDay = null, open = null } = {}) {
  const ahead = [], due = { words: [], forms: [], grammar: [], talk: [] }, fresh = { words: [], forms: [], grammar: [], talk: [] };
  for (const c of cards.values()) {
    const r = recs.get(c.id);
    if (c.quiet && !r) continue; // forms you only meet if you go looking for them
    if (!r || r.state === 0) {
      if (c.kind === 'prod' && !(recs.get(`w:${c.w.id}:mean`)?.state === 2)) continue; // recognise a word before recalling it
      if (c.cat === 'forms' && c.w && !c.w.verb && LV[c.level] >= 2 && !recs.get(`w:${c.w.id}:mean`)?.state) continue; // meet a harder word before its forms
      if (open && c.w?.verb && c.cat === 'forms' && !open.has(c.w.id)) { // new verb forms come one verb at a time
        // Verbs outside the ladder: just what can't be guessed, once you know the word.
        if (!c.solo || recs.get(`w:${c.w.id}:mean`)?.state !== 2) continue;
      }
      fresh[c.cat].push(c);
    }
    else if (r.due <= now) due[c.cat].push({ c, r, p: recall(r, now) });
    else if (now - r.last > DAY / 2) ahead.push({ c, r, p: recall(r, now) });
  }
  for (const k in due) { due[k].sort((a, b) => a.p - b.p); fresh[k].sort((a, b) => newOrder(a) - newOrder(b)); }
  ahead.sort((a, b) => a.p - b.p);
  const load = Object.keys(due).reduce((s, k) => s + due[k].length * pace[k], 0), dueN = Object.values(due).reduce((s, a) => s + a.length, 0);
  const missed = lastDay == null ? 0 : Math.max(0, Math.floor((now - lastDay) / DAY) - 1);
  const catchUp = load > secs * 1.25 && (missed >= 2 || load > secs * 2);
  const newCap = catchUp ? 0 : Math.max(0, Math.floor((secs - load) / 30));
  return { due, fresh, ahead, dueN, load, missed, catchUp, newCap, days: Math.max(1, Math.ceil(load / (secs * 0.85))) };
}
// used: seconds spent per category; done: ids already seen; again: [{id, at}] to repeat this session
export function nextCard(st, { used, secs, pace = PACE0, done, again = [], newUsed = 0, now, last = null, focus = null }) {
  const total = Object.values(used).reduce((a, b) => a + b, 0), left = secs - total;
  if (left < 6) return null;
  const rep = again.find(a => a.at <= now && a.id !== last); if (rep && left >= 8) return { id: rep.id, again: true };
  const cats = Object.keys(SHARE).map(k => ({ k, gap: SHARE[k] * Math.max(total, 60) - used[k] })).sort((a, b) => b.gap - a.gap);
  for (const freshOk of [false, true]) for (const { k, gap } of cats) {
    if (pace[k] > left + 5) continue;
    // Skip a category that has had its share, unless nothing else is left.
    if (!freshOk && gap < -SHARE[k] * secs * 0.5 && !st.catchUp) continue;
    // The verb you're working on takes two of every three turns here; reviews of other forms get the third.
    const d = st.due[k].find(x => !done.has(x.c.id)); if (k === 'forms' && focus && !st.catchUp && left > 40 && (focus.turn % 3 !== 2 || !d)) return { verb: true };
    if (d) return { id: d.c.id };
    if (newUsed < st.newCap) { const f = varied(st.fresh[k], done); if (f) return { id: f.id, fresh: true }; }
    // Grammar has new sentences every time, so it keeps its share even when no topic is due.
    if (k === 'grammar' && gap > 0 && !st.catchUp) { const g = st.ahead.find(x => x.c.cat === k && !done.has(x.c.id)); if (g) return { id: g.c.id, ahead: true }; }
  }
  const late = again.find(a => a.id !== last); if (late && left >= 8) return { id: late.id, again: true };
  // Nothing due and no new cards left: use the time on what is closest to being forgotten.
  const x = st.ahead.find(x => !done.has(x.c.id) && pace[x.c.cat] <= left + 5); return x ? { id: x.c.id, ahead: true } : null;
}
// The next new card, preferring kinds that haven't come up much yet (plurals, auxiliaries, tenses...).
function varied(L, done) {
  const n = {}; for (const id of done) { const k = skill(id); n[k] = (n[k] || 0) + 1; }
  let best = null, bs = Infinity, seen = 0;
  for (const c of L) { if (done.has(c.id) || sibling(c, done)) continue; const s = newOrder(c) + 0.45 * (n[skill(c.id)] || 0); if (s < bs) { bs = s; best = c; } if (++seen > 150) break; }
  return best;
}
const skill = id => id.split(':').slice(2).join(':').replace(/\d+$/, '') || id[0];
// Don't introduce two new skills of the same word in one sitting.
const sibling = (c, done) => c.w && [...done].some(id => id.startsWith('w:' + c.w.id + ':'));
export const learnPace = (pace, k, secs) => ({ ...pace, [k]: Math.round((pace[k] * 0.9 + Math.min(secs, k === 'grammar' ? 180 : 60) * 0.1) * 10) / 10 });
export const plan = (st, secs, pace = PACE0) => { // minutes per category for the picture on Today
  const have = k => st.due[k].length * pace[k] + Math.min(st.fresh[k].length, st.newCap) * pace[k] + (k === 'grammar' ? st.ahead.filter(x => x.c.cat === k).length * pace[k] : 0), m = {}; let left = secs;
  for (const k in SHARE) { m[k] = Math.min(have(k), SHARE[k] * secs); left -= m[k]; }
  for (const k in SHARE) { const x = Math.min(left, have(k) - m[k]); if (x > 0) { m[k] += x; left -= x; } }
  m.forms += Math.max(0, left); // repeats of what you just missed
  return m;
};
export function weakSpots(log, now, min = 3) {
  const S = {};
  for (const l of log) for (const p of l.p || []) {
    const age = (now - l.t) / DAY, wt = Math.pow(0.5, age / 14), s = S[p] ||= { p, n: 0, w: 0, bad: 0, slips: [] };
    s.n++; s.w += wt; if (l.r === 1) { s.bad += wt; if (l.u) s.slips.push([l.u, l.a]); }
  }
  return Object.values(S).map(s => ({ ...s, rate: s.bad / s.w })).filter(s => s.n >= min && s.rate >= 0.15 && !/regular$|^reg$/.test(s.p)).sort((a, b) => b.rate * Math.log(b.n + 1) - a.rate * Math.log(a.n + 1));
}
