// LoRA and QLoRA figures. Visual language: skills/conversation-to-blog/references/visual-design.md.
// All matrices and inputs are fixed illustrative numbers, not a trained adapter.
import {NF4, UNIFORM, quantize, blockQuantize, memoryBits, SMALL_WEIGHTS} from './quantization-math.js';
const {register, figure, tex, f2, pline, seg, lab, dot, op, lerp, slider, choice} = globalThis.FX;

if (typeof document !== 'undefined' && !document.getElementById('fig-lora-style')) {
  const st = document.createElement('style');
  st.id = 'fig-lora-style';
  st.textContent = `.fx .lr-c{fill:var(--text);fill-opacity:.03;stroke:var(--muted);stroke-width:.8;stroke-opacity:.75}
.fx .lr-c.f{stroke-dasharray:3 2.5}
.fx .lr-c.t{fill:var(--accent);fill-opacity:.12;stroke:var(--accent);stroke-opacity:.9}
.fx .lr-c.h{fill:var(--accent);fill-opacity:.3;stroke:var(--accent);stroke-width:1.4;stroke-opacity:1}
.fx .lr-c.b{fill:var(--viz-secondary);fill-opacity:.12;stroke:var(--viz-secondary);stroke-opacity:.9}
.fx .lr-c.bh{fill:var(--viz-secondary);fill-opacity:.32;stroke:var(--viz-secondary);stroke-width:1.4;stroke-opacity:1}
.fx .lr-c.z{fill:none;stroke-dasharray:2.5 2.5}
.fx .lr-n{font-family:var(--serif,Georgia,serif);font-size:11px;fill:var(--text);text-anchor:middle;dominant-baseline:central}
.fx .lr-n.s{font-size:10px}.fx .lr-n.m{fill:var(--muted)}.fx .lr-n.a{fill:var(--accent)}.fx .lr-n.b{fill:var(--viz-secondary)}
.fx .lr-t{font-family:var(--serif,Georgia,serif);font-size:14px;fill:var(--text)}
.fx .lr-t.m{fill:var(--muted)}.fx .lr-t.a{fill:var(--accent)}.fx .lr-t.b{fill:var(--viz-secondary)}.fx .lr-t.s{font-size:12px}
.fx .lr-i{font-family:var(--serif,Georgia,serif);font-style:italic;font-size:19px;fill:var(--text);text-anchor:middle}
.fx .lr-i.op{font-style:normal;font-size:24px;fill:var(--muted)}
.fx .lr-i.a{fill:var(--accent)}.fx .lr-i.b{fill:var(--viz-secondary)}.fx .lr-i.m{fill:var(--muted)}
.fx .lr-h{font-family:var(--ui,Arial,sans-serif);font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;fill:var(--muted);text-anchor:middle}
.fx .lr-h.a{fill:var(--accent)}
.fx .lr-rule{stroke:var(--muted);stroke-width:.8;fill:none}.fx .lr-rule.a{stroke:var(--accent)}.fx .lr-rule.f{stroke-dasharray:4 3}
.fx .lr-bar{fill:var(--accent);fill-opacity:.22;stroke:var(--accent);stroke-width:.8}
.fx .lr-bar.b{fill:var(--viz-secondary);stroke:var(--viz-secondary)}
.fx .lr-bar.m{fill:var(--muted);fill-opacity:.18;stroke:var(--muted)}
.fx .lr-bar.s{fill-opacity:.5}
.fx .lr-tick{stroke:var(--muted);stroke-width:1}.fx .lr-tick.on{stroke:var(--accent);stroke-width:2}
.fx .lr-dens{fill:var(--accent);fill-opacity:.06;stroke:var(--accent);stroke-opacity:.35;stroke-width:.8}
.fx .lr-err{stroke:var(--viz-secondary);stroke-width:2;stroke-linecap:round}
.fx .lr-dia{fill:var(--viz-secondary)}.fx .lr-ring{fill:var(--bg);stroke:var(--accent);stroke-width:1.6}`;
  document.head.appendChild(st);
}

// ---------- small drawing helpers ----------
const clamp = x => Math.max(0, Math.min(1, x));
const sg = x => {const a = Math.abs(x).toFixed(2);return (a === '0.00' ? '' : x >= 0 ? '+' : '−') + a;};
const fx = (v, d = 2) => {const a = Math.abs(v).toFixed(d);return (v < 0 && +a !== 0 ? '−' : '') + a;};
const sub = (b, s) => `${b}<tspan baseline-shift="sub" font-size="11">${s}</tspan>`;
const T = (x, y, t, cls = '', o = 1, extra = '') => o <= .01 ? '' : `<text class="lr-t ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${op(o)}${extra}>${t}</text>`;
const I = (x, y, t, cls = '', o = 1) => o <= .01 ? '' : `<text class="lr-i ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${op(o)}>${t}</text>`;
const Hd = (x, y, t, cls = '', o = 1) => o <= .01 ? '' : `<text class="lr-h ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${op(o)}>${t}</text>`;
const N = (x, y, t, cls = '', o = 1) => o <= .01 ? '' : `<text class="lr-n ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${op(o)}>${t}</text>`;
const R = (x, y, w, h, cls = '', o = 1, fo = null) => o <= .01 || w <= 0 || h <= 0 ? '' : `<rect class="lr-c ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5"${op(o)}${fo == null ? '' : ` fill-opacity="${fo.toFixed(3)}"`}/>`;
const Bar = (x, y, w, h, cls = '', o = 1) => o <= .01 || w <= .05 ? '' : `<rect class="lr-bar ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1"${op(o)}/>`;
// A grid of cells; cols may be fractional, the last column fading in.
function grid(x, y, rows, cols, c, cls, {o = 1, shade = null, nums = null, numCls = '', small = false} = {}) {
  let g = '';const n = Math.ceil(cols - 1e-6);
  for (let j = 0; j < n; j++) {const oc = o * clamp(cols - j);for (let i = 0; i < rows; i++) {
    const cc = typeof cls === 'function' ? cls(i, j) : cls;
    g += R(x + j * c + 1, y + i * c + 1, c - 2, c - 2, cc, oc, shade ? shade(i, j) : null);
    if (nums) g += N(x + j * c + c / 2, y + i * c + c / 2 + .5, nums(i, j), (small ? 's ' : '') + (typeof numCls === 'function' ? numCls(i, j) : numCls), oc);
  }}
  return g;
}
function rng(seed) {let s = seed >>> 0;return () => {s = (s * 1664525 + 1013904223) >>> 0;return s / 4294967296;};}
const texture = seed => {const r = rng(seed), v = [...Array(12)].map(() => [...Array(12)].map(() => .25 + .75 * r()));return (i, j) => v[i % 12][j % 12];};

