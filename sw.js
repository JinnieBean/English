/* Thor's Notes service worker — PWA offline-lite (Phase D)
 *
 * Strategy:
 *  - Navigation requests: network-first, fall back to cache, then offline.html
 *  - Same-origin js/css: network-first (code fixes appear on the next
 *    reload), precached copy kept as the offline fallback
 *  - Other static assets (images/fonts/CDN): stale-while-revalidate
 *  - Never intercept /admin/** (keep the CMS always fresh) or non-GET
 */
const CACHE = 'tn-cache-v63';
const OFFLINE_URL = 'offline.html';

const PRECACHE = [
    './',
    'index.html',
    'english.html',
    'book.html',
    'units.html',
    'unit_detail.html',
    'unit_phrasal.html',
    'unit_prep.html',
    'unit_wordform.html',
    'unit_pattern.html',
    'unit_wordexp.html',
    'grammar.html',
    'grammar_lesson.html',
    'pronunciation.html',
    'pronunciation_lesson.html',
    'pronunciation_ipa.html',
    'chinese.html',
    'chinese_hsk1.html',
    'chinese_lesson.html',
    'chinese_vocab.html',
    'chinese_grammar.html',
    'chinese_pinyin.html',
    'chinese_tones.html',
    'chinese_chart.html',
    'chinese_sounds.html',
    'chinese_hanzi.html',
    'chinese_numbers.html',
    'chinese_time.html',
    'chinese_greetings.html',
    'review.html',
    'mylearning.html',
    'bookmarks.html',
    'search.html',
    '404.html',
    OFFLINE_URL,
    'manifest.webmanifest',
    'assets/css/style.css',
    'assets/css/courses.css',
    'assets/css/english.css',
    'assets/css/grammar-styles.css',
    'assets/css/ipa-chart.css',
    'assets/css/chinese.css',
    'assets/js/ui.js',
    'assets/js/tab-lens.js',
    'assets/js/unit-tabs.js',
    'assets/js/first-paint.js',
    'assets/js/syllable-pop.js',
    'assets/js/main.js',
    'assets/js/utils.js',
    'assets/js/firebase-config.js',
    'assets/js/progress-store.js',
    'assets/js/content-tree.js',
    'assets/js/grammar.js',
    'assets/js/pronunciation.js',
    'assets/js/ipa-chart.js',
    'assets/js/chinese-audio.js',
    'assets/js/chinese-exercise.js',
    'assets/js/chinese-grammar.js',
    'assets/js/chinese-hsk1-data.js',
    'assets/js/chinese-hsk1-store.js',
    'assets/js/chinese-hsk1-view.js',
    'assets/js/chinese-hsk1.js',
    'assets/js/chinese-lesson.js',
    'assets/js/chinese-speech.js',
    'assets/js/chinese-vocab.js',
    'assets/js/chinese-chart.js',
    'assets/js/chinese-pinyin.js',
    'assets/js/chinese-hanzi.js',
    'assets/js/chinese-hanzi-data.js',
    'assets/js/chinese-notes.js',
    'assets/js/chinese-numbers.js',
    'assets/js/chinese-number-reader.js',
    'assets/js/chinese-time.js',
    'assets/js/chinese-time-reader.js',
    'assets/js/chinese-greetings.js',
    'assets/js/chinese-phrases.js',
    'assets/js/chinese-nav.js',
    'assets/js/chinese-quiz.js',
    'assets/js/chinese-tones.js',
    'assets/js/chinese-sounds.js',
    'assets/js/chinese-sound-pairs.js',
    'assets/js/chinese-pinyin-data.js',
    'assets/js/review.js',
    'assets/js/mylearning.js',
    'assets/js/bookmarks.js',
    'assets/js/card-loader.js',
    'assets/js/idb-cache.js',
    'assets/js/search-index.js',
    'assets/js/search.js',
    'assets/images/english-pronunciation.webp',
    'assets/images/english-conversation.webp',
    'assets/images/english-vocabulary.webp',
    'assets/images/english-grammar.webp',
    'assets/images/chinese-pinyin.webp',
    'assets/images/chinese-tones.webp',
    'assets/images/chinese-sounds.webp',
    'assets/images/chinese-chart.webp',
    'assets/images/chinese-hanzi.webp',
    'assets/images/chinese-numbers.webp',
    'assets/images/chinese-time.webp',
    'assets/images/chinese-greetings.webp',
    'assets/images/book_cover.webp',
    'assets/images/book_toeic_600.webp',
    'assets/images/logo.png',
    'assets/images/icon-192.png',
    'assets/images/icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        // Add individually so one failure doesn't abort the whole install
        await Promise.allSettled(PRECACHE.map(u => cache.add(new Request(u, { cache: 'reload' }))));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.pathname.includes('/admin/') || url.pathname.endsWith('/admin')) return;
    // Firestore/Google APIs must always hit the network
    if (url.hostname.includes('googleapis.com') && url.pathname.includes('firestore')) return;

    // Page navigations: network first, cached copy as fallback
    if (req.mode === 'navigate') {
        // Removed pages (Basics was deleted 2026): never serve these from
        // an older cache version — always go to the network (404 is fine).
        if (/\/basics(_topic)?\.html$/i.test(url.pathname)) {
            event.respondWith(fetch(req));
            return;
        }
        event.respondWith((async () => {
            const cache = await caches.open(CACHE);
            try {
                const fresh = await fetch(req);
                if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
                return fresh;
            } catch {
                const cached = await cache.match(req.url, { ignoreSearch: true });
                if (cached) return cached;
                const offline = await cache.match(OFFLINE_URL);
                return offline || Response.error();
            }
        })());
        return;
    }

    // Same-origin app code (js/css): network-first so edits show up on the
    // very next reload instead of being served stale from cache.
    if (url.origin === location.origin && /\.(mjs|js|css)$/i.test(url.pathname)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE);
            try {
                const fresh = await fetch(req);
                if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
                return fresh;
            } catch {
                return (await cache.match(req, { ignoreVary: true })) || Response.error();
            }
        })());
        return;
    }

    // Same-origin + font/static CDNs: stale-while-revalidate
    const cacheable =
        url.origin === location.origin ||
        url.hostname.endsWith('gstatic.com') ||
        url.hostname.endsWith('googleapis.com') ||
        url.hostname.endsWith('.wordpress.com') || // book covers
        url.hostname.endsWith('ldoceonline.com');
    if (!cacheable) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(req, { ignoreVary: true });
        const network = fetch(req).then(res => {
            if (res && (res.ok || res.type === 'opaque')) {
                cache.put(req, res.clone()).catch(() => {});
            }
            return res;
        }).catch(() => null);

        if (cached) {
            network.catch(() => {});
            return cached;
        }
        const fresh = await network;
        return fresh || Response.error();
    })());
});
