/* HSK 1 overview (chinese_hsk1.html): the lesson list with progress. The HSK 1
 * card on chinese.html shows the same progress. */
import { escapeHtml } from './utils.js';
import { LESSONS, PARTS } from './chinese-hsk1-data.js';
import { progress } from './chinese-hsk1-store.js';

const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12.5 10 17.5 19 7"/></svg>';
const done = LESSONS.filter(l => progress.done.has(l.id)).length;

const bar = document.getElementById('hsk-progress');
if (bar) bar.innerHTML = `
    <span class="zh-bar" aria-hidden="true"><span style="width:${(done / LESSONS.length) * 100}%"></span></span>
    <span class="zh-counter">Đã học ${done} / ${LESSONS.length} bài</span>`;

const list = document.getElementById('hsk-lessons');
if (list) {
    const next = LESSONS.find(l => l.id === progress.last && !progress.done.has(l.id))
        || LESSONS.find(l => !progress.done.has(l.id));
    const go = document.getElementById('hsk-next');
    go.href = next ? `chinese_lesson.html?id=${next.id}` : 'chinese_vocab.html';
    go.textContent = !next ? 'Ôn lại từ vựng' : `${progress.last || done ? 'Học tiếp' : 'Bắt đầu'} bài ${next.id}: ${next.title}`;

    list.innerHTML = PARTS.map(p => `
        <section class="hsk-part" id="${p.id}">
            <h3>${p.title} <small>${p.note}</small></h3>
            <ol class="hsk-list" start="${p.from}">${LESSONS.filter(l => l.id >= p.from && l.id <= p.to).map(l => {
                const isDone = progress.done.has(l.id);
                const best = progress.best[l.id];
                return `
                <li><a class="hsk-row ${isDone ? 'is-done' : ''}" href="chinese_lesson.html?id=${l.id}">
                    <span class="hsk-num">${isDone ? CHECK : l.id}</span>
                    <span class="hsk-row-text">
                        <span class="hsk-row-title">Bài ${l.id}. ${escapeHtml(l.title)}</span>
                        <span class="hsk-row-goal">${escapeHtml(l.goal)}</span>
                    </span>
                    <span class="hsk-row-zh"><span class="zh-hanzi" lang="zh-CN">${escapeHtml(l.hanzi)}</span>
                        <span>${isDone ? 'Đã học' : `${l.words.length} từ`}${Number.isInteger(best) ? ` · ${best}%` : ''}</span></span>
                </a></li>`;
            }).join('')}</ol>
        </section>`).join('');

    // The list is drawn after the browser looked for the #phan-… target
    const jump = () => document.getElementById(location.hash.slice(1))?.scrollIntoView();
    if (location.hash) jump();
}
