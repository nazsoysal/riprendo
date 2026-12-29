// Decides what comes next. Pure: takes state, returns choices.
import { recall, DAY } from './srs.js';
export const SHARE = { words: 0.25, forms: 0.33, grammar: 0.25, talk: 0.17 };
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
// Where your vocabulary is: the level new words should come from, separately for understanding and for saying.
// Judged on the first time each word was asked. A right answer speaks for its level and every easier one, a miss for its level and every
// harder one. A level is behind you at 85% of the last 20 such answers, 6 at least. It slips back if the answers do.
export function frontier(cards, log) {
  const first = { mean: new Map(), prod: new Map() }, put = (k, c, ok) => { if (!first[k].has(c.w.id)) first[k].set(c.w.id, { l: LV[c.level], ok }); };
  for (const l of [...log].sort((a, b) => a.t - b.t)) {
    const c = l.r && l.p?.[0] !== 'accents' && cards.get(l.id); if (!c || (c.kind !== 'mean' && c.kind !== 'prod')) continue;
    put(c.kind, c, l.r > 1); if (c.kind === 'prod' && l.r > 1) put('mean', c, true); // saying a word shows you understand it
  }
  // A level is passed on its own words, right and wrong alike, with misses on easier words counted against it. Harder words
  // only speak for a level you've hardly been asked about. Understanding needs a little more, as a guess can be right.
  const rate = R => R.filter(h => h.ok).length / R.length, BAR = { mean: 0.88, prod: 0.85 };
  const at = k => { const H = [...first[k].values()], own = L => H.filter(h => h.l === L); for (let L = 5; L >= 0; L--) { const R = H.filter(h => h.l === L || (h.l < L && !h.ok)).slice(-30); if (own(L).length >= 8 && rate(R) >= BAR[k]) return Math.min(5, L + 1); const up = own(L + 1).slice(-20); if (own(L).length < 8 && up.length >= 8 && rate(up) >= 0.6) return L + 1; } return 0; };
  return { mean: at('mean'), prod: at('prod') };
}
// Words easier than your level that you've never missed, or that the app only assumes you know. A few of each per session
// keep an eye on them; the rest wait, so they don't crowd out words at your level. One miss and a word is reviewed as normal again.
export const SPOT = 3, NEW_WORDS = 4;
export const missedIds = log => new Set(log.filter(l => l.r === 1).map(l => l.id));
// New words in the order they'll be offered: mostly your level, some from the one above, and now and then an easier one as a check.
function lineUp(L, front, want) { // your own cards and words you picked out of a reading go first
  const mine = c => c.kind === 'custom' || (c.kind === 'mean' && !!want[c.w.id]), own = L.filter(mine), W = L.filter(c => !mine(c)), gap = c => LV[c.level] - front[c.kind], up = (a, b) => newOrder(a) - newOrder(b);
  const from = (k, d) => W.filter(c => c.kind === k && gap(c) >= d).sort(up), Q = { m: from('mean', 0), p: from('prod', 0), m1: from('mean', 1), p1: from('prod', 1), low: W.filter(c => gap(c) < 0).sort((a, b) => LV[b.level] - LV[a.level] || up(a, b)) };
  const out = new Set(own), turns = ['m', 'p', 'm', 'p1', 'p', 'm', 'p', 'low', 'm', 'm1', 'p', 'm', 'p', 'low'];
  for (let i = 0, dry = 0; dry < turns.length; i++) { const q = Q[turns[i % turns.length]]; while (q.length && out.has(q[0])) q.shift(); if (q.length) { out.add(q.shift()); dry = 0; } else dry++; }
  return [...out];
}
// front: from frontier(). worn(card): how often even the least-used sentence of a grammar topic has been shown.
export function status(cards, recs, now, { secs = 900, pace = PACE0, lastDay = null, open = null, front = null, slipped = new Set(), want = {}, worn = () => 0, today = {} } = {}) {
  const spot = [], easy = [], ahead = [], due = { words: [], forms: [], grammar: [], talk: [] }, fresh = { words: [], forms: [], grammar: [], talk: [] };
  for (const c of cards.values()) {
    const r = recs.get(c.id);
    if (c.quiet && !r) continue; // forms you only meet if you go looking for them
    if (!r || r.state === 0) {
      if (c.kind === 'prod' && !(recs.get(`w:${c.w.id}:mean`)?.state === 2) && !(front && LV[c.level] < front.mean)) continue; // recognise a word before recalling it
      if (front && c.kind === 'mean' && !want[c.w.id] && recs.get(`w:${c.w.id}:prod`)?.state) continue; // you can already say it
      if (c.cat === 'forms' && c.w && !c.w.verb && LV[c.level] >= 2 && !recs.get(`w:${c.w.id}:mean`)?.state) continue; // meet a harder word before its forms
      if (open && c.w?.verb && c.cat === 'forms' && !open.has(c.w.id)) { // new verb forms come one verb at a time
        // Verbs outside the ladder: just what can't be guessed, once you know the word.
        if (!c.solo || recs.get(`w:${c.w.id}:mean`)?.state !== 2) continue;
      }
      fresh[c.cat].push(c);
    }
    else if (front && front[c.kind] > LV[c.level] && !(c.kind === 'mean' && want[c.w.id]) && (r.seeded || !slipped.has(c.id))) { if (r.due <= now) (r.seeded ? spot : easy).push({ c, r, p: recall(r, now) }); }
    else if (r.due <= now) due[c.cat].push({ c, r, p: recall(r, now) });
    else if (now - r.last > DAY / 2) ahead.push({ c, r, p: recall(r, now) });
  }
  spot.sort((a, b) => LV[b.c.level] - LV[a.c.level] || newOrder(a.c) - newOrder(b.c)); easy.sort((a, b) => a.p - b.p); const few = (L, used = 0) => L.slice(0, Math.max(0, SPOT - used)), assumed = few(spot, today.spot), checks = [...assumed, ...few(easy, today.easy)]; due.words.push(...checks); // today: what earlier sittings already used up
  for (const k in due) { due[k].sort((a, b) => a.p - b.p); fresh[k].sort((a, b) => newOrder(a) - newOrder(b)); }
  if (front) fresh.words = lineUp(fresh.words, front, want);
  // Reading ahead in grammar only helps with sentences you haven't just seen.
  for (const x of ahead) x.worn = x.c.kind === 'grammar' ? worn(x.c) : 0;
  for (let i = ahead.length; i--;) if (ahead[i].worn && now - ahead[i].r.last < 4 * DAY) ahead.splice(i, 1);
  ahead.sort((a, b) => a.worn - b.worn || a.p - b.p);
  const load = Object.keys(due).reduce((s, k) => s + due[k].length * pace[k], 0), dueN = Object.values(due).reduce((s, a) => s + a.length, 0);
  const missed = lastDay == null ? 0 : Math.max(0, Math.floor((now - lastDay) / DAY) - 1);
  const catchUp = load > secs * 1.25 && (missed >= 2 || load > secs * 2);
  // A new card costs about three reviews' time. Quick answers make room for more, and half the new cards are kept for words.
  const newCap = catchUp ? 0 : Math.max(0, Math.floor((secs - load) / (front ? 3 * Math.max(5, Math.min(10, pace.words)) : 30)));
  return { due, fresh, ahead, front, wordsToday: today.words || 0, checkOf: new Map(checks.map(x => [x.c.id, assumed.includes(x) ? 'spot' : 'easy'])), newWords: new Set(front ? fresh.words.map(c => c.id) : []), dueN, load, missed, catchUp, newCap, days: Math.max(1, Math.ceil(load / (secs * 0.85))) };
}
// used: seconds spent per category; done: ids already seen; again: [{id, at}] to repeat this session
export function nextCard(st, { used, secs, pace = PACE0, done, again = [], newUsed = 0, now, last = null, focus = null, share = SHARE }) {
  const total = Object.values(used).reduce((a, b) => a + b, 0), left = secs - total;
  if (left < 6) return null;
  const rep = again.find(a => a.at <= now && a.id !== last); if (rep && left >= 8) return { id: rep.id, again: true };
  const wordsNew = st.front ? st.wordsToday + [...done].filter(id => st.newWords.has(id)).length : 0, wordsCap = st.front && !st.catchUp ? Math.max(st.load > secs * 1.3 ? 1 : NEW_WORDS, Math.ceil(st.newCap / 2)) : 0; // well over a day's reviews waiting: one new word, until it's level
  const topics = Math.max(0, Math.min(3, st.fresh.grammar.length) - [...done].filter(id => id.startsWith('g:')).length); // room kept for grammar within the limit
  const cats = Object.keys(share).map(k => ({ k, gap: share[k] * Math.max(total, 60) - used[k] })).sort((a, b) => b.gap - a.gap);
  for (const freshOk of [false, true]) for (const { k, gap } of cats) {
    if (pace[k] > left + 5) continue;
    // Skip a category that has had its share, unless nothing else is left.
    if (!freshOk && gap < -share[k] * secs * 0.5 && !st.catchUp) continue;
    // Every fourth word is a new one, so reviews of old words never crowd out harder ones. Even a full day of reviews leaves room for a few.
    if (k === 'words' && st.front && !st.catchUp && (newUsed < st.newCap || wordsNew < wordsCap) && [...done].filter(id => /:(mean|prod)$/.test(id)).length % 4 === 3) { const f = freshWord(st, done); if (f) return { id: f.id, fresh: true }; }
    // The verb you're working on takes two of every three turns here; reviews of other forms get the third.
    const d = st.due[k].find(x => !done.has(x.c.id)); if (k === 'forms' && focus && !st.catchUp && left > 40 && (focus.turn % 3 !== 2 || !d)) return { verb: true };
    if (d) return { id: d.c.id };
    if (k === 'words' && st.newCap >= NEW_WORDS && wordsNew < wordsCap ? true : newUsed < st.newCap - (k === 'words' ? 0 : Math.max(0, wordsCap - wordsNew)) - (k === 'grammar' ? 0 : topics)) { const f = k === 'words' && st.front ? freshWord(st, done) : varied(st.fresh[k], done); if (f) return { id: f.id, fresh: true }; }
    // Conversation keeps its share: a couple of new phrases, then ones you've met, however many word reviews are waiting.
    if (k === 'talk' && gap > 0 && !st.catchUp) { const met = [...done].filter(id => id.startsWith('p:')).length, a = st.ahead.find(x => x.c.cat === k && !done.has(x.c.id)), f = varied(st.fresh[k], done); if (f && st.newCap < NEW_WORDS && (met % 3 === 0 || !a)) return { id: f.id, fresh: true }; if (a) return { id: a.c.id, ahead: true }; }
    // So does grammar, even when no topic is due: one you've met, or else a new one, whatever other new cards have used up.
    // On a catch-up day it keeps half its share, with nothing new.
    if (k === 'grammar' && (st.catchUp ? share[k] / 2 * Math.max(total, 60) > used[k] : gap > 0)) { const g = st.ahead.find(x => x.c.cat === k && !done.has(x.c.id)); if (g) return { id: g.c.id, ahead: true }; const f = !st.catchUp && varied(st.fresh[k], done); if (f) return { id: f.id, fresh: true }; }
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
const freshWord = (st, done) => st.fresh.words.find(c => !done.has(c.id) && !sibling(c, done));
export const TRIES = 3; // times one card can come up in a session; after that it waits for tomorrow
const skill = id => id.split(':').slice(2).join(':').replace(/\d+$/, '') || id[0];
// Don't introduce two new skills of the same word in one sitting.
const sibling = (c, done) => c.w && [...done].some(id => id.startsWith('w:' + c.w.id + ':'));
export const learnPace = (pace, k, secs) => ({ ...pace, [k]: Math.round((pace[k] * 0.9 + Math.min(secs, k === 'grammar' ? 180 : 60) * 0.1) * 10) / 10 });
export const plan = (st, secs, pace = PACE0, share = SHARE) => { // minutes per category for the picture on Today
  const have = k => st.due[k].length * pace[k] + Math.min(st.fresh[k].length, st.newCap) * pace[k] + (k === 'grammar' ? st.ahead.filter(x => x.c.cat === k).length * pace[k] : 0), m = {}; let left = secs;
  for (const k in share) { m[k] = Math.min(have(k), share[k] * secs); left -= m[k]; }
  for (const k in share) { const x = Math.min(left, have(k) - m[k]); if (x > 0) { m[k] += x; left -= x; } }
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
