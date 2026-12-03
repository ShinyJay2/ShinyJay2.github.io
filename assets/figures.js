// Figures that follow skills/conversation-to-blog/references/visual-design.md.
// Shared visual language: hairline strokes, fading grids, site palette, calm eased motion.

// Figures always animate, even when the OS asks for reduced motion (site owner's choice).
const reduce = {matches: false, addEventListener() {}};
const f2 = (x, n = 2) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n);
const pad = (s, n) => String(s).padEnd(n);
const tex = (s, display = false) => globalThis.katex ? globalThis.katex.renderToString(s, {displayMode: display, throwOnError: false, trust: true, strict: false}) : s;
const P = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
const poly = (pts, cls, extra = '') => `<path class="${cls}" d="${P(pts)}Z"${extra}/>`;
const pline = (pts, cls, extra = '') => `<path class="${cls}" d="${P(pts)}"${extra}/>`;
const seg = (a, b, cls, extra = '') => `<line class="${cls}" x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"${extra}/>`;
const lab = (p, t, cls = 'fx-lab', dx = 0, dy = 0, extra = '') => `<text class="${cls}" x="${(p[0] + dx).toFixed(1)}" y="${(p[1] + dy).toFixed(1)}"${extra}>${t}</text>`;
const dot = (p, cls = '') => `<circle class="fx-halo ${cls}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="8"/><circle class="fx-dot ${cls}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6"/>`;
const op = o => ` opacity="${Math.max(0, Math.min(1, o)).toFixed(3)}"`;
const lerp = (a, b, t) => a + (b - a) * t;

// Orthographic camera. az turns about the vertical axis, el tilts the view down.
function camera(az, el, scale, cx, cy) {
  const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
  return ([x, y, z]) => {const X = x * ca - y * sa, Y = x * sa + y * ca;return [cx + scale * X, cy - scale * (z * ce + Y * se), Y * ce - z * se];};
}

// A grid that fades toward its edges through a radial mask.
function fadeDefs(id) {return `<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="${id}m" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#${id}g)"/></mask></defs>`;}

