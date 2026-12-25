/* Pieces of markup shared by the HSK 1 pages, and their listen buttons. */
import { escapeHtml } from './utils.js';
import { PLAY_ICON } from './chinese-audio.js';
import { sayClips, saySentence, sayWord } from './chinese-speech.js';

const SOUND_ERROR = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';

export const han = (text) => `<span class="zh-hanzi" lang="zh-CN">${escapeHtml(text)}</span>`;
export const latin = (text, cls = 'zh-pinyin') => `<span class="${cls}" lang="zh-Latn">${escapeHtml(text)}</span>`;
/** Vietnamese text with Chinese inside: the Chinese runs get their own language. */
export const mixed = (text) => escapeHtml(text).replace(/\p{Script=Han}+/gu, '<span lang="zh-CN">$&</span>');

/** Pinyin above each word. */
export const ruby = (s) => `<span class="zh-ruby" lang="zh-CN">${s.words.map((w, i) =>
    `<ruby>${escapeHtml(w)}<rt lang="zh-Latn">${escapeHtml(s.pinyin[i])}</rt></ruby>`).join('')}</span>`;

/* What each listen button on the page reads */
const sounds = [];
const button = (play, label) => `<button type="button" class="zh-play" data-sound="${sounds.push(play) - 1}" aria-label="Nghe ${escapeHtml(label)}">${PLAY_ICON}</button>`;
export const wordButton = (word) => button((b) => sayWord(word, b), word.hanzi);
export const sentenceButton = (s) => button((b) => saySentence(s, b), s.hanzi);
export const clipButton = (clips, label) => button((b) => sayClips(clips, b), label);

/** Listen buttons inside root; failures are written to errorEl. */
export function enableSounds(root, errorEl) {
    root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sound]');
        if (!b) return;
        errorEl.textContent = '';
        if (!await sounds[b.dataset.sound](b)) errorEl.textContent = SOUND_ERROR;
    });
}

export const sentenceRow = (s, who = '') => `
    <li>${who ? `<span class="zh-who">${who}</span>` : ''}
        <span class="zh-line">${ruby(s)}<small>${escapeHtml(s.meaning)}</small></span>
        ${sentenceButton(s)}</li>`;

export const grammarCard = (g, extra = '') => `
    <section class="zh-gram">
        <h3>${mixed(g.title)}</h3>
        <p class="zh-formula">${mixed(g.formula)}</p>
        <p>${mixed(g.text)}</p>
        <ul class="zh-lines">${g.examples.map(s => sentenceRow(s)).join('')}</ul>
        ${extra}
    </section>`;
