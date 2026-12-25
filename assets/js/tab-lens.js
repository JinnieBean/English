/* Phone bottom bar: the highlight of the current tab is a drop of glass. Press a tab and
 * it comes there and lifts into a lens that magnifies the icon and word under it, bends
 * them at its rim and splits their colours; drag, and it follows; let go, and it lands on
 * the nearest tab. A tap stays an ordinary click on the link.
 *
 * The optics are those of Liquid Glass UI by Bilal Abdullah Gürşen and the motion (MOTION,
 * flex) those of unzoid/liquid-glass, rewritten without React and their WebGL engine.
 * The bar swells and lights up under the press, stretches after a finger that leaves it and
 * springs back (weigh, pullTo). Both MIT, notices in assets/licenses/liquid-glass.txt. */

/* Springs as period (seconds) and damping (1 = no bounce) */
const MOTION = {
    settle: { response: .4, damping: .85 },
    follow: { response: .2, damping: .85 },
    size: { response: .25, damping: 1 },
    rise: { response: .25, damping: 1 },
    fade: { response: .4, damping: 1 },
    lift: 16,       // px wider and taller than the resting highlight
    magnify: .16,
    hang: .22,      // seconds it stays up at the least
    near: 8,        // let go, it stays up until this near its tab
    pull: 32,       // px, the furthest a drag takes the bar
    leave: { response: .24, damping: 1 } // everything, once the next page has been chosen
};
export const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
export const spring = (x = 0) => ({ x, v: 0 });

/** Exact solution of a damped spring, so it never depends on the frame rate. unit: how
 *  many px one of its own units is on screen. */
export function move(s, target, { response, damping }, dt, unit = 1) {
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
    if (Math.abs(s.x - target) * unit < .01 && Math.abs(s.v) * unit < .2) { s.x = target; s.v = 0; return false; }
    return true;
}

/** How a bar of this size answers a press: longer ones swell less, taller ones are heavier. */
function weigh(w, h) {
    const t = clamp((Math.min(w, h) - 44) / 116), s = clamp((Math.max(w, h) - 44) / 116);
    return {
        scale: 1 + (16 - 12 * t) / Math.max(w, h),
        threshold: 6000 + 18000 * t,
        hold: { response: .262 + .052 * s, damping: .625 },
        release: { response: .4 - .04 * s, damping: .375 + .225 * s }
    };
}

/** Past low and high a value goes on only a little further, and ever less. */
function soft(x, low, high) {
    const edge = clamp(x, low, high), tail = (high - low) / 3;
    return tail > 0 ? edge + tail * Math.tanh(.55 * (x - edge) / tail) : edge;
}

/** The lens gives way to its own speed: speeding up it lengthens and thins, slowing down it gathers. */
function createFlex() {
    const width = spring(1), height = spring(1), drift = spring();
    let at = null, speed = 0, change = 0, sampled = false, since = 0;
    let to = { w: 1, h: 1, x: 0, by: { response: .444, damping: .56 } };
    return {
        width, height, drift,
        step(dt, x, w, h) { // x: centre on the page; w, h: the size it is on its way to
            since += dt;
            const drawn = x + drift.x * width.x;
            if (at === null || since > .05) {
                sampled = false;
                at = drawn;
                speed = change = since = 0;
            } else if (since >= .4 / 120) {
                const next = at + .3 * (drawn - at), weight = sampled ? .3 : 1;
                const now = speed + weight * ((next - at) / since - speed);
                change += weight * ((Math.abs(now) - Math.abs(speed)) / since - change);
                speed = now;
                at = next;
                sampled = true;
                since = 0;
            }
            const moving = [move(width, to.w, to.by, dt, w), move(height, to.h, to.by, dt, h), move(drift, to.x, to.by, dt)].some(Boolean);
            const t = clamp((Math.min(w, h) - 37) / 33);
            const room = 10 + 90 * t, low = .9 - .15 * t, high = 1.1 + .05 * t;
            const push = Math.abs(change) < .001 ? 0 : change / (2000 + 500 * t);
            const widest = Math.min(high, 1 + room / w), thinnest = Math.max(low, 1 - room / h);
            const sx = soft(1 + push * (widest - 1), Math.max(low, 1 - room / w), widest);
            const sy = soft(1 + push * (thinnest - 1), thinnest, Math.min(high, 1 + room / h));
            to = { w: sx, h: sy, x: (1 - sx) * w / 2 * (speed < -.001 ? -1 : 1), by: { response: .444 + .056 * t, damping: .56 + .34 * t } };
            return moving || Math.abs(sx - width.x) > 1e-4 || Math.abs(sy - height.x) > 1e-4;
        }
    };
}

