// Development Study Day 3 figures: references on the stack and heap, polymorphism, and a race on the last item in stock.
// Visual language: skills/conversation-to-blog/references/visual-design.md.
const {register, figure, seg, lab, op, lerp, choice} = globalThis.FX;

if (!document.getElementById('fx-dev3-style')) {
  const st = document.createElement('style');st.id = 'fx-dev3-style';
  st.textContent = `.fx .fd3-t{font-family:var(--serif,Georgia,serif);font-size:15px;fill:var(--text)}
.fx .fd3-s{font-family:var(--serif,Georgia,serif);font-size:13px;fill:var(--muted)}
.fx .fd3-h{font:600 11px var(--ui,Arial,sans-serif);letter-spacing:.12em;text-transform:uppercase;fill:var(--muted)}
.fx .fd3-m{font:13.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:var(--text)}
.fx .fd3-a{fill:var(--accent)}.fx .fd3-b{fill:var(--viz-secondary)}
.fx .fd3-box{fill:var(--bg);stroke:var(--muted);stroke-width:1;stroke-opacity:.7}
.fx .fd3-box.a{stroke:var(--accent);stroke-width:1.6;stroke-opacity:1}.fx .fd3-box.b{stroke:var(--viz-secondary);stroke-width:1.6;stroke-opacity:1}
.fx .fd3-box.d{stroke-dasharray:5 4}
.fx .fd3-ln{stroke:var(--muted);stroke-width:1;fill:none}
.fx .fd3-ln.a{stroke:var(--accent);stroke-width:1.8}.fx .fd3-ln.b{stroke:var(--viz-secondary);stroke-width:1.8}
.fx .fd3-hd{fill:var(--muted)}.fx .fd3-hd.a{fill:var(--accent)}.fx .fd3-hd.b{fill:var(--viz-secondary)}`;
  document.head.append(st);
}

const MID = ' text-anchor="middle"';
const rect = (x, y, w, h, cls = '') => `<rect class="fd3-box ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`;
const g = (o, body) => o < .004 ? '' : `<g${op(o)}>${body}</g>`;
function arrow(a, b, cls = '') {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, e = [b[0] - 7 * ux, b[1] - 7 * uy];
  return seg(a, e, `fd3-ln ${cls}`) + `<path class="fd3-hd ${cls}" d="M${b[0]},${b[1]}L${e[0] - 3.5 * uy},${e[1] + 3.5 * ux}L${e[0] + 3.5 * uy},${e[1] - 3.5 * ux}Z"/>`;
}

// 1. Variables hold addresses. Changing an object and re-pointing a variable are different operations.
function devRef(host) {
  const S = (caption, to) => ({caption, to, hold: 4});
  figure(host, {
    num: host.dataset.num, title: 'Changing an object or re-pointing a variable', W: 480, H: 236,
    controls: choice('sc', 'Program', [['alias', 'Copy a reference, then edit'], ['assign', 'Assign a new object'], ['method', 'Pass an object to a method']]),
    desc: 'Boxes on the left are variables and hold only an address, drawn as an arrow. Boxes on the right are objects on the heap; there is one for every <code>new</code> that has run.',
    init: {sc: 'alias', n1: 'p1', n2: 'p2', code: '', a1: '20', a2: '0', v2: 0, o2: 0, to2: 0},
    steps: [
      S('One new, one object.', {sc: 'alias', n1: 'p1', n2: 'p2', code: 'p1 = new Person(); p1.age = 20;', a1: '20', a2: '0', v2: 0, o2: 0, to2: 0}),
      S('The address is copied, not the object.', {code: 'p2 = p1;', v2: 1}),
      S('p2 edits the shared object, so p1.age is 30 too.', {code: 'p2.age = 30;', a1: '30'}),
      S('One new, one object.', {sc: 'assign', n1: 'a', n2: 'b', code: 'a = new Person(); a.age = 20;', a1: '20', a2: '0', v2: 0, o2: 0, to2: 0}),
      S('a and b hold the same address.', {code: 'b = a;', v2: 1}),
      S('Only the arrow of b moves. a is untouched.', {code: 'b = new Person();', o2: 1, to2: 1}),
      S('a.age stays 20 and b.age is 50.', {code: 'b.age = 50;', a2: '50'}),
      S('The caller owns one object.', {sc: 'method', n1: 'x', n2: 'p', code: 'x = new Person(); x.age = 10;', a1: '10', a2: '0', v2: 0, o2: 0, to2: 0}),
      S('Passing x copies its address into p.', {code: 'change(x);', v2: 1}),
      S('p edits the shared object, so x.age is 40.', {code: 'p.age = 40;', a1: '40'}),
      S('p now points elsewhere. x still sees object 1.', {code: 'p = new Person();', o2: 1, to2: 1}),
      S('99 is written to object 2 only.', {code: 'p.age = 99;', a2: '99'}),
      S('p is gone; object 2 is unreachable. x.age is 40.', {code: '// change() returns', v2: 0, o2: .3})
    ],
    render: s => {
      const y1 = 78, y2 = 166, X = 24, OX = 300;
      const v = (y, n, c) => rect(X, y - 21, 96, 42, c) + lab([X + 48, y + 5], n, `fd3-m fd3-${c}`, 0, 0, MID);
      const obj = (y, n, age, c) => rect(OX, y - 27, 156, 54, c) + lab([OX + 14, y - 6], `Person object ${n}`, 'fd3-s') + lab([OX + 14, y + 15], `age = ${age}`, 'fd3-m');
      return lab([X, 30], 'Stack: variables', 'fd3-h') + lab([OX, 30], 'Heap: objects', 'fd3-h')
        + v(y1, s.n1, 'a') + obj(y1, 1, s.a1, '') + arrow([X + 96, y1], [OX - 3, y1], 'a')
        + g(s.o2, obj(y2, 2, s.a2, s.v2 < .5 ? 'd' : ''))
        + g(s.v2, v(y2, s.n2, 'b') + arrow([X + 96, y2], [OX - 3, lerp(y1 + 15, y2, s.to2)], 'b'))
        + lab([X, 224], s.code, 'fd3-m');
    },
    readout: () => ''
  });
}

