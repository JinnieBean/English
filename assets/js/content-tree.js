/**
 * content-tree.js — Shared engine for the Grammar & Pronunciation trees.
 * Both sections share identical structure: categories → lessons → units,
 * plus an optional "intro" document rendered by the lesson page.
 *
 * Config shape:
 * {
 *   overviewContainerId, lessonContainerId,      // container ids on each page type
 *   categories, lessons, units, intro,           // Firestore collection names (intro optional)
 *   lessonPage,                                  // e.g. 'grammar_lesson.html'
 *   cssPrefix,                                   // 'grammar' | 'pronunciation'
 * }
 */
import { collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from './firebase-config.js';
import { escapeHtml, iconSvg } from './utils.js';
import {
    lessonLearned, setLessonLearned, recordActivity, onStoreAuthChanged
} from './progress-store.js';
import { lessonCards } from './card-loader.js';
import { cachedLoad } from './idb-cache.js';

const SKELETON = `
    <div class="grammar-category" style="margin-bottom: 3rem;">
        <div class="skeleton skeleton-title"></div>
        <div style="margin-bottom: 1.5rem;">
            <div class="skeleton skeleton-text"></div>
            <div class="skeleton skeleton-text short"></div>
        </div>
    </div>`;

function showError(container, message, retryFn) {
    container.innerHTML = `
        <div class="error-state">
            <p>${escapeHtml(message)}</p>
            <button type="button" class="btn-retry">Try again</button>
        </div>`;
    container.querySelector('.btn-retry')?.addEventListener('click', retryFn);
}

const isDraft = (d) => d.status === 'draft';

async function fetchAll(name) {
    const { data: items } = await cachedLoad(`tree:${name}`, async () => {
        const snap = await getDocs(collection(db, name));
        return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !isDraft(x));
    });
    items.sort((a, b) => (a.order || 0) - (b.order || 0));
    return items;
}

