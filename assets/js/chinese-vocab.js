/* HSK 1 word list (chinese_vocab.html): search and filter, or go through the
 * same words as cards. ?lesson=3 picks a lesson and #cards opens the cards. */
import { escapeHtml } from './utils.js';
import { LESSONS, WORDS, WORD_TYPES } from './chinese-hsk1-data.js';
import { mark, progress } from './chinese-hsk1-store.js';
import { enableSounds, han, latin, wordButton } from './chinese-hsk1-view.js';
import { stopSpeech } from './chinese-speech.js';
import { shuffled } from './chinese-quiz.js';
import { initGlassSwitch } from './tab-lens.js';

const app = document.getElementById('vocab-app');
const asked = Number(new URLSearchParams(location.search).get('lesson'));
const state = { text: '', lesson: LESSONS.some(l => l.id === asked) ? asked : 0, fresh: false, cards: location.hash === '#cards' };

app.innerHTML = `
    <h2 class="zh-title">Từ vựng HSK 1</h2>
    <p class="zh-lead" id="vocab-count" aria-live="polite"></p>
    <div class="zh-tabs"><div class="zh-segment zh-switch" role="group" aria-label="Cách xem">
        <button type="button" data-view="list">Danh sách</button>
        <button type="button" data-view="cards">Thẻ ghi nhớ</button>
    </div></div>
    <form class="zh-search" autocomplete="off">
        <input type="search" name="text" placeholder="Tìm chữ Hán, pinyin hoặc nghĩa" aria-label="Tìm từ">
        <select name="lesson" aria-label="Bài"><option value="0">Tất cả các bài</option>${LESSONS.map(l =>
            `<option value="${l.id}">Bài ${l.id}: ${escapeHtml(l.title)}</option>`).join('')}</select>
        <label><input type="checkbox" name="fresh"> Chưa thuộc</label>
    </form>
    <div id="vocab-view"></div>
    <p class="zh-error" id="zh-error" role="alert"></p>`;
const form = app.querySelector('form');
const view = document.getElementById('vocab-view');
form.elements.lesson.value = state.lesson;
enableSounds(view, document.getElementById('zh-error'));

/** Lower case without tone marks or accents, so "ni hao" and "nguoi" both match. */
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').replace(/[’'\s]/g, '').toLowerCase();
const INDEX = new Map(WORDS.map(w => [w, [w.hanzi, plain(w.pinyin), plain(w.meaning)]]));
const matches = () => {
    const text = plain(state.text);
    return WORDS.filter(w => (!state.lesson || w.lesson === state.lesson)
        && (!state.fresh || !progress.known.has(w.hanzi))
        && (!text || INDEX.get(w).some(s => s.includes(text))));
};

const knownButton = (w) => {
    const on = progress.known.has(w.hanzi);
    return `<button type="button" class="zh-known" data-known="${w.hanzi}" aria-pressed="${on}" aria-label="Đã thuộc ${w.hanzi}">${on ? '&#10003; Đã thuộc' : 'Đã thuộc?'}</button>`;
};
const empty = () => `<p class="zh-lead">${state.fresh && !state.text ? 'Bạn đã thuộc hết các từ ở đây.' : 'Không tìm thấy từ nào.'}</p>`;

function renderList() {
    const words = matches();
    view.innerHTML = words.length ? LESSONS.filter(l => words.some(w => w.lesson === l.id)).map(l => `
        <section class="zh-vocab-group">
            <h3><a href="chinese_lesson.html?id=${l.id}">Bài ${l.id}. ${escapeHtml(l.title)}</a></h3>
            <div class="zh-words">${words.filter(w => w.lesson === l.id).map(w => `
                <div class="zh-word has-known">
                    ${han(w.hanzi)}
                    <span class="zh-word-text">${latin(w.pinyin)} <small>${WORD_TYPES[w.type]}</small>
                        <span class="zh-meaning">${escapeHtml(w.meaning)}</span></span>
                    ${knownButton(w)}
                    ${wordButton(w)}
                </div>`).join('')}</div>
        </section>`).join('') : empty();
}

