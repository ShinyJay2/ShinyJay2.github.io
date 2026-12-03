// Linear Attention figures, part A: query shape, score table, exp sign, feature map.
// Follows skills/conversation-to-blog/references/visual-design.md. Numbers are illustrative.
const {register, figure, f2, pline, seg, lab, dot, op, lerp, slider, choice, again} = globalThis.FX;

if (!document.getElementById('fxa-style')) {
  const st = document.createElement('style');
  st.id = 'fxa-style';
  st.textContent = `.fx .fxa-cell{fill:var(--accent)}
.fx .fxa-row{fill:var(--accent);fill-opacity:.08;stroke:var(--accent);stroke-width:1.3}
.fx .fxa-frame-on{fill:none;stroke:var(--accent);stroke-width:1.4}
.fx .fxa-val{font-family:var(--serif,Georgia,serif);font-size:13px;fill:var(--text);text-anchor:middle}
.fx .fxa-tok{font-family:var(--serif,Georgia,serif);font-size:13px;fill:var(--muted)}
.fx .fxa-mid{text-anchor:middle}.fx .fxa-end{text-anchor:end}
.fx .fx-curve.fxa-b{stroke:var(--viz-secondary)}
.fx .fx-dot.fx-b,.fx .fx-halo.fx-b{fill:var(--viz-secondary)}
.fx .fxa-drop{stroke:var(--muted);stroke-width:.9;stroke-dasharray:3 3}
.fx .fx-readout.fxa-left{left:0;right:auto}`;
  document.head.appendChild(st);
}

const num = x => String(Number(Number(x).toFixed(3)));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sub = (base, s) => `${base}<tspan baseline-shift="sub" font-size="10">${s}</tspan>`;
const toLeft = host => host.querySelector('.fx-readout').classList.add('fxa-left');

