/* Pinyin chart (chinese_chart.html): initials down the side, finals across the
 * top, one table per family of finals. Click a cell to hear it. */
import { escapeHtml } from './utils.js';
import { PINYIN_DECKS, TONE_CONTOURS, markedPinyin, plainPinyin } from './chinese-pinyin-data.js';
import { PLAY_ICON, play, preload, stopAudio } from './chinese-audio.js';

const INITIALS = ['', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's'];
const FAMILIES = [
    { id: 'a', label: 'a · o · e', finals: ['-i', 'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er'] },
    { id: 'i', label: 'i', finals: ['i', 'ia', 'iao', 'ie', 'iu', 'ian', 'in', 'iang', 'ing', 'iong'] },
    { id: 'u', label: 'u', finals: ['u', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng'] },
    { id: 'v', label: 'ü', finals: ['ü', 'üe', 'üan', 'ün'] }
];
const TONES = [1, 2, 3, 4];

/* Syllables without an initial are respelled with y/w; map them back. */
const RESPELLED = {
    yi: 'i', ya: 'ia', yao: 'iao', ye: 'ie', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing', yong: 'iong',
    wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: 'ui', wan: 'uan', wen: 'un', wang: 'uang', weng: 'ueng',
    yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün'
};

/** "zhi" -> ['zh', '-i'], "ju" -> ['j', 'ü'], "yan" -> ['', 'ian'] */
function locate(syllable) {
    if (RESPELLED[syllable]) return ['', RESPELLED[syllable]];
    const m = plainPinyin(syllable).match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])(.+)$/);
    if (!m) return ['', syllable];
    let [, initial, final] = m;
    if (/[jqx]/.test(initial)) final = final.replace(/^u/, 'ü');
    if (final === 'i' && /^(zh|ch|sh|[rzcs])$/.test(initial)) final = '-i';
    return [initial, final];
}

const cells = new Map(); // "initial|final" -> card
const cards = new Map(); // syllable -> card
PINYIN_DECKS.forEach(d => d.cards.forEach(card => {
    cells.set(locate(card.syllable).join('|'), card);
    cards.set(card.syllable, card);
}));

const app = document.getElementById('chart-app');
let family = FAMILIES[0];
let tone = 1;
let selected = null;

const contour = (t) => `<svg class="zh-contour" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TONE_CONTOURS[t - 1]}"/></svg>`;

/* ---------- Views ---------- */
app.innerHTML = `
    <h2 class="zh-title">Bảng pinyin</h2>
    <p class="zh-lead">Hàng là thanh mẫu, cột là vận mẫu. Chọn thanh điệu rồi bấm một âm tiết để nghe.</p>
    <div class="zh-filters">
        <div class="zh-segment" role="group" aria-label="Vận mẫu">${FAMILIES.map(f => `
            <button type="button" data-family="${f.id}">${f.label}</button>`).join('')}
        </div>
        <div class="zh-segment" role="group" aria-label="Thanh điệu">${TONES.map(t => `
            <button type="button" data-set-tone="${t}" aria-label="Thanh ${t}">${contour(t)}${t}</button>`).join('')}
        </div>
    </div>
    <div class="zh-detail" id="zh-detail"></div>
    <p class="zh-error" id="zh-error" role="alert"></p>
    <div class="zh-chart-wrap" id="zh-chart"></div>`;
const chart = document.getElementById('zh-chart');
const detail = document.getElementById('zh-detail');

function renderFilters() {
    app.querySelectorAll('[data-family]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.family === family.id)));
    app.querySelectorAll('[data-set-tone]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.setTone) === tone)));
}

function renderChart() {
    const rows = INITIALS.filter(i => family.finals.some(f => cells.has(`${i}|${f}`)));
    chart.innerHTML = `
        <table class="zh-chart">
            <thead><tr><td></td>${family.finals.map(f => `<th scope="col">${f}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(i => `
                <tr><th scope="row">${i || '<span aria-label="Không có thanh mẫu">–</span>'}</th>${family.finals.map(f => {
                    const card = cells.get(`${i}|${f}`);
                    return card
                        ? `<td><button type="button" class="zh-cell" lang="zh-Latn" data-syllable="${card.syllable}" tabindex="-1">${markedPinyin(card.syllable, tone)}</button></td>`
                        : '<td></td>';
                }).join('')}</tr>`).join('')}
            </tbody>
        </table>`;
    markSelected();
}

/** Highlight the chosen cell and keep exactly one cell in the tab order. */
function markSelected() {
    const all = [...chart.querySelectorAll('.zh-cell')];
    all.forEach(b => {
        const on = b.dataset.syllable === selected;
        b.classList.toggle('is-selected', on);
        b.tabIndex = -1;
    });
    (all.find(b => b.dataset.syllable === selected) || all[0]).tabIndex = 0;
}

function renderDetail() {
    if (!selected) {
        detail.innerHTML = '<p class="zh-detail-empty">Chọn một âm tiết để so sánh bốn thanh.</p>';
        return;
    }
    detail.innerHTML = cards.get(selected).tones.map(t => {
        const pinyin = markedPinyin(selected, t.tone);
        return `<button type="button" class="zh-detail-tone" data-tone="${t.tone}" aria-label="Nghe ${pinyin}">
            <span class="zh-pinyin" lang="zh-Latn">${pinyin}</span>
            <span class="zh-hanzi" lang="zh-CN">${escapeHtml(t.hanzi) || '—'}</span>
            <span class="zh-meaning" lang="vi">${escapeHtml(t.meaning)}</span>
            ${PLAY_ICON}
        </button>`;
    }).join('');
}

/* ---------- Actions ---------- */
async function sound(t) {
    const error = document.getElementById('zh-error');
    error.textContent = '';
    const ok = await play(selected, t, detail.querySelector(`[data-tone="${t}"]`));
    if (!ok) error.textContent = 'Không phát được âm này. Hãy kiểm tra kết nối mạng rồi thử lại.';
}

function select(syllable) {
    stopAudio();
    selected = syllable;
    markSelected();
    renderDetail();
    sound(tone);
    TONES.forEach(t => preload(syllable, t));
}

app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.syllable) select(b.dataset.syllable);
    else if (b.dataset.tone) sound(Number(b.dataset.tone));
    else if (b.dataset.family) {
        family = FAMILIES.find(f => f.id === b.dataset.family);
        renderFilters();
        renderChart();
        chart.scrollLeft = 0;
    } else if (b.dataset.setTone) {
        tone = Number(b.dataset.setTone);
        renderFilters();
        renderChart();
        if (selected) sound(tone);
    }
});

/* Arrow keys jump to the nearest syllable in that direction, over the gaps. */
chart.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    const td = e.target.closest('td');
    if (!step || !td || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const rows = [...chart.querySelectorAll('tbody tr')];
    let r = rows.indexOf(td.parentElement);
    let c = td.cellIndex;
    let target = null;
    do {
        r += step[0];
        c += step[1];
        target = rows[r]?.cells[c]?.querySelector('.zh-cell');
    } while (!target && rows[r] && c > 0 && c < rows[r].cells.length);
    if (!target) return;
    e.target.tabIndex = -1;
    target.tabIndex = 0;
    target.focus();
});

renderFilters();
renderChart();
renderDetail();
