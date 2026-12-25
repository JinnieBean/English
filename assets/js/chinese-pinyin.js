/* Pinyin flashcards (chinese_pinyin.html): one card per syllable, four tones
 * on the back. ?deck=<id> opens a deck; without it the deck picker shows.
 * Progress stays in localStorage, separate from the English progress store. */
import { escapeHtml } from './utils.js';
import { PINYIN_DECKS, TONE_CONTOURS, markedPinyin, plainPinyin, splitSyllable } from './chinese-pinyin-data.js';
import { PLAY_ICON, clearClips, play, preload, stopAudio } from './chinese-audio.js';

const STORE_KEY = 'tn-zh-pinyin-v1';
const app = document.getElementById('pinyin-app');

/* ---------- Progress ---------- */
function loadKnown() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE_KEY));
        return new Set(Array.isArray(saved?.known) ? saved.known : []);
    } catch { return new Set(); }
}
const known = loadKnown();
function setKnown(syllable, isKnown) {
    if (isKnown) known.add(syllable); else known.delete(syllable);
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ known: [...known] })); } catch { /* storage blocked */ }
}
const knownIn = (cards) => cards.filter(c => known.has(c.syllable)).length;

/* ---------- Audio ---------- */
function preloadCard(card) {
    card?.tones.forEach(t => preload(card.syllable, t.tone));
}
async function playTone(tone) {
    showError('');
    const btn = app.querySelector(`.zh-face:not([inert]) [data-tone="${tone}"]`);
    const ok = await play(cards[index].syllable, tone, btn);
    if (!ok) showError('Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.');
}
function showError(text) {
    const el = document.getElementById('zh-error');
    if (el) el.textContent = text;
}

/* ---------- Session ---------- */
let deck = null;
let cards = [];
let index = 0;
let flipped = false;
let done = false;
let lastTone = 1;