// ---------- 1. Full fine-tuning versus LoRA ----------
function diagramFig(host) {
  const c = 20, D = 6, top = 74, Hm = D * c, tx = texture(23);
  figure(host, {
    num: host.dataset.num || 1, W: 760, H: 300,
    title: 'Full fine-tuning versus LoRA',
    desc: 'A toy layer with a 6 × 6 weight matrix; each square is one number. Dashed outlines are frozen, accent outlines are trained. Full fine-tuning trains a 6 × 6 update ΔW. LoRA writes the update as B (6 × r) times A (r × 6) and keeps W₀ frozen. The readout repeats the count for a 4096 × 4096 layer.',
    controls: choice('method', 'Method', [['lora', 'LoRA'], ['full', 'Full fine-tuning']]) + slider('r', 'Rank r', 1, 4, 1, 2),
    init: {method: 'full', m: 0, show: 0, r: 2},
    tau: {m: .7, show: .6, r: .7},
    onInput: (t, n, v) => {if (n === 'method') {t.m = v === 'lora' ? 1 : 0;t.show = 1;}if (n === 'r') {t.method = 'lora';t.m = 1;t.show = 1;}},
    steps: [
      {caption: 'A frozen 6 × 6 weight W₀ maps the input x to y.', to: {method: 'full', m: 0, show: 0, r: 2}},
      {caption: 'Full fine-tuning trains an update ΔW of the same size: 36 numbers.', to: {show: 1}},
      {caption: 'LoRA writes ΔW as B times A, a 6 × r and an r × 6 matrix.', to: {method: 'lora', m: 1}, hold: 4},
      {caption: 'Rank 4: B gains columns and A gains rows.', to: {r: 4}},
      {caption: 'Rank 1: 12 trainable numbers instead of 36.', to: {r: 1}, hold: 4}
    ],
    format: (n, v) => n === 'method' ? v : String(v),
    equation: (k, t) => t.method === 'lora' && k !== 1 ? 'y=W_0x+\\htmlClass{fx-a}{BA}\\,x' : 'y=W_0x+\\htmlClass{fx-a}{\\Delta W}\\,x',
    readout: s => {const r = Math.round(s.r), lora = s.m > .5, toy = lora ? 2 * D * r : 36, big = lora ? 2 * 4096 * r : 4096 * 4096;return `trainable ${toy}\nfull update 36\n4096 × 4096 layer\n  ${big.toLocaleString('en-US')}${lora ? ` (${(big / 4096 / 4096 * 100).toFixed(2)}%)` : ''}`;},
    render: s => {
      let g = '';const m = s.m, rS = s.r, col = (x, cls) => grid(x, top, D, 1, c, cls, {shade: (i) => .05 + .1 * tx(i, 3)});
      g += col(24, '') + I(34, top + Hm + 26, 'y');
      g += I(56, top + Hm / 2 + 8, '=', 'op');
      const w0 = 74;g += grid(w0, top, D, D, c, 'f', {shade: (i, j) => .03 + .08 * tx(i, j)}) + I(w0 + Hm / 2, top + Hm + 26, sub('W', 0)) + T(w0 + Hm / 2 - 14, top + Hm + 44, '6 × 6', 'm s');
      g += Hd(w0 + Hm / 2, top - 24, 'frozen') + `<path class="lr-rule f" d="M${w0} ${top - 16}h${Hm}"/>`;
      g += col(w0 + Hm + 8, '') + I(w0 + Hm + 18, top + Hm + 26, 'x');
      const plusX = w0 + Hm + 44;g += I(plusX, top + Hm / 2 + 8, '+', 'op', s.show);
      const R0 = plusX + 22;
      // full fine-tuning
      const of = s.show * (1 - m);
      g += grid(R0, top, D, D, c, 't', {o: of, shade: (i, j) => .1 + .25 * tx(i + 5, j)}) + I(R0 + Hm / 2, top + Hm + 26, 'ΔW', 'a', of) + T(R0 + Hm / 2 - 14, top + Hm + 44, '6 × 6', 'm s', of);
      // LoRA: B (6 × r) and A (r × 6)
      const bw = rS * c, ax = R0 + bw + 10, ay = top + (Hm - rS * c) / 2;
      g += grid(R0, top, D, rS, c, 't', {o: m * s.show, shade: (i, j) => .1 + .25 * tx(i + 6, j)}) + I(R0 + bw / 2, top + Hm + 26, 'B', 'a', m) + T(R0 + bw / 2 - 16, top + Hm + 44, `6 × ${Math.round(rS)}`, 'm s', m);
      g += `<g${op(m * s.show)}>` + gridRows(ax, ay, rS, D, c, 't', tx) + '</g>' + I(ax + Hm / 2, top + Hm + 26, 'A', 'a', m) + T(ax + Hm / 2 - 16, top + Hm + 44, `${Math.round(rS)} × 6`, 'm s', m);
      const endX = lerp(R0 + Hm, ax + Hm, m), tw = endX - R0;
      g += Hd(R0 + tw / 2, top - 24, 'trainable', 'a', s.show) + `<path class="lr-rule a" d="M${R0} ${top - 16}h${tw.toFixed(1)}"${op(s.show)}/>`;
      g += `<g${op(s.show)}>` + col(endX + 8, '') + '</g>' + I(endX + 18, top + Hm + 26, 'x', '', s.show);
      g += T(R0 + tw / 2 - 30, top + Hm + 70, 'ΔW = BA', 'a', m * s.show);
      return g;
    }
  });
}
// rows may be fractional (A grows downward)
function gridRows(x, y, rows, cols, c, cls, tx) {
  let g = '';const n = Math.ceil(rows - 1e-6);
  for (let i = 0; i < n; i++) {const oc = clamp(rows - i);for (let j = 0; j < cols; j++) g += R(x + j * c + 1, y + i * c + 1, c - 2, c - 2, cls, oc, .1 + .25 * tx(i + 7, j));}
  return g;
}

