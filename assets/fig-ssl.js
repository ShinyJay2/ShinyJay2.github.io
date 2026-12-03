// Self-supervised learning figures: SIGReg latent geometry, unit-circle arrows, frequency signature,
// and the JEPA L1 and EMA explainers. Visual language: skills/conversation-to-blog/references/visual-design.md.
// All samples use fixed seeds; they are illustrations, not experimental results.
import {gaussianCF, cf, ema, normalPairs, cloud, moments} from './explainer-math.js';
const {register, figure, f2, pad, poly, pline, seg, lab, dot, op, lerp, slider, choice, reduce, again} = globalThis.FX;

if (typeof document !== 'undefined' && !document.getElementById('fig-ssl-style')) {
  const st = document.createElement('style');st.id = 'fig-ssl-style';
  st.textContent = `.fx .fxs-b.fx-dot,.fx .fxs-b.fx-halo{fill:var(--viz-secondary)}
.fx .fxs-curve-b{fill:none;stroke:var(--viz-secondary);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fx .fxs-contour{fill:none;stroke:var(--accent);stroke-width:.8;stroke-dasharray:4 4;stroke-opacity:.45}
.fx .fxs-circle{fill:none;stroke:var(--text);stroke-width:1;stroke-opacity:.45}
.fx .fxs-ray{stroke:var(--muted);stroke-width:.8;stroke-opacity:.45}
.fx .fxs-comp{stroke:var(--viz-secondary);stroke-width:.9;stroke-dasharray:3 3}
.fx .fxs-mean{stroke:var(--accent);stroke-width:2.2;stroke-linecap:round}
.fx .fxs-head{fill:var(--accent)}
.fx .fxs-target{fill:var(--bg);stroke:var(--text);stroke-width:1.4}
.fx .fxs-mark{stroke:var(--muted);stroke-width:.9;stroke-dasharray:2 3}
.fx .fxs-push{stroke-width:2;stroke-linecap:round}.fx .fxs-push.a{stroke:var(--accent)}.fx .fxs-push.b{stroke:var(--viz-secondary)}
.fx .fxs-ph.a{fill:var(--accent)}.fx .fxs-ph.b{fill:var(--viz-secondary)}
.fx .fxs-online{fill:none;stroke:var(--viz-secondary);stroke-width:1.1;stroke-opacity:.75;stroke-linejoin:round}`;
  document.head.appendChild(st);
}

const clampN = (x, a, b) => Math.max(a, Math.min(b, x));
const arrowHead = (from, to, cls, size = 8) => {
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy);if (len < 1.5) return '';
  const d = [dx / len, dy / len], q = [-d[1], d[0]], s = Math.min(size, len * .6);
  return poly([to, [to[0] - s * d[0] + s * .45 * q[0], to[1] - s * d[1] + s * .45 * q[1]], [to[0] - s * d[0] - s * .45 * q[0], to[1] - s * d[1] - s * .45 * q[1]]], cls);
};
const grid2d = (id, xs, ys, X, Y) => {let g = '';for (const x of xs) g += seg([X(x), Y(ys[0])], [X(x), Y(ys.at(-1))], 'fx-grid');for (const y of ys) g += seg([X(xs[0]), Y(y)], [X(xs.at(-1)), Y(y)], 'fx-grid');return `<g mask="url(#${id}m)">${g}</g>`;};
const sub = (b, i) => `${b}<tspan baseline-shift="sub" font-size="10">${i}</tspan>`;

// Shape changes are animated through per-shape weights in the figure state (w_<shape>),
// so the engine eases them and redraws until they settle.
const weightsFor = (keys, shape) => Object.fromEntries(keys.map(k => ['w_' + k, k === shape ? 1 : 0]));
function mix(sets, s) {
  const keys = Object.keys(sets);let tot = 0;for (const k of keys) tot += s['w_' + k];
  const first = sets[keys[0]];
  return first.map((_, i) => {
    if (Array.isArray(first[i])) {let x = 0, y = 0;for (const k of keys) {const w = s['w_' + k] / tot;x += w * sets[k][i][0];y += w * sets[k][i][1];}return [x, y];}
    let v = 0;for (const k of keys) v += s['w_' + k] / tot * sets[k][i];return v;
  });
}
const ALL = ['gaussian', 'collapse', 'line', 'stretch', 'binary', 'shifted'];
const W = sh => weightsFor(ALL, sh);
const tauFor = keys => Object.fromEntries(keys.map(k => ['w_' + k, .45]));

