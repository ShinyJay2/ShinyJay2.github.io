// FlashAttention figures: memory hierarchy, HBM traffic, the tiled loop, online softmax,
// backward recomputation and the paper's benchmark. Visual language:
// skills/conversation-to-blog/references/visual-design.md. Numbers come from the post.
import {tileA, tileB, outputRow} from './flash-attention-math.js';
const {register, figure, f2, poly, seg, op, lerp, choice} = globalThis.FX;

if (!document.getElementById('fx-fa-style')) {
  const st = document.createElement('style');st.id = 'fx-fa-style';
  st.textContent = `.fx .fxf-zone{fill:var(--text);fill-opacity:.025;stroke:var(--muted);stroke-width:.9;stroke-opacity:.7}
.fx .fxf-sub{fill:none;stroke:var(--line);stroke-width:.9}
.fx .fxf-h{font:600 10.5px var(--ui,Arial,sans-serif);letter-spacing:.14em;text-transform:uppercase;fill:var(--muted)}
.fx .fxf-t{font-family:var(--serif,Georgia,serif);font-size:13px;fill:var(--muted)}
.fx .fxf-v{font-family:var(--serif,Georgia,serif);font-size:15px;fill:var(--text)}
.fx .fxf-big{font-family:var(--serif,Georgia,serif);font-size:19px;fill:var(--text)}
.fx .fxf-i{font-family:var(--serif,Georgia,serif);font-style:italic;font-size:14px;fill:var(--text)}
.fx .fxf-a{fill:var(--accent)}.fx .fxf-b{fill:var(--viz-secondary)}
.fx .fxf-blk{fill:var(--muted);fill-opacity:.06;stroke:var(--muted);stroke-width:.9}
.fx .fxf-blk.on{fill:var(--accent);fill-opacity:.12;stroke:var(--accent)}
.fx .fxf-blk.sec{fill:var(--viz-secondary);fill-opacity:.12;stroke:var(--viz-secondary)}
.fx .fxf-ghost{fill:none;stroke:var(--muted);stroke-width:.9;stroke-dasharray:3 3;stroke-opacity:.7}
.fx .fxf-fill{fill:var(--accent);fill-opacity:.2}
.fx .fxf-fill-b{fill:var(--viz-secondary);fill-opacity:.22}
.fx .fxf-pk{fill:var(--bg);stroke:var(--accent);stroke-width:1.1}
.fx .fxf-pk.w{stroke:var(--viz-secondary)}
.fx .fxf-link{stroke:var(--muted);stroke-width:.8;stroke-opacity:.6;stroke-dasharray:2 4}
.fx .fxf-bar{fill:var(--accent);fill-opacity:.16;stroke:var(--accent);stroke-width:.9}
.fx .fxf-bar.sec{fill:var(--viz-secondary);fill-opacity:.18;stroke:var(--viz-secondary)}
.fx .fxf-bar.mut{fill:var(--muted);fill-opacity:.12;stroke:var(--muted)}
.fx .fxf-track{fill:none;stroke:var(--line);stroke-width:.8}
.fx .fxf-ring{fill:none;stroke:var(--accent);stroke-width:1}
.fx .fxv line{stroke-width:1.4;stroke-linecap:round}
.fx .fxv-a line{stroke:var(--accent)}.fx .fxv-a path{fill:var(--accent)}
.fx .fxv-b line{stroke:var(--viz-secondary)}.fx .fxv-b path{fill:var(--viz-secondary)}
.fx .fxv-m line{stroke:var(--muted)}.fx .fxv-m path{fill:var(--muted)}
.fx .fx-controls:has(select[name=none]){display:none}`;
  document.head.appendChild(st);
}

// ------------------------------------------------------------------ helpers
const F = (x) => (+x).toFixed(1);
const R = (x, y, w, h, cls, o = 1, extra = '') => o <= .01 ? '' : `<rect class="${cls}" x="${F(x)}" y="${F(y)}" width="${F(Math.max(0, w))}" height="${F(Math.max(0, h))}" rx="2"${op(o)}${extra}/>`;
const T = (x, y, t, cls = 'fxf-t', anchor = 'start', o = 1) => o <= .01 ? '' : `<text class="${cls}" x="${F(x)}" y="${F(y)}" text-anchor="${anchor}"${op(o)}>${t}</text>`;
const sub = (b, s) => `${b}<tspan baseline-shift="sub" font-size="10">${s}</tspan>`;
function arrow(a, b, cls, o = 1) {
  if (o <= .01) return '';
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);if (L < 2) return '';
  const d = [dx / L, dy / L], q = [-d[1], d[0]], h = Math.min(8, L * .4), base = [b[0] - h * d[0], b[1] - h * d[1]];
  return `<g class="fxv ${cls}"${op(o)}>` + seg(a, base, '') + poly([b, [base[0] + h * .45 * q[0], base[1] + h * .45 * q[1]], [base[0] - h * .45 * q[0], base[1] - h * .45 * q[1]]], '') + '</g>';
}
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const clamp = x => Math.max(0, Math.min(1, x));
const phase = (p, a, b) => clamp((p - a) / (b - a));
// Step progress 0..1 from an eased parity flag: consecutive steps flip ph between 0 and 1,
// phT (a string, so it is not eased) holds the target. No private timers are needed.
const prog = s => clamp((1 - Math.abs(Number(s.phT) - s.ph)) * 1.15);
const counted = steps => steps.map((st, i) => ({...st, to: {...st.to, ph: i % 2, phT: String(i % 2)}}));
const bump = t => {t.ph = 1 - Math.round(t.ph);t.phT = String(t.ph);};
function wrap(text, n) {const out = [];let line = '';for (const w of text.split(' ')) {if ((line + ' ' + w).trim().length > n) {out.push(line.trim());line = w;} else line += ' ' + w;}if (line.trim()) out.push(line.trim());return out;}
const note = (x, y, text, n = 74, o = 1) => wrap(text, n).map((l, i) => T(x, y + i * 17, l, 'fxf-t', 'start', o)).join('');
const noControls = choice('none', '', [['0', '']]);
const packet = (x, y, label, write, o = 1) => o <= .01 ? '' : `<g${op(o)}>${R(x - 36, y - 12, 72, 24, 'fxf-pk' + (write ? ' w' : ''))}${T(x, y + 4.5, label, 'fxf-v', 'middle')}</g>`;

