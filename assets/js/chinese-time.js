/* Dates, time and money page (chinese_time.html): the three "try your own"
 * boxes inside the notes, and the listening practice. */
import { PLAY_ICON, playWord, stopAudio } from './chinese-audio.js';
import { createListeningQuiz, shuffled } from './chinese-quiz.js';
import { clipsOf, hanziOf, pinyinHtml } from './chinese-number-reader.js';
import { readMonthDay, readPrice, readTime, readWeekday, readYear } from './chinese-time-reader.js';

/* ---------- Try your own ---------- */
const MAX_YUAN = 99999999;
const error = document.getElementById('zh-note-error');
const pad = (n) => String(n).padStart(2, '0');

/** Each box turns its input value into words, or returns a hint to show instead. */
const BOXES = {
    date(value) {
        const [year, month, day] = value.split('-').map(Number);
        if (!day) return 'Hãy chọn một ngày.';
        const weekday = new Date(year, month - 1, day).getDay();
        return [...readYear(year), ...readMonthDay(month, day), ...readWeekday(weekday)];
    },
    time(value) {
        const [hour, minute] = value.split(':').map(Number);
        return Number.isInteger(minute) ? readTime(hour, minute) : 'Hãy chọn một giờ.';
    },
    price(value) {
        const plain = value.trim().replace(/\.(?=\d{3}(\D|$))/g, ''); // 1.234,5 is written with thousands dots
        const match = plain.match(/^(\d{1,8})(?:[.,](\d{1,2}))?$/);
        if (!match) return `Gõ số tiền tới ${MAX_YUAN.toLocaleString('vi-VN')} tệ, ví dụ 12,5.`;
        return readPrice(Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')));
    }
};

document.querySelectorAll('[data-box]').forEach(box => {
    const input = box.querySelector('input');
    const result = box.querySelector('[data-result]');
    const read = () => BOXES[box.dataset.box](input.value);

    function render() {
        stopAudio();
        const words = read();
        result.innerHTML = typeof words === 'string' ? `<p>${words}</p>` : `
            <p class="zh-number-hanzi zh-hanzi" lang="zh-CN">${hanziOf(words)}</p>
            <p class="zh-number-pinyin" lang="zh-Latn">${pinyinHtml(words)}</p>
            <button type="button" class="zh-play" data-box-play>${PLAY_ICON} Nghe</button>`;
    }
    async function listen() {
        const words = read();
        if (typeof words === 'string') return;
        error.textContent = '';
        const ok = await playWord(clipsOf(words), result.querySelector('[data-box-play]'));
        if (!ok) error.textContent = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';
    }

    const now = new Date();
    if (box.dataset.box === 'date') input.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    if (box.dataset.box === 'time') input.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') listen(); });
    result.addEventListener('click', (e) => { if (e.target.closest('[data-box-play]')) listen(); });
    render();
});

/* ---------- Listening practice ---------- */
const ROUND_SIZE = 10;
const CHOICES = 4;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

const spoken = (key, label, words) => ({ key, label, hanzi: hanziOf(words), pinyin: pinyinHtml(words), clips: clipsOf(words) });

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']
    .map((label, i) => spoken(label, label, readWeekday(i)));
const NEAR_DAYS = [
    ['Hôm kia', '前天', 'qiántiān'], ['Hôm qua', '昨天', 'zuótiān'], ['Hôm nay', '今天', 'jīntiān'],
    ['Ngày mai', '明天', 'míngtiān'], ['Ngày kia', '后天', 'hòutiān']
].map(([label, hanzi, pinyin]) => ({ key: label, label, hanzi, pinyin, clips: [[hanzi]] }));

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const dateOption = ([month, day]) => spoken(`${month}-${day}`, `${day}/${month}`, readMonthDay(month, day));
const isDate = ([month, day]) => month >= 1 && month <= 12 && day >= 1 && day <= DAYS_IN_MONTH[month - 1];

/** A small clock face, so the time can be recognised without reading digits. */
function clockSvg(hour, minute) {
    const hand = (turn, length) => {
        const angle = turn * 2 * Math.PI;
        return `M20 20L${(20 + Math.sin(angle) * length).toFixed(1)} ${(20 - Math.cos(angle) * length).toFixed(1)}`;
    };
    return `<svg class="zh-clock" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><circle cx="20" cy="20" r="18" stroke-width="2"/><path d="${hand((hour + minute / 60) / 12, 9)}" stroke-width="3.5"/><path d="${hand(minute / 60, 14)}" stroke-width="2"/></svg>`;
}
const timeOption = ([hour, minute]) => ({
    ...spoken(`${hour}:${minute}`, `${hour}:${pad(minute)}`, readTime(hour, minute)),
    icon: clockSvg(hour, minute)
});
const wrapHour = (h) => (h + 11) % 12 + 1;

const priceOption = (fen) => spoken(fen, `${(fen / 100).toFixed(2).replace('.', ',')} tệ`, readPrice(fen));

/** kinds: make() draws a value, near(value) lists easy mix-ups, option() builds the choice */
const KINDS = {
    dates: {
        make() { const month = between(1, 12); return [month, between(1, DAYS_IN_MONTH[month - 1])]; },
        near: ([m, d]) => [[d, m], [m, d + 10], [m, d - 10], [m, d + 1], [m, d - 1], [m + 1, d], [m - 1, d]].filter(isDate),
        option: dateOption
    },
    times: {
        make: () => [between(1, 12), between(0, 11) * 5],
        near: ([h, m]) => [[wrapHour(h + 1), m], [wrapHour(h - 1), m], [h, (m + 30) % 60], [h, (m + 5) % 60], [h, (m + 50) % 60]],
        option: timeOption
    },
    prices: {
        make: () => pick([between(1, 99) * 100, between(2, 99) * 50, between(11, 300) * 10, between(1, 9) * 1000 + 500, between(1, 9) * 100 + between(1, 9)]),
        near: (fen) => [fen + 100, fen - 100, fen + 50, fen - 50, fen + 10, fen * 10, fen % 10 ? fen - fen % 10 + (fen % 10) * 10 : fen / 10]
            .filter(v => v > 0 && v <= 99900 && Number.isInteger(v)),
        option: priceOption
    }
};

function question(target, others, category) {
    const options = [target];
    for (const o of others) {
        if (options.length === CHOICES) break;
        if (!options.some(x => x.key === o.key)) options.push(o);
    }
    const mixed = shuffled(options);
    return { options: mixed, answer: mixed.indexOf(target), category };
}

function makeRound(id) {
    if (id === 'days') {
        return shuffled([...WEEKDAYS.map(d => [d, WEEKDAYS]), ...NEAR_DAYS.map(d => [d, NEAR_DAYS])]).slice(0, ROUND_SIZE)
            .map(([day, all]) => question(day, shuffled(all), id));
    }
    const { make, near, option } = KINDS[id];
    const targets = new Map();
    while (targets.size < ROUND_SIZE) { const value = make(); targets.set(String(value), value); }
    return [...targets.values()].map(value => question(option(value),
        [...shuffled(near(value)), ...Array.from({ length: 20 }, make)].map(option), id));
}

const GROUPS = [
    { id: 'days', title: 'Thứ và ngày', note: 'Các thứ, hôm nay, ngày mai' },
    { id: 'dates', title: 'Ngày tháng', note: 'Viết ngày / tháng' },
    { id: 'times', title: 'Giờ giấc', note: 'Giờ, phút và 半' },
    { id: 'prices', title: 'Giá tiền', note: '块 và 毛' }
];

createListeningQuiz({
    app: document.getElementById('time-app'),
    storeKey: 'tn-zh-time-v1',
    title: 'Luyện nghe ngày giờ và tiền',
    lead: `Nghe rồi chọn ý đúng. Mỗi lượt có ${ROUND_SIZE} câu.`,
    prompt: 'Bạn nghe thấy gì?',
    groups: GROUPS.map(g => ({ ...g, makeRound: () => makeRound(g.id) })),
    categories: GROUPS.map(g => ({ id: g.id, label: g.title })),
    heading: () => '?',
    reveal: (q) => q.options[q.answer].hanzi,
    option: (q, i) => {
        const { icon = '', label, hanzi } = q.options[i];
        return `${icon}<span class="zh-option-name" lang="vi">${label}</span>
        <span class="zh-option-note">${q.chosen === null ? '&nbsp;' : `<span lang="zh-CN">${hanzi}</span>`}</span>`;
    },
    verdict: (q) => {
        const { label, pinyin } = q.options[q.answer];
        return `<span lang="zh-Latn">${pinyin}</span>, <span lang="vi">${label}</span>`;
    },
    mixUp: (q) => `${q.options[q.answer].label} nghe thành ${q.options[q.chosen].label}`
});
