/**
 * ui.js — Thor's Notes UI Enhancement Module
 * Handles: Dark Mode (#7), Fade-in (#9), Custom Audio (#13),
 *          Vocab Highlight (#14), Flashcard Mode (#10),
 *          Progress Indicator (#11), Breadcrumb (#5), Stats (#8)
 */
import { escapeHtml, formatTime, applyAudioVersion, recordLastStudied, getLastStudied, debounce, iconSvg } from './utils.js';
import { ensureSearchIndex, getCachedSearchIndex, searchItems } from './search-index.js';
import {
    initStore, getKnownSet, markKnown,
    srsGrade, srsDueList, getUser, signInWithGoogle, signOutUser,
    onStoreAuthChanged, onAuthError, recordActivity, isAuthResolved
} from './progress-store.js';

/* ==============================================
   #7 — DARK MODE TOGGLE
   ============================================== */
function initDarkMode() {
    const toggle = document.getElementById('dark-mode-toggle');
    if (!toggle) return;

    const icon = toggle.querySelector('.dm-icon');
    const label = toggle.querySelector('.dm-label');

    // Browser-chrome color follows the effective theme. Pages ship two metas:
    // a default (light) one and one keyed to prefers-color-scheme. When the
    // stored preference disagrees with the system, collapse to a fixed value.
    const applyThemeColor = (dark) => {
        const base = document.querySelector('meta[name="theme-color"]:not([media])');
        const sys = document.querySelector('meta[name="theme-color"][media]');
        if (!base) return;
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (dark === prefersDark) {
            base.content = '#e8f0ec';
            if (sys) {
                sys.media = '(prefers-color-scheme: dark)';
                sys.content = '#0f1f22';
            }
        } else {
            base.content = dark ? '#0f1f22' : '#e8f0ec';
            if (sys) sys.media = 'not all';
        }
    };

    const applyTheme = (dark) => {
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
        applyThemeColor(dark);
    };

    // Apply saved preference immediately
    const saved = localStorage.getItem('theme-dark') === 'true';
    applyTheme(saved);

    toggle.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        applyTheme(!isDark);
        localStorage.setItem('theme-dark', !isDark);
    });
}

/* ==============================================
   #9 — INTERSECTION OBSERVER FADE-IN
   ============================================== */
/** Resolves once the card's picture can be painted, or after a second. */
function pictureReady(el) {
    const img = el.matches('.note-card, .topic-card') && el.querySelector('img');
    if (!img) return null;
    return Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 1000))]);
}

function initRevealAnimations() {
    const elements = document.querySelectorAll('.reveal:not(.visible)');
    if (!elements.length) return;

    const show = (el) => {
        el.classList.add('visible');
        // Hand the element back to its own styles, so hover is not delayed
        Promise.allSettled((el.getAnimations?.() || []).map(a => a.finished)).then(() => {
            el.style.transitionDelay = '';
            if (el.matches('.note-card, .topic-card:not(.coming-soon)')) el.classList.remove('reveal', 'visible');
        });
    };

    const observer = new IntersectionObserver((entries) => {
        // Cards that arrive together wait for each other's pictures
        const arrived = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
        arrived.forEach(el => observer.unobserve(el));
        const cards = arrived.filter(el => el.matches('.note-card, .topic-card'));
        arrived.filter(el => !cards.includes(el)).forEach(show);
        if (cards.length) Promise.all(cards.map(pictureReady)).then(() => cards.forEach(show));
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    elements.forEach((el, i) => {
        el.style.transitionDelay = `${Math.min(i, 8) * 0.05}s`;
        observer.observe(el);
    });
}

/* ==============================================
   #5 — BREADCRUMB GENERATION
   Usage: <nav class="breadcrumb-container" id="breadcrumb-container"
            data-crumbs='[{"label":"Home","href":"index.html"},...]'></nav>
   Dynamic pages may instead call window.renderBreadcrumb([{label, href}...]).
   Pages that fill the container asynchronously should mark it with
   `data-section` or `data-dynamic` so a skeleton shows until data arrives.
   ============================================== */
const BC_HOME_SVG = '<svg class="bc-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>';
const BC_CHEVRON_SVG = '<svg class="bc-sep" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>';

function bcRenderItems(crumbs) {
    return crumbs.map((c, i) => {
        const isLast = i === crumbs.length - 1;
        const label = escapeHtml(c.label);
        const icon = (i === 0 && /^home$/i.test(String(c.label).trim())) ? BC_HOME_SVG : '';
        const sep = isLast ? '' : BC_CHEVRON_SVG;
        if (isLast || !c.href) {
            return `<span class="bc-item"><span class="bc-current" aria-current="page">${icon}${label}</span></span>${sep}`;
        }
        return `<span class="bc-item"><a class="bc-link" href="${escapeHtml(c.href)}">${icon}${label}</a></span>${sep}`;
    });
}

window.renderBreadcrumb = function (crumbs, opts = {}) {
    const container = document.getElementById('breadcrumb-container');
    if (!container || !crumbs?.length) return;

    /* Phase 2 (mobile): trails longer than 3 levels collapse the middle
       links into an ellipsis chip; clicking it expands the full trail. */
    if (!opts.noCollapse && crumbs.length > 3) {
        const head = crumbs[0];
        const tail = crumbs[crumbs.length - 1];
        const dropped = crumbs.slice(1, -1);
        const fullTrail = crumbs.map(c => c.label).join(' / ');
        const ellipsisChip = `<span class="bc-item">`
            + `<button type="button" class="bc-link bc-ellipsis" aria-label="Show full breadcrumb path" title="${escapeHtml(fullTrail)}">…</button></span>${BC_CHEVRON_SVG}`;
        container.hidden = false;
        container.innerHTML = `<nav class="breadcrumb" aria-label="Breadcrumb">`
            + bcRenderItems([head]).join('') + ellipsisChip + bcRenderItems([tail]).join('')
            + `</nav>`;
        const btn = container.querySelector('.bc-ellipsis');
        if (btn) btn.addEventListener('click', () => {
            const full = bcRenderItems([head, ...dropped, tail]);
            container.innerHTML = `<nav class="breadcrumb" aria-label="Breadcrumb">${full.join('')}</nav>`;
        });
        return;
    }

    const items = bcRenderItems(crumbs);

    container.hidden = false;
    container.innerHTML = `<nav class="breadcrumb" aria-label="Breadcrumb">${items.join('')}</nav>`;
};

function renderBreadcrumbPlaceholder(container) {
    container.hidden = false;
    container.innerHTML = `<nav class="breadcrumb" aria-label="Breadcrumb" aria-busy="true">`
        + `<span class="bc-skeleton" style="width:5rem"></span>${BC_CHEVRON_SVG}`
        + `<span class="bc-skeleton" style="width:7.5rem"></span>${BC_CHEVRON_SVG}`
        + `<span class="bc-skeleton" style="width:9.5rem"></span>`
        + `</nav>`;
}

function initBreadcrumb() {
    const container = document.getElementById('breadcrumb-container');
    if (!container) return;

    let crumbs = [];
    try { crumbs = JSON.parse(container.dataset.crumbs || '[]'); } catch { crumbs = []; }
    if (!crumbs.length) {
        // Dynamic pages fill this container themselves after their data loads
        if (container.childElementCount) return; // the page was quicker
        if (container.dataset.section || 'dynamic' in container.dataset) {
            renderBreadcrumbPlaceholder(container);
        } else if (!container.id.includes('dynamic')) {
            container.hidden = true;
        }
        return;
    }
    window.renderBreadcrumb(crumbs);
}

/* ==============================================
   #13 — CUSTOM AUDIO PLAYER
   All wiring is done via DELEGATED listeners on `document`:
   - clicks are handled with closest() lookups (no inline onclick,
     immune to CSP/extensions stripping inline handlers)
   - media events (play/pause/ended/timeupdate/…) do not bubble, but
     capture-phase document listeners still receive them, so each
     player needs no per-instance binding at all.
   ============================================== */
const _PLAY_SVG = '<polygon points="5 3 19 12 5 21 5 3"/>';
const _PAUSE_SVG = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';

function ttsButton(text) {
    if (!text || !('speechSynthesis' in window)) {
        return '<span class="audio-none">No audio</span>';
    }
    return `
        <button class="audio-tts-btn" type="button" title="Text-to-speech"
            data-say="${escapeHtml(text)}" aria-label="Read aloud">${iconSvg('volume')}</button>
    `;
}

const AUDIO_SPEEDS = [1, 0.75, 1.5, 0.5];
function getSavedAudioSpeed() {
    const saved = parseFloat(localStorage.getItem('tn-audio-speed') || '1');
    return AUDIO_SPEEDS.includes(saved) ? saved : 1;
}

function buildCustomAudioPlayer(src, ttsText) {
    if (!src) {
        return `<span class="audio-group-tts">${ttsButton(ttsText)}</span>`;
    }

    // Longman rotates ?version= on its audio files — always force the
    // current version at playback time so stale DB URLs keep working.
    const effectiveSrc = applyAudioVersion(src);
    const id = 'ap-' + Math.random().toString(36).slice(2, 10);
    const safeSrc = escapeHtml(effectiveSrc);
    const safeTts = escapeHtml(ttsText || '');
    const initSpeed = getSavedAudioSpeed();
    return `
        <div class="custom-audio-player" id="${id}" data-src="${safeSrc}" data-tts="${safeTts}">
            <button class="audio-play-btn" aria-label="Play audio" type="button">
                <svg viewBox="0 0 24 24">${_PLAY_SVG}</svg>
            </button>
            <button class="audio-more-btn" type="button" title="Speed, repeat, download" aria-label="Audio options" aria-expanded="false" aria-controls="${id}-panel">${iconSvg('more')}</button>
            <div class="audio-panel" id="${id}-panel" hidden>
            <input type="range" class="audio-seek-slider" id="${id}-seek" min="0" max="100" step="0.1"
                value="0" aria-label="Seek">
            <span class="audio-duration" id="${id}-dur">--:--</span>
            <div class="audio-controls-extra">
                <button class="audio-speed-btn" type="button" title="Playback speed" aria-label="Playback speed">${initSpeed}x</button>
                <button class="audio-loop-btn" type="button" title="Repeat" aria-label="Repeat" aria-pressed="false">${iconSvg('repeat')}</button>
                <a class="audio-download-btn" href="${safeSrc}" download title="Download" aria-label="Download audio">${iconSvg('download')}</a>
            </div>
            </div>
            <audio id="${id}-audio" preload="none" src="${safeSrc}"></audio>
        </div>
    `;
}

window._audioInstances = {};

/** Closes open audio option panels, except the one inside `keep`. */
function closeAudioPanels(keep) {
    document.querySelectorAll('.audio-panel:not([hidden])').forEach(panel => {
        if (keep?.contains(panel)) return;
        panel.hidden = true;
        panel.parentElement.querySelector('.audio-more-btn').setAttribute('aria-expanded', 'false');
    });
}

function playerIdOfAudio(audioEl) {
    return audioEl?.id?.replace(/-audio$/, '') || null;
}

function setPlayingLook(container, on) {
    container?.classList.toggle('playing', on);
    const svg = container?.querySelector('.audio-play-btn svg');
    if (svg) svg.innerHTML = on ? _PAUSE_SVG : _PLAY_SVG;
}

function showAudioError(container) {
    if (!container) return;
    setPlayingLook(container, false); // a failed file never fires "pause"
    const ttsText = container.dataset.tts;
    if (ttsText && 'speechSynthesis' in window) {
        const durEl = container.querySelector('.audio-duration');
        if (durEl) durEl.textContent = 'TTS';
        window.speakText({ dataset: { say: ttsText } });
        return;
    }
    container.classList.add('audio-error');
    const durEl = container.querySelector('.audio-duration');
    if (durEl) durEl.textContent = 'unavailable';
}

window.toggleAudio = function (playerId) {
    const container = document.getElementById(playerId);
    const audio = document.getElementById(playerId + '-audio');
    if (!container || !audio) return;

    // Pause all other players
    Object.keys(window._audioInstances).forEach(id => {
        if (id !== playerId) {
            const other = window._audioInstances[id];
            if (other && !other.paused) other.pause();
        }
    });

    window._audioInstances[playerId] = audio;

    if (audio.paused) {
        audio.playbackRate = getSavedAudioSpeed();
        // While starting, failures are handled here and not by the "error" listener,
        // which would read the word aloud a second time.
        container.dataset.starting = '1';
        const started = () => { delete container.dataset.starting; };
        const failed = (e) => {
            started();
            if (e?.name !== 'AbortError') showAudioError(container); // AbortError: paused while loading
        };
        audio.play().then(started, (e) => {
            // One retry after forcing a fresh load (helps stale/blocked metadata),
            // then surface the failure visibly instead of failing silently.
            if (e?.name !== 'AbortError' && container.dataset.retry !== '1') {
                container.dataset.retry = '1';
                try { audio.load(); } catch { /* noop */ }
                setTimeout(() => {
                    if (!container.isConnected) return; // the flashcard was already left
                    audio.play().then(started, failed);
                }, 200);
            } else {
                failed(e);
            }
        });
    } else {
        audio.pause();
    }
};

window.seekAudio = function (playerId, value) {
    const audio = document.getElementById(playerId + '-audio');
    const seekEl = document.getElementById(playerId + '-seek');
    if (!audio || !seekEl || !isFinite(audio.duration)) return;
    seekEl.dataset.dragging = '1';
    audio.currentTime = (parseFloat(value) / 100) * audio.duration;
    clearTimeout(seekEl._dragT);
    seekEl._dragT = setTimeout(() => { seekEl.dataset.dragging = '0'; }, 250);
};

window.toggleAudioSpeed = function (playerId) {
    const audio = document.getElementById(playerId + '-audio');
    const container = document.getElementById(playerId);
    if (!audio || !container) return;

    const btn = container.querySelector('.audio-speed-btn');
    if (!btn) return;

    // Cycle speeds: 1x -> 0.75x -> 1.5x -> 0.5x -> 1x (persisted)
    const cur = getSavedAudioSpeed();
    const nextIdx = (AUDIO_SPEEDS.indexOf(cur) + 1) % AUDIO_SPEEDS.length;
    const speed = AUDIO_SPEEDS[nextIdx];

    localStorage.setItem('tn-audio-speed', String(speed));
    audio.playbackRate = speed;
    document.querySelectorAll('.audio-speed-btn').forEach(b => { b.textContent = speed + 'x'; });
};

window.toggleAudioLoop = function (playerId) {
    const audio = document.getElementById(playerId + '-audio');
    const container = document.getElementById(playerId);
    if (!audio || !container) return;

    audio.loop = !audio.loop;
    const btn = container.querySelector('.audio-loop-btn');
    if (btn) {
        btn.setAttribute('aria-pressed', String(audio.loop));
        btn.classList.toggle('active', audio.loop);
    }
};

window.speakText = function (btn) {
    if (!('speechSynthesis' in window)) return;
    const text = btn?.dataset.say;
    if (!text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/\s*\([^)]*\)\s*$/g, '').trim());
    utter.lang = 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
};

