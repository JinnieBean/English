/* Practice at the end of an HSK 1 lesson: choose the meaning, hear and choose the
 * word, put a sentence in order. 80% or more marks the lesson as learned. */
import { escapeHtml } from './utils.js';
import { PLAY_ICON } from './chinese-audio.js';
import { WORDS } from './chinese-hsk1-data.js';
import { mark, progress, save } from './chinese-hsk1-store.js';
import { saySentence, sayWord, stopSpeech } from './chinese-speech.js';
import { shuffled } from './chinese-quiz.js';

const PASS = 80;
const SIZE = 10;

/** Three wrong words: nearby lessons first, nothing that sounds or means the same. */
function wrongWords(word) {
    const differs = (a) => (b) => a.pinyin !== b.pinyin && a.meaning !== b.meaning && a.hanzi !== b.hanzi;
    const chosen = [];
    const near = shuffled(WORDS).sort((a, b) => Math.abs(a.lesson - word.lesson) - Math.abs(b.lesson - word.lesson));
    for (const w of near) {
        if ([word, ...chosen].every(c => differs(c)(w))) chosen.push(w);
        if (chosen.length === 3) break;
    }
    return chosen;
}
function choice(type, word) {
    const options = shuffled([word, ...wrongWords(word)]);
    return { type, word, options, answer: options.indexOf(word) };
}
function makeRound(lesson) {
    const orders = shuffled(lesson.order).slice(0, 3).map(s => {
        let bank = shuffled(s.words.map((_, i) => i));
        if (bank.every((n, i) => n === i)) bank = bank.reverse(); // must not start solved
        return { type: 'order', sentence: s, bank, placed: [] };
    });
    const words = shuffled(lesson.words);
    const count = SIZE - orders.length;
    const choices = Array.from({ length: count }, (_, i) => choice(i < Math.ceil(count / 2) ? 'meaning' : 'listen', words[i % words.length]));
    return [...choices, ...orders];
}

