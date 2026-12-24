/* Numbers page (chinese_numbers.html): the "type a number" reader inside the
 * notes, and the listening practice. */
import { PLAY_ICON, playWord, stopAudio } from './chinese-audio.js';
import { createListeningQuiz, shuffled } from './chinese-quiz.js';
import { MAX_DIGITS, clipsOf, hanziOf, pinyinHtml, readNumber } from './chinese-number-reader.js';

/* ---------- Type a number ---------- */
const input = document.getElementById('zh-number');
const result = document.getElementById('zh-number-result');
const error = document.getElementById('zh-note-error');

function renderNumber() {
    stopAudio();
    const digits = input.value.replace(/[\s.,]/g, ''); // 12.000 and 12,000 both work
    if (!digits) { result.innerHTML = '<p>Hãy gõ một số.</p>'; return; }
    if (!/^\d+$/.test(digits)) { result.innerHTML = '<p>Chỉ gõ chữ số, ví dụ 2026.</p>'; return; }
    if (digits.length > MAX_DIGITS) { result.innerHTML = `<p>Số này dài quá, tối đa ${MAX_DIGITS} chữ số.</p>`; return; }
    const words = readNumber(Number(digits));
    result.innerHTML = `
        <p class="zh-number-hanzi zh-hanzi" lang="zh-CN">${hanziOf(words)}</p>
        <p class="zh-number-pinyin" lang="zh-Latn">${pinyinHtml(words)}</p>
        <button type="button" class="zh-play" id="zh-number-play">${PLAY_ICON} Nghe</button>`;
}
async function playNumber() {
    const button = document.getElementById('zh-number-play');
    if (!button) return;
    error.textContent = '';
    const words = readNumber(Number(input.value.replace(/[\s.,]/g, '')));
    if (!await playWord(clipsOf(words), button)) error.textContent = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';
}
input.addEventListener('input', renderNumber);
input.addEventListener('keydown', (e) => { if (e.key === 'Enter') playNumber(); });
result.addEventListener('click', (e) => { if (e.target.closest('#zh-number-play')) playNumber(); });
renderNumber();

/* ---------- Listening practice ---------- */
const ROUND_SIZE = 10;
const CHOICES = 4;
const format = (n) => n.toLocaleString('en-US');
const between = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

/** Numbers that are easy to mix up with n: digits swapped, a 0 moved, one digit off. */
function lookalikes(n, min, max) {
    const digits = [...String(n)];
    const found = new Set();
    const add = (list) => {
        const value = Number(list.join(''));
        if (value !== n && value >= min && value <= max && String(value).length === digits.length) found.add(value);
    };
    digits.forEach((_, i) => {
        if (i) { const s = [...digits]; [s[i - 1], s[i]] = [s[i], s[i - 1]]; add(s); }
        if (digits[i] === '0' && n >= 1000) return; // 179,001 next to 179,000 gives itself away
        for (const step of [1, 9]) {
            const s = [...digits];
            s[i] = (Number(s[i]) + step) % 10;
            add(s);
        }
    });
    return shuffled([...found]);
}

function randomIn({ id, min, max }) {
    if (id !== 'large') return between(min, max);
    // Large numbers are mostly round in real life, and a full one is very long to follow
    const size = 10 ** between(1, 3);
    return Math.max(min, Math.floor(between(min, max) / size) * size);
}

function makeQuestion(n, range) {
    const { id, min, max } = range;
    const picked = new Set([n]);
    if (id !== 'digits') lookalikes(n, min, max).slice(0, CHOICES - 1).forEach(v => picked.add(v));
    while (picked.size < CHOICES) picked.add(randomIn(range));
    const options = shuffled([...picked]).map(value => {
        const words = readNumber(value);
        return { value, words, clips: clipsOf(words) };
    });
    return { options, answer: options.findIndex(o => o.value === n), category: id };
}

function makeRound(range) {
    const numbers = new Set();
    while (numbers.size < ROUND_SIZE) numbers.add(randomIn(range));
    return [...numbers].map(n => makeQuestion(n, range));
}

const RANGES = [
    { id: 'digits', min: 0, max: 10, title: '0 – 10', note: 'The basic digits' },
    { id: 'tens', min: 11, max: 99, title: '11 – 99', note: 'Built with 十' },
    { id: 'hundreds', min: 100, max: 999, title: '100 – 999', note: '百, and 零 for a gap' },
    { id: 'large', min: 1000, max: 999999, title: '1,000 – 999,999', note: '千 and 万' }
];

createListeningQuiz({
    app: document.getElementById('numbers-app'),
    storeKey: 'tn-zh-numbers-v1',
    title: 'Number listening',
    lead: `Listen to a number and choose the one you hear. Each round has ${ROUND_SIZE} questions.`,
    prompt: 'Which number do you hear?',
    groups: RANGES.map(r => ({ ...r, makeRound: () => makeRound(r) })),
    categories: RANGES.map(r => ({ id: r.id, label: r.title.replace(',000 – 999,999', ',000 +') })),
    heading: () => '?',
    reveal: (q) => format(q.options[q.answer].value),
    option: (q, i) => {
        const { value, words } = q.options[i];
        return `<span class="zh-option-name">${format(value)}</span>
        <span class="zh-option-note">${q.chosen === null ? '&nbsp;' : `<span lang="zh-CN">${hanziOf(words)}</span>`}</span>`;
    },
    verdict: (q) => {
        const { words } = q.options[q.answer];
        return `<span lang="zh-CN">${hanziOf(words)}</span>, <span lang="zh-Latn">${pinyinHtml(words)}</span>`;
    },
    mixUp: (q) => `${format(q.options[q.answer].value)} heard as ${format(q.options[q.chosen].value)}`
});
