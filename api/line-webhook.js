// Optional LINE webhook: when someone adds the Official Account, reply with their LINE user ID
// so it can be set as LINE_TO_USER_ID for one-to-one push alerts. Signature is verified with LINE_CHANNEL_SECRET.
const crypto = require('crypto');
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (secret) {
    const sig = crypto.createHmac('sha256', secret).update(raw).digest('base64');
    if (sig !== req.headers['x-line-signature']) return res.status(401).send('bad signature');
  }
  let body = {}; try { body = JSON.parse(raw.toString('utf8')); } catch (e) { }
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  for (const ev of body.events || []) {
    if (!token || !ev.replyToken || !(ev.type === 'follow' || (ev.type === 'message' && ev.message && /^id$/i.test(ev.message.text || '')))) continue;
    await fetch('https://api.line.me/v2/bot/message/reply', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ replyToken: ev.replyToken, messages: [{ type: 'text', text: `Welcome to The Health Data Flow alerts (simulated data).\nYour LINE user ID: ${ev.source && ev.source.userId}` }] })
    });
  }
  return res.status(200).send('ok');
};
module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
