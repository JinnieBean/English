import { collection, getDocs, getDoc, doc, query, where, getCountFromServer } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from './firebase-config.js';
import { escapeHtml, normalizeSearch, iconSvg, debounce, coverUrl, DEFAULT_COVER } from './utils.js';
import { allBookmarks, getBookmark, getKnownSet, setBookmark, onStoreAuthChanged } from './progress-store.js';
import { cachedLoad, cacheGet } from './idb-cache.js';

/* ---------- Shared page helpers ---------- */

const SKELETON_BLOCK = `
    <div class="list-skeleton">
        <div class="skeleton skeleton-title"></div>
        <div class="skeleton skeleton-text"></div>
        <div class="skeleton skeleton-text short"></div>
    </div>`;

function showSkeleton(container, repeat = 3) {
    container.innerHTML = Array(repeat).fill(SKELETON_BLOCK).join('');
}

function showError(container, message, retryFn) {
    container.innerHTML = `
        <div class="error-state">
            <p>${escapeHtml(message)}</p>
            ${retryFn ? '<button type="button" class="btn-retry">Try again</button>' : ''}
        </div>`;
    const btn = container.querySelector('.btn-retry');
    if (btn && retryFn) btn.addEventListener('click', () => retryFn());
}

function injectSearchBar(listContainer, id, placeholder) {
    const existing = document.getElementById(id);
    if (existing?.closest('.vocab-search-container')) return existing;

    const searchContainer = document.createElement('div');
    searchContainer.className = 'vocab-search-container';
    searchContainer.innerHTML = `
        <input type="search" id="${id}" placeholder="${escapeHtml(placeholder)}"
            aria-label="${escapeHtml(placeholder)}">`;
    listContainer.parentNode.insertBefore(searchContainer, listContainer);
    return searchContainer.querySelector('input');
}

function applyUrlSearchParam(input) {
    if (!input) return null;
    const q = new URLSearchParams(window.location.search).get('q') || '';
    if (q) input.value = q;
    return q.toLowerCase().trim();
}

const truncTitle = (t) => (t && t.length > 44) ? t.slice(0, 43) + '…' : (t || '');

/** Register this unit's words for the double-click dictionary popup. */
function registerLexicon(items) {
    const lex = (window.__unitLexicon ||= {});
    (items || []).forEach(it => {
        const w = String(it.word || '').toLowerCase().replace(/\s*\([^)]*\)\s*$/g, '').trim();
        if (w && it.def && !lex[w]) lex[w] = { word: w, def: it.def };
    });
}

/* ---------- Bookmarks for the five sibling unit pages ----------
   Bookmark keys are namespaced (`src:sid`) so they never collide with
   vocabulary doc ids. `sid` mirrors the SRS/flashcard id used on the unit
   pages (docId, or `docId#index` for flattened wordform/wordexp rows), so
   starring and reviewing share one identity per card. */
function bmStarHtml(item, src, sid) {
    const id = `${src}:${sid}`;
    const payload = {
        word: item.word || '', def: item.def || '', example: item.example || '',
        pron: item.pron || '', audio: item.audio || '', syllables: item.syllables || '', unitId: item.unitId || null, src, sid
    };
    const starred = !!getBookmark(id);
    return `<button type="button" class="bookmark-btn bm-star ${starred ? 'active' : ''}"
        data-bm="${escapeHtml(id)}" data-bm-data="${escapeHtml(JSON.stringify(payload))}"
        title="${starred ? 'Remove bookmark' : 'Bookmark this'}" aria-label="Bookmark"
        aria-pressed="${starred}">${starred ? '&#9733;' : '&#9734;'}</button>`;
}

/** Delegated star wiring — survives list re-renders (bind once per container). */
function wireBmStars(container) {
    container.addEventListener('click', (e) => {
        const b = e.target.closest('[data-bm]');
        if (!b) return;
        const id = b.dataset.bm;
        if (getBookmark(id)) {
            setBookmark(id, null);
            b.classList.remove('active');
            b.innerHTML = '&#9734;';
            b.setAttribute('aria-pressed', 'false');
            b.title = 'Bookmark this';
            window.announce?.('Bookmark removed');
        } else {
            let data = {};
            try { data = JSON.parse(b.dataset.bmData || '{}'); } catch { /* noop */ }
            setBookmark(id, data);
            b.classList.add('active');
            b.innerHTML = '&#9733;';
            b.setAttribute('aria-pressed', 'true');
            b.title = 'Remove bookmark';
            window.announce?.(`Bookmarked ${data.word || ''}`.trim());
        }
    });
}

/** Flashcard overlay markup (identical to unit_detail / review pages). */
function ensureFlashcardOverlay() {
    if (document.getElementById('flashcard-overlay')) return;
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
}

/** Flashcards + Quiz toolbar for the five sibling unit pages.
 *  Cards must be shaped {id, word, def, example, pron, audio, unitId, src}. */
function setupStudyTools(container, unitId, cards) {
    if (!cards || !cards.length || document.getElementById('flashcard-toggle-btn')) return;

    const toolbar = document.createElement('div');
    toolbar.className = 'vocab-toolbar reveal visible';
    toolbar.innerHTML = `
        <div class="vocab-tools-left">
            <button type="button" id="flashcard-toggle-btn" class="flashcard-toggle-btn">${iconSvg('layers')} Flashcards</button>
            ${cards.length >= 4 ? `<button type="button" id="quiz-toggle-btn" class="flashcard-toggle-btn">${iconSvg('help')} Quiz</button>` : ''}
        </div>
        <div class="vocab-tools-right">
            <span class="progress-badge-slot" id="progress-badge-${escapeHtml(unitId)}"></span>
        </div>`;
    const titleEl = document.querySelector('.vocab-section-title');
    if (titleEl) {
        titleEl.style.display = 'flex';
        titleEl.style.alignItems = 'center';
        titleEl.style.justifyContent = 'space-between';
        titleEl.style.gap = '1rem';
        titleEl.appendChild(toolbar);
    } else {
        container.parentNode.insertBefore(toolbar, container);
    }

    ensureFlashcardOverlay();
    if (window.initFlashcard) window.initFlashcard(cards, unitId);
    if (window.initQuiz) window.initQuiz(cards);
    window.renderProgressBadge?.(unitId, cards.length, cards.map(c => c.id));
}

