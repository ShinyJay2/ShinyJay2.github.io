// Development Study Day 4 figures: JOINs, ACID transactions, SQL vs NoSQL split, and inverted indexes.
// Visual language: skills/conversation-to-blog/references/visual-design.md.
const {register, figure, seg, lab, op, choice} = globalThis.FX;

if (!document.getElementById('fx-dev4-style')) {
  const st = document.createElement('style'); st.id = 'fx-dev4-style';
  st.textContent = `.fx .fd4-t{font-family:var(--serif,Georgia,serif);font-size:14.5px;fill:var(--text)}
.fx .fd4-s{font-family:var(--serif,Georgia,serif);font-size:12.5px;fill:var(--muted)}
.fx .fd4-h{font:600 10.5px var(--ui,Arial,sans-serif);letter-spacing:.12em;text-transform:uppercase;fill:var(--muted)}
.fx .fd4-m{font:12.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:var(--text)}
.fx .fd4-ms{font:11.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:var(--muted)}
.fx .fd4-a{fill:var(--accent)}.fx .fd4-b{fill:var(--viz-secondary)}
.fx .fd4-box{fill:var(--bg);stroke:var(--muted);stroke-width:1;stroke-opacity:.65}
.fx .fd4-box.f{fill:var(--code);stroke:var(--line);stroke-width:.8;stroke-opacity:1}
.fx .fd4-box.a{stroke:var(--accent);stroke-width:1.6;stroke-opacity:1}
.fx .fd4-box.b{stroke:var(--viz-secondary);stroke-width:1.6;stroke-opacity:1}
.fx .fd4-box.d{stroke-dasharray:5 4}
.fx .fd4-row{fill:var(--accent);fill-opacity:.09;stroke:var(--accent);stroke-width:1.3}
.fx .fd4-row.b{fill:var(--viz-secondary);fill-opacity:.1;stroke:var(--viz-secondary)}
.fx .fd4-row.d{fill:none;stroke:var(--muted);stroke-width:1;stroke-dasharray:4 3}
.fx .fd4-ln{stroke:var(--muted);stroke-width:1;fill:none;stroke-linecap:round}
.fx .fd4-ln.a{stroke:var(--accent);stroke-width:1.7}
.fx .fd4-ln.b{stroke:var(--viz-secondary);stroke-width:1.7}
.fx .fd4-ln.d{stroke-dasharray:5 4}
.fx .fd4-hd{fill:var(--muted)}.fx .fd4-hd.a{fill:var(--accent)}.fx .fd4-hd.b{fill:var(--viz-secondary)}
.fx .fd4-bar{fill:var(--accent);fill-opacity:.2;stroke:var(--accent);stroke-width:1.4}
.fx .fd4-bar.b{fill:var(--viz-secondary);fill-opacity:.22;stroke:var(--viz-secondary)}`;
  document.head.append(st);
}