// Old widget `shape`: one row per token.
function laShape(host) {
  const c = 28, x0 = 140, y0 = 62;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 330,
    title: 'One row per token',
    desc: 'Q has one row for each of the L tokens and D numbers in each row. Change token count and query width independently. Each row comes from that token’s internal vector through the same learned projection. Shown for one head, without a batch axis.',
    controls: slider('L', 'Tokens L', 2, 8, 1, 3) + slider('D', 'Numbers per query D', 2, 8, 1, 4),
    init: {L: 3, D: 4, row: 0, hl: 0},
    tau: {L: .45, D: .45, row: .35, hl: .4},
    format: (n, v) => String(Math.round(v)),
    onInput: (t, n, v) => {if (n === 'L') t.row = Math.min(t.row, v - 1);t.hl = 1;},
    steps: [
      {caption: 'Q stores the queries: L rows, D numbers in each.', to: {L: 3, D: 4, row: 0, hl: 0}},
      {caption: 'Row 1 is the query of token 1.', to: {hl: 1, row: 0}, hold: 2.6},
      {caption: 'Row 2 is token 2, made by the same projection.', to: {row: 1}, hold: 2.6},
      {caption: 'Every token gets its own row.', to: {row: 2}, hold: 2.6},
      {caption: 'More tokens add rows: L grows.', to: {L: 7, row: 6}, hold: 3.6},
      {caption: 'Wider queries add columns: D grows.', to: {D: 7}, hold: 3.6},
      {caption: 'The two sizes are independent.', to: {L: 4, D: 6, row: 3}, hold: 3.6}
    ],
    equation: (k, t) => `Q\\in\\mathbb{R}^{L\\times D}=\\mathbb{R}^{${Math.round(t.L)}\\times ${Math.round(t.D)}}`,
    readout: s => {const L = Math.round(s.L), D = Math.round(s.D);return `L       = ${L}\nD       = ${D}\nnumbers = ${L * D}\n${s.hl > .5 ? `row     = token ${Math.round(s.row) + 1}` : ''}`;},
    render: s => {
      const out = [], nr = Math.ceil(s.L - 1e-3), nc = Math.ceil(s.D - 1e-3), W = s.D * c, H = s.L * c;
      out.push(lab([x0, y0], 'Q', 'fx-lab', 0, -12));
      for (let r = 0; r < nr; r++) {
        const ro = clamp(s.L - r);
        out.push(lab([x0 - 12, y0 + r * c + c / 2 + 4], `token ${r + 1}`, 'fxa-tok fxa-end', 0, 0, op(ro)));
        for (let q = 0; q < nc; q++) {
          const o = Math.min(ro, clamp(s.D - q));
          out.push(`<rect class="fx-frame" x="${x0 + q * c + 1.5}" y="${y0 + r * c + 1.5}" width="${c - 3}" height="${c - 3}" rx="2"${op(o * .55)}/>`);
        }
      }
      out.push(seg([x0, y0 - 4], [x0 + W, y0 - 4], 'fx-axis'), seg([x0, y0 - 8], [x0, y0], 'fx-axis'), seg([x0 + W, y0 - 8], [x0 + W, y0], 'fx-axis'));
      out.push(lab([x0 + W / 2, y0 - 12], `D = ${Math.round(s.D)}`, 'fx-tick fxa-mid'));
      out.push(seg([x0 + W + 8, y0], [x0 + W + 8, y0 + H], 'fx-axis'), lab([x0 + W + 16, y0 + H / 2 + 4], `L = ${Math.round(s.L)}`, 'fx-tick'));
      if (s.hl > .01) {
        const y = y0 + s.row * c;
        out.push(`<rect class="fxa-row" x="${x0 - 2}" y="${y - 2}" width="${W + 4}" height="${c + 4}" rx="3"${op(s.hl)}/>`);
        for (let q = 0; q < nc; q++) out.push(`<rect class="fxa-cell" x="${x0 + q * c + 3}" y="${y + 3}" width="${c - 6}" height="${c - 6}" rx="1.5" fill-opacity="${(.28 * s.hl * clamp(s.D - q)).toFixed(3)}"/>`);
        const sx = 430, sy = 120, sc = 18;
        out.push(`<g${op(s.hl)}>` + lab([sx, sy - 14], `${sub('q', Math.round(s.row) + 1)} ∈ ℝ<tspan baseline-shift="super" font-size="10">D</tspan>`, 'fx-lab fx-a'));
        for (let q = 0; q < nc; q++) out.push(`<rect class="fxa-cell" x="${sx + q * sc}" y="${sy}" width="${sc - 3}" height="${sc - 3}" rx="1.5" fill-opacity="${(.35 * clamp(s.D - q)).toFixed(3)}"/>`);
        out.push(lab([sx, sy + 36], `one token, ${Math.round(s.D)} numbers`, 'fxa-tok') + '</g>');
      }
      return out.join('');
    }
  });
}

