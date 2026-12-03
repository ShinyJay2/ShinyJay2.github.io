// Showcase figures: PPO surface, SIGReg shadow, attention order. Uses the shared engine in figures.js.
import {ppo} from './rl-math.js';
import {cloud, moments} from './explainer-math.js';
const {register, figure, camera, tex, f2, pad, P, poly, pline, seg, lab, dot, op, lerp, slider, choice, reduce, again} = globalThis.FX;
// Figure: the PPO clipped objective as a surface over ratio r and advantage A.
function ppoSurface(host) {
  const X = r => (r - 1) * 1.5, Y = a => a * .7, Z = l => l * .3;
  const L = (r, a, e) => ppo(r, a, e).objective;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 430,
    title: 'One surface, two plateaus',
    desc: 'The surface is the clipped objective L(r, A) for every ratio r between 0 and 2 and advantage A between −2 and 2. Drag the figure to turn it. Fixing A cuts out the one-dimensional curve drawn in the original paper; its plateau lies on the favorable side of the clipping interval.',
    controls: slider('A', 'Advantage A', -2, 2, .05, 1.5) + slider('eps', 'Clipping width ε', .05, .4, .01, .2) + slider('r', 'Probability ratio r', 0, 2, .01, 1.5),
    init: {az: -.62, el: .5, planes: 0, slice: 0, mesh: 1, A: 1.5, eps: .2, r: 1.5},
    tau: {az: .7, el: .7, A: .6, r: .5, planes: .5, slice: .5},
    rotate: [-1.3, .4, 0, 1.1],
    steps: [
      {caption: 'The clipped objective over ratio r and advantage A.', to: {az: -.62, el: .5, planes: 0, slice: 0, mesh: 1, A: 1.5, r: 1.5}},
      {caption: 'Two planes mark the clipping interval, r = 1 ± ε.', to: {planes: 1}},
      {caption: 'Fix the advantage: cut the surface at A.', to: {slice: 1}},
      {caption: 'Face the cut. With A > 0 the curve goes flat past 1 + ε.', to: {az: 0, el: .03, r: 1.6, mesh: .15}, hold: 4},
      {caption: 'Make A negative. Now the flat side is below 1 − ε.', to: {A: -1.5, r: .45}, hold: 4},
      {caption: 'Back to the surface: every cut has one plateau, on its favorable side.', to: {az: -.62, el: .5, mesh: 1}, hold: 4}
    ],
    format: (n, v) => (+v).toFixed(2),
    equation: k => k < 1 ? 'L(r,A)=\\min\\big(\\htmlClass{fx-a}{rA},\\;\\operatorname{clip}(r,\\,1-\\epsilon,\\,1+\\epsilon)\\,A\\big)' : k < 2 ? 'L(r,A)=\\min\\big(rA,\\;\\operatorname{clip}(r,\\,\\htmlClass{fx-b}{1-\\epsilon},\\,\\htmlClass{fx-b}{1+\\epsilon})\\,A\\big)' : 'L(r,\\htmlClass{fx-a}{A})=\\min\\big(r\\htmlClass{fx-a}{A},\\;\\operatorname{clip}(r,\\,1-\\epsilon,\\,1+\\epsilon)\\,\\htmlClass{fx-a}{A}\\big)',
    readout: s => {const g = ppo(s.r, s.A, s.eps);return `${pad('r', 3)}= ${f2(s.r)}\n${pad('A', 3)}= ${f2(s.A)}\n${pad('ε', 3)}= ${f2(s.eps)}\n${pad('L', 3)}= ${f2(g.objective, 3)}\n${Math.abs(s.A) < .02 ? 'no signal' : g.plateau ? 'on plateau' : 'on slope'}`;},
    render: (s, id) => {
      const cam = camera(s.az, s.el, 108, 300, 214), out = [];
      // floor grid on the plane L = 0
      let g = '';
      for (let r = 0; r <= 2.0001; r += .2) g += seg(cam([X(r), Y(-2.2), 0]), cam([X(r), Y(2.2), 0]), 'fx-grid');
      for (let a = -2; a <= 2.0001; a += .4) g += seg(cam([X(-.15), Y(a), 0]), cam([X(2.15), Y(a), 0]), 'fx-grid');
      out.push(`<g mask="url(#${id}m)">${g}</g>`);
      // axes
      const o = cam([X(0), Y(-2.2), 0]);
      out.push(seg(cam([X(0), 0, 0]), cam([X(2.2), 0, 0]), 'fx-axis'), lab(cam([X(2.28), 0, 0]), 'r', 'fx-lab', 4, 4));
      const aVis = Math.min(1, (Math.abs(Math.sin(s.az)) + Math.abs(Math.sin(s.el))) * 3);
      out.push(seg(cam([X(0), Y(-2.3), 0]), cam([X(0), Y(2.3), 0]), 'fx-axis'), lab(cam([X(0), Y(2.45), 0]), 'A', 'fx-lab', -4, 0, op(aVis)));
      out.push(seg(cam([X(0), 0, Z(-4.2)]), cam([X(0), 0, Z(3)]), 'fx-axis'), lab(cam([X(0), 0, Z(3.25)]), 'L', 'fx-lab', -4, 0));
      for (const r of [1, 2]) {const p = cam([X(r), 0, 0]);out.push(lab(p, r, 'fx-tick', -3, 15));}
      // surface quads, painted back to front
      const quads = [], nr = 20, na = 16;
      for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
        const r0 = 2 * i / nr, r1 = 2 * (i + 1) / nr, a0 = -2 + 4 * j / na, a1 = -2 + 4 * (j + 1) / na;
        const pts = [[r0, a0], [r1, a0], [r1, a1], [r0, a1]].map(([r, a]) => cam([X(r), Y(a), Z(L(r, a, s.eps))]));
        quads.push({d: pts.reduce((m, p) => m + p[2], 0) / 4, pts});
      }
      quads.sort((a, b) => b.d - a.d);
      out.push(`<g class="fx-mesh"${op(s.mesh)}>` + quads.map(q => poly(q.pts, '')).join('') + '</g>');
      // clipping planes
      if (s.planes > .01) for (const r of [1 - s.eps, 1 + s.eps]) {
        const pts = [[-2.2, -4.4], [2.2, -4.4], [2.2, 2.6], [-2.2, 2.6]].map(([a, l]) => cam([X(r), Y(a), Z(l)]));
        out.push(poly(pts, 'fx-plane-b', op(s.planes)));
        out.push(lab(cam([X(r), Y(-2.2), Z(-4.4)]), r < 1 ? '1 − ε' : '1 + ε', 'fx-tick fx-b', -12, 16, op(s.planes)));
      }
      // slice at fixed A
      if (s.slice > .01) {
        const ys = Y(s.A), pts = [[-.15, -4.4], [2.15, -4.4], [2.15, 2.8], [-.15, 2.8]].map(([r, l]) => cam([X(r), ys, Z(l)]));
        out.push(poly(pts, 'fx-plane', op(.9 * s.slice)));
        const rs = Array.from({length: 101}, (_, i) => i / 50);
        out.push(pline(rs.map(r => cam([X(r), ys, Z(r * s.A)])), 'fx-ref', op(s.slice)));
        out.push(pline(rs.map(r => cam([X(r), ys, Z(L(r, s.A, s.eps))])), 'fx-curve', op(s.slice)));
        out.push(`<g${op(s.slice)}>${dot(cam([X(s.r), ys, Z(L(s.r, s.A, s.eps))]))}</g>`);
      }
      return out.join('');
    }
  });
}