export function createExercise(root, lesson, onFinish) {
    let round = [];
    let index = 0;
    const q = () => round[index];
    const focus = (selector) => root.querySelector(selector)?.focus({ preventScroll: true });
    const answeredRight = (x) => (x.type === 'order'
        ? [x.sentence.words.join(''), ...x.sentence.others.map(o => o.replaceAll(' ', ''))].includes(x.placed.map(i => x.sentence.words[i]).join(''))
        : x.chosen === x.answer);

    async function sound(button) {
        const error = root.querySelector('.zh-error');
        error.textContent = '';
        const { type, sentence, word } = q();
        const ok = await (type === 'order' ? saySentence(sentence, button) : sayWord(word, button));
        if (!ok && error.isConnected) error.textContent = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';
    }

    function begin(questions) {
        round = questions.map(x => ({ ...x, placed: x.placed && [], chosen: null, done: false }));
        index = 0;
        ask();
    }
    function ask() {
        render();
        if (root.getBoundingClientRect().top < 0) root.scrollIntoView();
        focus(q().type === 'listen' ? '[data-do="sound"]' : '.zh-option, .zh-chip');
        if (q().type === 'listen') sound(root.querySelector('[data-do="sound"]'));
    }

    /* ---------- Views ---------- */
    function intro() {
        const best = progress.best[lesson.id];
        root.innerHTML = `
            <div class="zh-ask">
                <h3>Luyện tập bài ${lesson.id}</h3>
                <p>${SIZE} câu: chọn nghĩa, nghe chọn từ${lesson.order.length ? ' và xếp câu' : ''}. Đúng từ ${PASS}% trở lên thì bài được tính là đã học.</p>
                ${Number.isInteger(best) ? `<p class="zh-note-small">Kết quả tốt nhất: ${best}%</p>` : ''}
                <button type="button" class="fc-btn fc-btn-next" data-do="again">Bắt đầu</button>
            </div>`;
    }

    const chip = (x, i, where) => `<button type="button" class="zh-chip" data-${where}="${i}" lang="zh-CN" ${x.done ? 'disabled' : ''}>${escapeHtml(x.sentence.words[i])}</button>`;
    function orderBody(x) {
        const rest = x.bank.filter(i => !x.placed.includes(i));
        return `
            <p class="zh-order-meaning">${escapeHtml(x.sentence.meaning)}</p>
            <div class="zh-order ${x.done ? (answeredRight(x) ? 'is-right' : 'is-wrong') : ''}" role="group" aria-label="Câu của bạn">${x.placed.map(i => chip(x, i, 'placed')).join('') || '<span class="zh-hint">Bấm các từ bên dưới theo đúng thứ tự</span>'}</div>
            <div class="zh-bank" role="group" aria-label="Các từ còn lại">${rest.map(i => chip(x, i, 'bank')).join('')}</div>`;
    }
    function choiceBody(x) {
        const note = (o) => (x.type === 'meaning' ? o.hanzi : o.meaning);
        return `
            ${x.type === 'meaning'
                ? `<div class="zh-syllable zh-hanzi" lang="zh-CN">${escapeHtml(x.word.hanzi)}</div>`
                : `<button type="button" class="zh-play zh-play-big" data-do="sound" aria-label="Nghe lại">${PLAY_ICON}</button>`}
            <div class="zh-options" style="--zh-options:2">${x.options.map((o, i) => `
                <button type="button" class="zh-option ${!x.done ? '' : i === x.answer ? 'is-right' : i === x.chosen ? 'is-wrong' : ''}" data-choose="${i}" ${x.done ? 'disabled' : ''}>
                    <span class="zh-option-name ${x.type === 'listen' ? 'zh-hanzi' : ''}" ${x.type === 'listen' ? 'lang="zh-CN"' : ''}>${escapeHtml(x.type === 'listen' ? o.hanzi : o.meaning)}</span>
                    ${x.done ? `<span class="zh-option-note" ${x.type === 'meaning' ? 'lang="zh-CN"' : ''}>${escapeHtml(note(o))}</span>` : ''}
                </button>`).join('')}</div>`;
    }
    const PROMPTS = { meaning: 'Từ này nghĩa là gì?', listen: 'Bạn nghe thấy từ nào?', order: 'Xếp thành câu đúng' };

    function verdict(x) {
        if (!x.done) return '';
        const right = answeredRight(x);
        const answer = x.type === 'order'
            ? `<span lang="zh-CN">${escapeHtml(x.sentence.hanzi)}</span> <span lang="zh-Latn">${escapeHtml(x.sentence.pinyin.join(' '))}</span>`
            : `<span lang="zh-CN">${escapeHtml(x.word.hanzi)}</span> <span lang="zh-Latn">${escapeHtml(x.word.pinyin)}</span>: ${escapeHtml(x.word.meaning)}`;
        return `${right ? '&#10003; Đúng rồi.' : '&#10007; Chưa đúng.'} ${answer}`;
    }

    function render() {
        const x = q();
        root.innerHTML = `
            <div class="zh-study">
                <div class="zh-study-head"><h3>${PROMPTS[x.type]}</h3><span class="zh-counter">${index + 1} / ${round.length}</span></div>
                <div class="zh-bar" aria-hidden="true"><span style="width:${((index + 1) / round.length) * 100}%"></span></div>
                <div class="zh-exercise">${x.type === 'order' ? orderBody(x) : choiceBody(x)}</div>
                <p class="zh-verdict ${x.done ? (answeredRight(x) ? 'is-right' : 'is-wrong') : ''}" aria-live="polite">${verdict(x)}</p>
                <div class="zh-tools">
                    ${x.type === 'order' && !x.done ? `<button type="button" class="fc-btn fc-btn-next" data-do="check" ${x.placed.length === x.bank.length ? '' : 'disabled'}>Kiểm tra</button>` : ''}
                    ${x.done && x.type !== 'listen' ? `<button type="button" class="fc-btn fc-btn-prev" data-do="sound">Nghe</button>` : ''}
                    ${x.done ? `<button type="button" class="fc-btn fc-btn-next" data-do="next">${index + 1 < round.length ? 'Câu tiếp theo' : 'Xem kết quả'}</button>` : ''}
                </div>
                <p class="zh-error" role="alert"></p>
            </div>`;
    }

    function summary() {
        stopSpeech();
        const missed = round.filter(x => !answeredRight(x));
        const right = round.length - missed.length;
        const full = round.length === SIZE; // a retry of missed questions is not a score
        const percent = Math.round((right / round.length) * 100);
        if (full) {
            progress.best[lesson.id] = Math.max(percent, progress.best[lesson.id] || 0);
            save();
            if (percent >= PASS) mark('done', lesson.id, true);
        }
        root.innerHTML = `
            <div class="zh-ask">
                <h3 class="zh-title" tabindex="-1">Đúng ${right} / ${round.length} câu</h3>
                <p>${full ? (percent >= PASS ? 'Bạn đã học xong bài này.' : `Cần đúng ${PASS}% để hoàn thành bài. Xem lại phần Từ vựng và Ngữ pháp rồi thử lại nhé.`) : 'Bạn vừa ôn lại các câu sai.'}</p>
                ${missed.length ? `<ul class="zh-missed">${missed.map(x => {
                    const { hanzi, meaning } = x.type === 'order' ? x.sentence : x.word;
                    return `<li><span lang="zh-CN">${escapeHtml(hanzi)}</span> ${escapeHtml(meaning)}</li>`;
                }).join('')}</ul>` : ''}
                <div class="zh-tools">
                    ${missed.length ? `<button type="button" class="fc-btn fc-btn-next" data-do="retry">Làm lại ${missed.length} câu sai</button>` : ''}
                    <button type="button" class="fc-btn fc-btn-prev" data-do="again">Lượt mới</button>
                </div>
            </div>`;
        focus('.zh-title');
        onFinish();
    }

    /* ---------- Input ---------- */
    function finishQuestion() {
        q().done = true;
        render();
        focus('[data-do="next"]');
        root.querySelector('[data-do="next"]').scrollIntoView({ block: 'nearest' }); // the phone bar covers it
    }
    const actions = {
        again: () => begin(makeRound(lesson)),
        retry: () => begin(shuffled(round.filter(x => !answeredRight(x)))),
        sound: (b) => sound(b),
        check: finishQuestion,
        next: () => { stopSpeech(); if (++index < round.length) ask(); else summary(); }
    };
    root.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.do) actions[d.do](b);
        else if (d.choose) { q().chosen = Number(d.choose); finishQuestion(); }
        else if (d.bank || d.placed) {
            const i = Number(d.bank || d.placed);
            q().placed = d.bank ? [...q().placed, i] : q().placed.filter(n => n !== i);
            render();
            focus('.zh-bank .zh-chip, [data-do="check"]');
        }
    });
    document.addEventListener('keydown', (e) => {
        if (!root.isConnected || !round.length || index >= round.length || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        if (e.target.closest('input, textarea, select')) return;
        if (/^[1-4]$/.test(e.key)) root.querySelector(`[data-choose="${e.key - 1}"]:not(:disabled)`)?.click();
    });
    intro();
}
