/* Grouped links in the sidebar of the Chinese pages. On desktop and in the phone
 * drawer a group unfolds in place; in the phone bottom bar it opens as a small
 * panel above the bar, one at a time. */
const sidebar = document.querySelector('.sidebar');
const groups = [...document.querySelectorAll('.zh-nav-group')];
const phone = window.matchMedia('(max-width: 768px)');
const inBar = () => phone.matches && !sidebar.classList.contains('mobile-open');

/** Panels start closed in the bar; elsewhere the current page's group is open. */
function reset() {
    groups.forEach(g => { g.open = !inBar() && g.classList.contains('has-active'); });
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
    if (inBar() && !e.target.closest('.zh-nav-group')) groups.forEach(g => { g.open = false; });
});
document.addEventListener('keydown', (e) => {
    const open = inBar() && groups.find(g => g.open);
    if (e.key !== 'Escape' || !open) return;
    open.open = false;
    open.querySelector('summary').focus();
});