/* ---------- The picture under the glass ---------- */
const PAD = 6; // room round the lens for its soft edge
const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
const FRAGMENT = `
precision highp float;
uniform sampler2D labels;
uniform vec2 canvas, bar, center, half_;   // CSS px
uniform float dpr, up;
uniform vec3 ink, ground;
float ink_at(vec2 p) {
    vec2 uv = p / bar;
    return uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. ? 0. : texture2D(labels, uv).a;
}
float profile(float within, float band) {
    float t = clamp(within / band, 0., 1.);
    return 1. - sqrt(t * (2. - t));
}
vec3 field(vec2 p) { // the way out of the capsule at p, and how far out it is
    float r = min(half_.x, half_.y);
    vec2 v = p - clamp(p, r - half_, half_ - r);
    float l = length(v);
    return vec3(l > 1e-4 ? v / l : vec2(0., -1.), l - r);
}
float seen(vec2 p) { // magnified, and bent ever more towards the rim
    vec3 f = field(p);
    if (f.z >= 0.) return ink_at(center + p);
    float size = 2. * min(half_.x, half_.y);
    float material = .2 * size * up * profile(-f.z, .16 * size);
    float content = 17.5 * up * profile(-f.z + material, 11.2);
    return ink_at(center + (p - f.xy * (material + content)) / (1. + ${MOTION.magnify} * up));
}
void main() {
    vec2 p = vec2(gl_FragCoord.x, canvas.y * dpr - gl_FragCoord.y) / dpr - canvas * .5;
    vec3 f = field(p);
    vec3 a = vec3(seen(p));
    float depth = -f.z;
    if (depth > 0. && depth < 14.) { // the colours part along the rim: seven images, each its share
        vec2 way = mat2(-.258819, .965926, .965926, .258819) * f.xy * (2. * min(half_.x, half_.y) * up / 57.);
        float w1 = seen(p + way), c1 = seen(p - way), w2 = seen(p + 2. * way), c2 = seen(p - 2. * way);
        float w3 = seen(p + 3. * way), c3 = seen(p - 3. * way);
        vec3 parted = vec3((w1 + 2. * w2 + 3. * w3) / 6., (3. * a.g + 2. * (w1 + c1) + w2 + c2) / 9., (c1 + 2. * c2 + 3. * c3) / 6.);
        a = mix(a, parted, (1. - depth / 14.) * up);
    }
    float most = max(a.r, max(a.g, a.b));
    float cover = most * clamp(.5 - f.z * dpr, 0., 1.);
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
    const at = Object.fromEntries(['canvas', 'bar', 'center', 'half_', 'dpr', 'up', 'ink', 'ground']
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
            dpr = 2; // enough for a moving picture, and light on slow phones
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
        draw(x, y, w, h, widest, up, place) {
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
            canvas.style.transform = place(size.W, size.H);
            gl.uniform2f(at.center, x, y);
            gl.uniform2f(at.half_, w / 2, h / 2);
            gl.uniform1f(at.up, up);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    };
}

/* ---------- Glass that bends what is behind it ---------- */
/* The bar and the lens bend the page along their rim. Only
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

let barGlass = false;
export function initBarGlass(sidebar, phone) {
    if (!CAN_BEND || barGlass) return; // first-paint.js has done it, or ui.js where it is missing
    barGlass = true;
    const menu = document.getElementById('mobile-menu-btn');
    let drawn = '';
    new ResizeObserver(() => {
        if (!phone.matches || sidebar.classList.contains('mobile-open')) return;
        const w = Math.round(sidebar.offsetWidth), h = Math.round(sidebar.offsetHeight);
        if (!w || !h || drawn === `${w}x${h}`) return;
        drawn = `${w}x${h}`;
        bendFilter('bar-glass', w, h, { rim: 18, bend: 36 });
        lensBend = bendFilter('lens-glass', Math.round((w - 8) / 5) + MOTION.lift, h - 8 + MOTION.lift, { rim: 22, bend: 22, split: .16 });
        sidebar.style.setProperty('--glass-refraction', 'url(#bar-glass)');
        if (!menu?.offsetWidth) return;
        bendFilter('menu-glass', menu.offsetWidth, menu.offsetHeight, { rim: 16, bend: 28 });
        menu.style.setProperty('--glass-refraction', 'url(#menu-glass)');
    }).observe(sidebar);
}

/* ---------- A switch with two or more sides ---------- */
/** The bend along the rim of a strip; first-paint.js does it for those already in the page */
const bent = new Set();
export function bendRim(bar) {
    if (!CAN_BEND || bent.has(bar)) return;
    bent.add(bar);
    const id = `rim-glass-${bent.size}`;
    let drawn = '';
    new ResizeObserver(() => {
        const w = bar.offsetWidth, h = bar.offsetHeight;
        if (!w || !h || drawn === `${w}x${h}`) return;
        drawn = `${w}x${h}`;
        bendFilter(id, w, h, { rim: 18, bend: 36 });
        bar.style.setProperty('--rim-refraction', `url(#${id})`);
    }).observe(bar);
}

