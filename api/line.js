// The Health Data Flow — LINE Official Account alert sender (Vercel serverless function).
// GET  /api/line  -> { configured, passcodeRequired }
// POST /api/line  -> sends a Flex Message alert card from the Official Account.
//   Env: LINE_CHANNEL_ACCESS_TOKEN (required), LINE_TO_USER_ID (optional: push to one user; otherwise broadcast to all followers),
//        DEMO_PASSCODE (optional: required in the x-demo-passcode header), APP_URL (optional: link on the card).
const SEV = [
  { c: '#10B981', en: 'Normal', th: 'ปกติ', ja: '正常' },
  { c: '#F59E0B', en: 'Watch', th: 'เฝ้าระวัง', ja: '注意' },
  { c: '#F97316', en: 'Act', th: 'ต้องทำ', ja: '対応' },
  { c: '#EF4444', en: 'Emergency', th: 'ฉุกเฉิน', ja: '緊急' }
];
const LBL = {
  en: { patient: 'Patient', time: 'Time', next: 'Next step', help: 'What helps', open: 'Open dashboard', foot: 'Simulated data · suggestion, not a diagnosis', live: 'Your own data · suggestion, not a diagnosis' },
  th: { patient: 'ผู้ป่วย', time: 'เวลา', next: 'ขั้นตอนถัดไป', help: 'สิ่งที่ช่วยได้', open: 'เปิดแดชบอร์ด', foot: 'ข้อมูลจำลอง · เป็นคำแนะนำ ไม่ใช่การวินิจฉัย', live: 'ข้อมูลของคุณ · เป็นคำแนะนำ ไม่ใช่การวินิจฉัย' },
  ja: { patient: '患者', time: '時刻', next: '次の一歩', help: '役立つこと', open: 'ダッシュボードを開く', foot: '模擬データ・提案であり診断ではありません', live: 'ご自身のデータ・提案であり診断ではありません' }
};
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

function flex(p) {
  const lang = LBL[p.lang] ? p.lang : 'en';
  const L = LBL[lang];
  const s = SEV[Math.max(0, Math.min(3, p.severity | 0))];
  const row = (k, v) => ({ type: 'box', layout: 'baseline', spacing: 'sm', contents: [
    { type: 'text', text: k, size: 'sm', color: '#64748B', flex: 2 },
    { type: 'text', text: v || '—', size: 'sm', color: '#1E293B', flex: 5, wrap: true }] });
  const body = [
    { type: 'text', text: clip(p.title, 80), weight: 'bold', size: 'xl', wrap: true, color: '#1E293B' },
    { type: 'text', text: clip(p.status, 400), size: 'sm', wrap: true, color: '#334155', margin: 'md' },
    { type: 'separator', margin: 'lg' },
    { type: 'box', layout: 'vertical', margin: 'lg', spacing: 'sm', contents: [row(L.patient, clip(p.patient, 60)), row(L.time, clip(p.time, 30))] },
    { type: 'box', layout: 'vertical', margin: 'lg', paddingAll: '12px', cornerRadius: '10px', backgroundColor: '#E4EFE8', borderColor: '#B9D6C5', borderWidth: '1px', contents: [
      { type: 'text', text: L.next, size: 'xs', color: '#2A5A4F', weight: 'bold' },
      { type: 'text', text: clip(p.action, 300), size: 'md', weight: 'bold', color: '#163D36', wrap: true, margin: 'xs' }] }
  ];
  if (p.advice) body.push({ type: 'box', layout: 'vertical', margin: 'md', paddingAll: '12px', cornerRadius: '10px', backgroundColor: '#DDE7F2', contents: [
    { type: 'text', text: L.help, size: 'xs', color: '#3E5F86', weight: 'bold' },
    { type: 'text', text: clip(p.advice, 300), size: 'sm', color: '#1E293B', wrap: true, margin: 'xs' }] });
  const bubble = {
    type: 'bubble', size: 'mega',
    header: { type: 'box', layout: 'horizontal', backgroundColor: '#B9D6C5', paddingAll: '16px', contents: [
      { type: 'box', layout: 'vertical', flex: 4, contents: [
        { type: 'text', text: 'Everwell', color: '#163D36', weight: 'bold', size: 'md' },
        { type: 'text', text: 'Health alert', color: '#2F5A4E', size: 'xs' }] },
      { type: 'box', layout: 'vertical', flex: 3, backgroundColor: s.c, cornerRadius: '20px', paddingAll: '6px', justifyContent: 'center', contents: [
        { type: 'text', text: s[lang], color: '#FFFFFF', weight: 'bold', size: 'sm', align: 'center' }] }] },
    body: { type: 'box', layout: 'vertical', paddingAll: '18px', backgroundColor: '#F8F7F2', borderColor: s.c, borderWidth: '4px', contents: body },
    footer: { type: 'box', layout: 'vertical', spacing: 'sm', backgroundColor: '#F8F7F2', contents: [
      ...(p.url ? [{ type: 'button', style: 'primary', color: '#163D36', height: 'sm', action: { type: 'uri', label: L.open, uri: p.url } }] : []),
      { type: 'text', text: p.live ? L.live : L.foot, size: 'xxs', color: '#94A3B8', align: 'center', wrap: true }] }
  };
  return { type: 'flex', altText: clip(`[${s[lang]}] ${p.title} — ${p.patient}`, 400), contents: bubble };
}

module.exports = async (req, res) => {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const pass = process.env.DEMO_PASSCODE;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ configured: !!token, passcodeRequired: !!pass, mode: process.env.LINE_TO_USER_ID ? (String(process.env.LINE_TO_USER_ID).includes(',') ? 'multicast' : 'push') : 'broadcast' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!token) return res.status(503).json({ error: 'LINE_CHANNEL_ACCESS_TOKEN is not set' });
  if (pass && req.headers['x-demo-passcode'] !== pass) return res.status(401).json({ error: 'passcode' });
  let p = req.body;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
  if (!p || !p.title) return res.status(400).json({ error: 'title required' });
  let url = clip(p.url || process.env.APP_URL || '', 900);
  if (!/^https:\/\//.test(url)) url = '';
  const msg = flex({ ...p, url });
  // LINE_TO_USER_ID: one ID (push), several IDs separated by commas (multicast), or empty (broadcast to all followers)
  const ids = String(process.env.LINE_TO_USER_ID || '').split(/[\s,]+/).filter((x) => /^U[0-9a-f]{32}$/.test(x));
  const to = ids.length === 1 ? ids[0] : null;
  const endpoint = ids.length > 1 ? 'https://api.line.me/v2/bot/message/multicast' : to ? 'https://api.line.me/v2/bot/message/push' : 'https://api.line.me/v2/bot/message/broadcast';
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(ids.length > 1 ? { to: ids, messages: [msg] } : to ? { to, messages: [msg] } : { messages: [msg] })
  });
  const text = await r.text();
  if (!r.ok) return res.status(502).json({ error: 'LINE API error', status: r.status, detail: text.slice(0, 500) });
  return res.status(200).json({ ok: true, mode: ids.length > 1 ? 'multicast' : to ? 'push' : 'broadcast', recipients: ids.length || 'all' });
};
module.exports.flex = flex;
