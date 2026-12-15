// Shared helpers for the serverless functions (files starting with _ are not routes on Vercel).
const crypto = require('crypto');
const env = (...names) => { for (const n of names) if (process.env[n]) return process.env[n]; return ''; };
const supabaseUrl = () => env('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
const supabaseAnon = () => env('SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
// A LINE link code proves the person really messaged our Official Account: userId + HMAC(channel secret).
const linkSig = (userId) => crypto.createHmac('sha256', env('LINE_CHANNEL_SECRET')).update('everwell-link:' + userId).digest('hex').slice(0, 16);
const makeLink = (userId) => (env('LINE_CHANNEL_SECRET') && /^U[0-9a-f]{32}$/.test(userId || '') ? `${userId}.${linkSig(userId)}` : '');
const checkLink = (code) => {
  const m = /^(U[0-9a-f]{32})\.([0-9a-f]{16})$/.exec(String(code || '').trim());
  if (!m || !env('LINE_CHANNEL_SECRET')) return '';
  const want = linkSig(m[1]);
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2])) ? m[1] : '';
};
async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return null; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'); } catch (e) { return null; }
}
module.exports = { env, supabaseUrl, supabaseAnon, makeLink, checkLink, readJson };
