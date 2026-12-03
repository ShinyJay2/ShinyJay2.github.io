// Reinforcement learning figures, part A: state value, Bellman contraction, DP sweeps, eligibility traces.
// Visual language: skills/conversation-to-blog/references/visual-design.md. Numbers are illustrative.
import {actionValues, policyValues, contraction, transition, gridValues, traces} from './rl-math.js';
const {register, figure, f2, pline, poly, seg, lab, dot, op, lerp, slider, choice} = globalThis.FX;

if (!document.getElementById('fxr-a-style')) {
  const st = document.createElement('style');
  st.id = 'fxr-a-style';
  st.textContent = `.fx .fxr-bar{fill:var(--accent);fill-opacity:.12;stroke:var(--accent);stroke-width:1}
.fx .fxr-bar2{fill:var(--viz-secondary);fill-opacity:.14;stroke:var(--viz-secondary);stroke-width:1}
.fx .fxr-seg{fill:var(--accent);stroke:var(--bg);stroke-width:1}
.fx .fxr-v{stroke:var(--viz-secondary);stroke-width:1.6}
.fx .fxr-adv{stroke:var(--muted);stroke-width:.9;stroke-dasharray:3 3}
.fx .fxr-val{font-family:var(--serif,Georgia,serif);font-size:13px;fill:var(--text)}
.fx .fxr-sm{font-family:var(--serif,Georgia,serif);font-size:12px;fill:var(--muted)}
.fx .fxr-mid{text-anchor:middle}.fx .fxr-end{text-anchor:end}
.fx .fxr-acc{fill:var(--accent)}.fx .fxr-sec{fill:var(--viz-secondary)}
.fx .fxr-cell{fill:none;stroke:var(--muted);stroke-width:.9;stroke-opacity:.6}
.fx .fxr-term{fill:var(--text);fill-opacity:.05;stroke:var(--muted);stroke-width:.9}
.fx .fxr-sel{fill:var(--accent);fill-opacity:.07;stroke:var(--accent);stroke-width:1.6}
.fx .fxr-new{fill:var(--accent);fill-opacity:.1}
.fx .fxr-arrow{stroke:var(--viz-secondary);stroke-width:1.4;fill:none;stroke-linecap:round}
.fx .fxr-head{fill:var(--viz-secondary)}
.fx .fxr-node{fill:var(--bg);stroke:var(--muted);stroke-width:1}
.fx .fxr-node-on{fill:var(--bg);stroke:var(--accent);stroke-width:1.8}
.fx .fxr-pulse{fill:var(--viz-secondary)}
.fx .fxr-rule{stroke:var(--line);stroke-width:.8}
.fx .fx-readout.fxr-left{left:0;right:auto}`;
  document.head.appendChild(st);
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fmt = (x, n = 3) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n);
const T = (x, y, t, cls = 'fxr-val', extra = '') => `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${extra}>${t}</text>`;
const rect = (x, y, w, h, cls, extra = '') => `<rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}"${extra}/>`;
function arrow(a, b, cls = 'fxr-arrow', head = 'fxr-head', extra = '') {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, d = [dx / L, dy / L], q = [-d[1], d[0]];
  return `<g${extra}>` + seg(a, b, cls) + poly([b, [b[0] - 8 * d[0] + 3.5 * q[0], b[1] - 8 * d[1] + 3.5 * q[1]], [b[0] - 8 * d[0] - 3.5 * q[0], b[1] - 8 * d[1] - 3.5 * q[1]]], head) + '</g>';
}
const left = host => host.querySelector('.fx-readout').classList.add('fxr-left');
const ACT = ['Up', 'Right', 'Down', 'Left'];

