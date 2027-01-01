// The last things done in Practice, newest first, one of each kind, so the newest that can still go on is offered first.
import { prefs } from './store.js';
export const recent = () => (Array.isArray(prefs.get().recent) ? prefs.get().recent : []);
export const mark = x => prefs.set({ ...prefs.get(), recent: [x, ...recent().filter(y => y.k !== x.k)].slice(0, 8) });
export const unmark = k => { if (recent().some(x => x.k === k)) prefs.set({ ...prefs.get(), recent: recent().filter(x => x.k !== k) }); };
