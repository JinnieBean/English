/* The tab bar of the six unit_* pages. An ordinary script right after #unit-subnav, not a
 * module: it must draw the bar before the page is first shown, or the bar would vanish and
 * come back a little lower on every change of tab. tab-lens.js (initGlassTabs) then makes
 * it move. */
(() => {
    const bar = document.getElementById('unit-subnav');
    const here = location.pathname.split('/').pop().replace(/(\.html)?$/, '.html');
    const id = new URLSearchParams(location.search).get('id');
    const tabs = [
        // page, name, name in two short lines for where all six would not fit
        ['unit_detail.html', 'Topic Vocabulary', 'Topic<br>Vocab'],
        ['unit_phrasal.html', 'Phrasal Verbs', 'Phrasal<br>Verbs'],
        ['unit_prep.html', 'Prepositional Phrases', 'Prep.<br>Phrases'],
        ['unit_wordform.html', 'Word Formation', 'Word<br>Formation'],
        ['unit_pattern.html', 'Word Patterns', 'Word<br>Patterns'],
        ['unit_wordexp.html', 'Word Expansion', 'Word<br>Expansion']
    ];
    bar.innerHTML = `<div class="subnav-scroll">${tabs.map(([page, name, short]) => `<a href="${page}${id ? `?id=${encodeURIComponent(id)}` : ''}" class="subnav-link${page === here ? ' active' : ''}"${page === here ? ' aria-current="page"' : ''} aria-label="${name}" draggable="false"><span class="subnav-full">${name}</span><span class="subnav-short">${short}</span></a>`).join('')}<span class="subnav-lens" aria-hidden="true"></span></div>`;

    // One line where it fits, else all six in two short lines each
    const strip = bar.firstElementChild, lens = strip.lastElementChild;
    bar.classList.toggle('is-compact', strip.scrollWidth > bar.clientWidth + 1);
    const active = strip.querySelector('.active');
    if (active) {
        lens.style.setProperty('--x', `${active.offsetLeft}px`);
        lens.style.setProperty('--w', `${active.offsetWidth}px`);
    }

    // The bar was stuck to the top of the last page: this one opens with it in the same place
    try {
        const stuck = sessionStorage.getItem('tn-unit-tabs-stuck') === location.href;
        sessionStorage.removeItem('tn-unit-tabs-stuck');
        if (stuck) {
            bar.parentElement.style.minHeight = '100vh'; // the list is still to come
            scrollTo({ top: bar.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(bar).top), behavior: 'instant' });
        }
    } catch { /* no storage: it opens at the top */ }
})();