/** What the strips of glass (style.css) share with the phone bar: the page bends along their
 *  rim, and held they swell, light up and give way to a drag. Along the strip only a quarter
 *  of the way counts, past its ends and across it all of it. */
function glassBody(bar) {
    let from = null;
    bendRim(bar);
    const pull = (e) => {
        if (!from) return;
        const w = bar.offsetWidth, h = bar.offsetHeight, { scale, threshold } = weigh(w, h);
        const x = e.clientX - from.left, start = from.x - from.left, way = x - start, up = e.clientY - from.y;
        const inside = clamp(x, 0, w) - clamp(start, 0, w);
        const dx = Math.sign(way) * Math.min(MOTION.pull / w, (Math.abs(way) - .75 * Math.abs(inside)) / threshold);
        const dy = Math.sign(up) * Math.min(MOTION.pull / w, Math.abs(up) / threshold);
        const strain = Math.abs(dx) - Math.abs(dy);
        bar.style.setProperty('--pull-x', `${(dx * w).toFixed(2)}px`);
        bar.style.setProperty('--pull-y', `${(dy * h).toFixed(2)}px`);
        bar.style.setProperty('--grow-x', (scale + strain).toFixed(5));
        bar.style.setProperty('--grow-y', (scale - strain).toFixed(5));
    };
    return {
        press(e) {
            from = { x: e.clientX, y: e.clientY, left: bar.getBoundingClientRect().left };
            bar.style.setProperty('--press-x', `${(from.x - from.left).toFixed(0)}px`);
            bar.classList.add('is-held');
            pull(e);
        },
        pull,
        release() {
            from = null;
            bar.classList.remove('is-held');
            ['--pull-x', '--pull-y', '--grow-x', '--grow-y'].forEach(name => bar.style.removeProperty(name));
        }
    };
}

/** The lens of a .zh-switch: press a side and it lifts and goes there, drag and it follows,
 *  let go and it lands. The buttons keep their own click handlers and aria-pressed. */
