// vLLM CPU offloading figures: weights, concurrent requests, KV timeline, transfer time.
// Visual language: skills/conversation-to-blog/references/visual-design.md. Simplified, illustrative numbers.
const {register, figure, tex, f2, pad, seg, lab, op, lerp, slider, choice} = globalThis.FX;

if (!document.getElementById('fx-vllm-style')) {
  const st = document.createElement('style');st.id = 'fx-vllm-style';
  st.textContent = `.fx .vb-cap{fill:var(--muted);fill-opacity:.04;stroke:var(--muted);stroke-width:1}
.fx .vb-a{fill:var(--accent);fill-opacity:.16;stroke:var(--accent);stroke-width:1}
.fx .vb-b{fill:var(--viz-secondary);fill-opacity:.16;stroke:var(--viz-secondary);stroke-width:1}
.fx .vb-w{fill:var(--text);fill-opacity:.06;stroke:var(--text);stroke-opacity:.55;stroke-width:1}
.fx .vb-hot{fill-opacity:.34;stroke-width:1.6}
.fx .vb-over{fill:none;stroke:var(--text);stroke-opacity:.6;stroke-width:1;stroke-dasharray:4 3}
.fx .vb-t{font:12.5px var(--serif,Georgia,serif);fill:var(--text);text-anchor:middle}
.fx .vb-name{font:500 12.5px var(--ui,Arial,sans-serif);fill:var(--text)}
.fx .vb-sub{font:12px var(--serif,Georgia,serif);fill:var(--muted)}
.fx .vb-mid{text-anchor:middle}
.fx .vb-arrow line{stroke:var(--accent);stroke-width:1.4;stroke-linecap:round}.fx .vb-arrow path{fill:var(--accent)}
.fx .fx-controls:empty{display:none}`;
  document.head.appendChild(st);
}

const X0 = 170, XW = 440, BH = 34;
const n2 = x => String(Number((+x).toFixed(2)));
const rect = (x, y, w, h, cls, extra = '') => w > .2 ? `<rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5"${extra}/>` : '';
// Thin per-GB cell lines inside a block
function cells(x, y, w, h, s, step = 1) {let g = '';for (let gx = x + s * step; gx < x + w - .5; gx += s * step) g += seg([gx, y], [gx, y + h], 'fx-cell');return g;}
// A memory row: name, usage text, capacity frame with GB cells.
function row(y, s, cap, name, sub) {
  return lab([20, y + 14], name, 'vb-name') + lab([20, y + 30], sub, 'vb-sub') + rect(X0, y, cap * s, BH, 'vb-cap') + cells(X0, y, cap * s, BH, s);
}
function block(x, y, w, cls, label, extra = '') {
  return `<g${extra}>` + rect(x, y, w, BH, cls) + (w > 22 ? lab([x + w / 2, y + BH / 2 + 4.5], label, 'vb-t') : '') + '</g>';
}
function axis(y, s, max, stepV, unit) {
  let g = seg([X0, y], [X0 + max * s, y], 'fx-axis');
  for (let v = 0; v <= max + 1e-9; v += stepV) g += seg([X0 + v * s, y], [X0 + v * s, y + 4], 'fx-axis') + lab([X0 + v * s, y + 18], v + (v >= max - 1e-9 ? ' ' + unit : ''), 'fx-tick vb-mid');
  return g;
}
function arrow(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);if (L < 4) return '';
  const d = [dx / L, dy / L], q = [-d[1], d[0]], base = [b[0] - 8 * d[0], b[1] - 8 * d[1]];
  return `<g class="vb-arrow">${seg(a, base, '')}<path d="M${b[0]},${b[1]}L${base[0] + 3.6 * q[0]},${base[1] + 3.6 * q[1]}L${base[0] - 3.6 * q[0]},${base[1] - 3.6 * q[1]}Z"/></g>`;
}