/** One-time global wiring for every audio player on the page. */
let _audioGloballyWired = false;
function wireGlobalAudio() {
    if (_audioGloballyWired) return;
    _audioGloballyWired = true;

    /* ---- Control clicks (delegated) ---- */
    document.addEventListener('click', (e) => {
        const ttsBtn = e.target.closest('.audio-tts-btn');
        if (ttsBtn) {
            e.preventDefault();
            window.speakText(ttsBtn);
            return;
        }

        const player = e.target.closest('.custom-audio-player');
        closeAudioPanels(player);
        if (!player) return;
        const pid = player.id;
        if (!pid) return;

        if (e.target.closest('.audio-play-btn')) {
            e.preventDefault();
            window.toggleAudio(pid);
        } else if (e.target.closest('.audio-more-btn')) {
            const more = e.target.closest('.audio-more-btn');
            const panel = player.querySelector('.audio-panel');
            panel.hidden = !panel.hidden;
            more.setAttribute('aria-expanded', String(!panel.hidden));
            // Keep it on screen when the button sits near the right edge
            panel.style.left = '';
            const over = panel.getBoundingClientRect().right - document.documentElement.clientWidth + 12;
            if (over > 0) panel.style.left = `${-over}px`;
        } else if (e.target.closest('.audio-speed-btn')) {
            window.toggleAudioSpeed(pid);
        } else if (e.target.closest('.audio-loop-btn')) {
            window.toggleAudioLoop(pid);
        }
        // .audio-download-btn is a real link — let it behave natively
    });

    document.addEventListener('keydown', (e) => {
        const open = e.key === 'Escape' && document.querySelector('.audio-panel:not([hidden])');
        if (!open) return;
        const more = open.parentElement.querySelector('.audio-more-btn');
        closeAudioPanels();
        more.focus();
        e.stopImmediatePropagation(); // leave the flashcard dialog open
    }, true);

    /* ---- Seek slider ---- */
    document.addEventListener('input', (e) => {
        if (!e.target.classList?.contains('audio-seek-slider')) return;
        const player = e.target.closest('.custom-audio-player');
        if (player) window.seekAudio(player.id, e.target.value);
    });

    /* ---- Media state events (capture phase; these don't bubble) ---- */
    const onMedia = (type, fn) => document.addEventListener(type, fn, true);

    onMedia('play', (e) => {
        const pid = playerIdOfAudio(e.target);
        if (!pid) return;
        setPlayingLook(document.getElementById(pid), true);
    });

    onMedia('pause', (e) => {
        const pid = playerIdOfAudio(e.target);
        if (!pid) return;
        setPlayingLook(document.getElementById(pid), false);
    });

    onMedia('ended', (e) => {
        const audio = e.target;
        const pid = playerIdOfAudio(audio);
        if (!pid) return;
        setPlayingLook(document.getElementById(pid), false);
        const seekEl = document.getElementById(pid + '-seek');
        if (seekEl) seekEl.value = 0;
        const durEl = document.getElementById(pid + '-dur');
        if (durEl && isFinite(audio.duration)) durEl.textContent = formatTime(audio.duration);
    });

    onMedia('loadedmetadata', (e) => {
        const audio = e.target;
        const pid = playerIdOfAudio(audio);
        if (!pid || !isFinite(audio.duration)) return;
        const durEl = document.getElementById(pid + '-dur');
        if (durEl) durEl.textContent = formatTime(audio.duration);
    });

    onMedia('timeupdate', (e) => {
        const audio = e.target;
        const pid = playerIdOfAudio(audio);
        if (!pid) return;
        const durEl = document.getElementById(pid + '-dur');
        if (durEl && isFinite(audio.duration)) {
            durEl.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
        }
        const seekEl = document.getElementById(pid + '-seek');
        if (seekEl && isFinite(audio.duration) && seekEl.dataset.dragging !== '1') {
            seekEl.value = (audio.currentTime / audio.duration) * 100 || 0;
        }
    });

    onMedia('error', (e) => {
        const pid = playerIdOfAudio(e.target);
        if (!pid) return;
        // Only mark the error if the element actually failed to fetch its source.
        const container = document.getElementById(pid);
        if (e.target?.error && !container?.dataset.starting) showAudioError(container);
    });
}
wireGlobalAudio();

/* ==============================================
   #14 — HIGHLIGHT VOCAB WORD IN EXAMPLE
   ============================================== */
