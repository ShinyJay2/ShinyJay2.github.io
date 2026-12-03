// Linear Attention figures, part C: outer-product tables, pre-summing, and the recurrent state.
// Visual language: skills/conversation-to-blog/references/visual-design.md. All numbers are illustrative.
const {register, figure, tex, f2, pad, poly, pline, seg, lab, dot, op, lerp, slider, choice, reduce, again} = globalThis.FX;

if (typeof document !== 'undefined' && !document.getElementById('fig-la-c-style')) {
  const st = document.createElement('style');
  st.id = 'fig-la-c-style';
  st.textContent = `.fx .lc-cell{fill:var(--accent);fill-opacity:0;stroke:var(--muted);stroke-width:.8;stroke-opacity:.8}
.fx .lc-cell.on{fill-opacity:.16;stroke:var(--accent);stroke-width:1.3;stroke-opacity:1}
.fx .lc-cell.res{fill-opacity:.08;stroke:var(--accent);stroke-opacity:1}
.fx .lc-cell.b{fill:var(--viz-secondary);fill-opacity:.1;stroke:var(--viz-secondary);stroke-opacity:1}
.fx .lc-num{font-family:var(--serif,Georgia,serif);font-size:15px;fill:var(--text);text-anchor:middle;dominant-baseline:central}
.fx .lc-num.s{font-size:12.5px}
.fx .lc-txt{font-family:var(--serif,Georgia,serif);font-size:15px;fill:var(--text)}
.fx .lc-txt.a,.fx .lc-num.a{fill:var(--accent)}.fx .lc-txt.b,.fx .lc-num.b{fill:var(--viz-secondary)}.fx .lc-txt.m{fill:var(--muted)}
.fx .lc-h{font-family:var(--ui,Arial,sans-serif);font-size:11px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;fill:var(--muted)}
.fx .lc-rule{stroke:var(--muted);stroke-width:.8;opacity:.7}`;
  document.head.appendChild(st);
}

const EX_K = [[1, 2], [2, 1], [1, 1]], EX_V = [[1, 0], [0, 1], [2, 2]];
const clamp = x => Math.max(0, Math.min(1, x));
const num = x => String(+(+x).toFixed(3));
const dotp = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const outerp = (a, b) => a.map(x => b.map(y => x * y));
const addm = (A, B) => A.map((r, i) => r.map((x, j) => x + B[i][j]));
const rowS = v => `[${v.map(num).join('  ')}]`;
const bm = m => '\\begin{bmatrix}' + m.map(r => r.map(num).join('&')).join('\\\\') + '\\end{bmatrix}';
const col = v => bm(v.map(x => [x]));
const row = v => bm([v]);
const sub = (b, s) => `${b}<tspan baseline-shift="sub" font-size="10">${s}</tspan>`;
const sup = (b, s) => `${b}<tspan baseline-shift="super" font-size="10">${s}</tspan>`;
const subT = (b, s) => `${b}<tspan dy="4" font-size="10">${s}</tspan><tspan dy="-11" font-size="10">⊤</tspan><tspan dy="7"> </tspan>`;
const txt = (x, y, t, cls = '', o = 1, extra = '') => o <= .01 ? '' : `<text class="lc-txt ${cls}" x="${x}" y="${y}"${op(o)}${extra}>${t}</text>`;
const cell = (x, y, c, v, cls = '', o = 1, small = false) => o <= .01 ? '' : `<g${op(o)}><rect class="lc-cell ${cls}" x="${(x + 1.5).toFixed(1)}" y="${(y + 1.5).toFixed(1)}" width="${c - 3}" height="${c - 3}" rx="2"/>${v === '' || v == null ? '' : `<text class="lc-num${small ? ' s' : ''}" x="${(x + c / 2).toFixed(1)}" y="${(y + c / 2).toFixed(1)}">${v}</text>`}</g>`;
const mat = (x, y, c, M, cls = () => '', o = () => 1, small = false) => M.map((r, i) => r.map((v, j) => cell(x + j * c, y + i * c, c, num(v), cls(i, j), o(i, j), small)).join('')).join('');
const now = () => performance.now();
// Timer that restarts whenever a key changes; returns progress 0..1 over `ms`.
function replay(ms) {let last, t0 = 0;return key => {if (key !== last) {last = key;t0 = now();}const v = reduce.matches ? 1 : clamp((now() - t0) / ms);if (v < 1) again();return v;};}

