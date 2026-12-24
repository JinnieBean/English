/* Turns a whole number (up to 12 digits) into spoken Mandarin, one entry per
 * syllable: { hanzi, syllable, written, tone }. `written` is the dictionary tone
 * and `tone` the one actually said after tone changes. */
import { markedPinyin } from './chinese-pinyin-data.js';

const DIGITS = [
    ['零', 'ling', 2], ['一', 'yi', 1], ['二', 'er', 4], ['三', 'san', 1], ['四', 'si', 4],
    ['五', 'wu', 3], ['六', 'liu', 4], ['七', 'qi', 1], ['八', 'ba', 1], ['九', 'jiu', 3]
];
const UNITS = [null, ['十', 'shi', 2], ['百', 'bai', 3], ['千', 'qian', 1]];
const BIG_UNITS = [null, ['万', 'wan', 4], ['亿', 'yi', 4]]; // every four digits, not three
const LIANG = ['两', 'liang', 3];

export const MAX_DIGITS = 12;

function words(n) {
    if (n === 0) return [DIGITS[0]];
    const out = [];
    let gap = false; // zeros skipped since the last word; read as a single 零
    for (let group = 2; group >= 0; group--) {
        const value = Math.floor(n / 10000 ** group) % 10000;
        for (let place = 3; place >= 0; place--) {
            const digit = Math.floor(value / 10 ** place) % 10;
            if (!digit) { gap = true; continue; }
            if (gap && out.length) out.push(DIGITS[0]);
            gap = false;
            const leading = !out.length;
            // A leading 2 before 百 千 万 亿 is 两; elsewhere it stays 二
            if (leading && digit === 2 && (place > 1 || (group && value === 2))) out.push(LIANG);
            else if (!(leading && digit === 1 && place === 1)) out.push(DIGITS[digit]); // 12 is 十二, not 一十二
            if (place) out.push(UNITS[place]);
        }
        if (group && value) { out.push(BIG_UNITS[group]); gap = false; }
    }
    return out;
}

export function readNumber(n) {
    const out = words(n).map(([hanzi, syllable, tone]) => ({ hanzi, syllable, written: tone, tone }));
    out.forEach((w, i) => {
        const next = out[i + 1];
        if (!next) return;
        // 一百, 一千, 一万 and 一亿 change; the 一 of 一百一十 and 十一万 does not
        const ownUnit = '百千'.includes(next.hanzi) || ('万亿'.includes(next.hanzi) && (!i || out[i - 1].hanzi === '亿'));
        if (w.hanzi === '一' && ownUnit) w.tone = next.written === 4 ? 2 : 4;
        if (w.written === 3 && next.written === 3) w.tone = 2;
    });
    return out;
}

export const hanziOf = (words) => words.map(w => w.hanzi).join('');
export const clipsOf = (words) => words.map(w => [w.syllable, w.tone]);
/** Spoken pinyin as HTML, with the syllables whose tone changed marked. */
export const pinyinHtml = (words) => words.map(w => {
    const pinyin = markedPinyin(w.syllable, w.tone);
    return w.tone === w.written ? pinyin : `<b class="is-changed">${pinyin}</b>`;
}).join(' ');
