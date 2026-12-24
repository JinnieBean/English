/* Dates, clock times and prices as spoken Mandarin, in the same word format as
 * chinese-number-reader.js: { hanzi, syllable, written, tone }. */
import { readNumber } from './chinese-number-reader.js';

const word = (hanzi, syllable, written, tone = written) => ({ hanzi, syllable, written, tone });
const DIAN = word('点', 'dian', 3);
const FEN = word('分', 'fen', 1);
const KUAI = word('块', 'kuai', 4);
const MAO = word('毛', 'mao', 2);
const LING = readNumber(0);
const LIANG = word('两', 'liang', 3);

/** Join parts, turning a third tone before another third tone into a second. */
function phrase(...parts) {
    const words = parts.flat();
    return words.map((w, i) => (w.written === 3 && words[i + 1]?.written === 3 ? { ...w, tone: 2 } : w));
}

/** A count before a unit: 2 is 两, and a lone 一 changes tone before it. */
function count(n, unit) {
    if (n === 2) return [LIANG, unit];
    if (n === 1) return [word('一', 'yi', 1, unit.written === 4 ? 2 : 4), unit];
    return [...readNumber(n), unit];
}

/** weekday as in Date.getDay(): 0 is Sunday */
export const readWeekday = (weekday) => phrase(
    word('星', 'xing', 1), word('期', 'qi', 1), weekday ? readNumber(weekday) : word('天', 'tian', 1));

export const readMonthDay = (month, day) => phrase(
    readNumber(month), word('月', 'yue', 4), readNumber(day), word('号', 'hao', 4));

export const readYear = (year) => phrase([...String(year)].flatMap(d => readNumber(Number(d))), word('年', 'nian', 2));

/** 12-hour clock. 一点 keeps its first tone, unlike 一 before other units. */
export function readTime(hour, minute) {
    const h = hour % 12 || 12;
    const hours = h === 2 ? LIANG : readNumber(h);
    if (minute === 0) return phrase(hours, DIAN);
    if (minute === 30) return phrase(hours, DIAN, word('半', 'ban', 4));
    return phrase(hours, DIAN, minute < 10 ? LING : [], readNumber(minute), FEN);
}

/** Everyday price from an amount in fen: 1250 is 十二块五, the last unit left out. */
export function readPrice(total) {
    const yuan = Math.floor(total / 100);
    const mao = Math.floor(total / 10) % 10;
    const fen = total % 10;
    if (!total) return phrase(LING, KUAI);
    const parts = yuan ? [count(yuan, KUAI)] : [];
    if (mao && fen) {
        // Inside a price 2 stays 二: 三块二毛五
        parts.push(yuan && mao === 2 ? [...readNumber(2), MAO] : count(mao, MAO), readNumber(fen));
    } else if (mao) parts.push(yuan ? readNumber(mao) : count(mao, MAO));
    else if (fen) parts.push(yuan ? [...LING, ...readNumber(fen), FEN] : count(fen, FEN));
    return phrase(...parts);
}
