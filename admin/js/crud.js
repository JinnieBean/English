import { collection, addDoc, updateDoc, doc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { adminDb as db } from './admin-firebase.js';
import { escapeHtml, friendlyError, applyAudioVersion, debounce } from '../../assets/js/utils.js';
import { autofillWord, parseLongmanHtml, longmanUrlFor, slugFromLongmanInput } from '../../assets/js/longman.js';
import { hooks, openModal, onSubmit, stampCreate, stampUpdate, isDuplicate, dupToast, performDelete, assetUrl, publicUrlFor, enableDragReorder, confirmDialog, logAudit } from './common.js';
import {
    booksData, unitsData, vocabData, phrasalData, prepData, wordformData, patternData, wordexpData,
    applyPagination, resetPage,
    rememberUnitSelection, applySavedUnitSelect, sessionState
} from './data.js';

/* Update the "<n>" badge next to a section title (hidden when zero/empty). */
function setCountBadge(id, n) {
    const el = document.getElementById(id);
    if (el) el.textContent = n > 0 ? String(n) : '';
}

/* =========================================================
   BOOKS
   ========================================================= */
const bookModal = document.getElementById('book-modal');
const bookForm = document.getElementById('book-form');

document.getElementById('add-book-btn').addEventListener('click', () => {
    document.getElementById('book-id').value = '';
    bookForm.reset();
    document.getElementById('book-status').value = 'published';
    document.getElementById('book-order').value = booksData.length > 0 ? Math.max(...booksData.map(b => b.order || 0)) + 1 : 1;
    updateBookPreview();
    document.getElementById('book-modal-title').innerText = 'Add New Book';
    openModal(bookModal);
});

// Cover image preview
function updateBookPreview() {
    const preview = document.getElementById('book-image-preview');
    const urlInput = document.getElementById('book-image');
    if (preview && urlInput) preview.src = assetUrl(urlInput.value.trim());
}
document.getElementById('book-image')?.addEventListener('input', updateBookPreview);
document.getElementById('book-image')?.addEventListener('change', updateBookPreview);

onSubmit(bookForm, async () => {
    const id = document.getElementById('book-id').value;
    const bookData = {
        title: document.getElementById('book-title').value.trim(),
        subtitle: document.getElementById('book-subtitle').value.trim(),
        desc: document.getElementById('book-desc').value.trim(),
        image: document.getElementById('book-image').value.trim(),
        order: parseInt(document.getElementById('book-order').value) || 1,
        status: document.getElementById('book-status').value
    };
    if (!bookData.title) { window.showToast('Book title is required.', 'error'); return; }
    if (isDuplicate(booksData, b => (b.title || '').toLowerCase() === bookData.title.toLowerCase(), id)) {
        dupToast('book'); return;
    }

    if (id) {
        await updateDoc(doc(db, "books", id), stampUpdate(bookData));
    } else {
        await addDoc(collection(db, "books"), stampCreate(bookData));
    }
    await logAudit(id ? 'update' : 'create', 'books', id, bookData.title);
    window.closeModalOverlay(bookModal);
    await hooks.reload(id ? "books" : null);
    window.showToast('Saved!', 'success');
});

export function renderBooks() {
    const list = document.getElementById('books-list');
    if (!list) return;
    const searchTerm = document.getElementById('search-book')?.value.toLowerCase() || '';

    const filtered = booksData.filter(b => (b.title || '').toLowerCase().includes(searchTerm));
    filtered.sort((a, b) => (a.order || 0) - (b.order || 0));
    setCountBadge('count-books', filtered.length);

    if (!filtered.length) {
        list.innerHTML = `<tr><td colspan="5" class="empty-row">No books found.</td></tr>`;
        return;
    }

    list.innerHTML = filtered.map(b => `
        <tr draggable="true" data-id="${b.id}">
            <td class="col-check"><input type="checkbox" class="bulk-check" data-tab="books" data-id="${b.id}"></td>
            <td data-inline="1" data-tab="books" data-id="${b.id}" data-field="order">${b.order || 0}</td>
            <td><img src="${escapeHtml(assetUrl(b.image))}" alt="" loading="lazy" decoding="async" style="height: 40px; border-radius: 4px;" onerror="this.style.visibility='hidden'"></td>
            <td data-inline="1" data-tab="books" data-id="${b.id}" data-field="title"><strong>${escapeHtml(b.title)}</strong> ${b.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}${b.subtitle ? `<br><small>${escapeHtml(b.subtitle)}</small>` : ''}</td>
            <td>
                ${viewBtn('books', b)}
                <button class="btn-secondary btn-small" onclick="editBook('${b.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                <button class="btn-secondary btn-small" onclick="duplicateBook('${b.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                <button class="btn-danger btn-small" onclick="deleteBook('${b.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
            </td>
        </tr>
    `).join('');
}

window.editBook = (id) => {
    const b = booksData.find(x => x.id === id);
    if (b) {
        document.getElementById('book-id').value = b.id;
        document.getElementById('book-title').value = b.title || '';
        document.getElementById('book-subtitle').value = b.subtitle || '';
        document.getElementById('book-desc').value = b.desc || '';
        document.getElementById('book-image').value = b.image || 'assets/images/book_cover.webp';
        document.getElementById('book-order').value = b.order || 1;
        document.getElementById('book-status').value = b.status || 'published';
        updateBookPreview();
        document.getElementById('book-modal-title').innerText = 'Edit Book';
        openModal(bookModal);
    }
};

window.duplicateBook = async (id) => {
    const b = booksData.find(x => x.id === id);
    if (!b) return;
    const { id: _omit, createdAt: _c, updatedAt: _u, ...rest } = b;
    rest.title = (b.title || 'Untitled') + ' (copy)';
    try {
        const ref = await addDoc(collection(db, "books"), stampCreate(rest));
        await logAudit('duplicate', 'books', ref.id, rest.title);
        await hooks.reload("books");
        window.showToast('Book duplicated.', 'success');
    } catch (err) {
        console.error(err);
        window.showToast(friendlyError(err), 'error');
    }
};

window.deleteBook = async (id) => {
    const count = unitsData.filter(u => u.bookId === id).length;
    const warning = count > 0
        ? `${count} unit${count > 1 ? 's' : ''} still belong${count > 1 ? '' : 's'} to this book and will be orphaned.`
        : '';
    await performDelete("books", id, 'book', warning);
};

document.getElementById('search-book')?.addEventListener('input', debounce(renderBooks));

/* =========================================================
   UNITS
   ========================================================= */
const unitModal = document.getElementById('unit-modal');
const unitForm = document.getElementById('unit-form');


document.getElementById('add-unit-btn').addEventListener('click', () => {
    document.getElementById('unit-id').value = '';
    unitForm.reset();
    if (sessionState.lastSelectedBookId) document.getElementById('unit-book').value = sessionState.lastSelectedBookId;
    document.getElementById('unit-status').value = 'published';
    document.getElementById('unit-order').value = unitsData.length > 0 ? Math.max(...unitsData.map(u => u.order || 0)) + 1 : 1;
    document.getElementById('unit-modal-title').innerText = 'Add New Unit';
    openModal(unitModal);
});

onSubmit(unitForm, async () => {
    const id = document.getElementById('unit-id').value;
    const bookId = document.getElementById('unit-book').value;
    const title = document.getElementById('unit-title').value.trim();
    const order = parseInt(document.getElementById('unit-order').value);

    const sectionCheckboxes = document.querySelectorAll('input[name="unit-section"]:checked');
    const sections = Array.from(sectionCheckboxes).map(cb => cb.value);

    sessionState.lastSelectedBookId = bookId;

    const unitData = { bookId, title, order, sections, status: document.getElementById('unit-status').value };
    if (!title) { window.showToast('Unit title is required.', 'error'); return; }
    if (!bookId) { window.showToast('Please select a book.', 'error'); return; }
    if (isDuplicate(unitsData, u => u.bookId === bookId && (u.title || '').toLowerCase() === title.toLowerCase(), id)) {
        dupToast('unit'); return;
    }

    if (id) {
        await updateDoc(doc(db, "units", id), stampUpdate(unitData));
    } else {
        await addDoc(collection(db, "units"), stampCreate(unitData));
    }
    await logAudit(id ? 'update' : 'create', 'units', id, title);
    window.closeModalOverlay(unitModal);
    await hooks.reload("units");
    window.showToast('Saved!', 'success');
});

document.getElementById('search-unit')?.addEventListener('input', debounce(renderUnits));
document.getElementById('sort-unit')?.addEventListener('change', renderUnits);
document.getElementById('filter-unit-book')?.addEventListener('change', renderUnits);

export function renderUnits() {
    const list = document.getElementById('units-list');
    if (!list) return;
    const searchQuery = document.getElementById('search-unit')?.value.toLowerCase() || '';
    const sortValue = document.getElementById('sort-unit')?.value || 'default';
    const bookFilter = document.getElementById('filter-unit-book')?.value || 'all';

    let filteredData = unitsData.filter(u => (u.title || '').toLowerCase().includes(searchQuery));
    if (bookFilter !== 'all') {
        filteredData = filteredData.filter(u => u.bookId === bookFilter);
    }

    if (sortValue === 'az') filteredData.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    else if (sortValue === 'za') filteredData.sort((a, b) => (b.title || '').localeCompare(a.title || ''));
    else filteredData.sort((a, b) => (a.order || 0) - (b.order || 0));
    setCountBadge('count-units', filteredData.length);

    if (!filteredData.length) {
        list.innerHTML = `<tr><td colspan="5" class="empty-row">No units found.</td></tr>`;
        return;
    }

    list.innerHTML = filteredData.map(unit => {
        const book = booksData.find(b => b.id === unit.bookId);
        return `
            <tr draggable="true" data-id="${unit.id}">
                <td class="col-check"><input type="checkbox" class="bulk-check" data-tab="units" data-id="${unit.id}"></td>
                <td data-inline="1" data-tab="units" data-id="${unit.id}" data-field="order">${unit.order || 0}</td>
                <td>${book ? escapeHtml(book.title) : '<em>No Book</em>'}</td>
                <td data-inline="1" data-tab="units" data-id="${unit.id}" data-field="title"><strong>${escapeHtml(unit.title)}</strong> ${unit.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}</td>
                <td>
                    ${viewBtn('units', unit)}
                    <button class="btn-secondary btn-small" onclick="editUnit('${unit.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicateUnit('${unit.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deleteUnit('${unit.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}

window.editUnit = (id) => {
    const unit = unitsData.find(u => u.id === id);
    if (unit) {
        document.getElementById('unit-id').value = unit.id;
        document.getElementById('unit-book').value = unit.bookId || '';
        document.getElementById('unit-title').value = unit.title || '';
        document.getElementById('unit-order').value = unit.order || 1;
        document.getElementById('unit-status').value = unit.status || 'published';

        document.querySelectorAll('input[name="unit-section"]').forEach(cb => cb.checked = false);
        if (unit.sections) {
            unit.sections.forEach(sec => {
                // 'lexical' is the legacy sections id (pre-rename) -> 'wordexp'
                const name = sec === 'lexical' ? 'wordexp' : sec;
                const cb = document.querySelector(`input[name="unit-section"][value="${name}"]`);
                if (cb) cb.checked = true;
            });
        }

        document.getElementById('unit-modal-title').innerText = 'Edit Unit';
        openModal(unitModal);
    }
};

window.duplicateUnit = async (id) => {
    const u = unitsData.find(x => x.id === id);
    if (!u) return;
    const { id: _omit, createdAt: _c, updatedAt: _u, ...rest } = u;
    rest.title = (u.title || 'Unit') + ' (copy)';
    try {
        await addDoc(collection(db, "units"), stampCreate(rest));
        await hooks.reload("units");
        window.showToast('Unit duplicated.', 'success');
    } catch (err) {
        console.error(err);
        window.showToast(friendlyError(err), 'error');
    }
};

window.deleteUnit = async (id) => {
    const children =
        vocabData.filter(v => v.unitId === id).length +
        phrasalData.filter(v => v.unitId === id).length +
        prepData.filter(v => v.unitId === id).length +
        wordformData.filter(v => v.unitId === id).length +
        patternData.filter(v => v.unitId === id).length +
        wordexpData.filter(v => v.unitId === id).length;
    const warning = children > 0
        ? `${children} linked record${children > 1 ? 's' : ''} (vocabulary, phrases…) will be orphaned.`
        : '';
    await performDelete("units", id, 'unit', warning);
};


/* =========================================================
   VOCABULARY
   ========================================================= */
const vocabModal = document.getElementById('vocab-modal');
const vocabForm = document.getElementById('vocab-form');

document.getElementById('add-vocab-btn').addEventListener('click', () => {
    document.getElementById('vocab-id').value = '';
    vocabForm.reset();
    const st = document.getElementById('vocab-longman-status');
    if (st) st.textContent = '';
    document.getElementById('vocab-longman-manual')?.setAttribute('hidden', '');
    applySavedUnitSelect(document.getElementById('vocab-unit-id'), 'vocab');
    document.getElementById('vocab-status').value = 'published';
    document.getElementById('vocab-modal-title').innerText = 'Add New Vocabulary';
    openModal(vocabModal);
});

onSubmit(vocabForm, async () => {
    const id = document.getElementById('vocab-id').value;
    const newVocab = {
        unitId: document.getElementById('vocab-unit-id').value,
        word: document.getElementById('vocab-word').value.trim(),
        pos: document.getElementById('vocab-pos').value.trim(),
        pron: document.getElementById('vocab-pron').value.trim(),
        syllables: document.getElementById('vocab-syllables').value.trim(),
        audio: document.getElementById('vocab-audio').value.trim(),
        def: document.getElementById('vocab-def').value.trim(),
        example: document.getElementById('vocab-example').value.trim(),
        status: document.getElementById('vocab-status').value
    };

    rememberUnitSelection('vocab', newVocab.unitId);
    if (!newVocab.word) { window.showToast('Word is required.', 'error'); return; }
    if (!newVocab.unitId) { window.showToast('Please select a unit.', 'error'); return; }

    if (id) {
        await updateDoc(doc(db, "vocabularies", id), stampUpdate(newVocab));
    } else {
        await addDoc(collection(db, "vocabularies"), stampCreate(newVocab));
    }
    await logAudit(id ? 'update' : 'create', 'vocabularies', id, newVocab.word);
    window.closeModalOverlay(vocabModal);
    await hooks.reload("vocabularies");
    window.showToast('Saved!', 'success');
});

// Audio test-play button (plays with the current Longman version applied,
// exactly like the study site will)
function wireAudioTest(btnId, inputId) {
    document.getElementById(btnId)?.addEventListener('click', () => {
        const raw = document.getElementById(inputId).value.trim();
        if (!raw) { window.showToast('Enter an audio URL first.', 'info'); return; }
        const url = applyAudioVersion(raw);
        const audio = new Audio(url);
        audio.play().catch(() => window.showToast('Could not play this audio URL.', 'error'));
    });
}
wireAudioTest('vocab-audio-test', 'vocab-audio');
wireAudioTest('phrasal-audio-test', 'phrasal-audio');

// Longman autofill for the vocabulary form. Paste a Longman link + Get:
// the slug is extracted, the Word field is filled from it, and audio
// (Longman file only), pronunciation and syllables are fetched in parallel.
// Only empty fields are overwritten, except `syllables` which refreshes.
/** Fill a word input from a Longman slug (carry-on -> "carry on").
 *  Keeps the user's text when it already matches (preserves "(v)" suffixes). */
function fillWordFromSlug(input, slug) {
    if (!input || !slug) return;
    const display = slug.replace(/-/g, ' ');
    const cur = input.value.trim();
    if (!cur) { input.value = display; return; }
    if (slugFromLongmanInput(cur) === slug) return;
    input.value = display;
}
document.getElementById('vocab-longman-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('vocab-longman-btn');
    const statusEl = document.getElementById('vocab-longman-status');
    // Pasted Longman link takes precedence; otherwise use the Word field.
    const pasted = document.getElementById('vocab-longman-link')?.value.trim() || '';
    const word = document.getElementById('vocab-word').value.trim();
    const target = pasted || word;
    if (!target) {
        window.showToast('Paste a Longman link or enter the word first.', 'info');
        return;
    }
    const slug = slugFromLongmanInput(target);
    if (!slug) {
        window.showToast('That link does not look like a Longman dictionary URL.', 'error');
        return;
    }
    if (pasted) fillWordFromSlug(document.getElementById('vocab-word'), slug);
    const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };
    btn.disabled = true;
    const origLabel = btn.innerHTML;
    btn.innerHTML = '<i aria-hidden="true" class="fas fa-spinner fa-spin"></i> Fetching…';
    setStatus(`Fetching "${slug}"…`);
    try {
        const found = await autofillWord(slug, setStatus);
        const pronInput = document.getElementById('vocab-pron');
        const sylInput = document.getElementById('vocab-syllables');
        const audioInput = document.getElementById('vocab-audio');
        const filled = [];
        if (found.audio && !audioInput.value.trim()) {
            audioInput.value = found.audio;
            filled.push(`audio (${found.audioSource})`);
        }
        if (found.pron && !pronInput.value.trim()) {
            pronInput.value = found.pron;
            filled.push(`pronunciation (${found.pronSource})`);
        }
        if (found.syllables) {
            sylInput.value = found.syllables;
            filled.push(`syllables (${found.syllablesSource})`);
        }
        if (!found.syllables) {
            filled.push('syllables: not found automatically — open Longman and copy the dotted form');
        }
        setStatus(`Done: ${filled.join(' · ')}.`);
        window.showToast('Autofill done — review the filled fields, then Save.', 'success');
    } catch (err) {
        console.warn('[longman]', err);
        setStatus(`Auto sources failed (${(err?.log || []).join(' ')}). Use "Paste Longman HTML" below.`);
        document.getElementById('vocab-longman-manual')?.removeAttribute('hidden');
        window.showToast('Auto fetch failed — paste the Longman page HTML manually.', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = origLabel;
    }
});

// Manual fallback: view-source (or save) the Longman page, paste the HTML
// here, and parse it locally — no proxy/network needed for this step.
document.getElementById('vocab-longman-parse')?.addEventListener('click', () => {
    const raw = document.getElementById('vocab-longman-html')?.value || '';
    if (!raw.trim()) {
        window.showToast('Paste the Longman page HTML first.', 'info');
        return;
    }
    const found = parseLongmanHtml(raw);
    if (!found.audio && !found.pron && !found.syllables) {
        window.showToast('No Longman audio/syllable tags found in that HTML.', 'error');
        return;
    }
    if (found.audio) document.getElementById('vocab-audio').value = found.audio;
    if (found.pron && !document.getElementById('vocab-pron').value.trim()) {
        document.getElementById('vocab-pron').value = found.pron;
    }
    if (found.syllables) document.getElementById('vocab-syllables').value = found.syllables;
    document.getElementById('vocab-longman-status').textContent =
        `Pasted HTML: filled ${[found.audio && 'audio', found.pron && 'pronunciation', found.syllables && 'syllables'].filter(Boolean).join(', ')}.`;
    window.showToast('Filled from pasted HTML.', 'success');
});

document.getElementById('vocab-longman-open')?.addEventListener('click', () => {
    const pasted = document.getElementById('vocab-longman-link')?.value.trim() || '';
    if (pasted && /^https?:\/\//i.test(pasted)) {
        window.open(pasted, '_blank', 'noopener');
        return;
    }
    const word = document.getElementById('vocab-word').value.trim();
    if (!word) { window.showToast('Enter the word first.', 'info'); return; }
    window.open(longmanUrlFor(word), '_blank', 'noopener');
});

document.getElementById('filter-unit-select').addEventListener('change', renderVocab);
document.getElementById('search-vocab').addEventListener('input', debounce(() => { resetPage('vocab'); renderVocab(); }));
document.getElementById('sort-vocab').addEventListener('change', renderVocab);

export function renderVocab() {
    const list = document.getElementById('vocab-list');
    if (!list) return;
    const filter = document.getElementById('filter-unit-select').value;
    const searchQuery = document.getElementById('search-vocab').value.toLowerCase();
    const sortValue = document.getElementById('sort-vocab').value;

    let filtered = filter === 'all' ? vocabData : vocabData.filter(v => v.unitId === filter);
    filtered = filtered.filter(v =>
        (v.word || '').toLowerCase().includes(searchQuery) ||
        (v.def || '').toLowerCase().includes(searchQuery));

    if (sortValue === 'az') filtered.sort((a, b) => (a.word || '').localeCompare(b.word || ''));
    else if (sortValue === 'za') filtered.sort((a, b) => (b.word || '').localeCompare(a.word || ''));

    const pageItems = applyPagination('vocab', filtered);
    setCountBadge('count-vocab', filtered.length);
    if (!pageItems.length) {
        list.innerHTML = `<tr><td colspan="6" class="empty-row">${filtered.length === 0 ? 'No vocabulary found.' : 'No vocabulary on this page.'}</td></tr>`;
        return;
    }

    list.innerHTML = pageItems.map(v => {
        const unitName = unitsData.find(u => u.id === v.unitId)?.title || 'Unknown';
        return `
            <tr>
                <td><input type="checkbox" class="bulk-check" data-tab="vocab" data-id="${v.id}"></td>
                <td data-inline="1" data-tab="vocab" data-id="${v.id}" data-field="word"><strong>${escapeHtml(v.word)}</strong> ${v.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}</td>
                <td>${escapeHtml(v.pos)}</td>
                <td>${escapeHtml(v.pron)}</td>
                <td>${escapeHtml(unitName)}</td>
                <td>
                    ${viewBtn('vocabularies', v)}
                    <button class="btn-secondary btn-small" onclick="editVocab('${v.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicateVocab('${v.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deleteVocab('${v.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}

window.editVocab = (id) => {
    const v = vocabData.find(v => v.id === id);
    if (v) {
        document.getElementById('vocab-id').value = v.id;
        document.getElementById('vocab-unit-id').value = v.unitId || '';
        document.getElementById('vocab-word').value = v.word || '';
        document.getElementById('vocab-pos').value = v.pos || '';
        document.getElementById('vocab-pron').value = v.pron || '';
        document.getElementById('vocab-syllables').value = v.syllables || '';
        document.getElementById('vocab-audio').value = v.audio || '';
        document.getElementById('vocab-def').value = v.def || '';
        document.getElementById('vocab-example').value = v.example || '';
        document.getElementById('vocab-status').value = v.status || 'published';
        document.getElementById('vocab-modal-title').innerText = 'Edit Vocabulary';
        document.getElementById('vocab-longman-manual')?.setAttribute('hidden', '');
        const vst = document.getElementById('vocab-longman-status');
        if (vst) vst.textContent = '';
        openModal(vocabModal);
    }
};

window.duplicateVocab = async (id) => {
    const v = vocabData.find(x => x.id === id);
    if (!v) return;
    const { id: _o, createdAt: _c, updatedAt: _u, ...rest } = v;
    try {
        const ref = await addDoc(collection(db, "vocabularies"), stampCreate(rest));
        await logAudit('duplicate', 'vocabularies', ref.id, rest.word);
        await hooks.reload("vocabularies");
        window.showToast('Entry duplicated.', 'success');
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
};

window.deleteVocab = (id) => performDelete("vocabularies", id, 'word');

/* =========================================================
   PHRASAL VERBS
   ========================================================= */
const phrasalModal = document.getElementById('phrasal-modal');
const phrasalForm = document.getElementById('phrasal-form');

document.getElementById('add-phrasal-btn').addEventListener('click', () => {
    document.getElementById('phrasal-id').value = '';
    phrasalForm.reset();
    applySavedUnitSelect(document.getElementById('phrasal-unit-id'), 'phrasal');
    document.getElementById('phrasal-status').value = 'published';
    document.getElementById('phrasal-modal-title').innerText = 'Add Phrasal Verb';
    openModal(phrasalModal);
});

onSubmit(phrasalForm, async () => {
    const id = document.getElementById('phrasal-id').value;
    const newPhrasal = {
        unitId: document.getElementById('phrasal-unit-id').value,
        word: document.getElementById('phrasal-word').value.trim(),
        pron: document.getElementById('phrasal-pron').value.trim(),
        audio: document.getElementById('phrasal-audio').value.trim(),
        def: document.getElementById('phrasal-def').value.trim(),
        example: document.getElementById('phrasal-example').value.trim(),
        status: document.getElementById('phrasal-status').value
    };

    rememberUnitSelection('phrasal', newPhrasal.unitId);
    if (!newPhrasal.word) { window.showToast('Phrasal verb is required.', 'error'); return; }
    if (isDuplicate(phrasalData, p => p.unitId === newPhrasal.unitId && (p.word || '').toLowerCase() === newPhrasal.word.toLowerCase(), id)) {
        dupToast('phrasal verb'); return;
    }

    if (id) {
        await updateDoc(doc(db, "phrasal_verbs", id), stampUpdate(newPhrasal));
    } else {
        await addDoc(collection(db, "phrasal_verbs"), stampCreate(newPhrasal));
    }
    await logAudit(id ? 'update' : 'create', 'phrasal_verbs', id, newPhrasal.word);
    window.closeModalOverlay(phrasalModal);
    await hooks.reload("phrasal_verbs");
    window.showToast('Saved!', 'success');
});

document.getElementById('filter-unit-select-phrasal').addEventListener('change', renderPhrasal);
document.getElementById('search-phrasal').addEventListener('input', debounce(() => { resetPage('phrasal'); renderPhrasal(); }));
document.getElementById('sort-phrasal').addEventListener('change', renderPhrasal);

export function renderPhrasal() {
    const list = document.getElementById('phrasal-list');
    if (!list) return;
    const filter = document.getElementById('filter-unit-select-phrasal').value;
    const searchQuery = document.getElementById('search-phrasal').value.toLowerCase();
    const sortValue = document.getElementById('sort-phrasal').value;

    let filtered = filter === 'all' ? phrasalData : phrasalData.filter(p => p.unitId === filter);
    filtered = filtered.filter(p =>
        (p.word || '').toLowerCase().includes(searchQuery) ||
        (p.def || '').toLowerCase().includes(searchQuery));

    if (sortValue === 'az') filtered.sort((a, b) => (a.word || '').localeCompare(b.word || ''));
    else if (sortValue === 'za') filtered.sort((a, b) => (b.word || '').localeCompare(a.word || ''));

    const pageItems = applyPagination('phrasal', filtered);
    setCountBadge('count-phrasal', filtered.length);
    if (!pageItems.length) {
        list.innerHTML = `<tr><td colspan="5" class="empty-row">No phrasal verbs found.</td></tr>`;
        return;
    }

    list.innerHTML = pageItems.map(p => {
        const unitName = unitsData.find(u => u.id === p.unitId)?.title || 'Unknown';
        return `
            <tr>
                <td><input type="checkbox" class="bulk-check" data-tab="phrasal" data-id="${p.id}"></td>
                <td data-inline="1" data-tab="phrasal" data-id="${p.id}" data-field="word"><strong>${escapeHtml(p.word)}</strong> ${p.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}</td>
                <td>${escapeHtml(p.pron)}</td>
                <td>${escapeHtml(unitName)}</td>
                <td>
                    ${viewBtn('phrasal_verbs', p)}
                    <button class="btn-secondary btn-small" onclick="editPhrasal('${p.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicatePhrasal('${p.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deletePhrasal('${p.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}

window.editPhrasal = (id) => {
    const p = phrasalData.find(p => p.id === id);
    if (p) {
        document.getElementById('phrasal-id').value = p.id;
        document.getElementById('phrasal-unit-id').value = p.unitId || '';
        document.getElementById('phrasal-word').value = p.word || '';
        document.getElementById('phrasal-pron').value = p.pron || '';
        document.getElementById('phrasal-audio').value = p.audio || '';
        document.getElementById('phrasal-def').value = p.def || '';
        document.getElementById('phrasal-example').value = p.example || '';
        document.getElementById('phrasal-status').value = p.status || 'published';
        document.getElementById('phrasal-modal-title').innerText = 'Edit Phrasal Verb';
        openModal(phrasalModal);
    }
};

window.duplicatePhrasal = async (id) => {
    const p = phrasalData.find(x => x.id === id);
    if (!p) return;
    const { id: _o, createdAt: _c, updatedAt: _u, ...rest } = p;
    try {
        const ref = await addDoc(collection(db, "phrasal_verbs"), stampCreate(rest));
        await logAudit('duplicate', 'phrasal_verbs', ref.id, rest.word);
        await hooks.reload("phrasal_verbs");
        window.showToast('Phrasal verb duplicated.', 'success');
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
};

window.deletePhrasal = (id) => performDelete("phrasal_verbs", id, 'phrasal verb');

/* =========================================================
   PREPOSITIONAL PHRASES
   ========================================================= */
const prepModal = document.getElementById('prep-modal');
const prepForm = document.getElementById('prep-form');

document.getElementById('add-prep-btn').addEventListener('click', () => {
    document.getElementById('prep-id').value = '';
    prepForm.reset();
    applySavedUnitSelect(document.getElementById('prep-unit-id'), 'prep');
    document.getElementById('prep-status').value = 'published';
    document.getElementById('prep-modal-title').innerText = 'Add Phrase';
    openModal(prepModal);
});

onSubmit(prepForm, async () => {
    const id = document.getElementById('prep-id').value;
    const newPrep = {
        unitId: document.getElementById('prep-unit-id').value,
        word: document.getElementById('prep-word').value.trim(),
        def: document.getElementById('prep-def').value.trim(),
        example: document.getElementById('prep-example').value.trim(),
        status: document.getElementById('prep-status').value
    };

    rememberUnitSelection('prep', newPrep.unitId);
    if (!newPrep.word) { window.showToast('Phrase is required.', 'error'); return; }
    if (isDuplicate(prepData, p => p.unitId === newPrep.unitId && (p.word || '').toLowerCase() === newPrep.word.toLowerCase(), id)) {
        dupToast('phrase'); return;
    }

    if (id) {
        await updateDoc(doc(db, "prep_phrases", id), stampUpdate(newPrep));
    } else {
        await addDoc(collection(db, "prep_phrases"), stampCreate(newPrep));
    }
    await logAudit(id ? 'update' : 'create', 'prep_phrases', id, newPrep.word);
    window.closeModalOverlay(prepModal);
    await hooks.reload("prep_phrases");
    window.showToast('Saved!', 'success');
});

document.getElementById('filter-unit-select-prep').addEventListener('change', renderPrep);
document.getElementById('search-prep').addEventListener('input', debounce(() => { resetPage('prep'); renderPrep(); }));
document.getElementById('sort-prep').addEventListener('change', renderPrep);

export function renderPrep() {
    const list = document.getElementById('prep-list');
    if (!list) return;
    const filter = document.getElementById('filter-unit-select-prep').value;
    const searchQuery = document.getElementById('search-prep').value.toLowerCase();
    const sortValue = document.getElementById('sort-prep').value;

    let filtered = filter === 'all' ? prepData : prepData.filter(p => p.unitId === filter);
    filtered = filtered.filter(p =>
        (p.word || '').toLowerCase().includes(searchQuery) ||
        (p.def || '').toLowerCase().includes(searchQuery));

    if (sortValue === 'az') filtered.sort((a, b) => (a.word || '').localeCompare(b.word || ''));
    else if (sortValue === 'za') filtered.sort((a, b) => (b.word || '').localeCompare(a.word || ''));

    const pageItems = applyPagination('prep', filtered);
    setCountBadge('count-prep', filtered.length);
    if (!pageItems.length) {
        list.innerHTML = `<tr><td colspan="5" class="empty-row">No phrases found.</td></tr>`;
        return;
    }

    list.innerHTML = pageItems.map(p => {
        const unitName = unitsData.find(u => u.id === p.unitId)?.title || 'Unknown';
        return `
            <tr>
                <td><input type="checkbox" class="bulk-check" data-tab="prep" data-id="${p.id}"></td>
                <td data-inline="1" data-tab="prep" data-id="${p.id}" data-field="word"><strong>${escapeHtml(p.word)}</strong> ${p.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}</td>
                <td>${escapeHtml(unitName)}</td>
                <td>${escapeHtml((p.def || '').slice(0, 120))}${(p.def || '').length > 120 ? '…' : ''}</td>
                <td>
                    ${viewBtn('prep_phrases', p)}
                    <button class="btn-secondary btn-small" onclick="editPrep('${p.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicatePrep('${p.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deletePrep('${p.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}
window.editPrep = (id) => {
    const p = prepData.find(p => p.id === id);
    if (p) {
        document.getElementById('prep-id').value = p.id;
        document.getElementById('prep-unit-id').value = p.unitId || '';
        document.getElementById('prep-word').value = p.word || '';
        document.getElementById('prep-def').value = p.def || '';
        document.getElementById('prep-example').value = p.example || '';
        document.getElementById('prep-status').value = p.status || 'published';
        document.getElementById('prep-modal-title').innerText = 'Edit Phrase';
        openModal(prepModal);
    }
};

window.duplicatePrep = async (id) => {
    const p = prepData.find(x => x.id === id);
    if (!p) return;
    const { id: _o, createdAt: _c, updatedAt: _u, ...rest } = p;
    try {
        const ref = await addDoc(collection(db, "prep_phrases"), stampCreate(rest));
        await logAudit('duplicate', 'prep_phrases', ref.id, rest.word);
        await hooks.reload("prep_phrases");
        window.showToast('Phrase duplicated.', 'success');
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
};

window.deletePrep = (id) => performDelete("prep_phrases", id, 'phrase');

/* =========================================================
   WORD FORMATION
   ========================================================= */
const POS_OPTIONS = [
    { code: 'v', label: 'v — verb' },
    { code: 'n', label: 'n — noun' },
    { code: 'adj', label: 'adj — adjective' },
    { code: 'adv', label: 'adv — adverb' },
    { code: 'prep', label: 'prep — preposition' },
    { code: 'conj', label: 'conj — conjunction' },
    { code: 'pron', label: 'pron — pronoun' },
    { code: 'det', label: 'det — determiner' }
];

const POS_ALIASES = {
    verb: 'v', v: 'v',
    noun: 'n', n: 'n',
    adjective: 'adj', adj: 'adj', a: 'adj',
    adverb: 'adv', adv: 'adv',
    preposition: 'prep', prep: 'prep',
    conjunction: 'conj', conj: 'conj',
    pronoun: 'pron', pron: 'pron',
    determiner: 'det', det: 'det'
};

/** Map legacy POS text ("(noun)", "Verb", "ADJ") to a standard code; returns '' when unknown. */
function normalizePos(raw) {
    if (!raw) return '';
    const clean = String(raw).trim().replace(/^\(+|\)+$/g, '').toLowerCase();
    return POS_ALIASES[clean] || '';
}

/** Build <option> list for a POS <select>, preserving a non-standard stored value as a custom option. */
function posOptionsHtml(selected) {
    const std = normalizePos(selected);
    const opts = POS_OPTIONS.map(o =>
        `<option value="${o.code}" ${std === o.code ? 'selected' : ''}>${o.label}</option>`
    ).join('');
    if (selected && !std) {
        return `<option value="${escapeHtml(selected)}" selected>${escapeHtml(selected)}</option>${opts}`;
    }
    return `<option value="" ${std ? '' : 'selected'} disabled hidden>Choose POS…</option>${opts}`;
}

const wordformModal = document.getElementById('wordform-modal');
const wordformForm = document.getElementById('wordform-form');
const wordformContainer = document.getElementById('wordform-forms-container');
const wordformOverviewContainer = document.getElementById('wordform-overview-container');
let formIdCounter = 0;

function focusNewRow(row) {
    if (!row) return;
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const sel = row.querySelector('select.wf-overview-pos');
    if (sel && !sel.value) { sel.focus(); return; }
    const input = row.querySelector('.wf-overview-words, input, textarea');
    if (input) input.focus();
}

function addOverviewRow(pos = '', words = '') {
    const row = document.createElement('div');
    row.className = 'wf-overview-row';
    row.style.cssText = 'display:flex; gap:0.5rem; align-items:center;';
    row.innerHTML = `
        <select class="input-field wf-overview-pos" aria-label="Part of speech" style="width: 110px;" required>
            ${posOptionsHtml(pos)}
        </select>
        <input type="text" class="input-field wf-overview-words" aria-label="Words for this part of speech" placeholder="act, action, reaction" value="${escapeHtml(words)}" style="flex: 1;" required>
        <button type="button" class="btn-secondary btn-danger btn-small wf-row-remove" aria-label="Remove overview row" onclick="this.parentElement.remove()">X</button>
    `;
    wordformOverviewContainer.appendChild(row);
}

/* Chip quick-add: one click = new row with POS preselected, focus lands on the words input. */
document.getElementById('wordform-pos-chips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.wf-chip');
    if (!chip) return;
    addOverviewRow(chip.dataset.pos);
    focusNewRow(wordformOverviewContainer.lastElementChild);
});

/** Fill Overview rows from the Detailed Forms already entered in the modal (grouped by POS, standard order). */
function syncOverviewsFromForms() {
    const groups = new Map();
    wordformContainer.querySelectorAll('.wf-complex-row').forEach(r => {
        const word = r.querySelector('.wf-word').value.trim();
        const pos = normalizePos(r.querySelector('.wf-pos').value);
        if (!word || !pos) return;
        if (!groups.has(pos)) groups.set(pos, []);
        groups.get(pos).push(word);
    });
    if (!groups.size) {
        window.showToast('No detailed forms with word + POS to sync yet.', 'info');
        return;
    }
    wordformOverviewContainer.innerHTML = '';
    POS_OPTIONS.forEach(o => {
        if (groups.has(o.code)) addOverviewRow(o.code, groups.get(o.code).join(', '));
    });
    focusNewRow(wordformOverviewContainer.lastElementChild);
    window.showToast('Overview filled from detailed forms.', 'success');
}

function addWordformRow(title = '', audios = [], definitions = '', examples = '', syllables = '') {
    formIdCounter++;
    const rowId = `wf-row-${formIdCounter}`;
    const row = document.createElement('div');
    row.className = 'wf-complex-row';

    let wordVal = title;
    let posVal = '';
    if (title) {
        const parts = title.trim().split(' ');
        if (parts.length > 1) {
            const lastPart = parts[parts.length - 1];
            const normalized = normalizePos(lastPart);
            if (normalized) {
                posVal = normalized;
                wordVal = parts.slice(0, -1).join(' ');
            }
        }
    }

    row.innerHTML = `
        <button type="button" class="btn-secondary btn-danger btn-small wf-remove-btn" onclick="this.parentElement.remove()">Remove Form</button>
        <div class="form-row">
            <div class="input-group flex-1">
                <label for="${rowId}-word">Word</label>
                <input type="text" id="${rowId}-word" class="input-field wf-word" value="${escapeHtml(wordVal)}" required>
            </div>
            <div class="input-group" style="width: 200px;">
                <label for="${rowId}-pos">Part of Speech (POS)</label>
                <select id="${rowId}-pos" class="input-field wf-pos" aria-label="Part of speech for this form">
                    ${posOptionsHtml(posVal)}
                </select>
            </div>
        </div>
        <div class="input-group">
            <label for="${rowId}-link">Longman link (optional — overrides the Word above)</label>
            <input type="text" id="${rowId}-link" class="input-field wf-link" value="" placeholder="https://www.ldoceonline.com/dictionary/abroad">
        </div>
        <div class="form-row">
            <div class="input-group flex-1">
                <label for="${rowId}-syl">Syllables (Longman hyphenation)</label>
                <input type="text" id="${rowId}-syl" class="input-field wf-syllables" value="${escapeHtml(syllables)}" placeholder="e.g. his‧to‧ry">
            </div>
            <div class="input-group" style="align-self: flex-end;">
                <button type="button" class="btn-secondary btn-small" onclick="window.fetchWfRowLongman(this)" title="Fetch US audio, pronunciation and hyphenation from Longman for this word">⟳ Longman</button>
            </div>
        </div>
        <div class="input-group">
            <label>Audios</label>
            <div id="${rowId}-audios" style="display:flex; flex-direction:column; gap:0.5rem; margin-bottom: 0.5rem;"></div>
            <button type="button" class="btn-secondary btn-small" onclick="window.addAudioToRow('${rowId}', '', '', true)">+ Add Audio</button>
        </div>
        <div class="input-group">
            <label for="${rowId}-defs">Definitions</label>
            <textarea id="${rowId}-defs" class="input-field wf-defs" rows="3">${escapeHtml(definitions)}</textarea>
        </div>
        <div class="input-group">
            <label for="${rowId}-examples">Examples</label>
            <textarea id="${rowId}-examples" class="input-field wf-examples" rows="3">${escapeHtml(examples)}</textarea>
        </div>
    `;
    wordformContainer.appendChild(row);

    if (audios && audios.length > 0) {
        audios.forEach(a => window.addAudioToRow(rowId, a.pron, a.url));
    } else {
        window.addAudioToRow(rowId);
    }
}

window.addAudioToRow = function (rowId, pron = '', url = '', shouldFocus = false) {
    const container = document.getElementById(`${rowId}-audios`);
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'wf-audio-row';
    div.style.cssText = 'display:flex; gap:0.5rem;';
    div.innerHTML = `
        <input type="text" class="input-field wf-audio-pron" placeholder="Pronunciation (/ækt/)" value="${escapeHtml(pron)}" style="flex:1;">
        <input type="text" class="input-field wf-audio-url" placeholder="Audio URL" value="${escapeHtml(url)}" style="flex:2;">
        <button type="button" class="btn-secondary btn-danger btn-small" onclick="this.parentElement.remove()">X</button>
    `;
    container.appendChild(div);
    if (shouldFocus) {
        div.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        div.querySelector('.wf-audio-pron').focus();
    }
}

/** Fetch Longman audio/pronunciation/hyphenation for one word-formation row. */
window.fetchWfRowLongman = async function (btn) {
    const row = btn?.closest('.wf-complex-row');
    if (!row) return;
    // Pasted Longman link takes precedence; otherwise use the row's Word.
    const pasted = row.querySelector('.wf-link')?.value.trim() || '';
    const typed = row.querySelector('.wf-word')?.value.trim() || '';
    const target = pasted || typed;
    if (!target) {
        window.showToast('Paste a Longman link or enter the word for this form first.', 'info');
        return;
    }
    const slug = slugFromLongmanInput(target);
    if (!slug) {
        window.showToast('That link does not look like a Longman dictionary URL.', 'error');
        return;
    }
    if (pasted) fillWordFromSlug(row.querySelector('.wf-word'), slug);
    btn.disabled = true;
    const orig = btn.textContent;
    btn.textContent = 'Fetching…';
    try {
        const found = await autofillWord(slug, null);
        if (found.syllables) row.querySelector('.wf-syllables').value = found.syllables;
        const firstAudio = row.querySelector('.wf-audio-row');
        if (firstAudio) {
            const pronInput = firstAudio.querySelector('.wf-audio-pron');
            const urlInput = firstAudio.querySelector('.wf-audio-url');
            if (found.pron && pronInput && !pronInput.value.trim()) pronInput.value = found.pron;
            if (found.audio && urlInput && !urlInput.value.trim()) urlInput.value = found.audio;
        }
        window.showToast(
            `Filled: ${[found.audio && `audio (${found.audioSource})`, found.pron && 'pronunciation', found.syllables && 'syllables'].filter(Boolean).join(', ') || 'nothing new'}.`,
            'success'
        );
    } catch (err) {
        console.warn('[longman]', err);
        window.showToast('Auto fetch failed — open Longman and copy the dotted syllables + audio manually.', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = orig;
    }
}

document.getElementById('add-overview-btn').addEventListener('click', () => {
    addOverviewRow();
    focusNewRow(wordformOverviewContainer.lastElementChild);
});

document.getElementById('sync-overview-btn')?.addEventListener('click', syncOverviewsFromForms);

document.getElementById('add-wordform-btn').addEventListener('click', () => {
    addWordformRow();
    focusNewRow(wordformContainer.lastElementChild);
});

document.getElementById('add-new-wordform-btn').addEventListener('click', () => {
    document.getElementById('wordform-id').value = '';
    wordformForm.reset();
    applySavedUnitSelect(document.getElementById('wordform-unit-id'), 'wordform');
    document.getElementById('wordform-status').value = 'published';

    wordformOverviewContainer.innerHTML = '';
    addOverviewRow();

    wordformContainer.innerHTML = '';
    addWordformRow();

    document.getElementById('wordform-modal-title').innerText = 'Add Word Formation';
    openModal(wordformModal);
});

/* Enter inside single-line inputs must never submit the whole form.
   Inside the overview words input it appends the next overview row instead. */
wordformForm.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const el = e.target;
    if (el.tagName !== 'INPUT' || el.type === 'checkbox') return;
    e.preventDefault();
    if (el.classList.contains('wf-overview-words')) {
        addOverviewRow();
        focusNewRow(wordformOverviewContainer.lastElementChild);
    }
});

onSubmit(wordformForm, async () => {
    const id = document.getElementById('wordform-id').value;

    const overviewRows = wordformOverviewContainer.querySelectorAll('.wf-overview-row');
    let overviews = [];
    overviewRows.forEach(r => {
        const p = r.querySelector('.wf-overview-pos').value.trim();
        const w = r.querySelector('.wf-overview-words').value.trim();
        if (p && w) overviews.push({ pos: p, words: w });
    });

    const rows = wordformContainer.querySelectorAll('.wf-complex-row');
    let forms = [];
    rows.forEach(r => {
        const word = r.querySelector('.wf-word').value.trim();
        const pos = r.querySelector('.wf-pos').value.trim();
        const title = pos ? (word + ' ' + pos) : word;
        const syllables = r.querySelector('.wf-syllables')?.value.trim() || '';
        const defs = r.querySelector('.wf-defs').value.trim();
        const examples = r.querySelector('.wf-examples').value.trim();

        let audios = [];
        r.querySelectorAll('.wf-audio-row').forEach(ar => {
            const pron = ar.querySelector('.wf-audio-pron').value.trim();
            const url = ar.querySelector('.wf-audio-url').value.trim();
            if (pron || url) audios.push({ pron, url });
        });

        if (title) forms.push({ title, syllables, definitions: defs, examples: examples, audios });
    });

    const newWf = {
        unitId: document.getElementById('wordform-unit-id').value,
        rootWord: document.getElementById('wordform-root').value.trim(),
        overviews,
        forms,
        status: document.getElementById('wordform-status').value
    };

    rememberUnitSelection('wordform', newWf.unitId);
    if (!newWf.rootWord) { window.showToast('Root word is required.', 'error'); return; }
    if (isDuplicate(wordformData, w => w.unitId === newWf.unitId && (w.rootWord || '').toLowerCase() === newWf.rootWord.toLowerCase(), id)) {
        dupToast('word formation'); return;
    }

    if (id) {
        await updateDoc(doc(db, "word_formations", id), stampUpdate(newWf));
    } else {
        await addDoc(collection(db, "word_formations"), stampCreate(newWf));
    }
    await logAudit(id ? 'update' : 'create', 'word_formations', id, newWf.rootWord);
    window.closeModalOverlay(wordformModal);
    await hooks.reload("word_formations");
    window.showToast('Saved!', 'success');
});

document.getElementById('filter-unit-select-wordform').addEventListener('change', renderWordform);
document.getElementById('search-wordform').addEventListener('input', debounce(() => { resetPage('wordform'); renderWordform(); }));
document.getElementById('sort-wordform').addEventListener('change', renderWordform);

export function renderWordform() {
    const list = document.getElementById('wordform-list');
    if (!list) return;
    const filter = document.getElementById('filter-unit-select-wordform').value;
    const searchQuery = document.getElementById('search-wordform').value.toLowerCase();
    const sortValue = document.getElementById('sort-wordform').value;

    let filtered = filter === 'all' ? wordformData : wordformData.filter(w => w.unitId === filter);
    filtered = filtered.filter(w => (w.rootWord || '').toLowerCase().includes(searchQuery));

    if (sortValue === 'az') filtered.sort((a, b) => (a.rootWord || '').localeCompare(b.rootWord || ''));
    else if (sortValue === 'za') filtered.sort((a, b) => (b.rootWord || '').localeCompare(a.rootWord || ''));

    const pageItems = applyPagination('wordform', filtered);
    setCountBadge('count-wordform', filtered.length);
    if (!pageItems.length) {
        list.innerHTML = `<tr><td colspan="4" class="empty-row">No word formations found.</td></tr>`;
        return;
    }

    list.innerHTML = pageItems.map(w => {
        const unitName = unitsData.find(u => u.id === w.unitId)?.title || 'Unknown';
        return `
            <tr>
                <td><input type="checkbox" class="bulk-check" data-tab="wordform" data-id="${w.id}"></td>
                <td data-inline="1" data-tab="wordform" data-id="${w.id}" data-field="rootWord"><strong>${escapeHtml(w.rootWord)}</strong> ${w.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}</td>
                <td>${escapeHtml(unitName)}</td>
                <td>
                    ${viewBtn('word_formations', w)}
                    <button class="btn-secondary btn-small" onclick="editWordform('${w.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicateWordform('${w.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deleteWordform('${w.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}

window.editWordform = (id) => {
    const w = wordformData.find(w => w.id === id);
    if (w) {
        document.getElementById('wordform-id').value = w.id;
        document.getElementById('wordform-unit-id').value = w.unitId || '';
        document.getElementById('wordform-root').value = w.rootWord || '';
        document.getElementById('wordform-status').value = w.status || 'published';

        wordformOverviewContainer.innerHTML = '';
        if (w.overviews && w.overviews.length > 0) {
            w.overviews.forEach(o => addOverviewRow(o.pos, o.words));
        } else {
            addOverviewRow();
        }

        wordformContainer.innerHTML = '';
        if (w.forms && w.forms.length > 0) {
            w.forms.forEach(f => addWordformRow(f.title, f.audios, f.definitions, f.examples, f.syllables));
        } else {
            addWordformRow();
        }

        document.getElementById('wordform-modal-title').innerText = 'Edit Word Formation';
        openModal(wordformModal);
    }
};

window.duplicateWordform = async (id) => {
    const w = wordformData.find(x => x.id === id);
    if (!w) return;
    const { id: _o, createdAt: _c, updatedAt: _u, ...rest } = w;
    rest.rootWord = (w.rootWord || 'root') + '-copy';
    try {
        const ref = await addDoc(collection(db, "word_formations"), stampCreate(rest));
        await logAudit('duplicate', 'word_formations', ref.id, rest.rootWord);
        await hooks.reload("word_formations");
        window.showToast('Word formation duplicated.', 'success');
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
};

window.deleteWordform = (id) => performDelete("word_formations", id, 'word formation');

/* =========================================================
   WORD PATTERNS
   ========================================================= */
const patternModal = document.getElementById('pattern-modal');
const patternForm = document.getElementById('pattern-form');

document.getElementById('add-pattern-btn').addEventListener('click', () => {
    document.getElementById('pattern-id').value = '';
    patternForm.reset();
    applySavedUnitSelect(document.getElementById('pattern-unit'), 'pattern');
    document.getElementById('pattern-status').value = 'published';
    document.getElementById('pattern-modal-title').innerText = 'Add New Word Pattern';
    openModal(patternModal);
});

onSubmit(patternForm, async () => {
    const id = document.getElementById('pattern-id').value;
    const payload = {
        unitId: document.getElementById('pattern-unit').value,
        word: document.getElementById('pattern-word').value.trim(),
        pos: document.getElementById('pattern-pos').value.trim(),
        pattern: document.getElementById('pattern-pattern').value.trim(),
        def: document.getElementById('pattern-def').value.trim(),
        example: document.getElementById('pattern-example').value.trim(),
        status: document.getElementById('pattern-status').value
    };

    rememberUnitSelection('pattern', payload.unitId);
    if (!payload.word) { window.showToast('Word is required.', 'error'); return; }
    if (isDuplicate(patternData, p => p.unitId === payload.unitId && (p.word || '').toLowerCase() === payload.word.toLowerCase(), id)) {
        dupToast('word pattern'); return;
    }

    if (id) {
        await updateDoc(doc(db, "word_patterns", id), stampUpdate(payload));
    } else {
        await addDoc(collection(db, "word_patterns"), stampCreate(payload));
    }
    await logAudit(id ? 'update' : 'create', 'word_patterns', id, payload.word);
    window.closeModalOverlay(patternModal);
    await hooks.reload("word_patterns");
    window.showToast('Saved!', 'success');
});

document.getElementById('filter-unit-select-pattern').addEventListener('change', renderPattern);
document.getElementById('search-pattern').addEventListener('input', debounce(() => { resetPage('pattern'); renderPattern(); }));
document.getElementById('sort-pattern').addEventListener('change', renderPattern);

export function renderPattern() {
    const list = document.getElementById('pattern-list');
    if (!list) return;
    const filter = document.getElementById('filter-unit-select-pattern').value;
    const searchQuery = document.getElementById('search-pattern').value.toLowerCase();
    const sortValue = document.getElementById('sort-pattern').value;

    let filtered = filter === 'all' ? patternData : patternData.filter(p => p.unitId === filter);
    filtered = filtered.filter(p => (p.word || '').toLowerCase().includes(searchQuery));

    if (sortValue === 'az') filtered.sort((a, b) => (a.word || '').localeCompare(b.word || ''));
    else if (sortValue === 'za') filtered.sort((a, b) => (b.word || '').localeCompare(a.word || ''));

    // FIX: pagination now actually slices the list for this tab
    const pageItems = applyPagination('pattern', filtered);
    setCountBadge('count-pattern', filtered.length);
    if (!pageItems.length) {
        list.innerHTML = `<tr><td colspan="4" class="empty-row">No word patterns found.</td></tr>`;
        return;
    }

    list.innerHTML = pageItems.map(p => {
        const unitName = unitsData.find(u => u.id === p.unitId)?.title || 'Unknown';
        return `
            <tr>
                <td><input type="checkbox" class="bulk-check" data-tab="pattern" data-id="${p.id}"></td>
                <td data-inline="1" data-tab="pattern" data-id="${p.id}" data-field="word"><strong>${escapeHtml(p.word)}</strong> <small>${escapeHtml(p.pos)}</small>${p.status === 'draft' ? ' <span class="badge badge-draft">Draft</span>' : ''}<br><small>${escapeHtml(p.pattern)}</small></td>
                <td>${escapeHtml(unitName)}</td>
                <td>
                    ${viewBtn('word_patterns', p)}
                    <button class="btn-secondary btn-small" onclick="editPattern('${p.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicatePattern('${p.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deletePattern('${p.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}

window.editPattern = (id) => {
    const p = patternData.find(x => x.id === id);
    if (p) {
        document.getElementById('pattern-id').value = p.id;
        document.getElementById('pattern-unit').value = p.unitId || '';
        document.getElementById('pattern-word').value = p.word || '';
        document.getElementById('pattern-pos').value = p.pos || '';
        document.getElementById('pattern-pattern').value = p.pattern || '';
        document.getElementById('pattern-def').value = p.def || '';
        document.getElementById('pattern-example').value = p.example || '';
        document.getElementById('pattern-status').value = p.status || 'published';
        document.getElementById('pattern-modal-title').innerText = 'Edit Word Pattern';
        openModal(patternModal);
    }
};

window.duplicatePattern = async (id) => {
    const p = patternData.find(x => x.id === id);
    if (!p) return;
    const { id: _o, createdAt: _c, updatedAt: _u, ...rest } = p;
    try {
        const ref = await addDoc(collection(db, "word_patterns"), stampCreate(rest));
        await logAudit('duplicate', 'word_patterns', ref.id, rest.word);
        await hooks.reload("word_patterns");
        window.showToast('Pattern duplicated.', 'success');
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
};

window.deletePattern = (id) => performDelete("word_patterns", id, 'pattern');

/* =========================================================
   WORD EXPANSION
   ========================================================= */
const wordexpModal = document.getElementById('wordexp-modal');
const wordexpForm = document.getElementById('wordexp-form');
const wordexpWordsContainer = document.getElementById('wordexp-words-container');

window.addWordexpWordRow = function (word = '', pos = '', pron = '', audio = '', def = '', example = '') {
    const rowId = 'wordexp-word-' + Date.now() + Math.random().toString(36).slice(2, 11);
    const div = document.createElement('div');
    div.className = 'wordexp-word-row';
    div.dataset.rowId = rowId;
    div.innerHTML = `
        <button type="button" class="btn-secondary btn-danger btn-small lx-remove-btn" onclick="this.parentElement.remove()">Remove</button>
        <div class="form-row" style="margin-bottom: 0.5rem; padding-right: 4rem;">
            <div class="input-group flex-1">
                <label for="${rowId}-word">Word</label>
                <input type="text" id="${rowId}-word" class="input-field lx-word" placeholder="Word" value="${escapeHtml(word)}">
            </div>
            <div class="input-group" style="width: 100px;">
                <label for="${rowId}-pos">POS</label>
                <input type="text" id="${rowId}-pos" class="input-field lx-pos" placeholder="POS" value="${escapeHtml(pos)}">
            </div>
        </div>
        <div class="input-group" style="margin-bottom: 0.5rem;">
            <label for="${rowId}-pron">Pronunciation / Notes</label>
            <textarea id="${rowId}-pron" class="lx-pron" rows="2" placeholder="Pronunciation / Notes">${escapeHtml(pron)}</textarea>
        </div>
        <div class="input-group" style="margin-bottom: 0.5rem;">
            <label for="${rowId}-audio">Audio URL (Link to .mp3)</label>
            <input type="text" id="${rowId}-audio" class="input-field lx-audio" placeholder="https://.../audio.mp3" value="${escapeHtml(audio)}">
        </div>
        <div class="input-group" style="margin-bottom: 0.5rem;">
            <label for="${rowId}-def">Definition</label>
            <textarea id="${rowId}-def" class="lx-def" rows="2" placeholder="Definition">${escapeHtml(def)}</textarea>
        </div>
        <div class="input-group" style="margin-bottom: 0;">
            <label for="${rowId}-example">Example</label>
            <textarea id="${rowId}-example" class="lx-example" rows="2" placeholder="Example">${escapeHtml(example)}</textarea>
        </div>
    `;
    wordexpWordsContainer.appendChild(div);
};

if (document.getElementById('add-wordexp-word-btn')) {
    document.getElementById('add-wordexp-word-btn').addEventListener('click', () => {
        addWordexpWordRow();
        focusNewRow(wordexpWordsContainer.lastElementChild);
    });
}

if (document.getElementById('add-wordexp-btn')) {
    document.getElementById('add-wordexp-btn').addEventListener('click', () => {
        document.getElementById('wordexp-id').value = '';
        wordexpForm.reset();
        applySavedUnitSelect(document.getElementById('wordexp-unit-id'), 'wordexp');
        document.getElementById('wordexp-status').value = 'published';
        wordexpWordsContainer.innerHTML = '';
        addWordexpWordRow();
        document.getElementById('wordexp-modal-title').innerText = 'Add Word Expansion';
        openModal(wordexpModal);
    });
}

if (wordexpForm) {
    onSubmit(wordexpForm, async () => {
        const id = document.getElementById('wordexp-id').value;
        const unitId = document.getElementById('wordexp-unit-id').value;
        const textLeft = document.getElementById('wordexp-text-left').value;
        const alignLeft = document.getElementById('wordexp-align-left').value;
        const textRight = document.getElementById('wordexp-text-right').value;
        const alignRight = document.getElementById('wordexp-align-right').value;

        const words = [];
        wordexpWordsContainer.querySelectorAll('.wordexp-word-row').forEach(r => {
            const w = r.querySelector('.lx-word').value.trim();
            const p = r.querySelector('.lx-pos').value.trim();
            const pr = r.querySelector('.lx-pron').value.trim();
            const au = r.querySelector('.lx-audio')?.value.trim() || '';
            const d = r.querySelector('.lx-def').value.trim();
            const ex = r.querySelector('.lx-example').value.trim();
            if (w) words.push({ word: w, pos: p, pron: pr, audio: au, def: d, example: ex });
        });

        const payload = { unitId, textLeft, alignLeft, textRight, alignRight, words, status: document.getElementById('wordexp-status').value };

        rememberUnitSelection('wordexp', unitId);
        if (!unitId) { window.showToast('Please select a unit.', 'error'); return; }

        try {
            let targetColl = 'word_expansions';
            if (id) {
                const existing = wordexpData.find(x => x.id === id);
                targetColl = existing?._coll || 'word_expansions';
                await updateDoc(doc(db, targetColl, id), stampUpdate(payload));
            } else {
                try {
                    await addDoc(collection(db, "word_expansions"), stampCreate(payload));
                } catch (writeErr) {
                    if (writeErr?.code === 'permission-denied') {
                        targetColl = 'lexical_expansions';
                        await addDoc(collection(db, "lexical_expansions"), stampCreate(payload));
                    } else {
                        throw writeErr;
                    }
                }
            }
            await logAudit(id ? 'update' : 'create', targetColl, id, payload.textLeft);
            window.closeModalOverlay(wordexpModal);
            await hooks.reload("word_expansions");
            window.showToast('Saved!', 'success');
        } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
    });
}

if (document.getElementById('filter-unit-select-wordexp')) {
    document.getElementById('filter-unit-select-wordexp').addEventListener('change', () => renderWordexp());
}

export function renderWordexp() {
    const list = document.getElementById('wordexp-list');
    if (!list) return;
    const filter = document.getElementById('filter-unit-select-wordexp').value;

    let filtered = filter === 'all' ? wordexpData : wordexpData.filter(p => p.unitId === filter);
    filtered.sort((a, b) => (a.textLeft || '').localeCompare(b.textLeft || ''));

    // FIX: pagination now actually slices the list for this tab
    const pageItems = applyPagination('wordexp', filtered);
    setCountBadge('count-wordexp', filtered.length);
    if (!pageItems.length) {
        list.innerHTML = `<tr><td colspan="4" class="empty-row">No word expansions found.</td></tr>`;
        return;
    }

    list.innerHTML = pageItems.map(p => {
        const unitName = unitsData.find(u => u.id === p.unitId)?.title || 'Unknown';
        return `
            <tr>
                <td><input type="checkbox" class="bulk-check" data-tab="wordexp" data-id="${p.id}"></td>
                <td>${escapeHtml(unitName)} ${p.status === 'draft' ? '<span class="badge badge-draft">Draft</span>' : ''}</td>
                <td><pre style="font-family:inherit; font-size: 0.8rem; max-width: 300px; max-height: 100px; overflow: hidden; margin:0;">${escapeHtml((p.textLeft || '').slice(0, 200))}</pre></td>
                <td>
                    ${viewBtn('word_expansions', p)}
                    <button class="btn-secondary btn-small" onclick="editWordexp('${p.id}')"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
                    <button class="btn-secondary btn-small" onclick="duplicateWordexp('${p.id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>
                    <button class="btn-danger btn-small" onclick="deleteWordexp('${p.id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
                </td>
            </tr>`;
    }).join('');
}

window.editWordexp = (id) => {
    const p = wordexpData.find(x => x.id === id);
    if (p) {
        document.getElementById('wordexp-id').value = p.id;
        document.getElementById('wordexp-unit-id').value = p.unitId || '';
        document.getElementById('wordexp-text-left').value = p.textLeft || '';
        document.getElementById('wordexp-align-left').value = p.alignLeft || 'left';
        document.getElementById('wordexp-text-right').value = p.textRight || '';
        document.getElementById('wordexp-align-right').value = p.alignRight || 'left';
        document.getElementById('wordexp-status').value = p.status || 'published';

        wordexpWordsContainer.innerHTML = '';
        if (p.words && p.words.length > 0) {
            p.words.forEach(w => addWordexpWordRow(w.word, w.pos, w.pron, w.audio, w.def, w.example));
        } else {
            addWordexpWordRow();
        }

        document.getElementById('wordexp-modal-title').innerText = 'Edit Word Expansion';
        openModal(wordexpModal);
    }
};

window.duplicateWordexp = async (id) => {
    const p = wordexpData.find(x => x.id === id);
    if (!p) return;
    const { id: _o, createdAt: _c, updatedAt: _u, _coll, ...rest } = p;
    const targetColl = _coll || 'word_expansions';
    try {
        const ref = await addDoc(collection(db, targetColl), stampCreate(rest));
        await logAudit('duplicate', targetColl, ref.id, rest.textLeft);
        await hooks.reload("word_expansions");
        window.showToast('Word expansion duplicated.', 'success');
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
};

window.deleteWordexp = (id) => {
    const item = wordexpData.find(x => x.id === id);
    return performDelete(item?._coll || "word_expansions", id, 'word expansion');
};


// Pagination controls invoke these via window[PAG_RENDER_FN]
window.renderVocab = renderVocab;
window.renderPhrasal = renderPhrasal;
window.renderPrep = renderPrep;
window.renderWordform = renderWordform;
window.renderPattern = renderPattern;
window.renderWordexp = renderWordexp;


// =========================================================
// VIEW-ON-SITE · BULK ACTIONS · INLINE EDIT · DRAG REORDER
// ========================================================= */
const BULK_COLL = {
    books: 'books', units: 'units', vocab: 'vocabularies',
    phrasal: 'phrasal_verbs', prep: 'prep_phrases', wordform: 'word_formations',
    pattern: 'word_patterns', wordexp: 'word_expansions'
};

const viewBtn = (coll, item) => {
    const u = publicUrlFor(coll, item);
    return u ? `<a class="btn-secondary btn-small view-site-btn" href="${escapeHtml(u)}"
        target="_blank" rel="noopener" title="View on site">&#8599;</a>` : '';
};

/* ---------- bulk selection bar ---------- */
let _bulkBar = null;
function activeTabPane() {
    return [...document.querySelectorAll('.tab-pane')].find(p => p.style.display !== 'none') || document;
}

function clearAllChecks(scope = document) {
    scope.querySelectorAll('.bulk-check:checked, [id^="check-all-"]:checked').forEach(c => { c.checked = false; });
}

function refreshBulkBar() {
    const checked = [...activeTabPane().querySelectorAll('.bulk-check:checked')];
    if (!_bulkBar) return;
    _bulkBar.hidden = checked.length === 0;
    const countEl = _bulkBar.querySelector('.bulk-count');
    if (countEl) countEl.textContent = `${checked.length} selected`;
    const tab = checked[0]?.dataset.tab;
    _bulkBar.querySelectorAll('[data-bulk-action]').forEach(b => {
        b.disabled = !checked.length;
        b.dataset.tab = tab || '';
    });
}

function getSelection() {
    const checked = [...activeTabPane().querySelectorAll('.bulk-check:checked')];
    const tab = checked[0]?.dataset.tab;
    const sameTab = tab ? checked.filter(c => c.dataset.tab === tab) : [];
    return { tab, coll: BULK_COLL[tab], ids: sameTab.map(c => c.dataset.id).filter(Boolean) };
}

const docCollFor = (tab, coll, id) =>
    tab === 'wordexp' ? (wordexpData.find(x => x.id === id)?._coll || coll) : coll;

async function bulkDelete() {
    const { tab, coll, ids } = getSelection();
    if (!coll || !ids.length) return;
    const ok = await confirmDialog({
        title: `Delete ${ids.length} item(s)?`,
        message: `This permanently removes ${ids.length} ${BULK_COLL[tab]} record(s).`,
        confirmText: 'Delete'
    });
    if (!ok) return;
    try {
        const CHUNK = 300;
        for (let i = 0; i < ids.length; i += CHUNK) {
            const batch = writeBatch(db);
            ids.slice(i, i + CHUNK).forEach(id => batch.delete(doc(db, docCollFor(tab, coll, id), id)));
            await batch.commit();
        }
        await logAudit('bulk-delete', coll, ids.join(','), `${ids.length} items`);
        window.showToast(`Deleted ${ids.length} item(s).`, 'success');
        clearAllChecks(activeTabPane());
        await hooks.reload(coll);
        refreshBulkBar();
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
}

async function bulkSetStatus(status) {
    const { tab, coll, ids } = getSelection();
    if (!coll || !ids.length) return;
    try {
        const CHUNK = 300;
        for (let i = 0; i < ids.length; i += CHUNK) {
            const batch = writeBatch(db);
            ids.slice(i, i + CHUNK).forEach(id => batch.update(doc(db, docCollFor(tab, coll, id), id), { status, updatedAt: serverTimestamp() }));
            await batch.commit();
        }
        await logAudit(`set-${status}`, coll, ids.join(','), `${ids.length} items`);
        window.showToast(`${ids.length} item(s) marked ${status}.`, 'success');
        clearAllChecks(activeTabPane());
        await hooks.reload(coll);
        refreshBulkBar();
    } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
}

function ensureBulkBar() {
    if (_bulkBar) return;
    _bulkBar = document.getElementById('bulk-bar');
    if (!_bulkBar) {
        _bulkBar = document.createElement('div');
        _bulkBar.className = 'bulk-bar';
        _bulkBar.hidden = true;
        _bulkBar.innerHTML = `
            <span class="bulk-count">0 selected</span>
            <button type="button" class="btn-secondary btn-small" data-bulk-action="draft">Draft</button>
            <button type="button" class="btn-secondary btn-small" data-bulk-action="publish">Publish</button>
            <button type="button" class="btn-danger btn-small" data-bulk-action="delete"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
            <button type="button" class="btn-secondary btn-small" data-bulk-action="clear">Clear</button>`;
        document.body.appendChild(_bulkBar);
    }
    if (_bulkBar.dataset.wired === '1') return;
    _bulkBar.dataset.wired = '1';
    const addBtns = () => {
        if (_bulkBar.querySelector('[data-bulk-action]')) return;
        ['draft|Draft', 'publish|Publish', 'delete|Delete'].forEach(pair => {
            const [act, label] = pair.split('|');
            const b = document.createElement('button');
            b.type = 'button';
            b.className = act === 'delete' ? 'btn-danger btn-small' : 'btn-secondary btn-small';
            b.dataset.bulkAction = act;
            b.textContent = label;
            _bulkBar.appendChild(b);
        });
        const clear = document.createElement('button');
        clear.type = 'button'; clear.className = 'btn-secondary btn-small';
        clear.dataset.bulkAction = 'clear'; clear.textContent = 'Clear';
        _bulkBar.appendChild(clear);
    };
    addBtns();
    _bulkBar.addEventListener('click', async (e) => {
        const act = e.target.closest('[data-bulk-action]')?.dataset.bulkAction;
        if (!act) return;
        if (act === 'clear') { clearAllChecks(activeTabPane()); refreshBulkBar(); }
        else if (act === 'delete') await bulkDelete();
        else if (act === 'draft') await bulkSetStatus('draft');
        else if (act === 'publish') await bulkSetStatus('published');
    });
}
ensureBulkBar();

document.addEventListener('click', (e) => {
    if (e.target.closest('.nav-item')) {
        clearAllChecks();
        refreshBulkBar();
    }
});

document.addEventListener('change', (e) => {
    if (e.target.classList?.contains('bulk-check')) refreshBulkBar();
    if (e.target.id?.startsWith('check-all-')) {
        const tab = e.target.id.replace('check-all-', '');
        document.querySelectorAll(`.bulk-check[data-tab="${tab}"]`)
            .forEach(cb => { cb.checked = e.target.checked; });
        refreshBulkBar();
    }
});

/* ---------- inline quick-edit (double-click Title / Order cells) ---------- */
const TREE_COLL = {
    Grammar: { cat: 'grammar_categories', lesson: 'grammar_lessons', unit: 'grammar_units' },
    Pronunciation: { cat: 'pronunciation_categories', lesson: 'pronunciation_lessons', unit: 'pronunciation_units' }
};

document.addEventListener('dblclick', async (e) => {
    const td = e.target.closest('td[data-inline="1"]');
    if (!td || td.querySelector('input')) return;
    const { tab, id } = td.dataset;
    let field = td.dataset.field;
    let coll;
    if (td.dataset.treeTab) {
        const map = TREE_COLL[td.dataset.treeTab];
        if (!map) return;
        coll = map[td.dataset.kind];
        if (!coll || field !== 'title') return;
    } else {
        coll = BULK_COLL[tab];
        if (!coll) return;
        if (field === 'title') {
            // vocab-family uses word/rootWord field names
            field = ({ books: 'title', units: 'title', vocab: 'word',
                       phrasal: 'word', prep: 'word',
                       pattern: 'word', wordform: 'rootWord' })[tab] || field;
        }
    }

    const orig = td.innerHTML;
    const clone = td.cloneNode(true);
    clone.querySelectorAll('.badge, small, button, a').forEach(n => n.remove());
    const cur = clone.textContent.trim();
    td.innerHTML = `<input type="text" class="input-field" style="padding:.25rem .5rem;"
        value="${cur.replace(/"/g, '&quot;')}">`;
    const input = td.querySelector('input');
    input.focus(); input.select();

    let settled = false;
    const cancel = () => { if (!settled) { settled = true; td.innerHTML = orig; } };
    const commit = async () => {
        if (settled) return;
        let v = input.value.trim();
        if (field === 'order') v = parseInt(v, 10) || 1;
        if (!v) { cancel(); return; }
        settled = true;
        try {
            const payload = field === 'order' ? { order: v, updatedAt: serverTimestamp() } : { [field]: v, updatedAt: serverTimestamp() };
            await updateDoc(doc(db, coll, id), payload);
            await logAudit('inline-edit', coll, id, `${field}=${v}`);
            await hooks.reload(coll);
            window.showToast('Updated.', 'success');
        } catch (err) {
            console.error(err);
            window.showToast(friendlyError(err), 'error');
            td.innerHTML = orig;
        }
    };
    input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
        else if (ev.key === 'Escape') cancel();
    });
    input.addEventListener('blur', cancel);
});

/* ---------- drag reorder: books & units ---------- */
function wireReorder(tbodyId, coll, listGetter) {
    const tb = document.getElementById(tbodyId);
    if (!tb || tb.dataset.reorderWired === '1') return;
    tb.dataset.reorderWired = '1';
    enableDragReorder(tb, async (ids) => {
        const items = listGetter();
        const batch = writeBatch(db);
        let changed = 0;
        ids.forEach((id, i) => {
            const it = items.find(x => x.id === id);
            if (it && (it.order || 0) !== i + 1) {
                batch.update(doc(db, coll, id), { order: i + 1 });
                changed++;
            }
        });
        if (!changed) return;
        try {
            await batch.commit();
            await logAudit('reorder', coll, ids.join(','), `${changed} order updates`);
            window.showToast(`Reordered ${changed} item(s).`, 'success');
            await hooks.reload(coll);
        } catch (err) { console.error(err); window.showToast(friendlyError(err), 'error'); }
    });
}
wireReorder('books-list', 'books', () => booksData);
wireReorder('units-list', 'units', () => unitsData);