// Old widget `grid`: every cell is one query-key pair.
function laGrid(host) {
  const toks = ['I', 'love', 'tiny', 'cats', '!'];
  const S = [[2.1, -0.4, 0.3, -1.2, 0.5], [0.2, 1.8, -0.7, 1.1, -0.3], [-0.5, 0.6, 1.5, 0.9, -1.0], [0.4, 1.3, 0.8, 2.4, -0.6], [-0.2, -0.8, 0.1, 0.3, 1.2]];
  const cw = 64, ch = 38, x0 = 112, y0 = 78, SPAN = 6.9;
  // `fill` eases exponentially; map it back to linear time so cells appear one by one at an even pace
  const shownOf = f => {const p = clamp(f / 25, 0, .99999);return 25 * clamp(-Math.log(1 - p) / SPAN);};
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 320,
    title: 'Every cell is one query-key pair',
    desc: 'Rows are queries and columns are keys for the five tokens. With L = 5 tokens there are 5 × 5 = 25 scores; at L = 10⁶ the table would have 10¹² cells. After exponentiation each of the L² cells holds exp(qᵢᵀkⱼ). Because exp wraps the pair, K cannot be pulled out and multiplied with V first. Scores are illustrative.',
    controls: choice('mode', 'Show', [['0', 'Dot-product scores'], ['1', 'After exponentiation']]),
    init: {fill: 0, ex: 0, mode: '0'},
    tau: {fill: .4, ex: .6},
    onInput: (t, n, v) => {if (n === 'mode') {t.ex = +v;t.fill = 25;}},
    steps: [
      {caption: 'Five tokens: queries down the side, keys across the top.', to: {fill: 0, ex: 0, mode: '0'}, hold: 2.4},
      {caption: 'Each cell is one score, the dot product qᵢᵀkⱼ.', to: {fill: 25}, hold: 4.2},
      {caption: '5 tokens give 5 × 5 = 25 scores. At L = 10⁶ there are 10¹².', to: {}, hold: 3.8},
      {caption: 'Softmax exponentiates every cell.', to: {ex: 1, mode: '1'}, hold: 3.8},
      {caption: 'exp wraps each pair, so K cannot be pulled out and multiplied with V first.', to: {}, hold: 4.6}
    ],
    equation: (k, t) => k >= 4 ? '\\exp\\!\\big(\\htmlClass{fx-a}{q_i^{\\top}k_j}\\big)\\;\\text{needs } q_i \\text{ and } k_j \\text{ together}' : t.mode === '1' ? '\\htmlClass{fx-a}{\\exp\\!\\big(QK^{\\top}\\big)}\\in\\mathbb{R}^{L\\times L}' : '\\htmlClass{fx-a}{QK^{\\top}}\\in\\mathbb{R}^{L\\times L}',
    readout: s => {
      const n = Math.floor(shownOf(s.fill) + 1e-6), i = Math.max(0, n - 1), r = Math.floor(i / 5), q = i % 5, v = S[r][q];
      return `cells = ${n} / 25\n${n ? `q${r + 1}·k${q + 1} = ${num(v)}\nexp   = ${num(Math.exp(v))}` : ''}`;
    },
    render: s => {
      const out = [], shown = shownOf(s.fill), last = Math.floor(shown - 1e-6);
      toks.forEach((t, j) => {
        const x = x0 + j * cw + cw / 2;
        out.push(lab([x, y0 - 30], sub('k', j + 1), 'fx-lab fxa-mid'), lab([x, y0 - 12], t, 'fxa-tok fxa-mid'));
        const y = y0 + j * ch + ch / 2 + 5;
        out.push(lab([x0 - 52, y], sub('q', j + 1), 'fx-lab fxa-end'), lab([x0 - 12, y], t, 'fxa-tok fxa-end'));
      });
      for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) {
        const x = x0 + q * cw, y = y0 + r * ch, i = r * 5 + q, a = clamp(shown - i), v = S[r][q];
        const w = lerp(clamp((v + 1.2) / 3.6), Math.min(1, Math.exp(v) / 11), s.ex);
        out.push(`<rect class="fx-frame" x="${x + 1}" y="${y + 1}" width="${cw - 2}" height="${ch - 2}" rx="2" opacity=".35"/>`);
        if (a > 0) {
          out.push(`<rect class="fxa-cell" x="${x + 2.5}" y="${y + 2.5}" width="${cw - 5}" height="${ch - 5}" rx="1.5" fill-opacity="${(a * .5 * w).toFixed(3)}"/>`);
          out.push(`<text class="fxa-val" x="${x + cw / 2}" y="${y + ch / 2 + 4.5}"${op(a * (1 - s.ex))}>${num(v)}</text>`);
          out.push(`<text class="fxa-val" x="${x + cw / 2}" y="${y + ch / 2 + 4.5}"${op(a * s.ex)}>${Math.exp(v).toFixed(2)}</text>`);
        }
        if (i === last && shown < 24.999) out.push(`<rect class="fxa-frame-on" x="${x + 1}" y="${y + 1}" width="${cw - 2}" height="${ch - 2}" rx="2"/>`);
      }
      out.push(lab([x0 + 5 * cw + 14, y0 + 2.5 * ch + 4], 'L × L', 'fx-tick'));
      return out.join('');
    }
  });
}