const icon = {
  prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3v10M10.5 3v10"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3v10l8-5z"/></svg>'
};
const slider = (name, title, min, max, step, value) => `<label>${title}<output data-for="${name}">${value}</output><input name="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const choice = (name, title, items) => `<label>${title}<select name="${name}">${items.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;

let uid = 0, wantMore = false;
// A render function calls again() while it runs a timed effect of its own.
const again = () => {wantMore = true;};
function figure(host, cfg) {
  const id = 'fx' + (++uid), {W, H, steps} = cfg;
  host.classList.add('fx');
  host.tabIndex = 0;
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', cfg.title + '. Left and right arrows change the step, space plays or pauses.');
  host.innerHTML = `<div class="fx-head"><span class="fx-num">Figure ${cfg.num}</span><h3>${cfg.title}</h3></div>
<div class="fx-stage"><p class="fx-caption" aria-live="polite"></p><svg class="fx-svg" viewBox="0 0 ${W} ${H}" role="img"></svg><pre class="fx-readout${cfg.readoutTop ? ' fx-top' : ''}" aria-hidden="true"></pre></div>
<div class="fx-eq"></div>
<div class="fx-bar"><button type="button" class="fx-btn" data-act="prev" aria-label="Previous step">${icon.prev}</button><button type="button" class="fx-btn" data-act="play" aria-label="Pause">${icon.pause}</button><button type="button" class="fx-btn" data-act="next" aria-label="Next step">${icon.next}</button><ol class="fx-steps"></ol></div>
${cfg.controls ? `<div class="fx-controls">${cfg.controls}</div>` : ''}
<p class="fx-desc">${cfg.desc}</p>`;
  const svg = host.querySelector('svg'), cap = host.querySelector('.fx-caption'), read = host.querySelector('.fx-readout'), eq = host.querySelector('.fx-eq'), playBtn = host.querySelector('[data-act=play]');
  const s = {...cfg.init}, t = {...cfg.init};
  let k = -1, playing = !reduce.matches, since = 0, last = 0, raf = 0, visible = false;
  const sync = () => host.querySelectorAll('.fx-controls [name]').forEach(inp => {if (inp.name in t && document.activeElement !== inp) {inp.value = t[inp.name];} const o = host.querySelector(`output[data-for="${inp.name}"]`);if (o) o.textContent = cfg.format ? cfg.format(inp.name, inp.value) : inp.value;});
  // Steps are grouped by a category select (cfg.groupBy, or the first select whose value the steps change).
  // Prev, next, play and the step dots stay inside the category that is currently selected.
  const selects = [...(cfg.controls || '').matchAll(/<select name="(\w+)"/g)].map(m => m[1]);
  const gkey = cfg.groupBy === false ? null : cfg.groupBy ?? selects.find(n => new Set(steps.map((_, i) => String(cumulative(i)[n]))).size > 1);
  function cumulative(i) {const st = {...cfg.init};for (let j = 0; j <= i; j++) Object.assign(st, steps[j].to);return st;}
  const groups = steps.map((_, i) => gkey ? String(cumulative(i)[gkey]) : '');
  let list = steps.map((_, i) => i), group = null;
  const pinned = {};  // other selects the reader chose stay as chosen while stepping
  const setGroup = g => {
    if (g === group) return;group = g;list = steps.map((_, i) => i).filter(i => !gkey || groups[i] === g);
    host.querySelector('.fx-steps').innerHTML = list.map((i, n) => `<li><button type="button" data-step="${i}" aria-label="Step ${n + 1}: ${steps[i].caption}"></button></li>`).join('');
    host.querySelector('.fx-bar').hidden = list.length < 2;
  };
  const move = d => {const n = list.indexOf(k);go(list[((n < 0 ? 0 : n + d) % list.length + list.length) % list.length]);};
  const go = i => {
    k = (i + steps.length) % steps.length;since = 0;clearTimeout(timer);timer = 0;
    for (let j = 0; j <= k; j++) Object.assign(t, steps[j].to);
    Object.assign(t, pinned);
    setGroup(groups[k]);
    cap.textContent = steps[k].caption;svg.setAttribute('aria-label', steps[k].caption);
    host.querySelectorAll('.fx-steps button').forEach(b => b.toggleAttribute('aria-current', +b.dataset.step === k));
    if (cfg.equation) eq.innerHTML = tex(cfg.equation(k, t), true);
    sync();kick();
  };
  const setPlay = p => {playing = p;clearTimeout(timer);timer = 0;playBtn.innerHTML = p ? icon.pause : icon.play;playBtn.setAttribute('aria-label', p ? 'Pause' : 'Play');since = 0;kick();};
  let timer = 0, dirty = true;
  const draw = () => {wantMore = false;svg.innerHTML = fadeDefs(id) + cfg.render(s, id);read.textContent = cfg.readout(s);const more = wantMore;wantMore = false;return more;};
  const frame = now => {
    raf = 0;const dt = Math.min(.05, last ? (now - last) / 1000 : 0);last = now;
    let moving = false;
    for (const key in t) {
      if (typeof t[key] !== 'number') {if (s[key] !== t[key]) {s[key] = t[key];dirty = true;}continue;}
      if (typeof s[key] !== 'number' || !Number.isFinite(s[key])) {s[key] = t[key];dirty = true;continue;}
      const tau = reduce.matches ? 0 : (cfg.tau?.[key] ?? .35), d = t[key] - s[key];
      if (d === 0) continue;
      // Snap once the remaining gap is invisible, relative to the size of the value.
      if (!tau || Math.abs(d) < 5e-4 * Math.max(1, Math.abs(t[key]))) s[key] = t[key];else {s[key] += d * (1 - Math.exp(-dt / tau));moving = true;}
      dirty = true;
    }
    // Draw only when something changed; a figure may ask for more frames for its own timed effects.
    let more = false;
    if (dirty) {dirty = false;more = draw();}
    if (playing) {since += dt;if (since > (steps[k].hold ?? 3.4) + 1.5) {move(1);return;}}
    if (moving || more) {if (more) dirty = true;raf = requestAnimationFrame(frame);return;}
    last = 0;
    // Settled: wait for the next step with a timer instead of drawing frames.
    if (playing && visible) {clearTimeout(timer);timer = setTimeout(() => {timer = 0;if (playing && visible) move(1);}, Math.max(0, (steps[k].hold ?? 3.4) - since) * 1000);}
  };
  function kick() {dirty = true;if (!raf && visible) {last = 0;raf = requestAnimationFrame(frame);}}
  const setVisible = v => {visible = v && !document.hidden;if (visible) kick();else {clearTimeout(timer);timer = 0;if (raf) {cancelAnimationFrame(raf);raf = 0;}}};
  host.addEventListener('click', e => {
    const b = e.target.closest('button');if (!b) return;
    if (b.dataset.act === 'play') setPlay(!playing);
    else if (b.dataset.act === 'prev') {setPlay(false);move(-1);}
    else if (b.dataset.act === 'next') {setPlay(false);move(1);}
    else if (b.dataset.step) {setPlay(false);go(+b.dataset.step);}
  });
  host.addEventListener('input', e => {const n = e.target.name;if (!n) return;
    if (gkey && n === gkey) {for (const key in pinned) delete pinned[key];const first = groups.indexOf(String(e.target.value));if (first >= 0) {go(first);setPlay(!reduce.matches && list.length > 1);return;}setGroup(String(e.target.value));}
    if (e.target.tagName === 'SELECT' && n !== gkey) pinned[n] = e.target.value;
    setPlay(false);const v = e.target.type === 'range' ? +e.target.value : e.target.value;t[n] = v;cfg.onInput?.(t, n, v);if (cfg.equation) eq.innerHTML = tex(cfg.equation(k, t), true);sync();kick();});
  host.addEventListener('keydown', e => {
    if (e.target.matches('input,select')) return;
    if (e.key === 'ArrowRight') {setPlay(false);move(1);e.preventDefault();}
    else if (e.key === 'ArrowLeft') {setPlay(false);move(-1);e.preventDefault();}
    else if (e.key === ' ' && e.target === host) {setPlay(!playing);e.preventDefault();}
  });
  if (cfg.rotate) {
    let drag = null;
    svg.addEventListener('pointerdown', e => {drag = {x: e.clientX, y: e.clientY, az: t.az, el: t.el};svg.setPointerCapture(e.pointerId);setPlay(false);});
    svg.addEventListener('pointermove', e => {if (!drag) return;const [a0, a1, e0, e1] = cfg.rotate;t.az = Math.max(a0, Math.min(a1, drag.az + (e.clientX - drag.x) / 160));t.el = Math.max(e0, Math.min(e1, drag.el + (e.clientY - drag.y) / 220));kick();});
    svg.addEventListener('pointerup', () => drag = null);
    svg.classList.add('fx-rotatable');
  }
  let inView = false;
  new IntersectionObserver(entries => {inView = entries[entries.length - 1].isIntersecting;setVisible(inView);}, {rootMargin: '120px 0px'}).observe(host);
  document.addEventListener('visibilitychange', () => setVisible(inView));
  reduce.addEventListener?.('change', () => setPlay(false));
  playBtn.innerHTML = playing ? icon.pause : icon.play;
  go(0);
  draw();
}


// Figures live in separate modules named by data-module. A module is fetched and mounted
// only when its figure comes within reach of the viewport, so long posts stay light.
const figures = {}, loading = {}, ready = () => !!globalThis.katex;
const HASH = '__FX_HASHES__';
const hashes = HASH.startsWith('{') ? JSON.parse(HASH) : {};
let numbered = false;
function number() {if (numbered) return;numbered = true;document.querySelectorAll('[data-figure]').forEach((el, i) => {if (!el.dataset.num) el.dataset.num = i + 1;});}
function mount(el) {const fn = figures[el.dataset.figure];if (fn && !el.dataset.mounted && ready()) {el.dataset.mounted = 1;fn(el);}}
function load(el) {
  const mod = el.dataset.module;
  if (mod && !loading[mod]) loading[mod] = import(`./${mod}.js${hashes[mod + '.js'] ? '?v=' + hashes[mod + '.js'] : ''}`);
  (loading[mod] || Promise.resolve()).then(() => mount(el));
}
export function register(name, fn) {figures[name] = fn;document.querySelectorAll(`[data-figure="${name}"][data-near]`).forEach(mount);}
const FX = {register, figure, camera, tex, f2, pad, P, poly, pline, seg, lab, dot, op, lerp, slider, choice, reduce, again};
globalThis.FX = FX;
function start() {
  number();
  const io = new IntersectionObserver(entries => entries.forEach(e => {if (e.isIntersecting) {io.unobserve(e.target);e.target.dataset.near = 1;load(e.target);}}), {rootMargin: '800px 0px'});
  document.querySelectorAll('[data-figure]').forEach(el => io.observe(el));
}
if (ready()) start();else addEventListener('load', start, {once: true});
export {figure, camera, tex, f2, pad, P, poly, pline, seg, lab, dot, op, lerp, slider, choice, reduce, again};
