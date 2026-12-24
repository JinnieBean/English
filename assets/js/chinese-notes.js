/* Notes / Practice switch on the Chinese pages, and the listen buttons inside
 * the notes. #practice (or ?deck= on the flashcards) opens the practice side. */
import { playWord, stopAudio } from './chinese-audio.js';

const notes = document.getElementById('zh-notes');
const practice = document.querySelector('[data-practice]');
const error = document.getElementById('zh-note-error');

function show(view) {
    stopAudio();
    notes.hidden = view !== 'notes';
    practice.hidden = view !== 'practice';
    document.querySelectorAll('.zh-tabs [data-view]').forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.view === view)));
}

document.getElementById('main-content').addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-view]');
    if (tab) {
        const { view } = tab.dataset;
        show(view);
        history.replaceState(history.state, '', location.pathname + location.search + (view === 'practice' ? '#practice' : '#notes'));
        if (notes.contains(tab)) { // the button just clicked is now hidden
            window.scrollTo(0, 0);
            document.querySelector('.zh-tabs [data-view="practice"]').focus();
        }
        return;
    }
    const say = e.target.closest('[data-say]');
    if (!say) return;
    error.textContent = '';
    // "ni2 hao3" joins syllables; "多少" plays the recorded word
    const syllables = say.dataset.say.split(' ').map(s => (/\d$/.test(s) ? [s.slice(0, -1), Number(s.slice(-1))] : [s]));
    const ok = await playWord(syllables, say);
    if (!ok) error.textContent = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';
});

const fromUrl = () => location.hash === '#practice' ||
    (location.hash !== '#notes' && new URLSearchParams(location.search).has('deck')) ? 'practice' : 'notes';
// The phone menu bar scrolls sideways; bring the current page's link into it
const link = document.querySelector('.sidebar-nav .nav-link.active');
const bar = link?.closest('.sidebar-nav');
if (bar) bar.scrollLeft = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;

window.addEventListener('hashchange', () => {
    if (location.hash !== '#main-content') show(fromUrl()); // the skip link must not switch sides
});
show(fromUrl());