export async function initContentTree(cfg) {
    /* ---------- Overview page ---------- */
    const overviewContainer = document.getElementById(cfg.overviewContainerId);
    if (overviewContainer) {
        const load = async () => {
            overviewContainer.innerHTML = Array(3).fill(SKELETON).join('');
            try {
                // Fetch the three levels (+ intro doc, when configured) in parallel instead of a waterfall
                const [categories, lessons, units, introSnap] = await Promise.all([
                    fetchAll(cfg.categories),
                    fetchAll(cfg.lessons),
                    fetchAll(cfg.units),
                    cfg.intro ? getDoc(doc(db, cfg.intro, 'main')).catch(() => null) : Promise.resolve(null)
                ]);

                if (!categories.length) {
                    overviewContainer.innerHTML = '<p class="empty-state">No content has been published yet.</p>';
                    return;
                }

                // B6 — "Introduction" entry pointing at ?id=intro (lesson page
                // already knows how to render the intro doc)
                const introHtml = (introSnap && introSnap.exists()) ? `
                    <div class="${cfg.cssPrefix}-intro reveal">
                        <h2 class="${cfg.cssPrefix}-intro-title">${escapeHtml(introSnap.data().title || 'Introduction')}</h2>
                        <a href="${cfg.lessonPage}?id=intro" class="${cfg.cssPrefix}-read-more">Read the introduction &rarr;</a>
                    </div>` : '';

                overviewContainer.innerHTML = introHtml + categories.map(cat => {
                    const catLessons = lessons.filter(l => l.categoryId === cat.id);

                    let lesHtml;
                    if (catLessons.length > 0) {
                        lesHtml = catLessons.map(l => {
                            const uniHtml = units.filter(u => u.lessonId === l.id).map(unit => `
                                <a href="${cfg.lessonPage}?id=${encodeURIComponent(unit.id)}&type=unit" class="${cfg.cssPrefix}-lesson-link unit-link"
                                    data-lp-key="${cfg.cssPrefix}:unit:${unit.id}">
                                    <span class="unit-bullet" aria-hidden="true">&bull;</span>
                                    <span class="lesson-title">${escapeHtml(unit.title)}</span>
                                </a>`).join('');

                            return `
                            <div class="${cfg.cssPrefix}-lesson-group">
                                <a href="${cfg.lessonPage}?id=${encodeURIComponent(l.id)}&type=lesson" class="${cfg.cssPrefix}-lesson-link lesson-heading"
                                    data-lp-key="${cfg.cssPrefix}:lesson:${l.id}">
                                    <span class="lesson-title">${escapeHtml(l.title)}</span>
                                </a>
                                <div class="${cfg.cssPrefix}-lesson-units">${uniHtml}</div>
                            </div>`;
                        }).join('');
                    } else {
                        lesHtml = '<div class="tree-empty">No lessons available in this category.</div>';
                    }

                    return `
                        <div class="${cfg.cssPrefix}-category reveal">
                            <h3 class="${cfg.cssPrefix}-category-title">${escapeHtml(cat.title)}</h3>
                            <div class="${cfg.cssPrefix}-category-lessons">${lesHtml}</div>
                        </div>`;
                }).join('');

                // B5 — put a check mark next to lessons already marked as learned
                const syncOverviewLearned = () => {
                    overviewContainer.querySelectorAll('[data-lp-key]').forEach(a => {
                        const existing = a.querySelector('.lp-done');
                        const done = lessonLearned(a.dataset.lpKey);
                        if (done && !existing) {
                            a.insertAdjacentHTML('beforeend', '<span class="lp-done" title="Learned">&#10003;</span>');
                        } else if (!done && existing) {
                            existing.remove();
                        }
                    });
                };
                syncOverviewLearned();
                onStoreAuthChanged(syncOverviewLearned);

                requestAnimationFrame(() => window.initRevealAnimations?.());
            } catch (e) {
                console.error(e);
                showError(overviewContainer, `Could not load ${cfg.label} data. Please check your connection.`, load);
            }
        };
        load();
    }

    /* ---------- Lesson page ---------- */
    const lessonContainer = document.getElementById(cfg.lessonContainerId);
    if (lessonContainer) {
        const urlParams = new URLSearchParams(window.location.search);
        const lessonId = urlParams.get('id');

        const loadLesson = async () => {
            if (!lessonId) {
                lessonContainer.innerHTML = '<div class="error-state"><p>Lesson ID missing from the URL.</p></div>';
                return;
            }

            lessonContainer.innerHTML = '<div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div><div class="skeleton skeleton-text"></div><div class="skeleton skeleton-text short"></div>';

            const loadDoc = async (coll, id) => {
                const { data } = await cachedLoad(`doc:${coll}:${id}`, async () => {
                    const s = await getDoc(doc(db, coll, id));
                    return s.exists() ? s.data() : null;
                });
                return data;
            };

            try {
                let title = '';
                let authorHtml = '';
                let content = '';

                if (lessonId === 'intro' && cfg.intro) {
                    const data = await loadDoc(cfg.intro, 'main');
                    if (data) {
                        title = data.title || `${cfg.label} Overview`;
                        content = data.content || '';
                    }
                } else if (urlParams.get('type') === 'unit') {
                    const data = await loadDoc(cfg.units, lessonId);
                    if (data) {
                        title = data.title;
                        authorHtml = data.author ? `<p class="lesson-author">Written By ${escapeHtml(data.author)}</p>` : '';
                        content = data.content || '';
                    }
                } else {
                    const data = await loadDoc(cfg.lessons, lessonId);
                    if (data) {
                        title = data.title;
                        authorHtml = data.author ? `<p class="lesson-author">Written By ${escapeHtml(data.author)}</p>` : '';
                        content = data.content || '';
                    }
                }

                if (!title) {
                    lessonContainer.innerHTML = `
                        <div class="error-state">
                            <p>Content not found.</p>
                            <a class="btn-retry" href="${cfg.overviewHref}">Back to overview</a>
                        </div>`;
                    return;
                }

                document.title = `${title} — Thor's Notes`;
                window.renderBreadcrumb?.([
                    { label: 'Home', href: 'index.html' },
                    { label: cfg.label, href: cfg.overviewHref },
                    { label: title }
                ]);

                // B5 — stable progress key: prefix:type:id
                const lpType = lessonId === 'intro' ? 'intro'
                    : (urlParams.get('type') === 'unit' ? 'unit' : 'lesson');
                const lpKey = `${cfg.cssPrefix}:${lpType}:${lessonId}`;
                const learned = lessonLearned(lpKey);

                lessonContainer.innerHTML = `
                    <div class="lesson-header">
                        <h1 class="lesson-main-title">${escapeHtml(title)}</h1>
                        ${authorHtml}
                        <button type="button" id="lesson-learned-btn" class="lesson-learned-btn${learned ? ' learned' : ''}"
                            aria-pressed="${learned}">
                            ${learned ? '&#10003; Learned' : '&#9711; Mark as learned'}
                        </button>
                    </div>
                    <div class="lesson-content">
                        ${content}
                    </div>
                `;

                const learnedBtn = document.getElementById('lesson-learned-btn');
                const syncLearnedBtn = () => {
                    if (!learnedBtn) return;
                    const isDone = lessonLearned(lpKey);
                    learnedBtn.classList.toggle('learned', isDone);
                    learnedBtn.setAttribute('aria-pressed', String(isDone));
                    learnedBtn.innerHTML = isDone ? '&#10003; Learned' : '&#9711; Mark as learned';
                };
                learnedBtn?.addEventListener('click', () => {
                    const nowLearned = !lessonLearned(lpKey);
                    setLessonLearned(lpKey, nowLearned);
                    if (nowLearned) recordActivity(1);
                    syncLearnedBtn();
                });
                onStoreAuthChanged(syncLearnedBtn);

                // B-flashcards — derive Q/A cards from the lesson headings and
                // offer a flashcard/quiz session (SRS-graded, reviewable).
                if (lpType !== 'intro') {
                    setupLessonStudyTools(
                        lessonContainer.querySelector('.lesson-header'),
                        lessonCards(content, lessonId, `${cfg.cssPrefix}_${lpType}`)
                    );
                }

                enhanceLessonPage();
            } catch (e) {
                console.error(e);
                showError(lessonContainer, 'Could not load this lesson. Please check your connection.', loadLesson);
            }
        };
        loadLesson();
    }
}