function highlightWordInExample(exampleEl, word) {
    if (!exampleEl || !word) return;
    const cleanWord = word.replace(/\s*\([^)]*\)\s*$/g, '').trim();
    if (!cleanWord) return;

    const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b(${escaped}(?:ed|ing|s|d|er|est|ly)?)\\b`, 'gi');
    const text = exampleEl.textContent || '';
    let lastIdx = 0;
    let out = '';
    let matched = false;
    for (const m of text.matchAll(regex)) {
        matched = true;
        out += escapeHtml(text.slice(lastIdx, m.index));
        out += `<span class="highlight-word">${escapeHtml(m[0])}</span>`;
        lastIdx = m.index + m[0].length;
    }
    if (matched) {
        out += escapeHtml(text.slice(lastIdx));
        exampleEl.innerHTML = out;
    }
}

/* ---------- Screen-reader announcements (#14) ----------
   One shared polite live region; every transient status (session results,
   bookmark changes, offline state…) is mirrored here for AT users. */
let _liveEl = null;
function announce(msg) {
    if (!msg) return;
    if (!_liveEl) {
        _liveEl = document.createElement('div');
        _liveEl.id = 'tn-live';
        _liveEl.className = 'sr-only';
        _liveEl.setAttribute('aria-live', 'polite');
        _liveEl.setAttribute('role', 'status');
        document.body.appendChild(_liveEl);
    }
    _liveEl.textContent = '';
    setTimeout(() => { _liveEl.textContent = msg; }, 60);
}
window.announce = announce;

/* ==============================================
   #11 — PROGRESS INDICATOR (driven by flashcard/SRS results)
   Backed by progress-store.js (local-first, cloud-synced when signed in)
   ============================================== */
function renderProgressBadge(unitId, total, cardIds) {
    const badge = document.getElementById(`progress-badge-${unitId}`);
    if (!badge) return;
    if (Array.isArray(cardIds)) badge._cardIds = cardIds;
    const ids = badge._cardIds;
    const knownSet = getKnownSet(unitId);
    const rawCount = Array.isArray(ids)
        ? ids.filter(id => knownSet.has(id)).length
        : knownSet.size;
    const count = Math.min(rawCount, total);
    const pct = total > 0 ? (count / total) * 100 : 0;
    const complete = total > 0 && count >= total;
    badge.innerHTML = `
        <div class="unit-progress-badge${complete ? ' unit-progress-complete' : ''}" title="${count}/${total} words marked as known">
            <span class="unit-progress-icon" aria-hidden="true">&#10003;</span>
            <span class="unit-progress-label"><strong>${count}/${total}</strong> known</span>
            <div class="unit-progress-bar-wrap">
                <div class="unit-progress-bar-fill" style="width:${pct}%"></div>
            </div>
        </div>
    `;
}

window.renderProgressBadge = renderProgressBadge;

/* ==============================================
   #10 — FLASHCARD MODE
   Keyboard: Space/Enter/F = flip · ←/→ = navigate ·
             1 = still learning · 2 = known · Esc = close
   ============================================== */
let _flashcardBaseData = [];
let _flashcardData = [];
let _flashcardIndex = 0;
let _flashcardRevealed = false;
let _fcKeysBound = false;
let _flashcardUnitId = null;
let _fcKnown = new Set();
let _fcSessionDone = false;
let _fcRestore = null;   // saved page session while quiz-wrong cards are shown
let _lastFocused = null;

function fcOpen() {
    return document.getElementById('flashcard-overlay')?.classList.contains('active');
}

/* ---------- Overlay focus trap (#11) ----------
   Keeps Tab/Shift+Tab inside the open modal so keyboard users never fall
   through to the page behind the overlay. */
const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapTab(e, overlay) {
    if (e.key !== 'Tab') return;
    const nodes = [...overlay.querySelectorAll(FOCUSABLE_SEL)]
        .filter(el => el.offsetWidth || el.offsetHeight || el === document.activeElement);
    if (!nodes.length) { e.preventDefault(); return; }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!overlay.contains(document.activeElement)) {
        e.preventDefault(); first.focus();
    } else if (e.shiftKey && (document.activeElement === first || !nodes.includes(document.activeElement))) {
        e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
    }
}

function initFlashcard(vocabs, unitId) {
    if (!vocabs || !vocabs.length) return;
    _flashcardBaseData = [...vocabs];
    _flashcardData = [...vocabs].sort(() => Math.random() - 0.5);
    // unitId===undefined  -> infer from words (normal unit page)
    // unitId===null        -> MIXED units (review page); grade per-card below
    _flashcardUnitId = (unitId === undefined) ? (vocabs[0]?.unitId || null) : unitId;
    _fcKnown = getKnownSet(_flashcardUnitId);

    const btn = document.getElementById('flashcard-toggle-btn');
    const overlay = document.getElementById('flashcard-overlay');

    if (!btn || !overlay) return;

    // Guard against double-binding when the section is reloaded via Retry
    if (btn.dataset.fcBound !== '1') {
        btn.dataset.fcBound = '1';
        bindFlashcardEvents(btn, overlay);
    }
}

function bindFlashcardEvents(btn, overlay) {
    let swipedAt = 0;
    btn.addEventListener('click', () => openFlashcards());
    // Delegated handling: action buttons are re-rendered on every card
    overlay.addEventListener('click', (e) => {
        const actionEl = e.target.closest('[data-fc-action]');
        if (actionEl) {
            e.stopPropagation();
            handleFcAction(actionEl.dataset.fcAction);
            return;
        }
        if (e.target === overlay) closeFlashcards();
    });
    document.getElementById('flashcard-card-area')?.addEventListener('click', (e) => {
        // Don't flip when interacting with action buttons or the shared
        // Longman/TTS audio player rendered on the card.
        if (e.target.closest('[data-fc-action], .custom-audio-player, .audio-tts-btn')) return;
        // A mouse drag that just graded a card also ends in a click: do not flip the next one
        if (Date.now() - swipedAt < 400) return;
        flipFlashcard();
    });

    /* Swipe left/right on the card = Still learning / Known (mobile).
       The overlay locks page scroll, so horizontal drags are unambiguous. */
    const area = document.getElementById('flashcard-card-area');
    let sw = null;
    area?.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        if (ev.target.closest('[data-fc-action], .custom-audio-player, .audio-tts-btn, input, button, a, svg')) return;
        sw = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    });
    area?.addEventListener('pointerup', (ev) => {
        if (!sw || ev.pointerId !== sw.id) { sw = null; return; }
        const dx = ev.clientX - sw.x, dy = ev.clientY - sw.y;
        sw = null;
        if (Math.abs(dx) >= 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) {
            swipedAt = Date.now();
            handleFcAction(dx < 0 ? 'unknown' : 'known');
        }
    });
    area?.addEventListener('pointercancel', () => { sw = null; });


    // Bind the document-level shortcuts only once per page (the overlay
    // markup can be injected from several places).
    if (!_fcKeysBound) {
    _fcKeysBound = true;
    document.addEventListener('keydown', (e) => {
        if (!fcOpen()) return;
        trapTab(e, overlay);
        if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R, Ctrl+F… belong to the browser
        if (e.target.matches?.('input') && e.key.startsWith('Arrow')) return; // the seek slider
        switch (e.key) {
            case ' ': case 'Enter': {
                const tag = document.activeElement?.tagName;
                if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') break;
                e.preventDefault(); flipFlashcard(); break;
            }
            case 'f': case 'F':
                e.preventDefault(); flipFlashcard(); break;
            case 'a': case 'A': case 'r': case 'R':
                e.preventDefault(); playCurrentFlashcardAudio(); break;
            case 'ArrowRight': e.preventDefault(); handleFcAction('next'); break;
            case 'ArrowLeft': e.preventDefault(); handleFcAction('prev'); break;
            case '1': handleFcAction('unknown'); break;
            case '2': handleFcAction('known'); break;
            case 'Escape': closeFlashcards(); break;
        }
    });
    }
}

/** Open flashcards with an explicit card list (e.g. the words a quiz
 *  session got wrong). Falls back to the current _flashcardData. */
function openFlashcardsWith(cards) {
    if (!cards?.length) return;
    ensureOverlayThen(() => {
        // Remember the page's own session so closing restores it
        _fcRestore = { data: _flashcardData, unitId: _flashcardUnitId, known: _fcKnown };
        _flashcardData = [...cards];
        _flashcardUnitId = cards[0]?.unitId || null;
        _fcKnown = getKnownSet(_flashcardUnitId);
        openFlashcards();
    });
}

function ensureOverlayThen(cb) {
    if (document.getElementById('flashcard-overlay')) { cb(); return; }
    /* Pages that never injected the overlay (e.g. quiz-only pages) get it
       on demand so Flashcards: wrong always works. */
    document.body.insertAdjacentHTML('beforeend', `
        <div class="flashcard-overlay" id="flashcard-overlay" aria-hidden="true">
            <div class="flashcard-modal" role="dialog" aria-modal="true" aria-label="Flashcard practice">
                <button class="flashcard-close" id="flashcard-close" data-fc-action="close" aria-label="Close">&times;</button>
                <div class="flashcard-counter" id="fc-counter" aria-live="polite">1 / 1</div>
                <div class="flashcard-progress-bar">
                    <div class="flashcard-progress-fill" id="fc-progress-fill" style="width:0%"></div>
                </div>
                <div class="flashcard-card" id="flashcard-card-area"></div>
                <div class="flashcard-actions"></div>
            </div>
        </div>
    `);
    const ov = document.getElementById('flashcard-overlay');
    const cardArea = document.getElementById('flashcard-card-area');
    const btnFake = { addEventListener() {} };
    bindFlashcardEvents(btnFake, ov, cardArea);
    cb();
}

function openFlashcards() {
    const overlay = document.getElementById('flashcard-overlay');
    if (!overlay) return;
    _lastFocused = document.activeElement;
    _flashcardIndex = 0;
    _flashcardRevealed = false;
    _fcSessionDone = false;
    renderFlashcard();
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    overlay.querySelector('.flashcard-modal')?.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-hidden', 'false');
    focusFlashcard();
}

/** Focus the dialog itself, not its Close button: Space must flip the card. */
function focusFlashcard() {
    const modal = document.querySelector('#flashcard-overlay .flashcard-modal');
    if (!modal) return;
    modal.tabIndex = -1;
    modal.focus({ preventScroll: true });
}

function closeFlashcards() {
    const overlay = document.getElementById('flashcard-overlay');
    if (!overlay) return;
    // If this session was a temporary one (quiz-wrong cards), restore the
    // page's own vocabulary so the Flashcards toolbar button still works.
    if (_fcRestore) {
        _flashcardData = _fcRestore.data;
        _flashcardUnitId = _fcRestore.unitId;
        _fcKnown = _fcRestore.known;
        _fcRestore = null;
    } else if (_flashcardBaseData.length) {
        _flashcardData = shuffle(_flashcardBaseData);
    }
    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    pauseAllAudio();
    persistKnown();
    window.dispatchEvent(new CustomEvent('tn:flashcard-closed'));
    if (_lastFocused instanceof HTMLElement) _lastFocused.focus();
}

function isFcAutoplay() {
    return localStorage.getItem('tn-fc-autoplay') === 'true';
}

function playCurrentFlashcardAudio() {
    const area = document.getElementById('flashcard-card-area');
    if (!area) return;
    const playBtn = area.querySelector('.audio-play-btn');
    if (playBtn) { playBtn.click(); return; }
    const ttsBtn = area.querySelector('.audio-tts-btn');
    if (ttsBtn) ttsBtn.click();
}

/** Stop every playing audio instance (used when leaving a flashcard). */
function pauseAllAudio() {
    Object.values(window._audioInstances || {}).forEach(a => {
        if (a && !a.paused) { try { a.pause(); } catch { /* noop */ } }
    });
}

function persistKnown() {
    if (_flashcardUnitId) {
        const deck = _flashcardBaseData.length ? _flashcardBaseData : _flashcardData;
        renderProgressBadge(_flashcardUnitId, deck.length, deck.map(v => v.id));
        // refresh the review-count badge in the sidebar too
        updateReviewBadge();
    }
}

function handleFcAction(action) {
    switch (action) {
        case 'close': closeFlashcards(); break;
        case 'flip': flipFlashcard(); break;
        case 'prev':
            pauseAllAudio();
            if (_fcSessionDone) { restartFlashcards(_flashcardData); return; }
            if (_flashcardIndex > 0) { _flashcardIndex--; _flashcardRevealed = false; renderFlashcard(); }
            break;
        case 'next':
            pauseAllAudio();
            if (_fcSessionDone) { restartFlashcards(_flashcardData); return; }
            if (_flashcardIndex < _flashcardData.length - 1) { _flashcardIndex++; _flashcardRevealed = false; renderFlashcard(); }
            else finishSession();
            break;
case 'known': {
            if (_fcSessionDone) return;
            const v = _flashcardData[_flashcardIndex];
            const cardUnit = _flashcardUnitId || v.unitId || null;
            pauseAllAudio();
            _fcKnown.add(v.id);
            // Persist to progress-store (tn-store-v1 + cloud when signed in)
            if (cardUnit) markKnown(cardUnit, v.id, true);
            srsGrade(v.id, cardUnit, true, v.src);
            advanceOrFinish();
            break;
        }
        case 'unknown': {
            if (_fcSessionDone) return;
            const v2 = _flashcardData[_flashcardIndex];
            const cardUnit2 = _flashcardUnitId || v2.unitId || null;
            pauseAllAudio();
            _fcKnown.delete(v2.id);
            if (cardUnit2) markKnown(cardUnit2, v2.id, false);
            srsGrade(v2.id, cardUnit2, false, v2.src);
            advanceOrFinish();
            break;
        }
        case 'restart-all': {
            pauseAllAudio();
            const full = _flashcardBaseData.length ? _flashcardBaseData : _flashcardData;
            restartFlashcards(full);
            break;
        }
        case 'restart-unknown': {
            pauseAllAudio();
            const source = _flashcardBaseData.length ? _flashcardBaseData : _flashcardData;
            const rest = source.filter(v => !_fcKnown.has(v.id));
            restartFlashcards(rest.length ? rest : source);
            break;
        }
        case 'toggle-autoplay': {
            const next = !isFcAutoplay();
            localStorage.setItem('tn-fc-autoplay', String(next));
            const btn = document.querySelector('[data-fc-action="toggle-autoplay"]');
            if (btn) {
                btn.setAttribute('aria-pressed', String(next));
                btn.classList.toggle('fc-active', next);
                btn.title = next ? 'Auto-play audio: ON (A to replay)' : 'Auto-play audio: OFF (A to replay)';
            }
            if (next) playCurrentFlashcardAudio();
            break;
        }
    }
}

function advanceOrFinish() {
    if (_flashcardIndex < _flashcardData.length - 1) {
        _flashcardIndex++;
        _flashcardRevealed = false;
        renderFlashcard();
    } else {
        finishSession();
    }
}

function finishSession() {
    _fcSessionDone = true;
    persistKnown();
    const cardArea = document.getElementById('flashcard-card-area');
    const counter = document.getElementById('fc-counter');
    const fill = document.getElementById('fc-progress-fill');
    if (counter) counter.textContent = 'Done!';
    if (fill) fill.style.width = '100%';
    const knownCount = _flashcardData.filter(v => _fcKnown.has(v.id)).length;
    const total = _flashcardData.length;
    announce(`Flashcard session complete: ${knownCount} of ${total} words marked as known.`);
    if (cardArea) {
        cardArea.innerHTML = `
            <div class="flashcard-summary">
                <div class="fc-summary-title">Session complete!</div>
                <p class="fc-summary-text">${knownCount} / ${total} words marked as known.</p>
                <div class="fc-summary-actions">
                    <button class="fc-btn" type="button" data-fc-action="restart-unknown">Retry unknown</button>
                    <button class="fc-btn fc-btn-secondary" type="button" data-fc-action="restart-all">Restart all</button>
                </div>
            </div>
        `;
    }
}

function restartFlashcards(data) {
    _flashcardData = [...data].sort(() => Math.random() - 0.5);
    _flashcardIndex = 0;
    _flashcardRevealed = false;
    _fcSessionDone = false;
    renderFlashcard();
}

function renderFlashcard() {
    const v = _flashcardData[_flashcardIndex];
    if (!v) return;

    const counter = document.getElementById('fc-counter');
    const fill = document.getElementById('fc-progress-fill');
    const cardArea = document.getElementById('flashcard-card-area');
    const actionsBar = document.querySelector('.flashcard-actions');

    const total = _flashcardData.length;
    const idx = _flashcardIndex + 1;

    if (counter) counter.textContent = `${idx} / ${total}`;
    if (fill) fill.style.width = ((idx / total) * 100) + '%';

    const cleanWord = (v.word || '').replace(/\s*\([^)]*\)\s*$/g, '').trim();
    const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let exHighlight = '';
    if (v.example && cleanWord) {
        const re = new RegExp(`\\b(${escaped}(?:ed|ing|s|d|er|est|ly)?)\\b`, 'gi');
        const rawText = String(v.example);
        let lastIdx = 0;
        for (const m of rawText.matchAll(re)) {
            exHighlight += escapeHtml(rawText.slice(lastIdx, m.index));
            exHighlight += `<span class="highlight-word">${escapeHtml(m[0])}</span>`;
            lastIdx = m.index + m[0].length;
        }
        exHighlight += escapeHtml(rawText.slice(lastIdx));
    } else if (v.example) {
        exHighlight = escapeHtml(v.example);
    }

    const isKnown = _fcKnown.has(v.id);
    const autoOn = isFcAutoplay();

    if (actionsBar) actionsBar.innerHTML = `
        <button class="fc-btn fc-btn-prev" type="button" data-fc-action="prev" title="Previous (&larr;)">&larr; Prev</button>
        <button class="fc-btn fc-btn-flip" type="button" data-fc-action="flip" title="Flip (Space)">Flip</button>
        <button class="fc-btn fc-btn-next" type="button" data-fc-action="next" title="Next (&rarr;)">Next &rarr;</button>
        <button class="fc-btn fc-btn-unknown ${!isKnown ? 'fc-active' : ''}" type="button" data-fc-action="unknown" title="Still learning (1)">&#10007; Learning</button>
        <button class="fc-btn fc-btn-secondary ${autoOn ? 'fc-active' : ''}" type="button" data-fc-action="toggle-autoplay" aria-pressed="${autoOn}" title="${autoOn ? 'Auto-play audio: ON (A to replay)' : 'Auto-play audio: OFF (A to replay)'}">&#128266; Auto</button>
        <button class="fc-btn fc-btn-known ${isKnown ? 'fc-active' : ''}" type="button" data-fc-action="known" title="Known (2)">&#10003; Known</button>
    `;
    // The button just pressed was redrawn; keep the keyboard inside the dialog
    if (fcOpen() && document.activeElement === document.body) focusFlashcard();

    if (cardArea) {
        // Same Longman audio as the vocabulary list; TTS automatically used as fallback
        // when the word has no stored audio URL or if the audio fails to load.
        const audioHtml = v.audio
            ? `<div class="flashcard-audio">${buildCustomAudioPlayer(v.audio, cleanWord)}</div>`
            : ttsButton(cleanWord);
        // Both faces are rendered ONCE; flipping only toggles a CSS class,
        // so audio keeps playing and the 3D rotation stays smooth.
        cardArea.innerHTML = `
            <div class="flashcard-card-inner${_flashcardRevealed ? ' is-flipped' : ''}">
                <div class="flashcard-front fc-face ${isKnown ? 'fc-marked-known' : ''}">
                    <div class="flashcard-word">${escapeHtml(v.word || '')}</div>
                    <div class="flashcard-pron">${escapeHtml(v.pron || '')}</div>
                    ${audioHtml}
                    <div class="flashcard-hint">Tap card or press Space to flip &middot; A to replay audio</div>
                </div>
                <div class="flashcard-back fc-face fc-face--back">
                    <div class="flashcard-def">${escapeHtml(v.def || '')}</div>
                    ${exHighlight ? `<div class="flashcard-example">${exHighlight}</div>` : ''}
                    <div class="flashcard-hint">Press <strong>2</strong> if you know it, <strong>1</strong> to review later</div>
                </div>
            </div>
        `;
        if (autoOn && !_flashcardRevealed) {
            setTimeout(() => { if (fcOpen() && !_fcSessionDone) playCurrentFlashcardAudio(); }, 120);
        }
    }
}

/** Flip the current card WITHOUT re-rendering it (audio keeps playing).
 *  The visual work is done by CSS rotateY on .flashcard-card-inner. */
function flipFlashcard() {
    _flashcardRevealed = !_flashcardRevealed;
    document.querySelector('.flashcard-card-inner')
        ?.classList.toggle('is-flipped', _flashcardRevealed);
}

/* ==============================================
   #12 — QUIZ HUB (Multiple choice · Typing · Listening)
   One button opens a mode menu; each mode runs a 10-question
   session over the unit's vocabulary.
   ============================================== */
let _quizData = [];
let _quizIndex = 0;
let _quizScore = 0;
let _quizAnswered = false;
let _quizMode = 'choice';
let _quizAudio = null;
let _quizSourcePool = [];
let _quizMenuPool = [];
let _quizLastFocused = null;

function initQuiz(vocabs) {
    if (!vocabs || vocabs.length < 4) return;
    const btn = document.getElementById('quiz-toggle-btn');
    if (!btn) return;
    _quizMenuPool = vocabs;
    // Guard against double-binding when the section is reloaded via Retry
    if (btn.dataset.qzBound !== '1') {
        btn.dataset.qzBound = '1';
        btn.addEventListener('click', () => openQuizMenu(_quizMenuPool));
    }
}

function ensureQuizOverlay() {
    if (document.getElementById('quiz-overlay')) return;
    document.body.insertAdjacentHTML('beforeend', `
        <div class="flashcard-overlay" id="quiz-overlay" aria-hidden="true">
            <div class="flashcard-modal quiz-modal" role="dialog" aria-modal="true" aria-label="Vocabulary quiz">
                <button class="flashcard-close" id="quiz-close" aria-label="Close">&times;</button>
                <div class="flashcard-counter" id="quiz-counter" aria-live="polite">1 / 1</div>
                <div class="flashcard-progress-bar">
                    <div class="flashcard-progress-fill" id="quiz-progress-fill" style="width:0%"></div>
                </div>
                <div class="quiz-question-area" id="quiz-question-area"></div>
            </div>
        </div>
    `);
    const overlay = document.getElementById('quiz-overlay');
    document.getElementById('quiz-close').addEventListener('click', closeQuiz);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeQuiz(); });
    document.addEventListener('keydown', (e) => {
        const openNow = overlay.classList.contains('active');
        if (!openNow) return;
        trapTab(e, overlay);
        if (e.key === 'Escape') closeQuiz();
        if ((_quizMode === 'choice' || _quizMode === 'listening') && /^[1-4]$/.test(e.key)) {
            document.querySelector(`.quiz-option[data-index="${+e.key - 1}"]`)?.click();
        }
        if (e.key === 'Enter' && !e.target.closest?.('#quiz-close, #quiz-back-btn')) {
            if (_quizAnswered) {
                const nextBtn = document.getElementById('quiz-next-btn');
                if (nextBtn && !nextBtn.disabled) { e.preventDefault(); nextBtn.click(); }
            } else if (_quizMode === 'typing') {
                e.preventDefault();
                document.getElementById('typing-check-btn')?.click();
            }
        }
    });
}

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function openQuizMenu(vocabs) {
    ensureQuizOverlay();
    _quizMode = 'menu';
    stopQuizAudio();
    const eligible = vocabs.filter(v => v.word && v.def);
    const listenOk = vocabs.filter(v => v.audio).length >= 4;
    const overlay = document.getElementById('quiz-overlay');
    // Not when coming back from "Other modes": that button is about to go
    if (!overlay.classList.contains('active')) _quizLastFocused = document.activeElement;
    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    overlay.querySelector('.quiz-modal')?.setAttribute('role', 'dialog');
    const counter = document.getElementById('quiz-counter');
    const fill = document.getElementById('quiz-progress-fill');
    if (counter) counter.textContent = 'Choose a mode';
    if (fill) fill.style.width = '0%';
    const area = document.getElementById('quiz-question-area');
    if (!area) return;
    area.innerHTML = `
        <div class="quiz-mode-menu">
            <div class="quiz-mode-title">Practice this unit</div>
            <button type="button" class="quiz-mode-btn" data-quiz-mode="choice">
                <span class="qmi">&#9998;</span>
                <span><strong>Multiple choice</strong><small>Read the definition, pick the right word</small></span>
            </button>
            <button type="button" class="quiz-mode-btn" data-quiz-mode="typing">
                <span class="qmi">&#183;&#183;&#183;</span>
                <span><strong>Typing test</strong><small>See the meaning, type the word</small></span>
            </button>
            <button type="button" class="quiz-mode-btn ${listenOk ? '' : 'disabled'}" data-quiz-mode="listening" ${listenOk ? '' : 'aria-disabled="true"'}>
                <span class="qmi">&#9835;</span>
                <span><strong>Listening quiz</strong><small>Hear the pronunciation, pick the word</small></span>
            </button>
            ${listenOk ? '' : '<p class="qa-hint" style="text-align:center">Listening needs at least 4 words with audio in this unit.</p>'}
        </div>`;
    area.querySelectorAll('[data-quiz-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.classList.contains('disabled')) return;
            startQuiz(vocabs, btn.dataset.quizMode);
        });
    });
    area.querySelector('[data-quiz-mode]:not(.disabled)')?.focus();
}

function startQuiz(vocabs, mode, forced) {
    _quizMode = mode;
    if (!forced) _quizSourcePool = vocabs;
    let pool = vocabs.filter(v => v.word && v.def);
    if (mode === 'listening') pool = vocabs.filter(v => v.word && v.audio);
    if (!forced && pool.length < 4) { renderQuizSummary(); return; }

    const questions = forced
        ? shuffle(forced).slice(0, 10)
        : shuffle(pool).slice(0, Math.min(10, pool.length));
    _quizData = questions.map(v => ({
        ...v,
        answered: false,
        correct: false,
        chosen: null,
        typed: '',
        options: mode === 'choice'
            ? buildOptions(v, pool)
            : mode === 'listening'
                ? buildWordOptions(v, pool)
                : []
    }));
    _quizIndex = 0;
    _quizScore = 0;
    renderQuizQuestion();
}

/** Feed quiz answers into the Leitner SRS: a correct answer advances the
 *  box, a wrong one resets it and schedules tomorrow — same rules as the
 *  flashcards, so both tools share one review schedule. */
function quizGrade(q, correct) {
    if (!q || !q.id) return;
    srsGrade(q.id, q.unitId || null, correct, q.src);
    updateReviewBadge();
}

function buildOptions(current, pool) {
    return shuffle([current.def,
        ...shuffle(pool.filter(v => v.id !== current.id)).slice(0, 3).map(v => v.def)]);
}
function buildWordOptions(current, pool) {
    return shuffle([current.word,
        ...shuffle(pool.filter(v => v.id !== current.id)).slice(0, 3).map(v => v.word)]);
}

function closeQuiz() {
    stopQuizAudio();
    const overlay = document.getElementById('quiz-overlay');
    overlay?.classList.remove('active');
    overlay?.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (_quizLastFocused instanceof HTMLElement) _quizLastFocused.focus();
}

function stopQuizAudio() {
    try { _quizAudio?.pause(); } catch {}
    if (_quizAudio) window.speechSynthesis?.cancel();
    _quizAudio = null;
}

const stripPos = (w) => String(w || '').replace(/\s*\([^)]*\)\s*$/g, '').trim();
const normAns = (s) => String(s || '').toLowerCase().trim().replace(/\s+/g, ' ');

function levenshtein(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const m = [...a], n = [...b];
    let prev = Array.from({ length: n.length + 1 }, (_, i) => i);
    for (let i = 1; i <= m.length; i++) {
        const cur = [i];
        for (let j = 1; j <= n.length; j++) {
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (m[i - 1] === n[j - 1] ? 0 : 1));
        }
        prev = cur;
    }
    return prev[n.length];
}

function setQuizChrome(idx, total) {
    const counter = document.getElementById('quiz-counter');
    const fill = document.getElementById('quiz-progress-fill');
    if (counter) counter.textContent = `${idx + 1} / ${total}`;
    if (fill) fill.style.width = ((idx / total) * 100) + '%';
}

function renderQuizQuestion() {
    const q = _quizData[_quizIndex];
    const area = document.getElementById('quiz-question-area');
    if (!q || !area) return;
    _quizAnswered = q.answered;
    setQuizChrome(_quizIndex, _quizData.length);

    if (_quizMode === 'choice') renderChoiceQuestion(q, area);
    else if (_quizMode === 'typing') renderTypingQuestion(q, area);
    else renderListeningQuestion(q, area);

    renderQuizNav(area);
    if (q.answered) restoreAnsweredState(q, area);
}

function quizScore() {
    return _quizData.filter(q => q.answered && q.correct).length;
}

function renderQuizNav(area) {
    const last = _quizIndex === _quizData.length - 1;
    const nav = document.createElement('div');
    nav.className = 'quiz-nav';
    nav.innerHTML = `
        <button type="button" class="fc-btn fc-btn-prev" id="quiz-back-btn" ${_quizIndex === 0 ? 'disabled' : ''}>&#8592; Back</button>
        <button type="button" class="fc-btn fc-btn-next" id="quiz-next-btn" ${_quizData[_quizIndex].answered ? '' : 'disabled'}>${last ? 'Finish' : 'Next &#8594;'}</button>`;
    area.appendChild(nav);
    nav.querySelector('#quiz-back-btn').addEventListener('click', () => {
        if (_quizIndex === 0) return;
        stopQuizAudio();
        _quizIndex--;
        renderQuizQuestion();
    });
    nav.querySelector('#quiz-next-btn').addEventListener('click', () => {
        if (!_quizData[_quizIndex].answered) return;
        stopQuizAudio();
        if (_quizIndex < _quizData.length - 1) { _quizIndex++; renderQuizQuestion(); }
        else renderQuizSummary();
    });
}

function updateQuizNextBtn() {
    const btn = document.getElementById('quiz-next-btn');
    if (btn) btn.disabled = !_quizData[_quizIndex]?.answered;
}

function restoreAnsweredState(q, area) {
    const fb = document.getElementById('quiz-feedback');
    if (_quizMode === 'typing') {
        const input = document.getElementById('typing-input');
        if (input) { input.value = q.typed; input.setAttribute('readonly', 'true'); }
        const exact = normAns(q.typed) === normAns(stripPos(q.word));
        const near = !exact && levenshtein(normAns(q.typed), normAns(stripPos(q.word))) <= 1;
        if (q.correct) {
            if (fb) fb.innerHTML = `<span class="qfb qfb-ok">${iconSvg('check')} Correct${near ? ' — “' + escapeHtml(stripPos(q.word)) + '” (close enough!)' : '!'}</span>`;
            area.querySelector('.quiz-typing-def')?.classList.add('correct');
        } else {
            if (fb) fb.innerHTML = `<span class="qfb qfb-bad">${iconSvg('x')} Not quite — the answer was <strong>${escapeHtml(stripPos(q.word))}</strong></span>`;
            area.querySelector('.quiz-typing-def')?.classList.add('wrong');
        }
        return;
    }
    area.querySelectorAll('.quiz-option').forEach(b => {
        b.disabled = true;
        if (b.dataset.correct === '1') b.classList.add('correct');
        if (+b.dataset.index === q.chosen && b.dataset.correct !== '1') b.classList.add('wrong');
    });
    const answerText = _quizMode === 'choice' ? (q.def || '') : stripPos(q.word);
    if (fb) fb.innerHTML = q.correct
            ? `<span class="qfb qfb-ok">${iconSvg('check')} Correct!</span>`
            : `<span class="qfb qfb-bad">${iconSvg('x')} Answer: ${escapeHtml(answerText)}</span>`;
}

/* ---------- mode: multiple choice ---------- */
function renderChoiceQuestion(q, area) {
    area.innerHTML = `
        <div class="quiz-prompt">What does <strong>&ldquo;${escapeHtml(stripPos(q.word))}&rdquo;</strong> mean?</div>
        <div class="quiz-options">
            ${q.options.map((opt, i) => `
                <button type="button" class="quiz-option" data-correct="${opt === q.def ? '1' : '0'}" data-index="${i}">
                    <span class="quiz-option-key">${i + 1}</span>
                    <span>${escapeHtml(opt)}</span>
                </button>`).join('')}
        </div>
        <div class="quiz-feedback" id="quiz-feedback" aria-live="polite"></div>`;

    area.querySelectorAll('.quiz-option').forEach(btn => {
        btn.addEventListener('click', () => {
            if (_quizAnswered) return;
            _quizAnswered = true;
            const correct = btn.dataset.correct === '1';
            settleChoice(area, correct, btn, q);
        });
    });
}

function settleChoice(area, correct, chosenBtn, q) {
    _quizAnswered = true;
    q.answered = true;
    q.correct = correct;
    q.chosen = +chosenBtn.dataset.index;
    area.querySelectorAll('.quiz-option').forEach(b => {
        b.disabled = true;
        if (b.dataset.correct === '1') b.classList.add('correct');
    });
    if (!correct) chosenBtn.classList.add('wrong');
    const fb = document.getElementById('quiz-feedback');
    const answerText = _quizMode === 'choice' ? (q.def || '') : stripPos(q.word);
    if (fb) fb.innerHTML = correct
        ? `<span class="qfb qfb-ok">${iconSvg('check')} Correct!</span>`
        : `<span class="qfb qfb-bad">${iconSvg('x')} Answer: ${escapeHtml(answerText)}</span>`;
    quizGrade(q, correct);
    updateQuizNextBtn();
}

/* ---------- mode: typing ---------- */
function renderTypingQuestion(q, area) {
    area.innerHTML = `
        <div class="quiz-prompt">Type the word for this meaning:</div>
        <div class="quiz-typing-def">${escapeHtml(q.def)}</div>
        <div class="quiz-typing-row">
            <input type="text" id="typing-input" class="quiz-typing-input" autocomplete="off" enterkeyhint="go"
                autocapitalize="off" spellcheck="false" placeholder="Type the word…" aria-label="Your answer">
            <button type="button" class="fc-btn fc-btn-flip" id="typing-check-btn">Check</button>
        </div>
        <div class="quiz-feedback" id="quiz-feedback" aria-live="polite"></div>`;
    const input = document.getElementById('typing-input');
    input?.focus();
    document.getElementById('typing-check-btn')?.addEventListener('click', () => {
        if (_quizAnswered) return;
        const guess = normAns(input.value);
        const answer = normAns(stripPos(q.word));
        if (!guess) return;
        const exact = guess === answer;
        const near = !exact && levenshtein(guess, answer) <= 1;
        q.answered = true;
        q.correct = exact || near;
        q.typed = input.value;
        gradeTyping(area, q, exact, near, answer);
    });
}

function gradeTyping(area, q, exact, near, answer) {
    _quizAnswered = true;
    const fb = document.getElementById('quiz-feedback');
    if (exact || near) {
        if (fb) fb.innerHTML = `<span class="qfb qfb-ok">${iconSvg('check')} Correct${near ? ' — “' + escapeHtml(stripPos(q.word)) + '” (close enough!)' : '!'}</span>`;
        area.querySelector('.quiz-typing-def')?.classList.add('correct');
    } else {
        if (fb) fb.innerHTML = `<span class="qfb qfb-bad">${iconSvg('x')} Not quite — the answer was <strong>${escapeHtml(stripPos(q.word))}</strong></span>`;
        area.querySelector('.quiz-typing-def')?.classList.add('wrong');
    }
    document.getElementById('typing-input')?.setAttribute('readonly', 'true');
    quizGrade(q, exact || near);
    updateQuizNextBtn();
}

/* ---------- mode: listening ---------- */
function playQuizAudio(q) {
    stopQuizAudio();
    const audio = _quizAudio = new Audio(applyAudioVersion(q.audio));
    audio.play().catch((e) => {
        // The file is gone or blocked: read the word aloud, or the question has no answer
        if (e?.name !== 'AbortError' && _quizAudio === audio) window.speakText({ dataset: { say: q.word } });
    });
}

function renderListeningQuestion(q, area) {
    area.innerHTML = `
        <div class="quiz-prompt">Listen and choose the word:</div>
        <div class="quiz-listen-controls">
            <button type="button" class="audio-tts-btn quiz-replay-btn" title="Replay audio" aria-label="Replay audio">${iconSvg('volume')}</button>
        </div>
        <div class="quiz-options">
            ${q.options.map((opt, i) => `
                <button type="button" class="quiz-option" data-correct="${stripPos(opt) === stripPos(q.word) ? '1' : '0'}" data-index="${i}">
                    <span class="quiz-option-key">${i + 1}</span>
                    <span class="quiz-option-word">${escapeHtml(stripPos(opt))}</span>
                </button>`).join('')}
        </div>
        <div class="quiz-feedback" id="quiz-feedback" aria-live="polite"></div>`;

    if (!q.answered) playQuizAudio(q);
    area.querySelector('.quiz-replay-btn')?.addEventListener('click', () => playQuizAudio(q));
    area.querySelectorAll('.quiz-option').forEach(btn => {
        btn.addEventListener('click', () => {
            if (_quizAnswered) return;
            const correct = btn.dataset.correct === '1';
            settleChoice(area, correct, btn, q);
        });
    });
}

function renderQuizSummary() {
    stopQuizAudio();
    _quizScore = quizScore();
    recordActivity(Math.max(1, Math.round(_quizScore / 2)));
    const area = document.getElementById('quiz-question-area');
    const counter = document.getElementById('quiz-counter');
    const fill = document.getElementById('quiz-progress-fill');
    if (counter) counter.textContent = 'Done!';
    if (fill) fill.style.width = '100%';
    if (!area) return;
    const pct = _quizData.length ? Math.round((_quizScore / _quizData.length) * 100) : 0;
    const wrong = _quizData.filter(q => !q.correct);
    const titles = { choice: 'Multiple choice', typing: 'Typing test', listening: 'Listening quiz' };
    area.innerHTML = `
        <div class="flashcard-summary">
            <div class="fc-summary-title">${pct >= 80 ? 'Excellent!' : pct >= 50 ? 'Good job!' : 'Keep practising!'}</div>
            <p class="fc-summary-text">${titles[_quizMode] || 'Quiz'} — you scored ${_quizScore} / ${_quizData.length} (${pct}%).</p>
            <div class="fc-summary-actions">
                ${wrong.length ? `<button class="fc-btn fc-btn-unknown" type="button" id="quiz-retry-wrong">Retry wrong (${wrong.length})</button>` : ''}
                ${wrong.length ? `<button class="fc-btn" type="button" id="quiz-study-wrong">${iconSvg('layers')} Flashcards: wrong (${wrong.length})</button>` : ''}
                <button class="fc-btn" type="button" id="quiz-restart">Play again</button>
                <button class="fc-btn fc-btn-secondary" type="button" id="quiz-review-btn" aria-expanded="false" aria-controls="quiz-review-list">Review answers</button>
                <button class="fc-btn fc-btn-secondary" type="button" id="quiz-menu-btn">Other modes</button>
                <button class="fc-btn fc-btn-secondary" type="button" id="quiz-close-2">Close</button>
            </div>
            <div class="quiz-review" id="quiz-review-list" hidden></div>
        </div>`;
    document.getElementById('quiz-retry-wrong')?.addEventListener('click', () => startQuiz(_quizSourcePool, _quizMode, wrong));
    /* Study the missed words as flashcards: close the quiz and feed the
       wrong answers straight into the flashcard engine (same module). */
    document.getElementById('quiz-study-wrong')?.addEventListener('click', () => {
        const cards = wrong.map(({ answered, correct, chosen, typed, options, ...v }) => v);
        closeQuiz();
        openFlashcardsWith(cards);
    });
    document.getElementById('quiz-restart')?.addEventListener('click', () => startQuiz(_quizSourcePool, _quizMode));
    document.getElementById('quiz-menu-btn')?.addEventListener('click', () => openQuizMenu(_quizSourcePool));
    document.getElementById('quiz-close-2')?.addEventListener('click', closeQuiz);

    // #15 — per-question review: my answer vs the correct one
    const reviewBtn = document.getElementById('quiz-review-btn');
    const reviewList = document.getElementById('quiz-review-list');
    reviewBtn?.addEventListener('click', () => {
        const open = !reviewList.hidden;
        reviewList.hidden = open;
        reviewBtn.setAttribute('aria-expanded', String(!open));
        reviewBtn.textContent = open ? 'Review answers' : 'Hide answers';
        if (open || reviewList.dataset.built) return;
        reviewList.dataset.built = '1';
        reviewList.innerHTML = _quizData.map((q, i) => {
            let promptHtml, mine, right;
            if (_quizMode === 'typing') {
                promptHtml = escapeHtml(q.def || ''); mine = q.typed || '—'; right = stripPos(q.word);
            } else if (_quizMode === 'listening') {
                promptHtml = `&#9835; ${escapeHtml(stripPos(q.word))}`;
                mine = q.chosen != null ? stripPos(q.options[q.chosen]) : '—';
                right = stripPos(q.word);
            } else {
                promptHtml = escapeHtml(stripPos(q.word));
                mine = q.chosen != null ? q.options[q.chosen] : '—';
                right = q.def;
            }
            return `
                <div class="qr-row ${q.correct ? 'qr-ok' : 'qr-bad'}">
                    <span class="qr-num">${i + 1}</span>
                    <div class="qr-body">
                        <div class="qr-prompt">${promptHtml}</div>
                        <div class="qr-mine">${q.correct ? '&#10003;' : '&#10007;'} Your answer: ${escapeHtml(mine)}</div>
                        ${q.correct ? '' : `<div class="qr-right">Correct: ${escapeHtml(right)}</div>`}
                    </div>
                </div>`;
        }).join('');
    });
    announce(`${titles[_quizMode] || 'Quiz'} finished: ${_quizScore} of ${_quizData.length} correct.`);
}

