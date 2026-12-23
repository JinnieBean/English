/* Character writing practice (chinese_hanzi.html): watch the stroke order, then
 * write it. Strokes are drawn and checked by Hanzi Writer (MIT); its stroke data
 * is under the Arphic Public License, so the on-page credit has to stay. */
import { escapeHtml } from './utils.js';
import { markedPinyin } from './chinese-pinyin-data.js';
import { HANZI_GROUPS } from './chinese-hanzi-data.js';
import { PLAY_ICON, play, stopAudio } from './chinese-audio.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/index.esm.js';
const STROKES = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/';
const STORE_KEY = 'tn-zh-hanzi-v1'; // { written: ["一", …] }
const LOAD_ERROR = 'Could not load the strokes. Check your connection and reload the page.';

const app = document.getElementById('hanzi-app');
let group = null;
let index = 0;
let writer = null;

/* ---------- Progress ---------- */
const written = new Set((() => {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE_KEY));
        return Array.isArray(saved?.written) ? saved.written : [];
    } catch { return []; }
})());
function markWritten(hanzi) {
    written.add(hanzi);
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ written: [...written] })); } catch { /* storage blocked */ }
}

/* ---------- Views ---------- */
const focus = (selector) => app.querySelector(selector)?.focus({ preventScroll: true });
const say = (text) => { const el = document.getElementById('zh-write-status'); if (el) el.textContent = text; };
const showError = (text) => { const el = document.getElementById('zh-error'); if (el) el.textContent = text; };

function renderHome() {
    stopAudio();
    group = null;
    writer = null;
    app.innerHTML = `
        <h2 class="zh-title" tabindex="-1">Write characters</h2>
        <p class="zh-lead">Watch how each character is written, then write it with your finger or mouse. The radical is shown in teal.</p>
        <div class="zh-decks">${HANZI_GROUPS.map(g => `
            <button type="button" class="zh-deck" data-group="${g.id}">
                <span class="zh-deck-title">${escapeHtml(g.title)}</span>
                <span class="zh-deck-note" lang="vi">${escapeHtml(g.note)}</span>
                <span class="zh-deck-count">${g.chars.filter(c => written.has(c.hanzi)).length} / ${g.chars.length} written</span>
            </button>`).join('')}</div>`;
}

function renderCharacter() {
    stopAudio();
    const c = group.chars[index];
    app.innerHTML = `
        <div class="zh-study">
            <button type="button" class="zh-back" data-act="home">&larr; All groups</button>
            <div class="zh-study-head">
                <h2>${escapeHtml(group.title)}</h2>
                <span class="zh-counter">${index + 1} / ${group.chars.length}</span>
            </div>
            <div class="zh-thumbs">${group.chars.map((x, i) => `
                <button type="button" class="zh-thumb ${written.has(x.hanzi) ? 'is-written' : ''}" data-index="${i}" lang="zh-CN"
                    aria-label="${x.hanzi}${written.has(x.hanzi) ? ', written' : ''}" ${i === index ? 'aria-current="true"' : ''}>${x.hanzi}</button>`).join('')}</div>
            <div class="zh-write">
                <div class="zh-paper" id="zh-paper" role="img" aria-label="${c.hanzi}"></div>
                <div class="zh-char-info">
                    <div class="zh-char-sound"><span class="zh-pinyin" lang="zh-Latn">${markedPinyin(c.syllable, c.tone)}</span>
                        <button type="button" class="zh-play" data-act="sound" aria-label="Play ${markedPinyin(c.syllable, c.tone)}">${PLAY_ICON}</button></div>
                    <p class="zh-char-meaning" lang="vi">${escapeHtml(c.meaning)}</p>
                    <p lang="vi">Hán Việt: <strong>${escapeHtml(c.hanviet)}</strong></p>
                    <p class="zh-char-hint" lang="vi">${escapeHtml(c.hint)}</p>
                </div>
            </div>
            <p class="zh-write-status" id="zh-write-status" aria-live="polite">Watch the strokes, then write it yourself.</p>
            <div class="zh-tools">
                <button type="button" class="fc-btn fc-btn-prev" data-act="watch">Watch</button>
                <button type="button" class="fc-btn fc-btn-next" data-act="write">Write</button>
                <button type="button" class="fc-btn fc-btn-prev" data-act="prev" ${index ? '' : 'disabled'}>&larr; Previous</button>
                <button type="button" class="fc-btn fc-btn-prev" data-act="next" ${index + 1 < group.chars.length ? '' : 'disabled'}>Next &rarr;</button>
            </div>
            <p class="zh-error" id="zh-error" role="alert"></p>
        </div>`;
    createWriter(c.hanzi);
}