/** Prev/Next unit footer for the six unit_* pages. */
async function buildUnitPager(cur) {
    try {
        if (!cur || !cur.bookId) return;
        const { data } = await cachedLoad(`units:${cur.bookId}`, async () => {
            const snap = await getDocs(query(collection(db, 'units'), where('bookId', '==', cur.bookId)));
            return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(u => !isDraft(u));
        }).catch(() => ({ data: null }));
        if (!data) return;
        const list = data;
        list.sort((a, b) => (a.order || 0) - (b.order || 0));
        const idx = list.findIndex(u => u.id === cur.id);
        if (idx === -1) return;
        const prev = idx > 0 ? list[idx - 1] : null;
        const next = idx < list.length - 1 ? list[idx + 1] : null;
        if (!prev && !next) return;
        const page = location.pathname.split('/').pop() || 'unit_detail.html';
        const nav = document.createElement('nav');
        nav.className = 'unit-pager';
        nav.innerHTML = `
            ${prev ? `<a class="up-link up-prev" href="${page}?id=${encodeURIComponent(prev.id)}">
                <span>&larr; Previous unit</span><strong>${escapeHtml(truncTitle(prev.title))}</strong></a>` : '<span></span>'}
            ${next ? `<a class="up-link up-next" href="${page}?id=${encodeURIComponent(next.id)}">
                <span>Next unit &rarr;</span><strong>${escapeHtml(truncTitle(next.title))}</strong></a>` : '<span></span>'}`;
        document.querySelector('.container')?.appendChild(nav);
    } catch (e) {
        console.warn('[pager]', e);
    }
}

/** Tab bar shared by the six unit_* pages; `active` is the current page file. */
function renderUnitSubnav(active) {
    const nav = document.getElementById('unit-subnav');
    if (!nav) return;
    const unitId = new URLSearchParams(window.location.search).get('id');
    const tabs = [
        ['unit_detail.html', 'Topic Vocabulary'],
        ['unit_phrasal.html', 'Phrasal Verbs'],
        ['unit_prep.html', 'Prepositional Phrases'],
        ['unit_wordform.html', 'Word Formation'],
        ['unit_pattern.html', 'Word Patterns'],
        ['unit_wordexp.html', 'Word Expansion']
    ];
    nav.innerHTML = `<div class="subnav-scroll">` + tabs.map(([target, label]) => {
        const href = unitId ? `${target}?id=${encodeURIComponent(unitId)}` : target;
        const isActive = target === active;
        return `<a href="${href}" class="subnav-link${isActive ? ' active' : ''}"${isActive ? ' aria-current="page"' : ''}>${label}</a>`;
    }).join('') + `</div>`;

    /* Phase 2: fade edges when the tab strip overflows (mobile). */
    const strip = nav.querySelector('.subnav-scroll');
    if (!strip) return;
    const syncFades = () => {
        const overflows = strip.scrollWidth > strip.clientWidth + 1;
        nav.classList.toggle('subnav-overflow-left', overflows && strip.scrollLeft > 2);
        nav.classList.toggle('subnav-overflow-right', overflows && strip.scrollLeft < strip.scrollWidth - strip.clientWidth - 2);
    };
    strip.addEventListener('scroll', syncFades, { passive: true });
    window.addEventListener('resize', debounce(syncFades, 150), { passive: true });
    syncFades();
}

const wfToggleLabel = (collapsed) => collapsed
    ? '<span aria-hidden="true">&#9654;</span> Meanings and examples'
    : '<span aria-hidden="true">&#9660;</span> Hide details';

/* Accessible expander for word-formation/word-expansion blocks. Delegated so
   re-renders (search, pagination…) never need re-binding. */
document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wf-toggle]');
    if (!btn) return;
    const forms = btn.nextElementSibling;
    if (!forms) return;
    const collapsed = forms.classList.toggle('collapsed');
    btn.setAttribute('aria-expanded', String(!collapsed));
    btn.innerHTML = wfToggleLabel(collapsed);
});

let _urlSearchTimer;
function syncUrlSearchParam(value) {
    clearTimeout(_urlSearchTimer);
    _urlSearchTimer = setTimeout(() => {
        const url = new URL(window.location);
        if (value) url.searchParams.set('q', value);
        else url.searchParams.delete('q');
        history.replaceState(null, '', url);
    }, 400);
}

/** Word-first search across prioritised field tiers.
 *  Items matching an earlier tier are returned exclusively; later tiers
 *  (definitions, examples…) are only consulted when nothing matches the
 *  word-like fields. Typing "compe" therefore returns compete/competition
 *  instead of every word whose definition happens to mention competing.
 *  All comparisons are accent-insensitive (Vietnamese-friendly). */
function tieredSearch(items, term, tiers) {
    for (const fieldsOf of tiers) {
        const hits = items.filter(it =>
            fieldsOf(it).some(val => normalizeSearch(val).includes(term)));
        if (hits.length) return hits;
    }
    return [];
}

/** Standard search-box wiring: full list when empty, filtered otherwise.
 *  Always performs an initial render honouring any ?q= URL parameter.
 *  The typed term is accent-normalised (Vietnamese-friendly) before matching. */
function wireSearch(input, allItems, renderFn, searchFn) {
    const run = () => {
        const raw = input ? input.value.trim() : '';
        syncUrlSearchParam(raw.toLowerCase());
        const term = normalizeSearch(raw);
        if (!term) { renderFn(allItems, false); return; }
        renderFn(searchFn(allItems, term), true);
    };
    if (input) {
        input.addEventListener('input', run);
    }
    // Initial render (honours any ?q= URL parameter)
    run();
}

const isDraft = (d) => d.status === 'draft';

window.formatStandalonePos = (pos) => {
    if (!pos) return '';
    const clean = pos.trim().replace(/^\(+|\)+$/g, '').toLowerCase();
    return clean ? `(${escapeHtml(clean)})` : '';
};

window.formatWordWithPos = (word) => {
    if (!word) return '';
    // Look for (v), (n), (adj) etc in the word itself and style it correctly.
    return String(word).replace(/\s*\(?\b(v|n|adj|adv|prep|conj|pron|det)\b\)?\s*$/gi, (match, p1) => {
        return ` <span class="vocab-pos">( ${p1.toLowerCase()} )</span>`;
    });
};