// One token's key-value table, and how a query reads it.
function outerFig(host) {
  const c = 46, Kx = 130, Ty = 150, Ax = 200, Vy = 92, Rx = 420, q = [1, 2], timer = replay(3400);
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 400,
    title: 'Packing one token into a table',
    desc: 'All vectors are shown after the feature map φ, with D = 2. Each cell of A<sub>j</sub> = φ(k<sub>j</sub>) v<sub>j</sub><sup>⊤</sup> is one key entry times one value entry, so every row is the value scaled by one key coordinate. Reading the table with φ(q) = [1, 2] mixes its rows: the multiplier that comes out is exactly the score φ(q)·φ(k<sub>j</sub>), so one step computes the score and scales the value. The numbers are illustrative.',
    controls: choice('j', 'Token', [['0', 'Token 1'], ['1', 'Token 2'], ['2', 'Token 3']]),
    init: {j: '0', fill: 0, read: 0, sum: 0, wake: 0},
    tau: {fill: 1.1, read: .6, sum: .6, wake: 1.5},
    onInput: (t, n) => {if (n === 'j') t.wake += 1;},
    steps: [
      {caption: 'One token: a key column φ(k) and a value row vᵀ.', to: {j: '0', fill: 0, read: 0, sum: 0, wake: 0}},
      {caption: 'Each cell multiplies one key entry by one value entry.', to: {fill: 4.4}, hold: 4},
      {caption: 'Read the table with φ(q) = [1, 2]: row 1 times 1, row 2 times 2.', to: {read: 1}},
      {caption: 'Add the scaled rows. The result is the score times vᵀ.', to: {sum: 1}, hold: 4},
      {caption: 'Token 2: a new table, the same reading rule.', to: {j: '1', wake: 1}, hold: 5},
      {caption: 'Token 3: the multiplier is always φ(q)·φ(k).', to: {j: '2', wake: 2}, hold: 5}
    ],
    format: (n, v) => `Token ${+v + 1}`,
    equation: (k, t) => {const j = +t.j, kk = EX_K[j], v = EX_V[j], A = outerp(kk, v), r = [dotp(q, A.map(x => x[0])), dotp(q, A.map(x => x[1]))], s = dotp(q, kk), i = j + 1;
      return k < 2 ? `A_{${i}}=\\phi(k_{${i}})\\,v_{${i}}^{\\top}=${col(kk)}${row(v)}=${bm(A)}` : `\\htmlClass{fx-b}{[1,\\,2]}\\,A_{${i}}=\\htmlClass{fx-b}{1}\\cdot${row(A[0])}+\\htmlClass{fx-b}{2}\\cdot${row(A[1])}=${row(r)}=\\htmlClass{fx-a}{${s}}\\,v_{${i}}^{\\top}`;},
    readout: s => {const j = +s.j, kk = EX_K[j], sc = dotp(q, kk);return `token    = ${j + 1}\nφ(q)·φ(k) = ${sc}\nresult   = ${sc} × ${rowS(EX_V[j])}`;},
    render: s => {
      const j = +s.j, kk = EX_K[j], v = EX_V[j], A = outerp(kk, v), sc = dotp(q, kk), p = timer(j), out = [];
      const fill = Math.min(s.fill, 4.4 * p / .5), read = Math.min(s.read, clamp((p - .55) / .2)), sum = Math.min(s.sum, clamp((p - .78) / .2));
      const live = i => fill > i && fill < i + .95;
      // value row and key column
      out.push(txt(Ax, Vy - 10, subT('v', j + 1), 'fx-lab'));
      out.push(v.map((x, cI) => cell(Ax + cI * c, Vy, c, num(x), [0, 1].some(r => live(r * 2 + cI)) ? 'on' : '')).join(''));
      out.push(txt(Kx - 6, Ty - 10, `φ(${sub('k', j + 1)})`, 'fx-lab'));
      out.push(kk.map((x, r) => cell(Kx, Ty + r * c, c, num(x), [0, 1].some(cI => live(r * 2 + cI)) ? 'on' : '')).join(''));
      // the table fills cell by cell
      out.push(mat(Ax, Ty, c, A, (r, cI) => live(r * 2 + cI) ? 'on' : 'res', (r, cI) => clamp(fill - (r * 2 + cI))));
      for (let i = 0; i < 4; i++) out.push(cell(Ax + (i & 1) * c, Ty + (i >> 1) * c, c, '', '', .45));
      for (let i = 0; i < 4; i++) if (live(i)) {const r = i >> 1, cI = i & 1;out.push(txt(Ax + 2 * c + 12, Ty + r * c + c / 2 + 5, `${kk[r]} × ${v[cI]}`, 'a'));}
      out.push(txt(Ax, Ty + 2 * c + 24, `${sub('A', j + 1)} = φ(${sub('k', j + 1)}) ${subT('v', j + 1)}`, 'fx-lab', clamp(fill - 3.5) * 2));
      // reading with the query
      out.push(txt(Rx - 52, Ty - 10, 'φ(q) = [1, 2]', 'b', read));
      for (let r = 0; r < 2; r++) {
        out.push(txt(Rx - 44, Ty + r * c + c / 2 + 5, `× ${q[r]}`, 'b', read));
        out.push(A[r].map((x, cI) => cell(Rx + cI * c, Ty + r * c, c, num(x * q[r]), 'b', read)).join(''));
      }
      out.push(txt(Rx - 18, Ty + 2 * c + 6, '+', 'm', read));
      if (sum > .01) {
        out.push(seg([Rx, Ty + 2 * c + 10], [Rx + 2 * c, Ty + 2 * c + 10], 'lc-rule', op(sum)));
        const r = [A[0][0] * q[0] + A[1][0] * q[1], A[0][1] * q[0] + A[1][1] * q[1]], y = Ty + 2 * c + 16;
        out.push(r.map((x, cI) => cell(Rx + cI * c, y, c, num(x), 'on', sum)).join(''));
        out.push(txt(Rx + 2 * c + 14, y + c / 2 + 5, `= ${sc} × ${rowS(v)}`, 'a', sum));
        out.push(txt(Ax, y + c + 26, `score = φ(q)·φ(${sub('k', j + 1)})`, 'm', sum));
      }
      return out.join('');
    }
  });
}

