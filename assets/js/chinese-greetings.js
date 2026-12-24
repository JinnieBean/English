/* Greetings page (chinese_greetings.html): the self-introduction builder inside
 * the notes, and the listening practice. */
import { escapeHtml } from './utils.js';
import { PLAY_ICON, playWord, stopAudio } from './chinese-audio.js';
import { createListeningQuiz, shuffled } from './chinese-quiz.js';
import { markedPinyin } from './chinese-pinyin-data.js';
import { clipsOf, hanziOf, readNumber } from './chinese-number-reader.js';
import { ABOUT, COUNTRIES, GREETINGS, JOBS, REPLIES, SURNAMES, parseClips } from './chinese-phrases.js';

/* ---------- Introduce yourself ---------- */
const form = document.getElementById('zh-intro');
const output = document.getElementById('zh-intro-result');
const error = document.getElementById('zh-note-error');
const capital = (s) => s[0].toUpperCase() + s.slice(1);

const fill = (name, items) => {
    form.elements[name].innerHTML = items.map((text, i) => `<option value="${i}">${escapeHtml(capital(text))}</option>`).join('');
};
fill('surname', SURNAMES.map(s => s.name));
fill('country', COUNTRIES.map(c => c.meaning));
fill('job', JOBS.map(j => j.meaning));

let lines = [];
function buildLines() {
    const surname = SURNAMES[form.elements.surname.value];
    const country = COUNTRIES[form.elements.country.value];
    const job = JOBS[form.elements.job.value];
    const [[syllable, tone]] = parseClips(surname.clip);
    const hello = GREETINGS[0];
    const nice = ABOUT.find(p => p.hanzi.startsWith('很高兴'));
    const age = Number(form.elements.age.value);
    const list = [
        { hanzi: `${hello.hanzi}！`, pinyin: hello.pinyin, clips: hello.clips },
        { hanzi: `我姓${surname.hanzi}。`, pinyin: `wǒ xìng ${capital(markedPinyin(syllable, tone))}`, clips: parseClips(`wo3 xing4 ${surname.clip}`) },
        { hanzi: `我是${country.hanzi}人。`, pinyin: `wǒ shì ${country.pinyin} rén`, clips: [...parseClips('wo3 shi4'), ...country.clips, ['ren', 2]] }
    ];
    if (Number.isInteger(age) && age >= 3 && age <= 120) {
        const words = readNumber(age);
        list.push({
            hanzi: `我今年${hanziOf(words)}岁。`,
            pinyin: `wǒ jīnnián ${words.map(w => markedPinyin(w.syllable, w.tone)).join(' ')} suì`,
            clips: [...parseClips('wo3 jin1 nian2'), ...clipsOf(words), ['sui', 4]]
        });
    }
    return [...list, { hanzi: `我是${job.hanzi}。`, pinyin: `wǒ shì ${job.pinyin}`, clips: [['我'], ['是'], ...job.clips] }, nice];
}

function renderIntro() {
    stopAudio();
    lines = buildLines();
    output.innerHTML = `<ul class="zh-lines">${lines.map((line, i) => `
        <li>
            <button type="button" class="zh-play" data-line="${i}" aria-label="Nghe ${escapeHtml(line.hanzi)}">${PLAY_ICON}</button>
            <span><span class="zh-hanzi" lang="zh-CN">${line.hanzi}</span><span class="zh-num-read" lang="zh-Latn">${line.pinyin}</span></span>
        </li>`).join('')}</ul>`;
}
form.addEventListener('input', renderIntro);
form.addEventListener('submit', (e) => e.preventDefault());
output.addEventListener('click', async (e) => {
    const button = e.target.closest('[data-line]');
    if (!button) return;
    error.textContent = '';
    if (!await playWord(lines[button.dataset.line].clips, button)) error.textContent = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';
});
renderIntro();

/* ---------- Listening practice ---------- */
const ROUND_SIZE = 10;
const CHOICES = 4;

function question(answer, others, category, extra = {}) {
    const options = shuffled([answer, ...shuffled(others).slice(0, CHOICES - 1)]);
    return { options, answer: options.indexOf(answer), category, columns: 2, ...extra };
}
const meaningRound = (id, lists) => shuffled(lists.flatMap(list => list.map(p => question(p, list.filter(o => o !== p), id)))).slice(0, ROUND_SIZE);
const replyRound = () => shuffled(REPLIES).slice(0, ROUND_SIZE).map(r => question(
    r.answer, REPLIES.filter(o => o.topic !== r.topic).map(o => o.answer), 'replies', { said: r.said, ask: r.said.clips }));

const GROUPS = [
    { id: 'greetings', title: 'Greetings', note: 'Hello, thanks, sorry, goodbye', makeRound: () => meaningRound('greetings', [GREETINGS]) },
    { id: 'about', title: 'About you', note: 'Names, age, work', makeRound: () => meaningRound('about', [ABOUT]) },
    { id: 'words', title: 'Countries and jobs', note: 'Single words', makeRound: () => meaningRound('words', [COUNTRIES, JOBS]) },
    { id: 'replies', title: 'Choose a reply', note: 'Hear a line, pick the answer', makeRound: replyRound }
];

createListeningQuiz({
    app: document.getElementById('greetings-app'),
    storeKey: 'tn-zh-greetings-v1',
    title: 'Greetings and introductions',
    lead: `Listen, then choose the meaning or a fitting reply. Each round has ${ROUND_SIZE} questions.`,
    prompt: 'What do you hear?',
    groups: GROUPS,
    categories: GROUPS.map(g => ({ id: g.id, label: g.title })),
    heading: (q) => (q.said ? '…' : '?'),
    promptFor: (q) => (q.said ? 'Which reply fits?' : null),
    reveal: (q) => (q.said || q.options[q.answer]).hanzi,
    option: (q, i) => {
        const o = q.options[i];
        const chinese = `<span lang="zh-CN">${o.hanzi}</span>`;
        const vietnamese = `<span lang="vi">${capital(o.meaning)}</span>`;
        // Replies are read in Chinese, so their meaning comes with the answer
        const [main, after] = q.said ? [chinese, vietnamese] : [vietnamese, chinese];
        const before = q.said ? `<span lang="zh-Latn">${o.pinyin}</span>` : '&nbsp;';
        return `<span class="zh-option-name">${main}</span><span class="zh-option-note">${q.chosen === null ? before : after}</span>`;
    },
    verdict: (q) => {
        const p = q.said || q.options[q.answer];
        return `<span lang="zh-Latn">${p.pinyin}</span>, <span lang="vi">${p.meaning}</span>`;
    },
    mixUp: (q) => (q.said
        ? `${q.said.hanzi} answered with ${q.options[q.chosen].hanzi}`
        : `${q.options[q.answer].hanzi} heard as ${q.options[q.chosen].hanzi}`)
});