// Old widget rl-value: a policy turns action values into a state value.
function rlValue(host) {
  const x0 = 70, bw = 46, gap = 30, y0 = 262, sc = 42, sx = 430;
  const yv = v => y0 - v * sc;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 370,
    title: 'How a policy turns action values into a state value',
    desc: 'Q-values describe each possible first action and stay fixed at [2, 5, 1, 3]. The probability of Right is p; the remaining probability is shared equally by the other three actions. V is the policy-weighted sum of the Q-values, and the policy-weighted advantages always sum to zero. Q-values are held fixed for this one-state decision with fixed continuations; changing a policy throughout a general MDP also changes its Q-values.',
    controls: slider('p', 'Probability of Right', 0, 1, .01, .25),
    init: {p: .25, show: 0, stack: 0, vline: 0, adv: 0},
    tau: {p: .6, stack: .9, vline: .5, adv: .5},
    format: (n, v) => (+v).toFixed(2),
    onInput: t => {t.show = 1;t.stack = 1;t.vline = 1;t.adv = 1;},
    steps: [
      {caption: 'Four actions, each with a fixed Q-value.', to: {p: .25, show: 0, stack: 0, vline: 0, adv: 0}, hold: 2.8},
      {caption: 'The policy gives each action a probability.', to: {show: 1}, hold: 3},
      {caption: 'Each Q-value contributes π(a)·Q(a). Stack the contributions.', to: {stack: 1}, hold: 3.6},
      {caption: 'The stack is the state value V, the baseline.', to: {vline: 1}, hold: 3},
      {caption: 'Advantages are the gaps Q − V. Weighted by π they sum to zero.', to: {adv: 1}, hold: 3.6},
      {caption: 'Favor Right: V rises toward 5, though no Q-value moved.', to: {p: .85}, hold: 4},
      {caption: 'Avoid Right: V drops toward the mean of the other three.', to: {p: .05}, hold: 4}
    ],
    equation: () => 'V(s)=\\sum_a \\htmlClass{fx-a}{\\pi(a\\mid s)}\\,Q(s,a)',
    readout: s => {const {probabilities: pr, value: v, advantages: ad} = policyValues(s.p);return `p(Right) = ${fmt(s.p, 2)}\nV        = ${fmt(v)}\nΣ π·A    = ${fmt(pr.reduce((a, q, i) => a + q * ad[i], 0))}`;},
    render: s => {
      const {probabilities: pr, value: v} = policyValues(s.p), out = [];
      out.push(seg([x0 - 14, y0], [x0 + 4 * (bw + gap), y0], 'fx-axis'), seg([x0 - 14, y0], [x0 - 14, yv(5.5)], 'fx-axis'));
      for (const t of [0, 1, 2, 3, 4, 5]) out.push(T(x0 - 20, yv(t) + 4, t, 'fxr-sm fxr-end'), seg([x0 - 14, yv(t)], [x0 + 4 * (bw + gap), yv(t)], 'fx-grid'));
      actionValues.forEach((q, i) => {
        const x = x0 + i * (bw + gap);
        out.push(rect(x, yv(q), bw, q * sc, 'fxr-bar'), T(x + bw / 2, yv(q) - 6, q, 'fxr-val fxr-mid'), T(x + bw / 2, y0 + 17, ACT[i], 'fxr-sm fxr-mid'));
        out.push(T(x + bw / 2, y0 + 33, `π = ${fmt(pr[i], 2)}`, 'fxr-sm fxr-mid fxr-acc', op(s.show)));
        // the share of this bar that goes into V
        out.push(rect(x + 3, yv(q * pr[i]), bw - 6, q * pr[i] * sc, 'fxr-seg', ` fill-opacity="${(.5 * s.show * (1 - .6 * s.stack)).toFixed(3)}"`));
        if (s.adv > .01) {const xm = x + bw / 2;out.push(`<g${op(s.adv)}>` + seg([xm, yv(v)], [xm, yv(q)], 'fxr-adv') + T(Math.abs(q - v) * sc < 16 ? x + bw + 4 : xm + 5, Math.abs(q - v) * sc < 16 ? Math.min(yv(v), yv(q)) - 4 : (yv(v) + yv(q)) / 2 + 4, `${q - v >= 0 ? '+' : '−'}${fmt(Math.abs(q - v), 2)}`, 'fxr-sm') + '</g>');}
      });
      // stacked column: π(a)Q(a) pieces travel from the bars into one column
      let acc = 0;
      actionValues.forEach((q, i) => {
        const h = q * pr[i], xb = x0 + i * (bw + gap) + 3, x = lerp(xb, sx, s.stack), yb = yv(h), y = lerp(yb, yv(acc + h), s.stack);
        if (s.stack > .01) out.push(rect(x, y, lerp(bw - 6, 40, s.stack), h * sc, 'fxr-seg', ` fill-opacity="${(.15 + .13 * i).toFixed(2)}"${op(s.stack * s.show)}`));
        if (s.stack > .6 && h * sc > 13) out.push(T(sx + 46, yv(acc + h / 2) + 4, `${ACT[i]} ${fmt(h, 2)}`, 'fxr-sm', op((s.stack - .6) / .4)));
        acc += h;
      });
      if (s.stack > .3) out.push(T(sx + 20, y0 + 17, 'Σ π·Q', 'fxr-sm fxr-mid', op(s.stack)));
      if (s.vline > .01) out.push(`<g${op(s.vline)}>` + seg([x0 - 14, yv(v)], [sx + 110, yv(v)], 'fxr-v') + T(sx + 46, yv(v) - 7, `V = ${fmt(v, 2)}`, 'fxr-val fxr-sec') + '</g>');
      return out.join('');
    }
  });
}

