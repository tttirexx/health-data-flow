// GET /api/config -> public settings for the signed-in app. The anon (publishable) key is safe to share:
// Row Level Security in supabase/schema.sql decides what each signed-in person can read or write.
const { supabaseUrl, supabaseAnon, env } = require('./_shared');
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const url = supabaseUrl(), key = supabaseAnon();
  res.status(200).json({
    accounts: !!(url && key), supabaseUrl: url || null, supabaseAnonKey: key || null,
    line: !!env('LINE_CHANNEL_ACCESS_TOKEN'), lineLinking: !!(env('LINE_CHANNEL_ACCESS_TOKEN') && env('LINE_CHANNEL_SECRET')),
    lineAddUrl: env('LINE_ADD_FRIEND_URL') || 'https://line.me/R/ti/p/@097ftnlu'
  });
};