// ---------- 2. One entry of BA ----------
const D5 = 5, RMAX = 8;
const r1 = rng(7), LB = [...Array(D5)].map(() => [...Array(RMAX)].map(() => +(r1() * .8 - .4).toFixed(2)));
const r2 = rng(11), LA = [...Array(RMAX)].map(() => [...Array(D5)].map(() => +(r2() * .8 - .4).toFixed(2)));
const prod = (r, i, j) => {let s = 0;for (let k = 0; k < r; k++) s += LB[i][k] * LA[k][j];return s;};
function sumFig(host) {
  const c = 31, B0x = 20, top = 24;
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 500,
    title: 'One entry of BA is a sum of r products',
    desc: 'B is 5 × r and A is r × 5, with fixed illustrative entries between −0.4 and 0.4. One cell of BA multiplies row i of B with column j of A entry by entry and adds the r products. Raising r adds terms; the shape of BA stays 5 × 5.',
    controls: slider('r', 'Rank r', 1, RMAX, 1, 2) + slider('i', 'Row i', 1, 5, 1, 1) + slider('j', 'Column j', 1, 5, 1, 1),
    init: {r: 2, i: 1, j: 1, hl: 0, terms: 0},
    tau: {r: .9, terms: 1.4, hl: .5, i: .3, j: .3},
    steps: [
      {caption: 'ΔW = BA. B is 5 × r, A is r × 5.', to: {r: 2, i: 1, j: 1, hl: 0, terms: 0}},
      {caption: 'One cell of BA uses row i of B and column j of A.', to: {hl: 1}},
      {caption: 'Multiply them pair by pair and add: r = 2 products.', to: {terms: RMAX}, hold: 4},
      {caption: 'r = 3 adds one more pair and one more term.', to: {r: 3}},
      {caption: 'r = 6: six terms. BA is still 5 × 5.', to: {r: 6}, hold: 4},
      {caption: 'Another cell, the same number of terms.', to: {i: 4, j: 2}}
    ],
    equation: (k, t) => {const r = t.r, i = t.i - 1, j = t.j - 1;if (k < 2) return `(BA)_{${t.i}${t.j}}=\\sum_{k=1}^{r}B_{${t.i}k}A_{k${t.j}}`;const terms = [...Array(r)].map((_, q) => `(${sg(LB[i][q]).replace('−', '-')})(${sg(LA[q][j]).replace('−', '-')})`);return `(BA)_{${t.i}${t.j}}=${terms.length > 4 ? terms.slice(0, 3).join('+') + '+\\cdots' : terms.join('+')}=\\htmlClass{fx-a}{${prod(r, i, j).toFixed(3)}}`;},
    readout: s => {const r = Math.round(s.r), i = Math.round(s.i) - 1, j = Math.round(s.j) - 1, n = Math.min(r, Math.floor(s.terms + .02));return `r      = ${r}\ncell   = (${i + 1}, ${j + 1})\nterms  = ${n} of ${r}\nsum    = ${prod(n, i, j).toFixed(4)}\nshape  = 5 × 5`;},
    render: s => {
      const rS = s.r, r = Math.ceil(rS - 1e-6), i = Math.round(s.i) - 1, j = Math.round(s.j) - 1, done = Math.min(rS, s.terms);
      const bx = B0x + RMAX * c + 18, by = top + RMAX * c + 14;
      let g = '';
      // B to the left of BA, right-aligned against it
      const bLeft = bx - 14 - rS * c;
      g += grid(bLeft, by, D5, rS, c, (a, k) => s.hl > .5 && a === i ? (k < done ? 'h' : 't') : '', {nums: (a, k) => sg(LB[a][k]), small: true, numCls: (a) => s.hl > .5 && a === i ? '' : 'm'});
      g += I(bLeft + rS * c / 2, by + D5 * c + 24, 'B', 'a') + T(bLeft + rS * c / 2 - 16, by + D5 * c + 42, `5 × ${Math.round(rS)}`, 'm s');
      // A above BA, bottom-aligned
      const aTop = by - 14 - rS * c;
      let ga = '';for (let k = 0; k < r; k++) {const ok = clamp(rS - k);for (let b = 0; b < D5; b++) {const on = s.hl > .5 && b === j;ga += R(bx + b * c + 1, aTop + k * c + 1, c - 2, c - 2, on ? (k < done ? 'bh' : 'b') : '', ok);ga += N(bx + b * c + c / 2, aTop + k * c + c / 2 + .5, sg(LA[k][b]), 's ' + (on ? '' : 'm'), ok);}}
      g += ga + I(bx - 34, aTop + rS * c / 2 + 6, 'A', 'b') + T(bx - 58, aTop + rS * c / 2 + 24, `${Math.round(rS)} × 5`, 'm s');
      // BA
      const full = Math.round(rS);
      g += grid(bx, by, D5, D5, c, (a, b) => a === i && b === j && s.hl > .5 ? 'h' : 't', {shade: (a, b) => a === i && b === j && s.hl > .5 ? .12 + .3 * clamp(done / Math.max(1, full)) : .05 + .3 * Math.min(1, Math.abs(prod(full, a, b)) / .5), nums: (a, b) => a === i && b === j && s.hl > .5 ? sg(prod(Math.min(full, Math.floor(done + .02)), a, b)) : sg(prod(full, a, b)), small: true, numCls: (a, b) => a === i && b === j && s.hl > .5 ? 'a' : 'm'});
      g += I(bx + D5 * c / 2, by + D5 * c + 24, 'BA', 'a') + T(bx + D5 * c / 2 - 16, by + D5 * c + 42, '5 × 5', 'm s');
      // the current pair, linked through the target cell
      if (s.hl > .5 && done > .02 && done < rS - .02) {const k = Math.min(r - 1, Math.floor(done));
        g += seg([bLeft + k * c + c / 2, by + i * c + c / 2], [bx + j * c + c / 2, by + i * c + c / 2], 'fx-thin', op(.8));
        g += seg([bx + j * c + c / 2, aTop + k * c + c / 2], [bx + j * c + c / 2, by + i * c + c / 2], 'fx-thin', op(.8));}
      return g;
    }
  });
}

// ---------- 3. Size of the update against r ----------
const productRms = (r, eq) => {let s = 0;for (let a = 0; a < D5; a++) for (let b = 0; b < D5; b++) {const v = eq ? .1 * r : prod(r, a, b);s += v * v;}return Math.sqrt(s / 25);};
const RAW_EQ = [...Array(RMAX)].map((_, k) => productRms(k + 1, true)), RAW_MIX = [...Array(RMAX)].map((_, k) => productRms(k + 1, false));
function scaleFig(host) {
  const L = 70, Rr = 560, Tp = 40, Bt = 300;
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 340, readoutTop: true,
    title: 'What happens to the size of the update as r grows',
    desc: 'The curves show the root-mean-square entry of the update for r = 1 to 8. In the equal-terms case every product is 0.1. In the mixed-sign case the entries of B and A are fixed illustrative values between −0.4 and 0.4, so terms partly cancel and the scaled size is not exactly constant.',
    controls: choice('mode', 'Entries', [['eq', 'Every product equals 0.1'], ['mix', 'Mixed signs (fixed values)']]) + slider('r', 'Rank r', 1, RMAX, 1, 2) + slider('alpha', 'α', 1, 32, 1, 16),
    init: {mode: 'eq', mix: 0, r: 2, alpha: 16, d1: 0, d2: 0},
    tau: {mix: .8, r: .6, alpha: .6, d1: 1.2, d2: 1.2},
    onInput: (t, n, v) => {if (n === 'mode') t.mix = v === 'mix' ? 1 : 0;t.d1 = t.d2 = 1;},
    steps: [
      {caption: 'Every product is 0.1: the unscaled update grows with r.', to: {mode: 'eq', mix: 0, r: 2, alpha: 16, d1: 1, d2: 0}},
      {caption: 'Multiply by α / r: the scaled size stays at 0.1 × α.', to: {d2: 1}},
      {caption: 'Raise r: the unscaled point climbs, the scaled one stays.', to: {r: 7}},
      {caption: 'With mixed signs, terms partly cancel.', to: {mode: 'mix', mix: 1}, hold: 4},
      {caption: 'Dividing by r no longer holds the size exactly constant.', to: {r: 2}, hold: 4},
      {caption: 'α only sets the overall strength.', to: {alpha: 8}}
    ],
    equation: () => '\\Delta W=\\htmlClass{fx-a}{\\frac{\\alpha}{r}}\\,BA',
    readout: s => {const r = Math.round(s.r), raw = lerp(RAW_EQ[r - 1], RAW_MIX[r - 1], s.mix);return `r = ${r}   α = ${Math.round(s.alpha)}\nα / r      = ${(s.alpha / r).toFixed(3)}\nRMS of BA  = ${raw.toFixed(4)}\nscaled     = ${(raw * s.alpha / r).toFixed(4)}`;},
    render: s => {
      const raw = RAW_EQ.map((v, k) => lerp(v, RAW_MIX[k], s.mix)), sc = raw.map((v, k) => v * s.alpha / (k + 1));
      const ymax = Math.max(...raw, ...sc) * 1.12, x = k => L + (k - 1) * (Rr - L) / (RMAX - 1), y = v => Bt - v / ymax * (Bt - Tp);
      let g = '';
      for (let q = 0; q <= 4; q++) {const v = ymax * q / 4;g += seg([L, y(v)], [Rr, y(v)], 'fx-grid') + T(L - 10, y(v) + 4, v.toFixed(2), 'm s', 1, ' text-anchor="end"');}
      g += seg([L, Bt], [Rr + 10, Bt], 'fx-axis') + seg([L, Bt], [L, Tp - 6], 'fx-axis');
      for (let k = 1; k <= RMAX; k++) g += T(x(k), Bt + 18, k, 'm s', 1, ' text-anchor="middle"');
      g += lab([Rr + 18, Bt + 4], 'r', 'fx-lab');
      const curve = (arr, d, cls) => {const n = 1 + d * (RMAX - 1), pts = [];for (let k = 1; k <= Math.floor(n); k++) pts.push([x(k), y(arr[k - 1])]);const f = n - Math.floor(n), k0 = Math.floor(n);if (f > 0 && k0 < RMAX) pts.push([lerp(x(k0), x(k0 + 1), f), y(lerp(arr[k0 - 1], arr[k0], f))]);return pts.length > 1 ? pline(pts, cls) : '';};
      g += curve(raw, s.d1, 'fx-ref') + curve(sc, s.d2, 'fx-curve');
      const r = s.r, kf = Math.floor(r), f = r - kf, at = arr => kf >= RMAX ? arr[RMAX - 1] : lerp(arr[kf - 1], arr[kf], f);
      if (s.d1 > .5) g += `<circle class="lr-ring" cx="${x(r).toFixed(1)}" cy="${y(at(raw)).toFixed(1)}" r="4.5"/>` + T(x(r) + 10, y(at(raw)) + 16, 'BA', 'm s');
      if (s.d2 > .5) g += dot([x(r), y(at(sc))]) + T(x(r) + 10, y(at(sc)) - 10, '(α / r) BA', 'a s');
      return g;
    }
  });
}

