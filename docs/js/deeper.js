// What goes beyond single forms: when a grammar lesson comes back, how a session is divided, and which conversation or text is next. Pure.
import { SHARE } from './session.js';
// ---- Lessons come back ----
// Misses on a topic since you last read its lesson, across days and wherever they happen. Three right in a row clears one odd slip.
export const MISSES = 2;
// slip: [what you wrote, what was right], shown above the lesson when it returns.
export const miss = (m, id, ok, t, slip = null) => { const o = m[id] || { n: 0, r: 0 }, clear = ok && o.r + 1 >= 3, u = clear ? [] : [...(o.u || []), ...(!ok && slip ? [slip] : [])].slice(-2); return { ...m, [id]: { n: clear ? 0 : o.n + (ok ? 0 : 1), r: ok ? o.r + 1 : 0, t, u } }; };
export const due = (m, id) => (m[id]?.n || 0) >= MISSES;
export const read = (m, id, t) => ({ ...m, [id]: { n: 0, r: 0, t } });
// The topic that explains when to use each tense.
export const TOPIC = { presente: 'presente', passatoProssimo: 'passato-imperfetto', imperfetto: 'passato-imperfetto', futuro: 'futuro', condizionale: 'condizionale', congPresente: 'congiuntivo-presente', congImperfetto: 'congiuntivo-imperfetto' };
// ---- Dividing the session ----
// Once most tenses are solid, more tables teach little: that time goes to using the language instead.
export const USING = { words: 0.22, forms: 0.15, grammar: 0.26, talk: 0.37 }, BUILDING = { words: 0.22, forms: 0.22, grammar: 0.26, talk: 0.3 };
// lv: where the check put each side, from 0 (A1) to 6. A side a level or more behind the others gets extra time, taken from the strongest. Forms never gain: gaps there are
// filled verb by verb anyway, and more tables are no way to get to using the language.
export function shares({ solid = 0, done = 0, lv = null } = {}) {
  const s = { ...(solid >= 5 || done >= 8 ? USING : BUILDING) }; if (!lv) return s;
  const L = Object.keys(SHARE).filter(k => lv[k] != null).sort((a, b) => lv[a] - lv[b]), lo = L.find(k => k !== 'forms'), hi = L.at(-1);
  if (lo && lo !== hi && lv[hi] - lv[lo] >= 1) { s[lo] += 0.06; s[hi] -= 0.06; } return s;
}
// ---- What's next ----
const LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
// Least done first, then nearest your level. Something you got through badly comes back sooner than something new that is far off.
export const next = (L, had = {}, level = 2) => [...L].map((x, i) => ({ x, i, n: had[x.id]?.n || 0, t: had[x.id]?.t || 0, d: Math.abs(LV.indexOf(x.level) - level) })).sort((a, b) => a.n - b.n || a.d - b.d || a.t - b.t || a.i - b.i)[0]?.x || null;
// How each step beyond the form is going: the last thirty answers of each kind.
export const KEEP = 30;
export const note = (d, k, ok) => ({ ...d, [k]: [...(d?.[k] || []), ok ? 1 : 0].slice(-KEEP) });
export function depth(log, d = {}) {
  const f = [], c = []; for (let i = log.length; i-- && (f.length < KEEP || c.length < KEEP);) { const l = log[i]; if (!l.r || !l.id) continue; if (/:use:/.test(l.id)) c.length < KEEP && c.push(l.r > 1); else if (/:c:|:pp$/.test(l.id)) f.length < KEEP && f.push(l.r > 1); }
  return [['Making the form', f], ['Choosing the tense', c], ['In a connected text', d.text || []], ['Whole sentences', d.say || []], ['In conversation', d.talk || []]].map(([name, L]) => ({ name, n: L.length, rate: L.length ? L.filter(Boolean).length / L.length : 0 }));
}
// ---- Reading ----
// A reading and a text with missing verbs share one place in the day: whichever you had longer ago is next, a reading first.
const last = had => Math.max(0, ...Object.values(had || {}).map(x => x.t || 0));
export const readNext = (reads, texts) => last(reads) <= last(texts);
