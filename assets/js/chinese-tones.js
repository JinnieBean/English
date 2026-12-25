/* Tone listening practice (chinese_tones.html): one syllable, which tone? */
import { escapeHtml } from './utils.js';
import { PINYIN_DECKS, isFallbackAudio, markedPinyin, plainPinyin } from './chinese-pinyin-data.js';
import { contourSvg, createListeningQuiz, shuffled } from './chinese-quiz.js';

const ROUND_SIZE = 20;
const TONES = [1, 2, 3, 4];
const TONE_NAMES = ['Cao, ngang', 'Đi lên', 'Thấp, hơi võng', 'Rơi nhanh'];

/** Real words only, in the main voice, with the four tones equally likely. */
function makeRound(cards) {
    return shuffled(TONES.flatMap(tone => shuffled(
        cards.filter(c => c.tones[tone - 1].hanzi && !isFallbackAudio(c.syllable, tone))
    ).slice(0, ROUND_SIZE / TONES.length).map(card => ({
        card,
        options: TONES.map(t => ({ syllable: card.syllable, tone: t })),
        answer: tone - 1,
        category: tone
    }))));
}

createListeningQuiz({
    app: document.getElementById('tones-app'),
    storeKey: 'tn-zh-tones-v1',
    title: 'Luyện nghe thanh điệu',
    lead: `Nghe một âm tiết rồi chọn thanh bạn nghe được. Mỗi lượt có ${ROUND_SIZE} câu.`,
    prompt: 'Bạn nghe thấy thanh mấy?',
    groups: [
        { id: 'all', title: 'Tất cả các âm', note: 'Trộn mọi nhóm', cards: PINYIN_DECKS.flatMap(d => d.cards) },
        ...PINYIN_DECKS
    ].map(g => ({ ...g, makeRound: () => makeRound(g.cards) })),
    categories: TONES.map(t => ({ id: t, icon: contourSvg(t), label: `Thanh ${t}` })),
    heading: (q) => plainPinyin(q.card.syllable),
    option: (q, i) => `${contourSvg(i + 1)}
        <span class="zh-option-name">${q.chosen === null ? `Thanh ${i + 1}` : `<span lang="zh-Latn">${markedPinyin(q.card.syllable, i + 1)}</span>`}</span>
        <span class="zh-option-note">${q.chosen === null ? TONE_NAMES[i] : 'Nghe'}</span>`,
    verdict: (q) => {
        const word = q.card.tones[q.answer];
        return `Đây là thanh ${q.answer + 1}: <span lang="zh-CN">${escapeHtml(word.hanzi)}</span>, <span lang="vi">${escapeHtml(word.meaning)}</span>`;
    },
    mixUp: (q) => `Thanh ${q.answer + 1} nghe thành thanh ${q.chosen + 1}`
});
