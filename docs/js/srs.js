// Scheduling: a thin layer over ts-fsrs (FSRS-6). Cards are stored as plain JSON with ms timestamps.
import '../vendor/ts-fsrs.umd.js';
const F = globalThis.FSRS;
export const DAY = 864e5;
let engine = F.fsrs({ request_retention: 0.9, enable_fuzz: true, maximum_interval: 365 });
export const setRetention = r => { engine = F.fsrs({ request_retention: r, enable_fuzz: true, maximum_interval: 365 }); };
const out = (id, c) => ({ id, due: +c.due, s: c.stability, d: c.difficulty, sd: c.scheduled_days, reps: c.reps, lapses: c.lapses, step: c.learning_steps, state: c.state, last: c.last_review ? +c.last_review : null });
const inn = c => ({ due: new Date(c.due), stability: c.s, difficulty: c.d, scheduled_days: c.sd, reps: c.reps, lapses: c.lapses, learning_steps: c.step, state: c.state, ...(c.last ? { last_review: new Date(c.last) } : {}) });
export const fresh = (id, now) => out(id, F.createEmptyCard(new Date(now)));
export const review = (rec, rating, now) => out(rec.id, engine.next(inn(rec), new Date(now), rating).card);
export const recall = (rec, now) => (rec.state === 0 || !rec.last ? 0 : engine.retrievability(inn(rec), new Date(now)));
export const preview = (rec, now) => [1, 2, 3, 4].map(r => review(rec, r, now).due - now);
// A card you already know, from the placement check: starts mid-interval so due dates spread out.
export const seeded = (id, days, now, frac = 0.5, difficulty = 5) => ({ id, due: Math.round(now + days * (1 - frac) * DAY), s: days, d: difficulty, sd: Math.max(1, Math.round(days)), reps: 1, lapses: 0, step: 0, state: 2, last: Math.round(now - days * frac * DAY), seeded: 1 });
export const human = ms => ms < 36e5 ? Math.max(1, Math.round(ms / 6e4)) + ' min' : ms < DAY ? Math.round(ms / 36e5) + ' h' : ms < 60 * DAY ? Math.round(ms / DAY) + ' d' : Math.round(ms / (30.4 * DAY)) + ' mo';