/* ==============================================
   #8 — INDEX PAGE STATS
   ============================================== */
function updateIndexStats(vocabCount, unitCount, grammarCount) {
    const animateNumber = (el, target) => {
        if (!el || isNaN(target)) return;
        let current = 0;
        const step = Math.ceil(target / 40);
        const timer = setInterval(() => {
            current = Math.min(current + step, target);
            el.textContent = current;
            if (current >= target) clearInterval(timer);
        }, 30);
    };

    animateNumber(document.getElementById('stat-vocab'), vocabCount);
    animateNumber(document.getElementById('stat-units'), unitCount);
    animateNumber(document.getElementById('stat-grammar'), grammarCount);
}

/* ==============================================
   GLOBAL SEARCH (site-wide instant search)
   ============================================== */

/** "/" focuses the search box from anywhere (unless already typing). */
function focusOnSlash(input) {
    document.addEventListener('keydown', (e) => {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement
            || t instanceof HTMLSelectElement || t.isContentEditable) return;
        e.preventDefault();
        input.focus();
        input.select();
    });
}

function initGlobalSearch() {
    const headerContent = document.querySelector('.main-header .header-content');
    if (!headerContent) return;

    // The search page has its own big box: no second one above it
    const pageInput = document.getElementById('sr-input');
    if (pageInput) { focusOnSlash(pageInput); return; }

    const wrap = document.createElement('div');
    wrap.className = 'global-search';
    wrap.innerHTML = `
        <svg class="gs-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg>
        <input type="search" class="gs-input" placeholder="Search words, lessons" title="Press / to search" aria-label="Search the whole site">
        <div class="gs-results" hidden></div>`;
    headerContent.appendChild(wrap);

    const input = wrap.querySelector('.gs-input');
    const box = wrap.querySelector('.gs-results');
    let activeIdx = -1;
    let currentResults = [];
    let debounceT;

    const close = () => { box.hidden = true; activeIdx = -1; };
    const allUrl = () => `search.html?q=${encodeURIComponent(input.value.trim())}`;

    const renderResults = () => {
        const term = input.value.toLowerCase().trim();
        if (!term) { close(); return; }
        const ranked = searchItems(currentResults, term);
        // Best match first, with each type under one heading
        const groups = new Map();
        ranked.slice(0, 12).forEach(it => groups.set(it.t, [...(groups.get(it.t) || []), it]));
        const top = [...groups.values()].flat();

        if (!top.length) {
            box.innerHTML = '<div class="gs-empty">No matches found.</div>';
            box.hidden = false;
            return;
        }

        const hl = (t) => {
            const s2 = String(t);
            const idx = s2.toLowerCase().indexOf(term);
            if (idx === -1) return escapeHtml(s2);
            return escapeHtml(s2.slice(0, idx)) + '<mark>' +
                escapeHtml(s2.slice(idx, idx + term.length)) + '</mark>' +
                escapeHtml(s2.slice(idx + term.length));
        };
        let lastType = '';
        activeIdx = Math.min(activeIdx, top.length - 1);
        box.innerHTML = top.map((it, i) => {
            const header = it.t !== lastType ? `<div class="gs-group">${escapeHtml(it.t)}</div>` : '';
            lastType = it.t;
            // Show the meaning snippet when the hit came from the definition
            // (or alongside it) so def-search results make sense at a glance.
            const defHit = it.d && it.d.toLowerCase().includes(term)
                && !(it.label || '').toLowerCase().includes(term);
            return `${header}
                <a class="gs-item ${i === activeIdx ? 'active' : ''}" href="${escapeHtml(it.url)}">
                    <span class="gs-label">${hl(it.label)}</span>
                    ${it.sub ? `<span class="gs-sub">${escapeHtml(it.sub)}</span>` : ''}
                    ${defHit ? `<span class="gs-def">${hl(it.d)}</span>` : ''}
                </a>`;
        }).join('') + `
            <a class="gs-all" href="${escapeHtml(allUrl())}">See all ${ranked.length} result${ranked.length === 1 ? '' : 's'} &rarr;</a>`;
        box.hidden = false;
    };

    // The Firestore index is only fetched on the first actual keystroke
    // (never on focus) and cached in sessionStorage afterwards.
    input.addEventListener('input', () => {
        clearTimeout(debounceT);
        if (!input.value.trim()) { close(); return; }
        if (!currentResults.length) {
            box.innerHTML = '<div class="gs-empty">Searching&hellip;</div>';
            box.hidden = false;
        }
        debounceT = setTimeout(async () => {
            currentResults = (await ensureSearchIndex()) || [];
            renderResults();
        }, 180);
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { close(); input.blur(); return; }
        if (e.key === 'Enter' && box.hidden) {
            if (input.value.trim()) window.location.href = allUrl();
            return;
        }
        if (box.hidden) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const items = [...box.querySelectorAll('.gs-item')];
            if (!items.length) return;
            activeIdx = e.key === 'ArrowDown'
                ? Math.min(activeIdx + 1, items.length - 1)
                : Math.max(activeIdx - 1, 0);
            items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
            items[activeIdx]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
            const target = box.querySelectorAll('.gs-item')[Math.max(activeIdx, 0)];
            if (target) window.location.href = target.getAttribute('href');
            else if (input.value.trim()) window.location.href = allUrl();
        }
    });

    focusOnSlash(input);

    document.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) close();
    });
}