export function initGlassSwitch(root) {
    const buttons = [...root.querySelectorAll('button')];
    const chosen = () => Math.max(0, buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true'));
    const body = glassBody(root);
    const place = (at) => root.style.setProperty('--at', at);
    let hold = null, landing = 0, dropped = -1e9, last = chosen();
    root.style.setProperty('--sides', buttons.length);
    if (!root.querySelector('.zh-switch-lens')) root.insertAdjacentHTML('beforeend', '<span class="zh-switch-lens" aria-hidden="true"><span></span></span>');
    const lift = () => { clearTimeout(landing); root.classList.add('is-lifted'); };
    const land = () => {
        root.classList.remove('is-dragging');
        clearTimeout(landing);
        landing = setTimeout(() => root.classList.remove('is-lifted'), MOTION.hang * 1000);
    };
    const settle = () => { place(chosen()); land(); };

    place(chosen());
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready'))); // no run on opening the page
    new MutationObserver(() => {
        if (last === chosen()) return; // pages may set the same side again
        last = chosen();
        if (!hold) { lift(); settle(); }
    })
        .observe(root, { subtree: true, attributeFilter: ['aria-pressed'] });
    if (CAN_BEND) {
        let drawn = '';
        new ResizeObserver(() => {
            const { offsetWidth: w, offsetHeight: h } = root.querySelector('.zh-switch-lens');
            if (!w || !h || drawn === `${w}x${h}`) return;
            drawn = `${w}x${h}`;
            bendFilter('switch-glass', w, h, { rim: 22, bend: 16, split: .12 });
            root.style.setProperty('--glass-refraction', 'url(#switch-glass)');
        }).observe(root);
    }

    root.addEventListener('pointerdown', (e) => {
        const index = buttons.indexOf(e.target.closest('button'));
        if (index < 0 || !e.isPrimary || e.button !== 0) return;
        hold = { id: e.pointerId, index, x: e.clientX, at: index, dragged: false };
        body.press(e);
        lift();
        place(index);
    });
    root.addEventListener('pointermove', (e) => {
        if (hold?.id !== e.pointerId) return;
        body.pull(e);
        const way = e.clientX - hold.x;
        if (!hold.dragged) {
            if (Math.abs(way) <= 5) return;
            hold.dragged = true;
            root.classList.add('is-dragging');
            try { root.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
        }
        hold.at = clamp(hold.index + way / buttons[0].offsetWidth, 0, buttons.length - 1);
        place(hold.at);
    });
    const release = (e, cancelled) => {
        if (hold?.id !== e.pointerId) return;
        const { dragged, at } = hold;
        body.release();
        hold = null;
        if (dragged) dropped = performance.now();
        if (dragged && !cancelled) buttons[Math.round(at)].click();
        if (dragged || cancelled) settle();
        else landing = setTimeout(settle, 60); // the click comes right after a tap
    };
    window.addEventListener('pointerup', (e) => release(e, false));
    window.addEventListener('pointercancel', (e) => release(e, true));
    // After a drag, the browser's own click must not join in
    root.addEventListener('click', (e) => {
        if (e.isTrusted && e.detail && performance.now() - dropped < 400) { e.preventDefault(); e.stopPropagation(); }
    }, true);
}

/* ---------- The bar ---------- */
/** Loads a page while the lens is still on its way to its tab. */
function prefetch({ href }) {
    if (!href || navigator.connection?.saveData || [...document.head.querySelectorAll('link[rel="prefetch"]')].some(l => l.href === href)) return;
    document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href }));
}

/** A strip of page links on glass (.unit-subnav). As on the phone bar, a press brings the
 *  lens, a drag takes it along, and the page opens once it has landed. */
