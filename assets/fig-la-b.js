// Linear Attention figures, part B: pipeline, weights, amplify, denominator.
// Visual language: skills/conversation-to-blog/references/visual-design.md
const {register, figure, tex, f2, poly, pline, seg, lab, op, lerp, slider, choice, again} = globalThis.FX;

if (!document.getElementById('fx-la-b-style')) {
  const st = document.createElement('style');st.id = 'fx-la-b-style';
  st.textContent = `.fx .fxv line{stroke-width:1.8;stroke-linecap:round}
.fx .fxv-a line{stroke:var(--accent)}.fx .fxv-a path{fill:var(--accent)}
.fx .fxv-b line{stroke:var(--viz-secondary)}.fx .fxv-b path{fill:var(--viz-secondary)}
.fx .fxv-t line{stroke:var(--text);stroke-opacity:.75}.fx .fxv-t path{fill:var(--text);fill-opacity:.75}
.fx .fxv-m line{stroke:var(--muted);stroke-width:1}.fx .fxv-m path{fill:var(--muted)}
.fx .fxv-wide line{stroke-width:5;stroke-opacity:.35}
.fx .fxw-m path{fill:var(--muted);fill-opacity:.08;stroke:var(--muted);stroke-width:.8;stroke-opacity:.8}
.fx .fxw-a path{fill:var(--accent);fill-opacity:.14;stroke:var(--accent);stroke-width:.9}
.fx .fxl-t{fill:var(--text)}
.fx .fxd-qline{stroke:var(--text);stroke-opacity:.22;stroke-width:.8;stroke-dasharray:4 4}
.fx .fxd-foot{stroke:var(--viz-secondary);stroke-opacity:.6;stroke-width:.8;stroke-dasharray:3 3}
.fx .fxp-blk{fill:var(--accent);fill-opacity:0}`;
  document.head.appendChild(st);
}

const sub = t => `<tspan baseline-shift="sub" font-size="10">${t}</tspan>`;
const sup = t => `<tspan baseline-shift="super" font-size="10">${t}</tspan>`;
const SUP = {'-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹'};
const num = x => String(Number(Number(x).toFixed(3)));
const big = x => Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (() => {const [m, e] = x.toExponential(2).split('e');return m + '\\times10^{' + Number(e) + '}';})() : num(x);
const bigT = x => Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (() => {const [m, e] = x.toExponential(2).split('e');return m + '×10' + String(Number(e)).split('').map(c => SUP[c]).join('');})() : num(x);
function arrow(a, b, cls, extra = '') {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);if (L < 1) return '';
  const d = [dx / L, dy / L], q = [-d[1], d[0]], h = Math.min(9, L * .4), base = [b[0] - h * d[0], b[1] - h * d[1]];
  return `<g class="fxv ${cls}"${extra}>` + seg(a, base, '') + poly([b, [base[0] + h * .45 * q[0], base[1] + h * .45 * q[1]], [base[0] - h * .45 * q[0], base[1] - h * .45 * q[1]]], '') + '</g>';
}