// Token by token versus pre-summed S and z.
function presumFig(host) {
  const Qs = [[1, 2], [2, 1], [1, 3]], c = 36, A = EX_K.map((k, j) => outerp(k, EX_V[j]));
  const Spre = [[[0, 0], [0, 0]]], zpre = [[0, 0]];
  A.forEach((a, j) => {Spre.push(addm(Spre[j], a));zpre.push(zpre[j].map((x, i) => x + EX_K[j][i]));});
  const S = Spre[3], z = zpre[3], timer = replay(2800);
  const calc = qi => {const q = Qs[qi], sc = EX_K.map(k => dotp(q, k)), wv = sc.map((s, j) => EX_V[j].map(x => s * x)), nume = [0, 1].map(cI => wv.reduce((a, r) => a + r[cI], 0)), den = sc.reduce((a, b) => a + b, 0), rd = [q[0] * S[0][0] + q[1] * S[1][0], q[0] * S[0][1] + q[1] * S[1][1]];return {q, sc, wv, nume, den, rd, y: nume.map(x => x / den)};};
  figure(host, {
    num: host.dataset.num || 1, W: 660, H: 470,
    title: 'Same result, two ways',
    desc: 'Keys and queries are shown after φ, with D = 2, for the same three tokens. On the left, every key is scored against the query and the scaled values are summed. On the right, the tables φ(k<sub>j</sub>) v<sub>j</sub><sup>⊤</sup> are summed into S and the keys into z before any query arrives; the query then reads them once. Switching the query changes every score, so the left lane must be rebuilt, while S and z stay as they are. The numbers are illustrative.',
    controls: choice('q', 'Query', [['0', 'First query'], ['1', 'Second query'], ['2', 'Third query']]),
    init: {q: '0', left: 0, build: 0, read: 0, done: 0, wake: 0},
    tau: {left: 1.2, build: 1.4, read: .6, done: .6, wake: 1.5},
    onInput: (t, n) => {if (n === 'q') t.wake += 1;},
    steps: [
      {caption: 'Three tokens, one query φ(q).', to: {q: '0', left: 0, build: 0, read: 0, done: 0, wake: 0}},
      {caption: 'Token by token: score each key against the query and scale its value.', to: {left: 3.4}, hold: 4.5},
      {caption: 'Pre-summed: add every table into S and every key into z.', to: {build: 3.4}, hold: 5},
      {caption: 'The query reads S and z once.', to: {read: 1}},
      {caption: 'Both lanes give the same y.', to: {done: 1}, hold: 4},
      {caption: 'A new query: the left lane is redone, S and z are untouched.', to: {q: '1', wake: 1}, hold: 5},
      {caption: 'Another query, the same S and z.', to: {q: '2', wake: 2}, hold: 5}
    ],
    format: (n, v) => ['First', 'Second', 'Third'][+v] + ' query',
    equation: (k, t) => {const r = calc(+t.q);return k < 2 ? 'y=\\frac{\\sum_j \\text{score}_j\\,v_j^{\\top}}{\\sum_j \\text{score}_j},\\qquad \\text{score}_j=\\phi(q)\\cdot\\phi(k_j)' : k < 3 ? `S=\\sum_j\\phi(k_j)\\,v_j^{\\top}=${bm(S)},\\qquad z=\\sum_j\\phi(k_j)=${col(z)}` : `y=\\frac{\\phi(q)^{\\top}S}{\\phi(q)^{\\top}z}=\\frac{${row(r.rd)}}{${r.den}}=${row(r.y.map(x => +x.toFixed(3)))}`;},
    readout: s => {const r = calc(+s.q);return `φ(q)   = ${rowS(r.q)}\nscores = ${r.sc.join(', ')}\nS, z   = unchanged\ny      = ${rowS(r.y.map(x => +x.toFixed(3)))}`;},
    render: s => {
      const r = calc(+s.q), p = timer(s.q), out = [], L = 30, R = 360;
      const left = Math.min(3, s.left, 3.4 * p / .8), sumO = clamp((left - 2.6) / .35);
      out.push(`<text class="lc-h" x="${L}" y="34">Token by token</text><text class="lc-h" x="${R}" y="34">Pre-summed</text>`);
      out.push(seg([R - 26, 22], [R - 26, 380], 'fx-grid'));
      out.push(txt(L + 150, 34, `φ(q) = ${rowS(r.q)}`, 'b'));
      // left lane: one row per token
      out.push(txt(L, 70, 'j', 'fx-lab'), txt(L + 44, 70, 'score', 'm'), txt(L + 122, 70, `score · ${sup('v', '⊤')}`, 'm'));
      for (let j = 0; j < 3; j++) {
        const o = clamp(left - j), y = 80 + j * 42, on = left > j && left < j + 1 - .02;
        out.push(txt(L + 2, y + c / 2 + 5, j + 1, 'fx-lab', Math.max(.35, o)));
        out.push(cell(L + 44, y, c, num(r.sc[j]), on ? 'on' : 'res', o));
        out.push(r.wv[j].map((x, cI) => cell(L + 122 + cI * c, y, c, num(x), on ? 'on' : 'res', o)).join(''));
      }
      out.push(seg([L + 44, 212], [L + 122 + 2 * c, 212], 'lc-rule', op(sumO)));
      out.push(txt(L + 2, 218 + c / 2 + 5, 'Σ', 'm', sumO), cell(L + 44, 218, c, num(r.den), 'on', sumO), r.nume.map((x, cI) => cell(L + 122 + cI * c, 218, c, num(x), 'on', sumO)).join(''));
      // right lane: S and z accumulate token tables
      const b = Math.min(3, s.build), n = Math.min(3, Math.floor(b + 1e-3)), f = n < 3 ? b - n : 0, cur = f > .75 ? n + 1 : n;
      const Sx = R + 20, Zx = R + 150, Y = 150;
      out.push(txt(Sx - 22, Y + c + 6, 'S', 'fx-lab'), txt(Zx - 22, Y + c + 6, 'z', 'fx-lab'));
      out.push(mat(Sx, Y, c, Spre[cur], () => (f > .75 && f < .99) ? 'on' : 'res', () => 1));
      out.push(zpre[cur].map((x, i) => cell(Zx, Y + i * c, c, num(x), (f > .75 && f < .99) ? 'on' : 'res')).join(''));
      if (f > .02 && n < 3) {
        const g = clamp((f - .15) / .6), yy = lerp(48, Y, g), o = f < .15 ? f / .15 : 1 - clamp((f - .75) / .2);
        out.push(mat(Sx, yy, c, A[n], () => 'on', () => o * .9, true), EX_K[n].map((x, i) => cell(Zx, yy + i * c * .5, c * .5 + 4, num(x), 'on', o * .9, true)).join(''));
        out.push(txt(Sx + 2 * c + 8, yy + 16, `+ ${sub('A', n + 1)}`, 'a', o), txt(Zx + c, yy + 16, `+ φ(${sub('k', n + 1)})`, 'a', o));
      }
      out.push(txt(Sx, Y + 2 * c + 22, `${Math.min(3, cur)} of 3 tokens summed`, 'm', b > .05 ? 1 : 0));
      out.push(txt(Sx, Y + 2 * c + 44, 'S and z unchanged by the new query', 'b', b > 2.9 ? (1 - p) * 1.3 : 0));
      out.push(txt(Sx, 304, `φ(q)${sup('', '⊤')} S = ${rowS(r.rd)}`, '', s.read), txt(Sx, 330, `φ(q)${sup('', '⊤')} z = ${r.den}`, '', s.read));
      // both results
      const yv = rowS(r.y.map(x => +x.toFixed(3)));
      out.push(txt(L, 300, `y = ${rowS(r.nume)} / ${r.den}`, 'a', sumO), txt(Sx, 362, `y = ${rowS(r.rd)} / ${r.den}`, 'a', s.read));
      out.push(txt(L, 362, `Both lanes: y = ${yv}`, 'a', s.done * sumO));
      return out.join('');
    }
  });
}

