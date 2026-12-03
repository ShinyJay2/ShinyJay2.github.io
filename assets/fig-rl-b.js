// Reinforcement Learning figures, part B: SARSA vs Q-learning, DQN targets, policy gradient,
// GAE, n-step returns, V-trace. Visual language: skills/conversation-to-blog/references/visual-design.md.
// All numbers are illustrative worked examples, computed in rl-math.js.
import {actionValues, controlTargets, targetLearning, policyGradient, residuals, gae, nstep, vtrace} from './rl-math.js';
const {register, figure, f2, pline, seg, lab, dot, op, lerp, slider, choice} = globalThis.FX;

if (!document.getElementById('fx-rl-b-style')) {
  const st = document.createElement('style');st.id = 'fx-rl-b-style';
  st.textContent = `.fx .fxr-a{fill:var(--accent);fill-opacity:.16;stroke:var(--accent);stroke-width:1}
.fx .fxr-b{fill:var(--viz-secondary);fill-opacity:.16;stroke:var(--viz-secondary);stroke-width:1}
.fx .fxr-m{fill:var(--muted);fill-opacity:.08;stroke:var(--muted);stroke-width:.9}
.fx .fxr-t{fill:var(--text);fill-opacity:.06;stroke:var(--text);stroke-width:.9;stroke-opacity:.7}
.fx .fxr-ghost{fill:none;stroke:var(--muted);stroke-width:.8;stroke-dasharray:3 3}
.fx .fxc-b{fill:none;stroke:var(--viz-secondary);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fx .fxc-t{fill:none;stroke:var(--text);stroke-width:1.2;stroke-opacity:.6}
.fx .fxn-state{fill:var(--bg,#fff);stroke:var(--muted);stroke-width:1}
.fx .fxn-end{fill:var(--bg,#fff);stroke:var(--viz-secondary);stroke-width:1.4}
.fx .fxt-a{fill:var(--accent)}.fx .fxt-b{fill:var(--viz-secondary)}.fx .fxt-t{fill:var(--text)}`;
  document.head.appendChild(st);
}

const C = ' text-anchor="middle"';
const sub = t => `<tspan baseline-shift="sub" font-size="10">${t}</tspan>`;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// A bar standing on baseline y0; h is in px, positive upward.
const bar = (x, y0, h, w, cls, o = 1) => {
  if (o <= .005 || Math.abs(h) < .3) return '';
  const y = h >= 0 ? y0 - h : y0;
  return `<rect class="${cls}" x="${(x - w / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${Math.abs(h).toFixed(1)}" rx="1"${op(o)}/>`;
};
const hgrid = (id, x0, x1, ys) => `<g mask="url(#${id}m)">${ys.map(y => seg([x0, y], [x1, y], 'fx-grid')).join('')}</g>`;
const fmt = (x, n = 3) => f2(x, n);

