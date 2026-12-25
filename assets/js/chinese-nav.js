/* Grouped links in the sidebar of the Chinese pages. On desktop and in the phone
 * drawer a group unfolds in place; in the phone bottom bar it opens as a small
 * panel above the bar, one at a time (its animation is in chinese.css). */
const sidebar = document.querySelector('.sidebar');
const groups = [...document.querySelectorAll('.zh-nav-group')];
const phone = window.matchMedia('(max-width: 768px)');
const inBar = () => phone.matches && !sidebar.classList.contains('mobile-open');

/* Unfold and fold. <details> hides its links the moment it closes, so while
 * folding it stays open and .is-closing marks where it is heading. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const running = new Map();
function stop(group) {
    running.get(group)?.cancel();
    running.delete(group);
    group.classList.remove('is-closing');
}
function slide(group, opening) {
    const links = group.querySelector('.zh-nav-links');
    // Clicked again half way: carry on from the current height
    const now = running.has(group)
        ? { height: `${links.offsetHeight}px`, opacity: getComputedStyle(links).opacity }
        : null;
    stop(group);
    group.open = true;
    group.classList.toggle('is-closing', !opening);
    const shut = { height: '0px', opacity: 0 };
    const full = { height: `${links.offsetHeight}px`, opacity: 1 };
    const move = links.animate(
        [now || (opening ? shut : full), opening ? full : shut].map(f => ({ ...f, overflow: 'hidden' })),
        { duration: opening ? 260 : 200, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'forwards' }
    );
    running.set(group, move);
    move.onfinish = () => {
        if (!opening) group.open = false;
        stop(group);
    };
}
groups.forEach(group => group.querySelector('summary').addEventListener('click', (e) => {
    if (inBar() || calm.matches) return;
    e.preventDefault();
    slide(group, !group.open || group.classList.contains('is-closing'));
}));

/** Panels start closed in the bar; elsewhere the current page's group is open. */
function reset() {
    groups.forEach(g => { stop(g); g.open = !inBar() && g.classList.contains('has-active'); });
}
reset();
sidebar.classList.add('zh-nav-ready'); // the panels stay hidden until they have been closed
phone.addEventListener('change', reset);

let wasDrawer = false;
new MutationObserver(() => {
    const isDrawer = sidebar.classList.contains('mobile-open');
    if (isDrawer !== wasDrawer) { wasDrawer = isDrawer; reset(); }
}).observe(sidebar, { attributes: true, attributeFilter: ['class'] });

groups.forEach(group => group.addEventListener('toggle', () => {
    if (inBar() && group.open) groups.forEach(g => { if (g !== group) g.open = false; });
    document.body.classList.toggle('zh-panel-open', inBar() && groups.some(g => g.open));
}));
document.addEventListener('click', (e) => {
    // A link to a part of the page already open (#phan-2) does not leave it
    const here = e.target.closest('.zh-nav-links a')?.pathname === location.pathname;
    if (inBar() && (here || !e.target.closest('.zh-nav-group'))) groups.forEach(g => { g.open = false; });
});
document.addEventListener('keydown', (e) => {
    const open = inBar() && groups.find(g => g.open);
    if (e.key !== 'Escape' || !open) return;
    open.open = false;
    open.querySelector('summary').focus();
});