/* ==============================================
   DICTIONARY POPUP — double-click any word inside
   examples / definitions to look it up.
   ============================================== */
function initDictPopup() {
    let pop = null;
    let lookupBtn = null;
    const dismiss = () => { pop?.remove(); pop = null; };
    const removeLookup = () => { lookupBtn?.remove(); lookupBtn = null; };

    // Esc closes the popup from anywhere on the page
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { dismiss(); removeLookup(); }
    });

    const baseForms = (w) => {
        const out = new Set([w]);
        if (w.endsWith('ies')) out.add(w.slice(0, -3) + 'y');
        if (w.endsWith('es')) out.add(w.slice(0, -2));
        if (w.endsWith('s')) out.add(w.slice(0, -1));
        if (w.endsWith('ed')) { out.add(w.slice(0, -2)); out.add(w.slice(0, -1)); }
        if (w.endsWith('ing')) { out.add(w.slice(0, -3)); out.add(w.slice(0, -3) + 'e'); }
        return out;
    };

    const findLexeme = (wordRaw) => {
        const lexicon = window.__unitLexicon || {};
        for (const cand of baseForms(wordRaw.toLowerCase())) {
            if (lexicon[cand]) return lexicon[cand];
        }
        return null;
    };

    const ZONE_SEL = '.vocab-example, .phrasal-example, .wf-example-line, .vocab-def, .phrasal-def, .wf-def-line, .lesson-content';
    const cleanWord = (t) => String(t || '').trim().replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');

    document.addEventListener('dblclick', (e) => {
        const zone = e.target.closest(ZONE_SEL);
        if (!zone) return;
        const sel = window.getSelection();
        const wordRaw = cleanWord(String(sel || ''));
        if (!wordRaw || wordRaw.split(/\s+/).length > 3) return;
        removeLookup();
        const rect = sel?.rangeCount ? sel.getRangeAt(0).getBoundingClientRect()
            : { left: e.clientX, top: e.clientY, width: 0, bottom: e.clientY };
        showDictPop(rect, wordRaw, findLexeme(wordRaw));
    });

    /* #12 — touch-friendly alternative to double-click: selecting a word in
       an example/definition floats a "Look up" button above the selection. */
    const onSelection = debounce(() => {
        removeLookup();
        const sel = window.getSelection();
        const text = String(sel || '');
        if (!text || text.split(/\s+/).length > 3 || !sel.rangeCount) return;
        const range = sel.getRangeAt(0);
        const anchor = range.commonAncestorContainer.parentElement;
        if (!anchor || !anchor.closest(ZONE_SEL)) return;
        const wordRaw = cleanWord(text);
        if (!wordRaw) return;
        const rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) return;
        dismiss();
        lookupBtn = document.createElement('button');
        lookupBtn.type = 'button';
        lookupBtn.className = 'dict-lookup-btn';
        lookupBtn.innerHTML = `${iconSvg('book')} Look up`;
        lookupBtn.style.left = Math.max(8, rect.left + rect.width / 2 - 48) + 'px';
        lookupBtn.style.top = Math.max(8, rect.top - 42) + 'px';
        lookupBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            showDictPop(rect, wordRaw, findLexeme(wordRaw));
            removeLookup();
        });
        document.body.appendChild(lookupBtn);
    }, 300);
    document.addEventListener('selectionchange', onSelection);
    // The button is viewport-fixed, so it must not drift on scroll
    window.addEventListener('scroll', removeLookup, { passive: true });

    function showDictPop(rect, wordRaw, hit) {
        dismiss();
        pop = document.createElement('div');
        pop.className = 'dict-pop';
        const slug = encodeURIComponent(wordRaw.toLowerCase());
        const sayText = hit?.word || wordRaw;
        const audioBtn = ('speechSynthesis' in window)
            ? `<button type="button" class="audio-tts-btn" data-say="${escapeHtml(sayText)}" title="Read aloud" aria-label="Read aloud">${iconSvg('volume')}</button>`
            : '';
        pop.innerHTML = `
            <div class="dp-word">${escapeHtml(wordRaw)} ${audioBtn}</div>
            ${hit?.def
                ? `<div class="dp-def">${escapeHtml(hit.def)}</div>`
                : '<div class="dp-def dp-muted">Not in this unit&rsquo;s vocabulary.</div>'}
            <div class="dp-links">
                <a href="https://www.ldoceonline.com/dictionary/${slug}" target="_blank" rel="noopener">Longman &#8599;</a>
                <a href="https://dictionary.cambridge.org/dictionary/english/${slug}" target="_blank" rel="noopener">Cambridge &#8599;</a>
            </div>`;

        // Fallback lookup in cached site-wide search index (0 Firestore reads)
        if (!hit) {
            const curPop = pop;
            getCachedSearchIndex().then((idxItems) => {
                if (!idxItems || pop !== curPop) return;
                const forms = baseForms(wordRaw.toLowerCase());
                const found = idxItems.find(it => it.d && forms.has((it.label || '').replace(/\s*\([^)]*\)\s*$/g, '').trim().toLowerCase()));
                if (!found) return;
                const defEl = curPop.querySelector('.dp-def');
                if (defEl) {
                    defEl.classList.remove('dp-muted');
                    defEl.innerHTML = `${escapeHtml(found.d)}${found.url ? ` <a href="${escapeHtml(found.url)}" style="font-size:0.85em;white-space:nowrap;">(${escapeHtml(found.sub || found.t)})</a>` : ''}`;
                }
            }).catch(() => {});
        }

        document.body.appendChild(pop);
        const pw = pop.offsetWidth, ph = pop.offsetHeight;
        let left = rect.left + window.scrollX + rect.width / 2 - pw / 2;
        let top = rect.top + window.scrollY - ph - 8;
        if (top < window.scrollY + 8) top = (rect.bottom || rect.top) + window.scrollY + 8;
        const vw = document.documentElement.clientWidth;
        if (vw < 480) left = Math.max(8, (vw - pw) / 2);
        else left = Math.min(window.scrollX + vw - pw - 8, Math.max(window.scrollX + 8, left));
        pop.style.left = left + 'px';
        pop.style.top = top + 'px';

        setTimeout(() => {
            const off = (ev) => {
                if (pop && !pop.contains(ev.target)) { dismiss(); document.removeEventListener('click', off, true); }
            };
            document.addEventListener('click', off, true);
        }, 10);
        // NOTE: the popup is positioned in page coordinates, so it stays
        // anchored to the selected word while scrolling (no dismiss on scroll).
    }
}

