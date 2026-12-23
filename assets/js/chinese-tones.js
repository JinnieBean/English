/* Tone listening practice (chinese_tones.html): one syllable, which tone? */
import { escapeHtml } from './utils.js';
import { PINYIN_DECKS, isFallbackAudio, markedPinyin, plainPinyin } from './chinese-pinyin-data.js';
import { contourSvg, createListeningQuiz, shuffled } from './chinese-quiz.js';

const ROUND_SIZE = 20;
const TONES = [1, 2, 3, 4];
const TONE_NAMES = ['High, flat', 'Rising', 'Low, dipping', 'Falling'];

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
    title: 'Tone listening',
    lead: `Listen to a syllable and choose the tone you hear. Each round has ${ROUND_SIZE} questions.`,
    prompt: 'Which tone do you hear?',
    groups: [
        { id: 'all', title: 'All sounds', note: 'Every group mixed together', cards: PINYIN_DECKS.flatMap(d => d.cards) },
        ...PINYIN_DECKS
    ].map(g => ({ ...g, makeRound: () => makeRound(g.cards) })),
    categories: TONES.map(t => ({ id: t, icon: contourSvg(t), label: `Tone ${t}` })),
    heading: (q) => plainPinyin(q.card.syllable),
    option: (q, i) => `${contourSvg(i + 1)}
        <span class="zh-option-name">${q.chosen === null ? `Tone ${i + 1}` : `<span lang="zh-Latn">${markedPinyin(q.card.syllable, i + 1)}</span>`}</span>
        <span class="zh-option-note">${q.chosen === null ? TONE_NAMES[i] : 'Listen'}</span>`,
    verdict: (q) => {
        const word = q.card.tones[q.answer];
        return `This is tone ${q.answer + 1}: <span lang="zh-CN">${escapeHtml(word.hanzi)}</span>, <span lang="vi">${escapeHtml(word.meaning)}</span>`;
    },
    mixUp: (q) => `Tone ${q.answer + 1} heard as tone ${q.chosen + 1}`
});
