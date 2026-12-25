/* One HSK 1 lesson (chinese_lesson.html?id=1…15), a step at a time:
 * words, dialogues, grammar, sounds and characters, practice. */
import { escapeHtml } from './utils.js';
import { LESSONS, PARTS, WORD_TYPES } from './chinese-hsk1-data.js';
import { progress, mark, save } from './chinese-hsk1-store.js';
import { clipButton, enableSounds, grammarCard, han, latin, mixed, sentenceRow, wordButton } from './chinese-hsk1-view.js';
import { saySentence, stopSpeech } from './chinese-speech.js';
import { createExercise } from './chinese-exercise.js';
import { initGlassSwitch } from './tab-lens.js';

const app = document.getElementById('lesson-app');
const lesson = LESSONS.find(l => String(l.id) === new URLSearchParams(location.search).get('id'));

const crumbs = [{ label: 'Trang chủ', href: 'index.html' }, { label: 'Tiếng Trung', href: 'chinese.html' }, { label: 'HSK 1', href: 'chinese_hsk1.html' }];
const showCrumbs = (label) => {
    const items = [...crumbs, { label }];
    const box = document.getElementById('breadcrumb-container');
    box.dataset.crumbs = JSON.stringify(items);
    window.renderBreadcrumb?.(items);
};

if (lesson) start();
else {
    showCrumbs('Không tìm thấy');
    app.innerHTML = `
        <h2 class="zh-title">Không có bài này</h2>
        <p class="zh-lead">HSK 1 có 15 bài. Hãy chọn một bài trong danh sách.</p>
        <p class="zh-note-cta"><a class="fc-btn fc-btn-next" href="chinese_hsk1.html">Xem danh sách bài</a></p>`;
}