// ---------- 4. Key-value pairs ----------
function pairsFig(host) {
  const c = 15, D = 5, top = 120, Hm = D * c, tx = texture(41), SC = [.8, -.3, .5];
  figure(host, {
    num: host.dataset.num || 1, W: 700, H: 270,
    title: 'The correction as key-value pairs',
    desc: 'Splitting A into rows aₖᵀ and B into columns bₖ turns BAx into one term per pair. In each term the key row and the input give a similarity score, a single number, which scales the value column. The scores shown are illustrative.',
    controls: slider('r', 'Rank r (number of pairs)', 1, 3, 1, 2),
    init: {r: 2, pairs: 0, coll: 0, sc: 0},
    tau: {r: .7, pairs: 1, coll: .7, sc: .6},
    onInput: t => {t.pairs = 3;},
    steps: [
      {caption: 'The frozen path: W₀x.', to: {r: 2, pairs: 0, coll: 0, sc: 0}},
      {caption: 'BAx splits into r pairs: a value column bₖ and a key row aₖᵀ.', to: {pairs: 3}},
      {caption: 'Each key row and the input make one number: the score aₖᵀx.', to: {coll: 1}, hold: 4},
      {caption: 'The score scales its value column.', to: {sc: 1}},
      {caption: 'r = 3: three keys, three values.', to: {r: 3}},
      {caption: 'r = 1: a single pair.', to: {r: 1}}
    ],
    equation: () => 'y=W_0x+\\sum_{k=1}^{r}\\htmlClass{fx-b}{b_k}\\,(\\htmlClass{fx-a}{a_k^{\\top}}x)',
    readout: s => {const r = Math.round(s.r);return `pairs  = ${r}\nscores = ${SC.slice(0, r).map(v => fx(v, 1)).join(', ')}`;},
    render: s => {
      let g = '', x = 18;
      const col = (cls, fo = () => .1) => {const h = grid(x, top, D, 1, c, cls, {shade: fo});return h;};
      g += col('') + I(x + c / 2, top + Hm + 24, 'y');x += c + 12;
      g += I(x, top + Hm / 2 + 8, '=', 'op');x += 20;
      g += grid(x, top, D, D, c, 'f', {shade: (i, j) => .03 + .08 * tx(i, j)}) + I(x + Hm / 2, top + Hm + 24, sub('W', 0)) + Hd(x + Hm / 2, top + Hm + 42, 'frozen');x += Hm + 6;
      g += col('') + I(x + c / 2, top + Hm + 24, 'x');x += c + 14;
      const vis = Math.min(s.pairs, s.r);
      for (let k = 0; k < 3; k++) {
        const o = clamp(vis - k);if (o <= .01) break;
        g += I(x, top + Hm / 2 + 8, '+', 'op', o);x += 20;
        const tint = .12 + .45 * Math.abs(SC[k]) * s.sc;
        g += `<g${op(o)}>` + grid(x, top, D, 1, c, s.sc > .5 ? 'bh' : 'b', {shade: (i) => tint * (.6 + .4 * tx(i + k, 2))}) + '</g>' + I(x + c / 2, top + Hm + 24, sub('b', k + 1), 'b', o) + Hd(x + c / 2, top + Hm + 42, 'value', '', o);
        const bxEnd = x + c;x += c + 8;
        const ax = x, ay = top + Hm / 2 - c / 2, fade = 1 - .7 * s.coll;
        g += `<g${op(o * fade)}>` + grid(ax, ay, 1, D, c, 't', {shade: (i, j) => .1 + .25 * tx(k + 3, j)}) + '</g>' + I(ax + Hm / 2, ay + c + 22, sub('a', k + 1) + '<tspan baseline-shift="super" font-size="11">⊤</tspan>', 'a', o * fade) + Hd(ax + Hm / 2, ay + c + 38, 'key', '', o * fade);
        x += Hm + 6;
        g += `<g${op(o * fade)}>` + col('') + '</g>' + I(x + c / 2, top + Hm + 24, 'x', '', o * fade);
        const mid = (ax + x + c) / 2, yb = top - 12;
        // brace over key and input, collapsing into a score
        g += `<path class="lr-rule" d="M${ax} ${yb} q0 -7 7 -7 H${mid - 7} q7 0 7 -7 q0 7 7 7 H${x + c - 7} q7 0 7 7"${op(o * (1 - .6 * s.coll))}/>`;
        const cb = o * s.coll;
        if (cb > .01) g += `<g${op(cb)}><circle class="lr-ring" cx="${mid.toFixed(1)}" cy="${yb - 30}" r="17"/>` + N(mid, yb - 30, fx(SC[k], 1), 'a') + '</g>' + T(mid - 32, yb - 54, 'score ' + sub('s', k + 1), 'm s', cb);
        if (s.sc > .02) g += `<path class="lr-rule a" d="M${(mid - 17).toFixed(1)} ${yb - 30} C ${bxEnd + 20} ${yb - 30}, ${bxEnd - c / 2} ${yb - 30}, ${(bxEnd - c / 2).toFixed(1)} ${top - 4}"${op(o * s.sc)}/>`;
        x += c + 10;
      }
      return g;
    }
  });
}