const MID = ' text-anchor="middle"', END = ' text-anchor="end"';
const rect = (x, y, w, h, cls = '', r = 6) => `<rect class="fd4-box ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const g = (o, body) => o < .004 ? '' : `<g${op(o)}>${body}</g>`;
function arrow(a, b, cls = '') {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, e = [b[0] - 7 * ux, b[1] - 7 * uy];
  return seg(a, e, `fd4-ln ${cls}`) + `<path class="fd4-hd ${cls}" d="M${b[0].toFixed(1)},${b[1].toFixed(1)}L${(e[0] - 3.3 * uy).toFixed(1)},${(e[1] + 3.3 * ux).toFixed(1)}L${(e[0] + 3.3 * uy).toFixed(1)},${(e[1] - 3.3 * ux).toFixed(1)}Z"/>`;
}

// 1. INNER JOIN vs LEFT JOIN on users and orders
function devJoin(host) {
  const S = (caption, to) => ({caption, to, hold: 4});
  const users = [['1', 'Ana'], ['2', 'Ben'], ['3', 'Min']];
  const orders = [['101', '1', '$40'], ['102', '1', '$25'], ['103', '2', '$80']];
  figure(host, {
    num: host.dataset.num, title: 'Matching rows with INNER JOIN and LEFT JOIN', W: 480, H: 290,
    controls: choice('mode', 'Join type', [['inner', 'INNER JOIN (matches only)'], ['left', 'LEFT JOIN (keep all users)']]),
    desc: 'Rows in <code>users</code> are matched against <code>orders</code> on <code>users.id = orders.user_id</code>. Min has no orders, so INNER JOIN drops her row while LEFT JOIN keeps it with <code>NULL</code>.',
    init: {mode: 'inner', step: 1},
    steps: [
      S('Ana (id=1) matches orders 101 and 102: two output rows.', {mode: 'inner', step: 1}),
      S('Ben (id=2) matches order 103: one more row added.', {step: 2}),
      S('Min (id=3) has no order: INNER JOIN omits her row.', {step: 3}),
      S('Ana (id=1) matches orders 101 and 102: two output rows.', {mode: 'left', step: 1}),
      S('Ben (id=2) matches order 103: one more row added.', {step: 2}),
      S('Min (id=3) has no order: LEFT JOIN keeps her with NULL.', {step: 3})
    ],
    render: s => {
      const ux = 10, uw = 166, ox = 276, ow = 194, ty = 34, rh = 28;
      let out = lab([ux, 22], 'users', 'fd4-h') + lab([ox, 22], 'orders', 'fd4-h');
      out += rect(ux, ty, uw, 24 + 3 * rh, '') + rect(ox, ty, ow, 24 + 3 * rh, '');
      out += seg([ux, ty + 24], [ux + uw, ty + 24], 'fd4-ln') + seg([ox, ty + 24], [ox + ow, ty + 24], 'fd4-ln');
      out += lab([ux + 24, ty + 16], 'id', 'fd4-ms', 0, 0, MID) + lab([ux + 104, ty + 16], 'name', 'fd4-ms', 0, 0, MID);
      out += lab([ox + 32, ty + 16], 'id', 'fd4-ms', 0, 0, MID) + lab([ox + 96, ty + 16], 'user_id', 'fd4-ms', 0, 0, MID) + lab([ox + 162, ty + 16], 'total', 'fd4-ms', 0, 0, MID);
      const ry = i => ty + 24 + i * rh;
      const a1 = Math.max(0, Math.min(1, s.step)), a2 = Math.max(0, Math.min(1, s.step - 1)), a3 = Math.max(0, Math.min(1, s.step - 2));
      if (a1 > .01) {
        out += g(a1, `<rect class="fd4-row" x="${ux + 3}" y="${ry(0) + 3}" width="${uw - 6}" height="${rh - 6}" rx="4"/>`
          + `<rect class="fd4-row" x="${ox + 3}" y="${ry(0) + 3}" width="${ow - 6}" height="${2 * rh - 6}" rx="4"/>`
          + arrow([ux + uw, ry(0) + 14], [ox - 3, ry(0) + 14], 'a')
          + arrow([ux + uw, ry(0) + 14], [ox - 3, ry(1) + 14], 'a'));
      }
      if (a2 > .01) {
        out += g(a2, `<rect class="fd4-row b" x="${ux + 3}" y="${ry(1) + 3}" width="${uw - 6}" height="${rh - 6}" rx="4"/>`
          + `<rect class="fd4-row b" x="${ox + 3}" y="${ry(2) + 3}" width="${ow - 6}" height="${rh - 6}" rx="4"/>`
          + arrow([ux + uw, ry(1) + 14], [ox - 3, ry(2) + 14], 'b'));
      }
      if (a3 > .01) {
        out += g(a3, `<rect class="fd4-row d" x="${ux + 3}" y="${ry(2) + 3}" width="${uw - 6}" height="${rh - 6}" rx="4"/>`
          + seg([ux + uw + 4, ry(2) + 14], [ox - 12, ry(2) + 14], 'fd4-ln d')
          + lab([(ux + uw + ox) / 2, ry(2) + 27], 'no match', 'fd4-s', 0, 0, MID));
      }
      users.forEach(([id, nm], i) => {
        const y = ry(i) + 18;
        out += lab([ux + 24, y], id, 'fd4-m', 0, 0, MID) + lab([ux + 104, y], nm, 'fd4-t', 0, 0, MID);
      });
      orders.forEach(([id, uid, tot], i) => {
        const y = ry(i) + 18;
        out += lab([ox + 32, y], id, 'fd4-m', 0, 0, MID) + lab([ox + 96, y], uid, 'fd4-m', 0, 0, MID) + lab([ox + 162, y], tot, 'fd4-m', 0, 0, MID);
      });
      const rx = 90, rw = 300, by = 166, brh = 22;
      const nRows = s.step < 1.5 ? 2 : s.step < 2.5 ? 3 : (s.mode === 'left' ? 4 : 3);
      out += lab([rx, by - 6], `result (${s.mode === 'inner' ? 'INNER JOIN' : 'LEFT JOIN'})`, 'fd4-h')
        + lab([rx + rw, by - 6], `${nRows} rows`, 'fd4-ms', 0, 0, END);
      out += rect(rx, by, rw, 22 + 4 * brh, '');
      out += seg([rx, by + 22], [rx + rw, by + 22], 'fd4-ln');
      out += lab([rx + 84, by + 15], 'users.name', 'fd4-ms', 0, 0, MID) + lab([rx + 224, by + 15], 'orders.total', 'fd4-ms', 0, 0, MID);
      const resRow = (idx, nm, tot, o, cls = '') => g(o,
        (cls ? `<rect class="fd4-row ${cls}" x="${rx + 4}" y="${by + 24 + idx * brh}" width="${rw - 8}" height="${brh - 4}" rx="3"/>` : '')
        + lab([rx + 84, by + 39 + idx * brh], nm, 'fd4-t', 0, 0, MID)
        + lab([rx + 224, by + 39 + idx * brh], tot, `fd4-m ${tot === 'NULL' ? 'fd4-b' : ''}`, 0, 0, MID));
      out += resRow(0, 'Ana', '$40', a1, 'a') + resRow(1, 'Ana', '$25', a1, 'a') + resRow(2, 'Ben', '$80', a2, 'b');
      if (s.mode === 'left') out += resRow(3, 'Min', 'NULL', a3, 'd');
      else if (a3 > .01) out += g(a3, lab([rx + rw / 2, by + 39 + 3 * brh], 'Min omitted (no matching order)', 'fd4-s', 0, 0, MID));
      return out;
    },
    readout: () => ''
  });
}

// 2. Transactions and ACID: Ana -> Ben $50 transfer (COMMIT vs ROLLBACK)
function devAcid(host) {
  const S = (caption, to) => ({caption, to, hold: 4});
  figure(host, {
    num: host.dataset.num, title: 'Bank transfer inside a transaction: COMMIT vs ROLLBACK', W: 480, H: 272,
    controls: choice('sc', 'Outcome', [['commit', 'Normal completion (COMMIT)'], ['rollback', 'Server crash mid-transfer (ROLLBACK)']]),
    desc: 'Left: uncommitted working balances inside the transaction. Right: committed database visible to other users. Neither half-finished state leaks out (Isolation), and a crash restores both accounts (Atomicity).',
    init: {sc: 'commit', st: 0, wa: 100, wb: 100, ca: 100, cb: 100, tag: 'BEGIN', note: 'Transaction opens; both balances start at $100.'},
    steps: [
      S('BEGIN opens the transaction. Both accounts hold $100.', {sc: 'commit', st: 0, wa: 100, wb: 100, ca: 100, cb: 100, tag: 'BEGIN', note: 'Total across both accounts: $200'}),
      S('Step 1 deducts $50 from Ana. Others still see $100 (Isolation).', {st: 1, wa: 50, wb: 100, ca: 100, cb: 100, tag: 'ISOLATION', note: 'Uncommitted change stays hidden from outside readers'}),
      S('Step 2 adds $50 to Ben inside the transaction workspace.', {st: 2, wa: 50, wb: 150, ca: 100, cb: 100, tag: 'CONSISTENCY', note: 'Workspace total restored to $200'}),
      S('COMMIT writes both changes permanently (Durability).', {st: 3, wa: 50, wb: 150, ca: 50, cb: 150, tag: 'DURABILITY', note: 'Committed permanently; survives server shutdown'}),
      S('BEGIN opens the transaction. Both accounts hold $100.', {sc: 'rollback', st: 0, wa: 100, wb: 100, ca: 100, cb: 100, tag: 'BEGIN', note: 'Total across both accounts: $200'}),
      S('Step 1 deducts $50 from Ana. Committed DB is still untouched.', {st: 1, wa: 50, wb: 100, ca: 100, cb: 100, tag: 'ISOLATION', note: 'Outside readers still see $100 and $100'}),
      S('Server crashes before Ben is credited: $50 would vanish without a transaction.', {st: 2, wa: 50, wb: 100, ca: 100, cb: 100, tag: 'CRASH', note: 'Step 2 failed; cannot commit half a transfer'}),
      S('ROLLBACK undoes step 1. Both accounts return to $100 (Atomicity).', {st: 3, wa: 100, wb: 100, ca: 100, cb: 100, tag: 'ATOMICITY', note: 'All or nothing: no money lost'})
    ],
    render: s => {
      const stepsLbl = s.sc === 'commit' ? ['BEGIN', 'Ana -$50', 'Ben +$50', 'COMMIT'] : ['BEGIN', 'Ana -$50', 'Crash', 'ROLLBACK'];
      const xs = [60, 180, 300, 420];
      let out = seg([60, 32], [420, 32], 'fd4-ln');
      stepsLbl.forEach((t, i) => {
        const cur = Math.abs(s.st - i) < .5, done = s.st > i + .4;
        const c = cur ? (s.sc === 'rollback' && i >= 2 ? 'b' : 'a') : '';
        out += `<rect class="fd4-box ${c}" x="${xs[i] - 46}" y="19" width="92" height="26" rx="13"/>`
          + lab([xs[i], 36], t, `fd4-ms ${cur ? (c === 'b' ? 'fd4-b' : 'fd4-a') : ''}`, 0, 0, MID);
        if (done && i < 3) out += seg([xs[i] + 46, 32], [xs[i + 1] - 46, 32], `fd4-ln ${s.sc === 'rollback' && i >= 1 ? 'b' : 'a'}`);
      });
      const lx = 14, rx = 274, bw = 192, by = 74, bh = 114;
      const wa = Math.round(s.wa), wb = Math.round(s.wb), ca = Math.round(s.ca), cb = Math.round(s.cb);
      const panel = (x, title, aVal, bVal, cls, sub) =>
        lab([x, by - 8], title, 'fd4-h')
        + rect(x, by, bw, bh, cls)
        + rect(x + 12, by + 14, bw - 24, 34, aVal !== 100 ? 'a' : '', 5)
        + lab([x + 24, by + 36], 'Ana', 'fd4-t') + lab([x + bw - 24, by + 36], `$${aVal}`, `fd4-m ${aVal !== 100 ? 'fd4-a' : ''}`, 0, 0, END)
        + rect(x + 12, by + 56, bw - 24, 34, bVal !== 100 ? 'b' : '', 5)
        + lab([x + 24, by + 78], 'Ben', 'fd4-t') + lab([x + bw - 24, by + 78], `$${bVal}`, `fd4-m ${bVal !== 100 ? 'fd4-b' : ''}`, 0, 0, END)
        + lab([x + bw / 2, by + 106], sub, 'fd4-ms', 0, 0, MID);

      const committed = s.sc === 'commit' && s.st > 2.5;
      const rolled = s.sc === 'rollback' && s.st > 2.5;
      out += panel(lx, 'Transaction workspace', wa, wb, s.st > .5 && !rolled ? 'a' : '', `sum = $${wa + wb}`);
      out += panel(rx, 'Committed DB (other users)', ca, cb, committed ? 'b' : '', `sum = $${ca + cb}`);

      if (committed) {
        out += arrow([lx + bw + 4, by + 56], [rx - 4, by + 56], 'a')
          + lab([240, by + 46], 'COMMIT', 'fd4-h fd4-a', 0, 0, MID);
      } else if (rolled) {
        out += arrow([rx - 4, by + 56], [lx + bw + 4, by + 56], 'b')
          + lab([240, by + 46], 'ROLLBACK', 'fd4-h fd4-b', 0, 0, MID);
      } else {
        out += seg([240, by + 10], [240, by + bh - 10], 'fd4-ln d')
          + lab([240, by + 54], 'isolated', 'fd4-s', 0, 0, MID);
      }

      out += rect(14, 206, 452, 52, committed ? 'a' : (rolled ? 'b' : 'f'));
      out += lab([28, 227], s.tag, `fd4-h ${committed ? 'fd4-a' : (rolled ? 'fd4-b' : '')}`);
      out += lab([28, 246], s.note, 'fd4-t');
      return out;
    },
    readout: () => ''
  });
}

// 3. Single SQL table growing pains vs SQL + Document Store split
function devSchemaSplit(host) {
  const S = (caption, to) => ({caption, to, hold: 4});
  figure(host, {
    num: host.dataset.num, title: 'Single SQL table versus splitting SQL and a document store', W: 480, H: 274,
    controls: choice('arch', 'Architecture', [['sql', 'Single SQL table (growing pains)'], ['split', 'SQL + Document Store split']]),
    desc: 'Fitting varied products into one SQL table creates sparse NULL columns, slow ALTER TABLE locks on 400M rows, and 90% write load on one server. Moving the catalog to a document store halves SQL load to 45%.',
    init: {arch: 'sql', st: 0, load: 45},
    steps: [
      S('One products table starts clean with shoes only.', {arch: 'sql', st: 0, load: 45}),
      S('Laptops and books add columns (up to 300); missing fields become NULL.', {st: 1, load: 72}),
      S('ALTER TABLE locks 400M rows for 6h; 1M users push SQL load to 90%.', {st: 2, load: 90}),
      S('All traffic starts on one overloaded SQL server (90% load).', {arch: 'split', st: 0, load: 90}),
      S('Move product catalog to a document store: each item keeps only its own fields.', {st: 1, load: 62}),
      S('SQL keeps users and orders (JOIN + ACID); SQL load drops to 45%.', {st: 2, load: 45})
    ],
    render: s => {
      let out = '';
      if (s.arch === 'sql') {
        const cols = ['sku', 'size', 'colors', 'cpu', 'ram_gb', 'author'];
        const xs = [16, 108, 162, 240, 304, 376, 464];
        const showExtra = Math.max(0, Math.min(1, s.st));
        const showLock = Math.max(0, Math.min(1, s.st - 1));
        out += lab([16, 22], 'products (single sql table — up to 300 columns)', 'fd4-h');
        out += rect(16, 32, 448, 120, showLock > .5 ? 'a' : '');
        out += seg([16, 56], [464, 56], 'fd4-ln');
        cols.forEach((c, i) => {
          const o = i < 3 ? 1 : showExtra;
          const cx = (xs[i] + xs[i + 1]) / 2;
          out += g(o, lab([cx, 48], c, `fd4-ms ${i >= 3 ? 'fd4-a' : ''}`, 0, 0, MID)
            + (i > 0 ? seg([xs[i], 32], [xs[i], 152], 'fd4-ln') : ''));
        });
        const rows = [
          ['sneaker-42', '42', 'red,blk', 'NULL', 'NULL', 'NULL'],
          ['notebook-11', 'NULL', 'NULL', 'M3', '16', 'NULL'],
          ['book-08', 'NULL', 'NULL', 'NULL', 'NULL', 'Jang']
        ];
        rows.forEach((r, ri) => {
          const y = 78 + ri * 30, ro = ri === 0 ? 1 : showExtra;
          out += g(ro, r.map((v, ci) => {
            const co = ci < 3 ? 1 : showExtra, cx = (xs[ci] + xs[ci + 1]) / 2;
            const isNull = v === 'NULL';
            return g(co, lab([cx, y], v, isNull ? 'fd4-ms' : 'fd4-m', 0, 0, MID));
          }).join(''));
        });
        if (showLock > .02) {
          out += g(showLock, rect(62, 160, 356, 28, 'a d', 5)
            + lab([240, 178], 'ALTER TABLE on 400M rows: 6h lock, writes queued', 'fd4-ms fd4-a', 0, 0, MID));
        }
      } else {
        const showDoc = Math.max(0, Math.min(1, s.st));
        const showFinal = Math.max(0, Math.min(1, s.st - 1));
        out += lab([16, 22], 'sql (accurate core)', 'fd4-h')
          + rect(16, 32, 198, 138, showFinal > .5 ? 'b' : 'a')
          + lab([30, 56], 'users & orders', 'fd4-t')
          + lab([30, 78], 'PK / FK constraints', 'fd4-s')
          + lab([30, 98], 'JOIN queries', 'fd4-s')
          + lab([30, 118], 'ACID transactions', 'fd4-s')
          + lab([30, 150], showFinal > .5 ? 'stabilized at 45% load' : 'currently overloaded', `fd4-ms ${showFinal > .5 ? 'fd4-b' : 'fd4-a'}`);

        out += g(showDoc,
          lab([234, 22], 'document store (catalog)', 'fd4-h')
          + rect(234, 32, 230, 138, 'a')
          + rect(244, 44, 210, 48, 'f', 5)
          + lab([252, 62], '{ "sku": "sneaker-42",', 'fd4-ms')
          + lab([252, 80], '  "size": 42, "colors": ... }', 'fd4-ms fd4-a')
          + rect(244, 100, 210, 48, 'f', 5)
          + lab([252, 118], '{ "sku": "notebook-11",', 'fd4-ms')
          + lab([252, 136], '  "cpu": "M3", "ram_gb": 16 }', 'fd4-ms fd4-b')
          + lab([349, 163], 'no NULL waste, horizontal shards', 'fd4-s', 0, 0, MID));
      }
      const load = Math.round(s.load), bx = 16, by = 216, bw = 448, bh = 22;
      const strained = load >= 75;
      out += lab([bx, by - 8], 'sql server write load (1M users)', 'fd4-h');
      out += lab([bx + bw, by - 8], `${load}%`, `fd4-m ${strained ? 'fd4-a' : 'fd4-b'}`, 0, 0, END);
      out += rect(bx, by, bw, bh, 'f', 5);
      out += `<rect class="fd4-bar ${strained ? '' : 'b'}" x="${bx}" y="${by}" width="${(bw * Math.max(0, Math.min(100, s.load)) / 100).toFixed(1)}" height="${bh}" rx="5"/>`;
      out += seg([bx + bw * .8, by - 4], [bx + bw * .8, by + bh + 4], 'fd4-ln d')
        + lab([bx + bw * .8, by + bh + 18], '80% strain threshold', 'fd4-s', 0, 0, MID);
      return out;
    },
    readout: () => ''
  });
}

// 4. Search engines: Inverted Index vs SQL LIKE '%...%' scan
function devInverted(host) {
  const S = (caption, to) => ({caption, to, hold: 4});
  const docs = [
    ['Doc 1', 'Nike red running shoes'],
    ['Doc 2', 'Adidas blue running shoes'],
    ['Doc 3', 'red short-sleeve T-shirt']
  ];
  const idx = [
    ['red', 'Doc 1, Doc 3'],
    ['running shoes', 'Doc 1, Doc 2'],
    ['Nike', 'Doc 1'],
    ['blue', 'Doc 2']
  ];
  figure(host, {
    num: host.dataset.num, title: 'Searching red running shoes: inverted index vs SQL LIKE', W: 480, H: 274,
    controls: choice('m', 'Search method', [['inv', 'Inverted index (word to docs)'], ['sql', 'SQL LIKE full table scan']]),
    desc: 'An inverted index looks up each keyword directly and intersects the document lists. SQL <code>LIKE \'%...%\'</code> must scan every row from start to finish without ranking.',
    init: {m: 'inv', st: 0},
    steps: [
      S('Query red running shoes is split into two keywords.', {m: 'inv', st: 0}),
      S('Look up red directly in the index: Doc 1 and Doc 3.', {st: 1}),
      S('Look up running shoes directly: Doc 1 and Doc 2.', {st: 2}),
      S('Intersect [1, 3] and [1, 2]: Doc 1 found immediately.', {st: 3}),
      S('SQL LIKE starts at row 1: matches, but cannot stop here.', {m: 'sql', st: 0}),
      S('Scans row 2: no match.', {st: 1}),
      S('Scans row 3: partial word match only, no relevance ranking.', {st: 2}),
      S('Must keep scanning all remaining millions of rows to the end.', {st: 3})
    ],
    render: s => {
      let out = '';
      if (s.m === 'inv') {
        const p1 = Math.max(0, Math.min(1, s.st)), p2 = Math.max(0, Math.min(1, s.st - 1)), p3 = Math.max(0, Math.min(1, s.st - 2));
        const ix = 12, iw = 224, iy = 34, rh = 30;
        out += lab([ix, 22], 'inverted index (word → docs)', 'fd4-h');
        out += rect(ix, iy, iw, 24 + 4 * rh, '');
        out += seg([ix, iy + 24], [ix + iw, iy + 24], 'fd4-ln');
        out += lab([ix + 58, iy + 16], 'keyword', 'fd4-ms', 0, 0, MID) + lab([ix + 168, iy + 16], 'documents', 'fd4-ms', 0, 0, MID);
        if (p1 > .01) out += g(p1, `<rect class="fd4-row" x="${ix + 3}" y="${iy + 27}" width="${iw - 6}" height="${rh - 6}" rx="4"/>`);
        if (p2 > .01) out += g(p2, `<rect class="fd4-row b" x="${ix + 3}" y="${iy + 27 + rh}" width="${iw - 6}" height="${rh - 6}" rx="4"/>`);
        idx.forEach(([w, ds], i) => {
          const y = iy + 43 + i * rh;
          out += lab([ix + 58, y], w, `fd4-m ${i === 0 && p1 > .5 ? 'fd4-a' : i === 1 && p2 > .5 ? 'fd4-b' : ''}`, 0, 0, MID)
            + lab([ix + 168, y], ds, 'fd4-ms', 0, 0, MID);
        });
        const qx = 266, qw = 202;
        out += lab([qx, 22], 'query lookup', 'fd4-h');
        out += rect(qx, 34, qw, 34, 'f') + lab([qx + qw / 2, 55], '"red running shoes"', 'fd4-m', 0, 0, MID);
        out += g(p1, arrow([ix + iw, iy + 39], [qx - 4, 96], 'a')
          + rect(qx, 80, qw, 32, 'a') + lab([qx + 12, 100], 'red', 'fd4-ms fd4-a') + lab([qx + qw - 12, 100], '[1, 3]', 'fd4-m', 0, 0, END));
        out += g(p2, arrow([ix + iw, iy + 69], [qx - 4, 136], 'b')
          + rect(qx, 120, qw, 32, 'b') + lab([qx + 12, 140], 'running shoes', 'fd4-ms fd4-b') + lab([qx + qw - 12, 140], '[1, 2]', 'fd4-m', 0, 0, END));
        out += g(p3, arrow([qx + qw / 2, 152], [qx + qw / 2, 192], 'a')
          + rect(12, 194, 456, 62, 'a')
          + lab([26, 215], 'intersection: [1, 3] ∩ [1, 2] = [Doc 1]', 'fd4-h fd4-a')
          + lab([26, 238], 'Doc 1 — Nike red running shoes  (instant lookup, no full scan)', 'fd4-t'));
      } else {
        const cur = s.st;
        out += lab([16, 22], "sql: SELECT * FROM products WHERE name LIKE '%red%'", 'fd4-h');
        const bx = 56, bw = 408, y0 = 36, rh = 42;
        const rows = [...docs, ['Doc 4..N', '... millions of remaining rows']];
        const py = y0 + 21 + Math.min(3, Math.max(0, cur)) * rh;
        out += arrow([14, py], [bx - 4, py], 'a');
        rows.forEach(([id, txt], i) => {
          const y = y0 + i * rh, active = Math.abs(cur - i) < .5, seen = cur > i + .4;
          const cls = i === 3 ? (active ? 'a d' : 'd') : (active ? 'a' : (seen ? 'f' : ''));
          const badge = i === 0 ? 'match' : i === 1 ? 'skip' : i === 2 ? 'partial' : 'scanning...';
          out += rect(bx, y, bw, rh - 6, cls)
            + lab([bx + 14, y + 22], id, `fd4-m ${active ? 'fd4-a' : ''}`)
            + lab([bx + 84, y + 22], txt, i === 3 ? 'fd4-s' : 'fd4-t')
            + g(seen || active ? 1 : 0, lab([bx + bw - 12, y + 22], badge, `fd4-ms ${i === 0 ? 'fd4-a' : ''}`, 0, 0, END));
        });
        out += rect(16, 212, 448, 48, 'f')
          + lab([28, 232], 'No index skip, no typo fix, no relevance score', 'fd4-t')
          + lab([28, 250], 'Leading % forces a full scan across every row.', 'fd4-s');
      }
      return out;
    },
    readout: () => ''
  });
}

register('dev-join', devJoin);
register('dev-acid', devAcid);
register('dev-schema-split', devSchemaSplit);
register('dev-inverted', devInverted);