/* ==============================================
   LEARNER AUTH BOX (sidebar footer) — Google sign-in
   ============================================== */
function buildAuthBox() {
    // Prefer the static container shipped in page markup
    // (.sidebar-bottom > #tn-auth-box, directly under the dark-mode toggle)
    const box = document.getElementById('tn-auth-box');
    if (!box) return;
    if (box.dataset.wired === '1') return;
    box.dataset.wired = '1';

    const statusEl = box.querySelector('.tn-auth-status');
    const actionsEl = box.querySelector('.tn-auth-actions');

    const GOOGLE_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M21.35 11.1H12v3.9h5.4c-.55 2.5-2.7 3.9-5.4 3.9a6 6 0 1 1 0-12c1.5 0 2.9.55 4 1.45l2.9-2.9A10 10 0 1 0 22 12c0-.3-.03-.6-.06-.9z"/></svg>';
    const EXIT_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>';

    let errorTimer;
    function showError(msg) {
        clearTimeout(errorTimer);
        statusEl.innerHTML = `<span class="tn-auth-error">${escapeHtml(msg)}</span>`;
        errorTimer = setTimeout(() => render(getUser()), 6000);
    }

    function render(user) {
        // Session not resolved yet — avoid flashing the signed-out state
        if (!isAuthResolved()) {
            return;
        }
        
        box.classList.add('loaded'); // fade in auth box smoothly
        
        if (user) {
            const name = user.displayName || user.email || 'Learner';
            statusEl.innerHTML = `
                <span class="tn-avatar" aria-hidden="true">${escapeHtml((name[0] || '?').toUpperCase())}</span>
                <span class="tn-auth-name" title="${escapeHtml(user.email || '')}">${escapeHtml(name)}</span>`;
            actionsEl.innerHTML = `
                <button type="button" class="btn-retry tn-signout-btn" title="Sign out">
                    ${EXIT_SVG}<span class="tn-full-label">Sign out</span>
                </button>`;
            actionsEl.querySelector('.tn-signout-btn').addEventListener('click', () => signOutUser());
        } else {
            statusEl.innerHTML = '<span class="tn-auth-name tn-muted">Local progress only</span>';
            actionsEl.innerHTML = `
                <button type="button" class="btn-retry tn-signin-btn" title="Sign in with Google">
                    ${GOOGLE_SVG}<span class="tn-full-label">Sign in</span>
                </button>`;
            const btn = actionsEl.querySelector('.tn-signin-btn');
            btn.addEventListener('click', async () => {
                btn.disabled = true;
                btn.classList.add('tn-busy');
                try {
                    const result = await signInWithGoogle();
                    if (result === 'redirecting') {
                        statusEl.innerHTML = '<span class="tn-auth-name">Redirecting to Google&hellip;</span>';
                    }
                    // success path is handled by onStoreAuthChanged
                } catch (err) {
                    const code = err?.code || '';
                    let msg;
                    if (code === 'auth/unauthorized-domain') {
                        msg = 'This domain is not authorized for Google sign-in. Open the site via http://localhost:PORT (not 127.0.0.1), or add the domain in Firebase Console → Authentication → Settings → Authorized domains.';
                    } else if (code === 'auth/popup-closed-by-user') {
                        msg = 'Sign-in cancelled.';
                    } else if (code.includes('network')) {
                        msg = 'Network problem — check your connection and retry.';
                    } else {
                        msg = 'Sign-in failed' + (code ? ` (${code})` : '') + '.';
                    }
                    showError(msg);
                } finally {
                    btn.disabled = false;
                    btn.classList.remove('tn-busy');
                }
            });
        }
    }

    onStoreAuthChanged(render);
    onAuthError((err) => {
        const code = err?.code || '';
        if (code === 'auth/unauthorized-domain') {
            showError('Domain not authorized — use localhost or add it in Firebase Console → Authorized domains.');
        }
    });
}