// Old widget `expsign`: exp turns any score into a positive weight.
function laExpsign(host) {
  const X = v => 70 + (v + 4) * (470 / 7), Y = v => 330 - v * 13, xs = Array.from({length: 141}, (_, i) => -4 + i * .05);
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 370, readoutTop: true,
    title: 'exp turns any score into a positive weight',
    desc: 'A negative raw score would mean nothing sensible as a relevance. After exp it is still a valid positive weight. Positive scores stay positive and grow quickly; negative scores shrink toward zero but never cross it.',
    controls: slider('s', 'Raw score s', -4, 3, .1, -2),
    init: {s: -2, g: 0},
    tau: {s: .7, g: .4},
    format: (n, v) => (+v).toFixed(1),
    steps: [
      {caption: 'The exponential curve eˢ, for raw scores s from −4 to 3.', to: {s: -2, g: 0}, hold: 2.6},
      {caption: 'A negative score, s = −2, still gives a positive weight.', to: {g: 1}, hold: 3.2},
      {caption: 'Even very negative scores stay above zero.', to: {s: -3.8}, hold: 3.2},
      {caption: 'At s = 0 the weight is exactly 1.', to: {s: 0}, hold: 3},
      {caption: 'Positive scores grow quickly.', to: {s: 2.8}, hold: 3.6}
    ],
    onInput: t => {t.g = 1;},
    equation: (k, t) => `s=${num(t.s)}\\;\\longrightarrow\\;\\htmlClass{fx-a}{e^{s}}=${num(Math.exp(t.s))}>0`,
    readout: s => `s  = ${f2(s.s)}\neˢ = ${f2(Math.exp(s.s), 3)}`,
    render: (s, id) => {
      const out = [];
      let g = '';
      for (let v = -4; v <= 3; v++) g += seg([X(v), Y(-1.2)], [X(v), Y(21)], 'fx-grid');
      for (let v = 0; v <= 20; v += 5) g += seg([X(-4.3), Y(v)], [X(3.3), Y(v)], 'fx-grid');
      out.push(`<g mask="url(#${id}m)">${g}</g>`);
      out.push(seg([X(-4.3), Y(0)], [X(3.4), Y(0)], 'fx-axis'), seg([X(0), Y(-1)], [X(0), Y(21.5)], 'fx-axis'));
      out.push(lab([X(3.4), Y(0)], 's', 'fx-lab', 6, 5), lab([X(0), Y(21.5)], 'eˢ', 'fx-lab', 8, 6));
      for (const v of [-4, -2, 2]) out.push(lab([X(v), Y(0)], v < 0 ? `−${-v}` : v, 'fx-tick fxa-mid', 0, 17));
      out.push(lab([X(0), Y(0)], '0', 'fx-tick', -12, 17));
      for (const v of [5, 10, 15, 20]) out.push(lab([X(0), Y(v)], v, 'fx-tick fxa-end', -6, 4));
      out.push(pline(xs.map(v => [X(v), Y(Math.exp(v))]), 'fx-curve'));
      const p = [X(s.s), Y(Math.exp(s.s))];
      out.push(`<g${op(s.g)}>` + seg([p[0], Y(0)], p, 'fxa-drop') + seg([X(0), p[1]], p, 'fxa-drop', op(.6)) + '</g>');
      out.push(dot(p));
      return out.join('');
    }
  });
  toLeft(host);
}