// ---------- 5. One lookup ----------
const KEYS = [[1, 0, 0], [0, 1, 0]], VALS = [[.3, -.1, .2], [-.1, .3, .4]];
const PRESETS = {chest: [.9, .1, .3], sugar: [.6, .7, .2], cook: [0, 0, 1]};
const QTXT = {chest: '“What causes chest pain?”', sugar: '“Why is my blood sugar high after heart surgery?”', cook: '“How long should I boil an egg?”', custom: '(set by the sliders)'};
function lookupFig(host) {
  const cw = 34, ch = 24;
  const cellV = (x, y, v, cls, max, o = 1, w = cw) => R(x, y, w, ch, cls, o, .06 + .5 * Math.min(1, Math.abs(v) / max)) + N(x + w / 2, y + ch / 2 + .5, fx(v).replace('.00', ''), '', o);
  figure(host, {
    num: host.dataset.num || 1, W: 800, H: 390,
    title: 'One lookup, step by step',
    desc: 'The layer never sees text: the model has already turned the user query into a vector x. Here x has three illustrative coordinates, read as how heart-related, how diabetes-related, and how much about something else the query is. An input close to one key retrieves mostly that value (associative); an input far from every key retrieves almost nothing, so the layer acts like the base model (local).',
    controls: choice('p', 'User query', [['chest', 'A chest-pain query'], ['sugar', 'A blood-sugar-after-heart-surgery query'], ['cook', 'A cooking query'], ['custom', 'Custom (sliders)']]) + slider('x0', 'how heart-related', 0, 1, .05, .9) + slider('x1', 'how diabetes-related', 0, 1, .05, .1) + slider('x2', 'how much about something else', 0, 1, .05, .3),
    init: {p: 'chest', x0: .9, x1: .1, x2: .3, sc: 0, scale: 0, add: 0},
    tau: {x0: .7, x1: .7, x2: .7, sc: .6, scale: .6, add: .6},
    format: (n, v) => n === 'p' ? v : (+v).toFixed(2),
    onInput: (t, n, v) => {if (n === 'p' && PRESETS[v]) [t.x0, t.x1, t.x2] = PRESETS[v];else if (n !== 'p') t.p = 'custom';t.sc = t.scale = t.add = 1;},
    steps: [
      {caption: 'The model turns a chest-pain query into a vector x.', to: {p: 'chest', x0: .9, x1: .1, x2: .3, sc: 0, scale: 0, add: 0}},
      {caption: 'Compare x with each key: one score per key.', to: {sc: 1}},
      {caption: 'Each score scales its value.', to: {scale: 1}},
      {caption: 'Add the scaled values: that sum is the correction BAx.', to: {add: 1}, hold: 4},
      {caption: 'A query that matches both keys retrieves a mixture of both values.', to: {p: 'sugar', x0: .6, x1: .7, x2: .2}, hold: 4.5},
      {caption: 'A cooking query matches neither key: almost nothing is added.', to: {p: 'cook', x0: 0, x1: 0, x2: 1}, hold: 4.5}
    ],
    equation: () => '\\Delta y=\\htmlClass{fx-a}{s_1}\\,\\htmlClass{fx-b}{b_1}+\\htmlClass{fx-a}{s_2}\\,\\htmlClass{fx-b}{b_2},\\qquad s_k=a_k^{\\top}x',
    readout: s => {const xv = [s.x0, s.x1, s.x2], sc = KEYS.map(k => k.reduce((a, v, j) => a + v * xv[j], 0)), cor = [0, 1, 2].map(i => sc[0] * VALS[0][i] + sc[1] * VALS[1][i]);return `s1 = ${fx(sc[0])}   s2 = ${fx(sc[1])}\nBAx = (${cor.map(v => fx(v)).join(', ')})\n|BAx| = ${Math.hypot(...cor).toFixed(3)}`;},
    render: s => {
      const xv = [s.x0, s.x1, s.x2], sc = KEYS.map(k => k.reduce((a, v, j) => a + v * xv[j], 0)), con = VALS.map((b, k) => b.map(v => v * sc[k])), cor = [0, 1, 2].map(i => con[0][i] + con[1][i]);
      let g = T(20, 24, QTXT[s.p] || '', 's');
      const X0 = 90, top = 92, rowY = [96, 220];
      g += Hd(X0 + cw / 2, 62, 'x');
      ['heart', 'diabetes', 'other'].forEach((l, i) => {g += cellV(X0, top + i * 40, xv[i], '', 1) + T(X0 - 8, top + i * 40 + 16, l, 'm s', 1, ' text-anchor="end"');});
      g += Hd(250, 62, '1. compare with each key', s.sc > .5 ? 'a' : '', .4 + .6 * s.sc) + Hd(450, 62, '2. scale each value', s.scale > .5 ? 'a' : '', .4 + .6 * s.scale) + Hd(615, 62, '3. add', s.add > .5 ? 'a' : '', .4 + .6 * s.add);
      [0, 1].forEach(k => {
        const y = rowY[k];
        g += `<path class="lr-rule" d="M${X0 + cw} ${top + 52} C ${X0 + 70} ${top + 52}, ${X0 + 60} ${y + 12}, ${168} ${y + 12}"${op(.5)}/>`;
        g += I(160, y + 18, sub('a', k + 1), 'a');
        KEYS[k].forEach((v, j) => {g += R(174 + j * (cw + 4), y, cw, ch, 't', 1, .05 + .3 * v) + N(174 + j * (cw + 4) + cw / 2, y + ch / 2 + .5, v);});
        g += T(292, y + 17, '· x =', 'm');
        g += `<g${op(s.sc)}>` + R(330, y - 3, 46, 30, 'h', 1, .1 + .5 * Math.min(1, Math.abs(sc[k]))) + N(353, y + 12, fx(sc[k]), 'a') + '</g>' + T(334, y + 44, sub('s', k + 1), 'm s', s.sc);
        g += T(388, y + 17, '×', 'm', s.scale);
        VALS[k].forEach((v, i) => {g += cellV(404, y - 30 + i * 30, v, 'b', .4);});
        g += I(421, y + 82, sub('b', k + 1), 'b');
        g += T(446, y + 17, '=', 'm', s.scale);
        con[k].forEach((v, i) => {g += cellV(464, y - 30 + i * 30, v, 'b', .4, s.scale, cw + 8);});
        g += `<path class="lr-rule" d="M${464 + cw + 10} ${y + 12} C 560 ${y + 12}, 560 ${top + 52}, 590 ${top + 52}"${op(.5 * s.add)}/>`;
      });
      cor.forEach((v, i) => {g += cellV(596, top + 14 + i * 30, v, 'bh', .5, s.add, cw + 12);});
      g += I(619, top + 124, 'BAx', 'b', s.add) + Hd(619, top + 142, 'correction', '', s.add);
      return g;
    }
  });
}

