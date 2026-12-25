/* Phone bottom bar: the highlight of the current tab is a drop of glass. Press a tab and
 * it comes there and lifts into a lens that magnifies the icon and word under it, bends
 * them at its rim and splits their colours; drag, and it follows; let go, and it lands on
 * the nearest tab. A tap stays an ordinary click on the link.
 *
 * The optics are those of Liquid Glass UI by Bilal Abdullah Gürşen and the motion (MOTION,
 * flex) those of unzoid/liquid-glass, rewritten without React and their WebGL engine.
 * Both MIT, notices in assets/licenses/liquid-glass.txt. */

/* Springs as period (seconds) and damping (1 = no bounce) */
const MOTION = {
    settle: { response: .4, damping: .85 },
    follow: { response: .2, damping: .85 },
    size: { response: .25, damping: 1 },
    rise: { response: .25, damping: 1 },
    fade: { response: .4, damping: 1 },
    flex: { response: .444, damping: .56 },
    lift: 12,       // px wider and taller than the resting highlight
    magnify: .16,
    hang: .22,      // seconds it stays up at the least
    near: 8         // let go, it stays up until this near its tab
};
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const spring = (x = 0) => ({ x, v: 0 });

/** Exact solution of a damped spring, so it never depends on the frame rate. */
function move(s, target, { response, damping }, dt) {
    const omega = 2 * Math.PI / response;
    const d = s.x - target;
    if (damping >= 1) {
        const b = s.v + omega * d, e = Math.exp(-omega * dt);
        s.x = target + (d + b * dt) * e;
        s.v = (s.v - omega * b * dt) * e;
    } else {
        const w = omega * Math.sqrt(1 - damping ** 2);
        const b = (s.v + damping * omega * d) / w;
        const e = Math.exp(-damping * omega * dt), cos = Math.cos(w * dt), sin = Math.sin(w * dt);
        const x = (d * cos + b * sin) * e;
        s.v = (b * w * cos - d * w * sin) * e - damping * omega * x;
        s.x = target + x;
    }
    if (Math.abs(s.x - target) < .002 && Math.abs(s.v) < .02) { s.x = target; s.v = 0; return false; }
    return true;
}

/* ---------- The picture under the glass ---------- */
const PAD = 6; // room round the lens for its soft edge
const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
const FRAGMENT = `
precision highp float;
uniform sampler2D labels;
uniform vec2 canvas, bar, center, half_;   // CSS px
uniform float dpr, zoom, bend, split;
uniform vec3 ink, ground;
float ink_at(vec2 p) {
    vec2 uv = p / bar;
    return uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. ? 0. : texture2D(labels, uv).a;
}
void main() {
    vec2 p = vec2(gl_FragCoord.x, canvas.y * dpr - gl_FragCoord.y) / dpr - canvas * .5;
    float r = min(half_.x, half_.y);
    vec2 q = vec2(max(abs(p.x) - (half_.x - r), 0.) * sign(p.x), p.y);
    float d = length(q) - r;                // below 0 inside the capsule
    float rim = clamp(1. + d / (r * .5), 0., 1.);
    vec2 push = -q / max(length(q), .001) * bend * rim * rim;
    vec2 at = center + p / zoom;
    vec3 a = vec3(ink_at(at + push * (1. + split)), ink_at(at + push), ink_at(at + push * (1. - split)));
    a = mix(vec3(a.g), a, .6);
    float most = max(a.r, max(a.g, a.b));
    float cover = most * clamp(.5 - d * dpr, 0., 1.);
    // Each colour has its own coverage: where they differ, a coloured fringe shows
    gl_FragColor = vec4(mix(ground, ink, a / max(most, .001)), 1.) * cover;
}`;

