import { collection, getDoc, addDoc, doc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { adminAuth as auth, adminDb as db } from './admin-firebase.js';
import { escapeHtml, friendlyError } from '../../assets/js/utils.js';

/** Cross-module hooks wired by app.js (avoids circular imports). */
export const hooks = {
    reload: async () => {},
    logAudit: async () => {},
    updateStats: () => {}
};

/* =========================================================
   TINY MCE CLEANUP
   ========================================================= */
window.closeTinyMCEPopups = function () {
    try {
        if (typeof tinymce !== 'undefined' && tinymce.editors) {
            Array.from(tinymce.editors).forEach(ed => {
                if (ed && ed.fire) ed.fire('blur');
            });
            document.querySelectorAll('.tox-tinymce-aux').forEach(aux => {
                aux.innerHTML = '';
            });
        }
    } catch (e) {
        console.warn('Silent error in closeTinyMCEPopups:', e);
    }
};

/* =========================================================
   GENERIC UI HELPERS
   ========================================================= */

/** Close any modal overlay consistently (single source of truth). */
window.closeModalOverlay = function (modalOrId) {
    const modal = typeof modalOrId === 'string' ? document.getElementById(modalOrId) : modalOrId;
    if (modal) {
        modal.style.display = 'none';
    }
    syncBodyModalState();
    window.closeTinyMCEPopups();
    window.isModalDirty = false;
    if (window.__modalReturnFocus && document.contains(window.__modalReturnFocus)) {
        window.__modalReturnFocus.focus();
    }
    window.__modalReturnFocus = null;
};

/** Keep body scroll locked while ANY modal is still open (confirm-on-top safe). */
function syncBodyModalState() {
    const anyOpen = [...document.querySelectorAll('.modal')].some(m => m.style.display === 'flex');
    document.body.classList.toggle('modal-open', anyOpen);
}

/* ---- Modal focus management (Tab trap + focus restore) ----
   TinyMCE-safe: when focus sits inside the editor iframe or a .tox-* popup,
   activeElement is outside the modal element and the handler steps aside,
   letting the browser's native tab order apply. */
const MODAL_FOCUSABLE = 'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function topmostOpenModal() {
    const open = [...document.querySelectorAll('.modal')].filter(m => m.style.display === 'flex');
    return open[open.length - 1] || null;
}

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const modal = topmostOpenModal();
    if (!modal) return;
    const active = document.activeElement;
    if (!active || active.tagName === 'IFRAME' || !modal.contains(active)) return;
    const items = [...modal.querySelectorAll(MODAL_FOCUSABLE)]
        .filter(el => el.offsetParent !== null && el.getAttribute('aria-hidden') !== 'true');
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
});
// Legacy alias used by inline handlers
window.closeModal = function (id) { window.closeModalOverlay(id); };

export function openModal(modal) {
    window.__modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const heading = modal.querySelector('h2, h3');
    if (heading) {
        if (!heading.id) heading.id = modal.id + '-title';
        modal.setAttribute('aria-labelledby', heading.id);
    }
    modal.style.display = 'flex';
    document.body.classList.add('modal-open');
    window.isModalDirty = false;
    const content = modal.querySelector('.modal-content');
    if (content) content.scrollTop = 0;
    setTimeout(() => {
        const target = modal.querySelector('form input[type="text"], form textarea') || modal.querySelector('form select, form input:not([type="hidden"]):not([type="checkbox"])');
        if (target) target.focus();
    }, 100);
}