/* ---------- Lesson flashcards / quiz (shared overlay from ui.js) ---------- */
function ensureFlashcardOverlay() {
    if (document.getElementById('flashcard-overlay')) return;
    document.body.insertAdjacentHTML('beforeend', `
        <div class="flashcard-overlay" id="flashcard-overlay" aria-hidden="true">
            <div class="flashcard-modal" role="dialog" aria-modal="true" aria-label="Lesson flashcards">
                <button class="flashcard-close" id="flashcard-close" data-fc-action="close" aria-label="Close">&times;</button>
                <div class="flashcard-counter" id="fc-counter" aria-live="polite">1 / 1</div>
                <div class="flashcard-progress-bar">
                    <div class="flashcard-progress-fill" id="fc-progress-fill" style="width:0%"></div>
                </div>
                <div class="flashcard-card" id="flashcard-card-area"></div>
                <div class="flashcard-actions"></div>
            </div>
        </div>`);
}

function hiddenToolBtn(id, cls) {
    let btn = document.getElementById(id);
    if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.id = id;
        btn.className = cls;
        btn.style.display = 'none';
        document.body.appendChild(btn);
    }
    return btn;
}

function setupLessonStudyTools(headerEl, cards) {
    if (!headerEl || cards.length < 2 || !window.initFlashcard) return;

    const fcBtn = document.createElement('button');
    fcBtn.type = 'button';
    fcBtn.className = 'lesson-learned-btn lesson-fc-btn';
    fcBtn.innerHTML = `${iconSvg('layers')} Flashcards (${cards.length})`;
    headerEl.appendChild(fcBtn);
    fcBtn.addEventListener('click', () => {
        ensureFlashcardOverlay();
        const toggle = hiddenToolBtn('flashcard-toggle-btn', 'flashcard-toggle-btn');
        window.initFlashcard(cards, null); // null → per-card SRS grading, no unit badge
        toggle.click();
    });

    if (cards.length >= 4 && window.initQuiz) {
        const qzBtn = document.createElement('button');
        qzBtn.type = 'button';
        qzBtn.className = 'lesson-learned-btn lesson-fc-btn';
        qzBtn.innerHTML = `${iconSvg('help')} Quiz`;
        headerEl.appendChild(qzBtn);
        qzBtn.addEventListener('click', () => {
            const toggle = hiddenToolBtn('quiz-toggle-btn', 'flashcard-toggle-btn');
            window.initQuiz(cards);
            toggle.click();
        });
    }
}