// 2. The caller knows only the interface, so a new implementation is an addition.
function devPoly(host) {
  figure(host, {
    num: host.dataset.num, title: 'Adding a payment method without editing the caller', W: 480, H: 250,
    desc: 'The solid arrow is the call written in the code. The colored arrow is the method that actually runs, chosen from the object that was passed in.',
    init: {t: 0, nv: 0, run: 'card'},
    steps: [
      {caption: 'A CardPayment object is passed in: the card code runs.', to: {t: 0, nv: 0}, hold: 4},
      {caption: 'Same call, different object: the Kakao code runs.', to: {t: 1}, hold: 4},
      {caption: 'Naver is a new class. Nothing else is edited.', to: {nv: 1}, hold: 4},
      {caption: 'The unchanged caller can now pay with Naver.', to: {t: 2}, hold: 4}
    ],
    render: s => {
      const names = ['CardPayment', 'KakaoPayment', 'NaverPayment'], ys = [50, 125, 200], y = 25 + 75 * s.t + 25;
      return rect(6, 100, 118, 50) + lab([65, 121], 'OrderService', 'fd3-t', 0, 0, MID) + lab([65, 139], 'payment.pay()', 'fd3-s', 0, 0, MID)
        + arrow([124, 125], [173, 125])
        + rect(176, 100, 112, 50, 'd') + lab([232, 121], 'Payment', 'fd3-t', 0, 0, MID) + lab([232, 139], 'interface', 'fd3-s', 0, 0, MID)
        + names.map((n, i) => {const near = Math.max(0, 1 - Math.abs(s.t - i));return g(i === 2 ? s.nv : 1, rect(350, ys[i] - 23, 124, 46, near > .5 ? 'a' : '') + lab([412, ys[i] + 5], n, `fd3-t ${near > .5 ? 'fd3-a' : ''}`, 0, 0, MID));}).join('')
        + arrow([288, 125], [347, y], 'a');
    },
    readout: () => ''
  });
}

// 3. Two requests for the last item: read-then-write against a single conditional UPDATE.
function devRace(host) {
  const S = (caption, to) => ({caption, to, hold: 4});
  const M = {
    rw: [['A', 1, 'read stock', '1'], ['B', 1, 'read stock', '1'], ['A', 1, 'write 1 - 1', '0'], ['B', 1, 'write 1 - 1', '0']],
    at: [['A', 1, 'conditional UPDATE', '1'], ['B', 1, 'UPDATE waits', '1'], ['A', 0, '1 row changed', '0'], ['B', 0, '0 rows changed', '0']]
  };
  figure(host, {
    num: host.dataset.num, title: 'Two orders for the last item in stock', W: 480, H: 300,
    controls: choice('m', 'Method', [['rw', 'Read, check, then write'], ['at', 'One conditional UPDATE']]),
    desc: 'Time runs downward. The number on the center line is the stock stored in the database after each step.',
    init: {m: 'rw', n: 1, oa: '', ob: ''},
    steps: [
      S('Request A reads: one left.', {m: 'rw', n: 1, oa: '', ob: ''}),
      S('B reads before A has written: also one left.', {n: 2}),
      S('A writes 0 and accepts its order.', {n: 3, oa: 'accepted'}),
      S('B also writes 0 and accepts. Two sold, one existed.', {n: 4, ob: 'accepted'}),
      S('A checks and subtracts in one statement.', {m: 'at', n: 1, oa: '', ob: ''}),
      S('B targets the same row, so it has to wait.', {n: 2}),
      S('A finishes: one row changed, order accepted.', {n: 3, oa: 'accepted'}),
      S('B rechecks: stock is 0, no row matches. Sold out.', {n: 4, ob: 'sold out'})
    ],
    render: s => {
      const X = {A: 62, D: 240, B: 418}, y = i => 82 + i * 46;
      let out = lab([X.A, 26], 'Request A', 'fd3-t fd3-a', 0, 0, MID) + lab([X.D, 26], 'Database', 'fd3-t', 0, 0, MID) + lab([X.B, 26], 'Request B', 'fd3-t fd3-b', 0, 0, MID)
        + ['A', 'D', 'B'].map(k => seg([X[k], 36], [X[k], 262], 'fd3-ln')).join('');
      M[s.m].forEach(([w, toDb, t, stock], i) => {
        const o = Math.max(0, Math.min(1, s.n - i)), c = w === 'A' ? 'a' : 'b', from = [X[w] + (w === 'A' ? 4 : -4), y(i)], to = [X.D + (w === 'A' ? -17 : 17), y(i)];
        out += g(o, arrow(toDb ? from : to, toDb ? to : from, c) + lab([(X[w] + X.D) / 2, y(i) - 8], t, `fd3-s fd3-${c}`, 0, 0, MID)
          + `<circle class="fd3-box" cx="${X.D}" cy="${y(i)}" r="14"/>` + lab([X.D, y(i) + 5], stock, 'fd3-m', 0, 0, MID));
      });
      return out + lab([X.A, 284], s.oa, 'fd3-t fd3-a', 0, 0, MID) + lab([X.B, 284], s.ob, 'fd3-t fd3-b', 0, 0, MID);
    },
    readout: () => ''
  });
}

register('dev-ref', devRef);
register('dev-poly', devPoly);
register('dev-race', devRace);