// ---------------------------------------------------------------- SARSA vs Q-learning
function control(host) {
  const names = ['Up', 'Right', 'Down', 'Left'], B = 280, S = 38, qx = [70, 130, 190, 250], tx = [335, 415, 495];
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 400,
    title: 'SARSA uses the sampled action; Q-learning uses the maximum',
    desc: 'The next state has Q-values [2, 5, 1, 3] for Up, Right, Down, and Left. The current transition gives reward 1 and γ = 0.9. Choose the action that was actually sampled at the next state. Epsilon changes how often each next action is sampled, not the maximum. “Mean SARSA” averages targets over the behavior policy; an individual SARSA update uses only the sampled action.',
    controls: choice('action', 'Sampled next action', names.map((a, i) => [String(i), a])) + slider('epsilon', 'Exploration ε', .05, 1, .05, .2),
    init: {action: '0', epsilon: .2, hs: 0, hm: 0, hp: 0, g1: 0, g2: 0, g3: 0},
    tau: {g1: .5, g2: .5, g3: .5, epsilon: .6},
    steps: [
      {caption: 'The next state has Q-values 2, 5, 1, 3.', to: {hs: 0, hm: 0, hp: 0, g1: 0, g2: 0, g3: 0, epsilon: .2}},
      {caption: 'SARSA looks up the action that was actually sampled.', to: {hs: 1, g1: 1}},
      {caption: 'Q-learning takes the maximum, whatever was sampled.', to: {hm: 1, g2: 1}},
      {caption: 'ε sets how often each next action is sampled.', to: {hp: 1}},
      {caption: 'Mean SARSA averages the targets over that behavior policy.', to: {g3: 1}},
      {caption: 'More exploration pulls the mean further below the maximum.', to: {epsilon: .8}, hold: 4.5}
    ],
    format: (n, v) => n === 'action' ? v : (+v).toFixed(2),
    equation: (k, t) => {
      const a = +t.action, g = controlTargets(a, t.epsilon);
      if (k < 1) return 'Q(s\',\\cdot)=[\\,2,\\;5,\\;1,\\;3\\,],\\qquad r=1,\\quad\\gamma=0.9';
      if (k < 2) return `\\htmlClass{fx-a}{y_{\\text{SARSA}}}=r+\\gamma\\,Q(s',a')=1+0.9\\times${actionValues[a]}=${fmt(g.sarsa)}`;
      if (k < 4) return `\\htmlClass{fx-b}{y_{\\text{Q}}}=r+\\gamma\\max_{a'}Q(s',a')=1+0.9\\times5=${fmt(g.qlearning)}`;
      return `\\bar y=r+\\gamma\\sum_{a'}\\pi(a'\\mid s')\\,Q(s',a')=${fmt(g.expected)}`;
    },
    readout: s => {const g = controlTargets(+s.action || 0, s.epsilon);return `SARSA      = ${fmt(g.sarsa)}\nQ-learning = ${fmt(g.qlearning)}\nmean SARSA = ${fmt(g.expected)}\nε          = ${f2(s.epsilon)}`;},
    render: (s, id) => {
      const a = +s.action || 0, g = controlTargets(a, s.epsilon), out = [];
      out.push(hgrid(id, 30, 540, [1, 2, 3, 4, 5, 6].map(v => B - v * S)));
      out.push(seg([40, B], [285, B], 'fx-axis'), seg([315, B], [530, B], 'fx-axis'));
      for (const v of [2, 4, 6]) out.push(lab([30, B - v * S], v, 'fx-tick', 0, 4, ' text-anchor="end"'));
      out.push(lab([160, 24], 'next-state Q-values', 'fx-lab', 0, 0, C), lab([415, 24], 'update targets', 'fx-lab', 0, 0, C));
      qx.forEach((x, i) => {
        const isS = i === a, isM = i === 1, cls = isS && s.hs > .5 ? 'fxr-a' : isM && s.hm > .5 ? 'fxr-b' : 'fxr-m';
        out.push(bar(x, B, actionValues[i] * S, 32, cls), lab([x, B - actionValues[i] * S], actionValues[i], 'fx-tick', 0, -6, C));
        out.push(lab([x, B], names[i], 'fx-tick', 0, 16, C));
        out.push(lab([x, B], `π ${f2(g.prob[i])}`, 'fx-tick', 0, 30, C + op(s.hp)));
      });
      // dashed connectors from the looked-up Q to its target
      if (s.g1 > .02) out.push(seg([qx[a] + 16, B - actionValues[a] * S], [tx[0] - 16, B - g.sarsa * S * s.g1], 'fx-ref', op(s.g1 * .7)));
      if (s.g2 > .02) out.push(seg([qx[1] + 16, B - 5 * S], [tx[1] - 16, B - g.qlearning * S * s.g2], 'fx-ref', op(s.g2 * .7)));
      const tv = [[g.sarsa, s.g1, 'fxr-a', 'SARSA'], [g.qlearning, s.g2, 'fxr-b', 'Q-learning'], [g.expected, s.g3, 'fxr-t', 'mean SARSA']];
      tv.forEach(([v, o, cls, name], i) => {
        out.push(bar(tx[i], B, v * S * o, 34, cls, clamp(o * 2)));
        out.push(lab([tx[i], B - v * S * o], fmt(v, 2), 'fx-tick', 0, -6, C + op(o)), lab([tx[i], B], name, 'fx-tick', 0, 16, C + op(.35 + .65 * o)));
      });
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- DQN target network
function dqn(host) {
  const X = k => 50 + 10 * k, Y = v => 300 - v * 22;
  const upto = (rows, key, p) => {const n = Math.floor(p), f = p - n, pts = rows.slice(0, n + 1).map(r => [X(r.step), Y(r[key])]);if (n < 40 && f > 0) pts.push([X(n + f), Y(lerp(rows[n][key], rows[n + 1][key], f))]);return pts;};
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 360,
    title: 'Separate the value being fitted from its moving target',
    desc: 'A one-state example with reward 1, γ = 0.9, and scalar value θ. Each update is θ ← θ + α(1 + γθ_target − θ). The moving-target curve recomputes the target from the online value at every update; the frozen-target curve uses a copy θ⁻ refreshed every C updates. With C = 1 the online curves coincide. The true value is 1/(1 − 0.9) = 10. Both methods are stable in this simple scalar example; freezing can slow progress here. This demonstrates decoupling, not a claim that a frozen network always helps.',
    controls: slider('interval', 'Copy target every C updates', 1, 20, 1, 8) + slider('alpha', 'Update rate α', .05, 1, .05, .4),
    init: {interval: 8, alpha: .4, pm: 0, po: 0, cp: 0},
    tau: {pm: 1.4, po: 1.4, interval: .5, alpha: .5, cp: .5},
    steps: [
      {caption: 'Both start at θ = 0. The true value is 1/(1 − 0.9) = 10.', to: {pm: 0, po: 0, cp: 0, interval: 8, alpha: .4}},
      {caption: 'Moving target: every update chases a target computed from itself.', to: {pm: 40}, hold: 4.5},
      {caption: 'Frozen target: the dashed copy θ⁻ holds still between copies.', to: {po: 40}, hold: 5},
      {caption: 'Every C updates the copy jumps to the online value.', to: {cp: 1}},
      {caption: 'With C = 1 the copy is always current, and the two curves coincide.', to: {interval: 1}, hold: 4.5}
    ],
    format: (n, v) => n === 'interval' ? (+v).toFixed(0) : (+v).toFixed(2),
    equation: k => k < 2 ? '\\htmlClass{fx-b}{\\theta}\\leftarrow\\theta+\\alpha\\,(1+\\gamma\\,\\theta-\\theta)' : k < 3 ? '\\htmlClass{fx-a}{\\theta}\\leftarrow\\theta+\\alpha\\,(1+\\gamma\\,\\theta^{-}-\\theta)' : '\\theta\\leftarrow\\theta+\\alpha\\,(1+\\gamma\\,\\theta^{-}-\\theta),\\qquad \\theta^{-}\\leftarrow\\theta\\ \\text{every }C\\text{ updates}',
    readout: s => {const rows = targetLearning(Math.round(s.interval), s.alpha), n = Math.min(40, Math.round(Math.max(s.pm, s.po))), r = rows[n];return `update  ${n}\nfrozen  θ  = ${f2(r.online)}\ncopy    θ⁻ = ${f2(r.target)}\nmoving  θ  = ${f2(r.moving)}`;},
    render: (s, id) => {
      const C0 = Math.round(s.interval), rows = targetLearning(C0, s.alpha), out = [];
      out.push(hgrid(id, 40, 460, [2, 4, 6, 8].map(Y)));
      out.push(seg([X(0), Y(0)], [X(41), Y(0)], 'fx-axis'), seg([X(0), Y(0)], [X(0), Y(11.5)], 'fx-axis'));
      out.push(seg([X(0), Y(10)], [X(40), Y(10)], 'fx-ref'), lab([X(40), Y(10)], 'true value 10', 'fx-tick', 0, -7, ' text-anchor="end"'));
      for (const v of [0, 5, 10]) out.push(lab([X(0), Y(v)], v, 'fx-tick', -8, 4, ' text-anchor="end"'));
      for (const k of [0, 20, 40]) out.push(lab([X(k), Y(0)], k, 'fx-tick', 0, 16, C));
      out.push(lab([X(40), Y(0)], 'updates', 'fx-lab', 0, 34, ' text-anchor="end"'), lab([X(0), Y(11.5)], 'θ', 'fx-lab', 8, 4));
      if (s.pm > .01) out.push(pline(upto(rows, 'moving', s.pm), 'fxc-b'));
      if (s.po > .01) {
        const n = Math.floor(s.po), stair = [];
        for (let i = 0; i <= Math.min(40, n); i++) {if (i) stair.push([X(i), Y(rows[i - 1].target)]);stair.push([X(i), Y(rows[i].target)]);}
        out.push(pline(stair, 'fx-ref'), pline(upto(rows, 'online', s.po), 'fx-curve'));
        if (s.cp > .01) for (let i = C0; i <= n; i += C0) out.push(`<circle class="fx-dot" cx="${X(i)}" cy="${Y(rows[i].online).toFixed(1)}" r="2.6"${op(s.cp)}/>`);
      }
      const ly = 64;
      out.push(seg([80, ly], [100, ly], 'fxc-b'), lab([106, ly], 'moving target', 'fx-tick', 0, 4), seg([210, ly], [230, ly], 'fx-curve'), lab([236, ly], 'frozen target', 'fx-tick', 0, 4), seg([330, ly], [350, ly], 'fx-ref'), lab([356, ly], 'copy θ⁻', 'fx-tick', 0, 4));
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- Policy gradient
function gradient(host) {
  const X = th => 50 + (th + 4) * 31, Y = j => 300 - j * 52, y0 = 190, S = 95, bx = [370, 430], sx = 510;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 420,
    title: 'Why multiplying by a log-probability gradient works',
    desc: 'A one-step policy chooses Right with probability p = sigmoid(θ), otherwise Left. Rewards are 4 for Right and 1 for Left. The environment rewards do not depend on θ; the probabilities do. Summing π(a)(r(a) − b) ∂log π(a)/∂θ gives the same value as differentiating J(θ) = 1 + 3p directly. Changing the action-independent baseline redistributes the contributions but leaves their sum unchanged. Differentiating a fixed sampled reward alone would miss how θ changes which action is sampled.',
    controls: slider('theta', 'Policy parameter θ', -4, 4, .1, 0) + slider('baseline', 'Baseline b', 0, 5, .1, 0),
    init: {theta: 0, baseline: 0, tan: 0, bars: 0, st: 0},
    tau: {theta: .7, baseline: .7, st: .6},
    steps: [
      {caption: 'J(θ) = 1 + 3p, where p = sigmoid(θ) is the chance of choosing Right.', to: {tan: 0, bars: 0, st: 0, theta: 0, baseline: 0}},
      {caption: 'The gradient is the slope of J: 3p(1 − p).', to: {tan: 1}},
      {caption: 'Each action contributes π(a)(r(a) − b) ∂log π(a)/∂θ.', to: {bars: 1}},
      {caption: 'Stacked, the two contributions equal the slope.', to: {st: 1}},
      {caption: 'Add a baseline b: the parts change, their sum does not.', to: {baseline: 2.5}, hold: 4.5},
      {caption: 'Move θ: the slope and the sum change together.', to: {theta: 2}, hold: 4.5}
    ],
    format: (n, v) => (+v).toFixed(1),
    equation: (k, t) => {
      const g = policyGradient(t.theta, t.baseline);
      if (k < 1) return 'J(\\theta)=\\pi(\\text{L})\\cdot1+\\pi(\\text{R})\\cdot4=1+3p';
      if (k < 2) return `\\frac{dJ}{d\\theta}=3p(1-p)=${fmt(3 * g.p * (1 - g.p))}`;
      return `\\nabla_\\theta J=\\sum_a\\pi(a)\\,\\big(r(a)-b\\big)\\,\\partial_\\theta\\log\\pi(a)=${fmt(g.gradient)}`;
    },
    readout: s => {const g = policyGradient(s.theta, s.baseline);return `θ = ${f2(s.theta, 1)}   p = ${f2(g.p)}\nb = ${f2(s.baseline, 1)}\nLeft  ${fmt(g.terms[0])}\nRight ${fmt(g.terms[1])}`;},
    render: (s, id) => {
      const g = policyGradient(s.theta, s.baseline), slope = 3 * g.p * (1 - g.p), out = [];
      // left: J(θ)
      out.push(hgrid(id, 40, 310, [1, 2, 3, 4].map(Y)));
      out.push(seg([X(-4), Y(0)], [X(4), Y(0)], 'fx-axis'), seg([X(0), Y(0)], [X(0), Y(4.6)], 'fx-axis'));
      out.push(lab([X(4), Y(0)], 'θ', 'fx-lab', 6, 4), lab([X(0), Y(4.6)], 'J(θ)', 'fx-lab', 6, 4));
      for (const v of [1, 4]) out.push(lab([X(-4), Y(v)], v, 'fx-tick', -6, 4, ' text-anchor="end"'));
      for (const v of [-4, 4]) out.push(lab([X(v), Y(0)], v, 'fx-tick', 0, 16, C));
      const ths = Array.from({length: 81}, (_, i) => -4 + i / 10);
      out.push(pline(ths.map(th => [X(th), Y(1 + 3 / (1 + Math.exp(-th)))]), 'fx-curve'));
      const pt = [X(s.theta), Y(g.expected)];
      if (s.tan > .01) {const d = 1.3;out.push(seg([X(s.theta - d), Y(g.expected - slope * d)], [X(s.theta + d), Y(g.expected + slope * d)], 'fxc-b', op(s.tan)), lab([X(s.theta + d), Y(g.expected + slope * d)], 'slope ' + f2(slope), 'fx-tick fxt-b', 8, 14, op(s.tan)));}
      out.push(dot(pt));
      // right: contributions
      out.push(seg([340, y0], [560, y0], 'fx-axis'), lab([560, y0], '0', 'fx-tick', 4, 4));
      out.push(lab([450, 30], 'score-weighted contributions', 'fx-lab', 0, 0, C + op(s.bars)));
      const [t0, t1] = g.terms, st = s.st;
      const xL = lerp(bx[0], sx, st), xR = lerp(bx[1], sx, st), baseR = y0 - t0 * S * st;
      out.push(bar(xL, y0, t0 * S, 28, 'fxr-m', s.bars), bar(xR, baseR, t1 * S, 28, 'fxr-a', s.bars));
      out.push(lab([bx[0], y0 + 16 + (t0 < 0 ? -t0 * S : 0)], 'Left', 'fx-tick', 0, 0, C + op(s.bars * (1 - st))), lab([bx[1], y0 + 16 + (t1 < 0 ? -t1 * S : 0)], 'Right', 'fx-tick', 0, 0, C + op(s.bars * (1 - st))));
      if (s.tan > .01) out.push(seg([sx - 28, y0 - slope * S], [sx + 28, y0 - slope * S], 'fxc-b', op(s.tan * .9)), lab([sx + 30, y0 - slope * S], '3p(1 − p)', 'fx-tick fxt-b', 2, 4, op(s.tan)));
      out.push(lab([sx, y0 + 16 + Math.max(0, -Math.min(t0, t0 + t1)) * S], 'sum', 'fx-tick', 0, 0, C + op(st)));
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- GAE
function advantage(host) {
  const xs = [90, 180, 270, 360], y0 = 200, S = 55, sx = 470, wy = 340;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 400,
    title: 'GAE adds TD errors with a shrinking weight',
    desc: 'A four-transition rollout with TD residuals [1, −0.5, 2, 0.3] and γ = 0.9. Each residual contributes (γλ)ˡ δₜ₊ₗ. At λ = 0 only the first error remains. At λ = 1 the sum telescopes to Gₜ − V(Sₜ) if this rollout ends at a true terminal state with value zero; a truncated rollout instead retains a bootstrapped final value. The residuals are illustrative inputs, not measured training results.',
    controls: slider('lambda', 'GAE mixing λ', 0, 1, .05, .8),
    init: {lambda: .8, w: 0, m: 0, st: 0},
    tau: {lambda: .7, m: .6, st: .6},
    steps: [
      {caption: 'Four TD residuals from one rollout, γ = 0.9.', to: {w: 0, m: 0, st: 0, lambda: .8}},
      {caption: 'The residual l steps ahead gets weight (γλ)ˡ.', to: {w: 1}},
      {caption: 'Multiply: later errors shrink.', to: {m: 1}},
      {caption: 'Add the weighted errors: the advantage estimate.', to: {st: 1}},
      {caption: 'λ = 0 keeps only the first error.', to: {lambda: 0}, hold: 4},
      {caption: 'λ = 1 keeps every error, discounted only by γ.', to: {lambda: 1}, hold: 4}
    ],
    format: (n, v) => (+v).toFixed(2),
    equation: (k, t) => {const g = gae(t.lambda);return k < 3 ? '\\hat A_t=\\sum_{l=0}^{3}\\htmlClass{fx-b}{(\\gamma\\lambda)^{l}}\\,\\delta_{t+l}' : `\\hat A_t=${g.terms.map(x => `(${fmt(x)})`).join('+')}=\\htmlClass{fx-a}{${fmt(g.total)}}`;},
    readout: s => {const g = gae(s.lambda);return `λ  = ${f2(s.lambda)}\nγλ = ${f2(.9 * s.lambda)}\nÂ  = ${fmt(g.total)}`;},
    render: (s, id) => {
      const g = gae(s.lambda), out = [];
      out.push(hgrid(id, 50, 520, [-.5, 1, 2].map(v => y0 - v * S)));
      out.push(seg([50, y0], [520, y0], 'fx-axis'));
      for (const v of [-.5, 1, 2]) out.push(lab([44, y0 - v * S], v, 'fx-tick', 0, 4, ' text-anchor="end"'));
      let acc = 0;
      xs.forEach((x, i) => {
        const h = lerp(residuals[i], g.terms[i], s.m), xi = lerp(x, sx, s.st), base = y0 - acc * S * s.st;
        if (s.m > .02) out.push(bar(x, y0, residuals[i] * S, 30, 'fxr-ghost', s.m * (1 - s.st)));
        out.push(bar(xi, base, h * S, 30, s.m > .5 ? 'fxr-a' : 'fxr-m'));
        acc += h;
        const lt = y0 + 16 + (residuals[i] < 0 ? -residuals[i] * S : 0);
        out.push(lab([x, lt], 'δ' + sub(i ? 't+' + i : 't'), 'fx-lab', 0, 0, C), lab([x, y0 - Math.max(0, residuals[i]) * S], f2(residuals[i], 1), 'fx-tick', 0, -6, C + op(1 - s.m)));
        // weight row
        const w = g.weights[i];
        out.push(bar(x, wy, w * 40, 6, 'fxr-b', s.w), lab([x, wy], f2(w), 'fx-tick fxt-b', 0, 15, C + op(s.w)));
      });
      out.push(seg([60, wy], [400, wy], 'fx-axis', op(s.w * .8)), lab([60, wy - 44], '(γλ)ˡ', 'fx-lab fx-b', 0, 0, op(s.w)));
      if (s.st > .02) {
        out.push(seg([sx - 26, y0 - g.total * S], [sx + 26, y0 - g.total * S], 'fx-curve', op(s.st)));
        out.push(lab([sx + 30, y0 - g.total * S], 'Â = ' + f2(g.total), 'fx-tick fxt-a', 0, 4, op(s.st)));
      }
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- n-step return
function rollout(host) {
  const R = [1, 0, 2], B = 300, S = 38, sxs = [60, 160, 260, 360], cx = 455;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 430,
    title: 'Where the observed return ends and the critic begins',
    desc: 'Rewards [1, 0, 2], discount 0.9, and starting value V(s₀) = 2. Shorten the rollout or change its endpoint estimate to separate observed rewards from the bootstrapped future. The endpoint slider represents V(sₙ); after changing n, it refers to a different endpoint state. At a true terminal state the endpoint value is ignored because the episode ends there. These are illustrative rollout targets, not a trained value function.',
    controls: slider('n', 'Observed transitions n', 1, 3, 1, 3) + slider('endpoint', 'Endpoint critic value', 0, 6, .1, 3) + choice('ending', 'Endpoint type', [['continuing', 'Rollout boundary: episode continues'], ['terminal', 'True terminal state: no future return']]),
    init: {n: 3, endpoint: 3, ending: 'continuing', term: 0, d: 0, b: 0, st: 0, adv: 0},
    tau: {n: .6, endpoint: .6, term: .5, d: .6, st: .6},
    onInput: (t, k, v) => {if (k === 'ending') t.term = v === 'terminal' ? 1 : 0;},
    steps: [
      {caption: 'Rewards 1, 0, 2 follow s₀. γ = 0.9 and V(s₀) = 2.', to: {d: 0, b: 0, st: 0, adv: 0, n: 3, endpoint: 3, ending: 'continuing', term: 0}},
      {caption: 'Discount the reward i steps ahead by γⁱ.', to: {d: 1}},
      {caption: 'At the rollout boundary the critic supplies the rest: γⁿ V(sₙ).', to: {b: 1}},
      {caption: 'Stack them: the n-step return.', to: {st: 1}},
      {caption: 'Subtract V(s₀) = 2: the advantage.', to: {adv: 1}},
      {caption: 'A shorter rollout hands over to the critic sooner.', to: {n: 1}, hold: 4.5},
      {caption: 'At a true terminal state there is no future to bootstrap.', to: {n: 3, ending: 'terminal', term: 1}, hold: 4.5}
    ],
    format: (k, v) => k === 'ending' ? v : k === 'n' ? (+v).toFixed(0) : (+v).toFixed(1),
    equation: (k, t) => {const n = Math.round(t.n), g = nstep(n, t.endpoint, t.ending === 'terminal');return k < 3 ? 'G_{0:n}=\\sum_{i<n}\\gamma^{i}r_i+\\htmlClass{fx-b}{\\gamma^{n}V(s_n)}' : `G_{0:${n}}=${[...g.terms, g.bootstrap].map(x => fmt(x)).join('+')}=${fmt(g.total)},\\quad \\htmlClass{fx-a}{A}=${fmt(g.total)}-2=${fmt(g.advantage)}`;},
    readout: s => {const g = nstep(Math.round(s.n), s.endpoint, s.ending === 'terminal');return `n         = ${Math.round(s.n)}\nreturn    = ${fmt(g.total)}\nadvantage = ${fmt(g.advantage)}`;},
    render: (s, id) => {
      const out = [], n = s.n, boot = .9 ** n * s.endpoint * (1 - s.term) * s.b;
      out.push(hgrid(id, 40, 520, [2, 4, 6].map(v => B - v * S)));
      out.push(seg([40, B], [400, B], 'fx-axis'), seg([cx - 40, B], [cx + 60, B], 'fx-axis'));
      const terms = [];
      R.forEach((r, i) => {
        const obs = clamp(n - i + .5, 0, 1), h = lerp(r, .9 ** i * r, s.d), mx = (sxs[i] + sxs[i + 1]) / 2;
        terms.push(h * obs);
        out.push(bar(mx, B, r * S, 26, 'fxr-ghost', .7));
        out.push(bar(mx, B, h * S, 26, 'fxr-a', .15 + .85 * obs * (1 - s.st)));
        out.push(lab([mx, B - Math.max(r, .25) * S], 'r' + sub(i) + ' = ' + r, 'fx-tick', 0, -6, C + op(.35 + .65 * obs)));
      });
      sxs.forEach((x, i) => {const isEnd = Math.abs(n - i) < .5;out.push(`<circle class="${isEnd ? 'fxn-end' : 'fxn-state'}" cx="${x}" cy="${B}" r="7"/>`, lab([x, B], 's' + sub(i), 'fx-lab', 0, 24, C));});
      const ex = 60 + 100 * n;
      out.push(bar(lerp(ex, cx, s.st), B - terms.reduce((a, b) => a + b, 0) * S * s.st, boot * S, 22, 'fxr-b', clamp(s.b * 2)));
      if (s.b > .02) out.push(lab([ex, B - boot * S], s.term > .5 ? 'terminal: 0' : 'γⁿV = ' + f2(boot, 2), 'fx-tick fxt-b', 0, -6, C + op(s.b * (1 - s.st))));
      // stack
      let acc = 0;
      terms.forEach((h, i) => {if (s.st > .01) out.push(bar(cx, B - acc * S, h * S * s.st, 26, 'fxr-a'));acc += h * s.st;});
      const total = terms.reduce((a, b) => a + b, 0) + boot;
      if (s.st > .02) out.push(lab([cx, B - total * S], 'G = ' + f2(total, 2), 'fx-tick fxt-t', 0, -8, C + op(s.st)), lab([cx, B], 'return', 'fx-tick', 0, 16, C + op(s.st)));
      if (s.adv > .02) {
        out.push(seg([cx - 30, B - 2 * S], [cx + 50, B - 2 * S], 'fx-ref', op(s.adv)), lab([cx + 52, B - 2 * S], 'V(s₀)', 'fx-tick', 0, 4, op(s.adv)));
        out.push(seg([cx + 22, B - 2 * S], [cx + 22, B - total * S], 'fx-curve', op(s.adv)), lab([cx + 26, B - (2 + total) / 2 * S], 'A = ' + f2(total - 2, 2), 'fx-tick fxt-a', 2, 4, op(s.adv)));
      }
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- V-trace
function corrected(host) {
  const xs = [90, 210, 330], y0 = 230, S = 40, cx = 470;
  figure(host, {
    num: host.dataset.num || 1, W: 600, H: 430,
    title: 'Which error is weighted, and how far does it travel?',
    desc: 'The terminal rollout from the worked example: rewards [1, 0, 2], values V = [0.5, 0.8, 0.4, 0], γ = 0.9. The last two action ratios remain 0.5 and 1.5. Change the first ratio or either clipping threshold, then inspect each correction reaching state 0. Setting c̄ = 0 removes later errors from v₀ but retains its own ρ-weighted TD error. Raising ρ̄ changes residual weights; c̄ only controls propagation. The sliders preserve c̄ ≤ ρ̄.',
    controls: slider('ratio', 'First importance ratio', .1, 3, .1, 2) + slider('rho', 'Residual clipping ρ̄', 1, 3, .1, 1) + slider('trace', 'Trace clipping c̄', 0, 1, .05, 1),
    init: {ratio: 2, rho: 1, trace: 1, m1: 0, m2: 0, st: 0},
    tau: {ratio: .6, rho: .6, trace: .6, m1: .6, m2: .6, st: .6},
    steps: [
      {caption: 'Three TD errors from a terminal rollout under the behavior policy.', to: {m1: 0, m2: 0, st: 0, ratio: 2, rho: 1, trace: 1}},
      {caption: 'Clip each importance ratio at ρ̄ and weight its error.', to: {m1: 1}},
      {caption: 'Trace weights 1, γc₀, γ²c₀c₁ shrink what reaches state 0.', to: {m2: 1}},
      {caption: 'Add them to V(s₀) = 0.5: the V-trace target v₀.', to: {st: 1}},
      {caption: 'Set c̄ = 0: later errors stop reaching state 0.', to: {trace: 0}, hold: 4.5},
      {caption: 'Raise ρ̄: the first error keeps more of its ratio.', to: {trace: 1, rho: 2}, hold: 4.5}
    ],
    format: (n, v) => (+v).toFixed(n === 'trace' ? 2 : 1),
    equation: (k, t) => {const g = vtrace(t.ratio, t.rho, t.trace);return k < 3 ? 'v_0=V(s_0)+\\sum_{t}\\htmlClass{fx-b}{\\gamma^{t}\\Big(\\prod_{i<t}c_i\\Big)}\\,\\htmlClass{fx-a}{\\rho_t\\,\\delta_t}' : `v_0=0.5+${g.terms.map(x => `(${fmt(x)})`).join('+')}=${fmt(g.total)}`;},
    readout: s => {const g = vtrace(s.ratio, s.rho, s.trace);return `v₀ = ${fmt(g.total)}\nv₁, v₂ = ${fmt(g.targets[1])}, ${fmt(g.targets[2])}\nρ̄ = ${f2(s.rho, 1)}   c̄ = ${f2(s.trace)}`;},
    render: (s, id) => {
      const g = vtrace(s.ratio, s.rho, s.trace), out = [];
      out.push(hgrid(id, 40, 540, [1, 2, 3, 4].map(v => y0 - v * S)));
      out.push(seg([40, y0], [390, y0], 'fx-axis'), seg([cx - 40, y0], [cx + 70, y0], 'fx-axis'));
      for (const v of [1, 2, 3, 4]) out.push(lab([34, y0 - v * S], v, 'fx-tick', 0, 4, ' text-anchor="end"'));
      let acc = .5 * s.st;
      if (s.st > .01) out.push(bar(cx, y0, .5 * S, 30, 'fxr-m', s.st), lab([cx + 20, y0 - .25 * S], 'V(s₀)', 'fx-tick', 0, 4, op(s.st)));
      xs.forEach((x, i) => {
        const h = lerp(lerp(g.raw[i], g.delta[i], s.m1), g.terms[i], s.m2), xi = lerp(x, cx, s.st), base = y0 - acc * S;
        out.push(bar(x, y0, g.raw[i] * S, 32, 'fxr-ghost', s.m1));
        out.push(bar(xi, s.st > .01 ? lerp(y0, base, s.st) : y0, h * S, 32, s.m2 > .5 ? 'fxr-b' : s.m1 > .5 ? 'fxr-a' : 'fxr-m'));
        acc += h * s.st;
        const ty = y0 + 18 + Math.max(0, -g.raw[i]) * S * .0;
        const lines = [['t = ' + i, 1], ['w = ' + f2(g.ratios[i]), 1], ['ρ = ' + f2(g.rho[i]), s.m1], ['c = ' + f2(g.c[i]), s.m2], ['weight ' + f2(g.weights[i]), s.m2]];
        lines.forEach(([txt, o], j) => out.push(lab([x, ty + 14 * j + Math.max(0, -Math.min(g.raw[i], h)) * S], txt, 'fx-tick' + (j === 2 ? ' fxt-a' : j > 2 ? ' fxt-b' : ''), 0, 0, C + op(o * (1 - .6 * s.st)))));
        out.push(lab([x, y0 - Math.max(0, g.raw[i], h) * S], f2(h, 2), 'fx-tick', 0, -6, C + op(1 - s.st)));
      });
      if (s.st > .02) out.push(seg([cx - 26, y0 - g.total * S], [cx + 26, y0 - g.total * S], 'fx-curve', op(s.st)), lab([cx + 30, y0 - g.total * S], 'v₀ = ' + f2(g.total, 2), 'fx-tick fxt-a', 0, 4, op(s.st)));
      return out.join('');
    }
  });
}

register('rl-control', control);
register('rl-dqn', dqn);
register('rl-gradient', gradient);
register('rl-gae', advantage);
register('rl-nstep', rollout);
register('rl-vtrace', corrected);