// ---------- 6. Initialization ----------
function initFig(host) {
  const D = 6, RK = 2, c = 19, q1 = rng(91), q2 = rng(57), q3 = rng(13), q4 = rng(29);
  const Ar = [...Array(RK)].map(() => [...Array(D)].map(() => q1() * 2 - 1)), Br = [...Array(D)].map(() => [...Array(RK)].map(() => q2() * 2 - 1));
  const xin = [...Array(D)].map(() => q3() * 2 - 1), gv = [...Array(D)].map(() => q4() * 2 - 1);
  const nrm = M => Math.sqrt(M.flat().reduce((a, v) => a + v * v, 0));
  const vals = m => {const aR = m[0] === 'r', bR = m[1] === 'r', A = aR ? Ar : Ar.map(r => r.map(() => 0)), B = bR ? Br : Br.map(r => r.map(() => 0));
    const z = A.map(row => row.reduce((a, v, j) => a + v * xin[j], 0)), dy = B.map(row => row.reduce((a, v, k) => a + v * z[k], 0));
    const gB = gv.map(gi => z.map(zk => gi * zk)), Btg = [...Array(RK)].map((_, k) => B.reduce((a, row, i) => a + row[k] * gv[i], 0)), gA = Btg.map(t => xin.map(xj => t * xj));
    return {mode: m, aR: +aR, bR: +bR, ny: Math.hypot(...dy), nB: nrm(gB), nA: nrm(gA)};};
  const MAX = Math.max(...['rz', 'zr', 'rr', 'zz'].flatMap(m => {const v = vals(m);return [v.ny, v.nB, v.nA];}));
  const NAME = {rz: 'Random A, zero B', zr: 'Zero A, random B', rr: 'Random A, random B', zz: 'Zero A, zero B'};
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 260,
    title: 'Four ways to start',
    desc: 'B is 6 × 2 and A is 2 × 6; an empty dashed cell is zero. The bars show the correction BAx for a sample input before training and the size of each matrix’s gradient at the first step, from fixed illustrative matrices. The gradient of B contains Ax and the gradient of A contains B, so exactly one of them should start at zero.',
    controls: choice('mode', 'Initialization', Object.entries(NAME)),
    init: vals('rz'),
    tau: {aR: .5, bR: .5, ny: .6, nB: .6, nA: .6},
    format: (n, v) => NAME[v] || v,
    onInput: (t, n, v) => {if (n === 'mode') Object.assign(t, vals(v));},
    steps: [
      ...[['rz', 'BAx starts at 0, and B gets a gradient. The LoRA default.'], ['zr', 'also starts at 0; only A learns at first.'], ['rr', 'the adapter changes the output before training.'], ['zz', 'no correction, but no gradients either. Nothing moves.']].flatMap(([m, end]) => {const v = vals(m);return [
        {caption: `${NAME[m]}: the two matrices.`, to: {...v, ny: 0, nB: 0, nA: 0}, hold: 1.8},
        {caption: `${NAME[m]}: the correction BAx before training.`, to: {ny: v.ny}, hold: 2.4},
        {caption: `${NAME[m]}: ${end}`, to: {nB: v.nB, nA: v.nA}, hold: 4}];})
    ],
    equation: () => '\\frac{\\partial L}{\\partial \\htmlClass{fx-b}{B}}=g\\,(\\htmlClass{fx-a}{A}x)^{\\top},\\qquad \\frac{\\partial L}{\\partial \\htmlClass{fx-a}{A}}=\\htmlClass{fx-b}{B}^{\\top}g\\,x^{\\top}',
    readout: s => `|BAx|    = ${s.ny.toFixed(2)}\n|∇B| step 1 = ${s.nB.toFixed(2)}\n|∇A| step 1 = ${s.nA.toFixed(2)}`,
    render: s => {
      let g = '';const top = 50;
      const mat = (x, rows, cols, M, rnd, cls, name, nameCls) => {let h = '';for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {const v = M(i, j);h += R(x + j * c + 1, top + i * c + 1, c - 2, c - 2, cls, rnd, .1 + .4 * Math.abs(v)) + R(x + j * c + 1, top + i * c + 1, c - 2, c - 2, 'z', 1 - rnd) + N(x + j * c + c / 2, top + i * c + c / 2, '0', 's m', 1 - rnd);}
        return h + I(x + cols * c / 2, top + rows * c + 26, name, nameCls) + Hd(x + cols * c / 2, top + rows * c + 44, rnd > .5 ? 'random' : 'zero');};
      g += mat(40, D, RK, (i, j) => Br[i][j], s.bR, 'b', 'B', 'b') + mat(100, RK, D, (i, j) => Ar[i][j], s.aR, 't', 'A', 'a');
      const L = 290, W = 240, sc = v => v / MAX * W;
      [['correction BAx before training', s.ny, 'm'], ['gradient reaching B at step 1', s.nB, 'b'], ['gradient reaching A at step 1', s.nA, '']].forEach(([t, v, cls], i) => {
        const y = top + 4 + i * 54;g += T(L, y, t, 's') + `<rect class="lr-c" x="${L}" y="${y + 9}" width="${W}" height="10" rx="1"/>` + Bar(L, y + 9, sc(v), 10, cls) + T(L + W + 10, y + 18, v < .005 ? '0' : v.toFixed(2), v < .005 ? 'a s' : 'm s');});
      return g;
    }
  });
}

// ---------- 7. One weight into four bits ----------
const UPAD = [UNIFORM[0], ...UNIFORM];
function stepsFig(host) {
  const L = 60, Rr = 580, Y = 150, x = v => L + (v + 1) / 2 * (Rr - L);
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 270, readoutTop: true,
    title: 'Follow one weight into four bits',
    desc: 'A fixed absolute scale c = 0.8 separates the scale from the code. The symmetric uniform quantizer has 15 levels (bit pattern 1000, −8, is unused); NF4 uses all 16 bit patterns as indices into a lookup table, not as signed values. Nearest-neighbor ties choose the lower entry. Four bits store a code, not the original real number.',
    controls: slider('w', 'Original weight w', -.8, .8, .001, .12) + choice('mode', 'Codebook', [['uniform', 'Uniform signed: −7 to +7'], ['nf4', 'NF4: 16 lookup entries']]),
    init: {w: .12, norm: 0, lev: 0, rec: 0, nf: 0, mode: 'uniform'},
    tau: {w: .6, norm: .9, lev: .5, rec: .5, nf: .9},
    format: (n, v) => n === 'w' ? (+v).toFixed(3) : v,
    onInput: (t, n, v) => {if (n === 'mode') t.nf = v === 'nf4' ? 1 : 0;t.norm = t.lev = t.rec = 1;},
    steps: [
      {caption: 'A weight w = 0.12 on the original scale.', to: {w: .12, norm: 0, lev: 0, rec: 0, nf: 0, mode: 'uniform'}},
      {caption: 'Normalize: divide by the scale c = 0.8, so the range becomes −1 to 1.', to: {norm: 1}},
      {caption: 'Choose the nearest of the 15 levels and store its 4-bit code.', to: {lev: 1}},
      {caption: 'Look up the level and multiply by 0.8: the reconstruction ŵ.', to: {rec: 1}, hold: 4},
      {caption: 'Move w: ŵ stays put, then jumps. Each plateau shares one code.', to: {w: .36}, hold: 5},
      {caption: 'NF4 spends its 16 levels more densely near zero.', to: {mode: 'nf4', nf: 1, w: .12}, hold: 4.5}
    ],
    equation: (k, t) => t.mode === 'nf4' ? 'q=\\operatorname{argmin}_j\\,\\Big|\\frac{w}{c}-v_j\\Big|,\\qquad \\hat w=c\\,v_q' : 'q=\\operatorname{round}\\!\\Big(7\\,\\frac{w}{c}\\Big),\\qquad \\hat w=c\\,\\frac{q}{7}',
    readout: s => {const r = quantize(s.w, .8, s.mode);return `w     = ${fx(s.w, 3)}\nw / c = ${fx(r.normalized, 4)}\ncode  = ${r.code}  (${r.bits})\nŵ     = ${fx(r.reconstructed, 4)}\nerror = ${fx(r.error, 4)}`;},
    render: s => {
      let g = '';const half = lerp(1, .8, s.norm), xs = v => L + (v / half + 1) / 2 * (Rr - L);
      g += seg([L - 10, Y], [Rr + 10, Y], 'fx-axis');
      [-.8, -.4, 0, .4, .8].forEach(v => {g += seg([xs(v), Y + 3], [xs(v), Y + 9], 'fx-axis') + T(xs(v), Y + 26, v === 0 ? '0' : fx(v, 1), 'm s', 1, ' text-anchor="middle"');});
      g += T(Rr + 14, Y + 26, 'w', 'm', 1);
      [-1, -.5, .5, 1].forEach(v => {g += T(x(v), Y + 44, fx(v, 1), 'a s', s.norm, ' text-anchor="middle"');});
      g += T(Rr + 14, Y + 44, 'w / c', 'a s', s.norm);
      const lv = UPAD.map((u, i) => lerp(u, NF4[i], s.nf)), z = s.w / .8, r = quantize(s.w, .8, s.mode), sel = s.mode === 'nf4' ? r.index : r.index + 1;
      lv.forEach((v, i) => {const o = s.lev * (i === 0 ? s.nf : 1);g += seg([x(v), Y - 9], [x(v), Y + 9], i === sel && s.lev > .5 ? 'lr-tick on' : 'lr-tick', op(o * (i === sel ? 1 : .7)));});
      const px = xs(s.w);
      g += seg([px, Y - 62], [px, Y], 'fx-thin', op(.6)) + dot([px, Y - 62]) + T(px + 10, Y - 66, 'w', 'a s');
      if (s.lev > .02) {const lx = x(lv[sel]);g += T(lx - 26, Y - 22, `code ${r.code}`, 'b s', s.lev);
        g += `<text class="lr-t b s" x="${(lx - 18).toFixed(1)}" y="${(Y - 34).toFixed(1)}"${op(s.lev)} font-family="monospace">${r.bits}</text>`;}
      if (s.rec > .02) {const rx = x(lv[sel]);g += `<path class="lr-dia" d="M${rx.toFixed(1)} ${Y + 52} l6 6 -6 6 -6 -6Z"${op(s.rec)}/>` + T(rx + 10, Y + 64, 'ŵ', 'b s', s.rec) + seg([rx, Y + 9], [rx, Y + 52], 'fx-line-b', op(s.rec));
        if (Math.abs(rx - x(z)) > 2) g += seg([x(z), Y - 4], [rx, Y - 4], 'lr-err', op(s.rec * s.norm));}
      return g;
    }
  });
}

