import {
    signInWithEmailAndPassword, signOut, onAuthStateChanged,
    setPersistence, browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { collection, getDocs, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { adminAuth as auth, adminDb as db } from './admin-firebase.js';
import { escapeHtml, friendlyError } from '../../assets/js/utils.js';
import { hooks, confirmDialog } from './common.js';
import {
    booksData, unitsData, vocabData, phrasalData, prepData,
    wordformData, patternData, wordexpData,
    fetchAll, assignData, loadedNames, addPaginationControls,
    populateBookSelects, populateUnitSelects
} from './data.js';
import {
    renderBooks, renderUnits, renderVocab, renderPhrasal,
    renderPrep, renderWordform, renderPattern, renderWordexp
} from './crud.js';
import { initTinyMCE, loadGrammarData, loadPronunciationData, treeManagers } from './trees.js';
import './tools.js';
import { initMigration } from './migrate.js';
import { updateVerifyNotice } from './verify-email.js';

/**
 * ⚠️ ADMIN WHITELIST — only these accounts may open the admin panel.
 * Put the email/password account you created in
 * Firebase Console → Authentication → Users here (lowercase).
 * Any other signed-in account (e.g. a learner's Google account) is
 * immediately signed out of THIS panel.
 */
const ADMIN_EMAILS = [
    'dangkhoado16@gmail.com',
    'huynhtkimthao2608@gmail.com'
];

/**
 * Admin sessions live in sessionStorage (per-tab) so they NEVER share the
 * persisted learner session of the public site on the same origin:
 *  - signing in here does NOT sign in the study site
 *  - signing out on the study site does NOT kill this admin tab
 * Trade-off: closing every admin tab requires signing in again.
 * Top-level await guarantees persistence is applied BEFORE auth state is restored.
 */
try {
    await setPersistence(auth, browserSessionPersistence);
} catch (err) {
    console.warn('[auth] persistence change failed:', err?.code);
}

initMigration();

/* =========================================================
   DOM ELEMENTS + GLOBAL STATE
   ========================================================= */
const loginSection = document.getElementById('login-section');
const dashboardSection = document.getElementById('dashboard-section');
const loginForm = document.getElementById('login-form');
const logoutBtn = document.getElementById('logout-btn');
const loginError = document.getElementById('login-error');

// Prevent negative numbers on all number inputs globally
document.addEventListener('keydown', (e) => {
    if (e.target && e.target.type === 'number') {
        if (e.key === '-' || e.key === 'e' || e.key === '+' || e.key === '.') {
            e.preventDefault();
        }
    }
});
document.addEventListener('input', (e) => {
    if (e.target && e.target.type === 'number') {
        if (e.target.value !== '' && parseInt(e.target.value) < 1) {
            e.target.value = 1;
        }
    }
});

const navItems = document.querySelectorAll('.nav-item');
const tabPanes = document.querySelectorAll('.tab-pane');

const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
const adminSidebar = document.getElementById('admin-sidebar');
// Below 992px the sidebar is a top bar and its button opens the menu (css: .menu-open)
const phoneMenu = matchMedia('(max-width: 992px)');
function setPhoneMenu(open) {
    adminSidebar.classList.toggle('menu-open', open);
    sidebarToggleBtn.setAttribute('aria-expanded', String(open));
}
if (sidebarToggleBtn && adminSidebar) {
    if (localStorage.getItem('admin-sidebar-collapsed') === 'true') {
        adminSidebar.classList.add('collapsed');
    }
    sidebarToggleBtn.addEventListener('click', () => {
        if (phoneMenu.matches) { setPhoneMenu(!adminSidebar.classList.contains('menu-open')); return; }
        adminSidebar.classList.toggle('collapsed');
        sidebarToggleBtn.setAttribute('aria-expanded', String(!adminSidebar.classList.contains('collapsed')));
        localStorage.setItem('admin-sidebar-collapsed', String(adminSidebar.classList.contains('collapsed')));
    });
    const syncMenu = () => {
        setPhoneMenu(false);
        if (!phoneMenu.matches) sidebarToggleBtn.setAttribute('aria-expanded', String(!adminSidebar.classList.contains('collapsed')));
    };
    phoneMenu.addEventListener('change', syncMenu);
    syncMenu();
}

// Modal dirty tracking
window.isModalDirty = false;
document.addEventListener('input', (e) => {
    if (e.target.closest('.modal')) window.isModalDirty = true;
});
document.addEventListener('change', (e) => {
    if (e.target.closest('.modal')) window.isModalDirty = true;
});

const closeBtns = document.querySelectorAll('.close-modal');
closeBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
        if (window.isModalDirty) {
            const ok = await confirmDialog({
                title: 'Discard changes?',
                message: 'You have unsaved changes. Close anyway?',
                confirmText: 'Discard'
            });
            if (!ok) return;
        }
        window.closeModalOverlay(e.target.getAttribute('data-target'));
    });
});

