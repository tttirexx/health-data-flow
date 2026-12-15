// LINE webhook (set it in LINE Developers → Messaging API → Webhook URL: https://<app>/api/line-webhook).
// When someone adds the Official Account, or sends "link" / "id" / "เชื่อม" / "連携", it replies with:
//  - a link code for the signed-in Everwell app (Profile → LINE alerts), so alerts go to that person only;
//  - their LINE user ID, for the demo's LINE_TO_USER_ID setting.
// Signatures are verified with LINE_CHANNEL_SECRET (required: without it nothing is answered).
const crypto = require('crypto');
const { makeLink } = require('./_shared');
const ASK = /^(link|id|code|เชื่อม|เชื่อมต่อ|รหัส|連携|コード)$/i;
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret) return res.status(200).send('LINE_CHANNEL_SECRET not set');
  const sig = crypto.createHmac('sha256', secret).update(raw).digest('base64');
  const given = String(req.headers['x-line-signature'] || '');
  if (sig.length !== given.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(given))) return res.status(401).send('bad signature');
  let body = {}; try { body = JSON.parse(raw.toString('utf8')); } catch (e) { }
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  for (const ev of body.events || []) {
    const uid = ev.source && ev.source.userId;
    const asked = ev.type === 'follow' || (ev.type === 'message' && ev.message && ASK.test(String(ev.message.text || '').trim()));
    if (!token || !ev.replyToken || !uid || !asked) continue;
    const code = makeLink(uid);
    const text = 'Everwell alerts / การแจ้งเตือน Everwell\n\n' +
      'To get your own health alerts here, sign in to Everwell → Profile → LINE alerts and paste this link code:\n' +
      'รับการแจ้งเตือนของคุณเองที่นี่: เข้าสู่ระบบ Everwell → โปรไฟล์ → การแจ้งเตือน LINE แล้ววางรหัสนี้\n\n' + code +
      '\n\nLINE user ID (for the demo): ' + uid;
    await fetch('https://api.line.me/v2/bot/message/reply', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ replyToken: ev.replyToken, messages: [{ type: 'text', text }] })
    });
  }
  return res.status(200).send('ok');
};
module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