const shapeOptions = [['gaussian', 'Isotropic Gaussian'], ['collapse', 'Point collapse'], ['line', 'Line collapse'], ['stretch', 'Stretched Gaussian']];

// SIGReg: the geometry of latent space.
function latent(host) {
  const shapes = Object.fromEntries(shapeOptions.map(([k]) => [k, cloud(k)]));
  const keys = Object.keys(shapes), sc = 52, cx = 300, cy = 215;
  const X = x => cx + x * sc, Y = y => cy - y * sc;
  const words = {gaussian: 'variance 1 in every direction', collapse: 'all 256 at the origin', line: 'no vertical variation', stretch: 'Gaussian, not isotropic'};
  let pts = shapes.gaussian;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 430, readoutTop: true,
    title: 'The geometry of latent space',
    desc: 'The same 256 underlying samples (fixed seed) under different transformations. Dashed rings are equal-density contours, not boundaries or surfaces that points must lie on. Population variances: isotropic 1 and 1, stretched 2.89 and 0.1225. Finite samples fluctuate around these targets, and a few tail samples may lie beyond the displayed window.',
    controls: choice('shape', 'Distribution', shapeOptions),
    init: {shape: 'gaussian', rings: 0, ...W('gaussian')},
    tau: {rings: .5, ...tauFor(ALL)},
    onInput: (t, n, v) => {if (n === 'shape') Object.assign(t, W(v));},
    steps: [
      {caption: '256 embeddings from an isotropic Gaussian.', to: {...W('gaussian'), shape: 'gaussian', rings: 0}},
      {caption: 'Its equal-density contours are circles: every direction has variance 1.', to: {rings: 1}},
      {caption: 'Point collapse: every embedding moves to the origin.', to: {...W('collapse'), shape: 'collapse'}},
      {caption: 'Line collapse: two stored coordinates, one useful dimension.', to: {...W('line'), shape: 'line'}, hold: 4},
      {caption: 'Stretched: both coordinates vary, but unequally.', to: {...W('stretch'), shape: 'stretch'}, hold: 4},
      {caption: 'Back to the target SIGReg pushes toward.', to: {...W('gaussian'), shape: 'gaussian'}}
    ],
    equation: (k, t) => ({gaussian: 'z\\sim\\mathcal N(0,\\,I_2)', collapse: 'z=0\\quad\\text{for every sample}', line: 'z=(x,\\,0),\\quad x\\sim\\mathcal N(0,1)', stretch: 'z=(1.7x,\\;0.35y),\\quad\\operatorname{Var}=(2.89,\\;0.1225)'})[t.shape],
    readout: s => {const a = moments(pts.map(p => p[0])), b = moments(pts.map(p => p[1]));return `${words[s.shape]}\nvar z₁ = ${f2(a.variance, 3)}\nvar z₂ = ${f2(b.variance, 3)}`;},
    render: (s, id) => {
      pts = mix(shapes, s);
      const out = [grid2d(id, [-4, -3, -2, -1, 0, 1, 2, 3, 4], [-4, -3, -2, -1, 0, 1, 2, 3, 4], X, Y)];
      out.push(seg([X(-4.2), Y(0)], [X(4.2), Y(0)], 'fx-axis'), seg([X(0), Y(-4)], [X(0), Y(4)], 'fx-axis'));
      out.push(lab([X(4.3), Y(0)], sub('z', 1), 'fx-lab', 2, 5), lab([X(0), Y(4.05)], sub('z', 2), 'fx-lab', 6, 4));
      for (const t of [-3, 3]) out.push(lab([X(t), Y(0)], t < 0 ? '−3' : '3', 'fx-tick', -5, 16));
      if (s.rings > .01 && (s.shape === 'gaussian' || s.shape === 'stretch')) {
        const [rx, ry] = s.shape === 'stretch' ? [1.7, .35] : [1, 1];
        for (const r of [1, 2, 3]) out.push(`<ellipse class="fxs-contour" cx="${cx}" cy="${cy}" rx="${(sc * r * rx).toFixed(1)}" ry="${(sc * r * ry).toFixed(1)}"${op(s.rings)}/>`);
      }
      out.push('<g class="fx-samples">' + pts.filter(([x, y]) => Math.abs(x) < 4.1 && Math.abs(y) < 4).map(([x, y]) => `<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="2.4"/>`).join('') + '</g>');
      return out.join('');
    }
  });
}