export function initGlassTabs(strip) {
    const RUN = 260, SLOP = 5, LET_GO = 90; // ms as in courses.css, px, px
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const bar = strip.parentElement;
    const links = [...strip.querySelectorAll('a')];
    const first = links.find(l => l.matches('.active'));
    if (!first) return;
    const lens = strip.querySelector('.subnav-lens');
    lens.classList.toggle('can-bend', CAN_BEND);
    // unit-tabs.js on the next page then keeps the bar where it is
    const leave = (link) => {
        const stuck = scrollY > 0 && bar.getBoundingClientRect().top <= parseFloat(getComputedStyle(bar).top) + 2;
        try { if (stuck) sessionStorage.setItem('tn-unit-tabs-stuck', link.href); } catch { /* no storage */ }
    };
    let chosen = first, hold = null, timer = 0, dropped = -1e9, pressed = 0, bent = '', bend = null;
    const middle = (l) => l.offsetLeft + l.offsetWidth / 2;
    const nearest = (x) => links.reduce((a, b) => (Math.abs(middle(b) - x) < Math.abs(middle(a) - x) ? b : a));
    const put = (link, x = middle(link)) => {
        lens.style.setProperty('--x', `${(x - link.offsetWidth / 2).toFixed(1)}px`);
        lens.style.setProperty('--w', `${link.offsetWidth}px`);
    };
    const mark = (link) => {
        chosen.classList.remove('active');
        chosen = link;
        chosen.classList.add('active');
    };
    const lift = (link) => {
        clearTimeout(timer);
        const w = link.offsetWidth, h = lens.offsetHeight;
        if (CAN_BEND && bent !== `${w}x${h}`) {
            bent = `${w}x${h}`;
            bend = bendFilter('subnav-glass', w, h, { rim: 22, bend: 16, split: .12 });
        }
        bend?.size(lens.offsetWidth, h);
        strip.classList.add('is-moving', 'is-lifted');
    };
    // The names differ in width: the bend follows the lens as it grows and shrinks
    if (CAN_BEND) new ResizeObserver(() => { if (strip.classList.contains('is-lifted')) bend?.size(lens.offsetWidth, lens.offsetHeight); }).observe(lens);
    const goHome = () => {
        strip.classList.remove('is-dragging');
        mark(first);
        put(first);
        clearTimeout(timer);
        timer = setTimeout(() => { timer = 0; strip.classList.remove('is-lifted'); }, RUN / 2);
    };
    const open = (link, wait = RUN) => {
        strip.classList.remove('is-dragging');
        if (link === first) { goHome(); return; }
        prefetch(link);
        lift(link);
        mark(link);
        put(link);
        timer = setTimeout(() => {
            strip.classList.remove('is-lifted'); // it settles, then the page changes
            timer = setTimeout(() => { leave(link); location.href = link.href; }, 60);
        }, wait);
    };

    const body = glassBody(bar);

    // The same choice as in unit-tabs.js, again when the width or the font changes
    let room = 0;
    const fit = () => {
        bar.classList.remove('is-compact');
        bar.classList.toggle('is-compact', strip.scrollWidth > bar.clientWidth + 1);
        if (!hold && !timer) { strip.classList.remove('is-moving'); put(chosen); }
    };
    fit();
    new ResizeObserver(() => { if (room !== (room = bar.parentElement.clientWidth)) fit(); }).observe(bar.parentElement);
    document.fonts?.ready.then(fit);

    strip.addEventListener('dragstart', (e) => e.preventDefault());
    strip.addEventListener('pointerdown', (e) => {
        const link = e.target.closest('a');
        if (!link || !e.isPrimary || e.button !== 0 || calm.matches || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        hold = { id: e.pointerId, link, x: e.clientX, y: e.clientY, since: performance.now(), dragged: false };
        body.press(e);
        lift(link);
        put(link);
    });
    strip.addEventListener('pointermove', (e) => {
        if (hold?.id !== e.pointerId) return;
        body.pull(e);
        const way = e.clientX - hold.x;
        if (!hold.dragged) {
            if (Math.abs(way) <= SLOP) return;
            hold.dragged = true;
            strip.classList.add('is-dragging');
            try { strip.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
        }
        const x = clamp(middle(hold.link) + way, middle(links[0]), middle(links.at(-1)));
        hold.over = nearest(x);
        mark(hold.over);
        put(hold.over, x);
    });
    const release = (e, cancelled) => {
        if (hold?.id !== e.pointerId) return;
        const { dragged, over, since } = hold;
        body.release();
        const { top, bottom } = strip.getBoundingClientRect();
        const away = e.clientY < top - LET_GO || e.clientY > bottom + LET_GO;
        hold = null;
        if (dragged) dropped = performance.now();
        if (cancelled || (dragged && away)) goHome();
        else if (dragged) open(over);
        else timer = setTimeout(goHome, 400); // the click comes right after; if not, nothing was chosen
        pressed = since;
    };
    window.addEventListener('pointerup', (e) => release(e, false));
    window.addEventListener('pointercancel', (e) => release(e, true));
    strip.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (e.detail && performance.now() - dropped < 400) { e.preventDefault(); return; } // the end of a drag
        if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        if (calm.matches) { leave(link); return; }
        e.preventDefault();
        // The lens has been on its way since the press
        open(link, e.detail ? clamp(RUN - (performance.now() - pressed), 90, RUN) : RUN);
    });
    // Shown again by the back button
    window.addEventListener('pageshow', (e) => { if (e.persisted) goHome(); });
}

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
    let leaving = null; // the page to open once the bar is at rest
    let undo = null;    // puts the current tab back, should this page be shown again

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

    const REST = { grow: 1, x: 0, y: 0, strain: 0 };
    const nearest = (x) => lens.tabs.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));

    /** Puts the glass over the current tab, in place of the ordinary highlight. */
    function show(x) {
        const { bar, tabs, labels } = measure();
        if (!tabs.length) return false;
        const el = document.createElement('span');
        el.className = lensBend ? 'tab-lens can-bend' : 'tab-lens';
        const from = tabs.find(t => isCurrent(t.el)) || tabs.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
        lens = {
            el, bar, tabs, labels, x: spring(from.x), w: spring(from.w), lift: spring(), clear: spring(),
            flex: createFlex(), weight: weigh(bar.width, bar.height),
            grow: spring(1), pullX: spring(), pullY: spring(), strain: spring(), glow: spring(), pull: REST,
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
        clearTimeout(leaving?.timer);
        leaving = null;
        hold = null;
        if (!lens) return;
        cancelAnimationFrame(lens.frame);
        cut(null);
        lens.under?.classList.remove('is-under');
        lens.el.remove();
        view?.canvas.remove();
        lens.tabs.forEach(({ el }) => { el.style.translate = el.style.scale = ''; });
        ['--bar-move', '--glow', '--press-x'].forEach(name => sidebar.style.removeProperty(name));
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

    /** Opens the page of a tab. The bar comes to rest first, looking just as it will there:
     *  caught in mid-run it would freeze, then show twice while the pages cross-fade. */
    function leave(tab) {
        go(tab);
        leaving = { tab, timer: setTimeout(open, 600) }; // in case no frames are drawn
    }
    function open() {
        const { el } = leaving.tab;
        clear();
        const old = [...sidebar.querySelectorAll('.nav-link.active, .has-active')];
        old.forEach(o => o.classList.remove('active', 'has-active'));
        el.classList.remove('is-pressed');
        el.classList.add('active');
        undo = () => {
            el.classList.remove('active');
            old.forEach(o => o.classList.add(o.matches('.nav-link') ? 'active' : 'has-active'));
            undo = null;
        };
        location.href = el.href;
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
    /** The bar follows a drag: within it only a quarter of the way counts, past its edge all of it. */
    function pullTo(px, py) {
        const { bar, weight } = lens;
        const along = (now, start, length) => {
            const way = now - start, inside = clamp(now, 0, length) - clamp(start, 0, length);
            return Math.sign(way) * Math.min(MOTION.pull / length, (Math.abs(way) - .75 * Math.abs(inside)) / weight.threshold);
        };
        const dx = along(px - bar.left, hold.x - bar.left, bar.width), dy = along(py - bar.top, hold.y - bar.top, bar.height);
        lens.pull = { grow: weight.scale, x: dx * bar.width, y: dy * bar.height, strain: Math.abs(dx) - Math.abs(dy) };
    }
    function draw() {
        const { el, bar, flex } = lens;
        const up = clamp(lens.clear.x);
        const w = (lens.w.x + MOTION.lift * lens.lift.x) * flex.width.x;
        const h = (bar.height - 8 + MOTION.lift * lens.lift.x) * flex.height.x;
        const x = lens.x.x + flex.drift.x * flex.width.x, y = bar.height / 2;
        // The bar is swollen and pulled as one, but not .sidebar itself: that would trap the
        // fixed panels of the Chinese pages. Its glass, the tabs and the lens each move.
        const sx = lens.grow.x + lens.strain.x, sy = lens.grow.x - lens.strain.x;
        const px = lens.pullX.x * sx, py = lens.pullY.x * sy, middle = bar.width / 2;
        const scale = `scale(${sx.toFixed(5)},${sy.toFixed(5)})`;
        sidebar.style.setProperty('--bar-move', `translate(${px.toFixed(2)}px,${py.toFixed(2)}px) ${scale}`);
        sidebar.style.setProperty('--glow', clamp(lens.glow.x).toFixed(3));
        for (const tab of lens.tabs) {
            tab.el.style.translate = `${(px + (tab.x - middle) * (sx - 1)).toFixed(2)}px ${py.toFixed(2)}px`;
            tab.el.style.scale = `${sx.toFixed(5)} ${sy.toFixed(5)}`;
        }
        const place = (W, H) => `translate3d(${(middle + px + (x - middle) * sx - W / 2).toFixed(2)}px,${(y + py - H / 2).toFixed(2)}px,0) ${scale}`;
        el.style.width = `${w.toFixed(2)}px`;
        el.style.height = `${h.toFixed(2)}px`;
        el.style.transform = place(w, h);
        el.style.setProperty('--up', up.toFixed(3));
        lensBend?.size(w, h);
        const drawn = lens.view && up > .01;
        if (lens.view) {
            lens.view.canvas.hidden = !drawn;
            if (drawn) lens.view.draw(x, y, w, h, lens.widest, up, place);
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
            const { bar, weight } = l;
            const fast = leaving && MOTION.leave;
            moving = [move(l.x, l.to, fast || l.how, dt), move(l.w, l.goal.w, MOTION.size, dt)].some(Boolean);
            l.upFor += dt;
            if (l.up && !hold && l.upFor >= (fast ? .1 : MOTION.hang) && Math.abs(l.x.x - l.to) < (fast ? 40 : MOTION.near)) l.up = false;
            const rising = l.up ? 1 : 0;
            const pull = hold ? l.pull : REST, by = hold ? weight.hold : fast || weight.release;
            const sx = l.grow.x + l.strain.x, lift = l.up ? MOTION.lift : 0;
            moving = [
                move(l.lift, rising, MOTION.rise, dt, MOTION.lift), move(l.clear, rising, fast || (l.up ? MOTION.rise : MOTION.fade), dt, 2),
                move(l.grow, pull.grow, by, dt, bar.width), move(l.strain, pull.strain, by, dt, bar.width),
                move(l.pullX, pull.x, by, dt), move(l.pullY, pull.y, by, dt), move(l.glow, hold ? 1 : 0, fast || MOTION.fade, dt, 2),
                l.flex.step(dt, bar.width / 2 + l.pullX.x * sx + (l.x.x - bar.width / 2) * sx, l.goal.w + lift, bar.height - 8 + lift)
            ].some(Boolean) || moving;
            // To the eye it is at rest a good while before the springs are
            if (fast && !l.up && Math.abs(l.x.x - l.to) < .6 && l.lift.x < .04 && l.clear.x < .04 && Math.abs(l.grow.x - 1) * bar.width < .8) { open(); return; }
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
        clearTimeout(leaving?.timer);
        leaving = null;
        prefetch(link);
        if (!lens && !show(e.clientX)) return;
        const tab = lens.tabs.find(t => t.el === link);
        if (!tab) return;
        hold = { id: e.pointerId, tab, x: e.clientX, y: e.clientY, since: performance.now(), dragged: false };
        sidebar.style.setProperty('--press-x', `${(e.clientX - lens.bar.left).toFixed(0)}px`);
        pullTo(e.clientX, e.clientY);
        go(tab, { up: true });
    });
    sidebar.addEventListener('pointermove', (e) => {
        if (hold?.id !== e.pointerId) return;
        const way = e.clientX - hold.x;
        pullTo(e.clientX, e.clientY);
        if (!hold.dragged) {
            if (Math.abs(way) <= SLOP) return;
            hold.dragged = true;
            try { sidebar.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
        }
        const half = hold.tab.w / 2;
        const x = clamp(hold.tab.x + way, half, lens.bar.width - half);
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
        if (group || isCurrent(el) || calm.matches) return;
        e.preventDefault();
        leave(tab);
    });
    // Its panel closed: back to the current tab, unless the lens has gone to another
    sidebar.addEventListener('toggle', (e) => {
        if (lens && !hold && !lens.home && !e.target.open && lens.goal.el.closest('details') === e.target) goHome();
    }, true);
    phone.addEventListener('change', clear);
    window.addEventListener('resize', clear);
    window.addEventListener('pageshow', () => { clear(); undo?.(); });
}