document.addEventListener('DOMContentLoaded', async () => {

    /* Random quote
    initStore(); for Homepage */
    const quoteContainer = document.querySelector('.index-quote blockquote');
    if (quoteContainer) {
        const slogans = [
            { text: "The limits of my language mean the limits of my world.", author: "Ludwig Wittgenstein" },
            { text: "To have another language is to possess a second soul.", author: "Charlemagne" },
            { text: "Language is the road map of a culture. It tells you where its people come from and where they are going.", author: "Rita Mae Brown" },
            { text: "Those who know nothing of foreign languages know nothing of their own.", author: "Johann Wolfgang von Goethe" },
            { text: "A different language is a different vision of life.", author: "Federico Fellini" },
            { text: "Learning another language is not only learning different words for the same things, but learning another way to think about things.", author: "Flora Lewis" },
            { text: "One language sets you in a corridor for life. Two languages open every door along the way.", author: "Frank Smith" },
            { text: "With languages, you are at home anywhere.", author: "Edmund de Waal" }
        ];
        const randomSlogan = slogans[Math.floor(Math.random() * slogans.length)];
        quoteContainer.innerHTML = `"${escapeHtml(randomSlogan.text)}"\n                          <cite>— ${escapeHtml(randomSlogan.author)}</cite>`;
    }

    /* Shared tab bar on the six unit_* pages (rendered from JS) */
    renderUnitSubnav(location.pathname.split('/').pop() || 'unit_detail.html');

    /* Sync bookmark star buttons immediately when cloud auth resolves */
    onStoreAuthChanged(() => {
        document.querySelectorAll('.bookmark-btn[data-bm], .bookmark-btn[data-id]').forEach(btn => {
            const key = btn.dataset.bm || btn.dataset.id;
            if (!key) return;
            const starred = !!getBookmark(key);
            btn.classList.toggle('active', starred);
            btn.innerHTML = starred ? '&#9733;' : '&#9734;';
            btn.setAttribute('aria-pressed', String(starred));
            btn.title = starred ? 'Remove bookmark' : 'Bookmark this';
        });
    });

    /* Render dynamic Unit Detail Header */
    const headerContainer = document.getElementById('unit-detail-header-container');
    if (headerContainer) {
        const unitId = new URLSearchParams(window.location.search).get('id');
        const titleEl = document.getElementById('unit-detail-title');
        // Shown when the unit cannot be loaded, so the header never stays on its skeleton
        let crumbs = [{ label: 'Home', href: 'index.html' }, { label: 'Books', href: 'book.html' }, { label: 'Unit' }];
        if (!unitId && titleEl) {
            titleEl.innerText = 'Unit not found';
        }
        if (unitId && titleEl) {
            try {
                const { data: unitData } = await cachedLoad(`unit:${unitId}`, async () => {
                    const s = await getDoc(doc(db, "units", unitId));
                    return s.exists() ? s.data() : null;
                });
                if (unitData) {
                    titleEl.innerText = unitData.title || '';
                    document.title = `${unitData.title} — Thor's Notes`;

                    // Next/previous unit navigation for the six unit pages
                    buildUnitPager({ id: unitId, bookId: unitData.bookId });

                    // Dynamic breadcrumb: Home › Book › Unit
                    const { bookId } = unitData;
                    const { data: book } = bookId ? await cachedLoad(`book:${bookId}`, async () => {
                        const s = await getDoc(doc(db, 'books', bookId));
                        return s.exists() ? s.data() : null;
                    }).catch(() => ({ data: null })) : { data: null };
                    crumbs = [
                        { label: 'Home', href: 'index.html' },
                        bookId ? { label: book?.title || 'Units', href: `units.html?bookId=${encodeURIComponent(bookId)}` }
                            : { label: 'Books', href: 'book.html' },
                        { label: unitData.title || 'Unit' }
                    ];
                } else {
                    titleEl.innerText = 'Unit not found';
                }
            } catch (e) {
                console.error("Error loading header details", e);
                titleEl.innerText = 'Error loading unit';
            }
        }
        window.renderBreadcrumb?.(crumbs);
    }

    /* Sidebar toggle lives in ui.js (runs on its own DOMContentLoaded) */

    /* Index Page Stats — count on the server instead of downloading collections */
    const statVocab = document.getElementById('stat-vocab');
    const statUnits = document.getElementById('stat-units');
    const statGrammar = document.getElementById('stat-grammar');
    if (statVocab || statUnits || statGrammar) {
        try {
            const [v, u, g] = await Promise.all([
                getCountFromServer(collection(db, 'vocabularies')),
                getCountFromServer(collection(db, 'units')),
                getCountFromServer(collection(db, 'grammar_lessons'))
            ]);
            if (window.updateIndexStats) window.updateIndexStats(v.data().count, u.data().count, g.data().count);
        } catch (e) {
            console.error(e);
            if (statVocab) statVocab.textContent = '–';
            if (statUnits) statUnits.textContent = '–';
            if (statGrammar) statGrammar.textContent = '–';
        }
    }

    /* Books Page */
    const booksListContainer = document.getElementById('books-list-container');
    if (booksListContainer) {
        let shown = '';
        const renderBooks = (books) => {
            books.sort((a, b) => (a.order || 0) - (b.order || 0));
            const html = books.map((book, i) => `
                <div class="book-container reveal">
                    <div class="book-cover img-loading">
                        <img src="${escapeHtml(coverUrl(book.image))}"
                            alt="Cover of ${escapeHtml(book.title)}"
                            ${i < 3 ? 'fetchpriority="high"' : 'loading="lazy"'}
                            decoding="async">
                    </div>
                    <div class="book-details">
                        <h2 class="book-title">${escapeHtml(book.title)}</h2>
                        ${book.subtitle ? `<h3 class="book-subtitle">${escapeHtml(book.subtitle)}</h3>` : ''}
                        ${book.desc ? `<p class="book-desc">${escapeHtml(book.desc)}</p>` : ''}
                        <a href="units.html?bookId=${encodeURIComponent(book.id)}" class="btn-learn-more" aria-label="Open ${escapeHtml(book.title)}">Open book</a>
                    </div>
                </div>
            `).join('') || '<p class="empty-state">No books have been created yet.</p>';
            if (html === shown) return;
            shown = html;
            booksListContainer.innerHTML = html;
            // Fade covers in as they arrive; fall back to the local
            // placeholder cover when a remote image fails.
            requestAnimationFrame(() => {
                booksListContainer.querySelectorAll('.book-cover').forEach(cover => {
                    const img = cover.querySelector('img');
                    if (!img) return;
                    const reveal = () => cover.classList.remove('img-loading');
                    const failed = () => {
                        if (img.dataset.fallback) { reveal(); return; }
                        img.dataset.fallback = '1';
                        img.src = DEFAULT_COVER;
                    };
                    img.addEventListener('load', reveal, { once: true });
                    img.addEventListener('error', failed);
                    // It may have finished, or failed, before the listeners existed
                    if (img.complete) img.naturalWidth > 0 ? reveal() : failed();
                });
                window.initRevealAnimations?.();
            });
        };
        const loadBooks = async () => {
            shown = '';
            showSkeleton(booksListContainer, 2);
            try {
                const loading = cachedLoad('books', async () => {
                    const snap = await getDocs(collection(db, "books"));
                    if (snap.empty && snap.metadata.fromCache) throw new Error('offline');
                    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
                        .filter(b => !isDraft(b));
                });
                // Show the copy saved on the last visit at once; the fresh list replaces it
                // only if something changed
                let fresh = false;
                loading.then(() => { fresh = true; }, () => {});
                const saved = await cacheGet('books').catch(() => null);
                if (saved?.length && !fresh) renderBooks(saved);
                renderBooks((await loading).data);
            } catch (e) {
                console.error(e);
                showError(booksListContainer, 'Could not load books. Please check your connection.', loadBooks);
            }
        };
        loadBooks();
    }

    /* Units Page */
    const unitsListContainer = document.getElementById('units-list-container');
    if (unitsListContainer) {
        const bookId = new URLSearchParams(window.location.search).get('bookId');

        const loadUnits = async () => {
            showSkeleton(unitsListContainer, 3);
            try {
                if (bookId) {
                    // Fetch only the requested book document instead of the whole collection
                    const { data: currentBook } = await cachedLoad(`book:${bookId}`, async () => {
                        const s = await getDoc(doc(db, "books", bookId));
                        return s.exists() ? s.data() : null;
                    });
                    const header = document.querySelector('.course-header');
                    if (header && currentBook) {
                        header.innerHTML = `${escapeHtml(currentBook.title)} ${currentBook.subtitle ? `<br><span style="font-size:0.8em;font-weight:400;">${escapeHtml(currentBook.subtitle)}</span>` : ''}`;
                        document.title = `${currentBook.title} — Thor's Notes`;
                    }
                    if (window.renderBreadcrumb) {
                        window.renderBreadcrumb([
                            { label: 'Home', href: 'index.html' },
                            { label: 'Books', href: 'book.html' },
                            { label: currentBook?.title || 'Units' }
                        ]);
                    }
                } else {
                    window.renderBreadcrumb?.([
                        { label: 'Home', href: 'index.html' },
                        { label: 'Books', href: 'book.html' },
                        { label: 'All units' }
                    ]);
                }

                // Server-side filter by bookId when available
                const { data: units } = await cachedLoad(`units:${bookId || 'all'}`, async () => {
                    const unitsQuery = bookId
                        ? query(collection(db, "units"), where("bookId", "==", bookId))
                        : collection(db, "units");
                    const snap = await getDocs(unitsQuery);
                    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
                        .filter(u => !isDraft(u));
                });
                units.sort((a, b) => (a.order || 0) - (b.order || 0));

                if (units.length === 0) {
                    unitsListContainer.innerHTML = '<p class="empty-state">No units have been created for this book yet.</p>';
                    return;
                }

                const sectionMap = [
                    { id: 'vocab', url: 'unit_detail.html' },
                    { id: 'phrasal', url: 'unit_phrasal.html' },
                    { id: 'prep', url: 'unit_prep.html' },
                    { id: 'wordform', url: 'unit_wordform.html' },
                    { id: 'pattern', url: 'unit_pattern.html' },
                    { id: 'wordexp', url: 'unit_wordexp.html' }
                ];

                // One link per unit: the page it opens has tabs for every section
                unitsListContainer.innerHTML = units.map(unit => {
                    const sections = unit.sections || [];
                    // 'lexical' is the legacy unit.sections id (pre-rename)
                    const has = (sec) => sections.includes(sec.id) || (sec.id === 'wordexp' && sections.includes('lexical'));
                    const first = sectionMap.find(has) || sectionMap[0];
                    const learned = getKnownSet(unit.id).size;
                    return `
                        <a class="unit-item reveal" href="${first.url}?id=${encodeURIComponent(unit.id)}">
                            <span class="unit-name">${escapeHtml(unit.title)}</span>
                            ${learned ? `<span class="unit-learned">${learned} learned</span>` : ''}
                            <svg class="unit-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>
                        </a>`;
                }).join('');

                requestAnimationFrame(() => {
                    if (typeof window.initRevealAnimations === 'function') window.initRevealAnimations();
                    else document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
                });
            } catch (e) {
                console.error(e);
                showError(unitsListContainer, 'Could not load units. Please check your connection.', loadUnits);
            }
        };
        loadUnits();
    }

    /* =========================================================
       Unit Detail Page — Vocabulary (+ flashcards, quiz)
       ========================================================= */
    const vocabListContainer = document.getElementById('vocab-list-container');
    if (vocabListContainer) {
        const unitId = new URLSearchParams(window.location.search).get('id');
        if (!unitId) {
            showError(vocabListContainer, 'Unit ID missing from the URL.');
        } else {
                const loadVocab = async () => {
                    showSkeleton(vocabListContainer, 4);
                    try {
                        const { data: vocabs } = await cachedLoad(`vocab:${unitId}`, async () => {
                            const snap = await getDocs(
                                query(collection(db, "vocabularies"), where("unitId", "==", unitId))
                            );
                            return snap.docs.map(d => ({ id: d.id, ...d.data() }))
                                .filter(v => !isDraft(v));
                        });
                        vocabs.sort((a, b) => (a.word || '').localeCompare(b.word || ''));

                    // Expose words to the dictionary popup (double-click lookup)
                    registerLexicon(vocabs);

                    const searchInput = injectSearchBar(vocabListContainer, 'vocab-search-input', 'Search vocabulary…');
                    applyUrlSearchParam(searchInput);

                    // Toolbar: flashcards / quiz / starred filter / progress badge
                    const toolbar = document.createElement('div');
                    toolbar.className = 'vocab-toolbar reveal visible';
                    toolbar.innerHTML = `
                        <div class="vocab-tools-left">
                            <button type="button" id="flashcard-toggle-btn" class="flashcard-toggle-btn">${iconSvg('layers')} Flashcards</button>
                            <button type="button" id="quiz-toggle-btn" class="flashcard-toggle-btn">${iconSvg('help')} Quiz</button>
                            <label class="starred-filter"><input type="checkbox" id="starred-only-checkbox"> &#9733; Starred</label>
                        </div>
                        <div class="vocab-tools-right">
                            <span class="progress-badge-slot" id="progress-badge-${escapeHtml(unitId)}"></span>
                        </div>`;
                    const titleEl = document.querySelector('.vocab-section-title');
                    if (titleEl) {
                        titleEl.style.display = 'flex';
                        titleEl.style.alignItems = 'center';
                        titleEl.style.justifyContent = 'space-between';
                        titleEl.style.gap = '1rem';
                        titleEl.appendChild(toolbar);
                    } else {
                        vocabListContainer.parentNode.insertBefore(toolbar, vocabListContainer);
                    }

                    const renderVocabList = (filteredVocabs, searching) => {
                        if (vocabs.length === 0) {
                            vocabListContainer.innerHTML = '<p class="empty-state">This unit has no vocabulary yet.</p>';
                            return;
                        }
                        if (filteredVocabs.length === 0) {
                            vocabListContainer.innerHTML = searching
                                ? '<p class="empty-state">No results match your search.</p>'
                                : '<p class="empty-state">No starred words in this unit yet.</p>';
                            return;
                        }
                        const marks = allBookmarks();
                        vocabListContainer.innerHTML = filteredVocabs.map(v => {
                            const audioHtml = window.buildCustomAudioPlayer
                                ? window.buildCustomAudioPlayer(v.audio, v.word)
                                : (v.audio
                                    ? `<audio controls preload="none" class="vocab-audio-player"><source src="${escapeHtml(v.audio)}" type="audio/mpeg"></audio>`
                                    : '');
                            const starred = !!marks[v.id];
                            return `
                            <div class="vocab-item reveal">
                                <button type="button" class="bookmark-btn ${starred ? 'active' : ''}" data-id="${escapeHtml(v.id)}"
                                    title="${starred ? 'Remove bookmark' : 'Bookmark this word'}" aria-label="Bookmark this word"
                                    aria-pressed="${starred}">${starred ? '&#9733;' : '&#9734;'}</button>
                                <div class="vocab-left">
                                    <div class="vocab-word-group">
                                        <span class="vocab-word"${v.syllables ? ` data-syllables="${escapeHtml(v.syllables)}" tabindex="0"` : ''}>${window.formatWordWithPos(escapeHtml(v.word))}</span>
                                        <span class="vocab-pos">${window.formatStandalonePos(v.pos)}</span>
                                    </div>
                                    <div class="vocab-audio-group">
                                        <span class="vocab-pronunciation">${escapeHtml(v.pron || '')}</span>
                                        ${audioHtml}
                                    </div>
                                </div>
                                <div class="vocab-right">
                                    <p class="vocab-def">${escapeHtml(v.def || '')}</p>
                                    <p class="vocab-example" data-word="${escapeHtml((v.word || '').replace(/\s*\([^)]*\)\s*$/g, '').trim())}">${escapeHtml(v.example || '')}</p>
                                </div>
                            </div>`;
                        }).join('');
                        vocabListContainer.querySelectorAll('.bookmark-btn').forEach(btn => {
                            btn.addEventListener('click', () => {
                                const id = btn.dataset.id;
                                const item = vocabs.find(x => x.id === id);
                                const nowStarred = !getBookmark(id);
                                if (!nowStarred) setBookmark(id, null);
                                else if (item) setBookmark(id, { word: item.word, def: item.def, example: item.example, pron: item.pron, audio: item.audio || '', syllables: item.syllables || '', unitId });
                                window.announce?.(nowStarred ? `Bookmarked ${item?.word || ''}`.trim() : 'Bookmark removed');
                                if (starredOnly) {
                                    rerender();
                                } else {
                                    btn.classList.toggle('active', nowStarred);
                                    btn.innerHTML = nowStarred ? '&#9733;' : '&#9734;';
                                    btn.setAttribute('aria-pressed', String(nowStarred));
                                    btn.title = nowStarred ? 'Remove bookmark' : 'Bookmark this';
                                }
                            });
                        });

                        requestAnimationFrame(() => {
                            document.querySelectorAll('.vocab-example[data-word]').forEach(el => {
                                window.highlightWordInExample?.(el, el.dataset.word);
                            });
                            window.initRevealAnimations
                                ? window.initRevealAnimations()
                                : document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
                        });
                    };

                    // Starred-only toggle re-renders using the current search term
                    let starredOnly = false;
                    const searchVocab = (list, term) => tieredSearch(list, term, [
                        v => [v.word],
                        v => [v.def, v.example]
                    ]);
                    const rerender = () => {
                        const base = starredOnly ? vocabs.filter(v => getBookmark(v.id)) : vocabs;
                        const term = normalizeSearch(searchInput?.value || '');
                        if (!term) return renderVocabList(base, false);
                        renderVocabList(searchVocab(base, term), true);
                    };

                    document.getElementById('starred-only-checkbox')?.addEventListener('change', (e) => {
                        starredOnly = e.target.checked;
                        rerender();
                    });

                    wireSearch(searchInput, vocabs,
                        (list, searching) => renderVocabList(starredOnly ? list.filter(v => getBookmark(v.id)) : list, searching),
                        searchVocab);

                    // Initial render happens inside wireSearch (honours ?q=)

                    // Flashcard overlay + quiz overlay (injected once)
                    if (!document.getElementById('flashcard-overlay')) {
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
                    }
                    if (window.initFlashcard) window.initFlashcard(vocabs, unitId);
                    window.renderProgressBadge?.(unitId, vocabs.length, vocabs.map(v => v.id));

                    if (window.initQuiz) window.initQuiz(vocabs);
                } catch (e) {
                    console.error(e);
                    showError(vocabListContainer, 'Could not load vocabulary. Please check your connection.', loadVocab);
                }
            };
            loadVocab();
        }
    }

    /* Generic renderer for the five sibling unit pages */
    setupSimpleList({
        containerId: 'phrasal-list-container',
        collectionName: 'phrasal_verbs',
        searchInputId: 'phrasal-search-input',
        placeholder: 'Search phrasal verbs…',
        emptyMsg: 'This unit has no phrasal verbs yet.',
        sortKey: 'word',
        toCard: (p, unitId) => ({
            id: p.id, word: p.word, def: p.def, example: p.example,
            pron: p.pron || '', audio: p.audio || '', unitId, src: 'phrasal'
        }),
        renderItem: p => {
            const audioHtml = window.buildCustomAudioPlayer
                ? `<div class="vocab-audio-group">${window.buildCustomAudioPlayer(p.audio, p.word)}</div>`
                : '';
            return `
            <div class="phrasal-item reveal">
                ${bmStarHtml(p, 'phrasal', p.id)}
                <div class="phrasal-left">
                    <div class="phrasal-word">${escapeHtml(p.word || '')}</div>
                    <div class="phrasal-pron">${escapeHtml(p.pron || '')}</div>
                    ${audioHtml}
                </div>
                <div class="phrasal-right">
                    <p class="phrasal-def">${escapeHtml(p.def || '')}</p>
                    <p class="phrasal-example">${escapeHtml(p.example || '')}</p>
                </div>
            </div>`;
        }
    });

    setupSimpleList({
        containerId: 'prep-list-container',
        collectionName: 'prep_phrases',
        searchInputId: 'prep-search-input',
        placeholder: 'Search prepositional phrases…',
        emptyMsg: 'This unit has no prepositional phrases yet.',
        sortKey: 'word',
        toCard: (p, unitId) => ({
            id: p.id, word: p.word, def: p.def, example: p.example,
            pron: '', audio: '', unitId, src: 'prep'
        }),
        renderItem: p => `
            <div class="phrasal-item reveal">
                ${bmStarHtml(p, 'prep', p.id)}
                <div class="phrasal-left">
                    <div class="phrasal-word">${escapeHtml(p.word || '')}</div>
                </div>
                <div class="phrasal-right">
                    <p class="phrasal-def">${escapeHtml(p.def || '')}</p>
                    <p class="phrasal-example">${escapeHtml(p.example || '')}</p>
                </div>
            </div>`
    });

    setupWfList();

    setupPatternList();

    setupWordexpList();

    /* ---------------- Section implementations ---------------- */

    function setupSimpleList(cfg) {
        const container = document.getElementById(cfg.containerId);
        if (!container) return;
        wireBmStars(container);
        const unitId = new URLSearchParams(window.location.search).get('id');
        if (!unitId) {
            showError(container, 'Unit ID missing from the URL.');
            return;
        }

        const load = async () => {
            showSkeleton(container, 3);
            try {
                const { data: items } = await cachedLoad(`${cfg.collectionName}:${unitId}`, async () => {
                    const snap = await getDocs(query(collection(db, cfg.collectionName), where("unitId", "==", unitId)));
                    return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !isDraft(x));
                });
                items.sort((a, b) => (a[cfg.sortKey] || '').localeCompare(b[cfg.sortKey] || ''));
                registerLexicon(items);

                const searchInput = injectSearchBar(container, cfg.searchInputId, cfg.placeholder);
                applyUrlSearchParam(searchInput);

                const render = (list, searching) => {
                    if (items.length === 0) {
                        container.innerHTML = `<p class="empty-state">${cfg.emptyMsg}</p>`;
                        return;
                    }
                    if (list.length === 0) {
                        container.innerHTML = '<p class="empty-state">No results match your search.</p>';
                        return;
                    }
                    container.innerHTML = list.map(cfg.renderItem).join('');
                    requestAnimationFrame(() => {
                        window.initRevealAnimations
                            ? window.initRevealAnimations()
                            : document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
                    });
                };

                wireSearch(searchInput, items, render,
                    (list, term) => tieredSearch(list, term, [
                        item => [item.word],
                        item => [item.def, item.example]
                    ]));

                if (cfg.toCard) {
                    const cards = items.map(it => cfg.toCard(it, unitId)).filter(c => c.word && c.def);
                    setupStudyTools(container, unitId, cards);
                }

            } catch (e) {
                console.error(e);
                showError(container, 'Could not load data. Please check your connection.', load);
            }
        };
        load();
    }

    function setupWfList() {
        const container = document.getElementById('wordform-list-container');
        if (!container) return;
        wireBmStars(container);
        const unitId = new URLSearchParams(window.location.search).get('id');
        if (!unitId) {
            showError(container, 'Unit ID missing from the URL.');
            return;
        }

        const load = async () => {
            showSkeleton(container, 3);
            try {
                const { data: wordforms } = await cachedLoad(`word_formations:${unitId}`, async () => {
                    const snap = await getDocs(query(collection(db, "word_formations"), where("unitId", "==", unitId)));
                    return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !isDraft(x));
                });
                wordforms.sort((a, b) => (a.rootWord || '').localeCompare(b.rootWord || ''));

                // Expose every derived form to the dictionary popup (B7).
                // Strip bare POS suffixes ("action n" -> "action") so
                // double-click lookups on the base word match.
                registerLexicon(wordforms.flatMap(w =>
                    (w.forms || []).map(f => ({
                        word: String(f.title || '').replace(/\s+\b(v|n|adj|adv|prep|conj|pron|det)\b\.?\s*$/i, '').trim(),
                        def: f.definitions
                    }))));

                const searchInput = injectSearchBar(container, 'wf-search-input', 'Search root words…');
                applyUrlSearchParam(searchInput);

                const render = (list, searching) => {
                    if (wordforms.length === 0) {
                        container.innerHTML = '<p class="empty-state">This unit has no word formations yet.</p>';
                        return;
                    }
                    if (list.length === 0) {
                        container.innerHTML = '<p class="empty-state">No results match your search.</p>';
                        return;
                    }
                    container.innerHTML = list.map(w => {
                        const formatPos = (text) => {
                            if (!text) return '';
                            return String(text).replace(/\s*\(?\b(v|n|adj|adv|prep|conj|pron|det)\b\)?/gi, (match, p1) =>
                                ` <span class="vocab-pos">( ${p1.toLowerCase()} )</span>`);
                        };

                        let overviewsHtml = '';
                        if (w.overviews && w.overviews.length > 0) {
                            overviewsHtml = w.overviews.map(o => `
                                <div class="wf-overview-row">
                                    <span class="wf-pos"><span class="vocab-pos">${window.formatStandalonePos(o.pos)}</span></span>
                                    <span class="wf-words">${escapeHtml(o.words)}</span>
                                </div>`).join('');
                        }

                        let formsHtml = '';
                        if (w.forms && w.forms.length > 0) {
                            formsHtml = w.forms.map((f, i) => {
                                let audiosHtml = '';
                                if (f.audios && f.audios.length > 0) {
                                    audiosHtml = f.audios.map(a => {
                                        const audioHtml = window.buildCustomAudioPlayer
                                            ? window.buildCustomAudioPlayer(a.url, f.title || '')
                                            : (a.url ? `<audio controls preload="none" src="${escapeHtml(a.url)}"></audio>` : '');
                                        return `
                                            <div class="vocab-audio-group">
                                                <span class="vocab-pronunciation">${escapeHtml(a.pron || '')}</span>
                                                ${audioHtml}
                                            </div>`;
                                    }).join('');
                                }

                                const defsHtml = f.definitions ? f.definitions.split('\n').map(line => `<p class="wf-def-line">${escapeHtml(line)}</p>`).join('') : '';
                                const examplesHtml = f.examples ? f.examples.split('\n').map(line => `<p class="wf-example-line">${escapeHtml(line)}</p>`).join('') : '';

                                return `
                                    <div class="wf-form-block">
                                        <div class="wf-form-left">
                                            <div class="wf-form-title-row">
                                                <h4 class="wf-form-title"${f.syllables ? ` data-syllables="${escapeHtml(f.syllables)}" tabindex="0"` : ''}>${formatPos(escapeHtml(f.title))}</h4>
                                                ${bmStarHtml({
                                                    word: String(f.title || '').replace(/\s+\b(v|n|adj|adv|prep|conj|pron|det)\b\.?\s*$/i, ' ($1)'),
                                                    def: f.definitions || '',
                                                    example: (f.examples || '').split('\n')[0] || '',
                                                    pron: (f.audios || [])[0]?.pron || '',
                                                    syllables: f.syllables || '',
                                                    unitId: w.unitId || unitId
                                                }, 'wordform', `${w.id}#${i}`)}
                                            </div>
                                            ${audiosHtml}
                                        </div>
                                        <div class="wf-form-right">
                                            <div class="wf-form-defs">${defsHtml}</div>
                                            <div class="wf-form-examples">${examplesHtml}</div>
                                        </div>
                                    </div>`;
                            }).join('');
                        }

                        return `
                            <div class="wf-item reveal">
                                <div class="wf-main">
                                    <div class="wf-root">${escapeHtml(w.rootWord || '')}</div>
                                    <div class="wf-overview-list">${overviewsHtml}</div>
                                </div>
                                <button type="button" class="wf-toggle" data-wf-toggle aria-expanded="false">${wfToggleLabel(true)}</button>
                                <div class="wf-forms collapsed">${formsHtml}</div>
                            </div>`;
                    }).join('');
                    requestAnimationFrame(() => {
                        window.initRevealAnimations
                            ? window.initRevealAnimations()
                            : document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
                    });
                };

                wireSearch(searchInput, wordforms, render,
                    (list, term) => tieredSearch(list, term, [
                        w => [
                            w.rootWord,
                            ...(w.overviews || []).map(o => o.words),
                            ...(w.forms || []).map(f => f.title)
                        ],
                        w => (w.forms || []).flatMap(f => [f.definitions, f.examples])
                    ]));

                // Flashcards/quiz over every derived form (flattened sub-rows).
                // Form titles are stored as "action n" — normalise to the
                // site-wide "action (n)" convention so stripPos() works.
                const cards = [];
                wordforms.forEach(w => {
                    (w.forms || []).forEach((f, i) => {
                        if (!f.title || !f.definitions) return;
                        const a0 = (f.audios || [])[0] || {};
                        cards.push({
                            id: `${w.id}#${i}`,
                            word: String(f.title).replace(/\s+\b(v|n|adj|adv|prep|conj|pron|det)\b\.?\s*$/i, ' ($1)'),
                            def: f.definitions,
                            example: (f.examples || '').split('\n')[0] || '',
                            pron: a0.pron || '',
                            audio: a0.url || '',
                            unitId,
                            src: 'wordform'
                        });
                    });
                });
                setupStudyTools(container, unitId, cards);

            } catch (e) {
                console.error(e);
                showError(container, 'Could not load data. Please check your connection.', load);
            }
        };
        load();
    }

    function setupPatternList() {
        const container = document.getElementById('pattern-list-container');
        if (!container) return;
        wireBmStars(container);
        const unitId = new URLSearchParams(window.location.search).get('id');
        if (!unitId) {
            showError(container, 'Unit ID missing from the URL.');
            return;
        }

        const load = async () => {
            showSkeleton(container, 3);
            try {
                const { data: patterns } = await cachedLoad(`word_patterns:${unitId}`, async () => {
                    const snap = await getDocs(query(collection(db, "word_patterns"), where("unitId", "==", unitId)));
                    return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !isDraft(x));
                });
                patterns.sort((a, b) => (a.word || '').localeCompare(b.word || ''));

                registerLexicon(patterns);

                const searchInput = injectSearchBar(container, 'pattern-search-input', 'Search word patterns…');
                applyUrlSearchParam(searchInput);

                const render = (list, searching) => {
                    if (patterns.length === 0) {
                        container.innerHTML = '<p class="empty-state">This unit has no word patterns yet.</p>';
                        return;
                    }
                    if (list.length === 0) {
                        container.innerHTML = '<p class="empty-state">No results match your search.</p>';
                        return;
                    }
                    container.innerHTML = list.map(p => {

                        return `
                        <div class="phrasal-item reveal">
                            ${bmStarHtml({ ...p, unitId: p.unitId || unitId }, 'pattern', p.id)}
                            <div class="phrasal-left pattern-left" style="flex-direction: column; align-items: flex-start;">
                                <div class="vocab-word-group">
                                    <span class="phrasal-word">${window.formatWordWithPos(escapeHtml(p.word))}</span>
                                    <span class="vocab-pos">${window.formatStandalonePos(p.pos)}</span>
                                </div>
                                <div style="font-size: 1.3rem; color: var(--text-primary); font-weight: normal; font-style: italic;">${escapeHtml(p.pattern || '').replace(/\n/g, '<br>')}</div>
                            </div>
                            <div class="phrasal-right">
                                <p class="phrasal-def">${escapeHtml(p.def || '')}</p>
                                <p class="phrasal-example">${escapeHtml(p.example || '')}</p>
                            </div>
                        </div>`;
                    }).join('');
                    requestAnimationFrame(() => {
                        window.initRevealAnimations
                            ? window.initRevealAnimations()
                            : document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
                    });
                };

                wireSearch(searchInput, patterns, render,
                    (list, term) => tieredSearch(list, term, [
                        p => [p.word, p.pattern],
                        p => [p.def, p.example]
                    ]));

                const cards = patterns.map(p => ({
                    id: p.id,
                    word: p.word,
                    def: p.pattern ? `${p.pattern} — ${p.def || ''}` : (p.def || ''),
                    example: p.example || '',
                    pron: '',
                    audio: '',
                    unitId,
                    src: 'pattern'
                })).filter(c => c.word && c.def);
                setupStudyTools(container, unitId, cards);

            } catch (e) {
                console.error(e);
                showError(container, 'Could not load data. Please check your connection.', load);
            }
        };
        load();
    }

    function setupWordexpList() {
        const container = document.getElementById('wordexp-list-container');
        if (!container) return;
        wireBmStars(container);
        const unitId = new URLSearchParams(window.location.search).get('id');
        if (!unitId) {
            showError(container, 'Unit ID missing from the URL.');
            return;
        }

        const load = async () => {
            showSkeleton(container, 3);
            try {
                const { data: lexicals } = await cachedLoad(`word_expansions:${unitId}`, async () => {
                    let docs = [];
                    try {
                        const snap = await getDocs(query(collection(db, "word_expansions"), where("unitId", "==", unitId)));
                        docs = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !isDraft(x));
                    } catch (e) {
                        // New rules not deployed yet (or offline) — degrade to
                        // legacy read so the page keeps working pre-migration.
                        console.warn('[wordexp] primary read failed:', e?.code || e);
                    }
                    if (docs.length === 0) {
                        // Legacy fallback — data still living in lexical_expansions
                        // (removed once the admin data migration has run).
                        try {
                            const legacy = await getDocs(query(collection(db, "lexical_expansions"), where("unitId", "==", unitId)));
                            docs = legacy.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !isDraft(x));
                        } catch { /* legacy collection may not exist anymore */ }
                    }
                    return docs;
                });

                // Expose every expansion word to the dictionary popup (B7)
                registerLexicon(lexicals.flatMap(l => l.words || []));

                const searchInput = injectSearchBar(container, 'wordexp-search-input', 'Search word expansions…');
                applyUrlSearchParam(searchInput);

                const render = (list, searching) => {
                    if (lexicals.length === 0) {
                        container.innerHTML = '<p class="empty-state">This unit has no word expansion yet.</p>';
                        return;
                    }
                    if (list.length === 0) {
                        container.innerHTML = '<p class="empty-state">No results match your search.</p>';
                        return;
                    }
                    container.innerHTML = list.map(lex => {
                        const alignLeft = ['left', 'right', 'center'].includes(lex.alignLeft) ? lex.alignLeft : 'left';
                        const alignRight = ['left', 'right', 'center'].includes(lex.alignRight) ? lex.alignRight : 'left';
                        const textLeftHtml = lex.textLeft ? `<div style="flex: 1; white-space: pre-wrap; font-family: inherit; font-size: 1.6rem; text-align: ${alignLeft};">${escapeHtml(lex.textLeft)}</div>` : '';
                        const textRightHtml = lex.textRight ? `<div style="flex: 1; white-space: pre-wrap; font-family: inherit; font-size: 1.6rem; text-align: ${alignRight};">${escapeHtml(lex.textRight)}</div>` : '';

                        const topSectionHtml = (textLeftHtml || textRightHtml) ? `
                            <div class="lex-top-section">
                                ${textLeftHtml}
                                ${textRightHtml}
                            </div>` : '';

                        let wordsHtml = '';
                        if (lex.words && lex.words.length > 0) {
                            wordsHtml = lex.words.map((w, i) => {
                                const audioHtml = window.buildCustomAudioPlayer
                                    ? window.buildCustomAudioPlayer(w.audio, w.word)
                                    : (w.audio
                                        ? `<audio controls preload="none" class="vocab-audio-player"><source src="${escapeHtml(w.audio)}" type="audio/mpeg"></audio>`
                                        : '');
                                return `
                                <div class="vocab-item reveal">
                                    ${bmStarHtml({ ...w, unitId: lex.unitId || unitId }, 'wordexp', `${lex.id}#${i}`)}
                                    <div class="vocab-left">
                                        <div class="vocab-word-group">
                                            <span class="vocab-word">${window.formatWordWithPos(escapeHtml(w.word))}</span>
                                            <span class="vocab-pos">${window.formatStandalonePos(w.pos)}</span>
                                        </div>
                                        <div class="vocab-audio-group" style="margin-top: 0.5rem;">
                                            <span class="vocab-pronunciation" style="white-space: pre-wrap; line-height: 1.6; font-style: italic; font-weight: normal;">${escapeHtml(w.pron || '')}</span>
                                            ${audioHtml}
                                        </div>
                                    </div>
                                    <div class="vocab-right">
                                        <p class="vocab-def">${escapeHtml(w.def || '')}</p>
                                        <p class="vocab-example">${escapeHtml(w.example || '')}</p>
                                    </div>
                                </div>`;
                            }).join('');
                        }

                        return `
                            <div class="wf-item reveal" style="margin-bottom: 3rem; width: 100%;">
                                ${topSectionHtml}
                                <button type="button" class="wf-toggle" data-wf-toggle aria-expanded="false">${wfToggleLabel(true)}</button>
                                <div class="wf-forms collapsed">
                                    <div style="display: flex; flex-direction: column; gap: 3rem; width: 100%;">
                                        ${wordsHtml}
                                    </div>
                                </div>
                            </div>`;
                    }).join('');
                    requestAnimationFrame(() => {
                        window.initRevealAnimations
                            ? window.initRevealAnimations()
                            : document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
                    });
                };

                if (!searchInput) render(lexicals, false);
                if (searchInput) {
                    const runSearch = () => {
                        const raw = searchInput.value.trim();
                        syncUrlSearchParam(raw.toLowerCase());
                        const term = normalizeSearch(raw);
                        if (!term) return render(lexicals, false);

                        const ranked = [];
                        lexicals.forEach(lex => {
                            let wordScore = 0, otherScore = 0;
                            const texts = [normalizeSearch(lex.textLeft), normalizeSearch(lex.textRight)];
                            (lex.words || []).forEach(w => {
                                const word = normalizeSearch(w.word).replace(/\(.*?\)/g, '').trim();
                                if (word.startsWith(term)) wordScore = Math.max(wordScore, 100);
                                else if (word.includes(term)) wordScore = Math.max(wordScore, 80);
                                if (texts.some(t => t.includes(term))) otherScore = Math.max(otherScore, 60);
                                else if (normalizeSearch(w.def).includes(term) || normalizeSearch(w.pron).includes(term)) otherScore = Math.max(otherScore, 40);
                            });
                            if (!otherScore && texts.some(t => t.includes(term))) otherScore = 60;
                            const score = wordScore || otherScore;
                            if (score) ranked.push({ score, wordHit: wordScore > 0, lex });
                        });

                        // Word matches take priority: when any entry matched on
                        // its word, hide entries that only matched in text/def.
                        const wordHits = ranked.filter(r => r.wordHit);
                        const finalList = (wordHits.length ? wordHits : ranked)
                            .sort((a, b) => b.score - a.score);
                        render(finalList.map(r => r.lex), true);
                    };
                    searchInput.addEventListener('input', runSearch);
                    // Always render once on load (honours any ?q= URL parameter)
                    runSearch();
                }

                // Flashcards/quiz over every expansion word (flattened sub-rows)
                const cards = [];
                lexicals.forEach(lex => {
                    (lex.words || []).forEach((w, i) => {
                        if (!w.word || !w.def) return;
                        cards.push({
                            id: `${lex.id}#${i}`,
                            word: w.word,
                            def: w.def,
                            example: w.example || '',
                            pron: w.pron || '',
                            audio: w.audio || '',
                            unitId,
                            src: 'wordexp'
                        });
                    });
                });
                setupStudyTools(container, unitId, cards);
            } catch (e) {
                console.error(e);
                showError(container, 'Could not load data. Please check your connection.', load);
            }
        };
        load();
    }
});