// One-dimensional projected values used by the characteristic-function figures.
function oneDim(shape) {return shape === 'collapse' ? Array(32).fill(0) : shape === 'binary' ? Array.from({length: 32}, (_, i) => i % 2 ? 1 : -1) : normalPairs(32, 512).map(([x]) => x + (shape === 'shifted' ? 1 : 0));}
const scalarOptions = [['gaussian', 'Gaussian sample'], ['binary', 'Equal mass at −1 and +1'], ['collapse', 'All values zero'], ['shifted', 'Gaussian sample shifted by +1']];
const scalars = Object.fromEntries(scalarOptions.map(([k]) => [k, oneDim(k)]));

// SIGReg: from a number to an arrow on the unit circle.
function unitCircle(host) {
  const keys = Object.keys(scalars), cx = 250, cy = 220, R = 150;
  let vals = scalars.gaussian;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 440,
    title: 'From a number to an arrow',
    desc: 'Each of 32 projected values s becomes a unit arrow at angle ωs. The accent arrow is their average (c, q) = (mean cos ωs, mean sin ωs). The hollow marker is the Gaussian target (exp(−ω²/2), 0). The mean of unit arrows usually lies inside the circle; it need not lie on it.',
    controls: choice('shape', 'Projected values', scalarOptions) + slider('w', 'Frequency ω', 0, 6, .05, 0) + slider('i', 'Highlighted sample', 1, 32, 1, 1),
    init: {shape: 'gaussian', w: 0, i: 1, hl: 0, mean: 0, target: 0, ...W('gaussian')},
    tau: {w: .65, hl: .4, mean: .5, target: .4, ...tauFor(ALL)},
    onInput: (t, n, v) => {if (n === 'shape') Object.assign(t, W(v));},
    format: (n, v) => n === 'w' ? (+v).toFixed(2) : v,
    steps: [
      {caption: 'At ω = 0 every value maps to the same arrow, angle 0.', to: {...W('gaussian'), shape: 'gaussian', w: 0, i: 1, hl: 0, mean: 0, target: 0}},
      {caption: 'Raise ω: each value s turns its arrow to angle ωs.', to: {w: 1}, hold: 3.8},
      {caption: 'One sample: its cosine and sine are the arrow’s two components.', to: {hl: 1}},
      {caption: 'Average all 32 arrows: the mean lies inside the circle.', to: {hl: 0, mean: 1}},
      {caption: 'For a Gaussian, the mean sits near the target (exp(−ω²/2), 0).', to: {target: 1}},
      {caption: 'Higher ω spreads the arrows; the mean shrinks toward the centre.', to: {w: 2.5}, hold: 4},
      {caption: 'Equal mass at ±1: mean variance 1, but the mean arrow is (cos ω, 0).', to: {...W('binary'), shape: 'binary', w: 1.5}, hold: 4.5}
    ],
    equation: () => '(c,\\,q)=\\Big(\\tfrac1n\\textstyle\\sum_i\\cos\\omega s_i,\\;\\tfrac1n\\sum_i\\sin\\omega s_i\\Big)\\quad\\text{vs}\\quad(e^{-\\omega^2/2},\\,0)',
    readout: s => {const {c, q} = cf(vals, s.w), j = Math.round(s.i) - 1, a = s.w * vals[j];return `ω  = ${f2(s.w)}\nsample ${j + 1}: s = ${f2(vals[j])}\n  ωs = ${f2(a)}  cos ${f2(Math.cos(a))}  sin ${f2(Math.sin(a))}\nmean c = ${f2(c, 3)}  q = ${f2(q, 3)}\ntarget ${f2(gaussianCF(s.w), 3)}`;},
    readoutTop: true,
    render: (s, id) => {
      vals = mix(scalars, s);
      const out = [], P = a => [cx + R * Math.cos(a), cy - R * Math.sin(a)];
      out.push(seg([cx - R - 30, cy], [cx + R + 30, cy], 'fx-axis'), seg([cx, cy - R - 30], [cx, cy + R + 30], 'fx-axis'));
      out.push(lab([cx + R + 34, cy], 'cos', 'fx-tick', 0, 4), lab([cx, cy - R - 34], 'sin', 'fx-tick', 6, 4));
      out.push(`<circle class="fxs-circle" cx="${cx}" cy="${cy}" r="${R}"/>`);
      out.push('<g>' + vals.map(v => seg([cx, cy], P(s.w * v), 'fxs-ray')).join('') + '</g>');
      if (s.hl > .01) {
        const j = Math.round(s.i) - 1, p = P(s.w * vals[j]);
        out.push(`<g${op(s.hl)}>` + seg([cx, cy], p, 'fx-vec-b') + seg(p, [p[0], cy], 'fxs-comp') + seg(p, [cx, p[1]], 'fxs-comp') + dot(p, 'fxs-b') + lab([p[0], cy], 'cos', 'fx-tick fx-b', -8, 16) + lab([cx, p[1]], 'sin', 'fx-tick fx-b', -26, 4) + '</g>');
      }
      if (s.target > .01) out.push(`<circle class="fxs-target" cx="${(cx + R * gaussianCF(s.w)).toFixed(1)}" cy="${cy}" r="5"${op(s.target)}/>`);
      if (s.mean > .01) {
        const {c, q} = cf(vals, s.w), tip = [cx + R * c * s.mean, cy - R * q * s.mean];
        out.push(seg([cx, cy], tip, 'fxs-mean') + arrowHead([cx, cy], tip, 'fxs-head', 10) + lab(tip, '(c, q)', 'fx-lab fx-a', 8, -8, op(s.mean)));
      }
      return out.join('');
    }
  });
}

