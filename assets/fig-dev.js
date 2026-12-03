// Development Study figures: URL anatomy, layers, TCP, proxies, REST URLs, JWT, and the static diagram restyle.
// Visual language: skills/conversation-to-blog/references/visual-design.md. Addresses, ports, and sequence numbers are illustrative.
const {register, figure, seg, lab, poly, op, lerp, slider, choice, reduce, again} = globalThis.FX;

if (!document.getElementById('fx-dev-style')) {
  const st = document.createElement('style');st.id = 'fx-dev-style';
  st.textContent = `.fx .fxd-t{font-family:var(--serif,Georgia,serif);font-size:14px;fill:var(--text)}
.fx .fxd-s{font-family:var(--serif,Georgia,serif);font-size:12.5px;fill:var(--muted)}
.fx .fxd-h{font:600 10.5px var(--ui,Arial,sans-serif);letter-spacing:.14em;text-transform:uppercase;fill:var(--muted)}
.fx .fxd-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:var(--text)}
.fx .fxd-a{fill:var(--accent)}.fx .fxd-b{fill:var(--viz-secondary)}.fx .fxd-m{fill:var(--muted)}
.fx .fxd-box{fill:var(--bg);stroke:var(--muted);stroke-width:1;stroke-opacity:.7}
.fx .fxd-box.on{stroke:var(--accent);stroke-width:1.6;stroke-opacity:1}
.fx .fxd-box.hid{stroke-dasharray:4 4}
.fx .fxd-fill{fill:var(--accent);fill-opacity:.07}
.fx .fxd-ln{stroke:var(--muted);stroke-width:1;fill:none}
.fx .fxd-ln.a{stroke:var(--accent);stroke-width:1.8}.fx .fxd-ln.b{stroke:var(--viz-secondary);stroke-width:1.6}
.fx .fxd-ln.t{stroke:var(--text);stroke-opacity:.55}
.fx .fxd-ln.d{stroke-dasharray:5 4}
.fx .fxd-hd{fill:var(--muted)}.fx .fxd-hd.a{fill:var(--accent)}.fx .fxd-hd.b{fill:var(--viz-secondary)}
.fx .fxd-c0{stroke:var(--muted)}.fx .fxd-c1{stroke:var(--accent)}.fx .fxd-c2{stroke:var(--viz-secondary)}.fx .fxd-c3{stroke:var(--text);stroke-opacity:.6}
.fx .fxd-tc0{fill:var(--muted)}.fx .fxd-tc1{fill:var(--accent)}.fx .fxd-tc2{fill:var(--viz-secondary)}.fx .fxd-tc3{fill:var(--text)}
.fx .fxd-brk{fill:none;stroke-width:1.2}
.fx-controls input[type=text]{display:block;width:100%;margin-top:7px;padding:7px 8px;font:13px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--text);background:transparent;border:1px solid var(--line);border-radius:4px}
.fx-controls input:disabled{opacity:.4}
/* Static diagrams in the shared visual language */
.article figure.dev-diagram svg{font-family:var(--serif,Georgia,serif)}
.article .dev-diagram .dg-box rect{fill:var(--bg);stroke:var(--muted);stroke-width:1;stroke-opacity:.7;rx:3px}
.article .dev-diagram .dg-box.hl rect{stroke:var(--accent);stroke-width:1.5;stroke-opacity:1;fill:color-mix(in srgb,var(--accent) 6%,var(--bg))}
.article .dev-diagram .dg-box.os rect{stroke:var(--viz-secondary);stroke-width:1.2;stroke-opacity:1}
.article .dev-diagram .t{font-size:14px;font-weight:400;fill:var(--text)}
.article .dev-diagram .s{font-size:12px;fill:var(--muted)}
.article .dev-diagram .dg-arrow{stroke:var(--muted);stroke-width:1}
.article .dev-diagram .dg-head{fill:var(--muted)}
.article .dev-diagram .dg-label{font-size:12px;fill:var(--muted)}
.article .dev-diagram .dg-note{font-size:12px;font-weight:400;font-style:italic;fill:var(--accent)}
.article .dev-diagram .dg-zone rect{fill:color-mix(in srgb,var(--text) 2.5%,transparent);stroke:var(--line);stroke-dasharray:none;rx:6px}
.article .dev-diagram .dg-zone text{font:600 10px var(--ui,Arial,sans-serif);letter-spacing:.14em;fill:var(--muted)}
.article .dev-diagram .dg-step{fill:var(--bg);stroke:var(--accent);stroke-width:1.2}
.article .dev-diagram .dg-stepn{fill:var(--accent);font-weight:500}
.article .dev-diagram .dg-layer rect{fill:none;stroke-width:1;rx:4px}
.article .dev-diagram .dg-layer.ip rect{stroke:var(--muted)}
.article .dev-diagram .dg-layer.tcp rect{stroke:var(--viz-secondary)}
.article .dev-diagram .dg-layer.tls rect{stroke:var(--text);stroke-opacity:.5;stroke-dasharray:4 3}
.article .dev-diagram .dg-layer.http rect{stroke:var(--accent);fill:color-mix(in srgb,var(--accent) 6%,transparent)}
.article .dev-diagram .dg-layer .s{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px}`;
  document.head.appendChild(st);
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const T = (x, y, s, cls = 'fxd-t', extra = '') => lab([x, y], esc(s), cls, 0, 0, extra);
const mid = ' text-anchor="middle"', end = ' text-anchor="end"';
function wrap(text, max) {const out = [];let line = '';for (const w of String(text).split(' ')) {if (line && (line + ' ' + w).length > max) {out.push(line);line = w;} else line = line ? line + ' ' + w : w;}if (line) out.push(line);return out;}
const para = (x, y, text, max, cls = 'fxd-t', lh = 19, extra = '') => wrap(text, max).map((l, i) => T(x, y + i * lh, l, cls, extra)).join('');
function arrow(a, b, cls = '', extra = '') {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);if (L < 1) return '';
  const d = [dx / L, dy / L], q = [-d[1], d[0]], h = Math.min(8, L * .4), base = [b[0] - h * d[0], b[1] - h * d[1]];
  return `<g${extra}>` + seg(a, base, 'fxd-ln ' + cls) + poly([b, [base[0] + h * .45 * q[0], base[1] + h * .45 * q[1]], [base[0] - h * .45 * q[0], base[1] - h * .45 * q[1]]], 'fxd-hd ' + cls.replace(/\b[dt]\b/g, '')) + '</g>';
}
const box = (x, y, w, h, cls = '') => `<rect class="fxd-box ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>`;
// Restart a timed reveal whenever its key changes; asks the engine for frames until it ends.
function replay(ms) {let last, t0 = 0;return key => {if (key !== last) {last = key;t0 = performance.now();}const v = reduce.matches ? 1 : clamp((performance.now() - t0) / ms);if (v < 1) again();return v;};}