// Old widget rl-bellman: repeated backups forget the initial guess.
function rlBellman(host) {
  const px = 60, pw = 300, py = 40, ph = 220, nx = 420, nw = 150;
  const X = k => px + k / 20 * pw, Y = d => py + ph - d / 10 * ph, N = v => nx + v / 10 * nw;
  const at = (h, k) => {const i = Math.min(19, Math.floor(k)), f = k - i, a = h[i], b = h[i + 1];return {distance: lerp(a.distance, b.distance, f), bound: lerp(a.bound, b.bound, f), a: a.a.map((v, j) => lerp(v, b.a[j], f)), b: a.b.map((v, j) => lerp(v, b.b[j], f))};};
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 370,
    title: 'Why repeated Bellman backups forget the initial guess',
    desc: 'A can exit for reward 2 or move to B for reward 0. B can exit for reward 0 or loop with reward 1. The same optimality backup T(V)(A) = max(2, γV(B)), T(V)(B) = max(0, 1 + γV(B)) is applied to initial guesses [0, 0] and [10, 10]. The maximum can switch the preferred action, but the largest difference still obeys the γ-contraction bound 10γᵏ. This is a finite, discounted example.',
    controls: slider('gamma', 'Discount γ', 0, .95, .05, .8) + slider('k', 'Number of backups', 0, 20, 1, 0),
    init: {gamma: .8, k: 0},
    tau: {gamma: .6, k: .5},
    format: (n, v) => n === 'k' ? String(Math.round(v)) : (+v).toFixed(2),
    steps: [
      {caption: 'Two initial guesses for [V(A), V(B)]: all zeros and all tens.', to: {gamma: .8, k: 0}, hold: 3},
      {caption: 'Backup 1: both guesses pass through the same operator.', to: {k: 1}, hold: 2.6},
      {caption: 'Backup 2: the gap shrinks by at least a factor γ.', to: {k: 2}, hold: 2.6},
      {caption: 'Backups 3 and 4: the gap stays under the bound 10γᵏ.', to: {k: 4}, hold: 3},
      {caption: 'After 20 backups the two estimates nearly agree.', to: {k: 20}, hold: 4},
      {caption: 'With a smaller γ the contraction is faster.', to: {gamma: .5}, hold: 4},
      {caption: 'With γ near 1 it is slow, but the bound still holds.', to: {gamma: .95}, hold: 4}
    ],
    equation: (k, t) => `\\max_s\\lvert V_k(s)-V'_k(s)\\rvert\\;\\le\\;\\htmlClass{fx-b}{10\\,\\gamma^{k}}`,
    readout: s => {const r = at(contraction(s.gamma, 20), s.k);return `k        = ${f2(s.k, 1)}\ngap      = ${fmt(r.distance)}\nbound    = ${fmt(r.bound)}`;},
    render: s => {
      const h = contraction(s.gamma, 20), r = at(h, s.k), out = [];
      for (let k = 0; k <= 20; k += 5) out.push(seg([X(k), py], [X(k), py + ph], 'fx-grid'), T(X(k), py + ph + 16, k, 'fxr-sm fxr-mid'));
      for (const d of [0, 5, 10]) out.push(seg([px, Y(d)], [px + pw, Y(d)], 'fx-grid'), T(px - 8, Y(d) + 4, d, 'fxr-sm fxr-end'));
      out.push(seg([px, py + ph], [px + pw, py + ph], 'fx-axis'), seg([px, py], [px, py + ph], 'fx-axis'), T(px + pw / 2, py + ph + 34, 'backup k', 'fx-lab fxr-mid'));
      out.push(pline(h.map(q => [X(q.k), Y(q.bound)]), 'fx-ref'));
      const ks = [];for (let k = 0; k <= s.k + 1e-9; k += .1) ks.push(k);ks.push(s.k);
      out.push(pline(ks.map(k => {const q = at(h, Math.min(20, k));return [X(k), Y(q.distance)];}), 'fx-curve'), dot([X(s.k), Y(r.distance)]));
      // number lines: the two estimates for each state move toward each other
      out.push(T(nx, py - 8, 'estimates', 'fxr-sm'));
      ['A', 'B'].forEach((st, i) => {
        const y = py + 50 + i * 90, a = r.a[i], b = r.b[i];
        out.push(T(nx - 14, y + 4, `V(${st})`, 'fx-lab fxr-end'), seg([nx, y], [nx + nw, y], 'fx-axis'));
        for (const t of [0, 5, 10]) out.push(seg([N(t), y - 3], [N(t), y + 3], 'fx-axis'), T(N(t), y + 18, t, 'fxr-sm fxr-mid'));
        out.push(seg([N(Math.min(a, b)), y], [N(Math.max(a, b)), y], 'fx-curve'));
        out.push(`<circle class="fx-dot" cx="${N(a).toFixed(1)}" cy="${y}" r="4"/>`, `<circle class="fx-dot fx-b" cx="${N(b).toFixed(1)}" cy="${y}" r="4" style="fill:var(--viz-secondary)"/>`);
        out.push(T(N(a), y - 9, fmt(a, 2), 'fxr-sm fxr-mid fxr-acc'), T(N(b), y - 9 - (Math.abs(N(a) - N(b)) < 34 ? 13 : 0), fmt(b, 2), 'fxr-sm fxr-mid fxr-sec'));
      });
      out.push(T(nx, py + 230, 'from 0', 'fxr-sm fxr-acc'), T(nx + 60, py + 230, 'from 10', 'fxr-sm fxr-sec'));
      return out.join('');
    }
  });
}