// SIGReg: the frequency signature of a distribution.
function frequencySig(host) {
  const keys = Object.keys(scalars), x0 = 70, x1 = 540, y0 = 215, A = 150;
  const X = w => x0 + (x1 - x0) * w / 6, Y = v => y0 - A * v, ws = Array.from({length: 241}, (_, i) => i / 40);
  let vals = scalars.gaussian;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 420, readoutTop: true,
    title: 'The distribution leaves a frequency signature',
    desc: 'Empirical cosine and sine averages over 32 projected values, compared with the Gaussian reference exp(−ω²/2). Equal mass at −1 and +1 has mean 0 and variance 1, but its cosine curve is cos(ω). The squared discrepancy shown is one frequency in one projection, not the complete SIGReg loss. Finite Gaussian samples do not match the population curve exactly.',
    controls: choice('shape', 'Projected values', scalarOptions) + slider('w', 'Inspect frequency ω', 0, 6, .05, 1),
    init: {shape: 'gaussian', ref: 0, cos: 0, sin: 0, w: 1, mark: 0, ...W('gaussian')},
    tau: {ref: .6, cos: .6, sin: .6, w: .6, mark: .4, ...tauFor(ALL)},
    onInput: (t, n, v) => {if (n === 'shape') Object.assign(t, W(v));},
    format: (n, v) => n === 'w' ? (+v).toFixed(2) : v,
    steps: [
      {caption: 'The Gaussian reference: exp(−ω²/2) for every frequency ω.', to: {...W('gaussian'), shape: 'gaussian', ref: 1, cos: 0, sin: 0, mark: 0, w: 1}},
      {caption: 'The sample’s cosine average, traced over ω.', to: {cos: 1}},
      {caption: 'Its sine average stays near zero for a symmetric sample.', to: {sin: 1}},
      {caption: 'Inspect one frequency and compare the two values.', to: {mark: 1, w: 2.5}, hold: 4},
      {caption: 'Equal mass at ±1: variance 1, yet the cosine curve is cos ω.', to: {...W('binary'), shape: 'binary', w: 3.1}, hold: 4.5},
      {caption: 'All values zero: the cosine average is 1 at every ω.', to: {...W('collapse'), shape: 'collapse', w: 2}, hold: 4},
      {caption: 'A shift by +1 shows up in the sine average.', to: {...W('shifted'), shape: 'shifted', w: 1.2}, hold: 4.5}
    ],
    equation: () => 'E(\\omega)=\\big(\\htmlClass{fx-a}{\\bar c(\\omega)}-e^{-\\omega^2/2}\\big)^2+\\htmlClass{fx-b}{\\bar q(\\omega)}^2',
    readout: s => {const {c, q} = cf(vals, s.w), t = gaussianCF(s.w);return `ω       = ${f2(s.w)}\ncos avg = ${f2(c, 3)}\nsin avg = ${f2(q, 3)}\nGauss   = ${f2(t, 3)}\nE(ω)    = ${f2((c - t) ** 2 + q * q, 5)}`;},
    render: (s, id) => {
      vals = mix(scalars, s);
      const out = [grid2d(id, [0, 1, 2, 3, 4, 5, 6], [-1, -.5, 0, .5, 1], X, Y)];
      out.push(seg([X(0), Y(0)], [X(6.15), Y(0)], 'fx-axis'), seg([X(0), Y(-1.1)], [X(0), Y(1.15)], 'fx-axis'));
      for (const w of [0, 2, 4, 6]) out.push(lab([X(w), Y(0)], w, 'fx-tick', -3, 16));
      out.push(lab([X(0), Y(1)], '1', 'fx-tick', -14, 4), lab([X(0), Y(-1)], '−1', 'fx-tick', -20, 4), lab([X(6.2), Y(0)], 'ω', 'fx-lab', 4, 5));
      const part = f => ws.slice(0, Math.max(2, Math.round(ws.length * clampN(f, 0, 1))));
      const curves = ws.map(w => cf(vals, w));
      if (s.ref > .01) out.push(pline(part(s.ref).map(w => [X(w), Y(gaussianCF(w))]), 'fx-ref'));
      if (s.cos > .01) out.push(pline(part(s.cos).map((w, i) => [X(w), Y(curves[i].c)]), 'fx-curve'));
      if (s.sin > .01) out.push(pline(part(s.sin).map((w, i) => [X(w), Y(curves[i].q)]), 'fxs-curve-b'));
      if (s.mark > .01) {
        const {c, q} = cf(vals, s.w);
        out.push(`<g${op(s.mark)}>` + seg([X(s.w), Y(-1.1)], [X(s.w), Y(1.15)], 'fxs-mark') + seg([X(s.w), Y(c)], [X(s.w), Y(gaussianCF(s.w))], 'fx-vec-b') + dot([X(s.w), Y(c)]) + dot([X(s.w), Y(q)], 'fxs-b') + `<circle class="fxs-target" cx="${X(s.w).toFixed(1)}" cy="${Y(gaussianCF(s.w)).toFixed(1)}" r="4.5"/>` + '</g>');
      }
      return out.join('');
    }
  });
}

