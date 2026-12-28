// Shows one exercise at a time and reports back. Used by the session, the trainer and the placement check.
import { grade, suggest, norm, means } from './check.js';
import { preview, human, fresh } from './srs.js';
import { state } from './store.js';
import { KIND } from './inlay.js';
import { row } from './verbs.js';
import { NAME, alsoFits, alsoSays } from './diagnose.js';
import { pack } from './slips.js';
export const esc = s => String(s ?? '').replace(/'/g, '’').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ACC = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const ic = { x: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' };
// Text with *asterisks* has Italian inside English.
export const mixed = s => esc(s).replace(/\*([^*]+)\*/g, (_, t) => `<span lang="it">${t.replace(/(^| )(-[^ ,]+-?,?)/g, '$1<span class="nb">$2</span>')}</span>`);
const vv = globalThis.visualViewport; // keep the answer box above the iPhone keyboard
function fit() { const h = vv ? vv.height : innerHeight, r = document.documentElement; r.style.setProperty('--vvh', h + 'px'); r.style.setProperty('--vvt', (vv ? vv.offsetTop : 0) + 'px'); document.querySelector('.run')?.classList.toggle('kb', innerHeight - h > 120 || (document.activeElement?.id === 'in' && matchMedia('(pointer: coarse)').matches && innerHeight - h > 60)); }
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); addEventListener('resize', fit);

