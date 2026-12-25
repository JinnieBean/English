/* The syllables of a word, on hovering it (or reaching it with Tab): the label swells out of
 * the word as one body of glass, holds on by a neck that thins and snaps, and its syllables
 * arrive one after another. Leaving plays the same motion backwards.
 *
 * The motion follows Select and GlassPopup of Liquid Glass UI (MIT, notice in
 * assets/licenses/liquid-glass.txt), redrawn with an outline and CSS instead of WebGL.
 * Styles: .syl-pop in courses.css. */
import { clamp, spring, move } from './tab-lens.js';

const OPEN = { response: .36, damping: .76 };   // the label growing
const HOLD = { response: .12, damping: 1 };     // the neck gathering
const THIN = { response: .3, damping: 1 };      // the neck thinning
const RETRACT = { response: .2, damping: .6 };  // what is left of it, once it has snapped
const DETACH = .55;     // how far open the label lets go
const GAP = 11;         // px between the word's glass and the label
const PAD = 40;         // px of room around both, for the shadow
const WAIT = 70;        // ms a pointer must rest on a word
const BACK = 2.2;       // closing is this much faster than opening
const FIRST = .62, EACH = .05, FADE = .2; // the syllables: how far open the first one starts; seconds
const WORDS = '.vocab-word[data-syllables], .wf-form-title[data-syllables]';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const n = (v) => v.toFixed(2);

let pop = null, waiting = 0, count = 0;

function capsule({ l, t, w, h }) {
    const r = Math.max(0, Math.min(w, h) / 2);
    return `M${n(l + r)} ${n(t)}H${n(l + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(l + w - r)} ${n(t + h)}H${n(l + r)}A${n(r)} ${n(r)} 0 0 1 ${n(l + r)} ${n(t)}Z`;
}
/** Between the label's lower edge and the word's upper one: narrowest half way, 2 * half wide. */
function neck(x, top, bottom, half, flare) {
    const out = half + flare, c = half - flare / 3;
    return `M${n(x - out)} ${n(top - 1)}H${n(x + out)}V${n(top)}C${n(x + c)} ${n(top)} ${n(x + c)} ${n(bottom)} ${n(x + out)} ${n(bottom)}V${n(bottom + 1)}H${n(x - out)}V${n(bottom)}C${n(x - c)} ${n(bottom)} ${n(x - c)} ${n(top)} ${n(x - out)} ${n(top)}Z`;
}
/** What hangs from an edge after the neck has snapped. */
function drop(x, edge, long, wide) {
    const y = edge + long, side = long > 0 ? 1 : -1; // both run clockwise, as the other shapes do
    return `M${n(x + side * wide)} ${n(edge)}C${n(x + side * wide * .35)} ${n(edge)} ${n(x + side * 2)} ${n(y)} ${n(x)} ${n(y)}C${n(x - side * 2)} ${n(y)} ${n(x - side * wide * .35)} ${n(edge)} ${n(x - side * wide)} ${n(edge)}Z`;
}