/* ---------- Cards ---------- */
let deck = [];
let at = 0;
let flipped = false;
function dealCards() { deck = shuffled(matches()); at = 0; flipped = false; }
function renderCard() {
    const w = deck[at];
    if (!w) {
        view.innerHTML = !deck.length ? empty() : `
            <div class="zh-ask"><h3 class="zh-title" tabindex="-1">Hết ${deck.length} thẻ</h3>
                <p>Các từ bấm “Đã thuộc” sẽ được bỏ qua khi bạn chọn lọc “Chưa thuộc”.</p>
                <button type="button" class="fc-btn fc-btn-next" data-card="again">Học lại từ đầu</button></div>`;
        return;
    }
    view.innerHTML = `
        <div class="zh-study">
            <div class="zh-study-head"><span>Bài ${w.lesson}</span><span class="zh-counter">${at + 1} / ${deck.length}</span></div>
            <div class="zh-bar" aria-hidden="true"><span style="width:${((at + 1) / deck.length) * 100}%"></span></div>
            <div class="zh-card ${flipped ? 'is-flipped' : ''}" data-card="flip"><div class="zh-card-inner">
                <div class="zh-face zh-front" ${flipped ? 'inert' : ''}>
                    <div class="zh-syllable zh-hanzi" lang="zh-CN">${w.hanzi}</div>
                    <p class="zh-hint">Đọc và nhớ nghĩa, rồi lật thẻ</p>
                </div>
                <div class="zh-face zh-back-face" ${flipped ? '' : 'inert'}>
                    <p class="zh-card-pinyin" lang="zh-Latn">${escapeHtml(w.pinyin)}</p>
                    <p class="zh-card-meaning">${escapeHtml(w.meaning)}</p>
                    <p class="zh-hint">${WORD_TYPES[w.type]}</p>
                    <div>${wordButton(w)}</div>
                </div>
            </div></div>
            <div class="zh-tools">
                <button type="button" class="fc-btn fc-btn-prev" data-card="back" ${at ? '' : 'disabled'}>&larr; Trước</button>
                <button type="button" class="fc-btn fc-btn-prev" data-card="flip">Lật thẻ</button>
                <button type="button" class="fc-btn fc-btn-unknown" data-card="skip">Chưa thuộc</button>
                <button type="button" class="fc-btn fc-btn-known" data-card="know">Đã thuộc</button>
            </div>
        </div>`;
}
const move = (by) => { at += by; flipped = false; stopSpeech(); renderCard(); };
const cardActions = {
    flip: () => {
        flipped = !flipped;
        view.querySelector('.zh-card').classList.toggle('is-flipped', flipped); // keep the element, so it turns
        view.querySelector('.zh-front').inert = flipped;
        view.querySelector('.zh-back-face').inert = !flipped;
    },
    back: () => move(-1),
    skip: () => { mark('known', deck[at].hanzi, false); move(1); },
    know: () => { mark('known', deck[at].hanzi, true); move(1); },
    again: () => { dealCards(); renderCard(); }
};

/* ---------- Page ---------- */
function count() {
    const pool = WORDS.filter(w => !state.lesson || w.lesson === state.lesson);
    document.getElementById('vocab-count').textContent =
        `Đã thuộc ${pool.filter(w => progress.known.has(w.hanzi)).length} / ${pool.length} từ${state.lesson ? ` của bài ${state.lesson}` : ''}`;
}
function render() {
    stopSpeech();
    count();
    app.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.view === 'cards') === state.cards)));
    if (state.cards) { dealCards(); renderCard(); } else renderList();
}
form.addEventListener('input', () => {
    const { text, lesson, fresh } = form.elements;
    Object.assign(state, { text: text.value, lesson: Number(lesson.value), fresh: fresh.checked });
    render();
});
form.addEventListener('submit', (e) => e.preventDefault());
app.addEventListener('click', (e) => {
    if (e.target.closest('[data-sound]')) return;
    const b = e.target.closest('[data-view], [data-known], [data-card]');
    if (!b) return;
    if (b.dataset.view) {
        state.cards = b.dataset.view === 'cards';
        history.replaceState(history.state, '', location.pathname + location.search + (state.cards ? '#cards' : ''));
        render();
    } else if (b.dataset.known) {
        const on = b.getAttribute('aria-pressed') !== 'true';
        mark('known', b.dataset.known, on);
        b.setAttribute('aria-pressed', String(on)); // stays in place, even when only new words are listed
        b.innerHTML = on ? '&#10003; Đã thuộc' : 'Đã thuộc?';
        count();
    } else {
        const act = b.dataset.card;
        cardActions[act]();
        count();
        if (act !== 'flip') (view.querySelector(`button[data-card="${act}"]:not(:disabled)`) || view.querySelector('.zh-title, button[data-card="flip"]'))?.focus({ preventScroll: true });
    }
});
document.addEventListener('keydown', (e) => {
    if (!state.cards || !deck[at] || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, select, textarea')) return;
    if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); cardActions.flip(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowLeft' && at) { e.preventDefault(); move(-1); }
});
render();
initGlassSwitch(app.querySelector('.zh-switch'));
