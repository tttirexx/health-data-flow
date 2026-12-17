// POST /api/line-me  { alert_id }   Authorization: Bearer <Supabase access token of the signed-in person>
// Sends that person's own Act / Emergency alert as a Flex card to the LINE account they linked
// (and only to it). The link code is checked with the channel secret, so nobody can point alerts at a stranger.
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
  const alertId = body && Number(body.alert_id);
  if (!Number.isInteger(alertId) || alertId <= 0) return res.status(400).json({ error: 'alert_id' });
  const H = { apikey: key, Authorization: auth, 'Content-Type': 'application/json' };
  // Row Level Security means these reads only ever return the caller's own rows.
  const get = async (path) => { const r = await fetch(url + path, { headers: H }); return r.ok ? r.json() : null; };
  const prof = await get('/rest/v1/profiles?select=user_id,display_name,lang,line_link,line_alerts&limit=1');
  const p = prof && prof[0];
  if (!p) return res.status(401).json({ error: 'sign in' });
  const to = checkLink(p.line_link);
  if (!p.line_alerts || !to) return res.status(409).json({ error: 'LINE not linked' });
  const al = await get(`/rest/v1/alerts?select=id,user_id,time,severity,title,msg,action,line_sent&id=eq.${alertId}&limit=1`);
  const a = al && al[0];
  if (!a) return res.status(404).json({ error: 'alert' });
  if (a.line_sent) return res.status(200).json({ ok: true, already: true });
  if (a.severity < 2) return res.status(400).json({ error: 'only Act and Emergency alerts are sent' });
  // A caregiver who logged for the person they care for gets the card with that person's name on it.
  let patient = p.display_name || '—';
  if (a.user_id && a.user_id !== p.user_id) {
    const r = await fetch(url + '/rest/v1/rpc/patient_list', { method: 'POST', headers: H, body: '{}' });
    const list = r.ok ? await r.json() : [];
    const m = Array.isArray(list) && list.find((x) => x.user_id === a.user_id);
    patient = (m && m.display_name) || '—';
  }
  const lang = ['en', 'th', 'ja'].includes(p.lang) ? p.lang : 'en';
  const when = new Date(a.time).toLocaleString(lang === 'th' ? 'th-TH' : lang === 'ja' ? 'ja-JP' : 'en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const appUrl = env('APP_URL') ? env('APP_URL').replace(/\/+$/, '') + '/app' : (host ? `https://${host}/app` : '');
  const msg = flex({ live: true, lang, severity: a.severity, title: a.title, status: a.msg, action: a.action, patient, time: when, url: appUrl });
  const r = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ to, messages: [msg] })
  });
  if (!r.ok) return res.status(502).json({ error: 'LINE API error', status: r.status, detail: (await r.text()).slice(0, 300) });
  await fetch(`${url}/rest/v1/alerts?id=eq.${alertId}`, { method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify({ line_sent: true }) });
  return res.status(200).json({ ok: true });
};
