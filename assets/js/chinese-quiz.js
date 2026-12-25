/* Listening quiz shared by the tones, similar sounds and numbers pages: hear a
 * syllable or a number, pick one of the options, see the answer, then a score by category.
 *
 * A question is { options: [{ syllable, tone }], answer, category } where answer
 * is an index into options. An option may instead carry clips, a list of
 * [syllable, tone] played in a row. q.ask is a clip list to play instead of the
 * right option, and q.columns sets how many options sit side by side. Totals stay in localStorage under storeKey, separate
 * from the English progress store, as { "<category>": [right, asked] }. */
import { escapeHtml } from './utils.js';
import { TONE_CONTOURS, markedPinyin } from './chinese-pinyin-data.js';
import { PLAY_ICON, playWord, preload, stopAudio } from './chinese-audio.js';

export function shuffled(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export const contourSvg = (tone) => `<svg class="zh-contour" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TONE_CONTOURS[tone - 1]}"/></svg>`;

/**
 * config:
 *   app, storeKey, title, lead, prompt   element and fixed texts
 *   groups       [{ id, title, note, makeRound() }]
 *   categories   [{ id, icon, label }] in display order (icon is HTML)
 *   heading(q)   big text above the question before it is answered
 *   promptFor(q) prompt for this question, when it differs from prompt
 *   reveal(q)    text that replaces it afterwards (default: the marked pinyin)
 *   option(q, i) HTML of one option; q.chosen is null until answered
 *   verdict(q)   HTML shown after the right or wrong mark
 *   mixUp(q)     short text naming the confusion behind a wrong answer
 */
export function createListeningQuiz(config) {
    const { app, storeKey, categories, groups } = config;
    let group = null;
    let round = [];
    let index = 0;

    const current = () => round[index];
    const answered = (q) => q.chosen !== null;
    const isRight = (q) => q.chosen === q.answer;
    const target = (q) => q.options[q.answer];
    const clipsOf = (o) => o.clips || [[o.syllable, o.tone]];
    const preloadOption = (o) => clipsOf(o).forEach(([syllable, tone]) => preload(syllable, tone));
    const asked = (q) => (q.ask ? { clips: q.ask } : target(q));
    const reveal = config.reveal || ((q) => markedPinyin(target(q).syllable, target(q).tone));

    /* ---------- Totals ---------- */
    function loadTotals() {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(storeKey)); } catch { /* unreadable: start over */ }
        return Object.fromEntries(categories.map(({ id }) => {
            const [right, asked] = Array.isArray(saved?.[id]) ? saved[id] : [];
            return [id, Number.isInteger(right) && Number.isInteger(asked) ? [right, asked] : [0, 0]];
        }));
    }
    const totals = loadTotals();
    function record(q) {
        totals[q.category][1]++;
        if (isRight(q)) totals[q.category][0]++;
        try { localStorage.setItem(storeKey, JSON.stringify(totals)); } catch { /* storage blocked */ }
    }

    /* ---------- Flow ---------- */
    const focus = (selector) => app.querySelector(selector)?.focus({ preventScroll: true });

    function start(questions) {
        round = questions.map(q => ({ ...q, chosen: null }));
        index = 0;
        renderQuestion();
        focus('[data-act="replay"]');
        ask();
    }

    async function sound(option, selector) {
        const show = (text) => { const el = document.getElementById('zh-error'); if (el) el.textContent = text; };
        show('');
        const ok = await playWord(clipsOf(option), app.querySelector(selector));
        if (!ok) show('Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.');
    }
    function ask() {
        sound(asked(current()), '[data-act="replay"]');
        const next = round[index + 1];
        if (next) preloadOption(asked(next));
    }

    function choose(i) {
        const q = current();
        if (answered(q)) { // the options now replay their own sound
            sound(q.options[i], `[data-option="${i}"]`);
            return;
        }
        stopAudio();
        q.chosen = i;
        record(q);
        q.options.forEach(preloadOption);
        renderQuestion();
        focus('[data-act="next"]');
    }

    function next() {
        if (!answered(current())) return;
        stopAudio();
        index++;
        if (index >= round.length) { renderSummary(); return; }
        renderQuestion();
        focus('[data-act="replay"]');
        ask();
    }

    /* ---------- Views ---------- */
    function scoreRows(scores) {
        return `<ul class="zh-scores">${categories.filter(c => scores[c.id]?.[1]).map(c => {
            const [right, asked] = scores[c.id];
            return `
            <li class="zh-score">
                <span class="zh-score-name">${c.icon || ''}${escapeHtml(c.label)}</span>
                <span class="zh-bar" aria-hidden="true"><span style="width:${(right / asked) * 100}%"></span></span>
                <span class="zh-counter">${right} / ${asked}</span>
            </li>`;
        }).join('')}</ul>`;
    }

    function renderHome() {
        stopAudio();
        round = [];
        app.innerHTML = `
            <h2 class="zh-title" tabindex="-1">${escapeHtml(config.title)}</h2>
            <p class="zh-lead">${escapeHtml(config.lead)}</p>
            <div class="zh-decks">${groups.map(g => `
                <button type="button" class="zh-deck" data-group="${g.id}">
                    <span class="zh-deck-title">${escapeHtml(g.title)}</span>
                    <span class="zh-deck-note">${escapeHtml(g.note)}</span>
                </button>`).join('')}</div>
            ${categories.some(c => totals[c.id][1]) ? `<section class="zh-totals">
                <h3>Kết quả đến nay</h3>
                ${scoreRows(totals)}
            </section>` : ''}`;
    }

    function renderQuestion() {
        const q = current();
        const done = answered(q);
        const right = done && isRight(q);
        const heading = done ? reveal(q) : config.heading(q);
        const lang = /\p{Script=Han}/u.test(heading) ? 'zh-CN' : 'zh-Latn';
        app.innerHTML = `
            <div class="zh-study">
                <button type="button" class="zh-back" data-act="home">&larr; Tất cả các nhóm</button>
                <div class="zh-study-head">
                    <h2>${escapeHtml(group.title)}</h2>
                    <span class="zh-counter">${index + 1} / ${round.length}</span>
                </div>
                <div class="zh-bar" aria-hidden="true"><span style="width:${((index + 1) / round.length) * 100}%"></span></div>
                <div class="zh-ask">
                    <div class="zh-syllable" lang="${lang}">${escapeHtml(heading)}</div>
                    <button type="button" class="zh-play" data-act="replay">${PLAY_ICON} Nghe lại</button>
                    <p class="zh-verdict ${done ? (right ? 'is-right' : 'is-wrong') : ''}" aria-live="polite">${done
                        ? `${right ? '&#10003; Đúng rồi.' : '&#10007; Chưa đúng.'} ${config.verdict(q)}`
                        : escapeHtml(config.promptFor?.(q) || config.prompt)}</p>
                </div>
                <div class="zh-options" style="--zh-options:${q.columns || q.options.length}">${q.options.map((o, i) => `
                    <button type="button" class="zh-option ${!done ? '' : i === q.answer ? 'is-right' : i === q.chosen ? 'is-wrong' : ''}" data-option="${i}">
                        ${config.option(q, i)}
                    </button>`).join('')}</div>
                <div class="zh-tools">
                    ${done ? `<button type="button" class="fc-btn fc-btn-next" data-act="next" title="Câu tiếp (&rarr;)">${index + 1 < round.length ? 'Câu tiếp &rarr;' : 'Xem kết quả'}</button>` : ''}
                </div>
                <p class="zh-error" id="zh-error" role="alert"></p>
            </div>`;
    }

    function renderSummary() {
        const missed = round.filter(q => !isRight(q));
        const scores = {};
        const mixUps = new Map();
        round.forEach(q => {
            const s = scores[q.category] ??= [0, 0];
            s[1]++;
            if (isRight(q)) s[0]++;
            else mixUps.set(config.mixUp(q), (mixUps.get(config.mixUp(q)) || 0) + 1);
        });
        const worst = [...mixUps].sort((a, b) => b[1] - a[1]).slice(0, 3);
        app.innerHTML = `
            <div class="zh-study">
                <button type="button" class="zh-back" data-act="home">&larr; Tất cả các nhóm</button>
                <h2 class="zh-title" tabindex="-1">${round.length - missed.length} / ${round.length} câu đúng</h2>
                ${scoreRows(scores)}
                ${worst.length ? `<h3 class="zh-subhead">Hay nhầm nhất</h3>
                <ul class="zh-mixups">${worst.map(([text, n]) => `<li>${escapeHtml(text)}: ${n}&times;</li>`).join('')}</ul>` : ''}
                <div class="zh-tools">
                    ${missed.length ? `<button type="button" class="fc-btn fc-btn-next" data-act="retry">Làm lại câu sai (${missed.length})</button>` : ''}
                    <button type="button" class="fc-btn fc-btn-prev" data-act="again">Lượt mới</button>
                </div>
            </div>`;
        focus('.zh-title');
    }

    /* ---------- Input ---------- */
    const actions = {
        home: () => { renderHome(); focus('.zh-title'); },
        replay: () => sound(asked(current()), '[data-act="replay"]'),
        next,
        again: () => start(group.makeRound()),
        retry: () => start(shuffled(round.filter(q => !isRight(q))))
    };

    app.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.group) {
            group = groups.find(g => g.id === b.dataset.group);
            start(group.makeRound());
            window.scrollTo(0, 0);
        } else if (b.dataset.option) choose(Number(b.dataset.option));
        else if (b.dataset.act) actions[b.dataset.act]();
    });

    document.addEventListener('keydown', (e) => {
        const q = current();
        if (!q || app.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
        if (/^[1-9]$/.test(e.key)) { if (q.options[e.key - 1]) choose(e.key - 1); }
        else if (e.key === 'a' || e.key === 'A') actions.replay();
        else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
        else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); actions.replay(); }
    });

    renderHome();
}