/** Toast with optional action button (e.g. Undo). */
window.showToast = function (message, type = 'success', action = null) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast ' + type;

    let icon = '';
    if (type === 'success') icon = '<i aria-hidden="true" class="fas fa-check-circle" style="color: #4caf50;"></i>';
    else if (type === 'error') icon = '<i aria-hidden="true" class="fas fa-exclamation-circle" style="color: #d32f2f;"></i>';
    else icon = '<i aria-hidden="true" class="fas fa-info-circle" style="color: #2196f3;"></i>';

    const inner = document.createElement('div');
    inner.style.cssText = 'display:flex; align-items:center; gap:10px;';
    const ic = document.createElement('span');
    ic.innerHTML = icon;
    const msg = document.createElement('span');
    msg.className = 'toast-message';
    msg.textContent = message;
    inner.appendChild(ic);
    inner.appendChild(msg);

    if (action?.label) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'toast-action-btn';
        btn.textContent = action.label;
        btn.addEventListener('click', () => { action.onClick?.(); dismiss(); });
        inner.appendChild(btn);
    }

    toast.appendChild(inner);
    container.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);

    let dismissed = false;
    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    };
    setTimeout(dismiss, action ? 6500 : 3000);
}

/** Promise-based confirmation dialog replacing native confirm(). */
let _confirmEls = null;
function ensureConfirmOverlay() {
    if (_confirmEls) return _confirmEls;
    const overlay = document.createElement('div');
    overlay.className = 'modal confirm-overlay';
    overlay.id = 'confirm-modal';
    overlay.innerHTML = `
        <div class="modal-content confirm-box" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title">Please confirm</h3>
            <p id="confirm-message"></p>
            <div class="confirm-actions">
                <button type="button" class="btn-secondary" id="confirm-cancel">Cancel</button>
                <button type="button" class="btn-primary btn-danger" id="confirm-ok">Delete</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay._resolve?.(false);
    });
    document.getElementById('confirm-cancel').addEventListener('click', () => overlay._resolve?.(false));
    document.getElementById('confirm-ok').addEventListener('click', () => overlay._resolve?.(true));
    _confirmEls = overlay;
    return overlay;
}

export function confirmDialog({ title = 'Please confirm', message = '', confirmText = 'Delete', danger = true } = {}) {
    const overlay = ensureConfirmOverlay();
    overlay.querySelector('#confirm-title').textContent = title;
    overlay.querySelector('#confirm-message').textContent = message;
    const okBtn = overlay.querySelector('#confirm-ok');
    okBtn.textContent = confirmText;
    okBtn.classList.toggle('btn-danger', danger);
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    overlay.style.display = 'flex';
    document.body.classList.add('modal-open');
    okBtn.focus();
    return new Promise((resolve) => {
        overlay._resolve = (val) => {
            overlay._resolve = null;
            overlay.style.display = 'none';
            syncBodyModalState();
            if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
            resolve(val);
        };
    });
}

/** Form submit wrapper: prevents double-submit and shows busy state. */
export function onSubmit(form, handler) {
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        if (btn && btn.dataset.busy === '1') return;
        let origHtml = '';
        if (btn) {
            origHtml = btn.innerHTML;
            btn.dataset.busy = '1';
            btn.disabled = true;
            btn.innerHTML = '<i aria-hidden="true" class="fas fa-spinner fa-spin"></i> Saving…';
        }
        try {
            await handler();
        } catch (err) {
            console.error(err);
            window.showToast(friendlyError(err), 'error');
        } finally {
            if (btn) {
                btn.dataset.busy = '';
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    });
}

/** Add audit timestamps to every write. */
export function stampCreate(data) {
    return { ...data, status: data.status || 'published', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
}
export function stampUpdate(data) {
    return { ...data, updatedAt: serverTimestamp() };
}

/** Client-side duplicate detection against already-loaded data. */
export function isDuplicate(items, match, excludeId) {
    return items.some(x => x.id !== excludeId && match(x));
}

export function dupToast(label) {
    window.showToast(`A ${label} with these details already exists.`, 'error');
}

/** Collections that may hold a record with this id. A word expansion can exist
 *  in both the current and the legacy collection: deleting only one of them
 *  would make the other copy show up again. */
export function deleteTargets(collName) {
    return /^(word|lexical)_expansions$/.test(collName)
        ? ['word_expansions', 'lexical_expansions'] : [collName];
}

/** Delete helper: confirm dialog + undo toast. */
export async function performDelete(collName, id, label, extraWarning = '') {
    const ok = await confirmDialog({
        title: `Delete this ${label}?`,
        message: `This will permanently remove the ${label}.${extraWarning ? ' ' + extraWarning : ''}`,
        confirmText: 'Delete'
    });
    if (!ok) return;
    try {
        const snaps = await Promise.all(deleteTargets(collName).map(c => getDoc(doc(db, c, id))));
        const saved = snaps.filter(s => s.exists()).map(s => ({ ref: s.ref, data: s.data() }));
        const removal = writeBatch(db);
        saved.forEach(({ ref }) => removal.delete(ref));
        await removal.commit();
        await logAudit('delete', collName, id, label);
        if (saved.length) {
            window.showToast(`${label} deleted.`, 'success', {
                label: 'Undo',
                onClick: async () => {
                    try {
                        const restore = writeBatch(db);
                        saved.forEach(({ ref, data }) => restore.set(ref, data));
                        await restore.commit();
                        await logAudit('restore', collName, id, label);
                        await hooks.reload(collName);
                        window.showToast('Delete undone.', 'success');
                    } catch (err) {
                        console.error(err);
                        window.showToast(friendlyError(err), 'error');
                    }
                }
            });
        } else {
            window.showToast(`${label} deleted.`, 'success');
        }
        await hooks.reload(collName);
    } catch (error) {
        console.error(error);
        window.showToast(friendlyError(error), 'error');
    }
}


/** Resolve a site-root-relative asset path for use inside /admin/.
 *  Remote URLs and data/blob URIs pass through untouched. */
export function assetUrl(path) {
    const p = path || 'assets/images/book_cover.webp';
    if (/^(https?:|data:|blob:)/i.test(p)) return p;
    return '../' + String(p).replace(/^\//, '');
}

export async function logAudit(action, coll, docId, label = '') {
    try {
        await addDoc(collection(db, 'audit_logs'), {
            actor: auth.currentUser?.email || 'unknown',
            action, coll,
            docId: String(docId || ''),
            label: String(label || '').slice(0, 200),
            ts: serverTimestamp()
        });
    } catch (e) {
        console.warn('[audit] write skipped:', e?.code || e?.message);
    }
}

/** Order as a number: the value comes from the database or an imported file. */
export const orderNum = (item) => Number(item?.order) || 0;

/** Row buttons: Edit stays visible, the rest sits in a "more" menu.
 *  `fns` holds the names of the global handlers: { edit, duplicate?, remove }. */
export function rowActions(coll, item, name, fns) {
    const id = escapeHtml(item.id);
    const label = escapeHtml(name || 'this item');
    const menuId = `row-menu-${coll}-${id}`;
    const url = publicUrlFor(coll, item);
    return `
        <div class="row-actions">
            <button type="button" class="btn-secondary btn-small" onclick="${fns.edit}('${id}')" aria-label="Edit ${label}"><i aria-hidden="true" class="fas fa-pen"></i> Edit</button>
            <button type="button" class="btn-secondary btn-small row-more" popovertarget="${menuId}" aria-label="More actions for ${label}" title="More actions"><i aria-hidden="true" class="fas fa-ellipsis-h"></i></button>
            <div id="${menuId}" class="row-menu" popover>
                ${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener"><i aria-hidden="true" class="fas fa-external-link-alt"></i> View on site</a>` : ''}
                ${fns.duplicate ? `<button type="button" onclick="${fns.duplicate}('${id}')"><i aria-hidden="true" class="fas fa-copy"></i> Duplicate</button>` : ''}
                <button type="button" class="row-menu-danger" onclick="${fns.remove}('${id}')"><i aria-hidden="true" class="fas fa-trash"></i> Delete</button>
            </div>
        </div>`;
}

// Open the menu next to its button, upwards when there is no room below
document.addEventListener('beforetoggle', (e) => {
    const menu = e.target;
    if (!menu.classList?.contains('row-menu') || e.newState !== 'open') return;
    const r = menu.previousElementSibling.getBoundingClientRect();
    const root = document.documentElement;
    const up = r.bottom + 170 > root.clientHeight;
    menu.style.right = `${Math.max(8, root.clientWidth - r.right)}px`;
    menu.style.top = up ? 'auto' : `${r.bottom + 4}px`;
    menu.style.bottom = up ? `${root.clientHeight - r.top + 4}px` : 'auto';
}, true);
const closeRowMenu = () => document.querySelector('.row-menu:popover-open')?.hidePopover();
// Capture: the menu closes first, so focus is back on its button when a dialog opens
document.addEventListener('click', (e) => { if (e.target.closest?.('.row-menu')) closeRowMenu(); }, true);
document.addEventListener('scroll', closeRowMenu, true);

/** Remove a repeated row inside a form; counts as an unsaved change. */
window.removeFormRow = (btn) => {
    btn.parentElement.remove();
    window.isModalDirty = true;
};

/** Map a record to its public page so admins can preview it on the site. */
export function publicUrlFor(coll, item) {
    if (!item) return null;
    const u = item.unitId ? encodeURIComponent(item.unitId) : null;
    const id = encodeURIComponent(item.id || '');
    switch (coll) {
        case 'books': return '../book.html';
        case 'units': return item.bookId ? `../units.html?bookId=${encodeURIComponent(item.bookId)}` : null;
        case 'vocabularies': return u && `../unit_detail.html?id=${u}`;
        case 'phrasal_verbs': return u && `../unit_phrasal.html?id=${u}`;
        case 'prep_phrases': return u && `../unit_prep.html?id=${u}`;
        case 'word_formations': return u && `../unit_wordform.html?id=${u}`;
        case 'word_patterns': return u && `../unit_pattern.html?id=${u}`;
        case 'word_expansions': return u && `../unit_wordexp.html?id=${u}`;
        case 'lexical_expansions': return u && `../unit_wordexp.html?id=${u}`; // legacy name
        case 'grammar_categories': return '../grammar.html';
        case 'grammar_lessons': return `../grammar_lesson.html?id=${id}&type=lesson`;
        case 'grammar_units': return `../grammar_lesson.html?id=${id}&type=unit`;
        case 'pronunciation_categories': return '../pronunciation.html';
        case 'pronunciation_lessons': return `../pronunciation_lesson.html?id=${id}&type=lesson`;
        case 'pronunciation_units': return `../pronunciation_lesson.html?id=${id}&type=unit`;
        default: return null;
    }
}

/**
 * Generic row drag-reorder for admin tables.
 * tbody rows must be <tr draggable="true" data-id>; calls persist(idsInNewOrder).
 */
export function enableDragReorder(tbody, persist) {
    let dragging = null;
    let before = [];      // row order at the start, put back when the drag is cancelled
    let dropped = false;

    tbody.addEventListener('dragstart', (e) => {
        const tr = e.target.closest('tr[draggable="true"]');
        if (!tr) return;
        dragging = tr;
        before = [...tbody.children];
        dropped = false;
        tr.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', ''); } catch { /* IE */ }
    });

    tbody.addEventListener('dragover', (e) => {
        if (!dragging) return;
        e.preventDefault();
        const over = e.target.closest('tr[draggable="true"]');
        if (!over || over === dragging) return;
        const rect = over.getBoundingClientRect();
        const above = (e.clientY - rect.top) < rect.height / 2;
        over.parentNode.insertBefore(dragging, above ? over : over.nextSibling);
    });

    tbody.addEventListener('drop', (e) => {
        if (!dragging) return;
        e.preventDefault();
        dropped = true;
    });

    tbody.addEventListener('dragend', () => {
        if (!dragging) return;
        dragging.classList.remove('dragging');
        if (!dropped) { // Esc, or let go outside the table
            dragging = null;
            tbody.append(...before);
            return;
        }
        const ids = [...tbody.querySelectorAll('tr[draggable="true"]')]
            .map(tr => tr.dataset.id).filter(Boolean);
        dragging = null;
        if (ids.length) persist(ids);
    });
}