// ---------- 8. Uniform versus NF4 ----------
function nf4Fig(host) {
  const L = 60, Rr = 580, x = v => L + (v + 1) / 2 * (Rr - L), rows = [{y: 110, lv: UNIFORM, mode: 'uniform', name: 'Uniform · 15 levels'}, {y: 236, lv: NF4, mode: 'nf4', name: 'NF4 · 16 levels'}];
  figure(host, {
    num: host.dataset.num || 1, W: 760, H: 370,
    title: 'Same range. Different places to spend the codes.',
    desc: 'The axes are aligned. NF4 places more representatives near zero and fewer in the tails. The bell curve is only an illustrative density, not a measured weight distribution. Neither codebook wins at every weight; the benefit depends on the distribution after block normalization.',
    controls: slider('w', 'Normalized weight', -1, 1, .001, .15),
    init: {w: .15, dens: 0, wv: 0},
    tau: {w: 1.1, dens: .7, wv: .5},
    format: (n, v) => (+v).toFixed(3),
    onInput: t => {t.dens = t.wv = 1;},
    steps: [
      {caption: 'Two codebooks over the same range, −1 to 1.', to: {w: .15, dens: 0, wv: 0}},
      {caption: 'Weights are roughly bell-shaped: most sit near zero.', to: {dens: 1}},
      {caption: 'A weight at 0.15: each codebook picks its nearest level.', to: {wv: 1}, hold: 4},
      {caption: 'Near zero, NF4’s levels sit closer together.', to: {w: .04}, hold: 4},
      {caption: 'In the tails, NF4’s gaps are wider.', to: {w: .86}, hold: 4},
      {caption: 'Neither codebook wins at every weight.', to: {w: -.3}, hold: 4}
    ],
    equation: () => '\\hat w=v_{q},\\qquad q=\\operatorname{argmin}_j\\,|w-v_j|',
    readout: s => {const u = quantize(s.w, 1, 'uniform'), n = quantize(s.w);return `w = ${fx(s.w, 3)}\nuniform |error| = ${Math.abs(u.error).toFixed(4)}\nNF4     |error| = ${Math.abs(n.error).toFixed(4)}`;},
    render: s => {
      let g = '';
      rows.forEach(({y, lv, mode, name}) => {
        g += T(L - 10, y - 66, name, 's');
        if (s.dens > .01) {const pts = [];for (let i = 0; i <= 100; i++) {const v = -1 + i / 50;pts.push([x(v), y - 48 * Math.exp(-.5 * (v / .34) ** 2) * s.dens]);}g += `<path class="lr-dens" d="M${x(-1)} ${y}L${pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}L${x(1)} ${y}Z"/>`;}
        g += seg([L - 10, y], [Rr + 10, y], 'fx-axis');
        const r = quantize(s.w, 1, mode);
        lv.forEach((v, i) => {g += seg([x(v), y - 8], [x(v), y + 8], i === r.index && s.wv > .5 ? 'lr-tick on' : 'lr-tick');});
        [-1, -.5, 0, .5, 1].forEach(v => {g += T(x(v), y + 24, v === 0 ? '0' : fx(v, 1), 'm s', 1, ' text-anchor="middle"');});
        if (s.wv > .01) {const px = x(s.w), rx = x(r.representative);g += `<g${op(s.wv)}>` + seg([px, y - 30], [px, y], 'fx-thin') + dot([px, y - 30]) + `<path class="lr-dia" d="M${rx.toFixed(1)} ${y + 30} l5 5 -5 5 -5 -5Z"/>` + (Math.abs(px - rx) > 1.5 ? seg([px, y - 3], [rx, y - 3], 'lr-err') : '') + '</g>';}
      });
      return g;
    }
  });
}