/* ==============================================
   REVIEW BADGE (sidebar "Review today" count)
   ============================================== */
function updateReviewBadge() {
    const el = document.getElementById('review-count-badge');
    if (!el) return;
    // Matches review.js exactly: graduated words are excluded; every other
    // card (including src-tagged ones) is loadable via card-loader.js.
    const due = srsDueList().filter(en => en.next !== '9999-12-31').length;
    el.textContent = due > 99 ? '99+' : String(due);
    el.hidden = due === 0;
}

/* ==============================================
    RESUME — "Continue studying" shortcut
    ============================================== */
const UNIT_PAGES = ['unit_detail.html', 'unit_phrasal.html', 'unit_prep.html',
    'unit_wordform.html', 'unit_pattern.html', 'unit_wordexp.html'];

function trackLastStudied() {
    const page = location.pathname.split('/').pop();
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    if (!id) return;
    if (UNIT_PAGES.includes(page)) {
        recordLastStudied({ page, id, kind: 'unit', ts: Date.now() });
    } else if (page === 'grammar_lesson.html' || page === 'pronunciation_lesson.html') {
        if (id === 'intro') return;
        recordLastStudied({ page, id, kind: 'lesson', type: params.get('type') || 'lesson', ts: Date.now() });
    }
}

async function initResumeSlot() {
    const slots = document.querySelectorAll('[data-resume-slot]');
    if (!slots.length) return;
    const last = getLastStudied();
    if (!last) return;

    const href = `${last.page}?id=${encodeURIComponent(last.id)}${last.kind === 'lesson' ? `&type=${last.type}` : ''}`;
    const render = (title) => slots.forEach(el => {
        el.innerHTML = `
        <a class="resume-link" href="${escapeHtml(href)}">
            <span class="resume-icon" aria-hidden="true">&#9654;</span>
            <span class="resume-text">
                <strong>Continue where you left off</strong>
                <small>${escapeHtml(title) || '&nbsp;'}</small>
            </span>
            <span class="resume-cta">Resume &rarr;</span>
        </a>`;
        el.hidden = false;
    });
    // Take up the space right away: appearing later would push the page down
    render(last.title || '');

    let title = '';
    try {
        const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
        const { db } = await import('./firebase-config.js');
        const coll = last.kind === 'unit' ? 'units'
            : `${last.page.startsWith('grammar') ? 'grammar' : 'pronunciation'}_${last.type === 'unit' ? 'units' : 'lessons'}`;
        const snap = await getDoc(doc(db, coll, last.id));
        if (snap.exists() && snap.data().status !== 'draft') title = snap.data().title || '';
    } catch { return; /* offline — the link still opens the cached page */ }
    if (!title) { // deleted or unpublished
        slots.forEach(el => { el.hidden = true; });
        return;
    }
    if (title === last.title) return;
    recordLastStudied({ ...last, title });
    slots.forEach(el => { el.querySelector('small').textContent = title; });
}

/* ==============================================
    OFFLINE BANNER (#13) — network state strip
    ============================================== */
const OFFLINE_MSG = 'You\u2019re offline \u2014 showing the last cached content.';
function initOfflineBanner() {
    let banner = null;
    const set = (show) => {
        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'tn-offline-banner';
            banner.setAttribute('role', 'status');
            banner.textContent = OFFLINE_MSG;
            document.body.appendChild(banner);
        }
        banner.classList.toggle('show', show);
    };
    window.addEventListener('offline', () => { set(true); announce('You are offline.'); });
    window.addEventListener('online', () => { set(false); announce('Back online.'); });
    if (!navigator.onLine) set(true);
}

/* ==============================================
    PWA — service worker registration
    ============================================== */
function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').catch(err => {
        console.warn('[pwa] SW registration skipped:', err.message);
    });
}

/* ==============================================
   SHARED — SIDEBAR / MOBILE MENU
   Previously copy-pasted in main.js, grammar.js, pronunciation.js
   ============================================== */