// Old widget rl-dp: a full sweep updates every cell from the old grid.
function rlDp(host) {
  const cs = 84, gx = 40, gy = 36, tx = 340;
  const center = i => [gx + (i % 3) * cs + cs / 2, gy + Math.floor(i / 3) * cs + cs / 2];
  const cells = [1, 2, 3, 4, 5, 6, 7];
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 320,
    title: 'A full sweep updates every cell from the old grid',
    desc: 'The same 3 × 3 grid as the worked example: terminal corners, reward 0 on terminal entry, −1 otherwise, γ = 0.9, and walls that keep the agent in place. The inspected cell shows the four branches used in its backup. Every cell in a sweep reads the previous grid, not partially updated neighbors. Value iteration and uniform-policy evaluation solve different value problems.',
    controls: choice('method', 'Backup rule', [['uniform', 'Evaluate the uniform policy'], ['optimal', 'Value iteration: choose the maximum']]) + slider('k', 'Completed sweeps', 0, 20, 1, 0) + choice('cell', 'Inspect cell', [[4, 'Center'], [1, 'Top middle'], [2, 'Top right'], [3, 'Middle left'], [5, 'Middle right'], [6, 'Bottom left'], [7, 'Bottom middle']]),
    init: {method: 'uniform', k: 0, cell: '4', br: 0},
    tau: {k: 1.1, br: .5},
    format: (n, v) => n === 'k' ? String(Math.round(v)) : v,
    onInput: (t, n, v) => {if (n === 'method' || n === 'cell') t.br = 1;},
    steps: [
      {caption: 'All values start at zero; the two corners are terminal.', to: {method: 'uniform', k: 0, cell: '4', br: 0}, hold: 2.8},
      {caption: 'A backup of the center reads four branches: reward plus 0.9 × old value.', to: {br: 1}, hold: 3.6},
      {caption: 'Sweep 1: every cell is updated in turn, all from the old grid.', to: {k: 1}, hold: 4},
      {caption: 'Sweep 2 starts from the grid that sweep 1 finished.', to: {k: 2}, hold: 4},
      {caption: 'More sweeps: the values settle toward the uniform policy’s values.', to: {k: 20}, hold: 4.5},
      {caption: 'Value iteration takes the maximum branch instead of the average.', to: {method: 'optimal', k: 0}, hold: 3},
      {caption: 'It settles fast: cells next to a corner reach 0, the center −1.', to: {k: 6}, hold: 5}
    ],
    equation: (k, t) => t.method === 'optimal' ? 'V_{k+1}(s)=\\htmlClass{fx-a}{\\max_a}\\big[r+0.9\\,V_k(s\')\\big]' : 'V_{k+1}(s)=\\htmlClass{fx-a}{\\tfrac14\\textstyle\\sum_a}\\big[r+0.9\\,V_k(s\')\\big]',
    readout: s => {
      const c = +s.cell, done = Math.floor(s.k + 1e-6), {values} = gridValues(.9, done, s.method);
      return `sweep     ${s.k - done > .01 ? `${done} → ${done + 1}` : done}\nV(${Math.floor(c / 3)},${c % 3})   = ${fmt(values[c])}`;
    },
    render: s => {
      const out = [], c = +s.cell, done = Math.floor(s.k + 1e-6), frac = s.k - done;
      const oldV = gridValues(.9, done, s.method).values, newV = gridValues(.9, done + 1, s.method).values;
      // cells update in reading order as the current sweep progresses
      const prog = frac * cells.length;
      for (let i = 0; i < 9; i++) {
        const x = gx + (i % 3) * cs, y = gy + Math.floor(i / 3) * cs, term = i === 0 || i === 8;
        const j = cells.indexOf(i), a = j < 0 ? 0 : clamp(prog - j), v = lerp(oldV[i], newV[i], a);
        out.push(rect(x + 1, y + 1, cs - 2, cs - 2, term ? 'fxr-term' : 'fxr-cell', ' rx="2"'));
        if (a > 0 && a < 1) out.push(rect(x + 3, y + 3, cs - 6, cs - 6, 'fxr-new', ` rx="2"${op(Math.sin(a * Math.PI))}`));
        out.push(T(x + 6, y + 15, `(${Math.floor(i / 3)}, ${i % 3})`, 'fxr-sm'));
        out.push(T(x + cs / 2, y + cs / 2 + 8, term ? 'terminal' : fmt(v, 2), term ? 'fxr-sm fxr-mid' : 'fxr-val fxr-mid'));
      }
      const [x, y] = [gx + (c % 3) * cs, gy + Math.floor(c / 3) * cs];
      out.push(rect(x + 1, y + 1, cs - 2, cs - 2, 'fxr-sel', ' rx="2" fill-opacity=".07" style="fill:var(--accent)"'));
      // the four branches of the inspected cell, read from the grid the sweep starts from
      if (s.br > .01) {
        const [cx, cy] = center(c), q = [];
        ACT.forEach((nm, a) => {
          const t = transition(c, a), d = [[0, -1], [1, 0], [0, 1], [-1, 0]][a];
          q.push(t.reward + .9 * oldV[t.next]);
          if (t.next === c) out.push(`<path class="fxr-arrow" d="M${cx + d[0] * 18 - d[1] * 8},${cy + d[1] * 18 - d[0] * 8} q${d[0] * 26},${d[1] * 26} ${d[1] * 16},${d[0] * 16}"${op(s.br)}/>`);
          else out.push(arrow([cx + d[0] * 18, cy + d[1] * 18], [cx + d[0] * (cs - 24), cy + d[1] * (cs - 24)], 'fxr-arrow', 'fxr-head', op(s.br)));
        });
        const best = Math.max(...q), avg = q.reduce((a, b) => a + b, 0) / 4;
        out.push(`<g${op(s.br)}>` + T(tx, gy + 6, 'action', 'fxr-sm') + T(tx + 70, gy + 6, 'next', 'fxr-sm') + T(tx + 132, gy + 6, 'r', 'fxr-sm fxr-end') + T(tx + 196, gy + 6, 'r + 0.9V', 'fxr-sm fxr-end') + seg([tx, gy + 13], [tx + 210, gy + 13], 'fxr-rule'));
        ACT.forEach((nm, a) => {
          const t = transition(c, a), yy = gy + 34 + a * 26, hi = s.method === 'optimal' && Math.abs(q[a] - best) < 1e-9;
          out.push(T(tx, yy, nm, 'fxr-val') + T(tx + 70, yy, t.next === c ? 'wall' : `(${Math.floor(t.next / 3)}, ${t.next % 3})`, 'fxr-sm') + T(tx + 132, yy, t.reward, 'fxr-sm fxr-end') + T(tx + 196, yy, fmt(q[a], 2), hi ? 'fxr-val fxr-end fxr-acc' : 'fxr-val fxr-end'));
        });
        out.push(seg([tx, gy + 130], [tx + 210, gy + 130], 'fxr-rule') + T(tx, gy + 152, s.method === 'optimal' ? 'maximum' : 'average', 'fxr-sm') + T(tx + 196, gy + 152, fmt(s.method === 'optimal' ? best : avg, 3), 'fxr-val fxr-end fxr-acc') + T(tx, gy + 176, `from sweep ${done}’s grid`, 'fxr-sm') + '</g>');
      }
      return out.join('');
    }
  });
}

