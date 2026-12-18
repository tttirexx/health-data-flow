// Local stand-in for Vercel + Supabase (Auth + a PostgREST subset with per-user row security) + LINE API capture.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = '/home/user/hdf/vercel';
const PORT = 4174, BASE = `http://127.0.0.1:${PORT}`;
process.env.SUPABASE_URL = BASE + '/sb'; process.env.SUPABASE_ANON_KEY = 'anon-test';
process.env.LINE_CHANNEL_ACCESS_TOKEN = 'line-test'; process.env.LINE_CHANNEL_SECRET = 'secret-test';
const SENT = []; global.SENT = SENT;
const realFetch = global.fetch;
global.fetch = async (u, o) => { if (String(u).startsWith('https://api.line.me')) { SENT.push({ u, body: JSON.parse(o.body) }); fs.writeFileSync('/tmp/live-line.json', JSON.stringify(SENT, null, 1)); return new Response('{}', { status: 200 }); } return realFetch(u, o); };
const fns = { config: require(root + '/api/config.js'), 'line-me': require(root + '/api/line-me.js'), 'line-webhook': require(root + '/api/line-webhook.js') };

const users = {}; const tokens = {}; const db = { profiles: [], chartevents: [], prescriptions: [], emar: [], alerts: [], audit_view_logs: [], care_team: [], care_logs: [] }; let seq = 1, subj = 20000001;
const send = (res, code, obj, hdr) => { res.writeHead(code, Object.assign({ 'content-type': 'application/json' }, hdr || {})); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
const issue = (u) => { const t = 'tok' + crypto.randomBytes(8).toString('hex'); const r = 'ref' + crypto.randomBytes(8).toString('hex'); tokens[t] = u.id; tokens[r] = u.id; return { access_token: t, refresh_token: r, expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: pub(u) }; };
const pub = (u) => ({ id: u.id, email: u.email, user_metadata: u.meta });
function filt(rows, q) {
  for (const [k, v] of q) {
    if (['select', 'order', 'limit'].includes(k)) continue;
    const [op, ...rest] = v.split('.'); const val = rest.join('.');
    rows = rows.filter((r) => { const x = r[k]; if (op === 'eq') return String(x) === val; if (op === 'gte') return String(x) >= val; if (op === 'lte') return String(x) <= val; return true; });
  }
  const o = q.get('order'); if (o) { const [c, d] = o.split('.'); rows = rows.slice().sort((a, b) => (a[c] > b[c] ? 1 : -1) * (d === 'desc' ? -1 : 1)); }
  if (q.get('limit')) rows = rows.slice(0, +q.get('limit'));
  return rows;
}
const DEF = { care_team: () => ({}), profiles: (u) => ({ subject_id: subj++, role: 'patient', line_alerts: false, lang: 'en', created_at: new Date().toISOString() }), chartevents: () => ({ storetime: new Date().toISOString() }), prescriptions: () => ({ starttime: new Date().toISOString(), stoptime: null, prn: false, slots: [] }), emar: () => ({ charttime: new Date().toISOString() }), alerts: () => ({ time: new Date().toISOString(), status: 'active', line_sent: false }), audit_view_logs: () => ({ timestamp: new Date().toISOString() }), care_logs: () => ({ time: new Date().toISOString() }) };

async function body(req) { const c = []; for await (const x of req) c.push(x); const s = Buffer.concat(c).toString(); try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE); const p = url.pathname;
  if (p.startsWith('/api/')) {
    const name = p.slice(5); const fn = fns[name]; if (!fn) return send(res, 404, { error: 'nf' });
    const wrap = { status(c) { res.statusCode = c; return wrap; }, json(o) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); }, send(t) { res.end(String(t)); }, setHeader: (a, b) => res.setHeader(a, b) };
    if (name !== 'line-webhook') req.body = await body(req);
    return fn(req, wrap);
  }
  if (p.startsWith('/sb/')) {
    if (req.headers.apikey !== 'anon-test') return send(res, 401, { message: 'no apikey' });
    const auth = (req.headers.authorization || '').replace('Bearer ', ''); const me = tokens[auth];
    if (p.startsWith('/sb/auth/v1/')) {
      const op = p.slice(12); const b = await body(req);
      if (op === 'signup') { if (Object.values(users).some((u) => u.email === b.email)) return send(res, 422, { msg: 'User already registered' }); const u = { id: crypto.randomUUID(), email: b.email, pw: b.password, meta: b.data || {} }; users[u.id] = u; return send(res, 200, issue(u)); }
      if (op === 'token' && url.searchParams.get('grant_type') === 'password') { const u = Object.values(users).find((x) => x.email === b.email && x.pw === b.password); return u ? send(res, 200, issue(u)) : send(res, 400, { error_description: 'Invalid login credentials' }); }
      if (op === 'token') { const id = tokens[b.refresh_token]; return id ? send(res, 200, issue(users[id])) : send(res, 400, { error_description: 'bad refresh' }); }
      if (op === 'user' && req.method === 'GET') return me ? send(res, 200, pub(users[me])) : send(res, 401, { msg: 'jwt' });
      if (op === 'user' && req.method === 'PUT') { if (!me) return send(res, 401, {}); users[me].pw = b.password; return send(res, 200, pub(users[me])); }
      if (op === 'recover') return send(res, 200, {});
      if (op === 'logout') { delete tokens[auth]; return send(res, 204); }
      return send(res, 404, {});
    }
    if (p.startsWith('/sb/rest/v1/')) {
      if (!me) return send(res, 401, { message: 'JWT required' });
      const t = p.slice(12);
      if (t.startsWith('rpc/')) {
        const fn = t.slice(4); const b = (await body(req)) || {}; const prof = (id) => db.profiles.find((x) => x.user_id === id) || {};
        if (fn === 'grant_access') {
          if ((prof(me).role || 'patient') !== 'patient') return send(res, 400, { message: 'Only patient accounts can share their record.' });
          const v = Object.values(users).find((u) => u.email.toLowerCase() === String(b.p_email).trim().toLowerCase());
          if (!v) return send(res, 400, { message: 'No Everwell account uses that email yet. Ask them to sign up first.' });
          if (prof(v.id).role !== b.p_role) return send(res, 400, { message: `That account is not registered as a ${b.p_role}.` });
          let c = db.care_team.find((x) => x.patient_id === me && x.viewer_id === v.id);
          if (c) Object.assign(c, { viewer_role: b.p_role, active: true }); else db.care_team.push(c = { id: seq++, patient_id: me, viewer_id: v.id, viewer_role: b.p_role, active: true, updated_at: new Date().toISOString() });
          db.audit_view_logs.push({ id: seq++, user_id: me, viewer_id: me, section_viewed: 'Sharing', action: 'grant ' + b.p_role, timestamp: new Date().toISOString() });
          return send(res, 200, c.id);
        }
        if (fn === 'my_team') return send(res, 200, db.care_team.filter((c) => c.patient_id === me).map((c) => ({ ...c, display_name: prof(c.viewer_id).display_name, email: users[c.viewer_id].email })));
        if (fn === 'viewer_names') return send(res, 200, db.care_team.filter((c) => c.patient_id === me).map((c) => ({ viewer_id: c.viewer_id, display_name: prof(c.viewer_id).display_name, viewer_role: c.viewer_role })));
        if (fn === 'alert_line_targets') { const al = db.alerts.find((x) => x.id === Number(b.p_alert)); const cg = (pid) => db.care_team.some((c) => c.patient_id === pid && c.viewer_id === me && c.active && c.viewer_role === 'caregiver'); if (!al || !(al.user_id === me || cg(al.user_id))) return send(res, 200, []); const ids = [al.user_id].concat(db.care_team.filter((c) => c.patient_id === al.user_id && c.active && c.viewer_role === 'caregiver').map((c) => c.viewer_id)); return send(res, 200, ids.map(prof).filter((p) => p && p.line_link).map((p) => ({ viewer_id: p.user_id, line_link: p.line_link, lang: p.lang, line_alerts: p.line_alerts, patient_name: prof(al.user_id).display_name, is_self: p.user_id === me, is_patient: p.user_id === al.user_id }))); }
        if (fn === 'patient_list') return send(res, 200, db.care_team.filter((c) => c.viewer_id === me && c.active).map((c) => { const p = prof(c.patient_id); return { user_id: p.user_id, subject_id: p.subject_id, display_name: p.display_name, birth_year: p.birth_year, sex: p.sex, conditions: p.conditions, allergies: p.allergies, emergency_name: p.emergency_name, emergency_phone: p.emergency_phone, viewer_role: c.viewer_role }; }));
        return send(res, 404, { message: 'no fn' });
      }
      if (!db[t]) return send(res, 404, { message: 'no table' });
      const q = url.searchParams; const rep = (req.headers.prefer || '').includes('representation');
      const has = (pid) => db.care_team.some((c) => c.patient_id === pid && c.viewer_id === me && c.active);
      const care = (pid) => db.care_team.some((c) => c.patient_id === pid && c.viewer_id === me && c.active && c.viewer_role === 'caregiver');
      const CARE_T = ['chartevents', 'emar', 'alerts', 'care_logs'];
      const doc = (pid) => db.care_team.some((c) => c.patient_id === pid && c.viewer_id === me && c.active && c.viewer_role === 'doctor');
      const canAdd = (pid) => (CARE_T.includes(t) && care(pid)) || (t === 'prescriptions' && doc(pid));
      const mine = t === 'care_team' ? db.care_team.filter((c) => c.patient_id === me) : db[t].filter((r) => r.user_id === me);
      const readable = t === 'care_team' ? db.care_team.filter((c) => c.patient_id === me || c.viewer_id === me) : ['chartevents', 'prescriptions', 'emar', 'alerts', 'care_logs'].includes(t) ? db[t].filter((r) => r.user_id === me || has(r.user_id)) : t === 'audit_view_logs' ? db[t].filter((r) => r.user_id === me) : mine;
      if (t === 'rpc') {}
      if (req.method === 'GET') return send(res, 200, filt(readable, q));
      if (req.method === 'POST' && t === 'audit_view_logs') { const b = await body(req); if (b.viewer_id !== me || !(b.user_id === me || has(b.user_id))) return send(res, 403, { message: 'new row violates row-level security policy' }); const row = Object.assign({ id: seq++ }, DEF[t](), b); db[t].push(row); return send(res, 201, rep ? [row] : undefined); }
      if (req.method === 'POST' && t === 'care_team') return send(res, 403, { message: 'permission denied for table care_team' });
      if (req.method === 'GET') return send(res, 200, filt(mine, q));
      const b = await body(req);
      if (req.method === 'POST' && (Array.isArray(b) ? b : [b]).some((r) => r.user_id && r.user_id !== me && !canAdd(r.user_id))) return send(res, 403, { message: 'new row violates row-level security policy for table "' + t + '"' });
      if (req.method === 'POST') { const rows = (Array.isArray(b) ? b : [b]).map((r) => { if (r.user_id && r.user_id !== me && !canAdd(r.user_id)) throw new Error('rls'); return Object.assign({ id: t === 'profiles' ? undefined : seq++, user_id: me }, DEF[t](), t === 'profiles' ? {} : t === 'prescriptions' ? { prescribed_by: me } : { entered_by: me }, r); }); if (t === 'profiles') rows.forEach((r) => { if (!['patient', 'caregiver', 'doctor'].includes(r.role)) r.role = 'patient'; }); db[t].push(...rows); return send(res, 201, rep ? rows : undefined); }
      if (req.method === 'PATCH') { const rows = filt(t === 'alerts' ? db[t].filter((r) => r.user_id === me || care(r.user_id)) : t === 'prescriptions' ? db[t].filter((r) => r.user_id === me || doc(r.user_id)) : mine, q); rows.forEach((r) => Object.assign(r, b)); return send(res, 200, rep ? rows : undefined); }
      if (req.method === 'DELETE') { const rows = filt(mine, q); db[t] = db[t].filter((r) => rows.indexOf(r) < 0); return send(res, 204); }
    }
    return send(res, 404, {});
  }
  if (p === '/__db') return send(res, 200, { users: Object.values(users).map(pub), db });
  let f = path.join(root, p === '/' ? 'index.html' : p); if (!path.extname(f)) f += '.html';
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('nf'); } res.setHeader('content-type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); res.end(d); });
}).listen(PORT, () => console.log('up ' + BASE));
