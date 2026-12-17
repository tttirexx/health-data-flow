// POST /api/line-me  { alert_id, test? }   Authorization: Bearer <Supabase access token of the signed-in person>
// Sends an Act / Emergency alert as a Flex card from the Everwell LINE Official Account to the patient
// and to every active caregiver who linked LINE and left LINE alerts on. Doctors are not included.
// Each link code is checked with the channel secret, so nobody can point alerts at a stranger.
// With test: true only the caller gets it (the "Send a test alert" button).
const { supabaseUrl, supabaseAnon, checkLink, readJson, env } = require('./_shared');
const { flex } = require('./line');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const token = env('LINE_CHANNEL_ACCESS_TOKEN'), url = supabaseUrl(), key = supabaseAnon();
  if (!token || !url || !key) return res.status(503).json({ error: 'not configured' });
  const auth = String(req.headers.authorization || '');
  if (!/^Bearer [\w.-]+$/.test(auth)) return res.status(401).json({ error: 'sign in' });
  const body = await readJson(req);
  const alertId = body && Number(body.alert_id), test = !!(body && body.test);
  if (!Number.isInteger(alertId) || alertId <= 0) return res.status(400).json({ error: 'alert_id' });
  // Optional wording from the app, per language: "self" for the patient ("your blood pressure"),
  // "other" for caregivers ("Peam's blood pressure"). Plain text only, length-capped.
  const cut = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);
  const pick = (who, lang) => { const x = body && body.texts && body.texts[who] && body.texts[who][lang]; return x && typeof x === 'object' ? { title: cut(x.title, 120), msg: cut(x.msg, 300), action: cut(x.action, 400) } : null; };
  const H = { apikey: key, Authorization: auth, 'Content-Type': 'application/json' };
  // Row Level Security: the caller only reads alerts they own or may see.
  const al = await fetch(`${url}/rest/v1/alerts?select=id,user_id,time,severity,title,msg,action,line_sent&id=eq.${alertId}&limit=1`, { headers: H });
  const a = al.ok ? (await al.json())[0] : null;
  if (!a) return res.status(404).json({ error: 'alert' });
  if (a.line_sent && !test) return res.status(200).json({ ok: true, already: true, sent: 0 });
  if (a.severity < 2) return res.status(400).json({ error: 'only Act and Emergency alerts are sent' });
  const tr = await fetch(`${url}/rest/v1/rpc/alert_line_targets`, { method: 'POST', headers: H, body: JSON.stringify({ p_alert: alertId }) });
  if (!tr.ok) return res.status(tr.status === 401 ? 401 : 502).json({ error: 'targets', detail: (await tr.text()).slice(0, 200) });
  const rows = (await tr.json()) || [];
  const targets = rows.filter((t) => (test ? t.is_self : t.line_alerts)).map((t) => ({ ...t, to: checkLink(t.line_link) })).filter((t) => t.to);
  if (!targets.length) return res.status(409).json({ error: 'LINE not linked', sent: 0 });
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const appUrl = env('APP_URL') ? env('APP_URL').replace(/\/+$/, '') + '/app' : (host ? `https://${host}/app` : '');
  let sent = 0, caregivers = 0; const errors = [];
  for (const t of targets) {
    const lang = ['en', 'th', 'ja'].includes(t.lang) ? t.lang : 'en';
    const when = new Date(a.time).toLocaleString(lang === 'th' ? 'th-TH' : lang === 'ja' ? 'ja-JP' : 'en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const tx = pick(t.is_patient ? 'self' : 'other', lang) || { title: a.title, msg: a.msg, action: a.action };
    const msg = flex({ live: true, lang, severity: a.severity, title: tx.title || a.title, status: tx.msg || a.msg, action: tx.action || a.action, patient: t.patient_name || '—', time: when, url: appUrl });
    const r = await fetch('https://api.line.me/v2/bot/message/push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ to: t.to, messages: [msg] }) });
    if (r.ok) { sent++; if (!t.is_patient) caregivers++; } else errors.push(r.status);
  }
  if (!sent) return res.status(502).json({ error: 'LINE API error', status: errors[0] });
  if (!test) await fetch(`${url}/rest/v1/alerts?id=eq.${alertId}`, { method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify({ line_sent: true }) });
  return res.status(200).json({ ok: true, sent, caregivers });
};