function initSidebar() {
    const sidebarToggle = document.getElementById('sidebar-toggle-expanded');
    const sidebarBrandContainer = document.querySelector('.sidebar-brand-container');
    const sidebar = document.querySelector('.sidebar');
    const phone = window.matchMedia('(max-width: 768px)');

    if (sidebar) {
        // Apply collapsed state immediately (no-transition to avoid flash)
        // Collapsing is a desktop state; the phone bar and drawer ignore it
        const applyCollapsed = () => sidebar.classList.toggle('collapsed',
            !phone.matches && localStorage.getItem('sidebar-collapsed') === 'true');
        sidebar.classList.add('no-transition');
        applyCollapsed();
        phone.addEventListener('change', applyCollapsed);
        // Remove the pre-collapse class from <html> and re-enable transitions
        document.documentElement.classList.remove('sidebar-will-collapse');
        setTimeout(() => sidebar.classList.remove('no-transition'), 50);

        const toggleSidebar = () => {
            if (phone.matches) return;
            sidebar.classList.toggle('collapsed');
            localStorage.setItem('sidebar-collapsed', String(sidebar.classList.contains('collapsed')));
        };

        if (sidebarToggle) sidebarToggle.addEventListener('click', toggleSidebar);

        // When sidebar is collapsed, clicking the logo area expands it
        if (sidebarBrandContainer) {
            sidebarBrandContainer.addEventListener('click', (e) => {
                if (sidebar.classList.contains('collapsed')) {
                    e.preventDefault();
                    toggleSidebar();
                }
            });
        }
    }

    // The tapped tab stays lit until the next page is ready to show
    sidebar?.addEventListener('click', (e) => {
        const link = e.target.closest('a.nav-link');
        if (!link || !phone.matches || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const tab = link.closest('.zh-nav-group')?.querySelector('summary') || link;
        if (!tab.matches('.active, .has-active > *')) tab.classList.add('is-pressed');
    });
    window.addEventListener('pageshow', () => {
        document.querySelectorAll('.nav-link.is-pressed').forEach(el => el.classList.remove('is-pressed'));
    });

    if (sidebar) initTabSlide(sidebar, phone);

    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn && sidebar) {
        // The sidebar element is both the bottom bar and the drawer. While it is the
        // drawer, an inert copy of the bar stays in place under the scrim, so the
        // drawer slides over the page and the bar never jumps.
        const scrim = document.createElement('div');
        scrim.className = 'sidebar-scrim';
        document.body.appendChild(scrim);
        const page = document.querySelector('.main-content');
        const isOpen = () => sidebar.classList.contains('drawer-in');
        let barCopy = null;
        let closeTimer = 0;

        // Bar and drawer style the same links differently. Swap in one step, or each
        // link would animate its border and padding from one look to the other.
        const swap = (change) => {
            sidebar.classList.add('no-transition');
            change();
            void sidebar.offsetWidth;
            sidebar.classList.remove('no-transition');
        };
        const finishClose = () => {
            clearTimeout(closeTimer);
            swap(() => sidebar.classList.remove('mobile-open', 'drawer-in', 'drawer-closing'));
            barCopy?.remove();
            barCopy = null;
        };
        const setMobileOpen = (on) => {
            if (on === isOpen()) return;
            clearTimeout(closeTimer);
            if (on && !barCopy) {
                barCopy = sidebar.cloneNode(true);
                barCopy.classList.add('sidebar-bar-copy');
                barCopy.inert = true;
                barCopy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
                sidebar.after(barCopy);
                swap(() => sidebar.classList.add('mobile-open')); // now off-screen, ready to slide
                sidebar.scrollTop = 0;
            }
            sidebar.classList.toggle('drawer-in', on);
            sidebar.classList.toggle('drawer-closing', !on);
            document.body.classList.toggle('sidebar-lock', on);
            if (page) page.inert = on;
            mobileMenuBtn.setAttribute('aria-expanded', String(on));
            if (on) sidebarToggle?.focus({ preventScroll: true });
            else {
                mobileMenuBtn.focus({ preventScroll: true });
                closeTimer = setTimeout(finishClose, 320); // in case transitionend never comes
            }
        };
        sidebar.addEventListener('transitionend', (e) => {
            if (e.target === sidebar && e.propertyName === 'transform' && !isOpen()) finishClose();
        });
        mobileMenuBtn.addEventListener('click', () => setMobileOpen(true));
        scrim.addEventListener('click', () => setMobileOpen(false));
        // Hold the page still without overflow:hidden, which would drop the scrollbar
        // and shift the bar sideways
        const holdPage = (e) => {
            if (isOpen() && (e.currentTarget === scrim || sidebar.scrollHeight <= sidebar.clientHeight)) e.preventDefault();
        };
        [scrim, sidebar].forEach(el => ['wheel', 'touchmove'].forEach(type =>
            el.addEventListener(type, holdPage, { passive: false })));
        // In the drawer the header button closes it instead of collapsing the sidebar
        sidebarToggle?.addEventListener('click', () => { if (phone.matches) setMobileOpen(false); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isOpen()) setMobileOpen(false);
        });
        const closeNow = () => { if (barCopy) { setMobileOpen(false); finishClose(); } };
        phone.addEventListener('change', closeNow);
        window.addEventListener('pagehide', closeNow); // Back must not return to an open drawer

        // The round button floats over the text: out of the way while reading down,
        // back on the first scroll up
        let lastY = window.scrollY;
        window.addEventListener('scroll', () => {
            const y = Math.max(0, window.scrollY);
            if (Math.abs(y - lastY) < 8) return;
            mobileMenuBtn.classList.toggle('is-away', y > lastY && y > 40);
            lastY = y;
        }, { passive: true });
    }
}

/* Phone bottom bar: hold a tab (or just start sliding) and the highlight lifts into a
   glass drop that follows the finger; letting go opens the tab under it. A quick tap
   stays an ordinary link click. */
function initTabSlide(sidebar, phone) {
    const HOLD_MS = 180, SLOP = 8, LET_GO_ABOVE = 90;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const inBar = () => phone.matches && !sidebar.classList.contains('mobile-open');
    const isCurrent = (el) => el.matches('.active, .has-active > *');
    let press = null;   // finger down, not sliding yet: {id, x, timer}
    let slide = null;   // the lens is showing
    let lastEnd = -1e9;

    const start = () => {
        const { id, x } = press;
        clearTimeout(press.timer);
        press = null;
        if (slide) {    // caught again while settling
            Object.assign(slide, { id, finger: x, goal: null, home: false, time: 0 });
            if (!slide.frame) slide.frame = requestAnimationFrame(step);
        } else {
            const bar = sidebar.getBoundingClientRect();
            const tabs = [...sidebar.querySelectorAll('.nav-link')]
                .filter(el => el.offsetWidth && !el.closest('.zh-nav-links'))
                .map(el => {
                    const r = el.getBoundingClientRect();
                    return { el, x: r.left - bar.left + r.width / 2, w: r.width - 2 };
                });
            if (!tabs.length) return;
            const lens = document.createElement('span');
            lens.className = 'tab-lens';
            slide = { id, finger: x, left: bar.left, tabs, lens, v: 0, goal: null, home: false, time: 0 };
            const from = tabs.find(t => isCurrent(t.el)) || nearest(x - bar.left);
            slide.x = from.x;
            lens.style.width = `${from.w}px`;
            sidebar.append(lens);
            draw();
            void lens.offsetWidth; // so that lifting animates
            slide.frame = requestAnimationFrame(step);
        }
        sidebar.classList.add('is-sliding', 'is-lifted');
        try { sidebar.setPointerCapture(id); } catch { /* the finger has already gone */ }
    };

    const nearest = (x) => slide.tabs.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));

    const draw = () => {
        const s = calm.matches ? 0 : Math.min(Math.abs(slide.v) / 9000, .12);
        slide.lens.style.transform =
            `translate3d(${(slide.x - slide.lens.offsetWidth / 2).toFixed(2)}px,0,0) scale(${(1 + s).toFixed(3)},${(1 - s * .6).toFixed(3)})`;
        const under = nearest(slide.x).el;
        if (under === slide.under) return;
        slide.under?.classList.remove('is-under');
        under.classList.add('is-under');
        slide.under = under;
    };

    const step = (now) => {
        const { tabs, goal } = slide;
        const dt = Math.min((now - (slide.time || now - 16)) / 1000, .05);
        slide.time = now;
        const to = goal ? goal.x : Math.max(tabs[0].x, Math.min(tabs.at(-1).x, slide.finger - slide.left));
        if (calm.matches) { slide.x = to; slide.v = 0; }
        else {
            // A spring: tight under the finger, a little looser when settling
            const [k, c] = goal ? [420, 32] : [900, 52];
            for (let i = 0; i < 8; i++) {
                slide.v += (k * (to - slide.x) - c * slide.v) * dt / 8;
                slide.x += slide.v * dt / 8;
            }
        }
        const still = Math.abs(to - slide.x) < .2 && Math.abs(slide.v) < 4;
        if (goal && still) { slide.x = to; slide.v = 0; }
        draw();
        if (goal && still && now - lastEnd > 300) {
            slide.frame = 0;
            if (slide.home) clear();    // the ordinary highlight takes over in the same place
            return;
        }
        slide.frame = requestAnimationFrame(step);
    };

    const clear = () => {
        if (press) clearTimeout(press.timer);
        press = null;
        if (!slide) return;
        cancelAnimationFrame(slide.frame);
        slide.under?.classList.remove('is-under');
        slide.lens.remove();
        slide = null;
        sidebar.classList.remove('is-sliding', 'is-lifted');
    };

    const settle = (tab, home) => {
        Object.assign(slide, { id: null, goal: tab, home });
        if (!slide.frame) { slide.time = 0; slide.frame = requestAnimationFrame(step); }
    };
    const goHome = () => {
        const tab = slide.tabs.find(t => isCurrent(t.el));
        if (tab) settle(tab, true); else clear();
    };

    const release = (e, cancelled) => {
        if (press?.id === e.pointerId) { clearTimeout(press.timer); press = null; }
        if (slide?.id !== e.pointerId) return;
        lastEnd = performance.now();
        sidebar.classList.remove('is-lifted');
        const away = e.clientY < sidebar.getBoundingClientRect().top - LET_GO_ABOVE;
        const tab = nearest(e.clientX - slide.left);
        const group = tab.el.closest('details');
        if (cancelled || away) { goHome(); return; }
        sidebar.querySelectorAll('details[open]').forEach(d => { if (d !== group) d.open = false; });
        if (group) {
            // Opens its panel; the lens waits there until the panel closes
            settle(tab, isCurrent(tab.el));
            group.open = true;
        } else if (isCurrent(tab.el)) {
            settle(tab, true);
        } else {
            settle(tab, false);
            tab.el.click();
        }
    };

    sidebar.addEventListener('pointerdown', (e) => {
        if (!inBar() || !e.isPrimary || e.button !== 0) return;
        const link = e.target.closest('.nav-link');
        if (!link || link.closest('.zh-nav-links')) return;
        if (press) clearTimeout(press.timer);
        press = { id: e.pointerId, x: e.clientX, timer: setTimeout(start, HOLD_MS) };
    });
    sidebar.addEventListener('pointermove', (e) => {
        if (slide?.id === e.pointerId) { slide.finger = e.clientX; return; }
        if (press?.id !== e.pointerId) return;
        if (Math.abs(e.clientX - press.x) <= SLOP) return;
        press.x = e.clientX;
        start();
    });
    // On window: before the lens lifts, the pointer is not captured and may end elsewhere
    window.addEventListener('pointerup', (e) => release(e, false));
    window.addEventListener('pointercancel', (e) => release(e, true));

    // The browser's own click, long-press menu and link dragging must not join in
    sidebar.addEventListener('click', (e) => {
        if (!e.isTrusted || performance.now() - lastEnd > 400 || e.detail === 0) return;
        e.preventDefault();
        e.stopPropagation();
    }, true);
    sidebar.addEventListener('contextmenu', (e) => { if (press || slide?.id != null) e.preventDefault(); });
    sidebar.addEventListener('dragstart', (e) => { if (inBar()) e.preventDefault(); });

    sidebar.addEventListener('toggle', (e) => {
        if (slide && slide.id === null && !slide.home && !e.target.open && slide.goal.el.closest('details') === e.target) goHome();
    }, true);
    phone.addEventListener('change', clear);
    window.addEventListener('resize', clear);
    window.addEventListener('pageshow', clear);
}

/* ==============================================
   INIT
   ============================================== */
document.addEventListener('DOMContentLoaded', () => {
    initStore();
    initDarkMode();
    initRevealAnimations();
    initBreadcrumb();
    initSidebar();
    buildAuthBox();
    initGlobalSearch();
    initDictPopup();
    registerServiceWorker();
    initOfflineBanner();
    trackLastStudied();
    initResumeSlot();
    setTimeout(updateReviewBadge, 800);
    // Refresh the due-today badge once the account's cloud data is merged in
    onStoreAuthChanged(() => updateReviewBadge());
});

// Export functions to window for use in main.js
window.buildCustomAudioPlayer = buildCustomAudioPlayer;
window.highlightWordInExample = highlightWordInExample;
window.initFlashcard = initFlashcard;
window.initQuiz = initQuiz;
window.updateReviewBadge = updateReviewBadge;
window.updateIndexStats = updateIndexStats;
window.initRevealAnimations = initRevealAnimations;