// ------------------------------------------------------------------ fa-hardware
function hardware(host) {
  const P = {
    standard: [
      ['read', 'Q, K', 'Fetch the operands', 'Q, K tiles', 'The dot products cannot start until the query and key tiles reach the SM.'],
      ['math', '', 'Compute scores', 'score tile', 'The cores form a tile of scaled dot products. The next kernel cannot inherit this local tile.'],
      ['write', 'S', 'Write the scores', 'score tile', 'Across all tiles this write materializes S, an N × N score matrix in HBM.', 1],
      ['read', 'S', 'Read the scores back', 'score tile', 'Softmax needs those same scores. Its arithmetic depends on this read.', 1],
      ['math', '', 'Normalize rows', 'weights', 'Softmax converts each row of scores into probabilities.'],
      ['write', 'P', 'Write the probabilities', 'weights', 'The separated softmax kernel writes a second N × N intermediate, P.', 1],
      ['read', 'P, V', 'Fetch weights and values', 'P, V tiles', 'The final multiply needs V and must reread the probabilities that just left the chip.', 1],
      ['math', '', 'Combine values', 'output tile', 'The cores multiply probabilities by values and sum to form an output tile.'],
      ['write', 'O', 'Store the output', 'output tile', 'S and P each crossed the link twice. These four intermediate passes move bytes without adding arithmetic.']
    ],
    fused: [
      ['read', 'Q, K, V', 'Fetch input tiles', 'Q, K, V tiles', 'Bring a small working set into the SM. This path groups the input reads.'],
      ['math', '', 'Compute local scores', 'score tile', 'Compute the same scaled dot products, but keep the score tile on chip for the next operation.'],
      ['math', '', 'Update the online softmax', 'row statistics', 'Update the running row maximum and weight sum, rescaling earlier contributions as needed. No full S travels to HBM.'],
      ['math', '', 'Accumulate weighted values', 'accumulator', 'Use the local weights with V to update the numerator. No full P is stored. Repeat for the remaining key/value tiles.'],
      ['math', '', 'Normalize the output', 'output tile', 'After the final tile, divide the accumulated numerator by the row weight sum.'],
      ['write', 'O', 'Store the output', 'output tile', 'The output still goes to HBM. Fusion removes the full S and P round trips, not every transfer.']
    ]
  };
  const status = {math: 'working', read: 'waiting for data', write: 'writing data'};
  const flat = [...P.standard.map((f, i) => ['standard', i, f]), ...P.fused.map((f, i) => ['fused', i, f])];
  const eqS = ['S=QK^{\\top}/\\sqrt d', 'P=\\operatorname{softmax}(S)', 'O=PV'];
  const eqFor = (path, i) => {
    if (path === 'fused') return i < 5 ? '\\htmlClass{fx-a}{O=\\operatorname{softmax}\\!\\big(QK^{\\top}/\\sqrt d\\big)V}\\quad\\text{in one kernel, tile by tile}' : 'O\\;\\rightarrow\\;\\text{HBM}';
    const k = i < 3 ? 0 : i < 6 ? 1 : 2;
    return eqS.map((e, j) => j === k ? `\\htmlClass{fx-a}{${e}}` : e).join(',\\qquad ');
  };
    const hx = 20, hw = 190, cx = 360, cw = 260, top = 24, bot = 290, readY = 118, writeY = 196;
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 380,
    title: 'Follow the bytes across a GPU package',
    desc: 'HBM is the large DRAM store beside the processor die; shared memory (SRAM) and registers are small stores inside one streaming multiprocessor (SM). Each step is a dependency, not a clock sample: read and write steps group many transfers. The animation illustrates why a memory-bound stage waits on bytes; it is not measured GPU utilization or exact timing. Cache layers are omitted.',
    controls: choice('path', 'Attention implementation', [['standard', 'Standard: separate kernels'], ['fused', 'FlashAttention: fused kernel']]),
    init: {path: 'standard', fi: 0, step: '0', ph: 0, phT: '0'},
    tau: {fi: 0, ph: .4},
    onInput: (t, n, v) => {if (n === 'path') {t.fi = P[v].length - 1;t.step = v + 'end';bump(t);}},
    steps: counted(flat.map(([path, i, f]) => ({caption: `${path === 'standard' ? 'Standard' : 'FlashAttention'}: ${f[2].toLowerCase()}.`, to: {path, fi: i, step: path + i}, hold: f[0] === 'math' ? 3 : 3.6}))),
    format: () => '',
    equation: (k, t) => eqFor(t.path, Math.round(t.fi)),
    readout: s => {
      const fr = P[s.path], i = Math.round(s.fi), done = fr.slice(0, i + 1);
      return `HBM transfers  ${done.filter(f => f[0] !== 'math').length} of ${fr.filter(f => f[0] !== 'math').length}\nS, P passes    ${done.filter(f => f[5]).length}`;
    },
    render: s => {
      const fr = P[s.path], i = Math.round(s.fi), f = fr[i], p = ease(prog(s)), out = [];
      // zones
      out.push(R(hx, top, hw, bot - top, 'fxf-zone'), T(hx + 12, top + 20, 'HBM', 'fxf-h'), T(hx + 12, top + 38, 'large DRAM beside the die', 'fxf-t'));
      out.push(R(cx, top, cw, bot - top, 'fxf-zone'), T(cx + 12, top + 20, 'One SM, on chip', 'fxf-h'));
      // link lanes
      out.push(seg([hx + hw, readY], [cx, readY], 'fxf-link'), seg([hx + hw, writeY], [cx, writeY], 'fxf-link'));
      out.push(T((hx + hw + cx) / 2, readY - 30, 'link', 'fxf-h', 'middle'), T((hx + hw + cx) / 2, readY - 14, 'read', 'fxf-t', 'middle'), T((hx + hw + cx) / 2, writeY + 26, 'write', 'fxf-t', 'middle'));
      // HBM contents: inputs, intermediates, output
      const wrote = name => fr.slice(0, i + (f[0] === 'write' && p < .95 ? 0 : 1)).some(g => g[0] === 'write' && g[1] === name);
      [['Q', 34], ['K', 86], ['V', 138]].forEach(([n, x]) => out.push(R(x, 78, 44, 22, 'fxf-blk' + (f[0] === 'read' && f[1].includes(n) ? ' on' : '')), T(x + 22, 94, n, 'fxf-i', 'middle')));
      for (const [n, x] of [['S', 34], ['P', 112]]) {
        const has = s.path === 'standard' && wrote(n), active = (f[1] === n || f[1].startsWith(n + ',')) && f[0] !== 'math';
        out.push(has ? R(x, 120, 68, 68, 'fxf-blk' + (active ? ' on' : '')) : R(x, 120, 68, 68, 'fxf-ghost'));
        if (has) for (let g = 1; g < 6; g++) out.push(seg([x + g * 68 / 6, 120], [x + g * 68 / 6, 188], 'fx-cell'), seg([x, 120 + g * 68 / 6], [x + 68, 120 + g * 68 / 6], 'fx-cell'));
        out.push(T(x + 34, 160, has ? n : `no ${n}`, has ? 'fxf-i' : 'fxf-t', 'middle', has ? 1 : .75), T(x + 34, 204, 'N × N', 'fxf-t', 'middle', has ? 1 : .5));
      }
      out.push(wrote('O') ? R(34, 226, 44, 22, 'fxf-blk sec') : R(34, 226, 44, 22, 'fxf-ghost'), T(56, 242, 'O', 'fxf-i', 'middle'), T(88, 242, 'output', 'fxf-t'));
      // SM contents
      const sm = [cx + 14, top + 34, cw - 28, 70], rg = [cx + 14, top + 118, cw - 28, 44], co = [cx + 14, top + 176, cw - 28, 70];
      const local = f[0] === 'read' ? (p > .9 ? f[3] : (i ? fr[i - 1][3] : '')) : f[3];
      out.push(R(...sm, 'fxf-sub'), T(sm[0] + 10, sm[1] + 18, 'shared memory (SRAM)', 'fxf-t'), T(sm[0] + sm[2] / 2, sm[1] + 50, local || 'empty', local ? 'fxf-v' : 'fxf-t', 'middle'));
      out.push(R(...rg, 'fxf-sub'), T(rg[0] + 10, rg[1] + 18, 'registers', 'fxf-t'), T(rg[0] + 10, rg[1] + 36, 'live operands and accumulators', 'fxf-t', 'start', .7));
      const working = f[0] === 'math';
      out.push(R(...co, working ? 'fxf-blk on' : 'fxf-sub'), T(co[0] + 10, co[1] + 18, 'arithmetic units', 'fxf-t'), T(co[0] + co[2] / 2, co[1] + 50, status[f[0]], working ? 'fxf-v fxf-a' : 'fxf-t', 'middle'));
      // moving packet
      if (f[0] === 'read') out.push(packet(lerp(hx + hw - 30, cx + 30, p), readY, f[1], false, phase(p, 0, .12) * (1 - phase(p, .88, 1))));
      if (f[0] === 'write') out.push(packet(lerp(cx + 30, hx + hw - 30, p), writeY, f[1], true, phase(p, 0, .12) * (1 - phase(p, .88, 1))));
      out.push(note(20, 320, f[4], 70));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ fa-traffic
function traffic(host) {
  // MiB per head and batch element at N = 4096, d = 64, FP16 (the post's 32 MiB score matrix).
  const MiB = {Q: .5, K: .5, V: .5, O: .5, S: 32, P: 32};
  const paths = {
    standard: [
      ['Read Q and K, compute scaled dot products, then write the N × N score matrix S to HBM.', ['Q', 'K'], ['S'], 'score tile'],
      ['Read S back, normalize each row, then write the N × N probability matrix P to HBM.', ['S'], ['P'], 'weights'],
      ['Read the probabilities back with V. Multiply and sum to get the output rows.', ['P', 'V'], [], 'output tile'],
      ['Write O to HBM. S and P each made a write-and-read round trip along the way.', [], ['O'], '']
    ],
    fused: [
      ['Read input tiles from HBM. Compute a score tile in on-chip scratch space.', ['Q', 'K', 'V'], [], 'score tile'],
      ['Use the scores where they were computed. Track the row maximum and weight sum without writing S to HBM.', [], [], 'row statistics'],
      ['Use the same tile’s weights with V to update the numerator. Discard those weights; repeat with the next tile.', [], [], 'accumulator'],
      ['After the last tile, divide by the row weight sum and write the output tile. Fusion skips full S and P, not input reads or output writes.', [], ['O'], '']
    ]
  };
  const caps = {standard: ['Standard: compute S and write it to HBM.', 'Standard: read S back, write P.', 'Standard: read P and V back.', 'Standard: write O.'],
    fused: ['FlashAttention: read input tiles once.', 'FlashAttention: softmax statistics stay on chip.', 'FlashAttention: weights meet V on chip.', 'FlashAttention: write only O.']};
  const total = (path, i) => paths[path].slice(0, i + 1).reduce((a, [, r, w]) => a + [...r, ...w].reduce((b, n) => b + MiB[n], 0), 0);
  const steps = [];
  for (const path of ['standard', 'fused']) paths[path].forEach((_, i) => steps.push({caption: caps[path][i], to: {path, fi: i, step: path + i, [path === 'standard' ? 'bs' : 'bf']: total(path, i), ...(path === 'standard' && i === 0 ? {bf: 0} : {})}, hold: 3.8}));
  const scale = 340 / 130;
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 390,
    title: 'Which matrices cross the HBM boundary?',
    desc: 'Follow one forward pass for one head and batch element at N = 4096, d = 64 in FP16. Arrows across the boundary are HBM transfers. Input reads are counted once; a tiled kernel can reread K and V blocks, so the FlashAttention bar is a lower bound. Modern attention APIs may already select a fused implementation; this compares against the separated baseline.',
    controls: choice('path', 'Implementation', [['standard', 'Standard'], ['fused', 'FlashAttention']]),
    init: {path: 'standard', fi: 0, step: '', bs: 0, bf: 0, ph: 0, phT: '0'},
    tau: {bs: .7, bf: .7, fi: 0, ph: .4},
    onInput: (t, n, v) => {if (n === 'path') {t.fi = 3;t.step = v + 'all';t[v === 'standard' ? 'bs' : 'bf'] = total(v, 3);bump(t);}},
    steps: counted(steps),
    format: () => '',
    equation: (k, t) => t.path === 'standard' ? 'S=\\frac{QK^{\\top}}{\\sqrt d}\\;\\rightarrow\\;\\htmlClass{fx-a}{\\text{HBM}},\\qquad P=\\operatorname{softmax}(S)\\;\\rightarrow\\;\\htmlClass{fx-a}{\\text{HBM}},\\qquad O=PV' : 'O=\\operatorname{softmax}\\!\\Big(\\frac{QK^{\\top}}{\\sqrt d}\\Big)V\\quad\\text{without storing }S,\\,P',
    readout: () => '',
    render: s => {
      const fr = paths[s.path], i = Math.round(s.fi), [msg, reads, writes, local] = fr[i], p = ease(prog(s)), out = [];
      const hx = 20, bx = 318, cx = 350;
      out.push(R(hx, 20, 280, 170, 'fxf-zone'), T(hx + 12, 40, 'HBM', 'fxf-h'));
      out.push(R(cx, 20, 270, 170, 'fxf-zone'), T(cx + 12, 40, 'On chip', 'fxf-h'));
      out.push(seg([bx, 14], [bx, 196], 'fxf-link'), T(bx, 208, 'HBM boundary', 'fxf-t', 'middle'));
      // matrices to scale-ish: N × d thin, N × N square
      const done = (n) => fr.slice(0, i).some(g => g[2].includes(n)) || (writes.includes(n) && p > .6);
      const pos = {Q: [36, 'thin'], K: [56, 'thin'], V: [76, 'thin'], O: [96, 'thin'], S: [126, 'sq'], P: [212, 'sq']};
      for (const [n, [x, kind]] of Object.entries(pos)) {
        const w = kind === 'thin' ? 12 : 78, h = 78, y = 56, active = reads.includes(n) || writes.includes(n);
        const present = 'QKV'.includes(n) || (n === 'O' ? done('O') : s.path === 'standard' && done(n));
        out.push(present ? R(x, y, w, h, 'fxf-blk' + (active ? (n === 'S' || n === 'P' ? ' on' : ' sec') : '')) : R(x, y, w, h, 'fxf-ghost'));
        out.push(T(x + w / 2, y + h + 18, n, 'fxf-i', 'middle', present ? 1 : .5));
        if (kind === 'sq') out.push(T(x + w / 2, y + h / 2 + 4, present ? 'N × N' : (s.path === 'fused' ? 'never stored' : ''), 'fxf-t', 'middle', present ? .9 : .8));
      }
      // transfers across the boundary
      const moves = [...reads.map(n => [n, 1]), ...writes.map(n => [n, 0])];
      moves.forEach(([n, rd], j) => {
        const y = 62 + j * 28, inter = n === 'S' || n === 'P';
        out.push(arrow(rd ? [bx - 22, y] : [bx + 22, y], rd ? [bx + 22, y] : [bx - 22, y], inter ? 'fxv-a' : 'fxv-m', phase(p, j * .15, j * .15 + .3)));
        out.push(T(bx, y - 6, `${n}`, inter ? 'fxf-i fxf-a' : 'fxf-i', 'middle', phase(p, j * .15, j * .15 + .3)));
      });
      // on-chip working set
      out.push(T(cx + 135, 100, local || (i === 3 ? 'output written' : ''), 'fxf-v', 'middle', phase(p, .3, .7)));
      if (local) out.push(R(cx + 115, 112, 40, 40, 'fxf-blk on', phase(p, .3, .7)));
      out.push(note(20, 236, msg, 82));
      // cumulative traffic bars
      const by = 290;
      out.push(T(20, by - 8, 'HBM traffic so far, MiB', 'fxf-h'), T(620, by - 8, 'S, P: 32 MiB each; Q, K, V, O: 0.5 MiB each', 'fxf-t', 'end'));
      [['Standard', s.bs, ''], ['FlashAttention', s.bf, ' sec']].forEach(([n, v, cls], j) => {
        const y = by + j * 30;
        out.push(T(20, y + 15, n, 'fxf-t'), R(130, y + 4, 340, 14, 'fxf-track'), R(130, y + 4, v * scale, 14, 'fxf-bar' + cls), T(130 + v * scale + 6, y + 15, v > .05 ? f2(v, 1) : '', 'fxf-v'));
      });
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ fa-original-loop
function originalLoop(host) {
  const steps = [{caption: 'Initialize O = 0, m = −∞, ℓ = 0 in HBM. No score matrix is allocated.', to: {j: 0, i: 0, step: 'init', cov: '0,0,0'}, hold: 3.4}];
  const cov = [0, 0, 0];
  for (let j = 1; j <= 3; j++) {
    steps.push({caption: `Outer loop: copy K${'₁₂₃'[j - 1]} and V${'₁₂₃'[j - 1]} into SRAM once.`, to: {j, i: 0, step: `kv${j}`, cov: cov.join()}, hold: 2.8});
    for (let i = 1; i <= 3; i++) {
      cov[i - 1] = j;
      steps.push({caption: `Inner loop: Q${'₁₂₃'[i - 1]} visits, forms S${'₁₂₃'[i - 1]}${'₁₂₃'[j - 1]} on chip, rewrites O${'₁₂₃'[i - 1]}, m, ℓ.`, to: {j, i, step: `v${j}${i}`, cov: cov.join()}, hold: 3});
    }
  }
  const sub3 = n => '₁₂₃'[n - 1];
  const col = (n, x) => [0, 1, 2].map(r => [x, 70 + r * 48]);
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 380,
    title: 'The original loop: K and V outside, Q inside',
    desc: 'Three K/V blocks and three Q blocks. Each visit reads and rewrites that Q block’s partial output and row statistics (m, ℓ), and the score tile lives only in on-chip scratch space; the dotted grid marks which score tiles have been formed, never stored. The fill on an output block counts processed K/V blocks, not the magnitude of the answer. Larger tiles must still fit local memory and register budgets.',
    controls: noControls,
    init: {j: 0, i: 0, step: '', cov: '0,0,0', ph: 0, phT: '0'},
    tau: {j: 0, i: 0, ph: .4},
    steps: counted(steps),
    format: () => '',
    equation: (k, t) => t.i ? `S_{${t.i}${t.j}}=\\frac{Q_${t.i}K_${t.j}^{\\top}}{\\sqrt d}\\;\\rightarrow\\;\\text{update }(\\htmlClass{fx-b}{O_${t.i}},\\,m,\\,\\ell)\\;\\rightarrow\\;\\text{release }S_{${t.i}${t.j}}` : t.j ? `K_${t.j},\\,V_${t.j}\\;\\rightarrow\\;\\text{SRAM}` : 'O=0,\\quad m=-\\infty,\\quad \\ell=0',
    readout: s => `K/V block  ${s.j || '–'} of 3\nQ block    ${s.i || '–'}\nO coverage ${s.cov.split(',').map(c => c + '/3').join('  ')}`,
    render: s => {
      const {j, i} = s, cv = s.cov.split(',').map(Number), p = ease(prog(s)), out = [];
      const bw = 34, bh = 38, X = {Q: 36, K: 86, V: 136, O: 186};
      out.push(R(20, 20, 236, 210, 'fxf-zone'), T(32, 40, 'HBM', 'fxf-h'));
      out.push(R(400, 20, 220, 210, 'fxf-zone'), T(412, 40, 'SRAM, one SM', 'fxf-h'));
      for (const n of ['Q', 'K', 'V', 'O']) {
        out.push(T(X[n] + bw / 2, 62, n, 'fxf-i', 'middle'));
        for (let r = 1; r <= 3; r++) {
          const y = 70 + (r - 1) * (bh + 10), act = (n === 'Q' || n === 'O') ? r === i : (r === j && s.step.startsWith('kv'));
          out.push(R(X[n], y, bw, bh, 'fxf-blk' + (act ? (n === 'O' ? ' sec' : ' on') : '')));
          if (n === 'O') {const prev = cv[r - 1] - (r === i && p < .75 ? 1 : 0);out.push(R(X[n], y + bh * (1 - Math.max(0, prev) / 3), bw, bh * Math.max(0, prev) / 3, 'fxf-fill-b'));}
          out.push(T(X[n] + bw / 2, y + bh / 2 + 5, sub(n, r), 'fxf-i', 'middle', .8));
        }
      }
      // dotted score grid: formed tiles, never stored in HBM
      const gx = 280, gy = 70, c = 32;
      out.push(T(gx + 48, 62, 'S tiles', 'fxf-t', 'middle'));
      for (let r = 1; r <= 3; r++) for (let q = 1; q <= 3; q++) {
        const formed = q < j || (q === j && r < i) || (q === j && r === i && p > .35), cur = q === j && r === i;
        out.push(R(gx + (q - 1) * c, gy + (r - 1) * c, c - 4, c - 4, cur && p > .35 && p < .8 ? 'fxf-blk on' : 'fxf-ghost', formed || cur ? 1 : .55));
        if (formed && !cur) out.push(R(gx + (q - 1) * c, gy + (r - 1) * c, c - 4, c - 4, 'fxf-fill', .45));
      }
      out.push(T(gx + 46, gy + 112, 'formed on chip,', 'fxf-t', 'middle'), T(gx + 46, gy + 128, 'never written', 'fxf-t', 'middle'));
      // SRAM residents
      const slot = (x, y, label, cls, o = 1) => o <= .01 ? '' : `<g${op(o)}>${R(x, y, 44, 30, cls)}${T(x + 22, y + 20, label, 'fxf-i', 'middle')}</g>`;
      const kvIn = s.step.startsWith('kv') ? p : 1;
      if (j) {
        const from = (n) => [X[n], 70 + (j - 1) * (bh + 10)];
        const [kx, ky] = from('K'), [vx, vy] = from('V');
        out.push(slot(lerp(kx, 420, kvIn), lerp(ky, 60, kvIn), sub('K', j), 'fxf-blk on'), slot(lerp(vx, 474, kvIn), lerp(vy, 60, kvIn), sub('V', j), 'fxf-blk on'));
        out.push(T(536, 80, 'resident', 'fxf-t', 'start', kvIn > .95 ? 1 : 0));
      }
      if (i) {
        const qy = 70 + (i - 1) * (bh + 10), inP = phase(p, 0, .3), outP = phase(p, .75, 1);
        out.push(slot(lerp(X.Q, 420, inP), lerp(qy, 112, inP), sub('Q', i), 'fxf-blk on', 1));
        out.push(slot(lerp(X.O, 474, inP), lerp(qy, 112, inP), sub('O', i), 'fxf-blk sec', 1 - outP));
        if (outP > 0) out.push(slot(lerp(474, X.O, outP), lerp(112, qy, outP), sub('O', i), 'fxf-blk sec', outP < 1 ? 1 : 0));
        out.push(T(536, 132, 'm, ℓ', 'fxf-t', 'start', 1 - outP));
        const sO = phase(p, .3, .4) * (1 - phase(p, .7, .8));
        out.push(slot(447, 164, `S${sub3(i)}${sub3(j)}`, 'fxf-blk on', sO), T(536, 184, 'score tile', 'fxf-t', 'start', sO));
      }
      const msg = !j ? 'Every row starts with O = 0, m = −∞ and ℓ = 0 in HBM.' : !i ? `K${sub3(j)} and V${sub3(j)} stay on chip while the SM visits all three query blocks.` : `Load Q${sub3(i)} with its O, m and ℓ; compute Q${sub3(i)}K${sub3(j)}ᵀ / √d; rescale and merge; write O${sub3(i)}, m and ℓ back. ${j === 3 ? `O${sub3(i)} now covers all three K/V blocks.` : `O${sub3(i)} covers ${j} of 3 K/V blocks.`}`;
      out.push(note(20, 262, msg, 74));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ fa-normalize
function normalizeFig(host) {
  const ln = ['0', 'ln 2', 'ln 4', 'ln 8'], base = 280, sc = 26, xs = [120, 196, 272, 348];
  const at = (h0, h1, h2, h3) => ({h0, h1, h2, h3});
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 330,
    title: 'Rescaling is not normalization',
    desc: 'Two divisions do two different jobs. Dividing by the largest weight (subtracting the largest score before exp) changes the scale but keeps the ratio 1 : 2 : 4 : 8. Only dividing by the sum makes probabilities that add up to one. The vertical axis stays fixed throughout.',
    controls: noControls,
    init: {...at(0, Math.log(2), Math.log(4), Math.log(8)), sum: 0, ref: 0, step: '0', kind: 'scores'},
    tau: {h0: .7, h1: .7, h2: .7, h3: .7, sum: .7, ref: .5},
    steps: [
      {caption: 'Scores 0, ln 2, ln 4, ln 8.', to: {...at(0, Math.log(2), Math.log(4), Math.log(8)), sum: 0, ref: 0, kind: 'scores'}},
      {caption: 'Exponentiate: weights 1, 2, 4, 8. Their sum is 15, not 1.', to: {...at(1, 2, 4, 8), sum: 15, kind: 'weights'}, hold: 3.8},
      {caption: 'Divide every weight by 8: the ratio stays 1 : 2 : 4 : 8.', to: {...at(1 / 8, 2 / 8, 4 / 8, 1), sum: 1.875, kind: 'rescaled'}, hold: 4},
      {caption: 'The rescaled weights sum to 1.875. Divide by this sum.', to: {...at(1 / 15, 2 / 15, 4 / 15, 8 / 15), sum: 1, kind: 'probabilities'}, hold: 4},
      {caption: 'Same as dividing the original weights by 15.', to: {ref: 1}, hold: 4.2}
    ],
    format: () => '',
    equation: k => ['s=[0,\\;\\ln 2,\\;\\ln 4,\\;\\ln 8]', 'e^{s}=[1,2,4,8],\\qquad \\textstyle\\sum=15', '\\htmlClass{fx-b}{e^{s_j-m}}=\\frac{e^{s_j}}{e^{\\ln 8}}=\\big[\\tfrac18,\\tfrac28,\\tfrac48,1\\big],\\qquad \\textstyle\\sum=1.875', '\\htmlClass{fx-a}{p_j}=\\frac{e^{s_j-m}}{1.875}=\\big[\\tfrac1{15},\\tfrac2{15},\\tfrac4{15},\\tfrac8{15}\\big]', '\\frac{e^{s_j}}{15}=\\big[\\tfrac1{15},\\tfrac2{15},\\tfrac4{15},\\tfrac8{15}\\big]=p_j'][k],
    readout: s => `${s.kind}\nsum   = ${f2(s.sum, 3)}\nratio = 1 : 2 : 4 : 8`,
    render: s => {
      const hs = [s.h0, s.h1, s.h2, s.h3], out = [], cls = s.kind === 'probabilities' ? 'fxf-bar' : s.kind === 'rescaled' ? 'fxf-bar sec' : 'fxf-bar mut';
      for (let v = 0; v <= 8; v += 2) out.push(seg([90, base - v * sc], [400, base - v * sc], 'fx-grid'), T(80, base - v * sc + 4, v, 'fx-tick', 'end'));
      out.push(seg([90, base], [410, base], 'fx-axis'));
      hs.forEach((h, j) => {
        out.push(R(xs[j], base - h * sc, 36, h * sc, cls), T(xs[j] + 18, base - h * sc - 7, f2(h, h < 1 ? 3 : 2).replace(/\.?0+$/, '') || '0', 'fxf-v', 'middle'));
        out.push(T(xs[j] + 18, base + 18, s.kind === 'scores' ? ln[j] : `w${j + 1}`, s.kind === 'scores' ? 'fxf-t' : 'fxf-i', 'middle'));
        if (s.ref > .01) out.push(seg([xs[j] - 6, base - (j === 3 ? 8 : 2 ** j) / 15 * sc], [xs[j] + 42, base - (j === 3 ? 8 : 2 ** j) / 15 * sc], 'fx-ref', op(s.ref)), R(xs[j], base - 2 ** j * sc, 36, 2 ** j * sc, 'fxf-ghost', s.ref * .8));
      });
      // sum panel
      out.push(R(450, 120, 160, 110, 'fxf-zone'), T(466, 146, 'Sum of the bars', 'fxf-h'), T(530, 190, s.kind === 'scores' ? '–' : f2(s.sum, 3).replace(/\.?0+$/, ''), 'fxf-big', 'middle'));
      out.push(T(530, 214, s.kind === 'probabilities' ? 'probabilities' : s.kind === 'scores' ? 'scores, not weights' : 'not probabilities', s.kind === 'probabilities' ? 'fxf-t fxf-a' : 'fxf-t', 'middle'));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ fa-online
function online(host) {
  const base = 230, sc = 150, xs = [60, 120, 210, 270];
  const A = tileA, B = tileB, O = outputRow(B.row)[0];
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 330,
    title: 'Rescale the past, then add the present',
    desc: `Block A has scores [0, ln 2] and values [10, 20]; block B has scores [ln 4, ln 8] and values [30, 40]. The kernel keeps only the row maximum m, the weight sum ℓ and the weighted-value sum u. The bars explain the rescaling; the kernel updates the totals, not a stored array of old weights. Dividing each block by its own sum would erase their relative importance. Dropout and masking are omitted.`,
    controls: noControls,
    init: {a: 0, aS: 1, b: 0, bAdd: 0, l: 0, u: 0, m: '−∞', mult: 0, out: 0},
    tau: {a: .6, aS: .8, b: .6, bAdd: .5, l: .7, u: .7, mult: .4, out: .5},
    steps: [
      {caption: 'Block A: weights e^(s − ln 2) = 0.5 and 1.', to: {a: 1, aS: 1, b: 0, bAdd: 0, l: 0, u: 0, m: '−∞', mult: 0, out: 0}},
      {caption: 'Keep only the summary: m = ln 2, ℓ = 1.5, u = 25.', to: {l: A.row.l, u: A.row.u[0], m: 'ln 2'}},
      {caption: 'Block B arrives with a larger maximum, ln 8. Do not add it yet.', to: {b: 1}, hold: 3.8},
      {caption: 'Old weights shrink by e^(ln 2 − ln 8) = 1/4, so ℓ becomes 0.375.', to: {aS: B.alpha, mult: 1, l: B.old.l, m: 'ln 8'}, hold: 4},
      {caption: 'The numerator shrinks by the same factor: u becomes 6.25.', to: {u: B.old.u[0]}},
      {caption: 'Add B on the same scale: ℓ = 1.875, u = 61.25.', to: {bAdd: 1, mult: 0, l: B.row.l, u: B.row.u[0]}, hold: 4},
      {caption: `Divide once: O = u / ℓ ≈ ${f2(O, 4)}.`, to: {out: 1}, hold: 4.2}
    ],
    format: () => '',
    equation: k => ['e^{s_j-\\ln 2}=[0.5,\\;1]', '\\ell=0.5+1=1.5,\\qquad u=0.5\\cdot10+1\\cdot20=25', 'm\'=\\max(\\ln 2,\\;\\ln 8)=\\ln 8', '\\alpha=e^{m-m\'}=\\tfrac14,\\qquad \\htmlClass{fx-b}{\\alpha\\ell}=0.375', '\\htmlClass{fx-b}{\\alpha u}=6.25', '\\ell\'=0.375+\\htmlClass{fx-a}{1.5}=1.875,\\qquad u\'=6.25+\\htmlClass{fx-a}{0.5\\cdot30+1\\cdot40}=61.25', `O=\\frac{u}{\\ell}=\\frac{61.25}{1.875}\\approx ${f2(O, 4)}`][k],
    readout: () => '',
    render: s => {
      const out = [], aw = [A.weights[0], A.weights[1]].map(w => w * s.a * s.aS), bw = B.weights.map(w => w * s.b);
      for (let v = 0; v <= 1.0001; v += .25) out.push(seg([40, base - v * sc], [320, base - v * sc], 'fx-grid'), T(32, base - v * sc + 4, f2(v, 2).replace(/\.?0+$/, '') || '0', 'fx-tick', 'end'));
      out.push(seg([40, base], [330, base], 'fx-axis'));
      out.push(T(105, base + 40, 'block A', 'fxf-t', 'middle'), T(255, base + 40, 'block B', 'fxf-t', 'middle'));
      aw.forEach((h, j) => out.push(R(xs[j], base - h * sc, 30, h * sc, s.mult > .5 || s.aS < .9 ? 'fxf-bar sec' : 'fxf-bar'), T(xs[j] + 15, base + 18, `V=${[10, 20][j]}`, 'fxf-t', 'middle', s.a), T(xs[j] + 15, base - h * sc - 7, f2(h, 3).replace(/\.?0+$/, ''), 'fxf-v', 'middle', s.a)));
      bw.forEach((h, j) => out.push(s.bAdd > .5 ? R(xs[j + 2], base - h * sc, 30, h * sc, 'fxf-bar') : R(xs[j + 2], base - h * sc, 30, h * sc, 'fxf-ghost', s.b), T(xs[j + 2] + 15, base + 18, `V=${[30, 40][j]}`, 'fxf-t', 'middle', s.b), T(xs[j + 2] + 15, base - h * sc - 7, f2(h, 3).replace(/\.?0+$/, ''), 'fxf-v', 'middle', s.b)));
      out.push(T(105, 60, '× 1/4', 'fxf-big fxf-b', 'middle', s.mult));
      // running summary
      const px = 380;
      out.push(R(px, 40, 240, 230, 'fxf-zone'), T(px + 14, 62, 'Row summary', 'fxf-h'));
      [['m', s.m, 100], ['ℓ', f2(s.l, 3), 145], ['u', f2(s.u, 2), 190]].forEach(([n, v, y]) => out.push(T(px + 24, y, n, 'fxf-i'), T(px + 60, y, v, 'fxf-big')));
      out.push(seg([px + 14, 214], [px + 226, 214], 'fx-cell'), T(px + 24, 248, 'O = u / ℓ', 'fxf-i', 'start', s.out), T(px + 216, 248, f2(O, 4), 'fxf-big fxf-a', 'end', s.out));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ fa-recompute
function recompute(host) {
  const P4 = [1, 2, 4, 8].map(w => w / 15);
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 410,
    title: 'Standard attention vs FlashAttention: backward',
    desc: 'Two implementations, not two FlashAttention settings. One query row with four keys; only the first two entries are followed. Q = 1, K₁:₂ = [0, ln 2], d = 1; the saved statistics m = ln 8 and ℓ = 1.875 describe all four keys, so normalizing just this tile ([1/3, 2/3]) would be wrong. The upstream gradient g = 15 is illustrative, displayed decimals are rounded, and this is not the full backward calculation. Both use only a small probability tile on chip; neither keeps the full matrix cached in SRAM.',
    controls: noControls,
    init: {step: '0', k: 0, rd: 0, sc: 0, w: 0, p: 0, wrong: 0, use: 0, rel: 0, ph: 0, phT: '0'},
    tau: {ph: .4, rd: .6, sc: .5, w: .5, p: .5, wrong: .4, use: .5, rel: .6},
    steps: counted([
      {caption: 'Forward is done. Standard saved the full P; FlashAttention saved only m and ℓ.', to: {step: '0', rd: 0, sc: 0, w: 0, p: 0, wrong: 0, use: 0, rel: 0}, hold: 3.8},
      {caption: 'Standard reads its saved P tile. FlashAttention loads Q, K and the row statistics.', to: {step: '1', rd: 1}},
      {caption: 'FlashAttention recomputes the scores: QK / √d = [0, ln 2].', to: {step: '2', sc: 1}},
      {caption: 'Stable weights from the saved full-row maximum: e^(s − ln 8) = [1/8, 2/8].', to: {step: '3', w: 1}, hold: 3.8},
      {caption: 'Divide by the saved full-row ℓ = 1.875: the same [1/15, 2/15].', to: {step: '4', p: 1, wrong: 1}, hold: 4.2},
      {caption: 'Both use the tile: g = 15 gives value-gradient contributions 1 and 2.', to: {step: '5', wrong: 0, use: 1}, hold: 3.8},
      {caption: 'Release the tile. Only Standard keeps a full probability matrix in HBM.', to: {step: '6', rel: 1}, hold: 4}
    ]),
    format: () => '',
    equation: k => ['m=\\ln 8,\\qquad \\ell=1.875', 'Q=1,\\quad K_{1:2}=[0,\\;\\ln 2],\\quad d=1', 's=\\frac{QK_{1:2}}{\\sqrt d}=[0,\\;\\ln 2]', 'e^{s-m}=\\big[\\tfrac18,\\tfrac28\\big]', 'P_{1:2}=\\frac{e^{s-m}}{\\ell}=\\big[\\tfrac1{15},\\tfrac2{15}\\big]\\neq\\big[\\tfrac13,\\tfrac23\\big]', 'g\\,P_{1:2}=15\\times\\big[\\tfrac1{15},\\tfrac2{15}\\big]=[1,\\;2]', '\\text{recompute}\\rightarrow\\text{use}\\rightarrow\\text{discard}'][k],
    readout: s => `P₁:₂ ≈ [${f2(P4[0], 3)}, ${f2(P4[1], 3)}]\nfull P in HBM: Standard only`,
    render: s => {
      const out = [], pr = ease(prog(s)), lane = (y, name, full) => {
        out.push(T(20, y - 8, name, 'fxf-h'));
        out.push(R(20, y, 250, 120, 'fxf-zone'), T(32, y + 20, 'HBM', 'fxf-t'));
        out.push(R(330, y, 290, 120, 'fxf-zone'), T(342, y + 20, 'on chip', 'fxf-t'));
        out.push(seg([270, y + 60], [330, y + 60], 'fxf-link'));
      };
      const cells = (x, y, vals, cls, o = 1, w = 44, lab = v => f2(v, 3)) => o <= .01 ? '' : `<g${op(o)}>` + vals.map((v, i) => R(x + i * (w + 4), y, w, 26, cls) + T(x + i * (w + 4) + w / 2, y + 18, typeof v === 'string' ? v : lab(v), 'fxf-v', 'middle')).join('') + '</g>';
      // Standard lane
      const y1 = 40;
      lane(y1, 'Standard attention', true);
      out.push(T(32, y1 + 46, 'full P, saved in forward', 'fxf-t', 'start'));
      out.push(cells(32, y1 + 56, P4, 'fxf-blk', 1, 50));
      out.push(R(32, y1 + 56, 102, 26, 'fxf-blk on', s.rd * (1 - s.rel) * .9));
      const st = s.step === '1' ? pr : s.rd;
      if (s.rd > .01) out.push(cells(lerp(32, 360, st), lerp(y1 + 56, y1 + 36, st), P4.slice(0, 2), 'fxf-blk on', 1 - s.rel, 50));
      out.push(T(360, y1 + 84, 'read from HBM', 'fxf-t', 'start', s.rd * (1 - s.rel)));
      out.push(T(470, y1 + 102, '→ [1, 2]', 'fxf-v fxf-b', 'start', s.use * (1 - s.rel * .4)));
      out.push(T(360, y1 + 102, 'tile released', 'fxf-t', 'start', s.rel));
      // FlashAttention lane
      const y2 = 220;
      lane(y2, 'FlashAttention', false);
      out.push(T(32, y2 + 46, 'Q, K and row statistics', 'fxf-t'), T(32, y2 + 76, 'm = ln 8,  ℓ = 1.875', 'fxf-i', 'start', 1, ' xml:space="preserve"'), R(32, y2 + 86, 202, 22, 'fxf-ghost', .9), T(133, y2 + 101, 'no full P', 'fxf-t', 'middle'));
      const fy = y2 + 36;
      out.push(cells(342, fy, ['0', 'ln 2'], 'fxf-blk', s.sc * (1 - s.w) * (1 - s.rel), 50), T(452, fy + 18, 'scores', 'fxf-t', 'start', s.sc * (1 - s.w) * (1 - s.rel)));
      out.push(cells(342, fy, ['1/8', '2/8'], 'fxf-blk sec', s.w * (1 - s.p) * (1 - s.rel), 50), T(452, fy + 18, 'e^(s − m)', 'fxf-t', 'start', s.w * (1 - s.p) * (1 - s.rel)));
      out.push(cells(342, fy, P4.slice(0, 2), 'fxf-blk on', s.p * (1 - s.rel), 50), T(452, fy + 18, '÷ ℓ, rebuilt', 'fxf-t', 'start', s.p * (1 - s.rel)));
      out.push(T(342, fy + 50, 'tile-only softmax would give [1/3, 2/3]', 'fxf-t', 'start', s.wrong));
      out.push(T(470, fy + 66, '→ [1, 2]', 'fxf-v fxf-b', 'start', s.use * (1 - s.rel * .4)));
      out.push(T(342, fy + 66, 'tile discarded', 'fxf-t', 'start', s.rel));
      if (s.step === '1') out.push(packet(lerp(150, 400, pr), y2 + 60, 'Q, K, m, ℓ', false, 1 - phase(pr, .85, 1)));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ fa-benchmark
function benchmark(host) {
  const metrics = [
    ['Arithmetic', 'GFLOPs', 80, [66.6, 75.2], 'FlashAttention does more arithmetic here, not less.'],
    ['HBM traffic', 'GB', 50, [40.3, 4.4], 'This counts bytes transferred to and from HBM, not peak memory allocated.'],
    ['Attention time', 'ms', 50, [41.7, 7.3], 'Less HBM traffic more than offsets the extra arithmetic in this attention run.'],
    ['Whole training', 'days', 10, [9.5, 4.7, 2.7], 'End-to-end training times, not attention kernel speedups. All three runs report validation perplexity 18.2.']
  ];
  const caps = ['Arithmetic: FlashAttention does more, not less.', 'HBM traffic: about nine times less.', 'Attention time: the traffic cut wins.', 'Whole training: end-to-end, three systems.'];
  const bars = mi => {const d = metrics[mi][3], m = metrics[mi][2];return {b0: d[0] / m, b1: d[1] / m, b2: (d[2] ?? 0) / m, r3: d.length > 2 ? 1 : 0};};
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 300,
    title: 'What did the paper measure?',
    desc: 'Reported measurements from the FlashAttention paper, not benchmarks run by this page. Arithmetic, HBM traffic and attention time: Figure 2, GPT-2 medium on A100, forward + backward, sequence 1024, head dimension 64, 16 heads, batch 64. Whole training: Table 2, GPT-2 small on eight A100s, against Hugging Face and Megatron-LM. Traffic in GB is not peak allocated memory, and these results do not promise a universal speedup over modern kernels.',
    controls: choice('metric', 'Metric', metrics.map((m, i) => [String(i), m[0]])),
    init: {metric: '0', ...bars(0)},
    tau: {b0: .7, b1: .7, b2: .7, r3: .5},
    onInput: (t, n, v) => {if (n === 'metric') Object.assign(t, bars(+v));},
    steps: metrics.flatMap((m, i) => {const b = bars(i), base = m[3].length > 2;return [
      {caption: `${m[0]} (${m[1]}): what the paper reported.`, to: {metric: String(i), b0: 0, b1: 0, b2: 0, r3: b.r3}, hold: 1.6},
      {caption: base ? 'Hugging Face and Megatron-LM first.' : 'Standard attention first.', to: base ? {b0: b.b0, b1: b.b1} : {b0: b.b0}, hold: 2.4},
      {caption: caps[i], to: base ? {b2: b.b2} : {b1: b.b1}, hold: 4.2}];}),
    format: () => '',
    equation: (k, t) => {const [, u, , d] = metrics[+t.metric];return d.length > 2 ? `${d[0]}\\;\\text{d}\\;\\rightarrow\\;${d[1]}\\;\\text{d}\\;\\rightarrow\\;\\htmlClass{fx-a}{${d[2]}\\;\\text{d}}` : `\\frac{\\htmlClass{fx-a}{${d[1]}}}{${d[0]}}\\approx ${f2(d[1] / d[0], 2)}\\times\\quad\\text{(${u})}`;},
    readout: s => {const [, u, , d] = metrics[+s.metric];return d.length > 2 ? `speedup vs HF  ${f2(d[0] / d[2], 1)}×\nvs Megatron   ${f2(d[1] / d[2], 1)}×` : `standard  ${d[0]} ${u}\nflash     ${d[1]} ${u}`;},
    render: s => {
      const mi = +s.metric, [title, unit, max, data, msg] = metrics[mi], training = data.length > 2, out = [];
      const names = training ? ['Hugging Face', 'Megatron-LM', 'FlashAttention'] : ['Standard attention', 'FlashAttention'];
      const x0 = 160, span = 430, lens = [s.b0, s.b1, s.b2];
      out.push(T(20, 26, `${title} (${unit})`, 'fxf-h'));
      for (let f = 0; f <= 1.0001; f += .25) out.push(seg([x0 + span * f, 40], [x0 + span * f, 190], 'fx-grid'), T(x0 + span * f, 208, f2(max * f, 1).replace(/\.0$/, ''), 'fx-tick', 'middle'));
      out.push(seg([x0, 190], [x0 + span, 190], 'fx-axis'));
      [0, 1, 2].forEach(j => {
        const o = j < 2 ? 1 : s.r3, y = 52 + j * 44, isFa = j === (training ? 2 : 1);
        if (o <= .01) return;
        out.push(T(20, y + 15, names[Math.min(j, names.length - 1)] ?? '', 'fxf-t', 'start', o));
        out.push(R(x0, y + 2, lens[j] * span, 18, isFa ? 'fxf-bar' : 'fxf-bar mut', o), T(x0 + lens[j] * span + 8, y + 16, data[j] !== undefined ? `${data[j]}` : '', 'fxf-v', 'start', o));
      });
      out.push(note(20, 240, msg, 70));
      return out.join('');
    }
  });
}

register('fa-hardware', hardware);
register('fa-traffic', traffic);
register('fa-original-loop', originalLoop);
register('fa-normalize', normalizeFig);
register('fa-online', online);
register('fa-recompute', recompute);
register('fa-benchmark', benchmark);