// ---------------------------------------------------------------- pipeline
function pipeline(host) {
  const L = 8, D = 3, c = 12, cols = [80, 210, 340, 470], lanes = [120, 310];
  const usual = [['φ(Q), φ(K)', [L, D], 'L × D'], ['φ(Q)φ(K)ᵀ', [L, L], 'L × L'], ['normalize rows', [L, L], 'L × L'], ['[φ(Q)φ(K)ᵀ]V', [L, D], 'L × D']];
  const linear = [['φ(Q), φ(K)', [L, D], 'L × D'], ['φ(K)ᵀV', [D, D], 'D × D'], ['φ(Q)[φ(K)ᵀV]', [L, D], 'L × D'], ['÷ φ(Q)ᵀz', [L, D], 'L × D']];
  const why = [['Apply the feature map to every query and key.', 'Apply the feature map to every query and key.'], ['Compare every query with every key.', 'Combine keys with values first.'], ['Divide each row by its sum.', 'Each query reads the small summary.'], ['Mix the values with the weights.', 'Normalize with the pre-summed keys.']];
  const eqs = [
    '\\phi(Q),\\;\\phi(K)\\in\\mathbb R^{L\\times D}',
    '\\htmlClass{fx-a}{\\phi(Q)\\phi(K)^{\\top}}\\in\\mathbb R^{L\\times L}\\qquad\\text{vs}\\qquad\\htmlClass{fx-a}{\\phi(K)^{\\top}V}\\in\\mathbb R^{D\\times D}',
    '\\text{normalize rows}\\in\\mathbb R^{L\\times L}\\qquad\\text{vs}\\qquad\\phi(Q)\\big[\\phi(K)^{\\top}V\\big]\\in\\mathbb R^{L\\times D}',
    '\\big[\\phi(Q)\\phi(K)^{\\top}\\big]V\\qquad\\text{vs}\\qquad\\phi(Q)\\big[\\phi(K)^{\\top}V\\big]\\div\\phi(Q)^{\\top}z'
  ];
  const mat = (cx, cy, [rows, ncols], hot) => {
    const w = ncols * c, h = rows * c, x = cx - w / 2, y = cy - h / 2;
    let g = `<rect class="fx-frame" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
    g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--accent)" fill-opacity="${(.2 * hot).toFixed(3)}"/>`;
    for (let i = 1; i < ncols; i++) g += seg([x + i * c, y], [x + i * c, y + h], 'fx-cell');
    for (let i = 1; i < rows; i++) g += seg([x, y + i * c], [x + w, y + i * c], 'fx-cell');
    return `<g class="fx-mat${hot > .5 ? ' fx-on' : ''}">${g}</g>`;
  };
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 412, readoutTop: true,
    title: 'Same output, different order',
    desc: 'Grid drawn with L = 8, D = 3. The usual order passes through an L × L matrix; the Linear Attention order never does. Both lanes end in the same L × D output.',
    controls: slider('st', 'Stage', 1, 4, 1, 1),
    init: {stage: 0, st: 1},
    tau: {stage: .55},
    onInput: (t, n, v) => {if (n === 'st') t.stage = v - 1;},
    steps: [
      {caption: 'Both orders start from the feature-mapped queries and keys, each L × D.', to: {stage: 0, st: 1}},
      {caption: 'Usual: compare every query with every key, L × L. Linear: combine keys with values, only D × D.', to: {stage: 1, st: 2}, hold: 4.5},
      {caption: 'Usual: normalize each row of the L × L table. Linear: each query reads the small summary.', to: {stage: 2, st: 3}, hold: 4},
      {caption: 'Both arrive at the same L × D output. Only the usual lane ever held L × L numbers.', to: {stage: 3, st: 4}, hold: 4.5}
    ],
    format: (n, v) => `${v} of 4`,
    equation: (k, t) => eqs[Math.round(t.stage)],
    readout: s => {const i = Math.round(s.stage), a = usual[i][1], b = linear[i][1];return `stage ${i + 1} of 4\nusual   ${usual[i][2]} = ${a[0] * a[1]}\nlinear  ${linear[i][2]} = ${b[0] * b[1]}\nL = ${L}   D = ${D}`;},
    render: s => {
      const out = [];
      [[usual, 'Usual order'], [linear, 'Linear Attention order']].forEach(([lane, name], li) => {
        const cy = lanes[li];
        out.push(lab([20, cy - 64], name, 'fx-num-svg fx-tick'));
        lane.forEach(([label, shape, dims], i) => {
          const hot = Math.max(0, 1 - Math.abs(s.stage - i)), x = cols[i];
          out.push(mat(x, cy, shape, hot));
          out.push(lab([x, cy + 68], label, 'fx-lab' + (hot > .5 ? ' fx-a' : ''), 0, 0, ' text-anchor="middle"'));
          out.push(lab([x, cy + 85], dims, 'fx-tick', 0, 0, ' text-anchor="middle"'));
          if (i < 3) {const x0 = x + Math.max(shape[1], 3) * c / 2 + 10, nx = cols[i + 1] - lane[i + 1][1][1] * c / 2 - 10;out.push(arrow([x0, cy], [nx, cy], 'fxv-m', op(.35 + .65 * Math.max(0, 1 - Math.abs(s.stage - i - .5) * 2))));}
        });
        const i = Math.round(s.stage);
        out.push(lab([200, cy - 64], why[i][li], 'fx-tick', 0, 0, ' font-style="italic"'));
      });
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- weights
function weights(host) {
  const base = 300, Hmax = 188, bw = 40, groups = [[70, 'divide by the sum'], [290, 'softmax']];
  const soft = xs => {const m = Math.max(...xs), e = xs.map(x => Math.exp(x - m)), z = e.reduce((a, b) => a + b, 0);return e.map(x => x / z);};
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 352, readoutTop: true,
    title: 'Exponentiation changes relative weights',
    desc: 'Synthetic example isolating exponentiation. The left-hand distribution is not ELU-feature Linear Attention: that method defines different similarity scores. Stronger concentration here does not prove universal superiority on downstream tasks.',
    controls: slider('s', 'Largest scaled score s', 2, 7, .1, 2),
    init: {s: 2, lv: 0, rv: 0},
    tau: {s: .9, lv: .5, rv: .5},
    steps: [
      {caption: 'Three scaled scores: 1, 2 and s.', to: {s: 2, lv: 0, rv: 0}},
      {caption: 'Divide by the sum: weights follow the scores in proportion.', to: {lv: 1}},
      {caption: 'Softmax exponentiates first, then normalizes.', to: {rv: 1}},
      {caption: 'Raise s. Softmax hands almost all the weight to key 3.', to: {s: 7}, hold: 4.5},
      {caption: 'The softmax ratio a₃ / a₁ is e^(s − 1): it grows exponentially in s.', to: {s: 4}, hold: 4.5}
    ],
    format: (n, v) => (+v).toFixed(1),
    equation: (k, t) => '\\mathbf s=[1,\\,2,\\,' + num(t.s) + ']\\qquad\\frac{a_3}{a_1}=e^{' + num(t.s) + '-1}\\approx ' + num(Math.exp(t.s - 1)),
    readout: s => {const xs = [1, 2, s.s], sum = 3 + s.s, p = soft(xs);return `s = ${f2(s.s)}\nsum      a3/a1 = ${f2(s.s / 1)}\nsoftmax  a3/a1 = ${f2(p[2] / p[0])}`;},
    render: s => {
      const xs = [1, 2, s.s], sum = 3 + s.s, sets = [xs.map(x => x / sum), soft(xs)], vis = [s.lv, s.rv], out = [];
      for (const f of [.25, .5, .75, 1]) {const y = base - f * Hmax;out.push(seg([50, y], [500, y], 'fx-grid'), lab([44, y + 4], `${f * 100}%`, 'fx-tick', 0, 0, ' text-anchor="end"'));}
      out.push(seg([50, base], [500, base], 'fx-axis'));
      groups.forEach(([x0, name], g) => {
        const o = vis[g];
        out.push(`<g${op(.25 + .75 * o)}>`);
        sets[g].forEach((p, i) => {
          const x = x0 + i * 60, h = p * Hmax * o;
          if (h > .3) out.push(`<g class="${i === 2 ? 'fxw-a' : 'fxw-m'}">` + poly([[x, base], [x + bw, base], [x + bw, base - h], [x, base - h]], '') + '</g>');
          out.push(lab([x + bw / 2, base - h - 7], (p * 100).toFixed(1) + '%', 'fx-tick' + (i === 2 ? ' fx-b' : ''), 0, 0, ' text-anchor="middle"' + op(o)));
          out.push(lab([x + bw / 2, base + 16], i === 2 ? 'key 3' : `key ${i + 1}`, 'fx-tick', 0, 0, ' text-anchor="middle"'));
        });
        out.push(lab([x0 + 80, base + 40], name, 'fx-lab', 0, 0, ' text-anchor="middle"'));
        out.push('</g>');
      });
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- amplify
function amplify(host) {
  const nice = x => {const p = 10 ** Math.floor(Math.log10(x)), m = x / p;return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;};
  const scores = a => ({ra: Math.exp(2 * a * a), ua: Math.exp(-2 * a * a), rb: Math.exp(2 * a) + Math.exp(-2 * a), ub: 2});
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 430, readoutTop: true,
    title: 'Exponentiating before the dot product blurs relevance',
    desc: 'q = (a, −a) and the related key point the same way; the unrelated key points the opposite way. The unrelated key points in the opposite direction, yet exponentiating first still gives it a sizable score of 2. Separation between related and unrelated keys becomes far weaker. exp is applied elementwise.',
    controls: slider('a', 'Vector size a', .5, 3, .1, 2),
    init: {a: 2, m: 0},
    tau: {a: .7, m: .9},
    steps: [
      {caption: 'q and the related key point the same way; the unrelated key points the opposite way.', to: {a: 2, m: 0}},
      {caption: 'Dot product first, then exp: the related score is e^(2a²), the unrelated one e^(−2a²).', to: {}, hold: 4},
      {caption: 'Now exponentiate each coordinate first.', to: {m: 1}, hold: 3.6},
      {caption: 'Every vector lands in the positive quadrant: the unrelated key is no longer opposite.', to: {}, hold: 4},
      {caption: 'Its score stays exactly 2, so the ratio collapses from millions to about 27.', to: {}, hold: 4.5},
      {caption: 'Larger vectors: the gap after the dot product explodes, the gap before barely grows.', to: {a: 3}, hold: 4.5}
    ],
    format: (n, v) => (+v).toFixed(1),
    equation: (k, t) => {const g = scores(t.a);return k < 2 ? '\\frac{\\exp(q^{\\top}k_{\\text{rel}})}{\\exp(q^{\\top}k_{\\text{unr}})}=\\frac{' + big(g.ra) + '}{' + big(g.ua) + '}=\\htmlClass{fx-a}{' + big(g.ra / g.ua) + '}' : '\\frac{\\exp(q)^{\\top}\\exp(k_{\\text{rel}})}{\\exp(q)^{\\top}\\exp(k_{\\text{unr}})}=\\frac{' + big(g.rb) + '}{' + big(g.ub) + '}=\\htmlClass{fx-a}{' + big(g.rb / g.ub) + '}';},
    readout: s => {const g = scores(s.a);return `a = ${f2(s.a)}\n\nexp after dot\n  related   ${bigT(g.ra)}\n  unrelated ${bigT(g.ua)}\n  ratio     ${bigT(g.ra / g.ua)}\n\nexp before dot\n  related   ${bigT(g.rb)}\n  unrelated ${bigT(g.ub)}\n  ratio     ${bigT(g.rb / g.ub)}`;},
    render: (s, id) => {
      const a = s.a, m = s.m, ext = lerp(a, Math.exp(a), m) * 1.12, S = lerp(150, 300, m) / ext, O = [lerp(215, 70, m), lerp(215, 385, m)];
      const px = ([x, y]) => [O[0] + x * S, O[1] - y * S], map = v => v.map(x => lerp(x, Math.exp(x), m)), out = [];
      const step = nice(ext / 3), x0 = (30 - O[0]) / S, x1 = (410 - O[0]) / S, y0 = (O[1] - 410) / S, y1 = (O[1] - 30) / S;
      let g = '';
      for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) g += seg(px([x, y0]), px([x, y1]), 'fx-grid');
      for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) g += seg(px([x0, y]), px([x1, y]), 'fx-grid');
      out.push(`<g mask="url(#${id}m)">${g}</g>`);
      if (m > .02) out.push(poly([px([0, 0]), px([x1, 0]), px([x1, y1]), px([0, y1])], 'fx-plane', op(m * .8)));
      out.push(seg(px([x0, 0]), px([x1, 0]), 'fx-axis'), seg(px([0, y0]), px([0, y1]), 'fx-axis'));
      out.push(lab(px([x1, 0]), 'x' + sub(1), 'fx-lab', -18, -8), lab(px([0, y1]), 'x' + sub(2), 'fx-lab', 8, 14));
      out.push(lab(px([step, 0]), num(+step.toPrecision(3)), 'fx-tick', 0, 15, ' text-anchor="middle"'));
      const q = map([a, -a]), ku = map([-a, a]), o = px([0, 0]);
      out.push(arrow(o, px(ku), 'fxv-t'), arrow(o, px(q), 'fxv-b fxv-wide'), arrow(o, px(q), 'fxv-a'));
      const pq = px(q), pu = px(ku);
      out.push(lab(pq, 'q', 'fx-lab fx-a', 6, -8), lab(pq, 'k' + sub('rel'), 'fx-lab fx-b', 6, 16));
      out.push(lab(pu, 'k' + sub('unr'), 'fx-lab fxl-t', -10, -10, ' text-anchor="end"'));
      if (m > .5) out.push(lab(pq, 'exp(q)', 'fx-tick fx-a', -54, -10, op((m - .5) * 2)));
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- denominator
function denominator(host) {
  const K = [[1, 2], [3, 1], [2, 4]], Qs = [[1, 1], [2, 1], [1, 3]], Z = [6, 7], S = 38, O = [60, 385];
  const dt = (a, b) => a[0] * b[0] + a[1] * b[1], px = ([x, y]) => [O[0] + x * S, O[1] - y * S];
  const kl = i => 'k̃' + sub(i + 1);
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 420, readoutTop: true,
    title: 'Sum keys once, reuse the result',
    desc: `All vectors shown are already transformed by φ. Switching queries changes q̃ but not the shared z. Full-sequence attention uses this global sum; causal attention uses only the prefix available at each position.`,
    controls: choice('q', 'Query', [['0', 'First query (1, 1)'], ['1', 'Second query (2, 1)'], ['2', 'Third query (1, 3)']]),
    init: {q: '0', qx: 1, qy: 1, proj: 0, sum: 0, chain: 0, zz: 0},
    tau: {qx: .6, qy: .6, proj: .5, sum: .5, chain: .9, zz: .5},
    onInput: (t, n, v) => {if (n === 'q') {[t.qx, t.qy] = Qs[+v];}},
    steps: [
      {caption: 'Three keys after φ, and one query q̃.', to: {q: '0', qx: 1, qy: 1, proj: 0, sum: 0, chain: 0, zz: 0}},
      {caption: 'Compare the query with each key: three dot products.', to: {proj: 1}, hold: 4},
      {caption: 'Add the three scores to get the denominator d.', to: {sum: 1}},
      {caption: 'Instead, add the keys once, tip to tail: z = k̃₁ + k̃₂ + k̃₃.', to: {proj: 0, chain: 1}, hold: 4},
      {caption: 'One dot product with z gives the same d.', to: {zz: 1}, hold: 4},
      {caption: 'A different query: the three comparisons change, z does not.', to: {q: '2', qx: 1, qy: 3, proj: 1, chain: 0, zz: 1}, hold: 5}
    ],
    equation: (k, t) => {const q = Qs[+t.q], p = K.map(kk => dt(q, kk));return k < 3 ? 'd=\\tilde q^{\\top}\\tilde k_1+\\tilde q^{\\top}\\tilde k_2+\\tilde q^{\\top}\\tilde k_3=' + p.join('+') + '=\\htmlClass{fx-a}{' + dt(q, Z) + '}' : 'z=\\textstyle\\sum_j\\tilde k_j=\\begin{bmatrix}6\\\\7\\end{bmatrix},\\qquad d=\\tilde q^{\\top}z=' + q[0] + '\\cdot6+' + q[1] + '\\cdot7=\\htmlClass{fx-a}{' + dt(q, Z) + '}';},
    readout: s => {const q = Qs[+s.q], p = K.map(kk => dt(q, kk));return `q̃     = (${q.join(', ')})\nq̃⋅k̃   = ${p.join(', ')}\nsum   = ${p[0] + p[1] + p[2]}\nz     = (6, 7)\nq̃⋅z   = ${dt(q, Z)}`;},
    render: (s, id) => {
      const out = [], q = [s.qx, s.qy], qn = Math.hypot(...q), u = [q[0] / qn, q[1] / qn], qi = Qs[+s.q];
      let g = '';
      for (let i = 0; i <= 9; i++) {g += seg(px([i, 0]), px([i, 9]), 'fx-grid');g += seg(px([0, i]), px([9, i]), 'fx-grid');}
      out.push(`<g mask="url(#${id}m)">${g}</g>`);
      out.push(seg(px([0, 0]), px([9.3, 0]), 'fx-axis'), seg(px([0, 0]), px([0, 9.3]), 'fx-axis'));
      for (const i of [2, 4, 6, 8]) out.push(lab(px([i, 0]), i, 'fx-tick', 0, 15, ' text-anchor="middle"'), lab(px([0, i]), i, 'fx-tick', -8, 4, ' text-anchor="end"'));
      out.push(seg(px([0, 0]), px([u[0] * 9.2, u[1] * 9.2]), 'fxd-qline'));
      let acc = [0, 0];
      K.forEach((k, i) => {
        const b = [acc[0] * s.chain, acc[1] * s.chain], tip = [b[0] + k[0], b[1] + k[1]];
        if (s.proj > .02) {const f = dt(k, u), foot = [u[0] * f, u[1] * f];out.push(seg(px(k), px(foot), 'fxd-foot', op(s.proj)), `<circle cx="${px(foot)[0].toFixed(1)}" cy="${px(foot)[1].toFixed(1)}" r="2.4" fill="var(--viz-secondary)"${op(s.proj)}/>`);}
        out.push(arrow(px(b), px(tip), 'fxv-b'));
        out.push(lab(px(tip), kl(i), 'fx-lab fx-b', i === 2 ? lerp(7, -26, s.chain) : 7, i === 1 ? 14 : -4));
        if (s.proj > .02) out.push(lab(px(tip), `q̃⋅${kl(i)} = ${dt(qi, k)}`, 'fx-tick', 7, i === 1 ? 30 : 12, op(s.proj)));
        acc = [acc[0] + k[0], acc[1] + k[1]];
      });
      if (s.chain > .02) {out.push(arrow(px([0, 0]), px(Z.map(v => v * s.chain)), 'fxv-a', op(Math.min(1, s.chain * 1.5))));out.push(lab(px(Z), 'z = (6, 7)', 'fx-lab fx-a', 10, 6, op(s.chain)));}
      out.push(arrow(px([0, 0]), px(q), 'fxv-t'), lab(px(q), 'q̃', 'fx-lab fxl-t', -8, 2, ' text-anchor="end"'));
      const p = K.map(kk => dt(qi, kk));
      out.push(lab([330, 330], `d = ${p.join(' + ')} = ${p[0] + p[1] + p[2]}`, 'fx-lab', 0, 0, op(s.sum)));
      out.push(lab([330, 358], `q̃⋅z = ${qi[0]}×6 + ${qi[1]}×7 = ${dt(qi, Z)}`, 'fx-lab fx-a', 0, 0, op(s.zz)));
      return out.join('');
    }
  });
}

register('la-pipeline', pipeline);
register('la-weights', weights);
register('la-amplify', amplify);
register('la-denominator', denominator);