/** Draws the bar's labels, bent, on a canvas laid over the lens. null without WebGL. */
function createView() {
    const canvas = document.createElement('canvas');
    canvas.className = 'tab-lens-view';
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    const at = Object.fromEntries(['canvas', 'bar', 'center', 'half_', 'dpr', 'zoom', 'bend', 'split', 'ink', 'ground']
        .map(name => [name, gl.getUniformLocation(program, name)]));
    const sheet = document.createElement('canvas');
    const icons = new Map(); // svg element -> picture of it
    let dpr = 1;
    let size = null;
    const picture = (svg) => {
        if (!icons.has(svg)) {
            const copy = svg.cloneNode(true);
            copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            copy.style.color = '#000';
            const image = new Image();
            image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
            icons.set(svg, image);
        }
        return icons.get(svg);
    };
    const rgb = (css) => css.match(/[\d.]+/g).slice(0, 3).map(v => v / 255);

    return {
        canvas,
        /** Pictures of the icons load in the background, before the first press. */
        prepare(labels) { labels.forEach(l => { if (l.svg) picture(l.svg); }); },
        /** Paints the labels where the bar shows them. False while something is not ready. */
        paint(bar, labels) {
            if (gl.isContextLost() || labels.some(l => l.svg && !picture(l.svg).naturalWidth)) return false;
            dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
            sheet.width = Math.round(bar.width * dpr);
            sheet.height = Math.round(bar.height * dpr);
            const ctx = sheet.getContext('2d');
            ctx.scale(dpr, dpr);
            ctx.textBaseline = 'alphabetic';
            for (const { el, svg, box } of labels) {
                if (svg) { ctx.drawImage(picture(svg), box.x, box.y, box.w, box.h); continue; }
                const style = getComputedStyle(el);
                ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
                const m = ctx.measureText(el.textContent);
                const line = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
                ctx.fillText(el.textContent, box.x, box.y + (box.h - line) / 2 + m.fontBoundingBoxAscent);
            }
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
            gl.uniform2f(at.bar, bar.width, bar.height);
            const probe = Object.assign(document.createElement('i'), { hidden: true });
            document.body.append(probe); // on body: the dark theme sets its colours there
            probe.style.color = 'var(--glass-active)';
            gl.uniform3fv(at.ink, rgb(getComputedStyle(probe).color));
            probe.style.color = 'var(--glass-ground)';
            gl.uniform3fv(at.ground, rgb(getComputedStyle(probe).color));
            probe.remove();
            size = null;
            return true;
        },
        draw(x, y, w, h, widest, up) {
            const W = Math.ceil(widest * 1.2) + 2 * PAD, H = Math.ceil(h) + 2 * PAD;
            if (!size || size.W !== W || size.H < H) {
                size = { W, H: H + 8 };
                canvas.width = size.W * dpr;
                canvas.height = size.H * dpr;
                canvas.style.width = `${size.W}px`;
                canvas.style.height = `${size.H}px`;
                gl.viewport(0, 0, canvas.width, canvas.height);
                gl.uniform2f(at.canvas, size.W, size.H);
                gl.uniform1f(at.dpr, dpr);
            }
            canvas.style.transform = `translate3d(${(x - size.W / 2).toFixed(2)}px,${(y - size.H / 2).toFixed(2)}px,0)`;
            gl.uniform2f(at.center, x, y);
            gl.uniform2f(at.half_, w / 2, h / 2);
            gl.uniform1f(at.zoom, 1 + MOTION.magnify * up);
            gl.uniform1f(at.bend, 7.5 * up); // more would fold the labels back on themselves at the rim
            gl.uniform1f(at.split, .34 * up);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    };
}

/* ---------- Glass that bends what is behind it ---------- */
/* The bar and the lens bend the page along their rim, as BillKeeper's phone bar does. Only
   Chromium can run an SVG filter on a backdrop; the others keep the plain glass. */
const CAN_BEND = /\bChrome\//.test(navigator.userAgent);
let lensBend = null;

/** An SVG filter for a pill of w x h px. rim: width of the curved edge, bend: how far it
 *  shifts what is behind, split: how far the colours part, as a share of bend. */
function bendFilter(id, w, h, { rim, bend, split = 0 }) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    // Red and green hold the shift of each pixel across and down; mid grey is none
    const r = h / 2;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const dx = x + .5 - clamp(x + .5, r, w - r), dy = y + .5 - r;
            const far = Math.hypot(dx, dy) || 1;
            const push = clamp(1 - Math.max(0, r - far) / rim) ** 2;
            image.data.set([128 - dx / far * push * 127, 128 - dy / far * push * 127, 128, 255], (y * w + x) * 4);
        }
    }
    ctx.putImageData(image, 0, 0);
    const shift = (scale, result) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;
    const only = (name, row, way) => `${shift(bend * (1 + way * split), `${name}0`)}<feColorMatrix in="${name}0" values="${
        [0, 1, 2].map(i => (i === row ? [0, 1, 2, 3, 4].map(j => +(j === row)).join(' ') : '0 0 0 0 0')).join(' ')} 0 0 0 1 0" result="${name}"/>`;
    document.getElementById(id)?.closest('svg').remove();
    document.body.insertAdjacentHTML('beforeend', `<svg aria-hidden="true" width="0" height="0" style="position:absolute">
        <filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
            ${split ? `${only('red', 0, 1)}${only('green', 1, 0)}${only('blue', 2, -1)}
            <feBlend in="red" in2="green" mode="screen" result="both"/><feBlend in="both" in2="blue" mode="screen"/>` : shift(bend, 'bent')}
        </filter></svg>`);
    const filter = document.getElementById(id);
    const parts = [filter, filter.querySelector('feImage')];
    return {
        /** Stretches the filter with the glass it belongs to. */
        size(w, h) { parts.forEach(el => { el.setAttribute('width', w.toFixed(1)); el.setAttribute('height', h.toFixed(1)); }); }
    };
}