// Figure: SIGReg shadow of a latent cloud onto a unit direction (2D).
function sigregShadow(host) {
  // 2D: the latents live in a plane and the shadow is one-dimensional, so no depth is needed.
  const sc = 40, cx = 300, cy = 225, bins = 24, lo = -4, hi = 4, w = (hi - lo) / bins, HB = 165;
  const shapes = {gaussian: cloud('gaussian'), line: cloud('line'), stretch: cloud('stretch'), collapse: cloud('collapse')};
  let pos = shapes.gaussian.map(p => [...p]), prev = 0;
  const xy = (x, y) => [cx + x * sc, cy - y * sc];
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 450,
    title: 'The shadow of a cloud on a direction', readoutTop: true,
    desc: 'Samples sit in the latent plane (z₁, z₂). Projecting them onto a unit direction u gives one number per sample. Their histogram is drawn standing on the u axis, next to the standard normal density, and turns with u.',
    controls: choice('shape', 'Point cloud', [['gaussian', 'Isotropic Gaussian'], ['line', 'Line collapse'], ['stretch', 'Stretched Gaussian'], ['collapse', 'Point collapse']]) + slider('theta', 'Direction angle θ', 0, 180, 1, 20),
    init: {arrow: 0, proj: 0, hist: 0, ref: 0, theta: 20, shape: 'gaussian'},
    tau: {theta: .9, proj: .6, hist: .6},
    steps: [
      {caption: '256 latent samples in the plane.', to: {shape: 'gaussian', arrow: 0, proj: 0, hist: 0, ref: 0, theta: 20}},
      {caption: 'Choose a unit direction u.', to: {arrow: 1}},
      {caption: 'Project every sample onto u: each lands at s = uᵀz.', to: {proj: 1}},
      {caption: 'Stack the landing points into a histogram on the u axis.', to: {hist: 1}},
      {caption: 'Compare it with the standard normal density.', to: {ref: 1}},
      {caption: 'Turn u. A Gaussian cloud casts the same shadow in every direction.', to: {theta: 160}, hold: 4.5},
      {caption: 'A line-shaped cloud does not: at 90° its shadow is a spike.', to: {shape: 'line', theta: 90}, hold: 4.5}
    ],
    format: (n, v) => n === 'theta' ? `${(+v).toFixed(0)}°` : v,
    equation: k => k < 2 ? 'z_i\\in\\mathbb R^2,\\qquad \\htmlClass{fx-b}{u}=(\\cos\\theta,\\,\\sin\\theta)' : k < 4 ? 's_i=\\htmlClass{fx-b}{u}^{\\top}z_i' : 's_i=\\htmlClass{fx-b}{u}^{\\top}z_i\\;\\overset{?}{\\sim}\\;\\mathcal N(0,1)\\quad\\text{for every unit }\\htmlClass{fx-b}{u}',
    readout: s => {const a = s.theta * Math.PI / 180, v = pos.map(([x, y]) => x * Math.cos(a) + y * Math.sin(a)), m = moments(v);return `θ    = ${f2(s.theta, 0)}°\nu    = (${f2(Math.cos(a))}, ${f2(Math.sin(a))})\nmean = ${f2(m.mean, 3)}\nvar  = ${f2(m.variance, 3)}`;},
    render: (s, id) => {
      const now = performance.now(), dt = Math.min(.05, prev ? (now - prev) / 1000 : 0);prev = now;
      const target = shapes[s.shape], kf = reduce.matches ? 1 : 1 - Math.exp(-dt / .45);
      let gap = 0;pos.forEach((p, i) => {const dx = target[i][0] - p[0], dy = target[i][1] - p[1];p[0] += dx * kf;p[1] += dy * kf;gap = Math.max(gap, Math.abs(dx) + Math.abs(dy));});if (gap > 1e-3) again();
      const a = s.theta * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, out = [];
      // a point at coordinate t along u, lifted h px along the normal
      const onU = (t, h = 0) => [cx + t * ux * sc + h * nx, cy - t * uy * sc - h * ny];
      let g = '';
      for (let n = -5; n <= 5; n++) {g += seg(xy(n, -5.2), xy(n, 5.2), 'fx-grid');g += seg(xy(-5.2, n), xy(5.2, n), 'fx-grid');}
      out.push(`<g mask="url(#${id}m)">${g}</g>`);
      out.push(seg(xy(-5.4, 0), xy(5.4, 0), 'fx-axis'), seg(xy(0, -5.4), xy(0, 5.4), 'fx-axis'));
      const near = v => op(Math.min(1, Math.abs(v) * 4 + 1 - s.arrow));
      out.push(lab(xy(5.5, 0), 'z<tspan baseline-shift="sub" font-size="10">1</tspan>', 'fx-lab', 2, 5, near(Math.sin(a))), lab(xy(0, 5.5), 'z<tspan baseline-shift="sub" font-size="10">2</tspan>', 'fx-lab', 6, 4, near(Math.cos(a))));
      const sh = pos.map(([x, y]) => x * ux + y * uy), dim = 1 - .55 * s.hist;
      if (s.proj > .02) out.push('<g class="fx-thin"' + op(Math.sin(Math.min(1, s.proj) * Math.PI) * .9 + .12 * s.proj * (1 - s.hist)) + '>' + pos.slice(0, 80).map(([x, y], i) => seg(xy(x, y), xy(sh[i] * ux, sh[i] * uy), '')).join('') + '</g>');
      out.push(`<g class="fx-samples"${op(dim)}>` + pos.map(([x, y]) => {const p = xy(x, y);return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.3"/>`;}).join('') + '</g>');
      if (s.arrow > .01) {
        const tip = onU(1), base = onU(0), q = [nx, -ny], d = [ux, -uy];
        out.push(`<g${op(s.arrow)}>` + seg(onU(-5.2), onU(5.2), 'fx-line-b') + seg(base, tip, 'fx-vec-b') + poly([tip, [tip[0] - 9 * d[0] + 4 * q[0], tip[1] - 9 * d[1] + 4 * q[1]], [tip[0] - 9 * d[0] - 4 * q[0], tip[1] - 9 * d[1] - 4 * q[1]]], 'fx-head-b') + lab(tip, 'u', 'fx-lab fx-b', 4 * ux - 12 * nx, -4 * uy + 12 * ny) + '</g>');
      }
      if (s.proj > .02) out.push(`<g class="fx-rug"${op(s.proj)}>` + sh.map(t => seg(onU(t, -3), onU(t, 3), '')).join('') + '</g>');
      if (s.hist > .01) {
        const counts = Array(bins).fill(0);sh.forEach(v => {const i = Math.floor((v - lo) / w);if (i >= 0 && i < bins) counts[i]++;});
        out.push(`<g class="fx-bars">` + counts.map((c, i) => {const h = Math.min(1, c / (sh.length * w)) * HB * s.hist, t0 = lo + i * w + .03, t1 = t0 + w - .06;if (h < .3) return '';return poly([onU(t0), onU(t1), onU(t1, h), onU(t0, h)], '');}).join('') + '</g>');
      }
      if (s.ref > .01) {
        const ts = Array.from({length: 121}, (_, i) => lo + i * (hi - lo) / 120);
        out.push(pline(ts.map(t => onU(t, Math.exp(-t * t / 2) / Math.sqrt(2 * Math.PI) * HB)), 'fx-ref', op(s.ref)));
        out.push(lab(onU(1.6, .3 * HB), 'N(0, 1)', 'fx-tick', 0, 0, op(s.ref)));
      }
      return out.join('');
    }
  });
}

// Figure: the same product computed in two orders.
function attentionOrder(host) {
  const D = 3;
  const layout = (mode, Lc, c) => {
    // blocks are centred on two row lines whose spacing follows the largest block
    const gap = 46, rowH = Lc * c, c1 = 52 + rowH / 2, c2 = c1 + rowH + 74, blocks = {};
    const place = (row, items) => {let x = 30;items.forEach(([key, rows, cols]) => {blocks[key] = {x, y: row - rows * c / 2, w: cols * c, h: rows * c, rows, cols};x += cols * c + gap;});};
    if (mode === 0) {place(c1, [['Q', Lc, D], ['K', D, Lc], ['M', Lc, Lc]]);place(c2, [['M2', Lc, Lc], ['V', Lc, D], ['Y', Lc, D]]);}
    else {place(c1, [['K', D, Lc], ['V', Lc, D], ['M', D, D]]);place(c2, [['Q', Lc, D], ['M2', D, D], ['Y', Lc, D]]);}
    return blocks;
  };
  const names = {Q: 'Q', K: 'K<tspan baseline-shift="super" font-size="10">⊤</tspan>', V: 'V', Y: 'Y'};
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 440,
    title: 'Same output, different intermediate',
    desc: 'Q and V are L × D, Kᵀ is D × L, with D = 3. Both orders produce the same L × D output Y. The usual order passes through an L × L matrix; the Linear Attention order passes through a D × D matrix whose size does not depend on L.',
    controls: choice('mode', 'Order', [['0', 'Usual: (Q Kᵀ) V'], ['1', 'Linear Attention: Q (Kᵀ V)']]) + slider('L', 'Sequence length L', 4, 12, 1, 6),
    init: {mode: '0', m: 0, L: 6, b1: 0, b2: 0, hot: 0},
    tau: {m: .55, L: .5, b1: .9, b2: .9, hot: .4},
    onInput: (t, n, v) => {if (n === 'mode') {t.m = +v;t.b1 = 1;t.b2 = 1;}},
    steps: [
      {caption: 'Three inputs: Q and V are L × D, Kᵀ is D × L.', to: {mode: '0', m: 0, L: 6, b1: 0, b2: 0, hot: 0}},
      {caption: 'Usual order: multiply Q by Kᵀ first.', to: {b1: 1, hot: 1}},
      {caption: 'The intermediate is L × L. Longer sequences grow it quadratically.', to: {L: 11}, hold: 4},
      {caption: 'Multiplying by V gives the L × D output.', to: {b2: 1, hot: 0}},
      {caption: 'Linear Attention order: multiply Kᵀ by V first.', to: {mode: '1', m: 1, b1: 1, b2: 0, hot: 1}, hold: 4},
      {caption: 'The intermediate is D × D, whatever L is. Q then gives the same Y.', to: {b2: 1, hot: 0}, hold: 4.5}
    ],
    format: (n, v) => n === 'mode' ? v : v,
    equation: k => k < 4 ? '\\htmlClass{fx-a}{[QK^{\\top}]}\\,V\\;=\\;Q\\,[K^{\\top}V]' : '[QK^{\\top}]\\,V\\;=\\;Q\\,\\htmlClass{fx-a}{[K^{\\top}V]}',
    readout: s => {const L = Math.round(s.L), lin = s.m > .5, inter = lin ? D * D : L * L, macs = lin ? 2 * L * D * D : 2 * L * L * D;return `L = ${L}   D = ${D}\nintermediate  ${lin ? 'D × D' : 'L × L'} = ${inter}\nmultiply-adds ${macs}`;},
    render: (s, id) => {
      const Lc = s.L, c = Math.min(14, 128 / Math.max(Lc, 8)), A = layout(0, Lc, c), B = layout(1, Lc, c), m = s.m, out = [];
      const Lint = Math.round(Lc), lin = s.m > .5;
      const box = key => {const a = A[key], b = B[key];return {x: lerp(a.x, b.x, m), y: lerp(a.y, b.y, m), w: lerp(a.w, b.w, m), h: lerp(a.h, b.h, m)};};
      const grid = (bx, cls, fill = 0, fillCls = '') => {
        let g = `<rect class="${cls}" x="${bx.x.toFixed(1)}" y="${bx.y.toFixed(1)}" width="${bx.w.toFixed(1)}" height="${bx.h.toFixed(1)}" rx="1.5"/>`;
        if (fill > 0) {const cols = Math.max(1, Math.round(bx.w / c)), rows = Math.max(1, Math.round(bx.h / c)), n = Math.round(fill * rows * cols), cw = bx.w / cols, ch = bx.h / rows;let f = '';for (let i = 0; i < n; i++) {const r = Math.floor(i / cols), q = i % cols;f += `<rect x="${(bx.x + q * cw + .8).toFixed(1)}" y="${(bx.y + r * ch + .8).toFixed(1)}" width="${(cw - 1.6).toFixed(1)}" height="${(ch - 1.6).toFixed(1)}" rx="1"/>`;}g += `<g class="${fillCls}">${f}</g>`;}
        for (let x = bx.x + c; x < bx.x + bx.w - c * .3; x += c) g += `<line class="fx-cell" x1="${x.toFixed(1)}" y1="${bx.y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(bx.y + bx.h).toFixed(1)}"/>`;
        for (let y = bx.y + c; y < bx.y + bx.h - c * .3; y += c) g += `<line class="fx-cell" x1="${bx.x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(bx.x + bx.w).toFixed(1)}" y2="${y.toFixed(1)}"/>`;
        return g;
      };
      const name = (bx, t, dims, cls = 'fx-lab') => lab([bx.x, bx.y], t, cls, 0, -10) + lab([bx.x, bx.y + bx.h], dims, 'fx-tick', 0, 15);
      const op1 = lin ? ['K', 'V'] : ['Q', 'K'], hot = s.hot;
      for (const key of ['Q', 'K', 'V']) {
        const bx = box(key), dims = key === 'K' ? 'D × L' : 'L × D', active = op1.includes(key) && hot > .5;
        out.push(`<g class="${active ? 'fx-mat fx-on' : 'fx-mat'}">` + grid(bx, 'fx-frame') + name(bx, names[key], dims) + '</g>');
      }
      const M = box('M'), M2 = box('M2'), Y = box('Y'), mName = lin ? 'K<tspan baseline-shift="super" font-size="10">⊤</tspan>V' : 'QK<tspan baseline-shift="super" font-size="10">⊤</tspan>', mDims = lin ? 'D × D' : 'L × L';
      out.push('<g class="fx-mat fx-inter">' + grid(M, 'fx-frame', s.b1, 'fx-fill') + name(M, mName, mDims, 'fx-lab fx-a') + '</g>');
      out.push(`<g class="fx-mat fx-inter"${op(s.b1)}>` + grid(M2, 'fx-frame', 1, 'fx-fill fx-faint') + name(M2, mName, mDims, 'fx-lab fx-a') + '</g>');
      out.push(`<g class="fx-mat"${op(.25 + .75 * s.b2)}>` + grid(Y, 'fx-frame', s.b2, 'fx-fill-y') + name(Y, 'Y', 'L × D') + '</g>');
      // operators between blocks
      const opBetween = (a, b, t) => lab([(a.x + a.w + b.x) / 2, a.y + a.h / 2 + 6], t, 'fx-op', -5, 0);
      const k1 = lin ? ['K', 'V'] : ['Q', 'K'], k2 = lin ? ['Q', 'M2'] : ['M2', 'V'];
      const bb = key => key === 'M2' ? M2 : box(key);
      out.push(opBetween(bb(k1[0]), bb(k1[1]), '×'), opBetween(bb(k1[1]), M, '='), opBetween(bb(k2[0]), bb(k2[1]), '×'), opBetween(bb(k2[1]), Y, '='));
      return out.join('');
    }
  });
}

register('ppo-surface', ppoSurface);
register('sigreg-shadow', sigregShadow);
register('attention-order', attentionOrder);