// ---------------------------------------------------------------- 1. URL anatomy
const DEFAULT_PORT = {'http:': 80, 'https:': 443};
const URLS = ['https://shop.com/products/7?color=red', 'http://localhost:8080/posts/3', 'https://www.naver.com:443/news/list?page=2', 'http://203.0.113.10/'];
function urlParts(str) {
  let u;try {u = new URL(String(str).trim());} catch {return {error: 'This is not a complete URL. Include the protocol, for example https://'};}
  if (!DEFAULT_PORT[u.protocol]) return {error: 'Only http:// and https:// URLs are explained here.'};
  const port = u.port || String(DEFAULT_PORT[u.protocol]), implicit = !u.port;
  return {u, port, implicit, parts: [
    ['Protocol', u.protocol + '//', 0, 'The rules for the conversation. https is HTTP over TLS.'],
    ['Host', u.hostname, 1, 'Which computer. A domain name is turned into an IP address by DNS.' + (u.hostname === 'localhost' ? ' localhost means this computer itself.' : '')],
    ['Port', ':' + port, 2, implicit ? `Omitted, so the default ${port} for ${u.protocol.slice(0, -1)} is used.` : `Port ${port}: which program on that computer.`, implicit],
    ['Path', u.pathname, 3, 'Which resource. The path starts at the first / after the host.'],
    ['Query', u.search, 1, u.search ? 'Extra options as key=value pairs after ?.' : 'None here. Extra options would follow ? as key=value pairs.']]};
}
function devUrl(host) {
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 285,
    title: 'Splitting a URL into its parts',
    desc: 'Choose an example or type any URL. The address is split into the protocol, host, port, path, and query string. When the port is omitted, the browser uses the default for the protocol, shown dashed.',
    controls: choice('preset', 'Example', URLS.map(u => [u, esc(u)])) + `<label>URL<input name="url" type="text" spellcheck="false" autocomplete="off" value="${URLS[0]}"></label>`,
    init: {url: URLS[0], preset: URLS[0], reveal: 0},
    tau: {reveal: .45},
    onInput: (t, n, v) => {if (n === 'preset') t.url = v;},
    steps: [
      {caption: 'A URL is one string, but each part has its own job.', to: {url: URLS[0], preset: URLS[0], reveal: 0}},
      {caption: 'The protocol: the rules for the conversation.', to: {reveal: 1}},
      {caption: 'The host: which computer.', to: {reveal: 2}},
      {caption: 'The port: which program on that computer.', to: {reveal: 3}, hold: 4},
      {caption: 'The path: which resource.', to: {reveal: 4}},
      {caption: 'The query: extra options after ?.', to: {reveal: 5}},
      {caption: 'Typed into the address bar, this becomes one GET request.', to: {reveal: 6}, hold: 5},
      {caption: 'Here the port is written out: 8080 instead of the default 80.', to: {url: URLS[1], preset: URLS[1]}, hold: 4.5},
      {caption: 'A bare IP address works as the host. There is no query.', to: {url: URLS[3], preset: URLS[3]}, hold: 4.5}
    ],
    readout: () => '',
    render: s => {
      const r = urlParts(s.url), out = [];
      if (r.error) return T(320, 120, r.error, 'fxd-s', mid);
      const ghost = clamp(s.reveal - 2), widths = r.parts.map(([n, v, , , imp]) => imp ? v.length * ghost : v.length);
      const total = widths.reduce((a, b) => a + b, 0), cw = Math.min(13.5, 580 / Math.max(1, total)), x0 = 320 - total * cw / 2, y = 120;
      let x = x0;const focus = Math.min(4, Math.round(s.reveal) - 1);
      r.parts.forEach(([name, v, c, desc, imp], i) => {
        const w = widths[i] * cw, on = clamp(s.reveal - i), x1 = x;x += w;
        if (!v || w < .5) return;
        const cls = on > .5 ? `fxd-mono fxd-tc${c}` : 'fxd-mono';
        out.push(`<text class="${cls}" x="${x1.toFixed(1)}" y="${y}" font-size="${(cw / .6).toFixed(1)}" textLength="${w.toFixed(1)}" lengthAdjust="spacingAndGlyphs"${op(imp ? ghost * .6 : 1)}>${esc(v)}</text>`);
        if (on > .02) {
          out.push(`<path class="fxd-brk fxd-c${c}${imp ? ' fxd-ln d' : ''}" d="M${(x1 + 2).toFixed(1)},${y + 10} v6 H${(x1 + w - 2).toFixed(1)} v-6"${op(on * (imp ? .7 : 1))}/>`);
          out.push(T(x1 + w / 2, y + 34, name, `fxd-s`, mid + op(on) + (i === focus ? ' style="fill:var(--text)"' : '')));
        }
      });
      if (focus >= 0 && s.reveal < 5.6) {const [name, , , desc] = r.parts[focus];out.push(T(30, 205, name, 'fxd-h') + para(30, 228, desc, 82));}
      const fin = clamp(s.reveal - 5);
      if (fin > .01) out.push(`<g${op(fin)}>` + T(30, 205, 'The request', 'fxd-h') + para(30, 228, `Typed into the address bar, this sends GET ${r.u.pathname + r.u.search} to ${r.u.hostname} on port ${r.port}. The address bar can only send GET; POST, PUT, and DELETE come from forms, application code, or tools such as curl and Postman.`, 82) + '</g>');
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- 2. Four layers
const DEPTH = [1, 2, 3, 4, 4, 3, 2, 1, 0], LAYERS = ['HTTP', 'TLS', 'TCP', 'IP'];
const layerState = i => ({st: i, w2: +(DEPTH[i] > 1), w3: +(DEPTH[i] > 2), w4: +(DEPTH[i] > 3), pos: i < 4 ? 0 : i === 4 ? .5 : 1});
function layerMsg(s, tls) {
  return ['The browser builds an HTTP request: method, path, and headers. Nothing has been sent yet.',
    tls ? 'TLS encrypts the whole HTTP message with the session key agreed during the TLS handshake. From here on the method, path, headers, and body are unreadable from outside.' : 'With plain HTTP there is no TLS layer. The text goes down unchanged and remains readable to anyone who sees the packet.',
    'TCP adds its header: source port 52341, destination port 443, and a sequence number so the receiver can reorder, detect loss, and acknowledge.',
    'IP adds its header: source and destination IP addresses. This is the complete packet that leaves the machine.',
    `Routers between the two machines read only the destination IP and forward the packet. An observer here sees IP addresses and ports${tls ? ', but the HTTP part is ciphertext.' : ', and also the full HTTP text, including any password in the body.'}`,
    'The server’s IP layer checks that the destination address is its own and removes the IP header.',
    'The operating system’s TCP code reads destination port 443, puts the bytes in order, sends an ACK, and hands the data to the program listening on 443.',
    tls ? 'TLS decrypts the record with the same session key and recovers the original HTTP text.' : 'No TLS layer: the data is already plain HTTP.',
    'The web server receives exactly the message the browser wrote. Application code, for example a Spring controller, runs here. The response makes the same trip in reverse.'][s];
}
function devLayers(host) {
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 400,
    title: 'One request passing through four layers',
    desc: 'A single request for /posts/3. On the sending side each layer adds its own header around what it received; routers read only the outer IP header; on the receiving side each layer removes its header and hands the rest upward. Switch between HTTP and HTTPS to see what an observer on the network can read.',
    controls: choice('proto', 'Protocol', [['https', 'HTTPS'], ['http', 'HTTP (no TLS)']]) + slider('st', 'Step', 0, 8, 1, 0),
    init: {proto: 'https', ...layerState(0)},
    tau: {st: 0, pos: .7, w2: .45, w3: .45, w4: .45},
    format: (n, v) => `${v} of 8`,
    onInput: (t, n, v) => {if (n === 'st') Object.assign(t, layerState(v));},
    steps: [
      {caption: 'The browser writes an HTTP request.', to: {proto: 'https', ...layerState(0)}},
      {caption: 'Going down: TLS encrypts the message.', to: layerState(1)},
      {caption: 'TCP wraps it with ports and a sequence number.', to: layerState(2)},
      {caption: 'IP wraps it with addresses. The packet leaves.', to: layerState(3)},
      {caption: 'In transit, routers read only the outer IP header.', to: layerState(4), hold: 4.5},
      {caption: 'Going up: the server removes the IP header.', to: layerState(5)},
      {caption: 'TCP reorders, acknowledges, and hands the data to port 443.', to: layerState(6)},
      {caption: 'TLS decrypts the record.', to: layerState(7)},
      {caption: 'The web server reads the original message.', to: layerState(8)},
      {caption: 'Without TLS, an observer in transit reads the whole request.', to: {proto: 'http', ...layerState(4)}, hold: 5}
    ],
    readout: () => '',
    render: s => {
      const tls = s.proto === 'https', st = Math.round(s.st), out = [];
      const active = st < 4 ? LAYERS[st] : st === 4 ? '' : LAYERS[8 - st], side = st < 4 ? 0 : st === 4 ? -1 : 1;
      [[16, 'Client', 'browser', 0], [524, 'Server', 'shop.com', 1]].forEach(([x, n, sub, i]) => {
        out.push(T(x + 50, 44, n, 'fxd-t', mid), T(x + 50, 60, sub, 'fxd-s', mid));
        LAYERS.forEach((L, j) => {const off = L === 'TLS' && !tls, on = side === i && L === active, y = 74 + j * 38;out.push(`<g${op(off ? .3 : 1)}>` + box(x, y, 100, 30, on ? 'on' : '') + T(x + 50, y + 20, L, on ? 'fxd-t fxd-a' : 'fxd-t', mid) + '</g>');});
        out.push(arrow([x + (i ? -10 : 110), i ? 220 : 76], [x + (i ? -10 : 110), i ? 78 : 218], side === i ? 'a' : ''));
      });
      out.push(T(320, 44, side === 0 ? 'going down: wrap' : side === 1 ? 'going up: unwrap' : 'in transit', 'fxd-s', mid));
      // routers
      out.push(seg([140, 258], [500, 258], 'fxd-ln d'));
      [270, 370].forEach(x => out.push(`<circle class="fxd-box${side === -1 ? ' on' : ''}" cx="${x}" cy="258" r="9"/>`, T(x, 284, 'router', 'fxd-s', mid)));
      // packet, built from the inside out
      const encrypted = tls && st >= 1 && st <= 6, cx = lerp(285, 355, s.pos), ws = [tls ? s.w2 : 0, s.w3, s.w4];
      const info = [['TLS', 'encrypted payload'], ['TCP', 'port 52341 → 443, seq 1001'], ['IP', '192.168.0.5 → 203.0.113.10']];
      const sum = (i, j) => ws.slice(i, j).reduce((x, v) => x + v, 0), top = 18 * sum(0, 3), y0 = 150 - (54 + 26 * sum(0, 3)) / 2;
      [2, 1, 0].forEach(i => {
        const k = ws[i];if (k < .01) return;
        const rw = 210 + 28 * sum(0, i + 1), rh = 54 + 26 * sum(0, i + 1), x = cx - rw / 2, y = y0 + 18 * sum(i + 1, 3), [n, inf] = info[i];
        const style = i === 0 ? 'stroke:var(--text);stroke-opacity:.55;stroke-dasharray:4 3' : i === 1 ? 'stroke:var(--viz-secondary)' : 'stroke:var(--muted)';
        out.push(`<g${op(k)}><rect class="fxd-box" style="${style}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="3"/>` + T(x + 6, y + 13, n, 'fxd-h') + T(x + rw - 6, y + 13, inf, 'fxd-s', end + ' font-size="10.5"') + '</g>');
      });
      const hx = cx - 105, hy = y0 + top;
      out.push(`<rect class="fxd-box on" x="${hx}" y="${hy.toFixed(1)}" width="210" height="54" rx="3"/><rect class="fxd-fill" x="${hx}" y="${hy.toFixed(1)}" width="210" height="54" rx="3"/>`);
      out.push(T(hx + 8, hy + 15, 'HTTP message', 'fxd-h'));
      if (encrypted) out.push(T(hx + 8, hy + 33, '9f 3a c1 7e 02 d4 8b 55', 'fxd-mono fxd-m', ' font-size="11.5"'), T(hx + 8, hy + 47, '(encrypted)', 'fxd-s', ' font-size="11"'));
      else out.push(T(hx + 8, hy + 33, 'GET /posts/3 HTTP/1.1', 'fxd-mono', ' font-size="11.5"'), T(hx + 8, hy + 47, 'Host: shop.com', 'fxd-mono', ' font-size="11.5"'));
      out.push(T(30, 318, `Step ${st}`, 'fxd-h') + para(30, 340, layerMsg(st, tls), 84));
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- 3. TCP
const TCP_OK = [
  ['c', 'SYN, seq=1000', 'Client: let us connect; my byte numbering starts after 1000.'],
  ['s', 'SYN+ACK, seq=5000, ack=1001', 'Server: received your SYN (ack=1001 is the next number expected); my numbering starts after 5000.'],
  ['c', 'ACK, ack=5001', 'Client: received your SYN. The connection is established after these three messages.'],
  ['c', 'DATA seq=1001, 500 bytes (1001–1500)', 'The first segment carries bytes 1001 through 1500.'],
  ['s', 'ACK, ack=1501', 'Server: everything up to 1500 arrived; 1501 is next.'],
  ['c', 'DATA seq=1501, 500 bytes (1501–2000)', 'The second segment carries bytes 1501 through 2000.'],
  ['s', 'ACK, ack=2001', 'Server: everything up to 2000 arrived. All 1,000 bytes are delivered in order.']];
const TCP_LOSS = [TCP_OK[0], TCP_OK[1], TCP_OK[2],
  ['c', 'DATA seq=1001, 500 bytes (1001–1500)', 'The first data segment is dropped by a busy router. The server never sees it.', 'lost'],
  ['c', 'DATA seq=1501, 500 bytes (1501–2000)', 'The second segment arrives. The server stores it but cannot pass it up yet, because bytes 1001–1500 are missing.'],
  ['s', 'ACK, ack=1001', 'Server: I still need byte 1001. The acknowledgement number does not advance past a gap.'],
  ['c', 'DATA seq=1001 (retransmission)', 'No ACK for 1500 arrives before the timer expires, so the client resends bytes 1001–1500. The server now has 1001–2000 and replies ack=2001.', 're']];
function devTcp(host) {
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 425,
    title: 'Handshake, acknowledgements, and a lost segment',
    desc: 'The client sends 1,000 bytes as two 500-byte segments after the handshake. Turn on packet loss to see how sequence numbers and acknowledgements let TCP notice the gap and resend. Initial sequence numbers are fixed at 1000 and 5000 for readability; real ones are random.',
    controls: choice('loss', 'Network', [['ok', 'No loss'], ['loss', 'First data segment is lost']]) + slider('n', 'Step', 1, 7, 1, 1),
    init: {loss: 'ok', n: 0},
    tau: {n: .5},
    format: (k, v) => `${Math.round(v)} of 7`,
    steps: [
      {caption: 'The client asks to connect: SYN.', to: {loss: 'ok', n: 1}},
      {caption: 'The server agrees and acknowledges: SYN+ACK.', to: {n: 2}},
      {caption: 'The client acknowledges. Three messages, and the connection is open.', to: {n: 3}},
      {caption: 'Data: bytes 1001–1500.', to: {n: 4}},
      {caption: 'The server acknowledges everything up to 1500.', to: {n: 5}},
      {caption: 'Data: bytes 1501–2000.', to: {n: 6}},
      {caption: 'Everything up to 2000 arrived, in order.', to: {n: 7}, hold: 4},
      {caption: 'Rewind. This time the first data segment is lost.', to: {loss: 'loss', n: 4}, hold: 4},
      {caption: 'The second segment arrives, but it cannot be passed up yet.', to: {n: 5}},
      {caption: 'The server keeps asking for byte 1001.', to: {n: 6}},
      {caption: 'The timer expires and the client resends the missing bytes.', to: {n: 7}, hold: 5}
    ],
    readout: () => '',
    render: s => {
      const M = s.loss === 'loss' ? TCP_LOSS : TCP_OK, X1 = 150, X2 = 490, T0 = 66, G = 38, out = [];
      const bottom = T0 + G * 7 + 4;
      out.push(T(X1, 32, 'Client', 'fxd-t', mid), T(X2, 32, 'Server', 'fxd-t', mid), seg([X1, 42], [X1, bottom], 'fxd-ln t'), seg([X2, 42], [X2, bottom], 'fxd-ln t'));
      const cur = clamp(Math.ceil(s.n - .02), 1, 7) - 1;
      M.forEach(([d, label, , kind], i) => {
        const f = clamp(s.n - i);if (f < .01) return;
        const y = T0 + i * G, y2 = y + G * .6, from = d === 'c' ? X1 : X2, to = d === 'c' ? X2 : X1;
        const endF = kind === 'lost' ? .5 : 1, tf = f * endF, b = [lerp(from, to, tf), lerp(y, y2, tf)], c = i === cur ? 'a' : 'b';
        out.push(f < .98 || kind === 'lost' ? seg([from, y], b, `fxd-ln ${c}${kind === 're' ? ' d' : ''}`) : arrow([from, y], [to, y2], `${c}${kind === 're' ? ' d' : ''}`));
        if (kind === 'lost' && f > .95) out.push(T(b[0], b[1] + 6, '✕', 'fxd-t fxd-a', mid + ' font-size="17"'));
        out.push(T((X1 + X2) / 2, y - 4, label, i === cur ? 'fxd-mono fxd-a' : 'fxd-mono fxd-m', mid + ' font-size="11.5"' + op(f)));
      });
      if (s.n > .5) out.push(T(30, 360, M[cur][1], 'fxd-h') + para(30, 382, M[cur][2], 84));
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- 4. Proxies
const PROXY = {
  rev: {boxes: [['User browser', '203.0.113.20'], ['nginx', 'shop.com : 443'], ['Spring app', '127.0.0.1 : 8080']], hidden: 2, role: 'works for the server',
    hops: [[0, 1, 'The browser opens a connection to shop.com on port 443. It has no idea Spring exists.'], [1, 1, 'The server’s operating system sees destination port 443 and gives the data to nginx, the program listening on 443. nginx decrypts TLS and reads the HTTP request: the path starts with /api/.'], [1, 2, 'nginx acts as a client: it opens a new TCP connection to 127.0.0.1:8080 and sends a new HTTP request. The operating system sees port 8080 and hands it to Spring.'], [2, 0, 'Spring builds the response and returns it to nginx, which returns it to the browser over the original HTTPS connection.']],
    see: [['Browser sees', 'shop.com:443 only. The servers behind nginx, their number, and their ports stay hidden.'], ['Spring sees', 'A request from 127.0.0.1 (nginx). The real user IP is visible only if nginx passes it in a header such as X-Forwarded-For.']]},
  fwd: {boxes: [['Employee PC', '10.0.0.5 (private)'], ['Forward proxy', '198.51.100.7'], ['shop.com', '203.0.113.10 : 443']], hidden: 0, role: 'works for the client',
    hops: [[0, 1, 'The PC is configured to send every outbound request to the company proxy instead of directly to the internet.'], [1, 1, 'The proxy checks company policy: blocked sites, logging, cached files.'], [1, 2, 'The proxy opens its own connection to shop.com and sends the request in its own name.'], [2, 0, 'The response comes back to the proxy, which hands it to the PC.']],
    see: [['shop.com sees', 'Requests from 198.51.100.7, the proxy. Which employee asked stays hidden.'], ['Employee sees', 'The normal site; the proxy is mostly invisible to them.']]}};
const HOP_P = [1, 1, 2, 4];
function devProxy(host) {
  let p = 0, prev = 0;
  const xs = [105, 320, 535], px = q => {q = ((q % 4) + 4) % 4;return q <= 2 ? lerp(xs[Math.floor(Math.min(q, 1.999))], xs[Math.floor(Math.min(q, 1.999)) + 1], q - Math.floor(Math.min(q, 1.999))) : lerp(xs[2], xs[0], (q - 2) / 2);};
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 400,
    title: 'Who the proxy works for, and who gets hidden',
    desc: 'Both kinds of proxy receive a request and send a new request of their own. Choose a kind and step through the hops; the lines under the boxes say what each party can see.',
    controls: choice('kind', 'Proxy', [['rev', 'Reverse proxy (nginx in front of Spring)'], ['fwd', 'Forward proxy (company network exit)']]) + slider('hop', 'Hop', 1, 4, 1, 1),
    init: {kind: 'rev', hop: 1},
    tau: {hop: 0},
    format: (n, v) => `${v} of 4`,
    steps: [
      {caption: 'Reverse proxy: the browser connects to shop.com:443.', to: {kind: 'rev', hop: 1}},
      {caption: 'nginx receives it on 443 and reads the path.', to: {hop: 2}},
      {caption: 'nginx sends a new request of its own to Spring on 8080.', to: {hop: 3}},
      {caption: 'The response returns the same way. Spring stays hidden.', to: {hop: 4}, hold: 4.5},
      {caption: 'Forward proxy: the PC sends everything to the company proxy.', to: {kind: 'fwd', hop: 1}},
      {caption: 'The proxy applies company policy.', to: {hop: 2}},
      {caption: 'The proxy calls shop.com in its own name.', to: {hop: 3}},
      {caption: 'The response returns through the proxy. The employee stays hidden.', to: {hop: 4}, hold: 4.5}
    ],
    readout: () => '',
    render: s => {
      const K = PROXY[s.kind], h = clamp(Math.round(s.hop), 1, 4), [a, b, msg] = K.hops[h - 1], out = [];
      const target = (s.kind === 'fwd' ? 4 : 0) + HOP_P[h - 1];
      const now = performance.now(), dt = Math.min(.05, prev ? (now - prev) / 1000 : 0);prev = now;
      if (target < p - .01 || target - p > 2.01) p = Math.max(0, target - 1);
      p = reduce.matches ? target : p + (target - p) * (1 - Math.exp(-dt / .55));
      if (Math.abs(target - p) > 1e-3) again();else {p = target;prev = 0;}
      out.push(T(320, 40, K.role, 'fxd-s fxd-a', mid + ' font-style="italic"'));
      out.push(seg([xs[0] + 75, 102], [xs[1] - 75, 102], 'fxd-ln'), seg([xs[1] + 75, 102], [xs[2] - 75, 102], 'fxd-ln'));
      K.boxes.forEach(([n, addr], i) => {
        const on = i === a || i === b, hid = i === K.hidden;
        out.push(box(xs[i] - 75, 66, 150, 72, (on ? 'on' : '') + (hid ? ' hid' : '')) + T(xs[i], 96, n, 'fxd-t', mid) + T(xs[i], 116, addr, 'fxd-mono fxd-m', mid + ' font-size="11"'));
        out.push(seg([xs[i], 138], [xs[i], 160], 'fxd-ln'));
        if (hid) out.push(T(xs[i], 196, 'hidden by the proxy', 'fxd-s', mid + ' font-style="italic"'));
      });
      out.push(seg([xs[0], 160], [xs[2], 160], 'fxd-ln d'));
      out.push(`<circle class="fx-halo" cx="${px(p).toFixed(1)}" cy="160" r="${a === b ? 11 : 8}"/><circle class="fx-dot" cx="${px(p).toFixed(1)}" cy="160" r="4"/>`);
      K.see.forEach(([w, t], i) => out.push(T(30, 236 + i * 40, w, 'fxd-h') + para(150, 236 + i * 40, t, 70, 'fxd-s', 16)));
      out.push(T(30, 334, `Hop ${h}`, 'fxd-h') + para(30, 356, msg, 84));
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- 5. REST URL builder
const REST_PRESETS = [
  {label: 'Comments on post 3, newest first, page 2', a: 'list', r: 'comments', o: 'posts', oid: 3, id: 1, sort: 'latest', page: '2', tag: '', note: 'A common wrong answer is GET /posts/2. A number in the path is always an id, so that URL asks for post 2, not page 2.'},
  {label: 'Delete the profile image of user 5', a: 'delete', r: 'profile-image', o: 'users', oid: 5, id: 1, sort: '', page: '', tag: '', note: 'A common wrong answer is DELETE /users/5. That URL names user 5, so it deletes the user, not the image.'},
  {label: 'Posts by user 10 tagged spring', a: 'list', r: 'posts', o: 'users', oid: 10, id: 1, sort: '', page: '', tag: 'spring', note: 'GET /posts?userId=10&tag=spring is equally valid: it treats the author as a filter instead of a parent.'},
  {label: 'Delete comment 10', a: 'delete', r: 'comments', o: '', oid: 1, id: 10, sort: '', page: '', tag: '', note: 'DELETE /comment?id=10 uses the right method, but an id that names one resource belongs in the path.'}];
const METHOD = {list: 'GET', read: 'GET', create: 'POST', patch: 'PATCH', put: 'PUT', delete: 'DELETE'}, SING = {posts: 'post', comments: 'comment', users: 'user'};
const ACTION = {list: 'get the list', read: 'get it', create: 'create a new one in this collection', patch: 'change only the fields sent', put: 'replace it entirely', delete: 'delete it'};
function restModel(c) {
  const {a, r, o} = c, oid = Math.round(c.oid), id = Math.round(c.id), singleton = r === 'profile-image', owned = o && o !== r, warn = [], segs = [];
  if (owned) segs.push(['noun', `/${o}`, o], ['id', `/${oid}`, `${SING[o]} ${oid}`]);
  if (singleton && !owned) warn.push('A profile image belongs to a user. Choose "a user" under Belongs to.');
  segs.push(['noun', `/${r}`, singleton ? `the profile image of ${owned && o === 'users' ? 'that user' : 'it'}` : (owned ? `that ${SING[o]}'s ${r}` : r)]);
  const item = !singleton && ['read', 'patch', 'put', 'delete'].includes(a);
  if (item) segs.push(['id', `/${id}`, `${SING[r]} ${id}`]);
  if (singleton && (a === 'list' || a === 'create')) warn.push('There is only one profile image per user, so it is read, replaced, or deleted directly; a list makes no sense.');
  const qs = [['sort', c.sort], ['page', c.page], ['tag', c.tag]].filter(([, v]) => v);
  if (qs.length && a !== 'list') warn.push('Sort, page, and filters narrow a list. They are ignored for a single resource or a write.');
  const q = a === 'list' && qs.length ? '?' + qs.map(([k, v]) => `${k}=${v}`).join('&') : '';
  if (q) segs.push(['query', q, 'filtered by ' + qs.map(([k, v]) => `${k} ${v}`).join(', ')]);
  if (a === 'delete' && r === 'users') warn.push(`This deletes user ${id} entirely, which in a real service closes the account.`);
  return {method: METHOD[a], segs, warn, owned, item, action: ACTION[a]};
}
function devRest(host) {
  const rev = replay(2600), opt = (v, t) => [v, t];
  const fields = p => ({pr: String(REST_PRESETS.indexOf(p)), a: p.a, r: p.r, o: p.o, oid: p.oid, id: p.id, sort: p.sort, page: p.page, tag: p.tag});
  let lastDis = '';
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 335,
    title: 'Building a REST URL from a sentence',
    desc: 'Pick an example sentence or set the parts yourself: the target noun, what it belongs to, which one, any conditions, and the action. The URL is assembled in that order and read back in plain words. Ids that name one resource go in the path; conditions on a list go in the query string, joined by &.',
    controls: choice('pr', 'Example', [opt('', 'Custom'), ...REST_PRESETS.map((p, i) => opt(String(i), p.label))])
      + choice('a', 'Action', [opt('list', 'Get a list'), opt('read', 'Get one'), opt('create', 'Create'), opt('patch', 'Change some fields'), opt('put', 'Replace entirely'), opt('delete', 'Delete')])
      + choice('r', 'Target noun', [opt('posts', 'posts'), opt('comments', 'comments'), opt('users', 'users'), opt('profile-image', 'profile-image (one per user)')])
      + choice('o', 'Belongs to', [opt('', 'nothing'), opt('users', 'a user'), opt('posts', 'a post')])
      + slider('oid', 'Owner id', 1, 12, 1, 3) + slider('id', 'Target id', 1, 12, 1, 1)
      + choice('sort', 'Sort', [opt('', 'none'), opt('latest', 'latest')]) + choice('page', 'Page', [opt('', 'none'), opt('1', '1'), opt('2', '2'), opt('3', '3')]) + choice('tag', 'Tag', [opt('', 'none'), opt('spring', 'spring'), opt('http', 'http')]),
    init: fields(REST_PRESETS[0]),
    tau: {oid: 0, id: 0},
    onInput: (t, n, v) => {if (n === 'pr') {if (v !== '') Object.assign(t, fields(REST_PRESETS[+v]));} else t.pr = '';},
    steps: REST_PRESETS.map(p => ({caption: p.label + '.', to: fields(p), hold: 6})),
    readout: () => '',
    render: s => {
      const m = restModel(s), out = [], preset = s.pr !== '' ? REST_PRESETS[+s.pr] : null;
      const dis = `${!m.owned}${!m.item}`;
      if (dis !== lastDis) {lastDis = dis;const io = host.querySelector('[name=oid]'), ii = host.querySelector('[name=id]');if (io) io.disabled = !m.owned;if (ii) ii.disabled = !m.item;}
      const url = m.method + ' ' + m.segs.map(x => x[1]).join(''), f = rev(url) * (m.segs.length + 2);
      if (!preset) out.push(T(30, 40, 'Custom URL', 'fxd-h'));
      const total = url.length, cw = Math.min(13.5, 580 / total), y = 100;let x = 320 - total * cw / 2;
      const piece = (str, cls, k, reading) => {
        const w = str.length * cw, o = clamp(f - k);
        out.push(`<text class="fxd-mono ${cls}" x="${x.toFixed(1)}" y="${y}" font-size="${(cw / .6).toFixed(1)}" textLength="${w.toFixed(1)}" lengthAdjust="spacingAndGlyphs"${op(o)}>${esc(str)}</text>`);
        const below = cls === 'fxd-a';
        if (reading) out.push(T(x + w / 2, below ? y + 30 : y - 30, reading, below ? 'fxd-s fxd-a' : 'fxd-s', mid + op(o) + ' font-style="italic"'), seg([x + w / 2, below ? y + 9 : y - 24], [x + w / 2, below ? y + 15 : y - 18], 'fxd-ln', op(o)));
        x += w;
      };
      piece(m.method + ' ', 'fxd-a', 0, '');
      m.segs.forEach(([k, v, r], i) => piece(v, k === 'id' ? 'fxd-a' : k === 'query' ? 'fxd-b' : '', i + 1, r));
      const fin = clamp(f - m.segs.length - 1);
      out.push(`<g${op(fin)}>` + para(30, 166, `Read left to right: ${m.segs.map(x => x[2]).join(' → ')}. Action: ${m.action}.`, 84));
      let yy = 226;
      if (m.warn.length) {out.push(T(30, yy, 'Check', 'fxd-h'));const w = wrap(m.warn.join(' '), 84);w.forEach((l, i) => out.push(T(30, yy + 22 + i * 19, l, 'fxd-t fxd-a')));yy += 30 + w.length * 19;}
      if (preset) out.push(T(30, yy, 'Common mistake', 'fxd-h') + para(30, yy + 22, preset.note, 84));
      out.push('</g>');
      return out.join('');
    }
  });
}

// ---------------------------------------------------------------- 6. JWT
async function devJwt(host) {
  const enc = new TextEncoder(), b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), b64s = str => b64u(enc.encode(str));
  const SECRET = 'demo-server-secret-key', HEADER = b64s('{"alg":"HS256","typ":"JWT"}'), EXP = 1764550800, pay = u => b64s(`{"userId":${u},"exp":${EXP}}`);
  const sig = {};let crypto_ok = !!globalThis.crypto?.subtle;
  if (crypto_ok) {
    try {
      const keys = {};for (const k of [SECRET, 'guess-123']) keys[k] = await crypto.subtle.importKey('raw', enc.encode(k), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
      const sign = async (d, k) => b64u(new Uint8Array(await crypto.subtle.sign('HMAC', keys[k], enc.encode(d))));
      await Promise.all(Array.from({length: 12}, (_, i) => i + 1).flatMap(u => [SECRET, 'guess-123'].map(async k => {sig[u + k] = await sign(`${HEADER}.${pay(u)}`, k);})));
    } catch {crypto_ok = false;}
  }
  const rev = replay(700);
  figure(host, {
    num: host.dataset.num || 1, W: 640, H: 375,
    title: 'Why an edited JWT is rejected',
    desc: 'The server issued a token for user 7 and signed it with a secret key that only the server holds. Change the user id inside the token, as a client could, and choose how the signature is produced. The server recomputes HMAC-SHA256 over the header and payload with its own key and compares. The signatures are computed in your browser; the key used here is a demonstration value.',
    controls: slider('u', 'userId written in the token', 1, 12, 1, 7) + choice('sig', 'Signature attached', [['orig', 'The original signature from the server'], ['leak', 'Re-signed by an attacker who stole the key'], ['guess', 'Re-signed with a guessed key']]),
    init: {u: 7, sig: 'orig', split: 0, check: 0},
    tau: {u: 0, split: .5, check: .45},
    onInput: (t, n) => {t.split = 1;t.check = 1;},
    steps: [
      {caption: 'The server issued this token for user 7.', to: {u: 7, sig: 'orig', split: 0, check: 0}},
      {caption: 'Three parts: header, payload, signature. The first two are only encoded, not encrypted.', to: {split: 1}, hold: 4.5},
      {caption: 'The server recomputes the signature with its own key. They match.', to: {check: 1}, hold: 4},
      {caption: 'A client edits the payload to say user 9 and keeps the signature.', to: {u: 9, check: 0}, hold: 4},
      {caption: 'The recomputed signature no longer matches: rejected.', to: {check: 1}, hold: 4.5},
      {caption: 'Re-signing with a guessed key does not help.', to: {sig: 'guess'}, hold: 4.5},
      {caption: 'Only the real key forges a valid token, which is why a leaked key must be replaced.', to: {sig: 'leak'}, hold: 5.5}
    ],
    readout: () => '',
    render: s => {
      if (!crypto_ok) return T(320, 160, 'This browser does not expose Web Crypto here, so signatures cannot be computed.', 'fxd-s', mid);
      const u = Math.round(s.u), P = pay(u), orig = sig[7 + SECRET], attached = s.sig === 'orig' ? orig : sig[u + (s.sig === 'leak' ? SECRET : 'guess-123')], expected = sig[u + SECRET];
      const ok = attached === expected, edited = u !== 7, flash = rev(`${u}|${s.sig}`), sp = s.split, out = [];
      const line = (y, str, cls, name, dec, decCls) => {
        out.push(T(30, y, str, `fxd-mono ${sp > .5 ? cls : ''}`, ' font-size="12"'));
        out.push(`<g${op(sp)}>` + T(30, y - 15, name, 'fxd-h') + (dec ? T(370, y, dec, `fxd-mono ${decCls || 'fxd-m'}`, ' font-size="11.5"') : '') + '</g>');
      };
      out.push(T(30, 36, 'Token', 'fxd-h', op(1 - sp)));
      line(70, HEADER + '.', '', 'Header', '{"alg":"HS256","typ":"JWT"}');
      line(110, P + '.', edited ? 'fxd-a' : '', 'Payload', `{"userId":${u},"exp":${EXP}}`, edited ? 'fxd-a' : 'fxd-m');
      line(150, attached, 'fxd-b', 'Signature', s.sig === 'orig' ? 'signed by the server for user 7' : s.sig === 'leak' ? 're-signed with the stolen key' : 're-signed with a guessed key', 'fxd-s');
      if (edited && flash < 1) out.push(`<rect class="fxd-fill" x="26" y="96" width="320" height="20" rx="2"${op((1 - flash) * 2)}/>`);
      const c = s.check;
      out.push(`<g${op(c)}>` + seg([30, 178], [610, 178], 'fxd-ln', ' stroke-opacity=".4"'));
      out.push(T(30, 206, 'Attached', 'fxd-s') + T(150, 206, attached, 'fxd-mono fxd-b', ' font-size="12"'));
      out.push(T(30, 230, 'Recomputed', 'fxd-s') + T(150, 230, expected, `fxd-mono ${ok ? 'fxd-b' : 'fxd-a'}`, ' font-size="12"') + T(150, 248, 'HMAC-SHA256(header.payload, server key)', 'fxd-s', ' font-size="11"'));
      out.push(T(600, 220, ok ? '=' : '≠', ok ? 'fxd-t fxd-b' : 'fxd-t fxd-a', end + ' font-size="22"'));
      out.push(T(30, 286, ok ? `Accepted: request handled as user ${u}` : 'Rejected: 401 Unauthorized', ok ? 'fxd-t fxd-b' : 'fxd-t fxd-a', ' font-size="17"'));
      const why = ok ? (s.sig === 'leak' && edited ? `The attacker had the real key, so the forged token for user ${u} is indistinguishable from a genuine one. This is why a leaked key must be replaced immediately, which invalidates every token already issued.` : 'The payload is exactly what the server signed, so the signatures match.')
        : (s.sig === 'orig' ? `The payload now says user ${u}, but the signature was computed for user 7. Without the server's key a matching signature cannot be produced. Only this edited request is rejected; the original token still works.` : 'A guessed key produces a different signature, so the forgery is detected.');
      out.push(para(30, 312, why, 84) + '</g>');
      return out.join('');
    }
  });
}

register('dev-url', devUrl);
register('dev-layers', devLayers);
register('dev-tcp', devTcp);
register('dev-proxy', devProxy);
register('dev-rest', devRest);
register('dev-jwt', devJwt);