// Old widget `feature`: positive features, even for negative inputs.
function laPhi(host) {
  const phi = x => x > 0 ? x + 1 : Math.exp(x);
  const X = v => 70 + (v + 4) * 57, Y = v => 250 - v * 38;
  const left = Array.from({length: 81}, (_, i) => -4 + i * .05), right = Array.from({length: 81}, (_, i) => i * .05);
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 370, readoutTop: true,
    title: 'Positive features, even for negative inputs',
    desc: 'For x ≤ 0, φ(x) = eˣ; for x > 0, φ(x) = x + 1. The output is positive for every finite real input in exact arithmetic. The function is applied to each coordinate before queries and keys are compared. The dashed line is a plain shift x + 1, shown only for contrast.',
    controls: slider('x', 'Input coordinate x', -4, 4, .1, -1),
    init: {x: -1, ref: 0},
    tau: {x: .7, ref: .5},
    format: (n, v) => (+v).toFixed(1),
    steps: [
      {caption: 'The feature map φ(x) = ELU(x) + 1, applied to each coordinate.', to: {x: -1, ref: 0}, hold: 2.8},
      {caption: 'For x ≤ 0, φ(x) = eˣ.', to: {x: -2.5}, hold: 3},
      {caption: 'For x > 0, φ(x) = x + 1.', to: {x: 2}, hold: 3},
      {caption: 'A plain shift x + 1 would turn negative below −1.', to: {ref: 1, x: -3}, hold: 3.6},
      {caption: 'φ never reaches zero: every input gives a positive feature.', to: {x: -3.9}, hold: 3.6}
    ],
    equation: (k, t) => `\\phi(x)=\\begin{cases}\\htmlClass{fx-a}{e^{x}} & x\\le 0\\\\ \\htmlClass{fx-b}{x+1} & x>0\\end{cases}\\qquad \\phi(${num(t.x)})=${num(phi(t.x))}`,
    readout: s => `x    = ${f2(s.x)}\nφ(x) = ${f2(phi(s.x), 3)}\n${s.x > 0 ? 'piece x + 1' : 'piece eˣ'}`,
    render: (s, id) => {
      const out = [];
      let g = '';
      for (let v = -4; v <= 4; v++) g += seg([X(v), Y(-3.3)], [X(v), Y(5.4)], 'fx-grid');
      for (let v = -3; v <= 5; v++) g += seg([X(-4.3), Y(v)], [X(4.3), Y(v)], 'fx-grid');
      out.push(`<g mask="url(#${id}m)">${g}</g>`);
      out.push(seg([X(-4.3), Y(0)], [X(4.4), Y(0)], 'fx-axis'), seg([X(0), Y(-3.2)], [X(0), Y(5.5)], 'fx-axis'));
      out.push(lab([X(4.4), Y(0)], 'x', 'fx-lab', 6, 5), lab([X(0), Y(5.5)], 'φ(x)', 'fx-lab', 8, 6));
      for (const v of [-4, -2, 2, 4]) out.push(lab([X(v), Y(0)], v < 0 ? `−${-v}` : v, 'fx-tick fxa-mid', 0, 17));
      for (const v of [2, 4]) out.push(lab([X(0), Y(v)], v, 'fx-tick fxa-end', -6, 4));
      out.push(pline([[X(-4), Y(-3)], [X(0), Y(1)]], 'fx-ref', op(s.ref)));
      out.push(lab([X(-3), Y(-2)], 'x + 1 < 0', 'fx-tick', 10, 6, op(s.ref)));
      out.push(pline(left.map(v => [X(v), Y(phi(v))]), 'fx-curve'), pline(right.map(v => [X(v), Y(phi(v))]), 'fx-curve fxa-b'));
      out.push(lab([X(-2.6), Y(phi(-2.6))], 'eˣ', 'fx-lab fx-a', 0, -12), lab([X(2.6), Y(phi(2.6))], 'x + 1', 'fx-lab fx-b', 14, 10));
      const p = [X(s.x), Y(phi(s.x))], b = s.x > 0 ? 'fx-b' : '';
      out.push(seg([p[0], Y(0)], p, 'fxa-drop'), dot(p, b));
      return out.join('');
    }
  });
  toLeft(host);
}

register('la-shape', laShape);
register('la-grid', laGrid);
register('la-expsign', laExpsign);
register('la-phi', laPhi);