// Old widget rl-traces: one new TD error reaches several earlier states.
function rlTraces(host) {
  const xs = [80, 220, 360, 500], yn = 150, names = ['A', 'B', 'C', 'D'], H = 70, yb = 255, sb = 60;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 320,
    title: 'One new TD error reaches several earlier states', readoutTop: true,
    desc: 'The observed path is A → B → C → D with γ = 1. Only the last transition supplies this TD error: reward 1, V(C) = 1, V(D) = 2, so the one-step target is 1 + 2 = 3 and δ = 3 − 1 = 2. Traces are λ², λ and 1 for A, B and C, and each state changes by αδe. At λ = 0 only C changes; at λ = 1 these three single visits have equal eligibility. Repeated visits would accumulate additional trace mass.',
    controls: slider('lambda', 'Trace decay λ', 0, 1, .05, .8) + slider('alpha', 'Learning rate α', 0, .5, .01, .1),
    init: {lambda: .8, alpha: .1, walk: 0, td: 0, flow: 0},
    tau: {walk: .8, td: .5, flow: 1, lambda: .6, alpha: .5},
    format: (n, v) => (+v).toFixed(2),
    onInput: t => {t.walk = 3;t.td = 1;t.flow = 1;},
    steps: [
      {caption: 'The agent visits A. Its trace is set to 1.', to: {lambda: .8, walk: 0, td: 0, flow: 0}, hold: 2.6},
      {caption: 'At B, the trace of A decays by λ.', to: {walk: 1}, hold: 2.8},
      {caption: 'At C, the traces are λ², λ and 1.', to: {walk: 2}, hold: 3},
      {caption: 'C → D: reward 1, V(D) = 2, V(C) = 1, so δ = 1 + 2 − 1 = 2.', to: {walk: 3, td: 1}, hold: 3.6},
      {caption: 'The error flows back. Each state moves by α·δ·trace.', to: {flow: 1}, hold: 4},
      {caption: 'λ = 0: only C is updated.', to: {lambda: 0}, hold: 3.6},
      {caption: 'λ = 1: A, B and C share the error equally.', to: {lambda: 1}, hold: 3.6}
    ],
    equation: () => 'V(s)\\leftarrow V(s)+\\alpha\\,\\htmlClass{fx-b}{\\delta}\\,\\htmlClass{fx-a}{e(s)},\\qquad \\htmlClass{fx-b}{\\delta}=1+V(D)-V(C)=2',
    readout: s => {const {eligibility: e, increments: inc} = traces(s.lambda, s.alpha, 2);return `λ = ${fmt(s.lambda, 2)}   α = ${fmt(s.alpha, 2)}\ne   = ${e.map(x => fmt(x, 2)).join('  ')}\nαδe = ${inc.map(x => fmt(x, 3)).join('  ')}\nV(C) → ${fmt(1 + inc[2])}`;},
    render: s => {
      const out = [], w = Math.min(s.walk, 2), {increments: inc} = traces(s.lambda, s.alpha, 2);
      for (let i = 0; i < 3; i++) out.push(arrow([xs[i] + 22, yn], [xs[i + 1] - 22, yn], 'fx-axis', 'fxr-head', op(.35 + .65 * clamp(s.walk - i))));
      if (s.td > .01) out.push(T((xs[2] + xs[3]) / 2, yn - 14, 'r = 1', 'fxr-sm fxr-mid', op(s.td)));
      // agent marker
      const ax = lerp(xs[Math.floor(Math.min(s.walk, 2.999))], xs[Math.min(3, Math.floor(Math.min(s.walk, 2.999)) + 1)], s.walk - Math.floor(Math.min(s.walk, 2.999)));
      out.push(seg([xs[0] - 30, yn - 26], [xs[2] + 30, yn - 26], 'fxr-rule'), T(6, yn - 26 - H / 2, 'trace e', 'fxr-sm'));
      out.push(seg([xs[0] - 40, yb], [xs[3] + 40, yb], 'fx-axis'), T(xs[0] - 40, yb + 18, 'value change αδe', 'fxr-sm'));
      names.forEach((nm, i) => {
        const vis = clamp(s.walk - i + 1), on = Math.abs(ax - xs[i]) < 20;
        out.push(`<circle class="${on ? 'fxr-node-on' : 'fxr-node'}" cx="${xs[i]}" cy="${yn}" r="20"${op(.4 + .6 * vis)}/>`, T(xs[i], yn + 5, nm, 'fx-lab fxr-mid'));
        if (i < 3) {
          const e = vis > 0 ? s.lambda ** Math.max(0, w - i) * clamp(vis) : 0, h = e * H, x = xs[i] - 16;
          if (e > .001) out.push(rect(x, yn - 26 - h, 32, h, 'fxr-bar', op(vis)), T(xs[i], yn - 30 - h, fmt(e, 2), 'fxr-sm fxr-mid fxr-acc', op(vis)));
          // increment bars rise as the error passes this state on its way back from D
          const reach = clamp(s.flow * 3 - (2 - i)), dh = inc[i] * reach * sb * 4;
          if (reach > 0) out.push(rect(x, yb - dh, 32, dh, 'fxr-bar2'), T(xs[i], yb - dh - 5, fmt(inc[i] * reach, 3), 'fxr-sm fxr-mid fxr-sec'));
        }
      });
      if (s.td > .01) {
        const px = lerp(xs[3], xs[0], clamp(s.flow)), show = s.flow < .98 ? s.td : 0;
        out.push(`<circle class="fxr-pulse" cx="${(s.flow > .01 ? px : xs[3]).toFixed(1)}" cy="${yn + 34}" r="5"${op(show)}/>`);
        out.push(T(s.flow > .01 ? px : xs[3], yn + 54, 'δ = 2', 'fxr-sm fxr-mid fxr-sec', op(show)));
      }
      return out.join('');
    }
  });
}

register('rl-value', rlValue);
register('rl-bellman', rlBellman);
register('rl-dp', rlDp);
register('rl-traces', rlTraces);
