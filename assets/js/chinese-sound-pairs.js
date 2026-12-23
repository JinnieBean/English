/* Minimal pairs for chinese_sounds.html: two syllables with the same tone that
 * differ in one easily confused sound. Built from the shared syllable data. */
import { PINYIN_DECKS, isFallbackAudio } from './chinese-pinyin-data.js';

const swapInitial = (a, b) => (s) => s.startsWith(a) && !s.startsWith(`${a}h`) ? b + s.slice(a.length) : null;
const swapEnding = (a, b) => (s) => s.endsWith(a) ? s.slice(0, -a.length) + b : null;
/* j/q/x take i or ü where zh/ch/sh do not, so match the closest-sounding finals */
const PALATAL = {
    i: 'i', ia: 'a', iao: 'ao', ie: 'e', iu: 'ou', ian: 'an', in: 'en', iang: 'ang', ing: 'eng', iong: 'ong',
    u: 'u', uan: 'uan', un: 'un'
};
const palatal = (a, b) => (s) => {
    const final = s.startsWith(a) ? PALATAL[s.slice(a.length)] : null;
    return final ? b + final : null;
};

/* match(): spelling of the partner syllable for the first sound, or null */
const CONTRASTS = [
    { id: 'zh-z', group: 'curl', match: swapInitial('zh', 'z'), tip: 'zh curls the tongue tip back; z keeps it flat behind the teeth.' },
    { id: 'ch-c', group: 'curl', match: swapInitial('ch', 'c'), tip: 'ch curls the tongue tip back; c keeps it flat behind the teeth.' },
    { id: 'sh-s', group: 'curl', match: swapInitial('sh', 's'), tip: 'sh curls the tongue tip back; s keeps it flat behind the teeth.' },
    { id: 'j-zh', group: 'palatal', match: palatal('j', 'zh'), tip: 'j has a flat tongue and spread lips; zh curls the tongue tip back.' },
    { id: 'q-ch', group: 'palatal', match: palatal('q', 'ch'), tip: 'q has a flat tongue and spread lips; ch curls the tongue tip back.' },
    { id: 'x-sh', group: 'palatal', match: palatal('x', 'sh'), tip: 'x has a flat tongue and spread lips; sh curls the tongue tip back.' },
    { id: 'an-ang', group: 'nasal', match: swapEnding('an', 'ang'), tip: 'an ends with the tongue touching behind the teeth; ang ends at the back of the mouth.' },
    { id: 'en-eng', group: 'nasal', match: swapEnding('en', 'eng'), tip: 'en ends with the tongue touching behind the teeth; eng ends at the back of the mouth.' },
    { id: 'in-ing', group: 'nasal', match: swapEnding('in', 'ing'), tip: 'in ends with the tongue touching behind the teeth; ing ends at the back of the mouth.' },
    { id: 'b-p', group: 'puff', match: swapInitial('b', 'p'), tip: 'p has a strong puff of air; b has none.' },
    { id: 'd-t', group: 'puff', match: swapInitial('d', 't'), tip: 't has a strong puff of air; d has none.' },
    { id: 'g-k', group: 'puff', match: swapInitial('g', 'k'), tip: 'k has a strong puff of air; g has none.' },
    { id: 'j-q', group: 'puff2', match: swapInitial('j', 'q'), tip: 'q has a strong puff of air; j has none.' },
    { id: 'zh-ch', group: 'puff2', match: swapInitial('zh', 'ch'), tip: 'ch has a strong puff of air; zh has none.' },
    { id: 'z-c', group: 'puff2', match: swapInitial('z', 'c'), tip: 'c has a strong puff of air; z has none.' },
    { id: 'n-l', group: 'liquid', match: swapInitial('n', 'l'), tip: 'n lets air out through the nose; l lets it out around the tongue.' },
    { id: 'l-r', group: 'liquid', match: swapInitial('l', 'r'), tip: 'l touches the ridge behind the teeth; r curls back without touching.' },
    { id: 'u-ü', group: 'round', match: (s) => ({ lu: 'lv', nu: 'nv', wu: 'yu' })[s] || null, tip: 'For ü, say i and round your lips; u is made further back.' }
];

/* Pairs left out of the quiz, by first syllable. Acoustic checks of the
   recordings (puff length, hiss pitch, vowel ending) could not confirm that the
   two clips really differ in the expected direction. */
const UNCONFIRMED = {
    'zh-z': 'zhuan4',
    'ch-c': 'chi4 chai2 chou4 chu4 chuo1 chui1 chuan4 chun2',
    'j-zh': 'jia3 jiu4',
    'q-ch': 'qiao2 qiang3 qiang4',
    'an-ang': 'fan1 fan3 huan4 jian3 zhuan4 san1',
    'en-eng': 'ben1 men1',
    'in-ing': 'bin4 min3 qin1 qin3 yin1',
    'b-p': 'bo1 bo2 bi3',
    'd-t': 'di1 duo2 dui1 dui4 duan1 dun1',
    'g-k': 'ge2 ge3 gou1 gu1 gu3 gua1 gua3 guai4 guan1 guan3 gun3 guang1',
    'j-q': 'jiao2 jie2 jian3 jin3 ju2 jue1 jue2',
    'zh-ch': 'zhi1 zha1 zha2 zhao2 zhou1 zhang1 zhong1 zhu1 zhu3 zhuo1 zhui1 zhuang1',
    'z-c': 'zi3 zai1 zao1 zan2 zong1 zui3 zuan1',
    'n-l': 'ne4 nai4 nei3 nao4 neng2 ni3 niao3 niao4 nie1 niu4 nian2 nian3 nin2 niang2 niang4 ning3 nong2 nu3 nuo4',
    'l-r': 'lu4 luo4'
};

export const SOUND_GROUPS = [
    { id: 'curl', title: 'zh ch sh / z c s', note: 'Curled or flat tongue' },
    { id: 'palatal', title: 'j q x / zh ch sh', note: 'Front or curled tongue' },
    { id: 'nasal', title: '-n / -ng', note: 'an ang, en eng, in ing' },
    { id: 'puff', title: 'b d g / p t k', note: 'Without or with a puff of air' },
    { id: 'puff2', title: 'j zh z / q ch c', note: 'Without or with a puff of air' },
    { id: 'liquid', title: 'n / l / r', note: 'Nose, side or curled' },
    { id: 'round', title: 'u / ü', note: 'Back or front rounded vowel' }
];

const cards = new Map(PINYIN_DECKS.flatMap(d => d.cards.map(c => [c.syllable, c])));
const usable = (card, tone) => card.tones[tone - 1].hanzi && !isFallbackAudio(card.syllable, tone);

/** [{ id, group, tip, label, pairs: [{ tone, cards: [first, second] }] }] */
export const SOUND_CONTRASTS = CONTRASTS.map(({ match, ...contrast }) => {
    const skip = new Set((UNCONFIRMED[contrast.id] || '').split(' '));
    return {
        ...contrast,
        label: contrast.id.replace('-', ' / '),
        pairs: [...cards.values()].flatMap(first => {
            const second = cards.get(match(first.syllable));
            return second
                ? [1, 2, 3, 4]
                    .filter(t => usable(first, t) && usable(second, t) && !skip.has(first.syllable + t))
                    .map(tone => ({ tone, cards: [first, second] }))
                : [];
        })
    };
});
