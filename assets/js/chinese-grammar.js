/* All HSK 1 grammar points by topic (chinese_grammar.html). */
import { LESSONS, TOPICS } from './chinese-hsk1-data.js';
import { enableSounds, grammarCard } from './chinese-hsk1-view.js';

const points = LESSONS.flatMap(l => l.grammar.map(g => ({ ...g, lesson: l.id })));
const app = document.getElementById('grammar-app');

app.innerHTML = `
    <h2 class="zh-title">Ngữ pháp HSK 1</h2>
    <p class="zh-lead">${points.length} điểm ngữ pháp của 15 bài, xếp theo chủ đề để tra cứu.</p>
    <nav class="zh-topics" aria-label="Chủ đề ngữ pháp">${TOPICS.map(t => `<a href="#${t.id}">${t.title}</a>`).join('')}</nav>
    <p class="zh-error" id="zh-error" role="alert"></p>
    <div class="zh-note">${TOPICS.map(t => `
        <section class="zh-topic" id="${t.id}">
            <h2>${t.title}</h2>
            ${points.filter(g => g.topic === t.id).map(g => grammarCard(g,
                `<p class="zh-more"><a href="chinese_lesson.html?id=${g.lesson}#ngu-phap">Học ở bài ${g.lesson}</a></p>`)).join('')}
        </section>`).join('')}</div>`;
enableSounds(app, document.getElementById('zh-error'));
// The topics are drawn after the browser looked for the #… target
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
