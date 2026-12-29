import { buildCards, exercise, grammarExercise, playable, knownForms, patternName, withArticle, examples, whenEx, formEx, tableEx, TENSE, LEVELS } from './cards.js';
import * as VB from './verbs.js';
import { makeIndex, explain, mixUps, tenseMix, buildRule, unfair, NAME } from './diagnose.js';
import { skill, wordStep, floorOf, STEPS } from './level.js';
import { review, fresh, seeded, DAY } from './srs.js';
import { status, nextCard, frontier, missedIds, TRIES, learnPace, plan, weakSpots, PACE0 } from './session.js';
import * as P from './placement.js';
import * as store from './store.js';
import { run, esc, mixed, compare, strip15 } from './runner.js';
import { inlay, swatch, KIND } from './inlay.js';
import { strip as unaccent, senses, norm } from './check.js';
import { slips as findSlips, mark, unpack } from './slips.js';
import * as N from './standing.js';
import * as DP from './deeper.js';
import * as DG from './diagnostic.js';
export const VERSION = '0.11.1';
const $ = s => document.querySelector(s), app = $('#app'), S = store.state, K = S.kv; let C, D, cards, known, busy = false, page = 'today';
const kv = k => S.kv[k], today = (t = Date.now()) => { const d = new Date(t - 4 * 36e5); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }; // the day turns over at 4 am
const secsGoal = () => (kv('minutes') || 15) * 60, pace = () => ({ ...PACE0, ...(kv('pace') || {}) }), day = () => { const d = kv('day'); return d?.date === today() ? d : { date: today(), used: { words: 0, forms: 0, grammar: 0, talk: 0 }, newUsed: 0, goal: secsGoal() }; };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0), min = s => Math.round(s / 60);
const lastDay = () => { const L = S.log; return L.length ? L[L.length - 1].t : null; };
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches, isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const stat = () => status(cards, S.cards, Date.now(), { secs: secsGoal(), pace: pace(), lastDay: lastDay(), open: VB.opened(vst(), focusVerb()), today: { words: day().newWords, easy: day().easy, spot: day().spot }, front: frontier(cards, S.log), slipped: missedIds(S.log), want: kv('want') || {}, worn: c => Math.min(...playable(c.g).map(e => seenG()[c.g.id + '#' + e.id]?.n || 0)) });
const rebuild = () => { cards = buildCards(C, S.custom); known = knownForms(C); D = makeIndex(C); };
const why = (x, g) => explain(x, g, D), cap = s => s[0].toUpperCase() + s.slice(1);
const vst = () => S.kv.verbs ||= {}, allVerbs = () => C.words.filter(w => C.context.verbs[w.id]).sort((a, b) => a.rank - b.rank), focusVerb = () => VB.focus(allVerbs(), vst(), kv('focus')), chk = () => S.kv.vcheck ||= { hist: [] }, checking = () => !chk().done;
// Level: worked out from how long each skill should last. The number you reached stays; the chart shows ups and downs.
const iso = (t = Date.now()) => { const d = new Date(t - 4 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function snap() { const s = skill(cards, S.cards), was = kv('best') || 1, now = Math.max(was, s.level); store.set('hist', { ...(kv('hist') || {}), [iso()]: Math.round(s.points * 10) / 10 }); if (now !== kv('best')) store.set('best', now); return { ...s, was, now }; }
function toast(msg, act, fn, ms = 6000) { const t = document.createElement('div'); t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button>${esc(act)}</button>` : ''}`; if (act) t.querySelector('button').onclick = () => { t.remove(); fn(); }; $('#toast').replaceChildren(t); if (ms) setTimeout(() => t.remove(), ms); }

/* ---------- pages ---------- */
const TI = { today: `<path class="a" d="M3 12a9 9 0 0 1 18 0z"/><path d="M3 14h18v2H3z"/>`, practice: `<path class="a" d="M3 21L21 3v18z"/><path d="M3 3h8v8H3z"/>`, library: `<path class="a" d="M3 3h9a9 9 0 0 1-9 9z"/><path d="M21 21h-9a9 9 0 0 1 9-9z"/>`, verbs: `<path class="a" d="M3 3h8v5H3zM13 10h8v5h-8zM3 17h8v4H3z"/><path d="M13 3h8v5h-8zM3 10h8v5H3zM13 17h8v4h-8z"/>`, progress: `<path class="a" d="M15 3h6v18h-6z"/><path d="M3 14h4v7H3zM9 9h4v12H9z"/>`, settings: `<circle class="a" cx="8" cy="8" r="5"/><circle cx="16" cy="17" r="4"/>` };
const tabs = () => `<nav class="tabs">${Object.entries({ today: 'Today', verbs: 'Verbs', library: 'Words', practice: 'Practice', progress: 'Progress' }).map(([k, n]) => `<button data-go="${k}" ${page === k || (k === 'progress' && page === 'settings') ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${TI[k]}</svg>${n}</button>`).join('')}</nav>`;
const show = html => { EV = null; app.onclick = null; app.onpointerdown = null; app.innerHTML = html + tabs(); scrollTo(0, 0); app.onclick = route; };
const go = (p, arg) => { page = p; ({ today: Today, verbs: Verbs, practice: Practice, library: Library, progress: Progress, settings: Settings })[p](arg); };
function Today() {
  page = 'today'; const st = stat(), d = day(), goal = secsGoal(), done = sum(d.used), left = Math.max(0, goal - done), m = plan(st, goal, pace(), mixNow()), fin = left < 30, shown = fin ? d.used : Object.fromEntries(Object.keys(m).map(k => [k, d.used[k] + m[k] * left / goal])); // what you did, plus what's still to come
  const seed = [...today()].reduce((a, c) => a * 31 + c.charCodeAt(0) & 0xffff, 7), placed = kv('placed'), G = min(goal);
  const head = !placed ? 'Find out what you still know' : fin ? 'Done for today' : st.catchUp ? `Welcome back. Just ${G} minutes` : done > 30 ? `${Math.max(1, min(left))} minutes to go` : `Your ${G} minutes are ready`;
  const reviews = S.log.length, since = kv('backupAt') || kv('since') || Date.now(), stale = reviews >= 40 && Date.now() - since > 7 * DAY && !(kv('snooze') > Date.now());
  const note = isIOS && !standalone() ? `<div class="note"><span>Add this to your Home Screen first: tap Share, then Add to Home Screen. Progress made in Safari doesn't move across.</span></div>` : stale ? `<div class="note"><span>${kv('backupAt') ? 'Your last backup is over a week old.' : 'You have no backup yet.'}</span><button class="link" data-act="export">Back up</button></div>` : st.catchUp && placed && !fin ? `<div class="note"><span>${st.dueN} reviews are waiting. You'll see the most urgent first, with nothing new, and be level in about ${st.days} days.</span></div>` : '';
  const fv = focusVerb(), at = `<button class="at" data-go="${fv ? 'verbs' : 'progress'}"><b>Level ${kv('best') || 1}</b>${checking() ? '<span>Finding your verb level</span>' : fv ? `<span>Next gap: <span lang="it">${esc(fv.it)}</span>, ${NAME[gap(fv)]}</span>` : '<span>No gaps in your verbs</span>'}</button>`;
  show(`<main class="today"><p class="date" lang="it">${new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${head}</h1>${placed ? at : ''}<div class="inlay">${inlay(shown, done / 60 * 15 / G, seed)}</div>
  <div class="key">${Object.keys(KIND).map(k => `<span><i>${swatch(k)}</i>${KIND[k][0]}<b>${min(shown[k])} min</b></span>`).join('')}</div>${note}
  ${placed && !kv('found') && !fin ? `<button class="link center" data-act="placement">${kv('dx') ? 'Carry on with the new check' : 'Take the new, deeper check (12 min)'}</button>` : ''}${!placed ? `<button class="btn" data-act="placement">${kv('dx') ? 'Carry on with the check' : 'Start the check'}</button><p class="muted center small" style="margin-top:10px">About 12 minutes, in six short parts. Stop whenever you like: it picks up where you left off.</p><button class="link center" data-act="skip">Skip it and start today's session</button>` : `<button class="btn ${fin ? 'quiet' : ''}" data-act="session">${fin ? 'Five more minutes' : done > 30 ? 'Continue' : 'Start'}</button>${fin && mySlips().due.length ? `<button class="link center" data-act="fix">Fix your slips</button>` : ''}`}</main>`);
}
// How today's time is divided: by what's solid, and by what the starting check found.
const mixNow = () => DP.shares({ solid: VB.profile(chk().hist).solid, done: allVerbs().filter(w => VB.isDone(vst(), w.id)).length, lv: kv('found')?.lv });
// Misses per grammar topic since its lesson was last read. Two, and the lesson comes back.
const missed = (id, ok, g) => { if (id) store.set('gmiss', DP.miss(kv('gmiss') || {}, id, ok, Date.now(), g?.val && !ok ? [g.val, g.answer] : null)); return !ok && DP.due(kv('gmiss') || {}, id); }, owed = id => DP.due(kv('gmiss') || {}, id);
function lessonFor(id) { // the lesson, with your own slips above it if that's why it's back
  const g = C.grammar.find(x => x.id === id), m = (kv('gmiss') || {})[id], back = owed(id); store.set('gmiss', DP.read(kv('gmiss') || {}, id, Date.now()));
  return (back ? `<div class="again"><p>You've missed ${m.n === 2 ? 'two' : m.n} of these, so here's the lesson again.</p>${(m.u || []).map(u => `<p><s lang="it">${esc(u[0])}</s> <span lang="it">${esc(u[1])}</span></p>`).join('')}</div>` : '') + lessonHtml(g);
}
// The lesson again, then one sentence to try it on.
const relearn = id => { const c = cards.get('g:' + id); return { card: c, ex: exercise(c, 0, Math.random, seenG()), lesson: lessonFor(id), last: false, extra: true, ref: () => lessonHtml(c.g) }; };
const mySlips = () => findSlips(S.log, kv('fixed') || {}, Date.now());
function slipRow() { const s = mySlips(), n = s.due.length; return `<h2>Your slips</h2>${n ? `<button class="row" data-act="fix"><span>Fix ${n === 1 ? 'one of your own answers' : `${Math.min(n, 10)} of your own answers`}<br><span class="small muted">Latest: <s lang="it">${esc(s.due[0].u)}</s></span></span><span class="r">${n} to fix</span></button>` : `<p class="muted">${s.later.length ? `${s.later.length} fixed once. ${s.later.length === 1 ? 'It comes' : 'They come'} back tomorrow to make sure.` : 'Answers you type wrong are kept here with their sentence, until you’ve put them right on two separate days.'}</p>`}`; }
const mixLabel = k => { const [a, b] = k.slice(2).split('|'); return k[0] === 't' ? `${cap(NAME[a])} and ${NAME[b]}` : `*${a}* and *${b}*`; };
function Practice() {
  page = 'practice'; const W = weakSpots(S.log, Date.now()).slice(0, 12), M = mixUps(S.log, Date.now()).slice(0, 8);
  show(`<main class="page"><h1>Practice</h1><div class="tools">${[['chats', 'Conversations', 'talk'], ['reads', 'Short readings', 'words'], ['texts', 'Verbs in a text', 'grammar'], ['say', 'Whole sentences', 'talk'], ['which', 'Which tense?', 'forms'], ['forms', 'Forms trainer', 'words'], ['speak', 'Everyday phrases', 'talk'], ['build', 'Build sentences', 'grammar']].map(([k, n, c]) => `<button class="tool" data-act="${k}"><span style="width:38px;height:38px">${swatch(c)}</span>${n}</button>`).join('')}</div>
  ${slipRow()}<h2>What you mix up</h2>${M.length ? `<div class="list">${M.map(m => `<button class="row" data-mix="${esc(m.k)}"><span>${mixed(mixLabel(m.k))}</span><span class="r">${m.n} times</span></button>`).join('')}</div>` : `<p class="muted">Nothing yet. When you use one tense or word in place of another more than once, the pair shows up here with the difference explained.</p>`}
  <h2>Weak spots</h2>${W.length ? `<div class="list">${W.map(w => `<button class="row" data-weak="${w.p}"><span>${esc(patternName(w.p, C))}<br><span class="small muted">${w.slips.length ? 'Last slip: ' + esc(w.slips.at(-1)[0]) + ' for ' + esc(w.slips.at(-1)[1]) : `${w.n} tries`}</span></span><span class="r">${Math.round(w.rate * 100)}% missed</span></button>`).join('')}</div>` : `<p class="muted">Nothing stands out yet. Patterns you miss more than once will be grouped here, each with its own drill.</p>`}
  <h2>Phrases</h2><button class="row" data-act="phrases"><span>Browse all ${C.phrases.length} phrases</span><span class="r">by situation</span></button>
  <h2>Grammar</h2><div id="gram">${grammarList()}</div></main>`);
}
// Sixty-odd topics, one level at a time.
let glev = null, pcat = null;
let EV = null; // evidence, worked out once per page
const stateOf = c => N.stateOf(c, EV ||= N.evidence(S.log), S.cards, Date.now()), topicState = g => N.STATES[stateOf(cards.get('g:' + g.id))];
function grammarList() {
  glev ||= LEVELS.find(l => C.grammar.some(g => g.level === l && l > 'A2' && topicState(g) !== 'Known')) || 'B1';
  return `<div class="chips" style="margin:4px 0 14px">${LEVELS.filter(l => C.grammar.some(g => g.level === l)).map(l => `<button class="chip" data-glev="${l}" aria-pressed="${l === glev}">${l}</button>`).join('')}</div><div class="list">${C.grammar.filter(g => g.level === glev).sort((a, b) => a.order - b.order).map(g => `<button class="row" data-topic="${g.id}"><span>${esc(g.title)}<br><span lang="it" class="muted" style="font-size:19px">${esc(g.it)}</span></span><span class="r">${topicState(g)}</span></button>`).join('')}</div>`;
}
function Phrases() {
  const K = [...new Set(C.phrases.map(p => p.cat))].sort(), n = k => C.phrases.filter(p => p.cat === k).length;
  show(`<main class="page"><button class="back" data-go="practice">‹ Practice</button><h1>Phrases</h1><div class="list">${K.map(k => `<button class="row" data-pcat="${esc(k)}"><span>${esc(k)}</span><span class="r">${n(k)}</span></button>`).join('')}</div></main>`);
}
function PhraseSet(k) {
  pcat = k; show(`<main class="page"><button class="back" data-act="phrases">‹ Phrases</button><h1>${esc(k)}</h1><div class="list">${C.phrases.filter(p => p.cat === k).map(p => `<div class="row"><span><span lang="it">${esc(p.it)}</span><br><span class="muted">${esc(p.en)}</span>${p.note ? `<br><span class="small muted">${mixed(p.note)}</span>` : ''}</span><span class="r">${p.reg}</span></div>`).join('')}</div><p style="height:18px"></p><button class="btn" data-act="sayCat">Practise these</button></main>`);
}
// ---- Verbs: one at a time ----
const gap = w => VB.LADDER.find(T => !VB.got(VB.get(vst(), w.id, T))), about = () => { const p = VB.profile(chk().hist); return p.patchy ? `patchy, ${p.solid} of 7 tenses solid` : p.top === 'B2' ? 'B2 or above' : p.top ? `about ${p.top}` : 'just starting'; };
const found = () => `<p class="q" style="font-size:32px">Your verbs: ${about()}</p><p class="sub" style="margin-bottom:14px">${(() => { const L = allVerbs(), n = L.filter(w => VB.isDone(vst(), w.id)).length, f = focusVerb(), k = L.reduce((s, w) => s + VB.count(vst(), w.id), 0); return f ? `You can skip ${k} of ${L.length * 7} tables${n ? `, including ${n} whole ${n === 1 ? 'verb' : 'verbs'}` : ''}. Your first gap: <span lang="it" style="color:var(--ink);font-size:22px">${esc(f.it)}</span>, ${NAME[gap(f)]}.` : `You know all ${L.length} verbs here in all seven tenses. Reviews will keep them fresh.`; })()}</p>${standing()}`;
const standing = () => `<table class="forms"><tbody>${VB.tenses(chk().hist).map(r => `<tr><th style="color:var(--ink)">${cap(NAME[r.T])}</th><td style="text-align:right">${['To learn', 'Regular verbs only', 'Irregular verbs only', 'Known'][r.k]}</td></tr>`).join('')}</tbody></table>`;
// One question of the level check: a sentence, and nothing to say which tense it needs.
function probeItem() {
  const p = VB.probe(allVerbs(), chk().hist); if (!p) return null; const x = VB.sentence(C.context, p.w, p.T, seenG());
  return { card: cards.get(VB.formId(p.w, p.T)), auto: true, ex: formEx(p.w, p.T, x), v: { w: p.w, T: p.T, part: 'probe' } };
}
// Known forms go into the schedule already spaced out, so they come back rarely. Real reviews are never overwritten.
function settle(L, days, useDays) {
  const now = Date.now(), put = L.flatMap(({ w, T }) => [[VB.formId(w, T), days], [VB.useId(w, T), useDays]]).filter(([id, d]) => { const r = S.cards.get(id); return !r?.state || (r.seeded && r.s < d); });
  if (put.length) store.saveCards(put.map(([id, d]) => seeded(id, d, now, 0.05 + Math.random() * 0.7)));
}
// Forms assumed from other verbs are confirmed one by one over the next weeks, irregular ones first.
function assume(L) { const hard = x => VB.groupOf(x.w, x.T) === 'hard'; settle(L.filter(hard), 16, 45); settle(L.filter(x => !hard(x)), 40, 75); }
function finishCheck() { const c = chk(); assume(VB.apply(vst(), allVerbs(), c.hist, Date.now(), true)); c.done = Date.now(); store.set('vcheck', c); store.set('verbs', vst()); }
// A tense you got right on another verb without help is evidence too, so gaps close for good once you've filled them.
function evidence(w, T, ok) { const c = chk(); c.hist.push({ T, g: VB.groupOf(w, T), w: w.id, ok }); store.set('vcheck', c); }
function CheckRun() {
  if (!checking()) store.set('vcheck', { hist: [] }); busy = true; const N = 21; let i = chk().hist.length;
  run(app, { known, explain: why, rate: 'next', strip: () => Array.from({ length: N }, (_, k) => `<i style="--f:${k < i - 1 ? 1 : 0};--c:var(--saffron)"></i>`).join(''), left: () => i < N ? `${i}/${N}` : 'Nearly there',
    next() { i++; return probeItem(); },
    onDone({ item, g, secs }) { sawIt(item.ex); tally(item, g, secs); },
    onQuit() { busy = false; go('verbs'); },
    onEnd() { busy = false; if (checking()) finishCheck(); const L = snap(); app.innerHTML = `<div class="run"><div class="end" style="padding-top:calc(var(--st) + 28px)">${found()}${levelUp(L)}</div><div class="foot"><button class="btn" id="ok">${focusVerb() ? 'See my first gap' : 'Finish'}</button></div></div>`; $('#ok').onclick = () => go('verbs'); } });
}
const need = s => s.quick ? 1 : 2, tick = (on, half) => `<i class="tk ${on ? 'on' : half ? 'half' : ''}"></i>`;
const ladder = (w, now) => `<table class="ladder"><thead><tr><th></th><th>Table</th><th>When</th><th>Form</th></tr></thead><tbody>${VB.LADDER.map(T => { const s = VB.get(vst(), w.id, T), n = need(s), on = ['', 'started', 'done'], c = (a, b) => `<td><span class="vh">${on[a ? 2 : b ? 1 : 0] || 'not yet'}</span>${tick(a, b)}</td>`; return `<tr class="${T === now ? 'cur' : ''}"><th>${cap(NAME[T])}</th>${c(s.tab >= 2, s.tab === 1)}${c(s.use >= n, s.use > 0)}${c(s.form >= n, s.form > 0)}</tr>`; }).join('')}</tbody></table>`;
function Verbs() {
  page = 'verbs'; const w = focusVerb(), vs = vst(), L = allVerbs(), done = L.filter(x => VB.isDone(vs, x.id)).length, T = w && VB.LADDER.find(T => !VB.got(VB.get(vs, w.id, T)));
  show(`<main class="page"><h1>Verbs</h1>${checking() ? `<p class="q" style="margin-top:14px">First, find your level</p><p class="muted" style="margin:8px 0 18px">About 4 minutes. It checks each tense on its own, regular and irregular verbs separately, so it can find gaps anywhere. Each question uses a different verb. What you know gets skipped.</p><button class="btn" data-act="check">${chk().hist.length ? 'Carry on finding my level' : 'Find my level'}</button>` : w ? `<p class="muted">Your verbs: ${about()}. Working on</p><button class="hero" data-word="${w.id}"><span lang="it">${esc(w.it)}</span><span>${esc(w.en.join('; '))}</span></button>${ladder(w, T)}<p class="small muted" style="margin:10px 0 16px"><b>When</b> is choosing the right tense for a sentence. <b>Form</b> is writing it correctly.</p><button class="btn" data-act="verb">Work on ${esc(w.it)}</button><button class="btn quiet" style="margin-top:10px" data-word="${w.id}">See all its tables</button>` : `<p>Your verbs: ${about()}. You know all ${L.length} here in all seven tenses. Reviews will keep them fresh.</p>`}
  <h2>${done} of ${L.length} known</h2><div class="list">${L.map(x => { const n = VB.count(vs, x.id), d = VB.isDone(vs, x.id); return `<button class="row" data-word="${x.id}"><span><span lang="it">${esc(x.it)}</span><br><span class="muted">${esc(x.en[0])}</span></span><span class="r">${d ? n < 7 ? 'Needs a refresh' : vs[x.id].done ? 'Mastered' : 'Known' : x === w && !checking() ? 'Now' : n ? `${n} of 7` : ''}</span></button>`; }).join('')}</div>${checking() ? '' : `<h2>Your tenses</h2>${standing()}<button class="btn quiet" style="margin-top:16px" data-act="check">Check my level again</button>`}</main>`);
}
const dawn = () => { const d = new Date(Date.now() - 4 * 36e5); d.setHours(4, 0, 0, 0); return +d; }; // when today began
// all: you asked for this verb, so it may use every sentence it has today
const restToday = (w, all) => { const s = seenG(), t = dawn(); return T => { const h = VB.had(C.context, w, T, s, t); return all ? h.n >= h.of : VB.rested(C.context, w, T, s, t); }; };
const T2 = ['io', 'tu', 'lui / lei', 'noi', 'voi', 'loro'];
const study = (w, T) => { const r = VB.row(w, T), s = C.context.verbs[w.id][T][0], n = VB.count(vst(), w.id); return `<div class="lesson"><p class="ask"><span lang="it" style="font-size:22px;color:var(--ink)">${esc(w.it)}</span> · tense ${VB.LADDER.indexOf(T) + 1} of 7</p><p class="q">${cap(NAME[T])}</p><p style="margin-top:12px">${mixed(D.rules.tenses[T].use)}</p><table class="forms grid"><tbody>${r.row.map((f, i) => `<tr><th>${T2[i]}</th><td lang="it" class="${r.irr.includes(i) ? 'irr' : ''}">${esc(f)}${r.alt[i][0] ? `<span class="muted">, ${esc(r.alt[i][0])}</span>` : ''}</td></tr>`).join('')}</tbody></table>${r.irr.length ? '<p class="small muted" style="margin-top:8px">Irregular forms are in colour.</p>' : ''}<p style="margin-top:14px">${mixed(buildRule(w, T, D.rules))}</p><div class="ex"><p lang="it">${esc(s.it)}</p><p class="muted">${esc(s.en)}</p></div></div>`; };
function verbItems(w, all) {
  const say = T => { const s = seenG(), t = dawn(); return VB.sentence(C.context, w, T, s, Math.random, t - VB.GAP) || VB.sentence(C.context, w, T, s, Math.random, t) || VB.sentence(C.context, w, T, s); };
  const rest = restToday(w, all), s = VB.step(w, vst(), Math.random, rest) || (all && VB.step(w, vst())); if (!s) return []; const T = s.T, card = cards.get(VB.formId(w, T));
  if (s.type === 'study') return [{ info: study(w, T), btn: 'Fill it in from memory', card, v: { w, T, part: 'seen' } }];
  if (s.type === 'try') return [{ card, auto: true, ex: formEx(w, T, say(T)), v: { w, T, part: 'try' } }];
  if (s.type === 'table') return [{ card, auto: true, ex: tableEx(w, T, s.blanks), v: { w, T, part: 'tab', full: s.blanks.length === 6 } }];
  const x = say(T), a = { card: cards.get(VB.useId(w, T)), auto: true, ex: whenEx(w, T, x), v: { w, T, part: 'use' } };
  return s.decoy ? [a] : [a, { card, auto: true, ex: { ...formEx(w, T, x, true), skey: null }, v: { w, T, part: 'form', after: a } }];
}
// Saves one step on a verb. Returns a screen to show when the whole verb is mastered.
function tally(item, g, secs) {
  const { w, T, part, full, after } = item.v, c = item.card, now = Date.now(); let ev = null;
  if (part === 'use' && !g.ok) item.missed = true;
  if (!(part === 'form' && after?.missed && g.ok)) ev = VB.record(vst(), w, T, part, part === 'seen' || g.ok, { full, now }); // no credit for a form you were just shown
  store.set('verbs', vst()); if (part === 'seen') return null;
  const o = S.cards.get(c.id);
  if (part === 'probe' || part === 'try') {
    evidence(w, T, g.ok); if (part === 'try') assume(VB.apply(vst(), allVerbs(), chk().hist, now));
    if (g.ok) { log(c, 3, g, secs, !!o?.state && !o.seeded && now - (o.last || 0) > DAY / 2); settle([{ w, T }], 30, 45); store.set('verbs', vst()); }
  }
  if (!(g.ok && (part === 'probe' || part === 'try'))) log(c, g.sug, g, secs, !o?.state || !g.ok || now - (o.last || 0) > DAY / 2);
  if (part === 'probe' && !VB.probe(allVerbs(), chk().hist)) { finishCheck(); return { info: found(), btn: 'Carry on', card: c }; }
  if (!ev?.done) return null; const nx = focusVerb();
  return { info: `<h1 lang="it" style="font-size:64px;margin:0">${esc(w.it)}</h1><p class="q" style="margin-top:10px">Mastered, all seven tenses.</p><p class="sub">${nx ? `Next: <span lang="it" style="color:var(--ink);font-size:24px">${esc(nx.it)}</span> (${esc(nx.en[0])}). ` : ''}Reviews will bring this one back before you forget it.</p>`, btn: 'Carry on', mid: true, card: c };
}
// Ordinary reviews of a verb you've worked on count too, so a slip reopens that tense.
const echo = (c, ok) => { const T = c.kind === 'pp' ? 'passatoProssimo' : c.tense; if (!['use', 'conj', 'pp'].includes(c.kind) || !VB.LADDER.includes(T) || !vst()[c.w.id]) return; VB.record(vst(), c.w, T, c.kind === 'use' ? 'use' : 'form', ok, { now: Date.now() }); if (c.kind !== 'use' && !checking()) { evidence(c.w, T, ok); assume(VB.apply(vst(), allVerbs(), chk().hist, Date.now())); } store.set('verbs', vst()); };
function VerbRun(w = focusVerb(), n = 12) {
  if (!w) return Verbs(); busy = true; let q = [], i = 0, ok = 0, tot = 0; const from = VB.count(vst(), w.id);
  run(app, { known, explain: why, rate: 'next', strip: () => Array.from({ length: n }, (_, k) => `<i style="--f:${k < i - 1 ? 1 : 0};--c:var(--saffron)"></i>`).join(''), left: () => `${Math.min(i, n)}/${n}`,
    next() { if (q.length) { if (!q[0].v) return q.shift(); i++; return q.shift(); } if (i >= n || VB.isDone(vst(), w.id)) return null; q = verbItems(w, true); i++; return q.shift() || null; },
    onDone({ item, g, secs }) { if (!item.v) return; if (g.kind !== 'info') { tot++; if (g.ok) ok++; sawIt(item.ex); } const m = tally(item, g, secs); if (m) q = [m]; },
    onQuit() { busy = false; snap(); go('verbs'); },
    onEnd() { busy = false; const L = snap(), c = VB.count(vst(), w.id); app.innerHTML = `<div class="run"><div class="end" style="padding-top:calc(var(--st) + 28px)"><h1 lang="it">${esc(w.it)}</h1><p class="q">${ok} of ${tot} right. ${c} of 7 tenses known${c > from ? `, ${c - from} of them just now` : ''}.</p>${levelUp(L)}<p style="height:18px"></p>${ladder(w)}</div><div class="foot"><button class="btn" id="ok">Finish</button>${VB.isDone(vst(), w.id) ? '' : '<button class="link center" style="width:100%" id="more">Keep going</button>'}</div></div>`; $('#ok').onclick = () => go('verbs'); if ($('#more')) $('#more').onclick = () => VerbRun(w); } });
}
const levelUp = L => L.now > L.was ? `<div class="up"><b>Level ${L.now}</b><span>You were at level ${L.was}.</span></div>` : '';
// ---- Progress ----
function chart(H) {
  const P = Object.entries(H).sort().map(([d, v]) => ({ d, v, t: +new Date(d + 'T12:00') })); if (P.length < 2) return `<p class="muted">Your chart starts after your second day.</p>`;
  const W = 350, h = 170, L = 46, B = 24, lo0 = Math.min(...P.map(p => p.v)), hi0 = Math.max(...P.map(p => p.v)), pad = Math.max(8, (hi0 - lo0) * .15), lo = Math.max(0, lo0 - pad), hi = hi0 + pad, t0 = P[0].t, t1 = P.at(-1).t, X = t => L + (t - t0) / (t1 - t0) * (W - L - 10), Y = v => 8 + (1 - (v - lo) / (hi - lo)) * (h - B - 8), G = []; for (let k = 2; floorOf(k) <= hi; k++) if (floorOf(k) >= lo) G.push(k);
  const every = Math.ceil(G.length / 4), f = p => new Date(p.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), lev = p => { let k = 1; while (floorOf(k + 1) <= p.v) k++; return k; };
  setTimeout(() => { const s = $('#ch'); if (!s) return; const o = $('#chr'), dot = s.querySelector('.d'), ln = s.querySelector('.x'), at = e => { const b = s.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, p = P.reduce((a, c) => Math.abs(X(c.t) - x) < Math.abs(X(a.t) - x) ? c : a); dot.setAttribute('cx', X(p.t)); dot.setAttribute('cy', Y(p.v)); ln.setAttribute('x1', X(p.t)); ln.setAttribute('x2', X(p.t)); ln.style.opacity = 1; o.textContent = `${f(p)}: ${Math.round(p.v)} points, level ${lev(p)}`; }; s.onpointermove = at; s.onpointerdown = at; });
  return `<p id="chr" class="small" style="font-weight:600">${f(P.at(-1))}: ${Math.round(P.at(-1).v)} points, level ${lev(P.at(-1))}</p><svg id="ch" viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="Skill points by day" style="touch-action:pan-y">${G.filter((_, i) => i % every === 0).map(k => `<line class="g" x1="${L}" x2="${W - 10}" y1="${Y(floorOf(k))}" y2="${Y(floorOf(k))}"/><text x="${L - 7}" y="${Y(floorOf(k)) + 4}" text-anchor="end">Lv ${k}</text>`).join('')}<text x="${L}" y="${h - 4}">${f(P[0])}</text><text x="${W - 10}" y="${h - 4}" text-anchor="end">${f(P.at(-1))}</text><line class="x" y1="8" y2="${h - B}" style="opacity:0"/><polyline points="${P.map(p => `${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/><circle class="d" r="5" cx="${X(t1)}" cy="${Y(P.at(-1).v)}"/></svg><details><summary>See the numbers</summary><table class="forms"><tbody>${P.slice(-30).reverse().map(p => `<tr><th>${f(p)}</th><td>${Math.round(p.v)} points</td><td>Level ${lev(p)}</td></tr>`).join('')}</tbody></table></details>`;
}
const pct = x => Math.round(x * 100) + '%', ago = t => { const d = Math.round((new Date(iso() + 'T12:00') - new Date(iso(t) + 'T12:00')) / DAY); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const VERDICT = { solid: 'Solid', patchy: 'Patchy', weak: 'Weak' }, ORDER = ['known', 'nearly', 'missed', 'untested'];
const split = x => `<i class="split" aria-hidden="true">${ORDER.map(k => x[k] ? `<b class="s-${k}" style="flex:${x[k]}"></b>` : '').join('')}</i>`;
const newFrom = () => { const f = frontier(cards, S.log), a = LEVELS[f.mean], b = LEVELS[f.prod]; return `<p style="margin-top:18px">New words now come mostly from <b>${a}</b>${a === b ? '' : ` to understand and <b>${b}</b> to say`}. This moves up as you get words right the first time.</p>`; };
function Progress() {
  page = 'progress'; from = null; const s = snap(), now = Date.now(), X = N.standing(cards, S.cards, S.log, chk().hist, now), W = N.lately(X.E, S.log, now), weakL = weakSpots(S.log, now).slice(0, 3), gap = N.gaps(cards, S.cards, X.E, now), left = Math.ceil(floorOf(s.now + 1) - s.points), nm = NAME;
  // Three plain lists first; the squares below show the detail
  const say = v => [...X.map.map(r => { const L = r.cells.filter(c => c.v === v && c.total).map(c => c.level); return L.length ? [r.name, N.span(L)] : null; }), ['Verb tenses', X.verbs.filter(r => r.v === v).map(r => nm[r.T]).join(', ')], ['Forms and phrases', X.forms.filter(r => r.v === v).map(r => r.name[0].toLowerCase() + r.name.slice(1)).join(', ')]].filter(x => x?.[1]);
  const block = (k, t, L) => L.length ? `<div class="stand"><h2><i class="dot v-${k}"></i>${t}</h2><p>${L.map(x => `<span><b>${x[0]}:</b> ${esc(x[1])}</span>`).join('')}</p></div>` : '';
  const word = id => { const c = cards.get(id); return !c ? '' : c.w ? `<button class="chip" lang="it" data-word="${c.w.id}">${esc(c.w.it)}</button>` : c.g ? `<button class="chip" data-topic="${c.g.id}">${esc(c.g.title)}</button>` : ''; }, uniq = L => [...new Set(L.map(word).filter(Boolean))].slice(0, 8).join('');
  const T = r => r.n ? r.known ? 'Known' : `${r.ok} of ${r.n}` : 'Not tested', tc = r => r.n ? r.known ? 'solid' : r.ok >= r.n * 0.6 ? 'patchy' : 'weak' : 'none';
  show(`<main class="page"><h1>What you know</h1>${X.E.size ? '' : '<p>Nothing yet. This fills in as you answer.</p>'}
  ${block('solid', 'You know this', say('solid'))}${block('patchy', 'You half know this', say('patchy'))}${block('weak', "You don't know this yet", say('weak'))}${block('none', "Can't tell yet", say(null))}
  <h2>How far it goes</h2><p class="small muted">Making a form is the first step. Each row down is harder: your last 30 answers of each kind.</p><table class="forms"><tbody>${DP.depth(S.log, kv('depth') || {}).map(r => `<tr><th style="color:var(--ink)">${r.name}</th><td style="text-align:right">${r.n >= 5 ? pct(r.rate) + ' right' : r.n ? `${r.n} so far` : 'Not tried yet'}</td></tr>`).join('')}</tbody></table>
  ${reading()}
  ${gap.left ? `<button class="btn" data-act="gaps">Test what's missing</button><p class="small muted" style="margin-top:8px">12 questions on things you haven't been asked. About ${Math.ceil(gap.left / 12)} ${gap.left > 12 ? 'rounds fill' : 'round fills'} every blank.</p>` : ''}
  ${weakL.length ? `<h2>Work on these first</h2><div class="list">${weakL.map(w => `<button class="row" data-weak="${w.p}"><span>${esc(patternName(w.p, C))}</span><span class="r">${pct(w.rate)} wrong</span></button>`).join('')}</div>` : ''}
  <h2>By level</h2><p class="small muted">How often you get it right first time. Tap a square to see what's in it.</p>${X.map.map(r => `<h3>${r.name}</h3><div class="cells">${r.cells.map(c => `<button class="v-${c.v || 'none'}" data-area="${r.k}|${c.level}" aria-label="${r.name}, ${c.level}: ${c.v ? `${VERDICT[c.v]}, ${pct(c.rate)} right` : 'too few answers'}, ${c.asked} of ${c.total} asked"><small>${c.level}</small><b>${c.v ? pct(c.rate) : '?'}</b></button>`).join('')}</div>`).join('')}
  <p class="legend">${[['solid', 'Solid, 85% up'], ['patchy', 'Patchy, 60% up'], ['weak', 'Weak'], ['none', 'Too few answers']].map(([k, t]) => `<span><i class="dot v-${k}"></i>${t}</span>`).join('')}</p>${newFrom()}
  <h2>Verb tenses</h2>${checking() && !X.verbs.some(r => r.v) ? `<p class="muted">Not checked yet.</p><button class="btn quiet" style="margin-top:12px" data-act="check">Find my verb level</button>` : `<table class="forms tense"><thead><tr><th></th><th>Regular</th><th>Irregular</th></tr></thead><tbody>${X.verbs.map(r => `<tr><th>${cap(nm[r.T])}</th>${[r.reg, r.hard].map(h => `<td><i class="dot v-${tc(h)}"></i>${T(h)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="small muted" style="margin-top:8px">From sentences where nothing told you which tense to use. Irregular includes verbs that take <span lang="it">essere</span> in the passato prossimo.</p>`}
  <h2>Forms and phrases</h2><div class="list">${X.forms.map(r => `<button class="row" data-area="${r.k}|"><span class="grow">${r.name}<br><span class="small muted">${r.asked ? `${r.asked} asked, ${pct(r.rate)} right` : 'Not tested'}</span></span><span class="r"><i class="dot v-${r.v || 'none'}"></i>${r.v ? VERDICT[r.v] : "Can't tell"}</span></button>`).join('')}</div>
  <h2>The last seven days</h2><table class="forms tense"><thead><tr><th></th><th>Last 7</th><th>7 before</th></tr></thead><tbody>${[['Days studied', x => x.days], ['Answers', x => x.answers], ['Right first time', x => x.rate === null ? 'None' : pct(x.rate)]].map(([t, f]) => `<tr><th>${t}</th><td>${f(W.now)}</td><td>${f(W.before)}</td></tr>`).join('')}</tbody></table>${W.gained.length ? `<h3>${W.gained.length} things right for the first time</h3><div class="chips">${uniq(W.gained)}</div>` : ''}${W.lost.length ? `<h3>${W.lost.length} you'd had right before, and missed</h3><div class="chips">${uniq(W.lost)}</div>` : ''}
  <h2>Level ${s.now}</h2><div class="meter"><span>To level ${s.now + 1}</span><span class="r">${left} points to go</span><i><b style="width:${s.level < s.now ? 0 : Math.max(2, Math.min(100, s.next * 100))}%"></b></i></div><p class="small muted" style="margin:10px 0 16px">This is the app's own score for how much will stick, not a CEFR level. It climbs slowly, because a skill counts in full only once it should last two months.</p>${chart(kv('hist') || {})}
  <p style="height:24px"></p><button class="btn quiet" data-go="settings">Settings and backup</button></main>`);
}
function reading() {
  const R = Object.values(kv('reads') || {}), n = R.length;
  return `<h2>Reading</h2><p>${n ? `${n} of ${C.readings.length} short readings read, and ${R.reduce((a, r) => a + r.ok, 0)} of ${n * 2} questions right.` : 'No short readings yet. One comes up every other day, or pick one on Practice.'}</p>`;
}
// Everything behind one square: what you missed, what's nearly there, what's known, and what hasn't come up.
let aft = null, alim = 40, from = null; // from: the list to go back to
const backTo = (go, name) => page !== 'progress' ? `<button class="back" data-go="${go}">‹ ${name}</button>` : from ? `<button class="back" data-aft="${from}">‹ Back to the list</button>` : '<button class="back" data-go="progress">‹ Progress</button>';
function Area(key, f = null) {
  const [k, level] = key.split('|'), E = N.evidence(S.log), now = Date.now(), L = N.pick(cards, k, level), G = { missed: [], nearly: [], known: [], untested: [] }; for (const c of L) G[N.stateOf(c, E, S.cards, now)].push(c);
  if (f !== aft) alim = 40; aft = f ||= ['missed', 'nearly', 'known', 'untested'].find(x => G[x].length); from = `${key}|${f}`; const e = c => E.get(c.id) || E.get(c.id.replace(/mean$/, 'prod')), M = G[f].sort((a, b) => (e(b)?.t || 0) - (e(a)?.t || 0) || a.rank - b.rank);
  const name = c => c.g ? esc(c.g.title) : `<span lang="it">${esc(c.p ? c.p.it : k === 'art' || k === 'plural' ? withArticle(c.w) : c.w.it)}</span>`, sub = c => esc(c.g ? c.g.it : c.p ? c.p.en : c.w.en[0]), when = c => { const x = e(c); return x ? `${x.ok || !x.u || c.g ? '' : `<s lang="it">${esc(x.u)}</s><br>`}${ago(x.t)}` : ''; };
  const row = c => { const t = `<span>${name(c)}<br><span class="muted"${c.g ? ' lang="it"' : ''}>${sub(c)}</span></span><span class="r">${when(c)}</span>`; return c.p ? `<div class="row">${t}</div>` : `<button class="row" ${c.g ? `data-topic="${c.g.id}"` : `data-word="${c.w.id}"`}>${t}</button>`; };
  const x = N.tallyUp(L, E, S.cards, now), can = k !== 'phrase' && G.untested.length;
  show(`<main class="page"><button class="back" data-go="progress">‹ Progress</button><h1>${N.MAP[k] || N.FORMS[k][0]}${level ? `, ${level}` : ''}</h1><p>${x.asked ? `You've been asked ${x.asked} of ${x.total}, and got ${pct(x.rate)} right first time.${x.v ? '' : ' Too few to judge yet.'}` : `You haven't been asked any of these ${x.total} yet.`}</p>${split(x)}
  <div class="chips" style="margin:14px 0">${['missed', 'nearly', 'known', 'untested'].map(q => `<button class="chip" data-aft="${key}|${q}" aria-pressed="${q === f}" ${G[q].length ? '' : 'disabled'}><i class="dot s-${q}"></i>${N.STATES[q]} ${G[q].length}</button>`).join('')}</div>
  <p class="small muted">${{ missed: 'Wrong the last time you were asked.', nearly: 'Right last time, but too recently, or too long ago, to count on.', known: 'Right last time, and it should still be there.', untested: 'Never asked, so the app makes no claim.' }[f]}${k === 'mean' ? ' Saying a word also counts as understanding it.' : k === 'phrase' ? ' You mark these yourself.' : ''}</p>
  ${f === 'untested' ? can ? `<button class="btn" style="margin-top:14px" data-ask="${key}">Test me on ${Math.min(10, can)} of these</button>` : '' : `<button class="btn" style="margin-top:14px" data-again="${key}|${f}">Practise ${Math.min(10, M.length) === M.length ? 'these' : '10 of these'}</button>`}
  <div class="list">${M.slice(0, alim).map(row).join('')}</div>${M.length > alim ? `<button class="btn quiet" style="margin-top:14px" data-amore="${key}|${f}">Show more</button>` : ''}</main>`);
}
// A question on something never asked. Right: it's spaced out like a placement answer. Wrong: it's noted, and comes up as new in its own time.
const testItems = L => L.map(c => ({ card: c, test: true, ex: exercise(c, 0, Math.random, seenG(), S.cards.get(c.id)) }));
function tested(c, ok, g, secs) {
  const o = S.cards.get(c.id), real = o?.state && !o.seeded; if (real) return log(c, ok ? 3 : 1, g, secs, Date.now() - (o.last || 0) > DAY / 2);
  if (!ok && o) return log(c, 1, g, secs); store.saveReview(ok ? seeded(c.id, c.kind === 'grammar' ? 10 : 30, Date.now(), 0.05 + Math.random() * 0.4) : null, entry(c, ok ? 3 : 1, g, secs));
}
const Gaps = () => { const L = N.gaps(cards, S.cards, N.evidence(S.log), Date.now()).items; Drill(testItems(L), { back: Progress, end: (ok, n) => `${ok} of ${n} known` }); };
const askArea = key => { const [k, l] = key.split('|'), E = N.evidence(S.log); Drill(testItems(shuffle(N.pick(cards, k, l).filter(c => N.stateOf(c, E, S.cards, Date.now()) === 'untested')).slice(0, 10)), { back: () => Area(key), end: (ok, n) => `${ok} of ${n} known` }); };
const againArea = key => { const [k, l, f] = key.split('|'), E = N.evidence(S.log); Drill(shuffle(N.pick(cards, k, l).filter(c => N.stateOf(c, E, S.cards, Date.now()) === f)).slice(0, 10).map(c => ({ card: c, ex: exercise(c, R(3), Math.random, seenG(), S.cards.get(c.id)) })), { back: () => Area(`${k}|${l}`) }); };
// On a word's own page: each skill, and how the last try went.
const SK = { mean: 'Understand it', prod: 'Say it', plural: 'Plural', art: 'Article and gender', agree: 'Endings', comp: 'Comparative', pre: 'Before a noun', aux: 'essere or avere', pp: 'Participle', prep: 'Preposition' };
function shown(w) {
  const E = EV ||= N.evidence(S.log), L = [...cards.values()].filter(c => c.w === w && SK[c.kind] && !(c.quiet && !E.has(c.id))); if (!L.length) return '';
  return `<h2>What you've shown</h2><table class="forms tense"><tbody>${L.map(c => { const st = N.stateOf(c, E, S.cards, Date.now()), x = E.get(c.id); return `<tr><th>${SK[c.kind]}</th><td><i class="dot s-${st}"></i>${N.STATES[st]}${x ? `<br><span class="small muted">${!x.ok && x.u ? `<s lang="it">${esc(x.u)}</s>, ` : ''}${ago(x.t)}</span>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
}
const lessonHtml = g => `<div class="lesson"><p class="ask">${g.level} grammar</p><p class="q" style="margin-bottom:14px">${esc(g.title)}</p>${g.intro.map(p => `<p>${mixed(p)}</p>`).join('')}${g.table ? `<div class="scroll"><table class="forms"><thead><tr>${g.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${g.table.rows.map(r => `<tr>${r.map((c, i) => g.table.it?.includes(i) ? `<td lang="it">${esc(c)}</td>` : i || c.includes('*') ? `<td>${mixed(c)}</td>` : `<th>${mixed(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}${g.examples.map(e => `<div class="pair"><p lang="it">${esc(e.it)}</p><p class="muted">${esc(e.en)}</p></div>`).join('')}<h2>Common slips</h2>${g.mistakes.map(m => `<div class="pair"><p lang="it"><s>${esc(m.bad.replace(/ \([^)]*\)$/, ''))}</s>${(m.bad.match(/ \([^)]*\)$/) || [''])[0].replace(/.+/, x => `<span class="small muted" style="font-family:var(--en)">${esc(x)}</span>`)}</p><p lang="it">${esc(m.good)}</p><p class="muted">${esc(m.why)}</p></div>`).join('')}</div>`;
function Topic(id) { const g = C.grammar.find(x => x.id === id); if (owed(id)) store.set('gmiss', DP.read(kv('gmiss') || {}, id, Date.now())); show(`<main class="page">${backTo('practice', 'Practice')}${lessonHtml(g)}<p style="height:22px"></p><button class="btn" data-drill="${id}">Practise ${playable(g).length} sentences</button></main>`); }
const F = { type: 'all', tense: 'all', irr: false, timed: false };
function Trainer() {
  const n = pool().length, chip = (k, v, t) => `<button class="chip" data-f="${k}" data-v="${v}" aria-pressed="${String(F[k]) === String(v)}">${t}</button>`;
  show(`<main class="page"><button class="back" data-go="practice">‹ Practice</button><h1>Forms trainer</h1><h2>Kind</h2><div class="chips">${chip('type', 'all', 'Everything')}${['plurals', 'articles', 'agreement', 'participles', 'auxiliaries', 'conjugations', 'prepositions'].map(t => chip('type', t, t[0].toUpperCase() + t.slice(1))).join('')}</div>${F.type === 'conjugations' ? `<h2>Tense</h2><div class="chips">${chip('tense', 'all', 'All tenses')}${Object.entries(TENSE).map(([k, t]) => chip('tense', k, t[0].toUpperCase() + t.slice(1))).join('')}</div>` : ''}<h2>Options</h2><div class="chips"><button class="chip" data-t="irr" aria-pressed="${F.irr}">Irregular only</button><button class="chip" data-t="timed" aria-pressed="${F.timed}">Against the clock</button></div><p style="height:26px"></p><button class="btn" data-act="train" ${n ? '' : 'disabled'}>${n ? 'Start 12 questions' : 'No forms match'}</button><p class="muted center small" style="margin-top:10px">${n} different forms to draw from</p></main>`);
}
const pool = () => [...cards.values()].filter(c => c.cat === 'forms' && (F.type === 'all' || c.type === F.type) && (F.type !== 'conjugations' || F.tense === 'all' || c.tense === F.tense) && (!F.irr || c.irr));

/* ---------- words ---------- */
let query = '', lim = 40;
const hay = w => w._h ||= unaccent([w.it, ...w.en, w.noun?.pl, ...(w.adj?.f || []), ...Object.values(w.verb?.conj || {}).flat(), w.verb?.pp, ...(w.also || []), w.topic].filter(Boolean).join(' ').toLowerCase());
function results() {
  const q = unaccent(query.trim().toLowerCase()), W = C.words.filter(w => !q || hay(w).includes(q)).sort((a, b) => q ? (unaccent(b.it) === q) - (unaccent(a.it) === q) || unaccent(b.it).startsWith(q) - unaccent(a.it).startsWith(q) || a.rank - b.rank : a.it.localeCompare(b.it, 'it')), Ph = C.phrases.filter(p => q && unaccent((p.it + ' ' + p.en).toLowerCase()).includes(q)), U = S.custom.filter(u => !q || unaccent((u.it + ' ' + u.en).toLowerCase()).includes(q));
  return (U.length ? `<h2>My cards</h2><div class="list">${U.map(u => `<button class="row" data-own="${esc(u.id)}"><span><span lang="it">${esc(u.it)}</span><br><span class="muted">${esc(u.en)}</span></span><span class="r">Edit</span></button>`).join('')}</div>` : '') + (W.length ? `<h2>${q ? `${W.length} ${W.length === 1 ? 'word' : 'words'}` : `All ${W.length} words`}</h2><div class="list">${W.slice(0, lim).map(w => `<button class="row" data-word="${esc(w.id)}"><span><span lang="it">${esc(withArticle(w))}</span><br><span class="muted">${esc(w.en.join('; '))}</span></span><span class="r">${w.level}</span></button>`).join('')}</div>${W.length > lim ? `<button class="btn quiet" data-act="more" style="margin-top:14px">Show more</button>` : ''}` : '') + (Ph.length ? `<h2>Phrases</h2><div class="list">${Ph.map(p => `<div class="row"><span><span lang="it">${esc(p.it)}</span><br><span class="muted">${esc(p.en)}</span></span><span class="r">${p.reg}</span></div>`).join('')}</div>` : '') + (!W.length && !Ph.length && !U.length ? `<p class="muted" style="margin-top:20px">No match for "${esc(query)}". You can add it as your own card.</p>` : '');
}
function Library() { page = 'library'; show(`<main class="page"><h1>Words</h1><input class="input" id="find" type="search" placeholder="Search Italian or English" aria-label="Search" autocapitalize="off" autocorrect="off" value="${esc(query)}"><p style="height:12px"></p><button class="btn quiet" data-act="own">Add my own card</button><div id="res">${results()}</div></main>`); $('#find').oninput = e => { query = e.target.value; lim = 40; $('#res').innerHTML = results(); }; }
const IMP = ['tu', 'Lei', 'noi', 'voi', 'Loro'];
function Word(id) {
  const w = C.words.find(x => x.id === id), n = w.noun, v = w.verb, a = w.adj, A = (d, x) => d.endsWith("'") ? d + x : d + ' ' + x; let h = '';
  const row = (k, x, irr) => `<tr><th>${k}</th><td lang="it" class="${irr ? 'irr' : ''}">${x}</td></tr>`;
  if (n) h += `<table class="forms"><tbody>${row('Gender', `<span style="font:inherit;font-family:var(--en);font-weight:500">${{ m: 'masculine', f: 'feminine', mf: 'masculine or feminine' }[n.g]}</span>`)}${row('Singular', esc(A(n.def, w.it)))}${row('With un', esc(A(n.indef, w.it)))}${n.double ? n.double.map(d => row('Plural', `${esc(A(d.def, d.it))}<br><span class="small muted" style="font-family:var(--en);font-weight:500">${esc(d.en)}</span>`, 1)).join('') : n.noPl ? row('Plural', '<span style="font:inherit;font-family:var(--en);font-weight:500">rarely used</span>') : row('Plural', esc(A(n.plDef, n.pl)) + (n.fpl && n.fpl !== n.pl ? `, le ${esc(n.fpl)}` : '') + (n.plAlt ? ` (also ${n.plAlt.map(esc)})` : ''), n.pat.some(p => p !== 'art-lo-gli'))}${n.fem ? row('Feminine', esc(n.fem)) : ''}</tbody></table>${n.pat.length ? `<p class="small muted" style="margin-top:8px">${n.pat.map(p => patternName(p, C)).join(' · ')}</p>` : ''}`;
  if (a) h += `<table class="forms"><tbody>${['Masculine', 'Feminine', 'Masc. plural', 'Fem. plural'].map((k, i) => row(k, esc(a.f[i]))).join('')}${a.comp ? row('Comparative', `${esc(a.comp.c)} (${esc(a.comp.c2)})`, 1) + row('Superlative', `${esc(a.comp.s)} (${esc(a.comp.s2)})`, 1) : ''}</tbody></table>${a.pre ? `<p class="why">${esc(a.pre.rule)}</p>` : ''}`;
  if (v) h += `<table class="forms"><tbody>${row('Auxiliary', v.aux === 'both' ? 'avere, essere' : v.aux)}${row('Participle', esc(v.pp), v.ppIrr)}${row('Gerund', esc(v.ger), v.gerIrr)}${v.preps.map(p => row('Followed by', `${esc(p.p)}<br><span class="small muted" style="font-family:var(--en);font-weight:500">${esc(p.en)}</span>`)).join('')}</tbody></table>${v.auxNote ? `<p class="why">${esc(v.auxNote)}</p>` : ''}${C.context.verbs[w.id] ? `<h2>Your progress</h2>${ladder(w)}<p style="height:14px"></p><button class="btn" data-master="${w.id}">${focusVerb()?.id === w.id ? 'Work on it' : VB.isDone(vst(), w.id) ? 'Refresh it' : 'Make this my verb'}</button>` : ''}<h2>Tables</h2><p class="small muted">Tenses that are easy to mix up sit side by side. Irregular forms are in colour.</p>${[['presente', 'congPresente'], ['imperfetto', 'congImperfetto'], ['futuro', 'condizionale'], ['passatoProssimo', 'passatoRemoto']].map(([a, b]) => `${compare(w, a, b)}<div class="fillrow">${[a, b].filter(T => VB.LADDER.includes(T)).map(T => `<button class="chip" data-table="${w.id}|${T}">Fill in: ${NAME[T]}</button>`).join('')}</div>`).join('')}${v.conj.imperativo ? `<h2>Imperative</h2><table class="forms grid"><tbody>${v.conj.imperativo.map((f, i) => row(IMP[i], esc(f) + (v.alt?.imperativo?.[i] ? `, ${v.alt.imperativo[i].map(esc).join(', ')}` : ''), v.irr.imperativo?.includes(i))).join('')}</tbody></table>` : ''}`;
  show(`<main class="page word">${v && page === 'verbs' ? backTo('verbs', 'Verbs') : backTo('library', 'Words')}<h1>${esc(withArticle(w))}</h1><p class="sub" style="margin:0">${esc(w.en.join('; '))}</p><p class="muted small" style="margin-top:6px">${{ noun: 'Noun', verb: 'Verb', adj: 'Adjective', adv: 'Adverb', conj: 'Conjunction', prep: 'Preposition', pron: 'Pronoun', det: 'Determiner', num: 'Number', intj: 'Interjection' }[w.pos]} · ${w.level} · ${esc(w.topic)}${w.ipa ? ' · ' + esc(w.ipa) : ''}</p>${v ? '' : (n => n ? `<p class="small" style="margin-top:10px">Step ${n} of 5: ${STEPS[n - 1].toLowerCase()}</p>` : '')(wordStep(w.id, S.cards))}${w.false ? `<div class="warn"><b>False friend.</b> ${esc(w.false)}</div>` : ''}${(w.confuse || []).map(c => `<div class="warn"><b>Easily confused with ${esc(c[0])}.</b> ${esc(c[1])}.</div>`).join('')}${w.note ? `<p class="why">${esc(w.note)}</p>` : ''}${examples(w).map(x => `<div class="ex"><p lang="it">${esc(x.it)}</p><p class="muted">${esc(x.en)}</p></div>`).join('')}${h}${shown(w)}</main>`);
}
function Own(id) {
  const u = S.custom.find(x => x.id === id) || { it: id ? '' : query, en: '', note: '' };
  show(`<main class="page"><button class="back" data-go="library">‹ Words</button><h1>${u.id ? 'Edit card' : 'New card'}</h1><form id="own"><label for="oi">Italian</label><input class="input" id="oi" lang="it" autocapitalize="off" autocorrect="off" spellcheck="false" required value="${esc(u.it)}"><p class="small muted" style="margin-top:6px">Separate alternatives with a semicolon.</p><label for="oe">English</label><input class="input" id="oe" required value="${esc(u.en)}"><label for="on">Note (optional)</label><input class="input" id="on" value="${esc(u.note || '')}"><p style="height:20px"></p><button class="btn">Save card</button></form>${u.id ? `<button class="link" data-del="${esc(u.id)}">Delete this card</button>` : ''}</main>`);
  $('#own').onsubmit = async e => { e.preventDefault(); const it = $('#oi').value.trim(), en = $('#oe').value.trim(); if (!it || !en) return; await store.saveCustom({ id: u.id || Date.now().toString(36), it, en, note: $('#on').value.trim() }); rebuild(); query = ''; Library(); toast('Card saved'); };
}

/* ---------- settings and backup ---------- */
function Settings() {
  page = 'settings'; const sel = (k, o, v) => `<select data-set="${k}" aria-label="${k}">${o.map(([x, n]) => `<option value="${esc(x)}" ${String(x) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`, b = kv('backupAt');
  show(`<main class="page"><button class="back" data-go="progress">‹ Progress</button><h1>Settings</h1><div class="setting"><span>Session length</span>${sel('minutes', [[5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [20, '20 minutes'], [30, '30 minutes']], kv('minutes') || 15)}</div><div class="setting"><span>Appearance</span>${sel('theme', [['auto', 'Match iPhone'], ['light', 'Light'], ['dark', 'Dark']], kv('theme') || 'auto')}</div>
  <h2>Backup</h2><p>${b ? `Last backup: ${new Date(b).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'No backup yet.'} ${S.log.length} reviews on this phone.</p><p style="height:12px"></p><button class="btn" data-act="export">Save a backup</button><p style="height:10px"></p><button class="btn quiet" data-act="import">Import a backup</button><input type="file" id="file" accept=".json,application/json" hidden><p class="small muted" style="margin-top:10px">${S.persisted ? 'This phone has agreed to keep your progress in durable storage.' : 'This browser has not promised to keep data for good, so back up regularly.'}</p>
  <h2>More</h2><button class="row" data-act="placement"><span>${kv('placed') ? 'Take the starting check again' : 'Take the starting check'}</span><span class="r">12 min</span></button><details><summary>Sources and licences</summary><p class="small" style="padding-bottom:14px">Word forms: Wiktionary via Kaikki.org (CC BY-SA). Example sentences: Tatoeba.org contributors (CC BY 2.0 FR). Word frequency: FrequencyWords by Hermit Dave, from OpenSubtitles (CC BY-SA 4.0). Scheduling: ts-fsrs by Open Spaced Repetition (MIT). Grammar lessons, phrases, tense rules, notes and some verb sentences were written for this app. The word data here is shared under CC BY-SA 4.0.</p></details><p class="small muted" style="margin-top:16px">Riprendo ${VERSION}: ${C.words.length} words, ${C.phrases.length} phrases, ${C.grammar.length} grammar topics</p></main>`);
  app.querySelectorAll('[data-set]').forEach(s => { s.onchange = () => { store.set(s.dataset.set, s.dataset.set === 'minutes' ? +s.value : s.value); theme(); }; });
  $('#file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const text = await f.text(); e.target.value = ''; ImportAsk(text); };
}
function ImportAsk(text) {
  let b; try { b = JSON.parse(text); } catch { /* importText reports it */ }
  const doit = async r => { try { const n = await store.importText(text, r); rebuild(); await welcome(); moreVerbs(); theme(); go('settings'); toast(`Imported ${n.cards} cards and ${n.log} reviews`); } catch (e) { go('settings'); toast(e.message, null, null, 9000); } };
  if (!S.log.length && !S.custom.length || !b?.cards) return doit(true);
  show(`<main class="page"><h1>Import this backup?</h1><p>It was saved on ${esc((b.exportedAt || '').slice(0, 10))} and holds ${b.log?.length || 0} reviews. This phone has ${S.log.length}.</p><p style="height:20px"></p><button class="btn" id="mg">Combine both</button><p class="small muted" style="margin:8px 0 18px">Keeps the most recent review of every card.</p><button class="btn quiet" id="rp">Replace what's on this phone</button><p class="small muted" style="margin-top:8px">Progress made since that backup will be lost.</p><button class="link" data-go="settings">Cancel</button></main>`);
  $('#mg').onclick = () => doit(false); $('#rp').onclick = () => doit(true);
}
async function Export() {
  const name = `riprendo-backup-${new Date().toISOString().slice(0, 10)}.json`, file = new File([store.exportText()], name, { type: 'application/json' });
  try { if (isIOS && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } }
  catch (e) { if (e.name !== 'AbortError') toast("The backup couldn't be saved. Try again."); return; }
  await store.set('backupAt', Date.now()); go(page); toast('Backup saved');
}
const theme = () => { const t = kv('theme') || 'auto'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; };

/* ---------- running things ---------- */
const entry = (c, r, g, secs) => { const e = { t: Date.now(), id: c.id, r, s: Math.round(secs * 10) / 10, p: [...c.pats] }; if (g?.kind && g.kind !== 'self') e.k = g.kind; if (g?.val && !g.ok) { e.u = g.val; e.a = g.answer; if (g.x) e.x = g.x; } const m = g?.mix || g?.mixes?.[0]; if (m && !g.ok) e.m = m; return e; };
async function log(c, rating, g, secs, schedule = true) {
  const now = Date.now(), old = S.cards.get(c.id), rec = schedule ? review(old || fresh(c.id, now), rating, now) : null;
  if (rec && c.w && (kv('want') || {})[c.w.id] && (c.kind === 'mean' || c.kind === 'prod')) { const w = { ...kv('want') }; delete w[c.w.id]; store.set('want', w); }
  store.saveReview(rec, entry(c, rating, g, secs)); if (g?.kind === 'accent') store.saveReview(null, { t: now + 1, id: c.id, r: 1, p: ['accents'], u: g.val, a: g.answer }); return rec;
}
const sawIt = x => { for (const k of [x?.skey, x?.wkey]) if (k) markG(k); };
const seenG = () => kv('gseen') || {}, markG = k => { const s = seenG(); s[k] = { n: (s[k]?.n || 0) + 1, t: Date.now() }; store.set('gseen', s); };
function grammarSet(c, n = 3) { const seen = { ...seenG() }, L = []; for (let i = 0; i < n; i++) { const ex = exercise(c, 0, Math.random, seen); seen[ex.gkey] = { n: (seen[ex.gkey]?.n || 0) + 1 }; L.push(ex); } return L; }
const setRating = R => { const bad = R.filter(x => !x.ok).length; return bad === 0 ? (R.every(x => x.sug === 4) ? 4 : 3) : bad === 1 ? 2 : 1; };
function Session(extra = 0) {
  busy = true; const d = structuredClone(day()), goal = Math.max(secsGoal(), sum(d.used) + extra), st = stat(), t0 = sum(d.used), doneS = new Set(), slips = []; let P0 = pace(), again = [], last = null, q = [], results = [], kind = 'words', turn = 0, n = 0, right = 0, newN = 0, setSecs = 0;
  const base = goal, save = () => store.set('day', d), miss = {}, tries = {}, mixT = mixNow(), room = goal - sum(d.used); let said = 0; // miss: three misses and a verb rests until the next session
  const mine = () => VB.focus(allVerbs().filter(w => (miss[w.id] || 0) < 3 && VB.step(w, vst(), Math.random, restToday(w))), vst(), kv('focus'));
  run(app, {
    known, explain: why, strip: x => strip15(d.used, x, kind, base), left: x => { const l = goal - sum(d.used) - x; return l > 90 ? min(l) + ' min' : l > 0 ? Math.ceil(l) + ' s' : 'Last one'; },
    next() {
      if (q.length) return q.shift();
      // Once a day each, in the time set aside for using the language: a conversation, then a text. Both need a few minutes to spare.
      const spent = sum(d.used), spare = goal - spent - 150, B = !extra && room > 240 && spare > 0 && d.used.talk < mixT.talk * Math.max(spent, 240);
      if (B && !d.chat && spent > goal * .12) { const c = nextChat(); if (c) { d.chat = 1; save(); kind = 'talk'; q = chatItems(c); return q.shift(); } }
      if (B && !d.text && d.chat && !st.catchUp && spent > goal * .45) { const r = DP.readNext(kv('reads'), kv('texts')) && nextRead(), t = r || nextText(); if (t) { d.text = 1; save(); kind = 'talk'; q = r ? readItems(r) : textItems(t); return q.shift(); } }
      const x = nextCard(st, { share: mixT, used: d.used, secs: goal, pace: P0, done: doneS, again, newUsed: d.newUsed, now: Date.now(), last, focus: checking() || mine() ? { turn } : null }); if (!x) return null;
      if (x.verb) { turn++; kind = 'forms'; const p = checking() && probeItem(); q = p ? [p] : verbItems(mine()); return q.shift(); }
      if (cards.get(x.id).kind === 'phrase' && !x.again && said++ % 2 === 0) { const s = sayItem(); if (s) { kind = 'talk'; return s; } } // every other turn, a whole sentence
      const c = cards.get(x.id), rec = S.cards.get(x.id); kind = c.cat; if (kind === 'forms') turn++; last = x.id; if (x.again) again = again.filter(a => a.id !== x.id); if (x.fresh) { d.newUsed++; newN++; if (kind === 'words') d.newWords = (d.newWords || 0) + 1; } const ck = !doneS.has(x.id) && st.checkOf.get(x.id); if (ck) d[ck] = (d[ck] || 0) + 1; doneS.add(x.id);
      if (c.kind === 'grammar') { results = []; setSecs = 0; const L = grammarSet(c).map((ex, i, A) => ({ card: c, ex, ref: () => lessonHtml(c.g), last: i === A.length - 1, sug: g => i === A.length - 1 ? setRating([...results, g]) : g.sug })); if ((x.fresh && !rec && !c.refresher) || owed(c.g.id)) L[0].lesson = lessonFor(c.g.id); else if (!rec) L[0].quick = true; q = L.slice(1); return L[0]; }
      const ex = exercise(c, rec?.reps || 0, Math.random, seenG(), rec, dawn() - VB.GAP);
      return { card: c, ex };
    },
    onDone({ item, rating, g, secs }) {
      const c = item.card, s = Math.min(150, secs + (item.read || 0)); d.used[item.cat || c.cat] += s; save(); sawIt(item.ex);
      if (item.cat) { if (g.kind !== 'info') { const ok = g.kind === 'self' ? rating > 1 : g.ok; n++; if (ok) right++; if (g.val && !ok && item.ex.mode === 'type') slips.push([g.val, g.answer]); const L = item.done?.(ok, g); if (L) q.push(relearn(L)); } return; }
      if (item.extra) { n++; if (g.ok) right++; markG(item.ex.gkey); store.saveReview(null, entry(c, g.ok ? 3 : 1, g, s)); missed(c.g.id, g.ok, g); return; }
      if (item.v) { if (g.kind !== 'info') { n++; if (g.ok) right++; if (g.val && !g.ok && item.ex.mode === 'type') slips.push([g.val, g.answer]); } if (item.v.part === 'form' && !g.ok) miss[item.v.w.id] = (miss[item.v.w.id] || 0) + 1; const m = tally(item, g, s); if (m) q = [m]; if (item.v.part === 'use' && missed(DP.TOPIC[item.v.T], g.ok, g)) q.push(relearn(DP.TOPIC[item.v.T])); return; }
      if (g.kind === 'info') return;
      if (g.val && !g.ok && !item.ex.enOpts) slips.push([g.val, g.answer]);
      if (g.kind !== 'self') echo(c, g.ok); if (c.kind === 'use' && missed(DP.TOPIC[c.tense], g.ok, g)) q.push(relearn(DP.TOPIC[c.tense]));
      if (c.kind === 'grammar') { results.push(g); setSecs += s; markG(item.ex.gkey); n++; if (g.ok) right++; if (item.quick && results.length === 1) q.forEach(x => x.quick = true); if (missed(c.g.id, g.ok, g) || (!g.ok && item.quick && q.length)) { if (q.length) { q[0].lesson = lessonFor(c.g.id); q.forEach(x => x.quick = false); } else q = [relearn(c.g.id)]; } if (!item.last) { store.saveReview(null, entry(c, g.ok ? 3 : 1, g, s)); return; } P0 = learnPace(P0, 'grammar', setSecs); log(c, rating, g, s); store.set('pace', P0); return; }
      n++; if (rating > 1) right++; P0 = learnPace(P0, c.cat, s); store.set('pace', P0);
      log(c, rating, g, s); const r = S.cards.get(c.id); tries[c.id] = (tries[c.id] || 0) + 1; if (r && r.due - Date.now() < 9e5 && tries[c.id] < TRIES) again.push({ id: c.id, at: r.due });
    },
    onQuit() { busy = false; snap(); Today(); },
    onEnd() {
      busy = false; const L = snap(), fv = focusVerb(); if (!kv('since')) store.set('since', Date.now()); const mins = Math.max(1, min(sum(d.used) - t0)), tm = [...S.cards.values()].filter(r => r.due < Date.now() + DAY && r.state).length;
      app.innerHTML = `<div class="run"><div class="end" style="padding-top:calc(var(--st) + 40px)"><h1 lang="it">Fatto.</h1><p class="q">${mins} ${mins === 1 ? 'minute' : 'minutes'}, ${n} answers, ${n ? Math.round(right / n * 100) : 0}% right.</p><p class="sub">${newN ? `${newN} new. ` : ''}${tm} due by this time tomorrow.</p>${levelUp(L)}${fv && !checking() ? `<p class="sub"><span lang="it" style="color:var(--ink);font-size:23px">${esc(fv.it)}</span>: ${VB.count(vst(), fv.id)} of 7 tenses known.</p>` : ''}${slips.length ? `<h2 style="margin:28px 0 4px">Worth another look</h2><table class="forms"><tbody>${slips.slice(-6).map(s => `<tr><td lang="it"><s style="text-decoration-color:var(--bad)">${esc(s[0])}</s></td><td lang="it">${esc(s[1])}</td></tr>`).join('')}</tbody></table>` : ''}</div><div class="foot"><button class="btn" id="ok">Finish</button><button class="link center" style="width:100%" id="more">Five more minutes</button></div></div>`;
      $('#ok').onclick = () => Today(); $('#more').onclick = () => Session(300);
    },
  });
}
// Free practice: always logged for weak spots, but only moves the schedule once a day per card.
function Drill(items, { timed = false, back = Practice, end = null } = {}) {
  if (!items.length) return toast('Nothing to practise here yet'); busy = true; const total = items.filter(x => !x.info).length; let i = items.length - total ? -1 : 0, ok = 0; const Q = [...items]; const slips = [];
  run(app, { known, explain: why, timed, rate: 'next', strip: () => Array.from({ length: total }, (_, k) => `<i style="--f:${k < i - 1 ? 1 : 0};--c:var(--saffron)"></i>`).join(''), left: () => `${Math.max(1, Math.min(i, total))}/${total}`,
    next: () => { i++; return Q.shift() || null; },
    onDone({ item, rating, g, secs }) { const c = item.card; if (g.kind === 'info') return; const good = g.kind === 'self' ? rating > 1 : g.ok; item.done?.(good, g, secs); if (good) ok++; else if (g.val && !item.ex.enOpts) slips.push([g.val, g.answer]); sawIt(item.ex); if (c && !item.free && g.kind !== 'self') echo(c, g.ok); if (item.ex.gkey) markG(item.ex.gkey); const top = c?.kind === 'grammar' ? c.g.id : c?.kind === 'use' && !item.free ? DP.TOPIC[c.tense] : null; if (top && missed(top, good, g) && !item.test && c.kind === 'grammar') { const nx = Q.find(y => y.card === c); if (nx) nx.lesson = lessonFor(top); } if (item.test) return tested(c, good, g, secs); const o = c && S.cards.get(c.id); if (c && !item.free) log(c, rating, g, secs, c.kind !== 'grammar' && (!o || Date.now() - (o.last || 0) > DAY / 2)); },
    onQuit() { busy = false; snap(); back(); },
    onEnd() { busy = false; snap(); app.innerHTML = `<div class="run"><div class="end" style="padding-top:calc(var(--st) + 40px)"><h1 lang="it">${ok === total ? 'Perfetto.' : ok > total * .6 ? 'Bene.' : 'Ci siamo quasi.'}</h1><p class="q">${end ? end(ok, total) : `${ok} of ${total} right`}</p>${slips.length ? `<table class="forms" style="margin-top:22px"><tbody>${slips.map(s => `<tr><td lang="it"><s style="text-decoration-color:var(--bad)">${esc(s[0])}</s></td><td lang="it">${esc(s[1])}</td></tr>`).join('')}</tbody></table>` : ''}</div><div class="foot"><button class="btn" id="ok">Finish</button></div></div>`; $('#ok').onclick = back; } });
}
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), R = n => Math.floor(Math.random() * n);
// Weakest first, with some chance mixed in
const choose = (L, n) => L.map(c => { const r = S.cards.get(c.id); return [Math.random() + (r?.lapses ? -0.5 : 0) + (r && Date.now() - r.last < DAY / 2 ? 0.6 : 0), c]; }).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
// Sentences from verbs you've worked on, or the most useful ones to begin with.
const active = () => { const O = VB.opened(vst(), focusVerb()), L = allVerbs().filter(w => O.has(w.id)); return L.length >= 6 ? L : allVerbs().slice(0, 8); };
function which(Ts = VB.LADDER, only = null, first = [], n = 10) {
  const it = [], used = new Set(); for (let k = 0; it.length < n && k < 80; k++) { const w = shuffle(active())[0], T = Ts[it.length % Ts.length], x = VB.sentence(C.context, w, T, seenG()); if (!x || used.has(x.k)) continue; used.add(x.k); it.push({ card: cards.get(VB.useId(w, T)), ex: whenEx(w, T, x, only) }, { card: cards.get(VB.formId(w, T)), ex: { ...formEx(w, T, x, true), skey: null } }); }
  Drill([...first, ...it]);
}
function mixDrill(k) {
  const [a, b] = k.slice(2).split('|');
  if (k[0] === 'w') { const W = [a, b].map(x => C.words.find(w => w.it === x)).filter(Boolean), c = W.flatMap(w => w.confuse || []).find(c => c[0] === a || c[0] === b), L = W.flatMap(w => [0, 5, 14].map(s => ({ card: cards.get(`w:${w.id}:prod`), ex: exercise(cards.get(`w:${w.id}:prod`), 0, Math.random, {}, { state: 2, s, reps: 5 }) }))); return Drill([{ info: `<div class="lesson"><p class="q" style="margin-bottom:14px" lang="it">${esc(a)}, ${esc(b)}</p>${W.map(w => `<div class="pair"><p><span lang="it">${esc(withArticle(w))}</span>: ${esc(w.en.join('; '))}</p><p lang="it">${esc(w.ex.it)}</p><p class="muted">${esc(w.ex.en)}</p></div>`).join('')}${c ? `<p style="margin-top:14px">${esc(c[1])}.</p>` : ''}</div>`, btn: 'Practise them' }, ...shuffle(L)]); }
  const w = focusVerb() || allVerbs()[0], Ts = VB.LADDER.filter(T => T === a || T === b), eg = T => C.context.verbs[w.id][T]?.[0];
  const info = { info: `<div class="lesson"><p class="ask">Two tenses you mix up</p><p class="q" style="margin-bottom:14px">${cap(NAME[a])} or ${NAME[b]}?</p><p>${mixed(tenseMix(a, b, D))}</p>${compare(w, a, b)}${Ts.map(T => `<div class="pair"><p lang="it">${esc(eg(T).it)}</p><p class="muted">${esc(eg(T).en)}</p></div>`).join('')}</div>`, btn: 'Practise telling them apart' };
  which(Ts, Ts.length === 2 ? Ts : null, [info], 10);
}
// ---- Your own slips, conversations and stories ----
function fix() {
  const L = mySlips().due.slice(0, 10), back = page === 'today' ? Today : Practice;
  Drill(L.map(s => ({ card: null, free: true, ex: { ...unpack(s.x, C.words, s.u), ask: s.x.ask }, done: ok => store.set('fixed', mark(kv('fixed') || {}, s, ok, Date.now())) })), { back, end: (ok, n) => `${ok} of ${n} put right` });
}
const doneAt = (k, id) => (kv(k) || {})[id], bump = (k, id, x = {}) => store.set(k, { ...(kv(k) || {}), [id]: { ...x, n: (doneAt(k, id)?.n || 0) + 1, t: Date.now() } });
const byLevel = (L, row) => [...new Set(L.map(x => x.level))].sort().map(l => `<h2>${l}</h2><div class="list">${L.filter(x => x.level === l).map(row).join('')}</div>`).join('');
function Chats() { show(`<main class="page"><button class="back" data-go="practice">‹ Practice</button><h1>Conversations</h1><p class="muted">First choose what to say back. Then have the same conversation again and type the key part of each reply. Every answer is checked, and you’re told why.</p>${byLevel(C.talks.chats, c => { const d = doneAt('chats', c.id); return `<button class="row" data-chat="${c.id}"><span>${esc(c.title)}<br><span class="small muted">${esc(c.setup)}</span></span><span class="r">${d?.of ? `${d.ok} of ${d.of}` : c.reg}</span></button>`; })}</main>`); }
function Chat(id) { Drill(chatItems(C.talks.chats.find(x => x.id === id)), { back: Chats, end: (ok, n) => `${ok} of ${n} right` }); }
// Twice through the same conversation: choose each reply, then type the part that matters. Nothing is left for you to grade.
const noted = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [norm(k), v]));
function chatItems(c, typed = 0) {
  let ok = 0, n = 0; const T = typed ? c.turns.slice(0, typed) : c.turns, of = T.length * 2, count = good => { n++; if (good) ok++; if (!typed && n === of) bump('chats', c.id, { ok, of }); }, base = { card: null, free: true, auto: true, cat: 'talk' }, you = c.reg === 'formal' ? ' Use <span lang="it">Lei</span>.' : c.reg === 'informal' ? ' Use <span lang="it">tu</span>.' : '';
  const choose = (t, i) => ({ ...base, done: count, ex: { mode: 'choice', ask: `${c.title}, ${i + 1} of ${T.length}`, prev: T[i - 1]?.model, who: c.who, said: { it: t.it, en: t.en }, points: t.do, long: true, opts: shuffle([t.model, ...t.no.map(x => x.it)]), answers: [t.model], no: noted(Object.fromEntries(t.no.map(x => [x.it, x.why]))), after: t.men, why: t.note } });
  const type = (t, i) => ({ ...base, done: good => { deep('talk', good); count(good); }, ex: { mode: 'type', ask: `${c.title}, ${i + 1} of ${T.length}`, who: c.who, said: { it: t.it, en: t.en }, q: t.gap.q, long: true, sub: t.men, clue: `Type the missing part: “${t.gap.en}”. Use ${t.gap.use}.`, answers: t.gap.a, no: noted(t.gap.no), other: `That may be good Italian, but I can’t be sure of it here. This reply practises ${t.gap.use}.`, why: t.note } });
  const intro = { card: null, cat: 'talk', info: `<div class="lesson"><p class="ask">Conversation · ${c.level} · ${c.reg}</p><p class="q" style="margin-bottom:14px">${esc(c.title)}</p><p>${esc(c.setup)}</p><p style="margin-top:12px"><b>You’re talking to:</b> ${esc(c.who)}.${you}</p><p style="margin-top:12px">${typed ? 'Each time they speak, type the missing part of your reply. Its meaning is shown.' : 'Each time they speak, choose the reply that says what you want. The other two would get you into trouble, and you’ll see why.'}</p></div>`, btn: 'Start the conversation' };
  return typed ? [intro, ...T.map(type)] : [intro, ...T.map(choose), { card: null, cat: 'talk', info: `<div class="lesson"><p class="ask">${esc(c.title)}</p><p class="q" style="margin-bottom:14px">Once more, in your own hands</p><p>It’s the same conversation, without the choices. Say each whole reply aloud, then type the missing part.</p></div>`, btn: 'Go again' }, ...T.map(type)];
}
// The level to pitch conversations and texts at: what the check found, or else where your spoken words are.
const myLevel = () => Math.max(1, Math.min(4, Math.floor(kv('found')?.lv?.grammar ?? frontier(cards, S.log).prod))), deep = (k, ok) => store.set('depth', DP.note(kv('depth') || {}, k, ok));
const nextChat = () => DP.next(C.talks.chats, kv('chats') || {}, myLevel()), nextText = () => DP.next(C.texts, kv('texts') || {}, myLevel()), nextRead = () => DP.next(C.readings, kv('reads') || {}, myLevel());
// ---- Short readings ----
// A word you looked up can go into your sessions: words from the list are asked soon, others become a card of your own.
const cardOf = m => S.custom.find(u => u.it === m.it), added = m => m.w ? !!(kv('want') || {})[m.w] : !!cardOf(m);
async function pick(m) {
  if (added(m)) return; if (!m.w) { await store.saveCustom({ id: Date.now().toString(36), it: m.it, en: m.en, note: 'From a reading' }); return rebuild(); }
  store.set('want', { ...(kv('want') || {}), [m.w]: Date.now() }); const r = S.cards.get(`w:${m.w}:mean`); if (r?.state && r.due > Date.now()) await store.saveCards([{ ...r, due: Date.now() }]);
}
function readItems(r) {
  let ok = 0, n = 0, cur = null; const words = r.text.map(p => `<p lang="it">${p.replace(/[A-Za-zÀ-ÿ]+'?|[^A-Za-zÀ-ÿ]+/g, t => /^[A-Za-zÀ-ÿ]/.test(t) ? `<button class="w" data-w="${esc(t.toLowerCase()).replace(/’/g, "'")}">${esc(t)}</button>` : esc(t))}</p>`).join(''), plain = `<div class="read">${r.text.map(p => `<p lang="it">${esc(p)}</p>`).join('')}</div>`;
  const tap = (b, root) => {
    const box = root.querySelector('.gloss'); if (b.dataset.w === '+') { pick(cur); b.disabled = true; b.textContent = 'Added'; return; }
    const m = cur = r.k[b.dataset.w], w = m.w && C.words.find(x => x.id === m.w), head = w ? withArticle(w) : m.it || b.textContent; root.querySelectorAll('.w[aria-pressed]').forEach(x => x.removeAttribute('aria-pressed')); b.setAttribute('aria-pressed', 'true');
    box.innerHTML = `<span><b lang="it">${esc(head)}</b>${esc(m.g || m.en || w.en.join('; '))}</span>${w || m.it ? `<button data-w="+" ${added(m) ? 'disabled' : ''}>${added(m) ? 'Added' : 'Practise it'}</button>` : ''}`;
  };
  return [{ card: null, cat: 'talk', cap: 240, tap, foot: '<div class="gloss" role="status"><span class="muted">Tap any word to see what it means.</span></div>', info: `<div class="lesson"><p class="ask">Reading · ${r.level} · ${esc(r.kind)}</p><p class="q" style="margin-bottom:14px">${esc(r.title)}</p><div class="read">${words}</div></div>`, btn: 'I’ve read it' },
    ...r.ask.map((a, i) => ({ card: null, free: true, cat: 'talk', auto: true, done: good => { n++; if (good) ok++; if (n === r.ask.length) bump('reads', r.id, { ok }); }, ex: { mode: 'choice', ask: `${r.title}, question ${i + 1} of ${r.ask.length}`, q: a.q, opts: shuffle([a.a, ...a.no]), answers: [a.a], why: a.why, look: plain, dx: { k: 'sentence' } } }))];
}
function Reads() { show(`<main class="page"><button class="back" data-go="practice">‹ Practice</button><h1>Short readings</h1><p class="muted">One or two minutes each. Tap any word to see what it means, and add the ones you want to practise.</p>${byLevel(C.readings, r => { const d = doneAt('reads', r.id); return `<button class="row" data-read="${r.id}"><span>${esc(r.title)}<br><span class="small muted">${esc(r.kind)}</span></span><span class="r">${d ? `${d.ok} of ${r.ask.length}` : `${Math.max(1, Math.round(r.n / 110))} min`}</span></button>`; })}</main>`); }
const Read = id => Drill(readItems(C.readings.find(x => x.id === id)), { back: Reads });
// A short text with six verbs missing. Nothing names the tense: the story has to tell you. Then one question about what it means.
function textItems(t, ask = true) {
  const parts = t.text.split('___'), G = t.gaps; let ok = 0, due = null;
  const view = i => parts.map((p, k) => p + (k >= G.length ? '' : k < i ? G[k].a[0] : k === i ? '___' : `(${G[k].hint})`)).join(''), done = (good, g, i) => { if (good) ok++; if (i < G.length) { deep('text', good); if (missed(G[i].g, good, g)) due ||= G[i].g; } if (i === G.length - 1) bump('texts', t.id, { ok }); return i === G.length - (ask ? 0 : 1) ? due : null; };
  return [{ card: null, cat: 'talk', info: `<div class="lesson"><p class="ask">Verbs in a text · ${t.level}</p><p class="q" style="margin-bottom:14px">${esc(t.title)}</p><p>${esc(t.scene)} Read it through first. Then put each verb in the form the story needs.</p><p lang="it" class="q long" style="margin-top:16px">${esc(view(-1))}</p></div>`, btn: 'Fill the gaps' },
    ...G.map((g, i) => ({ card: null, free: true, cat: 'talk', auto: true, ref: () => lessonHtml(C.grammar.find(x => x.id === g.g)), done: (good, r) => done(good, r, i), ex: { mode: 'type', long: true, ask: `Gap ${i + 1} of ${G.length}`, q: view(i), hint: g.hint, answers: [g.a[0]], alt: g.a.slice(1), why: g.why, dx: { k: 'sentence' } } })),
    ...(ask ? [{ card: null, free: true, cat: 'talk', auto: true, done: (good, r) => done(good, r, G.length), ex: { mode: 'choice', long: true, ask: t.ask.q, q: view(G.length), opts: shuffle([t.ask.a, ...t.ask.no]), answers: [t.ask.a], why: t.ask.why, dx: { k: 'sentence' } } }] : [])];
}
function Texts() { show(`<main class="page"><button class="back" data-go="practice">‹ Practice</button><h1>Verbs in a text</h1><p class="muted">A short story with six verbs missing. Nobody tells you the tense: the story does.</p>${byLevel(C.texts, t => { const d = doneAt('texts', t.id); return `<button class="row" data-text="${t.id}"><span>${esc(t.title)}<br><span class="small muted">${esc(t.scene)}</span></span><span class="r">${d ? `${d.ok} of ${t.gaps.length}` : ''}</span></button>`; })}</main>`); }
const Text = id => { const t = C.texts.find(x => x.id === id); Drill(textItems(t), { back: Texts }); };
// A whole sentence to say, from a verb and tense you can already form.
const cap1 = s => s[0].toUpperCase() + s.slice(1), whole = (w, T, x) => { const slot = formEx(w, T, x); return { mode: 'type', whole: true, ask: 'Write the whole sentence', q: x.s.en, en: true, tip: 'Say it aloud first, then type it.', answers: [...new Set([x.s.it, ...slot.answers.map(a => cap1(x.s.q.replace('___', a)))])], slot, skey: x.k, dx: { k: 'sentence' } }; };
function sayItem() {
  const L = shuffle(active()); for (const w of L.slice(0, 12)) { const T = shuffle(VB.LADDER.filter(T => VB.got(VB.get(vst(), w.id, T))))[0], x = T && VB.sentence(C.context, w, T, seenG(), Math.random, dawn() - VB.GAP); if (x) return { card: null, free: true, cat: 'talk', done: ok => { deep('say', ok); }, ex: whole(w, T, x) }; }
  return null;
}
const drill = { fix, gaps: Gaps, chats: Chats, texts: Texts, reads: Reads, say: () => { const L = [], K = new Set(); for (let i = 0; i < 40 && L.length < 8; i++) { const s = sayItem(); if (s && !K.has(s.ex.skey)) { K.add(s.ex.skey); L.push(s); } } Drill(L); }, phrases: Phrases, sayCat: () => Drill(shuffle(C.phrases.filter(p => p.cat === pcat)).slice(0, 10).map(p => { const c = cards.get('p:' + p.id); return { card: c, ex: exercise(c, R(2)) }; }), { back: () => PhraseSet(pcat) }), which: () => which(shuffle(VB.LADDER)), verb: () => VerbRun(), train: () => Drill(choose(pool(), 12).map(c => ({ card: c, ex: exercise(c, R(12), Math.random, seenG(), S.cards.get(c.id)) })), { timed: F.timed, back: Trainer }),
  speak: () => Drill([...choose([...cards.values()].filter(c => c.kind === 'phrase'), 6).map(c => ({ card: c, ex: exercise(c, R(2)) })), ...shuffle(C.words).slice(0, 4).map(w => ({ card: cards.get(`w:${w.id}:prod`), free: true, ex: { mode: 'type', whole: true, ask: 'Write the whole sentence', q: w.ex.en, en: true, tip: 'Say it aloud first, then type it.', answers: [w.ex.it], dx: { k: 'sentence' } } }))]),
  build: () => Drill(shuffle(C.words.filter(w => w.ex.it.split(' ').length > 3 && !/["“”]|[.?!] /.test(w.ex.it))).slice(0, 8).map(w => { const a = w.ex.it.replace(/[.!?]$/, ''), o = shuffle(C.words).find(x => x !== w && !a.toLowerCase().includes(x.it)); return { card: cards.get(`w:${w.id}:mean`), free: true, ex: { ...grammarExercise({ id: 'x' }, { id: w.id, t: 'build', q: w.ex.en, a: [a], extra: [o.it], why: '' }), gkey: null } }; })) };
function weak(p) {
  if (p.startsWith('g-')) return grammarDrill(p.slice(2));
  const L = p === 'accents' ? C.words.filter(w => /[àèéìòù]/.test(w.it + (w.noun?.pl || ''))).map(w => cards.get(`w:${w.id}:prod`)) : [...cards.values()].filter(c => c.pats.includes(p)); let items = []; for (let n = 0; items.length < 10 && n < 4; n++) items.push(...choose(L, 10).map(c => ({ card: c, ex: exercise(c, n + R(3), Math.random, seenG(), S.cards.get(c.id)) }))); Drill(items.slice(0, 10));
}
const grammarDrill = id => { const g = C.grammar.find(x => x.id === id), c = cards.get('g:' + id); Drill(shuffle(playable(g)).map(e => ({ card: c, ref: () => lessonHtml(g), ex: grammarExercise(g, e) })), { back: () => Topic(id) }); };
function Placement() {
  const st = kv('dx') || DG.begin(Date.now());
  busy = true; st.spot ||= DG.spotList(C.words); const PT = DG.PARTS, keep = () => store.set('dx', st), intro = new Set(); keep();
  const ABOUT = { spot: 'Thirty words, one at a time, everyday and rare ones mixed. If you tap <b>I know it</b>, you’ll type what it means in English. Nobody is expected to know them all.', words: 'Ten words, chosen to sit right at the edge of what you know. They get harder when you’re right.', verbs: 'One sentence at a time, a different verb each time. Each tense is checked on its own, regular and irregular separately, so gaps can turn up anywhere.', grammar: 'Twelve topics, one sentence each, some below your level and some above.', text: 'A short story with six verbs missing. Nothing tells you the tense.', talk: 'Three turns of a conversation. You type the key part of each reply.' };
  const others = new Set(C.words.flatMap(w => senses(w.en))); let q = [], part = null, at = 0; const lv = () => Math.max(1, Math.min(4, Math.floor(DG.rules(st).at)));
  const count = () => ({ spot: [st.spot.filter(x => x.ok != null).length, st.spot.length], words: [st.words.length, DG.COUNT.words], verbs: [chk().hist.length, 18], grammar: [st.grammar.length, DG.COUNT.grammar], text: [st.text?.n || 0, 6], talk: [st.talk?.n || 0, 3] })[PT[st.part]] || [1, 1];
  const item = () => {
    const k = PT[st.part];
    if (k === 'spot') { const x = st.spot.find(x => x.ok == null); if (!x) return null; const w = C.words.find(w => w.id === x.w); return { card: cards.get(`w:${w.id}:mean`), spot: x, ex: { mode: 'yn', ask: 'Do you know this word?', q: x.it, big: x.it.length < 12, means: w.en, others, why: w.false || w.note || '', ex: w.ex, dx: { k: 'sentence' } } }; }
    if (k === 'words') { const c = DG.nextWord(st, cards); return c && { card: c, auto: true, ex: exercise(c, 0, Math.random, seenG()) }; }
    if (k === 'verbs') { if (!st.vr) { st.vr = 1; if (!checking()) store.set('vcheck', { hist: [] }); keep(); } return checking() ? probeItem() : null; } // what the last verb check found is kept until this part begins
    if (k === 'grammar') { const c = DG.nextTopic(st, cards); return c && { card: c, auto: true, ex: exercise(c, 0, Math.random, seenG()) }; }
    if (k === 'text') { if (st.text?.n >= 6) return null; const t = C.texts.find(x => x.id === st.text?.id) || DP.next(C.texts, kv('texts') || {}, lv()); if (!st.text) st.text = { id: t.id, l: LEVELS.indexOf(t.level), ok: 0, n: 0 }; const L = textItems(t, false).slice(1 + st.text.n); q = L.slice(1); return L[0]; }
    if (st.talk?.n >= 3) return null; const c = C.talks.chats.find(x => x.id === st.talk?.id) || DP.next(C.talks.chats, kv('chats') || {}, lv()); if (!st.talk) st.talk = { id: c.id, l: LEVELS.indexOf(c.level), ok: 0, n: 0 }; const L = chatItems(c, 3); q = L.slice(1 + st.talk.n); return L[0];
  };
  run(app, { known, explain: why, rate: 'next', strip: () => PT.map((_, i) => { const [a, b] = count(); return `<i style="--f:${i < st.part ? 1 : i === st.part ? Math.min(1, a / b) : 0};--c:var(--saffron)"></i>`; }).join(''), left: () => `Part ${Math.min(6, st.part + 1)} of 6`,
    next() {
      if (q.length) return q.shift();
      while (st.part < PT.length) { const k = PT[st.part], x = item(); if (!x) { if (k === 'verbs' && checking()) finishCheck(); st.part++; keep(); continue; } if (intro.has(k)) return x; intro.add(k); q = [x, ...q]; return { card: null, info: `<div class="lesson"><p class="ask">Part ${st.part + 1} of 6</p><p class="q" style="margin-bottom:14px">${DG.NAMES[k]}</p><p>${ABOUT[k]}</p></div>`, btn: 'Start' }; }
      return null;
    },
    onDone({ item: it, rating, g, secs }) {
      if (g.kind === 'info') return; const ok = g.kind === 'self' ? rating > 1 : g.ok, k = PT[st.part];
      if (it.spot) { it.spot.ok = ok; store.saveReview(null, entry(it.card, ok ? 3 : 1, g, secs)); } else if (it.v) { sawIt(it.ex); tally(it, g, secs); }
      else if (k === 'text' || k === 'talk') { it.done?.(ok, g); st[k].n++; if (ok) st[k].ok++; }
      else { const c = it.card; st[k].push({ id: c.id, kind: c.kind, l: LEVELS.indexOf(c.level), ok }); sawIt(it.ex); if (it.ex.gkey) { markG(it.ex.gkey); missed(c.g.id, ok, g); } store.saveReview(null, entry(c, ok ? 3 : 1, g, secs)); }
      keep();
    },
    onQuit() { busy = false; Today(); toast('Saved. The check picks up here next time.'); },
    async onEnd() {
      busy = false; const s = P.seeds(cards, DG.history(st), Date.now()).filter(c => !S.cards.get(c.id) || S.cards.get(c.id).seeded).filter(c => { const k = cards.get(c.id), T = k.kind === 'pp' ? 'passatoProssimo' : k.tense; return !(['use', 'conj', 'pp'].includes(k.kind) && VB.LADDER.includes(T) && VB.got(VB.get(vst(), k.w.id, T))); }); /* the verb check knows better */
      const R = DG.result(st, VB.profile(chk().hist).solid); await store.saveCards(s); await store.set('placed', Date.now()); store.set('words', C.words.length); if (!kv('since')) store.set('since', Date.now()); store.set('found', { ...R, date: Date.now() }); store.set('dx', null); snap(); Found(R);
    } });
}
const MIXN = { words: 'words', forms: 'verb forms', grammar: 'grammar', talk: 'using it: conversation, texts and whole sentences' };
function Found(R) {
  const rough = x => `${x.sd > 0.75 ? 'around ' : ''}${x.level}`, S0 = mixNow(), rows = [['Words you recognise', rough(R.spot)], ['Words you can find', rough(R.words)], ['Verb tenses', about()], ['Grammar', rough(R.grammar)], ['Verbs in a text', R.text ? `${R.text.ok} of ${R.text.n}` : 'not checked'], ['Conversation', R.talk ? `${R.talk.ok} of ${R.talk.n} turns` : 'not checked']];
  const gapW = R.spot.at - R.words.at >= 1 ? 'You recognise more words than you can find when you need them, so you’ll be asked to produce them more than to recognise them.' : '', T = R.missed.map(id => C.grammar.find(g => g.id === id)).filter(Boolean);
  app.innerHTML = `<div class="run"><div class="end" style="padding-top:calc(var(--st) + 28px)"><p class="q" style="font-size:32px;margin-bottom:14px">Here’s where you stand</p><table class="forms"><tbody>${rows.map(r => `<tr><th style="color:var(--ink)">${r[0]}</th><td style="text-align:right;white-space:normal">${r[1]}</td></tr>`).join('')}</tbody></table>${gapW ? `<p class="why">${gapW}</p>` : ''}
    <h2 style="margin:26px 0 6px">What happens now</h2><p>Your sessions are divided like this: ${Object.entries(S0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${MIXN[k]} ${Math.round(v * 100)}%`).join(', ')}.</p>${T.length ? `<h2 style="margin:26px 0 10px">Grammar to go back to</h2><div class="chips">${T.map(g => `<span class="chip">${esc(g.title)}</span>`).join('')}</div>` : ''}<p class="small muted" style="margin-top:16px">A first estimate from a few minutes. Your daily answers keep correcting it.</p></div><div class="foot"><button class="btn" id="ok">See today’s session</button></div></div>`; $('#ok').onclick = () => Today();
}
// A mastered verb: one table and one sentence for the shakiest tenses.
const refresh = w => { const L = VB.LADDER.map(T => [VB.got(VB.get(vst(), w.id, T)) ? 1 : 0, Math.random(), T]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 3).map(x => x[2]); Drill(L.flatMap(T => { const x = VB.sentence(C.context, w, T, seenG()); return [{ card: cards.get(VB.useId(w, T)), ex: whenEx(w, T, x) }, { card: cards.get(VB.formId(w, T)), ex: { ...formEx(w, T, x, true), skey: null } }, { card: cards.get(VB.formId(w, T)), ex: tableEx(w, T, [0, 1, 2, 3, 4, 5]) }]; }), { back: () => Word(w.id) }); };
function route(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) go(d.go); else if (d.word) Word(d.word); else if (d.own) Own(d.own); else if (d.topic) Topic(d.topic); else if (d.glev) { glev = d.glev; $('#gram').innerHTML = grammarList(); } else if (d.pcat) PhraseSet(d.pcat); else if (d.area) Area(d.area); else if (d.aft) { const q = d.aft.split('|'); Area(q[0] + '|' + q[1], q[2]); } else if (d.amore) { const q = d.amore.split('|'), y = scrollY; alim += 60; Area(q[0] + '|' + q[1], q[2]); scrollTo(0, y); } else if (d.ask) askArea(d.ask); else if (d.again) againArea(d.again); else if (d.chat) Chat(d.chat); else if (d.text) Text(d.text); else if (d.read) Read(d.read); else if (d.weak) weak(d.weak); else if (d.mix) mixDrill(d.mix); else if (d.table) { const [id, T] = d.table.split('|'), w = C.words.find(x => x.id === id); Drill([{ card: cards.get(VB.formId(w, T)), ex: tableEx(w, T, [0, 1, 2, 3, 4, 5]) }], { back: () => Word(id) }); }
  else if (d.master) { const w = C.words.find(x => x.id === d.master); if (VB.isDone(vst(), w.id)) return refresh(w); store.set('focus', w.id); VerbRun(w); } else if (d.drill) grammarDrill(d.drill);
  else if (d.f) { F[d.f] = d.v; const y = scrollY; Trainer(); scrollTo(0, y); } else if (d.t) { F[d.t] = !F[d.t]; const y = scrollY; Trainer(); scrollTo(0, y); }
  else if (d.del) { if (d.sure) store.deleteCustom(d.del).then(() => { rebuild(); Library(); toast('Card deleted'); }); else { d.sure = 1; b.textContent = 'Tap again to delete it for good'; } }
  else if (d.act) ({ check: CheckRun, session: () => Session(day().goal && sum(day().used) > secsGoal() - 30 ? 300 : 0), placement: Placement, skip: async () => { await store.set('placed', 1); Session(); }, forms: Trainer, ...drill, more: () => { lim += 60; $('#res').innerHTML = results(); }, own: () => Own(), export: Export, import: () => $('#file').click() })[d.act]?.();
}

/* ---------- start ---------- */
const J = async p => { const r = await fetch(p); if (!r.ok) throw new Error(p); return r.json(); };
// Up to version 0.3, some good answers in another tense were marked wrong. Takes those misses back, and reopens the level check for just those tenses.
function forgive() {
  if (!kv('fair')) store.set('fair', Date.now()); const until = kv('fair'), first = !kv('forgiven'), gone = [];
  for (const l of S.log) {
    if (l.t > until || l.r !== 1 || !l.u) continue; const c = cards.get(l.id), T = c?.kind === 'pp' ? 'passatoProssimo' : c?.tense; if (!['use', 'conj', 'pp'].includes(c?.kind) || !VB.LADDER.includes(T) || !unfair(l, c.w, T, C.context)) continue;
    delete l.m; l.p = []; if (c.kind !== 'use') gone.push([c.w.id, T]); // no longer counted under weak spots or mix-ups
  }
  if (first && gone.length) {
    const c = chk(); for (const [id, T] of gone) { const k = c.hist.findIndex(h => h.w === id && h.T === T && !h.ok); if (k < 0) continue; c.hist.splice(k, 1); const s = vst()[id]?.[T]; if (s?.tried && !s.seen) delete vst()[id][T]; }
    if (c.done && VB.probe(allVerbs(), c.hist)) delete c.done; store.set('vcheck', c); store.set('verbs', vst());
  }
  if (first) store.set('forgiven', 1);
}
// After an update brings new words, work out which ones you probably know already.
async function welcome() {
  if (!kv('placed') || kv('words') === C.words.length) return; const L = P.widen(cards, S.cards, S.log, Date.now()); if (!L) return;
  if (L.length) await store.saveCards(L); await store.set('words', C.words.length);
}
// An update brought more verbs to practise: tenses you've shown you know are skipped there too, and you stay on the verb you're on.
function moreVerbs() {
  const n = allVerbs().length; if (kv('nverbs') === n) return; if (!checking()) { const w = VB.working(allVerbs(), vst()); if (w && !kv('focus')) store.set('focus', w); assume(VB.apply(vst(), allVerbs(), chk().hist, Date.now())); store.set('verbs', vst()); }
  store.set('nverbs', n);
}
async function boot() {
  try { const i = await J('content/index.json'), [words, phrases, rules, context, talks, texts, readings, examples, ...grammar] = await Promise.all([J('content/' + i.words), J('content/' + i.phrases), J('content/' + i.rules), J('content/' + i.context), i.talks ? J('content/' + i.talks) : { chats: [] }, i.texts ? J('content/' + i.texts) : [], i.readings ? J('content/' + i.readings) : [], i.examples ? J('content/' + i.examples).catch(() => ({})) : {}, ...i.grammar.map(g => J(`content/grammar/${g}.json`))]); C = { words, phrases, rules, context, talks, texts, readings, examples, grammar }; }
  catch { app.innerHTML = `<main class="page"><h1>Riprendo couldn't load</h1><p>The first time you open it, you need to be online. Connect, then try again.</p><p style="height:20px"></p><button class="btn" onclick="location.reload()">Try again</button></main>`; return; }
  await store.open(); store.setOnError(() => toast("Your last answer couldn't be saved. Free up space on the phone, then save a backup.", null, null, 0));
  if (!kv('checked03')) { const L = P.sooner([...S.cards.values()], Date.now()); if (L.length) await store.saveCards(L); store.set('checked03', 1); }
  theme(); rebuild(); await welcome(); forgive(); moreVerbs(); if (S.cards.size) snap(); Today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && page === 'today') Today(); });
  if ('serviceWorker' in navigator && isSecureContext) {
    let had = !!navigator.serviceWorker.controller; const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null);
    if (!r) { if (!had && navigator.onLine) toast("Riprendo couldn't be saved for offline use yet. It will try again next time.", null, null, 8000); return; }
    // A new version installs itself. The switch waits for the Today page, so it never cuts off a session or a result.
    let fresh = false; const swap = () => { if (fresh && !busy && page === 'today' && !app.querySelector('.run')) location.reload(); };
    if (r.waiting && had) r.waiting.postMessage('skip');
    const watch = w => { if (w) w.onstatechange = () => { if (w.state === 'redundant' && !fresh && had) toast("The new version couldn't be downloaded. It will try again next time you open Riprendo.", null, null, 9000); }; };
    r.onupdatefound = () => watch(r.installing); watch(r.installing); // the download may have started already
    // Browsers can put off looking for a new version, so ask on every launch and on coming back.
    let asked = 0; const ask = () => { if (Date.now() - asked > 6e4 && !document.hidden) { asked = Date.now(); r.update().catch(() => {}); } }; ask(); document.addEventListener('visibilitychange', ask);
    navigator.serviceWorker.oncontrollerchange = () => { if (had && !fresh) { fresh = true; swap(); setInterval(swap, 1000); } had = true; };
    navigator.serviceWorker.onmessage = e => { if (e.data === 'content' && !fresh) toast('Words and lessons were updated', 'Load them', () => location.reload(), 0); };
    navigator.serviceWorker.ready.then(x => x.active.postMessage('refresh'));
  }
}
boot();
