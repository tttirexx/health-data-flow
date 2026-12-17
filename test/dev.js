// local emulation of the Vercel deployment; LINE API calls are captured, not sent
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/hdf/vercel';
process.env.LINE_CHANNEL_ACCESS_TOKEN = 'test-token'; process.env.DEMO_PASSCODE = 'demo';
const realFetch = global.fetch; global.SENT = [];
global.fetch = async (u, o) => { if (String(u).startsWith('https://api.line.me')) { SENT.push({ u, body: JSON.parse(o.body) }); fs.writeFileSync('/tmp/line-sent.json', JSON.stringify(SENT, null, 1)); return new Response('{}', { status: 200 }); } return realFetch(u, o); };
const line = require(root + '/api/line.js');
http.createServer(async (req, res) => {
  const wrap = { status(c) { res.statusCode = c; return wrap; }, json(o) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); }, send(t) { res.end(t); }, setHeader: (a, b) => res.setHeader(a, b) };
  if (req.url.startsWith('/api/line')) { let b = ''; for await (const c of req) b += c; req.body = b ? JSON.parse(b) : undefined; return line(req, wrap); }
  const f = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('nf'); } res.end(d); });
}).listen(4173, () => console.log('up'));
