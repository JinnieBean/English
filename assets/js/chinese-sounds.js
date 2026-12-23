/* Similar sounds practice (chinese_sounds.html): two syllables that differ in
 * one easily confused sound, same tone. Which one was played? */
import { escapeHtml } from './utils.js';
import { markedPinyin } from './chinese-pinyin-data.js';
import { SOUND_CONTRASTS, SOUND_GROUPS } from './chinese-sound-pairs.js';
import { createListeningQuiz, shuffled } from './chinese-quiz.js';

const ROUND_SIZE = 20;

/** Spread the round evenly over the contrasts; each pair comes up once at most. */
function makeRound(contrasts) {
    const pools = shuffled(contrasts).map(c => shuffled(c.pairs).map(pair => ({ contrast: c, pair })));
    const picked = [];
    while (picked.length < ROUND_SIZE && pools.some(p => p.length)) {
        for (const pool of pools) if (pool.length && picked.length < ROUND_SIZE) picked.push(pool.pop());
    }
    return shuffled(picked).map(({ contrast, pair }) => ({
        contrast,
        pair,
        options: pair.cards.map(c => ({ syllable: c.syllable, tone: pair.tone })),
        answer: Math.random() < 0.5 ? 0 : 1,
        category: contrast.id
    }));
}

const name = (q, i) => markedPinyin(q.options[i].syllable, q.pair.tone);

createListeningQuiz({
    app: document.getElementById('sounds-app'),
    storeKey: 'tn-zh-sounds-v1',
    title: 'Similar sounds',
    lead: `Listen and choose which of two similar syllables you hear. Each round has up to ${ROUND_SIZE} questions.`,
    prompt: 'Which one do you hear?',
    groups: [
        { id: 'all', title: 'All pairs', note: 'Every contrast mixed together', makeRound: () => makeRound(SOUND_CONTRASTS) },
        ...SOUND_GROUPS.map(g => ({ ...g, makeRound: () => makeRound(SOUND_CONTRASTS.filter(c => c.group === g.id)) }))
    ],
    categories: SOUND_CONTRASTS,
    heading: () => '?',
    option: (q, i) => {
        const word = q.pair.cards[i].tones[q.pair.tone - 1];
        return `<span class="zh-option-name zh-option-big" lang="zh-Latn">${name(q, i)}</span>
            <span class="zh-option-note">${q.chosen === null ? '&nbsp;' : `<span lang="zh-CN">${escapeHtml(word.hanzi)}</span> <span lang="vi">${escapeHtml(word.meaning)}</span>`}</span>`;
    },
    verdict: (q) => escapeHtml(q.contrast.tip),
    mixUp: (q) => {
        const [first, second] = q.contrast.id.split('-');
        return q.answer === 0 ? `${first} heard as ${second}` : `${second} heard as ${first}`;
    }
});