export function initBarGlass(sidebar, phone) {
    if (!CAN_BEND) return;
    let drawn = '';
    new ResizeObserver(() => {
        if (!phone.matches || sidebar.classList.contains('mobile-open')) return;
        const w = Math.round(sidebar.offsetWidth), h = Math.round(sidebar.offsetHeight);
        if (!w || !h || drawn === `${w}x${h}`) return;
        drawn = `${w}x${h}`;
        bendFilter('bar-glass', w, h, { rim: 18, bend: 36 });
        lensBend = bendFilter('lens-glass', Math.round((w - 8) / 5) + MOTION.lift, h - 8 + MOTION.lift, { rim: 22, bend: 16, split: .12 });
        sidebar.style.setProperty('--glass-refraction', 'url(#bar-glass)');
    }).observe(sidebar);
}

/* ---------- The bar ---------- */
export function initTabLens(sidebar, phone) {
    const SLOP = 5, LONG_PRESS = 350, LET_GO_ABOVE = 90;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const inBar = () => phone.matches && !sidebar.classList.contains('mobile-open');
    const isCurrent = (el) => el.matches('.active, .has-active > *');
    let view;           // the WebGL picture, made once
    let lens = null;    // the glass, while it stands in for the ordinary highlight
    let hold = null;    // the finger on the bar
    let handled = -1e9; // when a release was dealt with here instead of by the browser's click
    let waiting = 0;    // for the click that follows a tap

    function measure() {
        const bar = sidebar.getBoundingClientRect();
        const boxOf = (el) => {
            const r = el.getBoundingClientRect();
            return { x: r.left - bar.left, y: r.top - bar.top, w: r.width, h: r.height };
        };
        const tabs = [...sidebar.querySelectorAll('.nav-link')]
            .filter(el => el.offsetWidth && !el.closest('.zh-nav-links'))
            .map(el => { const b = boxOf(el); return { el, x: b.x + b.w / 2, w: b.w }; });
        const labels = tabs.flatMap(({ el }) => [...el.children]
            .filter(c => c.matches('.icon, .nav-link-text') && c.offsetWidth)
            .map(c => {
                const svg = c.matches('.icon') ? c.querySelector('svg') : null;
                return { el: c, svg, own: boxOf(c), box: boxOf(svg || c) };
            }));
        return { bar, tabs, labels };
    }
    // Before the first press, when the browser has nothing better to do
    const prepare = () => {
        if (view !== undefined || !inBar() || calm.matches) return;
        view = createView();
        view?.prepare(measure().labels);
    };
    (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(prepare);

    const nearest = (x) => lens.tabs.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));

    /** Puts the glass over the current tab, in place of the ordinary highlight. */
    function show(x) {
        const { bar, tabs, labels } = measure();
        if (!tabs.length) return false;
        const el = document.createElement('span');
        el.className = lensBend ? 'tab-lens can-bend' : 'tab-lens';
        el.innerHTML = '<span class="tab-prism"></span>';
        const from = tabs.find(t => isCurrent(t.el)) || tabs.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
        lens = {
            el, bar, tabs, labels, x: spring(from.x), w: spring(from.w), lift: spring(), clear: spring(),
            fx: spring(1), fy: spring(1), change: 0,
            goal: from, to: from.x, how: MOTION.settle, up: false, upFor: 0, home: false, time: 0, frame: 0,
            widest: Math.max(...tabs.map(t => t.w)) + MOTION.lift
        };
        lens.view = !calm.matches && view?.paint(bar, labels) ? view : null;
        sidebar.append(el);
        if (lens.view) sidebar.append(view.canvas);
        sidebar.classList.add('is-sliding');
        draw();
        return true;
    }
    function clear() {
        clearTimeout(waiting);
        hold = null;
        if (!lens) return;
        cancelAnimationFrame(lens.frame);
        cut(null);
        lens.under?.classList.remove('is-under');
        lens.el.remove();
        view?.canvas.remove();
        lens = null;
        sidebar.classList.remove('is-sliding');
    }
    function go(tab, { home = false, up = lens.up, x = tab.x, how = MOTION.settle } = {}) {
        if (up && !lens.up) lens.upFor = 0;
        Object.assign(lens, { goal: tab, to: x, how, home, up: up && !calm.matches });
        if (!lens.frame) { lens.time = 0; lens.frame = requestAnimationFrame(step); }
    }
    function goHome() {
        clearTimeout(waiting);
        if (!lens) return;
        const tab = lens.tabs.find(t => isCurrent(t.el));
        if (tab) go(tab, { home: true }); else clear();
    }

    /** The labels leave a hole where the lens shows its own picture of them. */
    function cut(hole) {
        for (const { el, own } of lens.labels) {
            const meets = hole && own.x < hole.x + hole.w / 2 && own.x + own.w > hole.x - hole.w / 2;
            if (!meets) { if (el.style.clipPath) el.style.clipPath = ''; continue; }
            const r = Math.min(hole.w, hole.h) / 2, flat = hole.w - 2 * r;
            const left = hole.x - hole.w / 2 - own.x, top = hole.y - hole.h / 2 - own.y;
            el.style.clipPath = `path(evenodd,"M-40-40H${own.w + 40}V${own.h + 40}H-40ZM${left + r} ${top}h${flat}a${r} ${r} 0 0 1 0 ${2 * r}h${-flat}a${r} ${r} 0 0 1 0 ${-2 * r}Z")`;
        }
    }
    function draw() {
        const { el, bar } = lens;
        const up = clamp(lens.clear.x);
        const w = (lens.w.x + MOTION.lift * lens.lift.x) * lens.fx.x;
        const h = (bar.height - 8 + MOTION.lift * lens.lift.x) * lens.fy.x;
        const x = lens.x.x, y = bar.height / 2;
        el.style.width = `${w.toFixed(2)}px`;
        el.style.height = `${h.toFixed(2)}px`;
        el.style.transform = `translate3d(${(x - w / 2).toFixed(2)}px,${(y - h / 2).toFixed(2)}px,0)`;
        el.style.setProperty('--up', up.toFixed(3));
        lensBend?.size(w, h);
        const drawn = lens.view && up > .01;
        if (lens.view) {
            lens.view.canvas.hidden = !drawn;
            if (drawn) lens.view.draw(x, y, w, h, lens.widest, up);
            cut(drawn ? { x, y, w, h } : null);
        }
        // Without the picture, the whole label under the lens takes the selected colour
        const under = drawn && Math.abs(x - lens.goal.x) > 2 ? null : nearest(x).el;
        if (under !== lens.under) {
            lens.under?.classList.remove('is-under');
            under?.classList.add('is-under');
            lens.under = under;
        }
    }
    function step(now) {
        const l = lens;
        const dt = Math.min((now - (l.time || now - 16)) / 1000, .05);
        l.time = now;
        let moving = false;
        if (calm.matches) { l.x.x = l.to; l.w.x = l.goal.w; }
        else {
            const before = l.x.v;
            moving = [move(l.x, l.to, l.how, dt), move(l.w, l.goal.w, MOTION.size, dt)].some(Boolean);
            l.upFor += dt;
            if (l.up && !hold && l.upFor >= MOTION.hang && Math.abs(l.x.x - l.to) < MOTION.near) l.up = false;
            const rising = l.up ? 1 : 0;
            moving = [move(l.lift, rising, MOTION.rise, dt), move(l.clear, rising, l.up ? MOTION.rise : MOTION.fade, dt)].some(Boolean) || moving;
            // Speeding up it lengthens and thins, slowing down it gathers
            const change = dt ? (Math.abs(l.x.v) - Math.abs(before)) / dt : 0;
            l.change += .3 * (change - l.change);
            const push = Math.tanh(l.change / 6000) * clamp(l.clear.x);
            moving = [move(l.fx, 1 + .15 * push, MOTION.flex, dt), move(l.fy, 1 - .14 * push, MOTION.flex, dt)].some(Boolean) || moving;
        }
        draw();
        if (moving || hold || l.up) { l.frame = requestAnimationFrame(step); return; }
        l.frame = 0;
        if (l.home) clear(); // the ordinary highlight takes over in the same place
    }

    /* ---------- Fingers ---------- */
    sidebar.addEventListener('pointerdown', (e) => {
        if (!inBar() || !e.isPrimary || e.button !== 0) return;
        const link = e.target.closest('.nav-link');
        if (!link || link.closest('.zh-nav-links')) return;
        prepare();
        clearTimeout(waiting);
        if (!lens && !show(e.clientX)) return;
        const tab = lens.tabs.find(t => t.el === link);
        if (!tab) return;
        hold = { id: e.pointerId, tab, x: e.clientX, since: performance.now(), dragged: false };
        go(tab, { up: true });
    });
    sidebar.addEventListener('pointermove', (e) => {
        if (hold?.id !== e.pointerId) return;
        const way = e.clientX - hold.x;
        if (!hold.dragged) {
            if (Math.abs(way) <= SLOP) return;
            hold.dragged = true;
            try { sidebar.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
        }
        const x = clamp(hold.tab.x + way, lens.tabs[0].x, lens.tabs.at(-1).x);
        go(nearest(x), { up: true, x, how: MOTION.follow });
    });
    const release = (e, cancelled) => {
        if (hold?.id !== e.pointerId) return;
        const { dragged, since } = hold;
        hold = null;
        const away = e.clientY < lens.bar.top - LET_GO_ABOVE;
        if (cancelled || away) { handled = performance.now(); goHome(); return; }
        if (!dragged && performance.now() - since < LONG_PRESS) {
            waiting = setTimeout(goHome, 400); // the click comes right after; if not, nothing was chosen
            return;
        }
        handled = performance.now();
        const tab = lens.goal;
        const group = tab.el.closest('details');
        sidebar.querySelectorAll('details[open]').forEach(d => { if (d !== group) d.open = false; });
        if (group) {
            go(tab, { home: isCurrent(tab.el) }); // opens its panel; the lens waits there until it closes
            group.open = true;
        } else if (isCurrent(tab.el)) go(tab, { home: true });
        else tab.el.click();
    };
    // On window: until it is dragged the pointer is not captured and may end elsewhere
    window.addEventListener('pointerup', (e) => release(e, false));
    window.addEventListener('pointercancel', (e) => release(e, true));

    // After a drag or a long press, the browser's own click must not join in
    sidebar.addEventListener('click', (e) => {
        if (!e.isTrusted || performance.now() - handled > 400 || e.detail === 0) return;
        e.preventDefault();
        e.stopPropagation();
    }, true);
    sidebar.addEventListener('contextmenu', (e) => { if (hold) e.preventDefault(); });
    sidebar.addEventListener('dragstart', (e) => { if (inBar()) e.preventDefault(); });

    // A tap or the keyboard: the lens stays on the chosen tab
    sidebar.addEventListener('click', (e) => {
        const el = e.target.closest('.nav-link');
        if (!inBar() || !el || el.closest('.zh-nav-links')) return;
        clearTimeout(waiting);
        const group = el.closest('details');
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || group?.open) { goHome(); return; }
        if (!lens && (isCurrent(el) || !show(e.clientX))) return;
        const tab = lens.tabs.find(t => t.el === el);
        if (!tab) return;
        go(tab, { home: isCurrent(el) });
        // Browsers with cross-page transitions carry the run on into the next page
        if (group || isCurrent(el) || calm.matches || 'onpageswap' in window) return;
        e.preventDefault();
        setTimeout(() => { location.href = el.href; }, 280);
    });
    // Its panel closed: back to the current tab, unless the lens has gone to another
    sidebar.addEventListener('toggle', (e) => {
        if (lens && !hold && !lens.home && !e.target.open && lens.goal.el.closest('details') === e.target) goHome();
    }, true);
    phone.addEventListener('change', clear);
    window.addEventListener('resize', clear);
    window.addEventListener('pageshow', clear);
}
