// One story, told three times with less time each round. Research calls it 4/3/2: repeating against the clock is what makes speech fluent.
import { esc } from './runner.js';
export const ROUNDS = [120, 90, 60];
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const TIP = ['Take your time. If a word is missing, go around it.', 'Same story, thirty seconds less. Leave out what you don’t need.', 'Once more, in a minute. Don’t stop to correct yourself.'];
export function tell(root, s, { onEnd, onQuit, onSecs }) {
  let r = 0, end = 0, timer = null, lock = null, alive = true, from = 0;
  const awake = async on => { try { if (on) { const l = await navigator.wakeLock?.request('screen'); if (alive && end) lock = l; else l?.release(); } else { await lock?.release(); lock = null; } } catch { /* the phone may refuse, for example on low battery */ } };
  const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  const strip = () => ROUNDS.map((_, i) => `<i style="--f:${i < r ? 1 : 0};--c:var(--rose)"></i>`).join('');
  const shell = (body, foot) => { root.innerHTML = `<div class="run"><div class="bar"><button class="x" data-a="quit" aria-label="Stop here"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="strip" aria-hidden="true">${strip()}</div><span class="left">${Math.min(r + 1, 3)}/3</span></div><div class="stage"><div class="mid" style="margin:0">${body}</div></div><div class="foot">${foot}</div></div>`; };
  const help = () => `<ul class="points">${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul><table class="forms use"><tbody>${s.use.map(u => `<tr><td lang="it">${esc(u.it)}</td><td class="muted">${esc(u.en)}</td></tr>`).join('')}</tbody></table>`;
  function ready() { end = 0; shell(`<p class="ask">Round ${r + 1} of 3 · ${mmss(ROUNDS[r])}</p><p class="q">${esc(s.task)}</p><p class="sub">${esc(TIP[r])}</p>${help()}`, `<button class="btn" data-a="start">Start speaking</button>`); }
  function start() {
    from = Date.now(); end = from + ROUNDS[r] * 1000; awake(true);
    shell(`<p class="clock" role="timer">${mmss(ROUNDS[r])}</p><p class="q" style="font-size:22px">${esc(s.task)}</p>${help()}`, `<button class="btn quiet" data-a="stop">I’ve finished</button>`);
    timer = setInterval(() => { const l = left(), c = root.querySelector('.clock'); if (c) c.textContent = mmss(l); if (!l) stop(); }, 250);
  }
  function stop() { clearInterval(timer); timer = null; awake(false); onSecs?.(Math.min(ROUNDS[r], (Date.now() - from) / 1000)); end = 0; r++; if (r < 3) ready(); else { alive = false; root.onclick = null; document.removeEventListener('visibilitychange', vis); onEnd(); } }
  const vis = () => { if (!document.hidden && end) awake(true); }; // the lock is dropped whenever the app goes to the background
  document.addEventListener('visibilitychange', vis);
  root.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'start' && !end) start(); else if (a === 'stop' && end) stop(); else if (a === 'quit') { alive = false; clearInterval(timer); awake(false); document.removeEventListener('visibilitychange', vis); root.onclick = null; onQuit(); } };
  ready();
}