// Generating one token at a time: growing KV cache versus fixed-size state.
function rnnFig(host) {
  const K = [[1, 2], [2, 1], [1, 1], [3, 1]], V = [[1, 0], [0, 1], [2, 2], [1, 3]], Q = [[1, 1], [2, 1], [1, 2], [1, 1]];
  const Ss = [[[0, 0], [0, 0]]], zs = [[0, 0]];
  K.forEach((k, j) => {Ss.push(addm(Ss[j], outerp(k, V[j])));zs.push(zs[j].map((x, i) => x + k[i]));});
  const at = T => {const q = Q[T - 1], S = Ss[T], z = zs[T], nume = [dotp(q, [S[0][0], S[1][0]]), dotp(q, [S[0][1], S[1][1]])], den = dotp(q, z);
    let dn = [0, 0], dd = 0;for (let j = 0; j < T; j++) {const w = dotp(q, K[j]);dd += w;dn = dn.map((x, cI) => x + w * V[j][cI]);}
    return {q, S, z, nume, den, y: nume.map(x => +(x / den).toFixed(3)), yd: dn.map(x => +(x / dd).toFixed(3))};};
  figure(host, {
    num: host.dataset.num || 1, W: 680, H: 410, readoutTop: true,
    title: 'Generating one token at a time',
    desc: 'Keys and queries are shown after φ, with D = 2. Softmax attention keeps a KV cache: one more key and value for every token, 2t vectors after t tokens. Linear Attention keeps only the running state S (D × D) and z (D), D² + D = 6 numbers, and updates them in place with S<sub>t</sub> = S<sub>t−1</sub> + φ(k<sub>t</sub>) v<sub>t</sub><sup>⊤</sup> and z<sub>t</sub> = z<sub>t−1</sub> + φ(k<sub>t</sub>). Reading the state with the new query gives the same output as attending directly over tokens 1 to t with the same feature-map scores. The numbers are illustrative.',
    controls: slider('tok', 'Current token', 1, 4, 1, 1),
    init: {tok: 0},
    tau: {tok: 1.3},
    steps: [
      {caption: 'Token 1 arrives: the cache stores k₁, v₁; the state adds φ(k₁)v₁ᵀ.', to: {tok: 1}, hold: 4},
      {caption: 'Token 2: the cache grows, the state is updated in place.', to: {tok: 2}, hold: 4},
      {caption: 'Token 3: the new query reads the state once.', to: {tok: 3}, hold: 4},
      {caption: 'Token 4: the cache holds 8 vectors, the state is still 6 numbers.', to: {tok: 4}, hold: 5}
    ],
    format: (n, v) => `t = ${v}`,
    equation: (k, t) => {const T = Math.max(1, Math.min(4, Math.round(t.tok)));return `S_{${T}}=S_{${T - 1}}+\\phi(k_{${T}})\\,v_{${T}}^{\\top}=${bm(Ss[T - 1])}+${col(K[T - 1])}${row(V[T - 1])}=${bm(Ss[T])}`;},
    readout: s => {const T = Math.max(1, Math.min(4, Math.round(s.tok))), r = at(T);return `t          = ${T}\nKV cache   = 2t = ${2 * T} vectors\nstate S, z = D²+D = 6 numbers\ny (state)  = ${rowS(r.y)}\ny (direct) = ${rowS(r.yd)}`;},
    render: s => {
      const tk = Math.max(0, Math.min(4, s.tok)), n = Math.min(4, Math.floor(tk + 1e-3)), f = n < 4 ? tk - n : 0, cur = Math.max(1, f > .65 ? n + 1 : n), out = [];
      const c = 26, CX = 40, CY = 72;
      out.push(`<text class="lc-h" x="30" y="30">Softmax attention: KV cache</text>`);
      for (let j = 0; j < 4; j++) {
        const o = j < n ? 1 : j === n ? clamp(f / .5) : 0, x = CX + j * 80 + (1 - o) * 24, fresh = j === cur - 1 && f > .02;
        if (o <= .01) continue;
        out.push(txt(x + 2, CY - 10, sub('k', j + 1), 'fx-lab', o), txt(x + c + 6, CY - 10, sub('v', j + 1), 'fx-lab', o));
        out.push(K[j].map((v, i) => cell(x, CY + i * c, c, v, fresh ? 'on' : 'res', o, true)).join(''), V[j].map((v, i) => cell(x + c + 4, CY + i * c, c, v, fresh ? 'on' : 'res', o, true)).join(''));
      }
      const T = Math.max(1, Math.min(4, Math.round(tk)));
      out.push(txt(CX, CY + 2 * c + 24, `${2 * Math.max(1, n + (f > .5 ? 1 : 0))} vectors stored, one more pair per token`, 'm'));
      out.push(seg([30, 168], [650, 168], 'fx-grid'));
      out.push(`<text class="lc-h" x="30" y="196">Linear Attention: running state</text>`);
      // state S and z, updated in place
      const sc = 40, Sx = 150, Sy = 252, Zx = 270, hl = f > .65 && f < .99 ? 'on' : 'res';
      out.push(mat(Sx, Sy, sc, Ss[cur], () => hl), zs[cur].map((x, i) => cell(Zx, Sy + i * sc, sc, num(x), hl)).join(''));
      out.push(txt(Sx, Sy + 2 * sc + 22, sub('S', cur), 'fx-lab'), txt(Zx, Sy + 2 * sc + 22, sub('z', cur), 'fx-lab'));
      if (f > .02 && n < 4) {
        const g = clamp((f - .2) / .45), o = f < .2 ? f / .2 : 1 - clamp((f - .65) / .25), A = outerp(K[n], V[n]);
        out.push(mat(lerp(40, Sx, g), Sy, sc, A, () => 'on', () => o * .9, true));
        out.push(txt(40, Sy - 10, `φ(${sub('k', n + 1)}) ${subT('v', n + 1)}`, 'a', o * (1 - g)), txt(lerp(124, Sx - 18, g), Sy + sc + 6, '+', 'a', o * (1 - g)));
        out.push(K[n].map((x, i) => cell(Zx, lerp(Sy - 52, Sy, g) + i * sc * .5, sc * .5 + 4, num(x), 'on', o * .9, true)).join(''));
      }
      // reading with the new query
      const r = at(T), RX = 360, ro = f > .02 && f < .65 ? .25 : 1;
      out.push(txt(RX, 248, `φ(${sub('q', T)})${sup('', '⊤')} = ${rowS(r.q)}`, 'b', ro));
      out.push(txt(RX, 276, `φ(${sub('q', T)})${sup('', '⊤')} ${sub('S', T)} = ${rowS(r.nume)}`, '', ro));
      out.push(txt(RX, 302, `φ(${sub('q', T)})${sup('', '⊤')} ${sub('z', T)} = ${r.den}`, '', ro));
      out.push(txt(RX, 334, `${sub('y', T)} = ${rowS(r.nume)} / ${r.den} = ${rowS(r.y)}`, 'a', ro));
      out.push(txt(RX, 360, `direct attention over tokens 1…${T}: ${rowS(r.yd)}`, 'm', ro));
      return out.join('');
    }
  });
}

register('la-outer', outerFig);
register('la-presum', presumFig);
register('la-rnn', rnnFig);
