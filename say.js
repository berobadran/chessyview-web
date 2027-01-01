// The coach's box: who is talking and about what, then one speech bubble for each thing there is to say, with its name on top.
import { figures } from './figures.js';
const el = (tag, name, ...kids) => { const e = document.createElement(tag); e.className = name; e.append(...kids.flat(3).filter(k => k || k === 0).map(figures)); return e; };
export const says = (topic, ...words) => el('div', 'says', el('b', 'topic', topic), el('p', 'why', ...words));
export function coachBox(tone, title, small, ...kids) {
  const chip = el('span', 'chip'), text = el('span', ''), line = document.createElement('small'), box = el('section', 'lesson ' + tone);
  chip.setAttribute('aria-hidden', 'true'); chip.innerHTML = document.getElementById('knight').outerHTML.replace(' id="knight"', '');
  line.append(figures(small)); text.append(line, figures(title)); box.setAttribute('aria-label', 'Coach'); box.setAttribute('aria-live', 'polite');
  box.append(el('h3', '', chip, text), ...kids.flat(3).filter(Boolean)); return box;
}
// The end of a line to learn, said so plainly that nobody waits for another move.
export const finished = text => { const p = el('p', 'finished', el('span', '', el('b', '', 'Main line complete'), text)); p.setAttribute('role', 'status'); p.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m7 12.5 3.4 3.4L17 9"/></svg>'); return p; };