async function createWriter(hanzi) {
    writer = null;
    const paper = document.getElementById('zh-paper');
    try {
        const { default: HanziWriter } = await import(LIBRARY);
        const res = await fetch(`${STROKES}${encodeURIComponent(hanzi)}.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const strokes = await res.json();
        if (!paper.isConnected) return; // moved on while loading
        // Fixed colours: the sheet looks like paper in both themes
        writer = HanziWriter.create(paper, hanzi, {
            width: 280, height: 280, padding: 18,
            strokeColor: '#3b2a20', radicalColor: '#0d7078', outlineColor: '#ded5c8',
            drawingColor: '#3b2a20', highlightColor: '#d4553a', drawingWidth: 22,
            strokeAnimationSpeed: 1, delayBetweenStrokes: 350,
            charDataLoader: () => strokes
        });
        writer.strokeCount = strokes.strokes.length;
    } catch {
        if (paper.isConnected) showError(LOAD_ERROR);
    }
}

/* ---------- Actions ---------- */
function go(to) {
    if (to < 0 || to >= group.chars.length) return;
    index = to;
    renderCharacter();
}

function watch() {
    if (!writer) return;
    say('Watch the order and direction of each stroke.');
    writer.animateCharacter();
}

function write() {
    if (!writer) return;
    const { hanzi } = group.chars[index];
    const total = writer.strokeCount;
    say(`Draw stroke 1 of ${total}.`);
    writer.quiz({
        showHintAfterMisses: 2,
        onMistake: ({ strokeNum, mistakesOnStroke }) =>
            say(mistakesOnStroke > 1 ? `Follow the hint for stroke ${strokeNum + 1}.` : `Not quite. Try stroke ${strokeNum + 1} again.`),
        onCorrectStroke: ({ strokeNum, strokesRemaining }) => {
            if (strokesRemaining) say(`Good. Now stroke ${strokeNum + 2} of ${total}.`);
        },
        onComplete: ({ totalMistakes }) => {
            markWritten(hanzi);
            app.querySelector('.zh-thumb[aria-current]')?.classList.add('is-written');
            say(totalMistakes ? `Done, with ${totalMistakes} ${totalMistakes === 1 ? 'mistake' : 'mistakes'}. Write it again to improve.` : 'Perfect, no mistakes.');
        }
    });
}

async function sound() {
    const c = group.chars[index];
    showError('');
    const ok = await play(c.syllable, c.tone, app.querySelector('[data-act="sound"]'));
    if (!ok) showError('Could not play this sound. Check your connection and try again.');
}

const actions = {
    home: () => { renderHome(); focus('.zh-title'); },
    prev: () => { go(index - 1); focus('[data-act="prev"]:not(:disabled), [data-act="next"]'); },
    next: () => { go(index + 1); focus(index + 1 < group.chars.length ? '[data-act="next"]' : '[data-act="prev"]'); },
    watch, write, sound
};

app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.group) {
        group = HANZI_GROUPS.find(g => g.id === b.dataset.group);
        go(0);
        focus('[data-act="watch"]');
        window.scrollTo(0, 0);
    } else if (b.dataset.index) {
        go(Number(b.dataset.index));
        focus('.zh-thumb[aria-current]');
    } else if (b.dataset.act) actions[b.dataset.act]();
});

document.addEventListener('keydown', (e) => {
    if (!group || app.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (index) actions.prev(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (index + 1 < group.chars.length) actions.next(); }
    else if (!e.repeat && (e.key === 'a' || e.key === 'A')) sound();
});

renderHome();