// JEPA: L1 versus squared error, with the gradient push on the prediction.
function l1Loss(host) {
  const x0 = 250, sx = 62, y0 = 330, sy = 30;
  const X = e => x0 + e * sx, Y = l => y0 - l * sy, es = Array.from({length: 121}, (_, i) => -3 + i / 20);
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 420, readoutTop: true,
    title: 'The same error, two different penalties',
    desc: 'Curve height is the loss; the arrows under the axis are the gradient’s push on the prediction (−gradient), drawn to the same scale for both losses. At zero the L1 value uses subgradient 0.',
    controls: slider('e', 'Prediction error e', -3, 3, .05, 2),
    init: {e: 2, a: 0, b: 0, push: 0},
    tau: {e: .55, a: .6, b: .6, push: .4},
    format: (n, v) => (+v).toFixed(2),
    steps: [
      {caption: 'L1 loss |e| grows linearly with the error.', to: {e: 2, a: 1, b: 0, push: 0}},
      {caption: 'Squared error e² grows quadratically.', to: {b: 1}},
      {caption: 'The gradient push: L1 pushes by 1, squared error by 2e.', to: {push: 1}, hold: 4},
      {caption: 'Near zero the squared push fades; the L1 push stays at full size.', to: {e: .3}, hold: 4},
      {caption: 'Cross zero: both pushes flip direction.', to: {e: -.8}},
      {caption: 'A large error: the squared push dominates, L1 stays at 1.', to: {e: -2.8}, hold: 4}
    ],
    equation: (k, t) => '\\htmlClass{fx-a}{\\tfrac{d}{de}|e|=\\operatorname{sign}(e)}\\qquad\\htmlClass{fx-b}{\\tfrac{d}{de}\\,e^2=2e}',
    readout: s => `e     = ${f2(s.e)}\n|e|   = ${f2(Math.abs(s.e))}\ne²    = ${f2(s.e * s.e)}\ngrad  ${Math.abs(s.e) < .025 ? 0 : Math.sign(s.e)} and ${f2(2 * s.e)}`,
    render: (s, id) => {
      const out = [grid2d(id, [-3, -2, -1, 0, 1, 2, 3], [0, 2, 4, 6, 8, 10], X, Y)];
      out.push(seg([X(-3.2), Y(0)], [X(3.25), Y(0)], 'fx-axis'), seg([X(0), Y(0)], [X(0), Y(10.3)], 'fx-axis'));
      for (const e of [-3, 0, 3]) out.push(lab([X(e), Y(0)], e < 0 ? '−3' : e, 'fx-tick', -4, 16));
      out.push(lab([X(3.3), Y(0)], 'e', 'fx-lab', 4, 5), lab([X(0), Y(10.3)], 'loss', 'fx-tick', 6, 2));
      const part = f => es.slice(0, Math.max(2, Math.round(es.length * clampN(f, 0, 1))));
      if (s.a > .01) out.push(pline(part(s.a).map(e => [X(e), Y(Math.abs(e))]), 'fx-curve'), lab([X(3), Y(3)], '|e|', 'fx-lab fx-a', 6, 4, op(s.a)));
      if (s.b > .01) out.push(pline(part(s.b).filter(e => e * e <= 10).map(e => [X(e), Y(e * e)]), 'fxs-curve-b'), lab([X(-Math.sqrt(10)), Y(10)], 'e²', 'fx-lab fx-b', -24, 6, op(s.b)));
      if (s.a > .5) out.push(dot([X(s.e), Y(Math.abs(s.e))]));
      if (s.b > .5 && s.e * s.e <= 10) out.push(dot([X(s.e), Y(s.e * s.e)], 'fxs-b'));
      out.push(seg([X(s.e), Y(0)], [X(s.e), Y(Math.max(Math.abs(s.e), Math.min(10, s.e * s.e)))], 'fxs-mark'));
      if (s.push > .01) {
        const g1 = Math.abs(s.e) < .025 ? 0 : -Math.sign(s.e), g2 = -2 * s.e, L = 34;
        const r1 = [[X(s.e), y0 + 34], [X(s.e) + g1 * L, y0 + 34]], r2 = [[X(s.e), y0 + 54], [X(s.e) + clampN(g2, -6, 6) * L, y0 + 54]];
        out.push(`<g${op(s.push)}>` + seg(...r1, 'fxs-push a') + arrowHead(...r1, 'fxs-ph a') + seg(...r2, 'fxs-push b') + arrowHead(...r2, 'fxs-ph b') + '</g>');
      }
      return out.join('');
    }
  });
}