/* ---------- Lesson audio hardening (temporary browser-TTS fallback) ----------
   TinyMCE lesson content may embed raw <audio> tags pointing at hosts
   that block hotlinking (notably dictionary.cambridge.org, which answers
   direct media requests with a 403 Cloudflare challenge). Until those
   URLs are re-hosted, every lesson <audio> gets a browser-TTS button so
   learners can still listen:
   - blocked/empty src -> replaced with a TTS fallback button (+ note)
   - other hosts      -> kept, with a TTS button added beside them, and
     swapped for the same fallback if the media element errors.
   Clicks are handled by ui.js's global delegated .audio-tts-btn wiring
   (window.speakText via speechSynthesis), so no per-button binding here. */
const BLOCKED_AUDIO_HOSTS = ['dictionary.cambridge.org'];

function wordFromAudioUrl(src) {
    try {
        const file = new URL(src, window.location.href).pathname.split('/').filter(Boolean).pop() || '';
        const soundMatch = file.match(/sound[_-]([a-z' -]+?)(?:[_-]\d|$)/i);
        if (soundMatch) return soundMatch[1].replace(/[_-]+/g, ' ').trim();
        const stem = file.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\d+$/, '').trim();
        return /^[a-z' -]{2,60}$/i.test(stem) ? stem : '';
    } catch { return ''; }
}

function speakTextForAudio(audioEl, src) {
    if (audioEl?.dataset?.say) return audioEl.dataset.say;
    const cap = audioEl?.closest?.('figure')?.querySelector?.('figcaption')?.textContent?.trim();
    if (cap && cap.length <= 80) return cap;
    let sib = audioEl?.previousElementSibling;
    for (let i = 0; i < 3 && sib; i++, sib = sib.previousElementSibling) {
        const t = sib.textContent?.trim();
        if (t && t.length <= 80 && /[a-z]/i.test(t)) return t;
    }
    return wordFromAudioUrl(src);
}

function lessonAudioFallback(text) {
    const say = escapeHtml(text || '');
    const btn = (say && 'speechSynthesis' in window)
        ? `<button class="audio-tts-btn" type="button" title="Read aloud with text-to-speech" data-say="${say}" aria-label="Read aloud">${iconSvg('volume')}</button>`
        : '';
    const note = say
        ? `Audio source blocked — tap to listen via text-to-speech: ${say}.`
        : 'Audio unavailable.';
    return `<span class="lesson-audio-fallback">${btn}<span class="audio-none">${note}</span></span>`;
}

function upgradeLessonAudio(content) {
    content.querySelectorAll('audio').forEach((audioEl) => {
        if (audioEl.dataset.upgraded === '1') return;
        audioEl.dataset.upgraded = '1';
        const src = audioEl.getAttribute('src')
            || audioEl.querySelector('source')?.getAttribute('src')
            || '';
        audioEl.setAttribute('preload', 'none');
        audioEl.style.maxWidth = '100%';

        let blocked = !src;
        try {
            const host = new URL(src, window.location.href).hostname.toLowerCase();
            blocked = BLOCKED_AUDIO_HOSTS.some(h => host === h || host.endsWith('.' + h));
        } catch { /* unparseable src -> error listener below handles it */ }

        const swap = () => {
            if (audioEl.dataset.swapped === '1') return;
            audioEl.dataset.swapped = '1';
            const tmp = document.createElement('span');
            tmp.innerHTML = lessonAudioFallback(speakTextForAudio(audioEl, src));
            audioEl.replaceWith(tmp.firstElementChild);
        };

        if (blocked) { swap(); return; }

        // Temporary TTS companion next to working file audio
        const say = speakTextForAudio(audioEl, src);
        if (say && 'speechSynthesis' in window && !audioEl.nextElementSibling?.classList?.contains('lesson-tts-inline')) {
            const wrap = document.createElement('span');
            wrap.innerHTML = `<button class="audio-tts-btn lesson-tts-inline" type="button" title="Read aloud with text-to-speech (temporary)" data-say="${escapeHtml(say)}" aria-label="Read aloud">${iconSvg('volume')}</button>`;
            audioEl.after(wrap.firstElementChild);
        }

        // Swap only on a real fetch failure, not on empty metadata
        audioEl.addEventListener('error', swap, true);
        audioEl.querySelectorAll('source').forEach(s => s.addEventListener('error', swap, true));
    });
}

/* ---------- Lesson reading kit: progress bar, TOC, font size ---------- */
function enhanceLessonPage() {
    const content = document.querySelector('.lesson-content');
    if (!content) return;

    upgradeLessonAudio(content);

    /* Reading progress bar */
    if (!document.getElementById('reading-progress-bar')) {
        const bar = document.createElement('div');
        bar.id = 'reading-progress-bar';
        bar.innerHTML = '<div class="rp-fill"></div>';
        document.body.appendChild(bar);
    }
    const rpFill = document.querySelector('#reading-progress-bar .rp-fill');
    const onScroll = () => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
        if (rpFill) rpFill.style.width = pct + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* Font size controls (persisted) */
    const FONT_SIZES = { sm: '0.95rem', md: '1.05rem', lg: '1.22rem' };
    const applyLessonFont = (sizeKey) => {
        const key = FONT_SIZES[sizeKey] ? sizeKey : 'md';
        content.style.fontSize = FONT_SIZES[key];
        localStorage.setItem('tn-lesson-font', key);
        document.querySelectorAll('.lesson-font-btn').forEach(b => {
            const active = b.dataset.size === key;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', String(active));
        });
    };
    const headerEl = content.parentElement?.querySelector('.lesson-header');
    if (headerEl && !headerEl.querySelector('.lesson-font-controls')) {
        const savedFont = localStorage.getItem('tn-lesson-font') || 'md';
        const fc = document.createElement('div');
        fc.className = 'lesson-font-controls';
        fc.setAttribute('role', 'group');
        fc.setAttribute('aria-label', 'Reading font size');
        fc.innerHTML = `
            <button type="button" class="lesson-font-btn" data-size="sm" title="Smaller text">A&minus;</button>
            <button type="button" class="lesson-font-btn" data-size="md" title="Default text">A</button>
            <button type="button" class="lesson-font-btn" data-size="lg" title="Larger text">A+</button>`;
        fc.addEventListener('click', (ev) => {
            const b = ev.target.closest('.lesson-font-btn');
            if (b) applyLessonFont(b.dataset.size);
        });
        headerEl.appendChild(fc);
        applyLessonFont(savedFont);
    }

    /* Table of contents from h2/h3 */
    const headings = [...content.querySelectorAll('h2, h3')];
    const existingToc = document.getElementById('lesson-toc');
    existingToc?.remove();
    if (headings.length >= 2) {
        headings.forEach((h, i) => { h.id = h.id || `lesson-h-${i}`; });
        const toc = document.createElement('nav');
        toc.id = 'lesson-toc';
        toc.className = 'lesson-toc';
        toc.setAttribute('aria-label', 'Table of contents');
        toc.innerHTML = '<div class="toc-title">On this page</div>' + headings.map(h =>
            `<a href="#${h.id}" class="${h.tagName.toLowerCase()}">${escapeHtml(h.textContent)}</a>`).join('');
        content.prepend(toc);

        const links = [...toc.querySelectorAll('a')];
        const setActive = (id) => links.forEach(a =>
            a.classList.toggle('active', a.getAttribute('href') === '#' + id));
        const obs = new IntersectionObserver((entries) => {
            entries.forEach(en => { if (en.isIntersecting) setActive(en.target.id); });
        }, { rootMargin: '-70px 0px -65% 0px' });
        headings.forEach(h => obs.observe(h));
    }
}