function shuffled(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function start(list) {
    stopAudio();
    cards = list;
    index = 0;
    flipped = false;
    done = false;
    lastTone = 1;
    renderStudy();
}

function go(to) {
    if (to < 0) return;
    stopAudio();
    flipped = false;
    lastTone = 1;
    if (to >= cards.length) done = true;
    else { index = to; done = false; }
    renderStudy();
}

function grade(isKnown) {
    if (done) return;
    setKnown(cards[index].syllable, isKnown);
    go(index + 1);
}

function flip() {
    if (done) return;
    stopAudio();
    flipped = !flipped;
    // Toggle classes instead of re-rendering so the CSS turn can animate
    app.querySelector('[data-card]').classList.toggle('is-flipped', flipped);
    app.querySelector('.zh-front').inert = flipped;
    app.querySelector('.zh-back-face').inert = !flipped;
}

/* ---------- Views ---------- */
function renderDecks() {
    document.title = "Pinyin — Thor's Notes";
    app.innerHTML = `
        <h2 class="zh-title" tabindex="-1">Pinyin</h2>
        <p class="zh-lead">Chọn một nhóm thanh mẫu. Mỗi thẻ là một âm tiết, mặt sau có đủ bốn thanh để nghe.</p>
        <div class="zh-decks">${PINYIN_DECKS.map(d => {
            const n = knownIn(d.cards);
            return `
            <a class="zh-deck" href="?deck=${d.id}#practice" data-deck="${d.id}">
                <span class="zh-deck-title">${escapeHtml(d.title)}</span>
                <span class="zh-deck-note">${escapeHtml(d.note)}</span>
                <span class="zh-deck-count">${n} / ${d.cards.length} đã thuộc</span>
                <span class="zh-bar" aria-hidden="true"><span style="width:${(n / d.cards.length) * 100}%"></span></span>
            </a>`;
        }).join('')}</div>`;
}

function frontHtml(card) {
    const split = splitSyllable(card.syllable);
    return `<div class="zh-face zh-front">
        <div class="zh-syllable" lang="zh-Latn">${plainPinyin(card.syllable)}</div>
        <div class="zh-split">${split || 'không có thanh mẫu'}</div>
        <button type="button" class="zh-play" data-tone="1">${PLAY_ICON} Thanh 1</button>
        <p class="zh-hint">Lật thẻ để so sánh bốn thanh</p>
    </div>`;
}

function backHtml(card) {
    return `<div class="zh-face zh-back-face" inert><ul class="zh-tones">${card.tones.map(t => {
        const pinyin = markedPinyin(card.syllable, t.tone);
        return `<li class="zh-tone">
            <svg class="zh-contour" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Thanh ${t.tone}"><path d="${TONE_CONTOURS[t.tone - 1]}"/></svg>
            <span class="zh-pinyin" lang="zh-Latn">${pinyin}</span>
            <span class="zh-hanzi" lang="zh-CN">${escapeHtml(t.hanzi) || '—'}</span>
            <span class="zh-meaning" lang="vi">${escapeHtml(t.meaning)}</span>
            <button type="button" class="zh-play" data-tone="${t.tone}" aria-label="Nghe ${pinyin}">${PLAY_ICON}</button>
        </li>`;
    }).join('')}</ul></div>`;
}

function renderStudy() {
    // Re-rendering replaces the buttons, so put keyboard focus back afterwards
    const focused = app.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    const card = cards[index];
    const unknown = deck.cards.length - knownIn(deck.cards);
    const progress = done ? 100 : ((index + 1) / cards.length) * 100;

    document.title = `${deck.title} · Pinyin — Thor's Notes`;
    app.innerHTML = `
        <div class="zh-study">
            <a class="zh-back" href="chinese_pinyin.html#practice" data-deck="">&larr; Tất cả các nhóm</a>
            <div class="zh-study-head">
                <h2>${escapeHtml(deck.title)}</h2>
                <span class="zh-counter" aria-live="polite">${done ? 'Xong' : `${index + 1} / ${cards.length}`}</span>
            </div>
            <div class="zh-bar" aria-hidden="true"><span style="width:${progress}%"></span></div>
            ${done ? `
            <div class="zh-card"><div class="zh-face">
                <div class="fc-summary-title">Hết thẻ rồi!</div>
                <p class="fc-summary-text">${knownIn(cards)} / ${cards.length} âm tiết đã thuộc.</p>
            </div></div>` : `
            <div class="zh-card ${known.has(card.syllable) ? 'is-known' : ''}" data-card><div class="zh-card-inner">${frontHtml(card)}${backHtml(card)}</div></div>
            <div class="zh-actions">
                <button type="button" class="fc-btn fc-btn-unknown" data-act="unknown" title="Chưa thuộc (1)">&#10007; Chưa thuộc</button>
                <button type="button" class="fc-btn fc-btn-prev" data-act="prev" title="Thẻ trước (&larr;)" ${index === 0 ? 'disabled' : ''}>&larr; Trước</button>
                <button type="button" class="fc-btn fc-btn-flip" data-act="flip" title="Lật thẻ (phím cách)">Lật</button>
                <button type="button" class="fc-btn fc-btn-next" data-act="next" title="Thẻ sau (&rarr;)">Sau &rarr;</button>
                <button type="button" class="fc-btn fc-btn-known" data-act="known" title="Đã thuộc (2)">&#10003; Đã thuộc</button>
            </div>`}
            <div class="zh-tools">
                <button type="button" class="fc-btn fc-btn-prev" data-act="shuffle">Trộn thẻ</button>
                ${unknown ? `<button type="button" class="fc-btn fc-btn-prev" data-act="unknown-only">Học thẻ chưa thuộc (${unknown})</button>` : ''}
                <button type="button" class="fc-btn fc-btn-prev" data-act="restart">Học lại từ đầu</button>
            </div>
            <p class="zh-error" id="zh-error" role="alert"></p>
        </div>`;

    if (focused) (app.querySelector(`[data-act="${focused}"]:not(:disabled)`) || app.querySelector('[data-act]:not(:disabled)'))?.focus();
    if (!done) {
        preloadCard(card);
        preloadCard(cards[index + 1]);
    }
}

/* ---------- Routing ---------- */
function route() {
    stopAudio();
    clearClips();
    const id = new URLSearchParams(location.search).get('deck');
    deck = PINYIN_DECKS.find(d => d.id === id) || null;
    if (deck) start(deck.cards);
    else renderDecks();
}

const ACTIONS = {
    unknown: () => grade(false),
    known: () => grade(true),
    prev: () => go(done ? cards.length - 1 : index - 1),
    next: () => { if (!done) go(index + 1); },
    flip,
    shuffle: () => start(shuffled(cards)),
    restart: () => start(deck.cards),
    'unknown-only': () => start(deck.cards.filter(c => !known.has(c.syllable)))
};

app.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-deck]');
    if (link) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return; // new tab / window
        e.preventDefault();
        history.pushState(null, '', link.href);
        route();
        window.scrollTo(0, 0);
        app.querySelector('.zh-title, [data-act="flip"]')?.focus({ preventScroll: true });
        return;
    }
    const tone = e.target.closest('[data-tone]');
    if (tone) {
        lastTone = Number(tone.dataset.tone);
        playTone(lastTone);
        return;
    }
    const act = e.target.closest('[data-act]');
    if (act) { ACTIONS[act.dataset.act](); return; }
    if (e.target.closest('[data-card]')) flip();
});

document.addEventListener('keydown', (e) => {
    if (!deck || app.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const onControl = e.target.closest('button, a');
    switch (e.key) {
        case ' ': case 'Enter':
            if (onControl) return; // let the focused control do its own thing
            e.preventDefault(); flip(); break;
        case 'ArrowLeft': e.preventDefault(); ACTIONS.prev(); break;
        case 'ArrowRight': e.preventDefault(); ACTIONS.next(); break;
        case '1': grade(false); break;
        case '2': grade(true); break;
        case 'a': case 'A': if (!done) playTone(lastTone); break;
    }
});

window.addEventListener('popstate', route);
route();