// Two tenses of one verb side by side: the one you needed and the one you used.
export function compare(w, T, T2, i = -1, i2 = -1) {
  if (!w?.verb) return ''; const a = row(w, T), b = row(w, T2); if (!a.row || !b.row || a.row.length !== b.row.length) return '';
  const h = t => NAME[t][0].toUpperCase() + NAME[t].slice(1), td = (r, j, on, c) => `<td lang="it" class="${r.irr.includes(j) ? 'irr ' : ''}${j === on ? c : ''}">${esc(r.row[j])}</td>`;
  return `<table class="forms grid two"><thead><tr><th></th><th>${h(T)}</th><th>${h(T2)}</th></tr></thead><tbody>${a.row.map((_, j) => `<tr><th>${['io', 'tu', 'lui / lei', 'noi', 'voi', 'loro'][j]}</th>${td(a, j, i, 'want')}${td(b, j, i2, 'used')}</tr>`).join('')}</tbody></table>`;
}
// next() -> { card, ex, label?, last? } or null. onDone({ item, rating, g, secs }). opts: rate 'four' | 'two' | 'next', timed, known, strip, left
export function run(root, { next, onDone, onEnd, onQuit, rate = 'four', timed = false, known, strip, left, explain = () => null }) {
  let field, it, t0, spent, g, phase, tray, timer, tick, alive = true;
  const clock = () => (spent + (t0 ? performance.now() - t0 : 0)) / 1000, cap = 60;
  const vis = () => { if (document.hidden) { spent += t0 ? performance.now() - t0 : 0; t0 = 0; } else if (alive && it) t0 = performance.now(); };
  document.addEventListener('visibilitychange', vis);
  const stop = () => { alive = false; clearTimeout(timer); clearInterval(tick); document.removeEventListener('visibilitychange', vis); removeEventListener('keydown', key); };
  const live = () => Math.min(cap, clock());
  const draw = () => { const s = root.querySelector('.strip'); if (s && strip) s.innerHTML = strip(live()); const l = root.querySelector('.left'); if (l && left) l.textContent = left(live()); };
  tick = setInterval(() => { if (it && !document.hidden) draw(); }, 1000);
  function step() {
    clearTimeout(timer); it = next(); if (!it) { stop(); onEnd(); return; }
    spent = 0; t0 = performance.now(); g = null; phase = 'ask'; tray = [];
    root.item = it; // lets a test script see the current exercise
    if (it.info) { phase = 'info'; shell(it.info, `<button class="btn" data-a="carry">${esc(it.btn || 'Carry on')}</button>`); if (!it.mid) root.querySelector('.stage > .mid').style.margin = '0'; return; }
    if (it.lesson) return lesson(); ask();
  }
  const shell = (body, foot) => { root.innerHTML = `<div class="run"><div class="bar"><button class="x" data-a="quit" aria-label="Stop here">${ic.x}</button><div class="strip" aria-hidden="true"></div><span class="left"></span></div><div class="stage"><div class="mid">${body}</div></div><div class="foot">${foot}</div></div>`; draw(); fit(); };
  function lesson() { phase = 'lesson'; shell(it.lesson, `<button class="btn" data-a="begin">Practise it</button>`); root.querySelector('.stage > .mid').style.margin = '0'; }
  const Q = (x, fill) => { const s = esc(x.q); return `<p class="q ${x.big ? 'big' : ''} ${x.long ? 'long' : ''}" ${x.en ? '' : 'lang="it"'}>${s.replace('___', fill ? `<span class="fill">${esc(x.q.startsWith("___") ? fill[0].toUpperCase() + fill.slice(1) : fill)}</span>` : '<span class="gap"></span>')}</p>`; };
  const said = x => `${x.prev ? `<p class="prev"><span>You</span><span lang="it">${esc(x.prev)}</span></p>` : ''}<div class="said">${x.who ? `<p class="who">${esc(x.who)}</p>` : ''}<p lang="it">${esc(x.said.it)}</p><details><summary>In English</summary><p>${esc(x.said.en)}</p></details></div>`; // the other person's line
  const goals = x => `<p class="turn">${x.points.length > 1 ? 'Your turn. Get these across:' : 'Your turn. Get this across:'}</p><ul class="points">${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
  const helps = x => x.help?.length ? `<details class="help"><summary>Need a word?</summary>${x.help.map(h => `<p><span lang="it">${esc(h.it)}</span>: ${esc(h.en)}</p>`).join('')}</details>` : '';
  const hint = x => x.hint ? `<p class="hint"><span lang="it">${esc(x.hint)}</span></p>` : '';
  function tableAsk() {
    const x = it.ex; shell(`<p class="ask">${esc(x.ask)}</p><p class="q" lang="it">${esc(x.q)} <span class="muted" lang="en">${esc(x.sub)}</span></p><div class="fill">${x.cells.map((c, i) => `<label class="cell"><span>${c.p}</span>${c.blank ? `<input lang="it" data-c="${i}" aria-label="${c.p}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next">` : `<b lang="it" class="${c.irr ? 'irr' : ''}">${esc(c.f)}</b>`}</label>`).join('')}</div>`, `<div class="accents">${ACC.map(a => `<button data-k="${a}" aria-label="Insert ${a}">${a}</button>`).join('')}</div><button class="btn" data-a="table">Check the table</button>`);
    root.querySelector('.stage > .mid').style.margin = '0'; const I = [...root.querySelectorAll('.fill input')];
    I.forEach((el, n) => { el.onfocus = () => { field = el; setTimeout(() => el.scrollIntoView?.({ block: 'center' }), 60); }; el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); I[n + 1] ? I[n + 1].focus() : checkTable(); } }; });
    I[0].focus({ preventScroll: true });
  }
  function checkTable() {
    if (phase !== 'ask') return; const x = it.ex; spent = clock() * 1000; t0 = performance.now(); const V = {}; root.querySelectorAll('.fill input').forEach(e => { V[e.dataset.c] = e.value; });
    const cells = x.cells.map((c, i) => c.blank ? { ...c, i, val: V[i], g: grade(V[i], [c.f, ...c.alt], { known, siblings: new Set(x.answers.filter(f => f !== c.f)) }) } : { ...c, i }), asked = cells.filter(c => c.blank), bad = asked.filter(c => !c.g.ok);
    g = { kind: 'table', ok: !bad.length, cells, bad, asked: asked.length, secs: spent / 1000, sug: !bad.length ? 3 : bad.length === 1 ? 2 : 1 }; phase = 'result'; document.activeElement?.blur?.();
    const E = []; for (const c of bad) { const m = explain({ dx: { k: 'verb', w: x.dx.w, T: x.dx.T, i: c.i } }, { ...c.g, val: c.val, answer: c.f }); if (m && !E.some(o => o.mix === m.mix)) E.push(m); } g.mixes = E.map(m => m.mix);
    let b = `<p class="ask">${esc(x.ask)}</p><p class="q" lang="it">${esc(x.q)}</p><p class="verdict ${bad.length ? 'no' : ''}" role="status">${bad.length ? `${asked.length - bad.length} of ${asked.length} right` : 'Every form right'}</p><table class="forms grid"><tbody>${cells.map(c => `<tr class="${c.g && !c.g.ok ? 'miss' : ''}"><th>${c.p}</th><td lang="it" class="${c.irr ? 'irr' : ''}">${esc(c.f)}</td><td lang="it">${c.g && c.g.kind !== 'exact' ? c.val.trim() ? c.g.ok ? `<span class="muted">${esc(c.val)}</span>` : `<s>${esc(c.val)}</s>` : '<span class="muted" lang="en">left blank</span>' : ''}</td></tr>`).join('')}</tbody></table>`;
    b += E.slice(0, 2).map(box).join(''); if (x.why && !E.some(m => m.rule)) b += `<p class="why">${mixed(x.why)}</p>`;
    shell(b, rateRow(g.sug)); root.querySelector('.stage > .mid').style.margin = '0';
  }
  const box = m => `<div class="mix"><p>${mixed(m.what)}</p>${m.rule ? `<p>${mixed(m.rule)}</p>` : ''}</div>`;
  function ask() {
    phase = 'ask'; const x = it.ex; t0 = performance.now(); spent = 0; field = null; if (x.mode === 'table') return tableAsk();
    const lim = timed ? { type: 12, choice: 5 }[x.mode] : x.mode === 'choice' && x.fast ? 6 : 0;
    let b = `<p class="ask">${esc(x.ask)}</p>`, f = '';
    if (x.was) b += `<p class="yours">Last time you wrote <s lang="it">${esc(x.was)}</s></p>`; if (x.said) b += said(x); if (x.points) b += goals(x) + helps(x);
    if (x.q) b += Q(x); if (x.sub) b += `<p class="sub">${esc(x.sub)}</p>`; b += hint(x);
    const fuse = lim ? `<div class="fuse"><i style="animation-duration:${lim}s"></i></div>` : '';
    if (x.mode === 'type') f = fuse + `<div class="accents">${ACC.map(a => `<button data-k="${a}" aria-label="Insert ${a}">${a}</button>`).join('')}</div><form class="answer"><input id="in" lang="it" aria-label="Your answer in Italian" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button class="btn" id="go">Show me</button></form>`;
    if (x.mode === 'choice') f = fuse + `<div class="opts ${x.enOpts ? 'en' : x.opts.every(o => o.length < 8) ? 'row' : ''}">${x.opts.map(o => `<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    if (x.mode === 'yn') f = `<div class="rate two"><button data-y="0">Not sure</button><button data-y="1">I know it</button></div>`;
    if (x.mode === 'reveal') f = `<button class="btn" data-a="reveal">Show the answer</button>`;
    if (x.mode === 'speak') { const s = x.points ? Math.min(30, 10 + x.points.length * 3 + Math.round(x.model.split(' ').length * 0.6)) : Math.min(x.said ? 14 : 9, (x.said ? 7 : 4) + Math.round(x.model.split(' ').length * 0.6)); b += `<div class="count"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="18"/><circle class="t" cx="23" cy="23" r="18" style="animation-duration:${s}s"/></svg><span>Say it out loud before the ring closes</span></div>`; if (x.points) b += `<textarea id="wr" lang="it" rows="2" placeholder="Or write it here" aria-label="Write your answer instead" autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false"></textarea>`; f = `<button class="btn" data-a="reveal">I've said it</button>`; }
    if (x.mode === 'build') { b += `<div class="tray" aria-label="Your sentence"></div>`; f = `<div class="tiles">${x.tiles.map((t, i) => `<button class="tile" data-t="${i}">${esc(t)}</button>`).join('')}</div><button class="btn" data-a="built">Show me</button>`; }
    shell(b, f);
    const i = root.querySelector('#in'); if (i) { i.focus({ preventScroll: true }); i.oninput = () => { root.querySelector('#go').textContent = i.value.trim() ? 'Check' : 'Show me'; }; root.querySelector('form').onsubmit = e => { e.preventDefault(); check(i.value); }; }
    if (timed && lim) timer = setTimeout(() => phase === 'ask' && check(i ? i.value : '', true), lim * 1000);
  }
  // You said you know the word: now show it, in English.
  function prove() {
    const x = it.ex; shell(`<p class="ask">What does it mean?</p>${Q(x)}<p class="sub">Type it in English. One meaning is enough.</p>`, `<form class="answer"><input id="in" lang="en" aria-label="The meaning in English" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button class="btn" id="go">Show me</button></form>`);
    const i = root.querySelector('#in'); i.focus({ preventScroll: true }); i.oninput = () => { root.querySelector('#go').textContent = i.value.trim() ? 'Check' : 'Show me'; }; root.querySelector('form').onsubmit = e => { e.preventDefault(); if (phase === 'ask') proved(i.value.trim()); };
  }
  // The app can't know every wording, so when yours isn't listed you compare the two yourself.
  function proved(val) {
    const x = it.ex, m = means(val, x.means, x.others), open = m.kind === 'wrong'; spent = clock() * 1000; t0 = performance.now(); phase = 'result'; document.activeElement?.blur?.();
    g = { ...m, kind: open ? 'self' : m.kind, val, answer: x.means.join('; '), secs: spent / 1000, sug: m.ok ? 3 : 1 };
    shell(`<p class="ask">What does it mean?</p>${Q(x)}<p class="verdict ${m.ok || open ? '' : 'no'}" role="status">${m.ok ? 'Right' : open ? 'Is that what you meant?' : 'Here it is'}</p><p class="model">${esc(g.answer)}</p>${val && m.kind !== 'exact' ? `<p class="yours">You wrote <span>${esc(val)}</span></p>` : ''}${x.why ? `<p class="why">${mixed(x.why)}</p>` : ''}${x.ex ? `<div class="ex"><p lang="it">${esc(x.ex.it)}</p><p class="muted">${esc(x.ex.en)}</p></div>` : ''}`,
      open ? `<div class="rate two"><button data-r="1">No, different</button><button data-r="3">Yes, same meaning</button></div>` : `<button class="btn" data-a="next">Continue</button>`);
  }
  // Good Italian that isn't what was asked: say so, keep the question open, count nothing.
  function again(val, f) {
    const mid = root.querySelector('.stage > .mid'); mid.querySelector('.also')?.remove(); mid.insertAdjacentHTML('beforeend', `<div class="mix also" role="status"><p>${mixed(alsoSays(it.ex, val, f))}</p></div>`);
    const i = root.querySelector('#in'); if (i) { i.value = ''; i.oninput(); i.focus({ preventScroll: true }); } else for (const b of root.querySelectorAll('.opt')) if (norm(b.dataset.o) === norm(val)) b.disabled = true;
    mid.lastElementChild.scrollIntoView?.({ block: 'nearest' });
  }
  function check(val, late) {
    const f = !late && val && it.ex.also && !grade(val, [...it.ex.answers, ...(it.ex.alt || [])], { known, siblings: new Set(it.ex.siblings || []) }).ok && alsoFits(it.ex, val); if (f) return again(val, f);
    clearTimeout(timer); const x = it.ex; spent = clock() * 1000; t0 = performance.now(); const secs = spent / 1000;
    g = x.mode === 'choice' ? { kind: norm(val) === norm(x.answers[0]) ? 'exact' : val ? 'wrong' : 'empty', ok: norm(val) === norm(x.answers[0]), answer: x.answers[0] } : grade(val, [...x.answers, ...(x.alt || [])], { known, siblings: new Set(x.siblings || []), article: x.article });
    if (x.strictArticle && !g.ok && g.kind === 'wrong') { const w = grade(val, x.answers, { known, article: true }); if (w.kind === 'article') g = w; else if (w.kind === 'noarticle') g = { ...w, ok: true }; }
    g.val = val; g.late = late && !g.ok; g.secs = secs; const n = norm(x.answers[0]).split(' ').length;
    g.sug = suggest(g, secs, x.mode === 'choice' ? 3 : 4 + n * 2.5); if (x.strictArticle && g.kind === 'article') g.sug = 1;
    result();
  }
  function rateRow(sug) {
    if (rate === 'next' || it.auto || it.last === false) return `<button class="btn" data-a="next">Continue</button>`;
    if (rate === 'two') return `<div class="rate two"><button data-r="1">Didn't know</button><button class="sug" data-r="3">Knew it</button></div>`;
    const p = preview(state.cards.get(it.card.id) || fresh(it.card.id, Date.now()), Date.now());
    return `<div class="rate">${['Again', 'Hard', 'Good', 'Easy'].map((n, i) => `<button data-r="${i + 1}" class="${sug === i + 1 ? 'sug' : ''}">${n}<small>${human(p[i])}</small></button>`).join('')}</div>`;
  }
  const mark = (val, ans) => { const a = norm(ans).split(' '); return val.trim().split(/\s+/).map(w => a.includes(norm(w)) ? esc(w) : `<mark>${esc(w)}</mark>`).join(' '); };
  function result() {
    phase = 'result'; const x = it.ex; document.activeElement?.blur?.();
    const V = { exact: ['Right', ''], accent: ['Right, but check the accent', 'meh'], typo: ['Right, with a small slip', 'meh'], noarticle: ['Right, but add the article', 'meh'], article: ['Right word, wrong article', 'no'], wrong: [g.late ? 'Out of time' : 'Not quite', 'no'], empty: [g.late ? 'Out of time' : 'Here it is', 'no'] }[g.kind];
    let b = `<p class="ask">${esc(x.ask)}</p>` + (x.q ? (x.q.includes('___') ? Q(x, x.enOpts ? '' : g.answer) : `<p class="sub" ${x.en ? '' : 'lang="it"'} style="margin:0;font-size:22px">${esc(x.q)}</p>`) : '') + (x.sub ? `<p class="sub" style="margin-top:4px">${esc(x.sub)}</p>` : '') + hint(x);
    const m = explain(x, g); if (m) g.mix = m.mix; if (!g.ok && g.val) g.x = pack(x, m?.rule);
    b += `<p class="verdict ${V[1]}" role="status">${V[0]}</p>`; if (x.enOpts || !x.q?.includes('___')) b += `<p class="model" ${x.enOpts ? '' : 'lang="it"'}>${esc(g.answer)}</p>`;
    if (g.val && !['exact'].includes(g.kind)) b += `<p class="yours">You ${x.mode === 'choice' ? 'chose' : 'wrote'} <span ${x.enOpts ? '' : 'lang="it"'}>${x.enOpts ? esc(g.val) : mark(g.val, g.answer)}</span></p>`;
    if (m) b += box(m) + (m.cue ? `<p class="why">${mixed(m.cue)}</p>` : '');
    if (x.after) b += `<p class="sub">${esc(x.after)}</p>`;
    if (g.note) b += `<p class="why">${esc(g.note)}</p>`; if (x.info) b += `<p class="why">${esc(x.info)}</p>`; if (x.why && (!m || m.why)) b += `<p class="why">${mixed(x.why)}</p>`;
    if (m?.T2 && m.w) b += compare(m.w, m.T, m.T2, x.dx.k === 'when' ? -1 : m.i, x.dx.k === 'when' ? -1 : m.cell2);
    else if (x.row) b += `<table class="forms"><tbody>${x.row.row.map((f, i) => f ? `<tr class="${i === x.row.i ? 'now' : m?.cell === i ? 'was' : ''}"><th>${x.row.P[i]}</th><td lang="it" class="${x.row.irr.includes(i) ? 'irr' : ''}">${esc(f)}</td></tr>` : '').join('')}</tbody></table>${x.row.irr.length ? '<p class="small muted" style="margin-top:8px">Irregular forms are in colour.</p>' : ''}`;
    if (x.ex) b += `<div class="ex"><p lang="it">${esc(x.ex.it)}</p><p class="muted">${esc(x.ex.en)}</p></div>`;
    if (!g.ok && it.ref) b += `<details class="help"><summary>Read the lesson</summary>${it.ref()}</details>`;
    shell(b, rateRow(it.sug ? it.sug(g) : g.sug));
  }
  function reveal() {
    phase = 'result'; const x = it.ex, wrote = root.querySelector('#wr')?.value.trim(); spent = clock() * 1000; t0 = performance.now(); g = { kind: 'self', secs: spent / 1000, sug: 3 };
    let b = `<p class="ask">${esc(x.mode === 'speak' ? 'A natural way to say it' : x.ask)}</p>`;
    if (x.mode === 'speak') { b += `${x.said ? said(x) : ''}${x.q ? `<p class="sub" style="margin:0">${esc(x.q)}</p>` : ''}<p class="model" lang="it" style="font-size:38px;margin-top:14px">${esc(x.model)}</p>`; if (x.gloss) b += `<p class="sub">${esc(x.gloss)}</p>`; if (wrote) b += `<p class="yours">You wrote <span lang="it">${esc(wrote)}</span></p>`; if (x.points) b += `<p class="turn">Did you get ${x.points.length > 1 ? 'all of this' : 'this'} across? Your own words are fine.</p><ul class="points">${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`; else if (x.sub) b += `<p class="why muted">${esc(x.sub)}</p>`; if (x.also?.length) b += `<p class="why">Also: <span lang="it" style="font-size:20px">${x.also.map(esc).join(', ')}</span></p>`; }
    else b += `<p class="model" lang="it" style="font-size:40px">${esc(x.shown)}</p><p class="q" style="margin-top:12px">${esc(x.model)}</p>`;
    if (x.extra) b += `<p class="why">${mixed(x.extra)}</p>`;
    if (x.ex) b += `<div class="ex"><p lang="it">${esc(x.ex.it)}</p><p class="muted">${esc(x.ex.en)}</p></div>`;
    shell(b, rate === 'next' || it.two ? `<div class="rate two"><button data-r="1">${x.points ? 'Not all of it' : x.said ? 'Got stuck' : it.two ? 'Not quite' : "Didn't know"}</button><button class="sug" data-r="3">${x.points ? 'Yes' : x.said || it.two ? 'Said it' : 'Knew it'}</button></div>` : rateRow(3));
  }
  function finish(rating) { if (phase !== 'result') return; phase = 'done'; const secs = live(); onDone({ item: it, rating, g, secs }); step(); }
  const showTray = () => { root.querySelector('.tray').innerHTML = tray.map((i, p) => `<button class="tile" data-u="${p}">${esc(it.ex.tiles[i])}</button>`).join(''); root.querySelectorAll('.tiles .tile').forEach((b, i) => { b.disabled = tray.includes(i); }); root.querySelector('[data-a=built]').textContent = tray.length ? 'Check' : 'Show me'; };
  const key = e => { if (e.key === 'Enter' && phase === 'result' && !e.repeat) { e.preventDefault(); (root.querySelector('.rate .sug') || root.querySelector('[data-a=next]'))?.click(); } else if (e.key === 'Enter' && phase === 'info' && !e.repeat) { e.preventDefault(); root.querySelector('[data-a=carry]')?.click(); } else if (phase === 'result' && rate === 'four' && '1234'.includes(e.key)) root.querySelector(`[data-r="${e.key}"]`)?.click(); };
  addEventListener('keydown', key);
  root.onpointerdown = e => { if (e.target.closest('[data-k]')) e.preventDefault(); }; // keep the keyboard open
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b || !alive) return; const d = b.dataset;
    if (d.k) { const i = field || root.querySelector('#in'), s = i.selectionStart ?? i.value.length; i.setRangeText(d.k, s, i.selectionEnd ?? s, 'end'); i.focus({ preventScroll: true }); i.oninput?.(); }
    else if (d.o !== undefined && phase === 'ask') check(d.o);
    else if (d.t !== undefined) { tray.push(+d.t); showTray(); } else if (d.u !== undefined) { tray.splice(+d.u, 1); showTray(); }
    else if (d.y === '1' && phase === 'ask' && it.ex.means) prove();
    else if (d.y !== undefined && phase === 'ask') { spent = clock() * 1000; t0 = performance.now(); g = { kind: 'yn', ok: d.y === '1' }; phase = 'result'; finish(d.y === '1' ? 3 : 1); }
    else if (d.r) finish(+d.r);
    else if (d.a === 'reveal') reveal(); else if (d.a === 'built') check(tray.map(i => it.ex.tiles[i]).join(' ')); else if (d.a === 'next') finish(it.sug ? it.sug(g) : g.sug); else if (d.a === 'table') checkTable(); else if (d.a === 'carry') { if (phase !== 'info') return; phase = 'done'; onDone({ item: it, rating: 0, g: { kind: 'info' }, secs: live() }); step(); }
    else if (d.a === 'begin') { it.lesson = null; it.read = clock(); ask(); }
    else if (d.a === 'quit') { stop(); root.onclick = null; onQuit(); }
  };
  step(); return { stop };
}
// The top bar: one segment per minute, filled in the colours of what you did, in proportion.
export const strip15 = (used, extra, kind, secs, n = 15) => {
  const per = secs / n; let at = 0; const parts = Object.entries(used).map(([k, v]) => { const a = at; at += v + (k === kind ? extra : 0); return [a, at, `var(${KIND[k][1]})`]; });
  return Array.from({ length: n }, (_, j) => { const pc = x => (Math.max(0, Math.min(1, x / per - j)) * 100).toFixed(1) + '%', S = parts.filter(([a, b]) => b > a && b > j * per && a < (j + 1) * per).map(([a, b, c]) => `${c} ${pc(a)} ${pc(b)}`); return `<i style="background:linear-gradient(90deg,${[...S, `var(--panel) ${pc(at)}`, 'var(--panel) 100%'].join(',')})"></i>`; }).join('');
};