function build(word) {
    const id = `syl-${++count}`;
    const el = document.createElement('span');
    el.className = 'syl-pop';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<span class="syl-glass"></span><svg><defs>
        <mask id="${id}-out" maskUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="#fff"/><path fill="#000"/></mask>
        <clipPath id="${id}-in"><path/></clipPath></defs>
        <g mask="url(#${id}-out)"><path class="syl-shadow"/><path class="syl-line"/></g>
        <g clip-path="url(#${id}-in)"><path class="syl-light"/></g></svg><span class="syl-text"></span>`;
    const text = el.querySelector('.syl-text');
    // "clas·si·cal mu·sic": each syllable takes its dot or space along
    for (const part of word.dataset.syllables.match(/[^·‧•\s-]+[·‧•\s-]*|[·‧•\s-]+/g) || []) {
        text.append(Object.assign(document.createElement('span'), { textContent: part }));
    }
    word.append(el);

    // The word itself, without what follows it (its part of speech)
    const range = document.createRange();
    const node = [...word.childNodes].find(c => c.nodeType === 3 && c.data.trim());
    range.selectNodeContents(node || word);
    if (node) {
        range.setStart(node, node.data.search(/\S/));
        range.setEnd(node, node.data.trimEnd().length);
    }
    const from = range.getClientRects()[0] || word.getBoundingClientRect();
    const own = text.getBoundingClientRect();
    const w = own.width, h = own.height, edge = document.documentElement.clientWidth - 8;
    const a = { l: from.left - 10, t: from.top + 1, w: from.width + 20, h: from.height + 3 }; // lower: room for p and g
    const b = { l: clamp(a.l + a.w / 2 - w / 2, 8, Math.max(8, edge - w)), t: a.t - GAP - h, w, h };
    // The layer's own corner, wherever the word's box puts it
    const home = el.getBoundingClientRect();
    const left = Math.min(a.l, b.l) - PAD, top = b.t - PAD;
    const size = { w: Math.max(a.l + a.w, b.l + b.w) + PAD - left, h: a.t + a.h + PAD - top };
    el.style.cssText = `left:${n(left - home.left)}px;top:${n(top - home.top)}px;width:${n(size.w)}px;height:${n(size.h)}px`;
    for (const box of [a, b]) { box.l -= left; box.t -= top; }
    text.style.left = `${n(b.l)}px`;
    text.style.top = `${n(b.t)}px`;
    return {
        el, word, a, b, text, letters: [...text.children],
        glass: el.querySelector('.syl-glass'), light: el.querySelector('.syl-light'),
        paths: [...el.querySelectorAll('path')],
        open: spring(), hold: spring(), tip: spring(), snapped: false, reveal: 0,
        film: [], back: null, time: 0, frame: 0
    };
}

function draw(p, { open: t, hold, tip, snapped, reveal }) {
    const { a, b } = p;
    const on = smooth(0, .16, t);
    const word = { l: a.l + a.w * .06 * (1 - on), t: a.t + a.h * .12 * (1 - on), w: a.w * (1 - .12 * (1 - on)), h: a.h * (1 - .24 * (1 - on)) };
    // It starts inside the word; its upper edge leads, the lower one leans back while held
    const start = Math.min(a.w * .6, b.w);
    const w = lerp(start, b.w, smooth(0, .7, t)) * (t > 1 ? 1 + (t - 1) * .35 : 1);
    const under = lerp(a.t + a.h * .5, b.t + b.h, smooth(.05, .8, t)) + 5 * hold * smooth(.3, .7, t) - (t > 1 ? (t - 1) * 14 : 0);
    const over = Math.min(lerp(a.t + a.h * .35, b.t, t), under - 10);
    const middle = lerp(a.l + a.w / 2, b.l + b.w / 2, smooth(0, .7, t));
    const label = { l: middle - w / 2, t: over, w, h: under - over };
    const gap = word.t - under;
    const x = clamp(middle, word.l + word.h / 2, word.l + word.w - word.h / 2);
    let d = capsule(word) + capsule(label);
    if (gap > .2) {
        if (!snapped) d += neck(x, under, word.t, Math.min(a.w * .3, 34) * hold, Math.min(gap * 1.3, 16));
        else if (Math.abs(tip) > .3) d += drop(x, under, tip, 9) + drop(x, word.t, -tip * .8, 10);
    }
    p.paths.forEach(path => path.setAttribute('d', d));
    p.glass.style.clipPath = `path("${d}")`;
    p.el.style.opacity = n(smooth(0, .1, t));
    p.light.style.opacity = n(snapped ? 1 - clamp(Math.abs(tip) / 6) : 0); // it would show the seams of the neck
    p.text.style.transform = `translateY(${n(label.t + label.h / 2 - (b.t + b.h / 2))}px)`;
    p.letters.forEach((letter, i) => {
        const seen = smooth(0, FADE, reveal - i * EACH);
        letter.style.opacity = n(seen);
        letter.style.transform = `translateY(${n(6 * (1 - seen))}px)`;
        letter.style.filter = seen < 1 ? `blur(${n(4 * (1 - seen))}px)` : '';
    });
}

function step(now) {
    const p = pop;
    if (!p) return;
    const dt = Math.min((now - (p.time || now - 16)) / 1000, .034);
    p.time = now;
    if (p.back !== null) { // the opening, backwards
        p.back -= dt * BACK;
        while (p.film.length > 1 && p.film.at(-1).at > p.back) p.film.pop();
        if (p.back <= 0) { remove(); return; }
        draw(p, p.film.at(-1));
        p.frame = requestAnimationFrame(step);
        return;
    }
    let moving = move(p.open, 1, OPEN, dt, 60);
    const held = p.open.x < DETACH && !p.snapped;
    moving = move(p.hold, held ? 1 : 0, held ? HOLD : THIN, dt, 40) || moving;
    if (!held && !p.snapped && p.hold.x < .07) {
        p.snapped = true;
        p.tip.x = GAP / 2;
        p.open.v += 1.1; // the jolt
    }
    if (p.snapped) moving = move(p.tip, 0, RETRACT, dt) || moving;
    if (p.open.x > FIRST || p.reveal) p.reveal += dt;
    const last = p.letters.length * EACH + FADE;
    const shot = { at: (p.film.at(-1)?.at || 0) + dt, open: p.open.x, hold: p.hold.x, tip: p.tip.x, snapped: p.snapped, reveal: Math.min(p.reveal, last), v: [p.open.v, p.hold.v, p.tip.v] };
    p.film.push(shot);
    draw(p, shot);
    p.frame = moving || p.reveal < last || !p.snapped ? requestAnimationFrame(step) : 0;
}

function remove() {
    if (!pop) return;
    cancelAnimationFrame(pop.frame);
    pop.word.classList.remove('is-spelled');
    pop.el.remove();
    pop = null;
}
function run(p) {
    if (p.frame) return;
    p.time = 0;
    p.frame = requestAnimationFrame(step);
}
function show(word) {
    clearTimeout(waiting);
    if (pop?.word === word) {
        if (pop.back === null) return;
        // Back before it was gone: it carries on from where it is
        const s = pop.film.at(-1);
        Object.assign(pop, { back: null, snapped: s.snapped, reveal: s.reveal, open: { x: s.open, v: s.v[0] }, hold: { x: s.hold, v: s.v[1] }, tip: { x: s.tip, v: s.v[2] } });
        run(pop);
        return;
    }
    remove();
    word.classList.add('is-spelled');
    pop = build(word);
    if (calm.matches) draw(pop, { open: 1, hold: 0, tip: 0, snapped: true, reveal: 99 });
    else run(pop);
}
function hide(word) {
    clearTimeout(waiting);
    if (pop?.word !== word || pop.back !== null) return;
    if (calm.matches || !pop.film.length) { remove(); return; }
    pop.back = pop.film.at(-1).at;
    run(pop);
}

export function initSyllables() {
    const wordOf = (e) => e.target.closest?.(WORDS);
    document.addEventListener('mouseover', (e) => {
        const word = wordOf(e);
        if (!word || word.contains(e.relatedTarget)) return;
        clearTimeout(waiting);
        waiting = setTimeout(show, WAIT, word);
    });
    document.addEventListener('mouseout', (e) => {
        const word = wordOf(e);
        if (word && !word.contains(e.relatedTarget) && !word.matches(':focus-visible')) hide(word);
    });
    document.addEventListener('focusin', (e) => { const word = wordOf(e); if (word?.matches(':focus-visible')) show(word); });
    document.addEventListener('focusout', (e) => { const word = wordOf(e); if (word && !word.matches(':hover')) hide(word); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop) hide(pop.word); });
    window.addEventListener('resize', remove);
}