// Esc closes the topmost open modal (with dirty check). Capture phase: an open
// editor dialog or menu is still there to be seen, and gets Esc for itself.
document.addEventListener('keydown', async (e) => {
    if (e.key !== 'Escape' || e.target.closest?.('.tox-dialog, .tox-menu, .tox-tinymce-aux')) return;
    const openModals = [...document.querySelectorAll('.modal')].filter(m => m.style.display === 'flex');
    if (!openModals.length) return;
    const top = openModals[openModals.length - 1];
    if (top.id === 'confirm-modal') { top._resolve?.(false); return; }
    if (window.isModalDirty) {
        const ok = await confirmDialog({
            title: 'Discard changes?',
            message: 'You have unsaved changes. Close anyway?',
            confirmText: 'Discard'
        });
        if (!ok) return;
    }
    window.closeModalOverlay(top);
}, true);

/* =========================================================
   TABS
   ========================================================= */
navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(nav => { nav.classList.remove('active'); nav.removeAttribute('aria-current'); });
        tabPanes.forEach(tab => tab.style.display = 'none');

        item.classList.add('active');
        item.setAttribute('aria-current', 'page');
        if (phoneMenu.matches) { setPhoneMenu(false); window.scrollTo(0, 0); }
        document.getElementById(item.getAttribute('data-tab')).style.display = 'block';

        // Lazy-load heavy tabs on first visit
        if (item.dataset.tab === 'tab-grammar') {
            initTinyMCE();
            loadGrammarData();
        } else if (item.dataset.tab === 'tab-pronunciation') {
            initTinyMCE();
            loadPronunciationData();
        } else if (item.dataset.tab === 'tab-settings') {
            renderAuditLog();
        }
    });
});

/* =========================================================
   AUTH
   ========================================================= */
onAuthStateChanged(auth, async (user) => {
    // Enforce the admin whitelist: any other authenticated account
    // (e.g. a learner's Google account) is rejected and signed out here.
    if (user && !ADMIN_EMAILS.includes((user.email || '').toLowerCase())) {
        await signOut(auth);
        loginSection.style.display = 'flex';
        dashboardSection.style.display = 'none';
        const errEl = document.getElementById('login-error');
        if (errEl) {
            errEl.innerText = `“${user.email}” does not have admin access. Sign in with the administrator account.`;
        }
        return;
    }

    if (user) {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'flex';
        const emailEl = document.getElementById('admin-user-email');
        if (emailEl) emailEl.textContent = user.email || '';
        if (emailEl) emailEl.title = `Signed in as ${user.email || 'unknown'}`;
        updateVerifyNotice(user);
        loadData();
        loadGrammarData(); // both also feed the dashboard numbers
        loadPronunciationData();
        renderAuditLog();
    } else {
        loginSection.style.display = 'flex';
        dashboardSection.style.display = 'none';
    }
});

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.innerText = '';
    const email = document.getElementById('email').value.trim().toLowerCase();
    const password = document.getElementById('password').value;

    // Fast-fail: don't even hit Auth for non-admin emails
    if (!ADMIN_EMAILS.includes(email)) {
        loginError.innerText = 'This email is not an administrator account.';
        return;
    }

    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        console.error(error);
        loginError.innerText = friendlyError(error);
    }
});

logoutBtn.addEventListener('click', () => {
    signOut(auth);
});



const LIST_IDS = {
    books: 'books-list', units: 'units-list', vocabularies: 'vocab-list', phrasal_verbs: 'phrasal-list',
    prep_phrases: 'prep-list', word_formations: 'wordform-list', word_patterns: 'pattern-list', word_expansions: 'wordexp-list'
};

/* Phones show each table row as a card: every cell then needs its column name
   (css: attr(data-label)), and every checkbox a name of its own. */
