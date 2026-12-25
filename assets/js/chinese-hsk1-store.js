/* HSK 1 progress, kept in this browser only and apart from every other progress
 * store: { done: [lesson ids], best: { id: percent }, known: [words], last: id,
 * hide: ["pinyin", "meaning"] } */
const KEY = 'tn-zh-hsk1-v1';

function load() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: start over */ }
    const list = (v) => new Set(Array.isArray(v) ? v : []);
    return {
        done: list(saved?.done),
        best: saved?.best && typeof saved.best === 'object' ? saved.best : {},
        known: list(saved?.known),
        last: Number.isInteger(saved?.last) ? saved.last : null,
        hide: list(saved?.hide)
    };
}
export const progress = load();

export function save() {
    const { done, best, known, last, hide } = progress;
    try {
        localStorage.setItem(KEY, JSON.stringify({ done: [...done], best, known: [...known], last, hide: [...hide] }));
    } catch { /* storage blocked */ }
}

/** Turn a value in one of the sets on or off. */
export function mark(name, value, on) {
    progress[name][on ? 'add' : 'delete'](value);
    save();
}