function start() {
    showCrumbs(`Bài ${lesson.id}`);
    document.title = `Bài ${lesson.id}: ${lesson.title} — HSK 1 — Thor's Notes`;
    progress.last = lesson.id;
    save();

    const part = PARTS.find(p => lesson.id >= p.from && lesson.id <= p.to);
    const link = document.querySelector(`.zh-nav-links a[href="chinese_hsk1.html#${part.id}"]`);
    link?.classList.add('active');

    /* ---------- Steps ---------- */
    const words = () => `
        <div class="zh-words">${lesson.words.map(w => `
            <div class="zh-word">
                ${han(w.hanzi)}
                <span class="zh-word-text">${latin(w.pinyin)} <small>${WORD_TYPES[w.type]}${w.extra ? ' · bổ sung' : ''}</small>
                    <span class="zh-meaning">${escapeHtml(w.meaning)}</span></span>
                ${wordButton(w)}
            </div>`).join('')}</div>
        <p class="zh-more"><a href="chinese_vocab.html?lesson=${lesson.id}#cards">Học ${lesson.words.length} từ này bằng thẻ ghi nhớ</a></p>`;

    const dialogues = () => `
        <div class="zh-show" role="group" aria-label="Hiển thị">
            ${[['pinyin', 'Pinyin'], ['meaning', 'Nghĩa tiếng Việt']].map(([id, label]) => `
            <label><input type="checkbox" data-show="${id}" ${progress.hide.has(id) ? '' : 'checked'}> ${label}</label>`).join('')}
        </div>
        ${lesson.dialogues.map((d, i) => `
        <section class="zh-dialogue">
            <div class="zh-dialogue-head"><h3>${escapeHtml(d.scene)}</h3>
                <button type="button" class="zh-play" data-dialogue="${i}">Nghe cả đoạn</button></div>
            <ul class="zh-lines">${d.lines.map(l => sentenceRow(l, l.who)).join('')}</ul>
        </section>`).join('')}
        <p class="zh-note-small">Các câu dùng giọng đọc tiếng Trung của máy bạn. Nếu máy không có giọng này, câu được ghép từ bản thu từng từ nên nghe rời hơn.</p>`;

    const grammar = () => lesson.grammar.map(g => grammarCard(g)).join('');

    const sounds = () => `
        ${lesson.sound.map(s => `
        <section class="zh-gram">
            <h3>${mixed(s.title)}</h3>
            <p>${mixed(s.text)}</p>
            ${s.items.length ? `<ul class="zh-samples">${s.items.map(i => {
                const [pinyin, clips, meaning] = i.split('|');
                return `<li>${clipButton(clips, pinyin)}<span>${latin(pinyin)}<small>${escapeHtml(meaning)}</small></span></li>`;
            }).join('')}</ul>` : ''}
            <p class="zh-more"><a href="${s.link}">Xem kỹ hơn và luyện thêm</a></p>
        </section>`).join('')}
        <section class="zh-gram">
            <h3>Chữ Hán của bài</h3>
            <p class="zh-chars" lang="zh-CN">${[...lesson.chars].map(c => `<span>${c}</span>`).join('')}</p>
            ${lesson.writing.map(w => `<h4>${mixed(w.title)}</h4><p>${mixed(w.text)}</p>`).join('')}
            <p class="zh-more"><a href="chinese_hanzi.html?lesson=${lesson.id}#practice">Xem thứ tự nét và tập viết</a></p>
        </section>`;

    const steps = [
        { id: 'tu-vung', label: 'Từ vựng', html: words },
        { id: 'hoi-thoai', label: 'Hội thoại', html: dialogues },
        { id: 'ngu-phap', label: 'Ngữ pháp', html: grammar },
        { id: 'am-va-chu', label: 'Âm và chữ', html: sounds },
        { id: 'luyen-tap', label: 'Luyện tập', html: () => '<div id="exercise"></div>' }
    ];

    const following = LESSONS.find(l => l.id === lesson.id + 1);
    app.innerHTML = `
        <header class="hsk-head">
            <p class="hsk-head-num">Bài ${lesson.id}</p>
            <h2 class="hsk-head-zh" lang="zh-CN">${escapeHtml(lesson.hanzi)}</h2>
            <p class="hsk-head-pinyin" lang="zh-Latn">${escapeHtml(lesson.pinyin)}</p>
            <p class="hsk-head-title">${escapeHtml(lesson.title)}</p>
            <p class="zh-lead">${escapeHtml(lesson.goal)}</p>
        </header>
        <div class="zh-tabs hsk-steps"><div class="zh-segment zh-switch" role="group" aria-label="Các phần của bài">${steps.map(s => `
            <button type="button" data-step="${s.id}"><span>${s.label}</span></button>`).join('')}</div></div>
        <div class="zh-note hsk-step" id="step"></div>
        <p class="zh-error" id="zh-error" role="alert"></p>
        <div class="hsk-foot" id="hsk-foot"></div>`;
    const view = document.getElementById('step');
    const foot = document.getElementById('hsk-foot');

    function renderFoot(index) {
        const done = progress.done.has(lesson.id);
        foot.innerHTML = index + 1 < steps.length
            ? `<button type="button" class="fc-btn fc-btn-next" data-step="${steps[index + 1].id}">Tiếp theo: ${steps[index + 1].label}</button>`
            : `<button type="button" class="fc-btn fc-btn-prev" data-done aria-pressed="${done}">${done ? '&#10003; Đã học xong' : 'Đánh dấu đã học'}</button>
               ${following ? `<a class="fc-btn fc-btn-next" href="chinese_lesson.html?id=${following.id}">Bài ${following.id}: ${escapeHtml(following.title)}</a>`
                   : '<a class="fc-btn fc-btn-next" href="chinese_hsk1.html">Về trang HSK 1</a>'}`;
    }
    const applyShow = () => ['pinyin', 'meaning'].forEach(id => view.classList.toggle(`hide-${id}`, progress.hide.has(id)));

    let current = -1;
    function show(id) {
        const index = Math.max(0, steps.findIndex(s => s.id === id));
        if (index === current) return;
        current = index;
        stopSpeech();
        document.getElementById('zh-error').textContent = '';
        document.querySelectorAll('.hsk-steps [data-step]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.step === steps[index].id)));
        view.innerHTML = steps[index].html();
        view.classList.remove('hide-pinyin', 'hide-meaning');
        if (steps[index].id === 'hoi-thoai') applyShow();
        renderFoot(index);
        if (steps[index].id === 'luyen-tap') {
            createExercise(document.getElementById('exercise'), lesson, () => renderFoot(index));
        }
    }

    enableSounds(view, document.getElementById('zh-error'));

    let reading = 0;
    async function readDialogue(button) {
        const run = ++reading;
        for (const line of lesson.dialogues[button.dataset.dialogue].lines) {
            const ok = await saySentence(line, button);
            // Joined recordings report back when they start, so wait for the end
            while (run === reading && button.classList.contains('is-playing')) await new Promise(r => setTimeout(r, 100));
            if (run !== reading || !button.isConnected) return;
            if (!ok) { document.getElementById('zh-error').textContent = 'Không phát được âm. Hãy kiểm tra kết nối mạng rồi thử lại.'; return; }
        }
    }

    app.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        reading++; // any other button ends a dialogue being read
        if (b.dataset.step) {
            show(b.dataset.step);
            history.replaceState(history.state, '', `${location.search}#${b.dataset.step}`);
            if (foot.contains(b) || !b.isConnected) {
                window.scrollTo(0, 0);
                document.querySelector('.main-content')?.scrollTo(0, 0);
                document.querySelector('.hsk-steps [aria-pressed="true"]').focus({ preventScroll: true });
            }
        } else if (b.dataset.dialogue) readDialogue(b);
        else if ('done' in b.dataset) {
            mark('done', lesson.id, !progress.done.has(lesson.id));
            renderFoot(current);
            foot.querySelector('[data-done]').focus();
        }
    });
    app.addEventListener('change', (e) => {
        const { show: id } = e.target.dataset;
        if (!id) return;
        mark('hide', id, !e.target.checked);
        applyShow();
    });
    window.addEventListener('hashchange', () => { if (location.hash !== '#main-content') show(location.hash.slice(1)); });
    show(location.hash.slice(1));
    initGlassSwitch(app.querySelector('.zh-switch'));
}