document.querySelectorAll('.data-table').forEach(table => {
    const heads = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
    const label = () => {
        for (const row of table.tBodies[0].rows) {
            if (row.cells.length !== heads.length) continue;
            [...row.cells].forEach((cell, i) => { cell.dataset.label = heads[i]; });
            const name = (row.querySelector('strong') || row.cells[2])?.textContent.trim().slice(0, 60);
            row.querySelector('.bulk-check')?.setAttribute('aria-label', `Select ${name}`);
        }
    };
    new MutationObserver(label).observe(table.tBodies[0], { childList: true });
});

async function loadData() {
    const results = await Promise.allSettled([
        fetchAll("books"), fetchAll("units"), fetchAll("vocabularies"),
        fetchAll("phrasal_verbs"), fetchAll("prep_phrases"), fetchAll("word_formations"),
        fetchAll("word_patterns"), fetchAll("word_expansions")
    ]);
    const names = ["books", "units", "vocabularies", "phrasal_verbs", "prep_phrases", "word_formations", "word_patterns", "word_expansions"];
    const failed = [];
    results.forEach((r, i) => {
        if (r.status === 'fulfilled') {
            assignData(names[i], r.value);
        } else {
            console.error(`Error loading ${names[i]}:`, r.reason);
            failed.push(names[i]);
        }
    });
    if (failed.length) {
        const reason = results.find(r => r.status === 'rejected').reason;
        window.showToast(`Could not load ${failed.join(', ')}: ${friendlyError(reason)}`, 'error');
    }

    renderBooks();
    renderUnits();
    populateBookSelects();
    populateUnitSelects();
    addPaginationControls();
    renderVocab();
    renderPhrasal();
    renderPrep();
    renderWordform();
    renderPattern();
    renderWordexp();
    // "No books found" would be wrong for a list that never arrived
    failed.filter(name => !loadedNames.has(name)).forEach(name => {
        const body = document.getElementById(LIST_IDS[name]);
        if (body) body.innerHTML = '<tr><td colspan="6" class="empty-row">Could not load this list. Check your connection and reload the page.</td></tr>';
    });
    updateDashboardStats();
    renderWordsPerBook();
}

/** Reload only what a given collection affects. */
async function reloadDataFor(collName) {
    try {
        if (collName === 'grammar_categories' || collName === 'grammar_lessons' || collName === 'grammar_units') {
            await loadGrammarData();
            return;
        }
        if (collName === 'pronunciation_categories' || collName === 'pronunciation_lessons' || collName === 'pronunciation_units') {
            await loadPronunciationData();
            return;
        }
        const targets = {
            books: ["books"], units: ["units"],
            vocabularies: ["vocabularies"], phrasal_verbs: ["phrasal_verbs"],
            prep_phrases: ["prep_phrases"], word_formations: ["word_formations"],
            word_patterns: ["word_patterns"], word_expansions: ["word_expansions"],
            lexical_expansions: ["word_expansions"]
        };
        const names = targets[collName] || Object.values(targets).flat();
        const unique = [...new Set(names)];
        const values = await Promise.all(unique.map(fetchAll));
        values.forEach((v, i) => assignData(unique[i], v));
        renderBooks(); renderUnits();
        populateBookSelects(); populateUnitSelects();
        renderVocab(); renderPhrasal(); renderPrep(); renderWordform(); renderPattern(); renderWordexp();
        updateDashboardStats();
    } catch (err) {
        console.error(err);
        window.showToast(friendlyError(err), 'error');
    }
}


/* =========================================================
   DASHBOARD STATS
   ========================================================= */
function updateDashboardStats() {
    const set = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerText = val ?? 0;
    };
    set('stat-books', loadedNames.has('books') ? booksData.length : '–');
    set('stat-units', loadedNames.has('units') ? unitsData.length : '–');
    set('stat-vocab', loadedNames.has('vocabularies') ? vocabData.length : '–');
    set('stat-phrasal', loadedNames.has('phrasal_verbs') ? phrasalData.length : '–');
    set('stat-grammar', treeManagers.grammar.state.loaded ? treeManagers.grammar.state.lessons.length : '–');
    set('stat-pronunciation', treeManagers.pronunciation.state.loaded ? treeManagers.pronunciation.state.lessons.length : '–');

    // Draft items across every managed collection
    const allArrays = [booksData, unitsData, vocabData, phrasalData, prepData,
        wordformData, patternData, wordexpData,
        treeManagers?.grammar.state.categories, treeManagers?.grammar.state.lessons,
        treeManagers?.grammar.state.units, treeManagers?.pronunciation.state.categories,
        treeManagers?.pronunciation.state.lessons, treeManagers?.pronunciation.state.units];
    const drafts = allArrays.reduce((n, arr) =>
        n + (Array.isArray(arr) ? arr.filter(x => x.status === 'draft').length : 0), 0);
    set('stat-drafts', drafts);
}

