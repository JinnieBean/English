import { collection, doc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { adminDb as db } from './admin-firebase.js';
import { friendlyError, sanitizeRichText, AUDIO_VERSION } from '../../assets/js/utils.js';
import { autofillWord } from '../../assets/js/longman.js';
import { hooks, confirmDialog, logAudit } from './common.js';
import { vocabData, phrasalData, patternData, wordformData, wordexpData, fetchAll } from './data.js';

/* =========================================================
   DATA TOOLS — Export / Import JSON
   ========================================================= */
const ALL_COLLECTIONS = [
    'books', 'units', 'vocabularies', 'phrasal_verbs', 'prep_phrases',
    'word_formations', 'word_patterns', 'word_expansions',
    'grammar_categories', 'grammar_lessons', 'grammar_units', 'grammar_intro',
    'pronunciation_categories', 'pronunciation_lessons', 'pronunciation_units', 'pronunciation_intro'
];

document.getElementById('export-all-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    try {
        window.showToast('Collecting data…', 'info');
        const dump = {};
        for (const name of ALL_COLLECTIONS) {
            const items = await fetchAll(name); // throws when offline
            dump[name] = items.map(({ _coll, ...rest }) => rest);
        }
        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `thors-notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        window.showToast('Export complete.', 'success');
    } catch (err) {
        console.error(err);
        window.showToast(friendlyError(err), 'error');
    } finally {
        btn.disabled = false;
    }
});

function stripMeta(obj) {
    const { id, createdAt, updatedAt, ...clean } = obj;
    return clean;
}

document.getElementById('import-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    const collName = document.getElementById('import-collection')?.value;
    const fileInput = document.getElementById('import-file');
    const file = fileInput?.files?.[0];
    if (!collName || !file) {
        window.showToast('Choose a collection and a JSON file first.', 'info');
        return;
    }
    btn.disabled = true;
    try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        // A full-dump export made before the lexical_expansions -> word_expansions
        // rename stores this collection under the legacy key — accept both.
        let docs = Array.isArray(parsed) ? parsed : null;
        if (!docs && Array.isArray(parsed?.[collName])) docs = parsed[collName];
        if (!docs && collName === 'word_expansions' && Array.isArray(parsed?.lexical_expansions)) docs = parsed.lexical_expansions;
        if (!docs) {
            window.showToast('JSON format not recognised — expected an array of documents.', 'error');
            return;
        }
        docs = docs.filter(d => d && typeof d === 'object');
        if (!docs.length) { window.showToast('The file contains no documents.', 'error'); return; }
        // Ids end up in the admin tables' button handlers: accept plain ones only
        const badId = docs.find(d => d.id && !/^[\w-]{1,128}$/.test(d.id));
        if (badId) {
            window.showToast(`Nothing imported — invalid document id "${String(badId.id).slice(0, 40)}".`, 'error');
            return;
        }

        const badOrder = docs.find(d => 'order' in d && !Number.isFinite(Number(d.order)));
        if (badOrder) {
            window.showToast(`Nothing imported — "order" must be a number (got "${String(badOrder.order).slice(0, 40)}").`, 'error');
            return;
        }

        const existingIds = new Set((await fetchAll(collName)).map(d => d.id));
        const newCount = docs.filter(d => !d.id || !existingIds.has(d.id)).length;
        const updateCount = docs.length - newCount;

        const ok = await confirmDialog({
            title: `Import into "${collName}"?`,
            message: `${docs.length} documents found — ${newCount} will be created, ${updateCount} existing will be overwritten by ID.`,
            confirmText: 'Import',
            danger: false
        });
        if (!ok) return;

        let done = 0;
        const CHUNK = 300;
        for (let i = 0; i < docs.length; i += CHUNK) {
            const batch = writeBatch(db);
            for (const raw of docs.slice(i, i + CHUNK)) {
                const data = { ...stripMeta(raw), updatedAt: serverTimestamp() };
                if ('order' in data) data.order = Number(data.order);
                if (typeof data.content === 'string') data.content = sanitizeRichText(data.content); // lesson HTML
                const isNew = !raw.id || !existingIds.has(raw.id);
                if (isNew) data.createdAt = serverTimestamp();
                const ref = raw.id ? doc(db, collName, raw.id) : doc(collection(db, collName));
                batch.set(ref, data, { merge: !isNew });
            }
            await batch.commit();
            done += Math.min(CHUNK, docs.length - i);
            window.showToast(`Imported ${done}/${docs.length}…`, 'info');
        }
        fileInput.value = '';
        await logAudit('import', collName, '', `${docs.length} documents (${newCount} new, ${updateCount} overwritten)`);
        await hooks.reload(null);
        window.showToast(`Import complete — ${docs.length} documents written.`, 'success');
    } catch (err) {
        console.error(err);
        window.showToast(friendlyError(err), 'error');
    } finally {
        btn.disabled = false;
    }
});

/* =========================================================
   AUDIO URL MAINTENANCE — bulk regex find & replace
   Scans every audio-bearing field:
     vocabularies.audio · phrasal_verbs.audio · word_patterns.audio
     word_formations.forms[].audios[].url
     word_expansions.words[].audio
   ========================================================= */
const AUDIO_COLLECTIONS = ['vocabularies', 'phrasal_verbs', 'word_patterns', 'word_formations', 'word_expansions'];

// Show the currently forced Longman audio version in the Settings panel
document.getElementById('audio-version-display')?.replaceChildren(document.createTextNode(AUDIO_VERSION));

const AUDIO_DATA_BY_COLL = () => ({
    vocabularies: vocabData,
    phrasal_verbs: phrasalData,
    word_patterns: patternData,
    word_formations: wordformData,
    word_expansions: wordexpData
});

/** Deep-clone a doc, run replacer over its audio URLs.
 *  Returns { out, urlsChanged } — out is null when nothing matched. */
function mapAudioUrls(collName, data, replacer) {
    let urlsChanged = 0;
    let out;
    if ((collName === 'vocabularies' || collName === 'phrasal_verbs' || collName === 'word_patterns') && data.audio) {
        const nv = replacer(data.audio);
        if (nv !== data.audio) { out = { ...data, audio: nv }; urlsChanged++; }
    } else if (collName === 'word_formations' && Array.isArray(data.forms)) {
        let forms = data.forms, touched = false;
        forms = forms.map(f => {
            if (!Array.isArray(f.audios)) return f;
            const audios = f.audios.map(a => {
                if (!a.url) return a;
                const nv = replacer(a.url);
                if (nv !== a.url) { urlsChanged++; touched = true; return { ...a, url: nv }; }
                return a;
            });
            return touched ? { ...f, audios } : f;
        });
        if (urlsChanged > 0) out = { ...data, forms };
    } else if (collName === 'word_expansions' && Array.isArray(data.words)) {
        let words = data.words, touched = false;
        words = words.map(w => {
            if (!w.audio) return w;
            const nv = replacer(w.audio);
            if (nv !== w.audio) { urlsChanged++; touched = true; return { ...w, audio: nv }; }
            return w;
        });
        if (urlsChanged > 0) out = { ...data, words };
    }
    return { out, urlsChanged };
}

function getAudioReplacer() {
    const findInput = document.getElementById('audio-find');
    const replaceInput = document.getElementById('audio-replace');
    const pattern = findInput?.value.trim();
    const replacement = replaceInput?.value ?? '';
    if (!pattern) {
        window.showToast('Enter a "Find" regular expression first.', 'info');
        return null;
    }
    let regex;
    try {
        regex = new RegExp(pattern, 'g');
    } catch (err) {
        window.showToast(`Invalid regular expression: ${friendlyError(err)}`, 'error');
        return null;
    }
    return (url) => url.replace(regex, replacement);
}

document.getElementById('audio-preview-btn')?.addEventListener('click', () => {
    const replacer = getAudioReplacer();
    if (!replacer) return;

    const statusEl = document.getElementById('audio-tool-status');
    const dataByColl = AUDIO_DATA_BY_COLL();
    let totalDocs = 0, totalUrls = 0;
    const perColl = [];

    AUDIO_COLLECTIONS.forEach(coll => {
        let docs = 0, urls = 0;
        (dataByColl[coll] || []).forEach(d => {
            const { urlsChanged } = mapAudioUrls(coll, d, replacer);
            if (urlsChanged > 0) { docs++; urls += urlsChanged; }
        });
        if (docs > 0) perColl.push(`${coll}: ${docs} doc(s), ${urls} URL(s)`);
        totalDocs += docs; totalUrls += urls;
    });

    if (statusEl) {
        statusEl.textContent = totalDocs
            ? `Matched ${totalDocs} document(s), ${totalUrls} URL(s). Review then press "Apply to database".`
            : 'No matching audio URLs found.';
    }
    window.showToast(
        totalDocs
            ? `Found ${totalUrls} URL(s) across ${totalDocs} document(s) — ${perColl.join(' | ')}`
            : 'No matching audio URLs found.',
        totalDocs ? 'info' : 'error'
    );
});

document.getElementById('audio-apply-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('audio-apply-btn');
    if (btn?.dataset.busy === '1') return;
    const replacer = getAudioReplacer();
    if (!replacer) return;

    const dataByColl = AUDIO_DATA_BY_COLL();
    const pending = []; // [{ coll, id, field, value }]
    let totalDocs = 0, totalUrls = 0;

    AUDIO_COLLECTIONS.forEach(coll => {
        (dataByColl[coll] || []).forEach(d => {
            const { out, urlsChanged } = mapAudioUrls(coll, d, replacer);
            if (!out) return;
            totalDocs++; totalUrls += urlsChanged;
            const field = coll === 'word_formations' ? 'forms' : coll === 'word_expansions' ? 'words' : 'audio';
            const targetColl = (coll === 'word_expansions' && d._coll) ? d._coll : coll;
            pending.push({ coll: targetColl, id: d.id, field, value: out[field], label: field === 'audio' ? out.audio : `${out[field]?.length ?? 0} item(s)` });
        });
    });

    if (!pending.length) {
        window.showToast('No matching audio URLs found.', 'info');
        return;
    }

    const ok = await confirmDialog({
        title: 'Rewrite audio URLs?',
        message: `${totalDocs} document(s) will be updated (${totalUrls} URL(s)). This cannot be undone with Undo — export a backup first if unsure.`,
        confirmText: 'Update',
        danger: false
    });
    if (!ok) return;

    let origHtml = '';
    if (btn) { origHtml = btn.innerHTML; btn.dataset.busy = '1'; btn.disabled = true; btn.innerHTML = '<i aria-hidden="true" class="fas fa-spinner fa-spin"></i> Updating…'; }

    try {
        const CHUNK = 300;
        let written = 0;
        for (let i = 0; i < pending.length; i += CHUNK) {
            const batch = writeBatch(db);
            for (const item of pending.slice(i, i + CHUNK)) {
                batch.update(doc(db, item.coll, item.id), { [item.field]: item.value, updatedAt: serverTimestamp() });
            }
            await batch.commit();
            written += Math.min(CHUNK, pending.length - i);
            window.showToast(`Updated ${written}/${pending.length} documents…`, 'info');
        }
        await logAudit('audio-rewrite', AUDIO_COLLECTIONS.join(','), '', `${totalDocs} doc(s), ${totalUrls} URL(s)`);
        await hooks.reload(null);
        const statusEl = document.getElementById('audio-tool-status');
        if (statusEl) statusEl.textContent = '';
        window.showToast(`Done — ${totalDocs} document(s) updated, ${totalUrls} URL(s) rewritten.`, 'success');
    } catch (err) {
        console.error(err);
        window.showToast(friendlyError(err), 'error');
    } finally {
        if (btn) { btn.dataset.busy = ''; btn.disabled = false; btn.innerHTML = origHtml; }
    }
});

/* =========================================================
   LONGMAN AUTOFILL — personal proxy override
   Stored per-browser in localStorage (`tn-longman-proxy`); the autofill
   engine tries it before every public proxy. The value must be a URL
   prefix the target Longman URL is appended to, e.g.
   https://your-worker.workers.dev/?url=
   ========================================================= */
const LONGMAN_PROXY_KEY = 'tn-longman-proxy';

document.getElementById('longman-proxy').value =
    localStorage.getItem(LONGMAN_PROXY_KEY) || '';

document.getElementById('longman-proxy-save')?.addEventListener('click', () => {
    const v = document.getElementById('longman-proxy').value.trim();
    if (v) localStorage.setItem(LONGMAN_PROXY_KEY, v);
    else localStorage.removeItem(LONGMAN_PROXY_KEY);
    window.showToast(v ? 'Longman proxy saved on this browser.' : 'Longman proxy cleared.', 'success');
});

document.getElementById('longman-proxy-test')?.addEventListener('click', async () => {
    const statusEl = document.getElementById('longman-proxy-status');
    const btn = document.getElementById('longman-proxy-test');
    if (!localStorage.getItem(LONGMAN_PROXY_KEY)) {
        window.showToast('Save a proxy URL first.', 'info');
        return;
    }
    btn.disabled = true;
    if (statusEl) statusEl.textContent = 'Testing with "able"…';
    try {
        const r = await autofillWord('able', null);
        const exact = [r.audioSource, r.pronSource, r.syllablesSource]
            .some((s) => s && s.startsWith('longman (') && !s.includes('guessed'));
        if (statusEl) {
            statusEl.textContent = exact
                ? `Proxy works — exact Longman data (${[r.audioSource, r.syllablesSource].filter(Boolean).join(', ')}).`
                : 'Proxy reachable but no exact Longman tags — Longman may still block it.';
        }
        window.showToast(exact ? 'Proxy works!' : 'Proxy did not return Longman tags.', exact ? 'success' : 'error');
    } catch (err) {
        if (statusEl) statusEl.textContent = `Test failed: ${friendlyError(err)}`;
        window.showToast(friendlyError(err), 'error');
    } finally {
        btn.disabled = false;
    }
});
