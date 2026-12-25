/**
 * search-index.js — Shared site-wide search index.
 * Built lazily on the FIRST keystroke (never on focus) and cached in
 * sessionStorage, then consumed by both the header dropdown (ui.js) and
 * the full results page (search.js).
 *
 * Entry shape: { t: type, label, sub, url, d?: definition snippet }
 */
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from './firebase-config.js';
import { cacheGet, cachePut } from './idb-cache.js';
import { normalizeSearch } from './utils.js';

const CACHE_KEY = 'tn-search-cache-v4';
const TTL = 30 * 60 * 1000;
let _promise = null;
let _memItems = null;

const clip = (s, n = 160) => {
    const t = String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

async function build() {
    if (_memItems) return _memItems;
    let items = null;
    let staleFallback = null;
    try {
        const cached = await cacheGet(CACHE_KEY).catch(() => null);
        if (cached && Array.isArray(cached.items)) {
            if (Date.now() - cached.t < TTL) {
                _memItems = cached.items;
                return _memItems;
            }
            staleFallback = cached.items;
        }
        const grab = async (n) => (await getDocs(collection(db, n))).docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(x => x.status !== 'draft');

        const grabWordexp = async () => {
            let docs = [];
            try { docs = await grab('word_expansions'); }
            catch (e) { console.warn('[search] word_expansions read failed:', e?.code || e); }
            if (!docs.length) docs = await grab('lexical_expansions').catch(() => []);
            return docs;
        };

        const [vocabs, phrasals, preps, patterns, wordforms, lexicals, gLessons, gUnits, pLessons, pUnits, units, books] =
            await Promise.all([
                grab('vocabularies'), grab('phrasal_verbs'), grab('prep_phrases'),
                grab('word_patterns'), grab('word_formations'), grabWordexp(),
                grab('grammar_lessons'), grab('grammar_units'),
                grab('pronunciation_lessons'), grab('pronunciation_units'),
                grab('units'), grab('books')
            ]);
        const unitTitle = {};
        units.forEach(u => { unitTitle[u.id] = u.title; });
        const inUnit = (id) => unitTitle[id] || '';

        items = [];
        vocabs.forEach(v => v.word && items.push({ t: 'Vocabulary', label: v.word, sub: inUnit(v.unitId), url: `unit_detail.html?id=${v.unitId}`, d: clip(v.def) }));
        phrasals.forEach(v => v.word && items.push({ t: 'Phrasal Verbs', label: v.word, sub: inUnit(v.unitId), url: `unit_phrasal.html?id=${v.unitId}`, d: clip(v.def) }));
        preps.forEach(v => v.word && items.push({ t: 'Prepositional Phrases', label: v.word, sub: inUnit(v.unitId), url: `unit_prep.html?id=${v.unitId}`, d: clip(v.def) }));
        patterns.forEach(v => v.word && items.push({ t: 'Word Patterns', label: v.word, sub: inUnit(v.unitId), url: `unit_pattern.html?id=${v.unitId}`, d: clip(`${v.pattern || ''} ${v.def || ''}`) }));
        wordforms.forEach(w => w.rootWord && items.push({ t: 'Word Formation', label: w.rootWord, sub: inUnit(w.unitId), url: `unit_wordform.html?id=${w.unitId}`, d: clip((w.forms || []).map(f => f.definitions).join(' ')) }));
        lexicals.forEach(l => (l.words || []).forEach(w => w.word && items.push({ t: 'Word Expansion', label: w.word, sub: inUnit(l.unitId), url: `unit_wordexp.html?id=${l.unitId}`, d: clip(w.def) })));
        books.forEach(b => b.title && items.push({ t: 'Books', label: b.title, sub: b.subtitle || 'Book', url: `units.html?bookId=${b.id}` }));
        gLessons.forEach(l => l.title && items.push({ t: 'Grammar', label: l.title, sub: 'Lesson', url: `grammar_lesson.html?id=${l.id}&type=lesson` }));
        gUnits.forEach(u => u.title && items.push({ t: 'Grammar', label: u.title, sub: 'Unit', url: `grammar_lesson.html?id=${u.id}&type=unit` }));
        pLessons.forEach(l => l.title && items.push({ t: 'Pronunciation', label: l.title, sub: 'Lesson', url: `pronunciation_lesson.html?id=${l.id}&type=lesson` }));
        pUnits.forEach(u => u.title && items.push({ t: 'Pronunciation', label: u.title, sub: 'Unit', url: `pronunciation_lesson.html?id=${u.id}&type=unit` }));

        _memItems = items;
        cachePut(CACHE_KEY, { t: Date.now(), items }).catch(() => { /* quota/private mode */ });
    } catch (e) {
        console.warn('[search] index failed:', e);
        if (staleFallback) {
            _memItems = staleFallback;
            return staleFallback;
        }
        _promise = null; // allow retry on next keystroke
        return null;
    }
    return items;
}

/** Shared in-flight build across the dropdown and the results page. */
export function ensureSearchIndex() {
    if (!_promise) _promise = build();
    return _promise;
}

/** Return already-cached search items (memory or IDB) without triggering Firestore reads. */
export async function getCachedSearchIndex() {
    if (_memItems) return _memItems;
    const cached = await cacheGet(CACHE_KEY).catch(() => null);
    if (cached && Array.isArray(cached.items)) {
        _memItems = cached.items;
        return _memItems;
    }
    return null;
}

/** Relevance score for one entry against a normalized term (0 = no match). */
export function scoreItem(it, term) {
    const lbl = normalizeSearch(it.label || '');
    if (lbl === term) return 100;
    if (lbl.startsWith(term)) return 80;
    if (lbl.includes(term)) return 60;
    if (normalizeSearch(it.d || '').includes(term)) return 45;
    if (normalizeSearch(it.sub || '').includes(term)) return 30;
    return 0;
}

/** All entries matching `term` (Vietnamese accent-insensitive), best score first. */
export function searchItems(items, term) {
    const t = normalizeSearch(term || '');
    if (!t || !items) return [];
    const scored = [];
    for (const it of items) {
        const score = scoreItem(it, t);
        if (score) scored.push({ score, it });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map(x => x.it);
}