/** Words-per-book horizontal bars for the dashboard. */
async function renderWordsPerBook() {
    const panel = document.getElementById('words-per-book-panel');
    if (!panel) return;
    try {
        const perBook = new Map();
        booksData.forEach(b => perBook.set(b.id, { title: b.title || 'Untitled', count: 0 }));
        const unitBook = new Map(unitsData.map(u => [u.id, u.bookId]));
        vocabData.forEach(v => {
            const bid = unitBook.get(v.unitId);
            if (bid && perBook.has(bid)) perBook.get(bid).count++;
        });
        const rows = [...perBook.values()].filter(r => r.count > 0)
            .sort((a, b) => b.count - a.count);
        if (!rows.length) {
            panel.innerHTML = '<p class="qa-hint">No vocabulary yet.</p>';
            return;
        }
        const max = Math.max(...rows.map(r => r.count));
        panel.innerHTML = rows.map(r => `
            <div class="wpb-row">
                <span class="wpb-title" title="${escapeHtml(r.title)}">${escapeHtml(r.title)}</span>
                <div class="wpb-track"><div class="wpb-fill" style="width:${Math.round((r.count / max) * 100)}%"></div></div>
                <span class="wpb-count">${r.count}</span>
            </div>`).join('');
    } catch (e) {
        console.warn('[stats] words-per-book failed:', e);
        panel.innerHTML = '<p class="qa-hint">Could not load words-per-book stats.</p>';
    }
}
window.renderWordsPerBook = renderWordsPerBook;

/* ---------- Audit log viewer (Settings tab) ---------- */
async function renderAuditLog() {
    const tbodyEl = document.getElementById('audit-list');
    if (!tbodyEl) return;
    tbodyEl.innerHTML = '<tr class="skeleton-row"><td colspan="5"><span class="skeleton-line" style="width: 85%"></span></td></tr><tr class="skeleton-row"><td colspan="5"><span class="skeleton-line" style="width: 62%"></span></td></tr>';
    try {
        const snap = await getDocs(query(collection(db, 'audit_logs'), orderBy('ts', 'desc'), limit(50)));
        if (!snap.docs.length) {
            tbodyEl.innerHTML = '<tr><td colspan="5" class="empty-row">No activity recorded yet.</td></tr>';
            return;
        }
        tbodyEl.innerHTML = snap.docs.map(d => {
            const a = d.data();
            const when = a.ts?.toDate ? a.ts.toDate().toLocaleString() : '';
            return `<tr>
                <td>${escapeHtml(when)}</td>
                <td>${escapeHtml(a.actor || '')}</td>
                <td><span class="badge">${escapeHtml(a.action || '')}</span></td>
                <td>${escapeHtml(a.coll || '')}</td>
                <td>${escapeHtml(a.label || '')}</td>
            </tr>`;
        }).join('');
    } catch (e) {
        console.warn('[audit] read failed:', e?.code);
        tbodyEl.innerHTML = `<tr><td colspan="5" class="empty-row">Could not load audit log (${escapeHtml(e?.code || 'error')}). Check Firestore rules.</td></tr>`;
    }
}
document.getElementById('audit-refresh-btn')?.addEventListener('click', renderAuditLog);

// refresh bars whenever data reloads
const _origReloadForWpb = reloadDataFor;
reloadDataFor = async function (c) { await _origReloadForWpb(c); renderWordsPerBook(); };
hooks.reload = reloadDataFor;
hooks.updateStats = updateDashboardStats;

/* =========================================================
   DARK MODE
   ========================================================= */
const dmBtn = document.getElementById('admin-dark-mode-btn');
if (dmBtn) {
    const dmIcon = document.getElementById('admin-dm-icon');
    const dmLabel = dmBtn.querySelector('.nav-text');
    const applyDarkIcon = (dark) => {
        if (dmIcon) dmIcon.className = dark ? 'fas fa-sun' : 'fas fa-moon';
        if (dmLabel) dmLabel.textContent = dark ? 'Light Mode' : 'Dark Mode';
        dmBtn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    };
    applyDarkIcon(document.documentElement.getAttribute('data-theme') === 'dark');
    dmBtn.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('admin-theme-dark', 'false');
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('admin-theme-dark', 'true');
        }
        applyDarkIcon(!isDark);
    });
}