// JEPA: an EMA teacher trailing the online parameter.
function emaTeacher(host) {
  const values = normalPairs(121, 789).map(([x], i) => (i < 40 ? 0 : i < 80 ? 1.3 : .7) + .22 * x);values[0] = 0;
  const x0 = 60, x1 = 560, X = i => x0 + (x1 - x0) * i / 120, Y = v => 300 - v * 130;
  let teacher = ema(values, .95, 0), lastM = .95;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 380, readoutTop: true,
    title: 'A teacher that follows more slowly',
    desc: 'One illustrative parameter across 120 updates (fixed seed), not a training experiment. Each update keeps m of the previous teacher and adds 1 − m of the online parameter. Higher momentum smooths fluctuations and increases lag.',
    controls: slider('m', 'Momentum m', 0, .999, .001, .95),
    init: {n: 0, tn: 0, m: .95, teach: 0},
    tau: {n: .6, tn: .6, m: .45, teach: .4},
    format: (n, v) => (+v).toFixed(3),
    onInput: (t, n) => {if (n === 'm') {t.n = 1;t.tn = 1;t.teach = 1;}},
    steps: [
      {caption: 'The online parameter jumps as training moves it.', to: {n: 1, tn: 0, teach: 0, m: .95}, hold: 2},
      {caption: 'The EMA teacher replays the same updates with m = 0.95, trailing each jump.', to: {teach: 1, tn: 1}, hold: 3.5},
      {caption: 'Lower momentum, m = 0.8: the teacher follows faster.', to: {m: .8}},
      {caption: 'Higher momentum, m = 0.99: smoother, with much more lag.', to: {m: .99}, hold: 4},
      {caption: 'At m = 0 the teacher is the online parameter itself.', to: {m: 0}}
    ],
    equation: () => '\\htmlClass{fx-a}{\\bar\\theta_t}=m\\,\\bar\\theta_{t-1}+(1-m)\\,\\htmlClass{fx-b}{\\theta_t}',
    readout: s => {const i = Math.round(s.tn * 120);return `m     = ${f2(s.m, 3)}\nkeep  ${f2(s.m * 100, 1)}%  add ${f2((1 - s.m) * 100, 1)}%\nscale ≈ ${f2(1 / Math.max(1e-3, 1 - s.m), 1)} updates\nupdate ${i}: teacher ${f2(teacher[i], 3)}`;},
    render: (s, id) => {
      if (s.m !== lastM) {lastM = s.m;teacher = ema(values, s.m, 0);}
      const out = [grid2d(id, [0, 20, 40, 60, 80, 100, 120], [-.5, 0, .5, 1, 1.5, 2], X, Y)];
      out.push(seg([X(0), Y(-.6)], [X(122), Y(-.6)], 'fx-axis'), seg([X(0), Y(-.6)], [X(0), Y(2.05)], 'fx-axis'));
      out.push(lab([X(0), Y(-.6)], '0', 'fx-tick', -3, 16), lab([X(120), Y(-.6)], '120 updates', 'fx-tick', -60, 16), lab([X(0), Y(0)], '0', 'fx-tick', -14, 4), lab([X(0), Y(1)], '1', 'fx-tick', -14, 4));
      const online = Math.round(s.n * 120), nn = Math.round(s.tn * 120);
      out.push(pline(values.slice(0, online + 1).map((v, i) => [X(i), Y(v)]), 'fxs-online'));
      const yo = Y(values[120]), yt = Y(teacher[120]), tAbove = yt <= yo;
      out.push(lab([X(122), tAbove ? Math.max(yo, yt + 16) : Math.min(yo, yt - 16)], 'θ', 'fx-lab fx-b', 4, 5));
      if (s.teach > .01 && nn > 0) {
        out.push(`<g${op(s.teach)}>` + pline(teacher.slice(0, nn + 1).map((v, i) => [X(i), Y(v)]), 'fx-curve') + dot([X(nn), Y(teacher[nn])]) + seg([X(nn), Y(teacher[nn])], [X(nn), Y(values[nn])], 'fxs-mark') + '</g>');
        if (nn > 110) out.push(lab([X(122), yt], 'θ̄', 'fx-lab fx-a', 4, tAbove ? -2 : 12));
      }
      return out.join('');
    }
  });
}

register('sigreg-latent', latent);
register('sigreg-circle', unitCircle);
register('sigreg-frequency', frequencySig);
register('jepa-l1', l1Loss);
register('jepa-ema', emaTeacher);