// ------------------------------------------------------------------ weights
function weights(host) {
  const s = XW / 40, gy = 120, cy = 230;
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 330, readoutTop: true,
    title: '30 GB of weights, 24 GB of VRAM',
    desc: 'Simplified example: six layers of 5 GB. L1–L4 stay in GPU VRAM, L5–L6 are kept in CPU RAM. Main computation stays on the GPU; host-resident layers are accessed over the interconnect, and every new token repeats that access pattern. Both rows use the same 0–40 GB scale.',
    controls: choice('mode', 'Placement', [['0', 'Before offloading'], ['1', 'After offloading']]) + slider('layer', 'Forward pass: layer', 1, 6, 1, 1),
    init: {off: 0, over: 0, cur: 0, curOn: 0, mode: '0', layer: 1},
    tau: {off: .7, cur: .45, over: .4, curOn: .3},
    onInput: (t, n, v) => {if (n === 'mode') t.off = +v;if (n === 'layer') {t.off = 1;t.mode = '1';t.cur = v - .5;t.curOn = 1;}},
    steps: [
      {caption: 'Six layers of 5 GB each: 30 GB of weights.', to: {off: 0, over: 0, cur: .5, curOn: 0, mode: '0', layer: 1}},
      {caption: 'The GPU has 24 GB: 30 − 24 = 6 GB do not fit.', to: {over: 1}},
      {caption: 'Keep L5 and L6 in CPU RAM: 20 GB on the GPU, 10 GB on the CPU.', to: {off: 1, over: 0, mode: '1'}, hold: 3.8},
      {caption: 'Forward pass: L1–L4 read GPU-resident weights.', to: {curOn: 1, cur: 3.5, layer: 4}, hold: 3.8},
      {caption: 'L5 and L6: 5 GB each comes over the interconnect. The GPU still computes.', to: {cur: 5.5, layer: 6}, hold: 4},
      {caption: 'The next token repeats the same access pattern.', to: {cur: 11.5, layer: 6}, hold: 4.5}
    ],
    equation: (k, t) => t.off > .5 ? '20\\text{ GB GPU}+10\\text{ GB CPU}=30\\text{ GB weights},\\quad 24-20=4\\text{ GB headroom}' : '30\\text{ GB}-24\\text{ GB}=\\htmlClass{fx-a}{6\\text{ GB}}\\text{ beyond GPU capacity}',
    readout: st => {const after = st.off > .5, L = Math.floor(st.cur % 6) + 1;return `GPU  ${after ? 20 : 24} / 24 GB\nCPU  ${after ? 10 : 0} GB\n${st.curOn > .5 ? `layer L${L}: ${L <= 4 ? 'GPU read' : 'host fetch'}` : after ? 'headroom 4 GB' : 'overflow 6 GB'}`;},
    render: st => {
      const out = [], after = st.off > .5;
      out.push(row(gy, s, 24, 'GPU VRAM', after ? '20 GB used / 24 GB' : '30 GB needed / 24 GB'));
      out.push(`<g${op(Math.max(st.off, .35))}>` + row(cy, s, 40, 'CPU RAM', after ? '10 GB weights' : 'not used') + '</g>');
      out.push(axis(cy + BH + 14, s, 40, 10, 'GB'));
      const L = Math.floor(st.cur % 6), on = st.curOn;
      for (let i = 0; i < 6; i++) {
        const host = i >= 4, f = host ? st.off : 0;
        const x = lerp(X0 + i * 5 * s, X0 + (i - 4) * 5 * s, f), y = lerp(gy, cy, f);
        const hot = on > .5 && i === L, cls = hot ? 'vb-a vb-hot' : 'vb-w';
        out.push(block(x + .8, y, 5 * s - 1.6, cls, 'L' + (i + 1)));
        if (hot && host && f > .9) out.push(arrow([x + 2.5 * s, cy - 4], [X0 + 22 * s, gy + BH + 6]) + lab([X0 + 24 * s, (gy + cy + BH) / 2 + 4], '5 GB over the interconnect', 'fx-tick'));
      }
      if (st.over > .01) out.push(`<g${op(st.over)}>` + rect(X0 + 24 * s, gy - 6, 6 * s, BH + 12, 'vb-over') + lab([X0 + 27 * s, gy - 12], '6 GB beyond capacity', 'fx-tick vb-mid') + '</g>');
      out.push(seg([X0 + 24 * s, gy - 8], [X0 + 24 * s, gy + BH + 8], 'fx-axis'));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ users
function users(host) {
  const s = XW / 24, y = 140;
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 250, readoutTop: true,
    title: 'Fixed weights, growing KV state',
    desc: 'Example: 14 GB of weights and 2 GB of KV state per request. Other allocations are omitted. One request uses 16 GB; five use 24 GB.',
    controls: slider('n', 'Concurrent requests', 1, 5, 1, 1),
    init: {n: 1, w: 0},
    tau: {n: .5, w: .5},
    steps: [
      {caption: 'The weights take 14 GB, whatever the number of requests.', to: {n: 0, w: 1}},
      {caption: 'One request adds 2 GB of KV state: 16 GB in use.', to: {n: 1}},
      {caption: 'Each new request brings its own 2 GB.', to: {n: 3}},
      {caption: 'Five requests: 14 + 5 × 2 = 24 GB. The GPU is full.', to: {n: 5}, hold: 4.2}
    ],
    equation: (k, t) => `14\\text{ GB}+${Math.round(t.n)}\\times\\htmlClass{fx-a}{2\\text{ GB}}=${14 + 2 * Math.round(t.n)}\\text{ GB of }24\\text{ GB}`,
    readout: st => {const n = Math.round(st.n);return `requests ${n}\nweights  14 GB\nKV       ${2 * n} GB\nfree     ${24 - 14 - 2 * n} GB`;},
    render: st => {
      const n = Math.round(st.n), out = [row(y, s, 24, 'GPU VRAM', `${14 + 2 * n} GB used / 24 GB`)];
      out.push(block(X0 + .8, y, 14 * s - 1.6, 'vb-w', 'weights 14 GB', op(Math.max(.15, st.w))));
      for (let i = 0; i < 5; i++) {
        const a = Math.max(0, Math.min(1, st.n - i));if (a < .01) continue;
        const x = X0 + (14 + 2 * i) * s;
        out.push(block(x + .8, y - (1 - a) * 26, 2 * s - 1.6, i % 2 ? 'vb-b' : 'vb-a', String(i + 1), op(a)));
      }
      out.push(axis(y + BH + 14, s, 24, 4, 'GB'));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ timeline
function timeline(host) {
  const s = XW / 40, gy = 120, cy = 220, cpu = 32 * 2 ** 30 / 1e9;
  const gx = X0, aX = X0, bX = X0 + 6 * s;
  const traffic = ['', 'GPU → CPU: 6 GB stored', '', 'GPU → CPU: 8 GB stored', '', 'CPU → GPU: 6 GB restored'];
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 320, readoutTop: true,
    title: 'Same bytes, same length',
    desc: 'Simplified snapshots on one 0–40 GB scale. GPU: 10 GB of KV space. CPU: 32 GiB ≈ 34.36 GB. Storing is a copy, not an immediate removal from VRAM; a finished request\'s GPU blocks are reclaimed later. A GPU miss that hits in CPU RAM restores the matched prefix instead of recomputing it.',
    controls: '',
    init: {gA: 0, cA: 0, gB: 0, cB: 0, hit: 0, up: 0, k: 0},
    tau: {gA: .45, cA: .8, gB: .45, cB: .8, up: .8, hit: .3},
    steps: [
      {caption: 'A arrives and is computed on the GPU: 6 GB of KV state.', to: {gA: 1, cA: 0, gB: 0, cB: 0, hit: 0, up: 0, k: 0}},
      {caption: 'Store A: the same 6 GB is copied to CPU RAM. A stays in VRAM.', to: {cA: 1, k: 1}, hold: 3.8},
      {caption: 'A finishes. Its GPU blocks are reclaimed for B (8 GB).', to: {gA: 0, gB: 1, k: 2}},
      {caption: 'Store B: the CPU now keeps A + B = 14 GB.', to: {cB: 1, k: 3}, hold: 3.8},
      {caption: 'B finishes. A returns: a GPU miss, but a CPU hit.', to: {gB: 0, hit: 1, k: 4}},
      {caption: 'Restore 6 GB from CPU RAM instead of recomputing the prefix.', to: {up: 1, k: 5}, hold: 4.5}
    ],
    equation: (k) => traffic[k] ? `\\text{${traffic[k].replace('→', '}\\rightarrow\\text{')}}` : k === 4 ? '\\text{GPU miss},\\quad\\htmlClass{fx-a}{\\text{CPU hit}}' : '\\text{no transfer}',
    readout: st => {const g = 6 * Math.round(Math.max(st.gA, st.up)) + 8 * Math.round(st.gB), c = 6 * Math.round(st.cA) + 8 * Math.round(st.cB);return `GPU KV  ${g} / 10 GB\nCPU     ${c} / ${n2(cpu)} GB\n${traffic[st.k] || ' '}`;},
    render: st => {
      const out = [];
      const g = 6 * Math.round(Math.max(st.gA, st.up)) + 8 * Math.round(st.gB), c = 6 * Math.round(st.cA) + 8 * Math.round(st.cB);
      out.push(row(gy, s, 10, 'GPU KV allocation', `${g} GB used / 10 GB`));
      out.push(row(cy, s, cpu, 'CPU offloading buffer', `${c} GB used / ${n2(cpu)} GB`));
      out.push(axis(cy + BH + 14, s, 40, 10, 'GB'));
      out.push(block(gx + .8, gy, 6 * s - 1.6, 'vb-a', 'A 6 GB', op(st.gA)));
      out.push(block(gx + .8, gy, 8 * s - 1.6, 'vb-b', 'B 8 GB', op(st.gB)));
      if (st.cA > .01) out.push(block(aX + .8, lerp(gy, cy, st.cA), 6 * s - 1.6, 'vb-a' + (st.hit > .5 ? ' vb-hot' : ''), 'A 6 GB', op(Math.min(1, st.cA * 4))));
      if (st.cB > .01) out.push(block(bX + .8, lerp(gy, cy, st.cB), 8 * s - 1.6, 'vb-b', 'B 8 GB', op(Math.min(1, st.cB * 4))));
      if (st.up > .01) out.push(block(aX + .8, lerp(cy, gy, st.up), 6 * s - 1.6, 'vb-a vb-hot', 'A 6 GB', op(Math.min(1, st.up * 4))));
      return out.join('');
    }
  });
}

// ------------------------------------------------------------------ transfer
function transfer(host) {
  const LOCAL = 3350, TMAX = 2500, s = XW / TMAX, cs = XW / 40;
  const links = {16: 'PCIe 3.0 x16', 32: 'PCIe 4.0 x16', 64: 'PCIe 5.0 x16'};
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 345, readoutTop: true,
    title: 'Try a different data size',
    desc: 'Time = data size ÷ bandwidth. No computation or overhead included. Local GPU read at 3,350 GB/s; CPU–GPU transfer at the selected PCIe x16 link bandwidth. 10 GB / 3,350 GB/s ≈ 3 ms; 10 GB / 32 GB/s ≈ 313 ms.',
    controls: slider('size', 'Data to read or transfer (GB)', 1, 40, 1, 10) + choice('link', 'CPU–GPU link', [['32', 'PCIe 4.0 x16: 32 GB/s'], ['16', 'PCIe 3.0 x16: 16 GB/s'], ['64', 'PCIe 5.0 x16: 64 GB/s']]),
    init: {size: 10, bw: 32, link: '32', pg: 0, ph: 0},
    tau: {size: .6, bw: .6, pg: .5, ph: .9},
    format: (n, v) => n === 'size' ? `${v} GB` : v,
    onInput: (t, n, v) => {if (n === 'link') t.bw = +v;t.pg = 1;t.ph = 1;},
    steps: [
      {caption: 'The same 10 GB, read from two places.', to: {size: 10, bw: 32, link: '32', pg: 0, ph: 0}},
      {caption: 'Local GPU read at 3,350 GB/s: about 3 ms.', to: {pg: 1}},
      {caption: 'Over PCIe 4.0 x16 at 32 GB/s: about 313 ms.', to: {ph: 1}, hold: 4},
      {caption: '40 GB: the transfer time grows in proportion to the size.', to: {size: 40}, hold: 4},
      {caption: 'A PCIe 5.0 link at 64 GB/s halves it, still far from a local read.', to: {bw: 64, link: '64'}, hold: 4.5}
    ],
    equation: (k, t) => {const sz = Math.round(t.size), bw = t.bw;return `t=\\frac{\\text{size}}{\\text{bandwidth}}:\\quad\\frac{${sz}\\text{ GB}}{3{,}350\\text{ GB/s}}=${f2(sz / LOCAL * 1000)}\\text{ ms},\\qquad\\htmlClass{fx-a}{\\frac{${sz}\\text{ GB}}{${bw}\\text{ GB/s}}=${f2(sz / bw * 1000)}\\text{ ms}}`;},
    readout: st => {const sz = Math.round(st.size), bw = Math.round(st.bw), g = sz / LOCAL * 1000, h = sz / bw * 1000;return `${pad('size', 6)}${sz} GB\n${pad('local', 6)}${f2(g)} ms\n${pad('link', 6)}${f2(h)} ms\n${f2(LOCAL / bw, 1)}× the local time`;},
    render: st => {
      const out = [], sz = st.size, g = sz / LOCAL * 1000, h = sz / st.bw * 1000, y0 = 160, y1 = 200, y2 = 262;
      // the data itself, one cell per GB
      out.push(lab([20, y0 - 16], 'data', 'vb-name') + lab([20, y0 + 2], `${Math.round(sz)} GB`, 'vb-sub'));
      out.push(rect(X0, y0 - 24, sz * cs, 22, 'vb-a') + cells(X0, y0 - 24, sz * cs, 22, cs));
      out.push(lab([20, y1 + 14], 'Local GPU read', 'vb-name') + lab([20, y1 + 30], '3,350 GB/s', 'vb-sub'));
      out.push(rect(X0, y1, XW, BH, 'vb-cap') + rect(X0, y1, Math.max(1.5, g * s) * st.pg, BH, 'vb-b vb-hot'));
      if (st.pg > .05) out.push(lab([X0 + g * s + 8, y1 + BH / 2 + 4], `${f2(g)} ms`, 'fx-tick', 0, 0, op(st.pg)));
      out.push(lab([20, y2 + 14], 'CPU–GPU transfer', 'vb-name') + lab([20, y2 + 30], `${links[Math.round(st.bw)] || 'PCIe x16'}, ${Math.round(st.bw)} GB/s`, 'vb-sub'));
      const hw = Math.min(XW, h * s) * st.ph;
      out.push(rect(X0, y2, XW, BH, 'vb-cap') + rect(X0, y2, hw, BH, 'vb-a vb-hot'));
      if (st.ph > .05) out.push(lab([Math.min(X0 + hw + 8, X0 + XW - 60), y2 + BH / 2 + 4], `${f2(h)} ms`, 'fx-tick', 0, 0, op(st.ph)));
      out.push(axis(y2 + BH + 14, s, TMAX, 500, 'ms'));
      return out.join('');
    }
  });
}

register('vllm-weights', weights);
register('vllm-users', users);
register('vllm-timeline', timeline);
register('vllm-transfer', transfer);
