/* Reads HSK 1 words and sentences aloud.
 *
 * Words use the recordings. Whole sentences were never recorded, so they use the
 * device's Chinese voice, and without one the recorded words are joined. */
import { playWord, stopAudio } from './chinese-audio.js';
import { WORDS } from './chinese-hsk1-data.js';

const parse = (text) => text.split(' ').map(s => (/\d$/.test(s) ? [s.slice(0, -1), Number(s.slice(-1))] : [s]));

/** Words without a recording of their own */
const CLIPS = {
    兰: 'lan2', 兰兰: 'lan2 lan2', 阿南: 'a1 nan2', 李: 'li3', 喂: 'wei2',
    ...Object.fromEntries(WORDS.filter(w => w.clips && w.hanzi !== '喂').map(w => [w.hanzi, w.clips.replace('~', '')]))
};
const NUMBER = /^[零一二三四五六七八九十]+$/;
export const bare = (word) => word.replace(/[^\p{Script=Han}]/gu, '');

export function clipsFor(word) {
    const text = bare(word);
    if (CLIPS[text]) return parse(CLIPS[text]);
    return NUMBER.test(text) ? [...text].map(c => [c]) : [[text]];
}

/* ---------- The device's Chinese voice ---------- */
const synth = window.speechSynthesis;
const findVoice = () => {
    const voices = synth?.getVoices() || [];
    // Cantonese and Taiwanese voices would teach other sounds
    return voices.find(v => /^(zh|cmn)[-_](Hans[-_])?CN/i.test(v.lang)) || voices.find(v => /^zh$/i.test(v.lang));
};
findVoice(); // some browsers only start loading their voices when asked
let speaking = null;

/** Stop everything, whichever way it was being read. */
export function stopSpeech() {
    speaking = null;
    synth?.cancel();
    stopAudio();
}

function speak(text, voice, btn) {
    return new Promise(resolve => {
        const line = new SpeechSynthesisUtterance(text);
        line.voice = voice;
        line.lang = voice.lang;
        line.rate = 0.8;
        speaking = line; // also keeps it from being collected half way
        btn?.classList.add('is-playing');
        let started = false;
        const finish = (ok) => {
            clearTimeout(timer);
            if (speaking !== line) { resolve(true); return; } // something else took over
            speaking = null;
            btn?.classList.remove('is-playing');
            resolve(ok);
        };
        const timer = setTimeout(() => { if (!started) finish(false); }, 2500); // online voices without a connection
        line.onstart = () => { started = true; };
        line.onend = () => finish(true);
        line.onerror = () => finish(false);
        synth.speak(line);
    });
}

async function read(text, clips, btn) {
    stopSpeech();
    const voice = findVoice();
    if (voice) {
        if (await speak(text, voice, btn)) return true;
        synth.cancel();
    }
    return playWord(clips, btn);
}

export function sayWord(word, btn) {
    if (word.clips?.startsWith('~')) return read(word.hanzi, clipsFor(word.hanzi), btn);
    stopSpeech();
    return playWord(word.clips ? parse(word.clips) : [[word.hanzi]], btn);
}

export function saySentence(s, btn) {
    if (s.clips) {
        stopSpeech();
        return playWord(parse(s.clips), btn);
    }
    return read(s.hanzi, s.words.flatMap(clipsFor), btn);
}

/** Listen buttons for sample syllables: "ni2 hao3" or a recorded word. */
export function sayClips(text, btn) {
    stopSpeech();
    return playWord(parse(text), btn);
}