// ---------- 9. Block-wise scales ----------
function blocksFig(host) {
  const cw = 36, X0 = 36, Y1 = 70, Y2 = 150, EB = 300, EH = 70;
  const wsOf = o => SMALL_WEIGHTS.map((v, i) => i === 15 ? o : v);
  figure(host, {
    num: host.dataset.num || 1, W: 790, H: 330,
    title: 'An outlier changes the scale, not just itself',
    desc: 'Sixteen weights in their original order; weight 16 is the outlier and weight 1 is the tracked 0.12. Each block uses its largest absolute value as its scale, and NF4 levels reconstruct the weights. A filled cell in the reconstruction row is a weight that rounded to zero although it was not zero. Local scaling is not a guarantee of lower error for every individual weight.',
    controls: slider('out', 'Weight 16: positive outlier', .8, 4.8, .01, 4.17) + choice('bs', 'Weights per local block', [['4', '4 weights'], ['8', '8 weights'], ['16', '16 weights (global)']]),
    init: {out: 4.17, bs: '4', rec: 0, loc: 0, err: 0},
    tau: {out: .7, rec: .6, loc: .8, err: .8},
    format: (n, v) => n === 'out' ? (+v).toFixed(2) : v,
    onInput: t => {t.rec = t.loc = t.err = 1;},
    steps: [
      {caption: 'Sixteen weights. Weight 16 is an outlier.', to: {out: 4.17, bs: '4', rec: 0, loc: 0, err: 0}},
      {caption: 'One global scale, c = 4.17: small weights round to zero.', to: {rec: 1}, hold: 4},
      {caption: 'Give each block of 4 weights its own scale.', to: {loc: 1}, hold: 4},
      {caption: 'Errors of the other 15 weights: global scale against local scales.', to: {err: 1}, hold: 4},
      {caption: 'Blocks of 8: only the last block shares the outlier’s scale.', to: {bs: '8'}, hold: 4},
      {caption: 'A larger outlier only coarsens its own block.', to: {out: 4.8}}
    ],
    equation: () => 'c_b=\\max_{i\\in b}|w_i|,\\qquad \\hat w_i=c_b\\,v_{q_i}',
    readout: s => {const ws = wsOf(s.out), b = +s.bs, G = blockQuantize(ws, 16), Lq = blockQuantize(ws, b), mae = a => a.slice(0, 15).reduce((t, r) => t + Math.abs(r.error), 0) / 15;return `w1 global ${fx(G[0].reconstructed, 4)}\nw1 local  ${fx(Lq[0].reconstructed, 4)}\nmean |err|, 15 w\n${mae(G).toFixed(4)} → ${mae(Lq).toFixed(4)}`;},
    render: s => {
      const ws = wsOf(s.out), b = +s.bs, G = blockQuantize(ws, 16), Lq = blockQuantize(ws, b);
      let g = Hd(X0 - 18, Y1 + 15, 'w') + Hd(X0 - 18, Y2 + 15, 'ŵ', '', s.rec);
      ws.forEach((v, i) => {const x = X0 + i * cw;g += R(x + 1, Y1, cw - 2, 24, i === 15 ? 'h' : i === 0 ? 't' : '', 1) + N(x + cw / 2, Y1 + 12.5, fx(v)) + T(x + cw / 2, Y1 - 8, i + 1, 'm s', 1, ' text-anchor="middle"');
        const gz = G[i].reconstructed === 0 && v !== 0, lz = Lq[i].reconstructed === 0 && v !== 0, o1 = s.rec * (1 - s.loc), o2 = s.rec * s.loc;
        g += R(x + 1, Y2, cw - 2, 24, gz ? 'h' : '', o1) + N(x + cw / 2, Y2 + 12.5, fx(G[i].reconstructed), gz ? 'a' : '', o1);
        g += R(x + 1, Y2, cw - 2, 24, lz ? 'h' : 'b', o2) + N(x + cw / 2, Y2 + 12.5, fx(Lq[i].reconstructed), lz ? 'a' : '', o2);});
      // scale brackets
      const br = (i0, n, label, o) => {const x0 = X0 + i0 * cw + 3, x1 = X0 + (i0 + n) * cw - 3, y = Y1 + 40;return `<path class="lr-rule" d="M${x0} ${y - 5}v5H${x1}v-5"${op(o)}/>` + T((x0 + x1) / 2, y + 16, label, 'b s', o, ' text-anchor="middle"');};
      g += br(0, 16, `c = ${fx(s.out)}`, s.rec * (1 - s.loc));
      for (let k = 0; k < 16 / b; k++) g += br(k * b, b, `c${k + 1} = ${fx(Lq[k * b].scale)}`, s.loc);
      // paired error bars
      if (s.err > .01) {const eG = G.slice(0, 15).map(r => Math.abs(r.error)), eL = Lq.slice(0, 15).map(r => Math.abs(r.error)), mx = Math.max(.025, ...eG, ...eL);
        g += seg([X0, EB], [X0 + 15 * cw, EB], 'fx-axis') + T(X0, EB - EH - 10, '|error|: global (gray) and local (teal)', 'm s', s.err);
        eG.forEach((v, i) => {const x = X0 + i * cw, hg = v / mx * EH * s.err, hl = eL[i] / mx * EH * s.err;g += Bar(x + 6, EB - hg, 11, hg, 'm') + Bar(x + 18, EB - hl, 11, hl, 'b');});}
      return g;
    }
  });
}

// ---------- 10. Memory ----------
function memoryFig(host) {
  const L = 200, Rr = 520, rowsY = [80, 150, 220];
  figure(host, {
    num: host.dataset.num || 1, W: 760, H: 300,
    title: 'Four-bit weights still need scales',
    desc: 'An idealized base-weight storage budget in decimal GB (10⁹ bytes). Each first-level block has one scale; double quantization stores those scales in 8 bits and shares one FP32 second-level scale across 256 first-level scales. Partial blocks, alignment, codebooks, and the scale-mean offset are ignored. This is not total training or inference memory: adapters, gradients, optimizer state, activations, and dequantization buffers are excluded. Four-bit storage does not imply four-bit arithmetic.',
    controls: choice('model', 'Model size', [['7', '7 billion weights'], ['13', '13 billion weights'], ['65', '65 billion weights'], ['70', '70 billion weights']]) + choice('block', 'Weights per first-level block', [['64', '64 weights'], ['32', '32 weights'], ['128', '128 weights']]),
    init: {model: '7', block: '64', r1: 0, r2: 0, r3: 0, zoom: 0},
    tau: {r1: .7, r2: .7, r3: .7, zoom: .6},
    format: (n, v) => v,
    onInput: t => {t.r1 = t.r2 = t.r3 = 1;},
    steps: [
      {caption: 'A 16-bit model stores 16 bits per weight.', to: {model: '7', block: '64', r1: 1, r2: 0, r3: 0, zoom: 0}},
      {caption: '4-bit codes plus one FP32 scale per block of 64: 4.5 bits.', to: {r2: 1}},
      {caption: 'Double quantization stores the scales in 8 bits: about 4.127.', to: {r3: 1}, hold: 4},
      {caption: 'Magnify the scale metadata: 0.5 bits shrink to about 0.127.', to: {zoom: 1}, hold: 5},
      {caption: 'At 70 billion weights the difference is gigabytes.', to: {zoom: 0, model: '70'}, hold: 4.5}
    ],
    equation: (k, t) => {const b = +t.block;return `\\frac{8}{${b}}+\\frac{32}{${b}\\times256}=${(8 / b + 32 / (b * 256)).toFixed(6)}\\text{ bits per weight}`;},
    readout: s => {const r = memoryBits(+s.model, +s.block);return `${s.model}B weights\n16-bit   ${r.baseGB.toFixed(2)} GB\nFP32 sc. ${r.singleGB.toFixed(2)} GB\ndouble q ${r.doubleGB.toFixed(2)} GB`;},
    render: (s, id) => {
      const b = +s.block, lo = lerp(0, 4, s.zoom), hi = lerp(16, 4.6, s.zoom), x = v => L + (v - lo) / (hi - lo) * (Rr - L), r = memoryBits(+s.model, b);
      let g = `<defs><clipPath id="${id}c"><rect x="${L}" y="40" width="${Rr - L}" height="230"/></clipPath></defs>`;
      for (let q = 0; q <= 4; q++) {const v = lo + (hi - lo) * q / 4;g += seg([x(v), 50], [x(v), 250], 'fx-grid') + T(x(v), 270, v.toFixed(s.zoom > .5 ? 2 : 0), 'm s', 1, ' text-anchor="middle"');}
      g += T((L + Rr) / 2, 290, 'bits per weight', 'm s', 1, ' text-anchor="middle"');
      const rows = [[s.r1 * (1 - s.zoom), '16-bit base', [[16, 'm']], 16, r.baseGB], [s.r2, '4-bit + FP32 scales', [[4, ''], [32 / b, 'b']], 4 + 32 / b, r.singleGB], [s.r3, '4-bit + double quant.', [[4, ''], [8 / b, 'b'], [32 / (b * 256), 'b s']], 4 + r.double, r.doubleGB]];
      rows.forEach(([o, name, parts, tot, gb], i) => {const y = rowsY[i];g += T(L - 12, y + 14, name, 's', Math.max(o, .25), ' text-anchor="end"') + T(L - 12, y + 30, `${tot.toFixed(3)} bits · ${gb.toFixed(2)} GB`, 'm s', o, ' text-anchor="end"');
        let acc = 0, bars = '';parts.forEach(([v, cls]) => {bars += Bar(x(acc), y, x(acc + v) - x(acc), 22, cls, o);acc += v;});g += `<g clip-path="url(#${id}c)">${bars}</g>`;});
      return g;
    }
  });
}

register('lora-diagram', diagramFig);
register('lora-sum', sumFig);
register('lora-scale', scaleFig);
register('lora-pairs', pairsFig);
register('lora-lookup', lookupFig);
register('lora-init', initFig);
register('quant-steps', stepsFig);
register('quant-nf4', nf4Fig);
register('quant-blocks', blocksFig);
register('quant-memory', memoryFig);
