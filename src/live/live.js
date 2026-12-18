/* Everwell signed-in app: real accounts (Supabase Auth) and real data (Supabase Postgres with Row Level Security).
   Same pipeline as the prototype, for one person's own record:
   Collect (log form) → Verify (range check + device tag) → Govern (only you can read your rows) →
   Archive (MIMIC-IV-shaped tables) → Interpret & Act (tier vs thresholds and your own 30-day baseline, one next step).
   Protect: every export/delete is written to audit_view_logs; LINE alerts go only to the account you linked. */
(function () {
  'use strict';
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const KEY = 'ew-live-v1';

  // ---------- local state ----------
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  const st = {
    cfg: null, session: saved.session || null, lang: saved.lang || ((navigator.language || '').startsWith('th') ? 'th' : (navigator.language || '').startsWith('ja') ? 'ja' : 'en'),
    profile: null, role: 'patient', signRole: saved.signRole || 'patient', team: [], patients: [], viewing: saved.viewing || null, names: {}, viewed: {}, readings: [], rx: [], emar: [], alerts: [], audit: [], loaded: false, metric: 'bp', toast: null, modal: null, busy: false, flash: null, last: null
  };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ session: st.session, lang: st.lang, langChosen: !!saved.langChosen, signRole: st.signRole, viewing: st.viewing })); } catch (e) { } };

  // ---------- helpers ----------
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L3 = (en, th, ja) => (st.lang === 'th' ? th : st.lang === 'ja' ? (ja == null ? en : ja) : en);
  const loc = () => L3('en-GB', 'th-TH', 'ja-JP');
  const pad = (n) => String(n).padStart(2, '0');
  const fT = (ms) => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const fD = (ms) => new Date(ms).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' });
  const fDT = (ms) => fD(ms) + ' · ' + fT(ms);
  const dayStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const localInput = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const P = {
    home: 'M3 11l9-8 9 8M5 10v10h14V10', plus: 'M12 5v14M5 12h14', pill: 'M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7zM8.5 8.5l7 7', chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7',
    user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', check: 'M5 12l5 5L20 7', alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
    lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4', info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01', x: 'M6 6l12 12M18 6L6 18', msg: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.4A8 8 0 1121 12z',
    out: 'M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3', file: 'M6 2h9l5 5v15H6zM14 2v6h6', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
    users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 3.5a4 4 0 010 7.5M22 21a7 7 0 00-5-6.7', steth: 'M6 3v6a5 5 0 0010 0V3M11 14v2a5 5 0 0010 0v-2M21 12a2 2 0 100-4 2 2 0 000 4z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2', play: 'M8 5l11 7-11 7z',
    meal: 'M7 3v8a2 2 0 004 0V3M9 11v10M16 3c-2 2-2 6 0 8v10', bed: 'M3 18V8M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5M7 12a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
    back: 'M12 2.5a2 2 0 100 4 2 2 0 000-4zM10 21l1-6-2-4 1-3.5M14 21l-1-6 1.5-3.5L13 8M8 11l2.5-3h3l2 2.5', walk: 'M13 4a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM9 21l3-7 3 3v4M7 11l3-4 4 1 2 4M12 14l-2-3'
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.info}"/></svg>`;
  const logo = () => `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#163D36"/><path d="M5 17h5l2.5-6 4 11 3-8 2 3H27" fill="none" stroke="#B9D6C5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // ---------- measures (MIMIC-IV d_items itemids) ----------
  const M = {
    sbp: { itemid: 220179, uom: 'mmHg', name: ['BP systolic', 'ความดันตัวบน', '収縮期血圧'], range: [50, 260], hi: [140, 160, 180], lo: [100, 90, 80], sdMin: 6 },
    dbp: { itemid: 220180, uom: 'mmHg', name: ['BP diastolic', 'ความดันตัวล่าง', '拡張期血圧'], range: [30, 160], hi: [90, 100, 120], sdMin: 4 },
    hr: { itemid: 220045, uom: 'bpm', name: ['Heart rate', 'ชีพจร', '心拍数'], range: [20, 250], hi: [100, 120, 140], lo: [55, 45, 40], sdMin: 5 },
    glu: { itemid: 220621, uom: 'mg/dL', name: ['Blood sugar', 'น้ำตาลในเลือด', '血糖値'], range: [20, 700], hi: [180, 250, 350], lo: [70, 60, 54], sdMin: 10 },
    spo2: { itemid: 220277, uom: '%', name: ['Oxygen (SpO2)', 'ออกซิเจน (SpO2)', '酸素飽和度 (SpO2)'], range: [50, 100], lo: [94, 92, 88], sdMin: 1 },
    temp: { itemid: 223762, uom: '°C', name: ['Temperature', 'อุณหภูมิ', '体温'], range: [30, 43], hi: [37.5, 38.5, 39.5], lo: [35.5, 35, 34], sdMin: 0.3, step: '0.1' },
    weight: { itemid: 224639, uom: 'kg', name: ['Weight', 'น้ำหนัก', '体重'], range: [2, 300], sdMin: 0.8, step: '0.1' },
    pain: { itemid: 223791, uom: '/10', name: ['Pain', 'ความปวด', '痛み'], range: [0, 10], hi: [5, 7, 9], sdMin: 1 }
  };
  const KEYS = Object.keys(M);
  const BY_ITEM = {}; KEYS.forEach((k) => (BY_ITEM[M[k].itemid] = k));
  const mn = (k) => M[k].name[{ en: 0, th: 1, ja: 2 }[st.lang] || 0];
  const SOURCES = {
    validated: { ver: 'verified', label: ['Validated home device (cuff, glucometer, thermometer)', 'อุปกรณ์ที่บ้านที่ผ่านการรับรอง (เครื่องวัดความดัน น้ำตาล ปรอท)', '認証済みの家庭用機器（血圧計・血糖計・体温計）'] },
    watch: { ver: 'verified', label: ['Smartwatch / wearable', 'สมาร์ทวอทช์ / อุปกรณ์สวมใส่', 'スマートウォッチ／ウェアラブル'] },
    other: { ver: 'unverified', label: ['Other device (pharmacy, borrowed, unsure)', 'อุปกรณ์อื่น (ร้านยา ยืมมา ไม่แน่ใจ)', 'その他の機器（薬局・借り物・不明）'] },
    self: { ver: 'self', label: ['How I feel (self-reported)', 'ความรู้สึกของฉัน (รายงานเอง)', '自己申告'] }
  };
  const SEVN = [['Normal', 'ปกติ', '正常'], ['Watch', 'เฝ้าระวัง', '注意'], ['Act', 'ต้องทำ', '対応'], ['Emergency', 'ฉุกเฉิน', '緊急']];
  const sevBadge = (s) => `<span class="sev s${s}"><i></i>${esc(SEVN[s][{ en: 0, th: 1, ja: 2 }[st.lang] || 0])}</span>`;
  const verChip = (v) => v === 'verified' ? `<span class="chip verified">${L3('Device verified', 'ยืนยันจากอุปกรณ์', '機器確認済み')}</span>` : v === 'unverified' ? `<span class="chip unverified">${L3('Unverified · re-check', 'ยังไม่ยืนยัน · วัดซ้ำ', '未確認・再測定')}</span>` : `<span class="chip self">${L3('Self-reported', 'รายงานเอง', '自己申告')}</span>`;
  const SLOTS = [['08:00', 'Morning', 'เช้า', '朝'], ['12:00', 'Noon', 'กลางวัน', '昼'], ['18:00', 'Evening', 'เย็น', '夕'], ['21:00', 'Bedtime', 'ก่อนนอน', '就寝前']];
  const slotName = (s) => { const f = SLOTS.find((x) => x[0] === s); return f ? L3(f[1], f[2], f[3]) : s; };

  // ---------- Supabase over plain fetch (Auth + PostgREST) ----------
  function friendly(raw, code) {
    const m = String(raw || '');
    if (code === 'invalid_credentials' || /invalid login credentials/i.test(m)) return L3('Email or password is not right. Check for typos, or tap “Forgot password?” to set a new one.', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง ตรวจการพิมพ์ หรือกด “ลืมรหัสผ่าน?” เพื่อตั้งใหม่', 'メールまたはパスワードが違います。入力を確認するか「パスワードを忘れた？」から再設定してください。');
    if (code === 'email_not_confirmed' || /email not confirmed/i.test(m)) return L3('Please confirm your email first: open the link we emailed you. You can send it again below.', 'กรุณายืนยันอีเมลก่อน: เปิดลิงก์ในอีเมล หรือส่งใหม่ด้านล่าง', 'まずメールの確認リンクを開いてください。下から再送できます。');
    if (/invalid api key|no api key/i.test(m)) return L3('The site’s Supabase key is wrong. The owner needs to check SUPABASE_ANON_KEY in Vercel and redeploy.', 'คีย์ Supabase ของเว็บไม่ถูกต้อง เจ้าของเว็บต้องตรวจ SUPABASE_ANON_KEY ใน Vercel แล้ว deploy ใหม่', 'サイトのSupabaseキーが違います。管理者はVercelのSUPABASE_ANON_KEYを確認して再デプロイしてください。');
    if (/rate limit|too many/i.test(m)) return L3('Too many emails or attempts just now. Wait a few minutes and try again.', 'ส่งอีเมลหรือพยายามบ่อยเกินไป รอสักครู่แล้วลองใหม่', '試行が多すぎます。数分待ってから再度お試しください。');
    if (/already registered|already exists/i.test(m)) return L3('That email already has an account. Log in instead, or use “Forgot password?”.', 'อีเมลนี้มีบัญชีแล้ว ให้เข้าสู่ระบบ หรือใช้ “ลืมรหัสผ่าน?”', 'このメールは登録済みです。ログインするか「パスワードを忘れた？」を使ってください。');
    return m;
  }
  const here = () => location.origin + location.pathname;
  const api = {
    hdr(auth) { const h = { apikey: st.cfg.supabaseAnonKey, 'Content-Type': 'application/json' }; if (auth && st.session) h.Authorization = 'Bearer ' + st.session.access_token; return h; },
    async auth(path, body, method) {
      const r = await fetch(st.cfg.supabaseUrl + '/auth/v1/' + path, { method: method || 'POST', headers: this.hdr(method === 'PUT' || path === 'logout'), body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const raw = j.msg || j.error_description || j.message || j.error || ('HTTP ' + r.status); const e = new Error(friendly(raw, j.error_code || j.code)); e.raw = raw; e.code = j.error_code || j.code; throw e; }
      return j;
    },
    async fresh() {
      const s = st.session; if (!s) return false;
      if (s.expires_at && s.expires_at * 1000 - Date.now() > 60000) return true;
      try { setSession(await this.auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token })); return true; } catch (e) { signedOut(); return false; }
    },
    async rest(method, path, body, prefer) {
      if (!(await this.fresh())) throw new Error(L3('Please sign in again.', 'กรุณาเข้าสู่ระบบอีกครั้ง', 'もう一度ログインしてください。'));
      const h = this.hdr(true); if (prefer) h.Prefer = prefer;
      const r = await fetch(st.cfg.supabaseUrl + '/rest/v1/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 401) { signedOut(); throw new Error(L3('Please sign in again.', 'กรุณาเข้าสู่ระบบอีกครั้ง', 'もう一度ログインしてください。')); }
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
      if (!r.ok) { const m = (j && (j.message || j.hint)) || ('HTTP ' + r.status); if (/permission denied/i.test(m)) { const e = new Error(L3('The database setup is not finished. The site owner needs to run the latest schema.sql in Supabase once more.', 'ฐานข้อมูลยังตั้งค่าไม่เสร็จ เจ้าของเว็บต้องรัน schema.sql ล่าสุดใน Supabase อีกครั้ง', 'データベースの設定が未完了です。管理者はSupabaseで最新のschema.sqlをもう一度実行してください。')); e.raw = m; throw e; } throw new Error(m); }
      return j;
    },
    sel: (t, q) => api.rest('GET', t + '?' + q),
    rpc: (fn, args) => api.rest('POST', 'rpc/' + fn, args || {}),
    ins: (t, row) => api.rest('POST', t, row, 'return=representation'),
    upd: (t, q, row) => api.rest('PATCH', t + '?' + q, row, 'return=representation'),
    del: (t, q) => api.rest('DELETE', t + '?' + q, null, 'return=minimal')
  };
  function setSession(j) {
    if (!j || !j.access_token) return;
    st.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user || (st.session && st.session.user) || null };
    persist();
  }
  function signedOut() { st.session = null; st.profile = null; st.loaded = false; st.team = []; st.patients = []; st.viewed = {}; st.names = {}; st.readings = []; st.rx = []; st.emar = []; st.alerts = []; st.audit = []; persist(); }
  const uid = () => st.session && st.session.user && st.session.user.id;

  // ---------- data ----------
  const ROLES = { patient: ['Patient', 'ผู้ป่วย', '患者', 'user'], caregiver: ['Caregiver', 'ผู้ดูแล', '介護者', 'users'], doctor: ['Doctor', 'แพทย์', '医師', 'steth'] };
  const roleName = (r) => { const x = ROLES[r] || ROLES.patient; return L3(x[0], x[1], x[2]); };
  const ro = () => st.role !== 'patient';
  // who can add to the record being shown: the patient, or a caregiver they have switched on
  const cw = () => st.role === 'patient' || (st.role === 'caregiver' && !!st.viewing);
  const rid = () => (st.role === 'patient' ? uid() : st.viewing);
  // who can add or stop medicines: the patient, or a doctor they have switched on
  const md = () => st.role === 'patient' || (st.role === 'doctor' && !!st.viewing);
  const rxBy = (id) => (!id || id === st.viewing || (st.role === 'patient' && id === uid())) ? '' : ' · ' + L3('added by ', 'เพิ่มโดย ', '追加：') + (id === uid() ? L3('you', 'คุณ', 'あなた') : ((st.names[id] && st.names[id].display_name) || L3('a doctor', 'แพทย์', '医師')));
  const CARE = [['eat', 'meal', ['Eating properly', 'กินได้ดี', 'しっかり食べた']], ['restless', 'alert', ['Restless / irritable', 'กระสับกระส่าย/หงุดหงิด', '落ち着きがない / いらいら']], ['night', 'bed', ['Night waking', 'ตื่นกลางคืน', '夜中に起きる']], ['backpain', 'back', ['Back pain', 'ปวดหลัง', '腰痛']], ['fall', 'walk', ['Fall / wandering risk', 'เสี่ยงหกล้ม/เดินหาย', '転倒 / 徘徊リスク']]];
  const careName = (k) => { const c = CARE.find((x) => x[0] === k); return c ? L3(...c[2]) : L3('Other', 'อื่นๆ', 'その他'); };
  const careIcon = (k) => { const c = CARE.find((x) => x[0] === k); return c ? c[1] : 'plus'; };
  // name of whoever entered a row: you, the patient, or a caregiver from the team list
  const byName = (id) => {
    if (!id || id === uid()) return L3('you', 'คุณ', 'あなた');
    if (id === st.viewing) { const p = pat(); return (p && p.display_name) || L3('the patient', 'ผู้ป่วย', '本人'); }
    const n = st.names[id] || st.team.find((m) => m.viewer_id === id);
    return (n && n.display_name) || L3('caregiver', 'ผู้ดูแล', '介護者');
  };
  const pat = () => (st.role === 'patient' ? st.profile : st.patients.find((p) => p.user_id === st.viewing)) || null;
  async function loadAll() {
    const pr = await api.sel('profiles', `select=*&user_id=eq.${uid()}&limit=1`);
    st.profile = pr && pr[0];
    if (!st.profile) {
      const meta = (st.session.user && st.session.user.user_metadata) || {};
      const role = ROLES[meta.role] ? meta.role : (ROLES[st.signRole] ? st.signRole : 'patient');
      const row = { user_id: uid(), role, display_name: String(meta.display_name || '').slice(0, 80) || null, lang: st.lang, consent_at: meta.consent_at || new Date().toISOString() };
      let rows; try { rows = await api.ins('profiles', row); } catch (e) { if (!/role/.test(e.message)) throw e; delete row.role; rows = await api.ins('profiles', row); }
      st.profile = rows && rows[0];
      await audit('Account', 'create ' + role);
    }
    if (st.profile && st.profile.lang && !saved.langChosen) st.lang = st.profile.lang;
    st.role = ROLES[st.profile && st.profile.role] ? st.profile.role : 'patient';
    st.viewed = {};
    if (st.role === 'patient') {
      st.viewing = uid();
      const [, team, names, au] = await Promise.all([loadRecord(uid()), api.rpc('my_team'), api.rpc('viewer_names'), api.sel('audit_view_logs', `select=*&user_id=eq.${uid()}&order=timestamp.desc&limit=40`)]);
      st.team = team || []; st.names = {}; (names || []).forEach((n) => (st.names[n.viewer_id] = n)); st.audit = au || [];
    } else {
      st.patients = (await api.rpc('patient_list')) || [];
      if (!st.patients.some((p) => p.user_id === st.viewing)) st.viewing = st.patients[0] ? st.patients[0].user_id : null;
      if (st.viewing) await loadRecord(st.viewing); else { st.readings = []; st.rx = []; st.emar = []; st.alerts = []; st.care = []; }
      st.audit = [];
    }
    persist();
    st.loaded = true;
  }
  async function loadRecord(pid) {
    const since = new Date(Date.now() - 90 * DAY).toISOString(), u = `user_id=eq.${pid}`;
    const [rd, rx, em, al, cl] = await Promise.all([
      api.sel('chartevents', `select=*&${u}&charttime=gte.${since}&order=charttime.desc&limit=2000`),
      api.sel('prescriptions', `select=*&${u}&order=starttime.asc`),
      api.sel('emar', `select=*&${u}&charttime=gte.${new Date(Date.now() - 31 * DAY).toISOString()}&order=charttime.desc`),
      api.sel('alerts', `select=*&${u}&order=time.desc&limit=50`),
      api.sel('care_logs', `select=*&${u}&time=gte.${new Date(Date.now() - 31 * DAY).toISOString()}&order=time.desc&limit=200`).catch(() => [])
    ]);
    st.readings = (rd || []).map((r) => ({ ...r, t: Date.parse(r.charttime), k: BY_ITEM[r.itemid], v: Number(r.valuenum) })).filter((r) => r.k).sort((a, b) => b.t - a.t || b.id - a.id);
    st.rx = rx || []; st.emar = (em || []).map((e) => ({ ...e, t: Date.parse(e.charttime), sch: e.scheduletime ? Date.parse(e.scheduletime) : null }));
    st.alerts = (al || []).map((a) => ({ ...a, t: Date.parse(a.time) }));
    st.care = (cl || []).map((c) => ({ ...c, t: Date.parse(c.time) }));
  }
  // a caregiver or doctor opening a section is written to the patient's access log (once per section per visit)
  function logView(section) {
    if (!ro() || !st.viewing) return; const k = st.viewing + '|' + section; if (st.viewed[k]) return; st.viewed[k] = 1;
    api.ins('audit_view_logs', { user_id: st.viewing, viewer_id: uid(), section_viewed: section, action: 'view' }).catch(() => { });
  }
  async function audit(section, action) { try { const r = await api.ins('audit_view_logs', { user_id: uid(), viewer_id: uid(), section_viewed: section, action }); if (r && r[0] && st.role === 'patient') st.audit.unshift(r[0]); } catch (e) { } }

  // ---------- Verify + Interpret ----------
  function baseline(k, before) {
    const xs = st.readings.filter((r) => r.k === k && r.t < before && r.t > before - 30 * DAY && r.verification !== 'rejected').map((r) => r.v);
    if (xs.length < 7) return null;
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.max(M[k].sdMin, Math.sqrt(xs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (xs.length - 1)));
    return { mean, sd, n: xs.length };
  }
  function tierOf(k, v) {
    const m = M[k]; let t = 0, dir = null;
    if (m.hi) for (let i = 2; i >= 0; i--) if (v >= m.hi[i]) { t = i + 1; dir = 'hi'; break; }
    if (m.lo && !t) for (let i = 2; i >= 0; i--) if (m.lo[i] && v <= m.lo[i]) { t = i + 1; dir = 'lo'; break; }
    return { t, dir };
  }
  function evaluate(vals, time) {
    const items = [];
    Object.keys(vals).forEach((k) => {
      const v = vals[k]; const b = baseline(k, time); const tr = tierOf(k, v);
      const z = b ? (v - b.mean) / b.sd : 0;
      let tier = tr.t, dir = tr.dir, unusual = false;
      if (!tier && b && Math.abs(z) >= 2.5 && k !== 'weight') { tier = 1; dir = z > 0 ? 'hi' : 'lo'; unusual = true; }
      if (k === 'weight' && b && Math.abs(v - b.mean) >= 2) { tier = 1; dir = v > b.mean ? 'hi' : 'lo'; unusual = true; }
      items.push({ k, v, tier, dir, z, base: b, unusual });
    });
    const sev = items.reduce((m, i) => Math.max(m, i.tier), 0);
    return { items, sev };
  }
  // the same advice about someone else: "your blood pressure" becomes "Peam's blood pressure"
  function third(text, name, lang) {
    if (!text || !name) return text;
    const l = lang || st.lang;
    if (l === 'th') return text.replace(/ของคุณ/g, 'ของ' + name).replace(/คุณ/g, name);
    if (l === 'ja') return text.replace(/あなたの/g, name + 'さんの').replace(/あなた/g, name + 'さん').replace(/いつも/g, name + 'さんのいつも').replace(new RegExp(name + 'さんの' + name + 'さんのいつも', 'g'), name + 'さんのいつも');
    return text.replace(/\bIf you feel\b/g, `If ${name} feels`).replace(/\bif you are\b/gi, `if ${name} is`).replace(/\bfor you\b/g, `for ${name}`)
      .replace(/\bYour\b/g, `${name}'s`).replace(/\byour\b/g, `${name}'s`).replace(/\byou\b/g, name);
  }
  const thirdNs = (ns, name, lang) => (name ? { title: third(ns.title, name, lang), msg: third(ns.msg, name, lang), action: third(ns.action, name, lang) } : ns);
  // name of the patient when someone else is looking, else null
  const aboutName = () => (st.role === 'patient' ? null : ((pat() && pat().display_name) || null));
  // the alert text in every language, about "you" and about the patient by name, for LINE
  function lineTexts(ev, name) {
    const keep = st.lang, out = { self: {}, other: {} };
    try { ['en', 'th', 'ja'].forEach((l) => { st.lang = l; const ns = nextStep(ev); out.self[l] = ns; out.other[l] = thirdNs(ns, name || L3('the patient', 'ผู้ป่วย', 'ご本人'), l); }); } finally { st.lang = keep; }
    return out;
  }
  function nextStep(ev) {
    const w = ev.items.slice().sort((a, b) => b.tier - a.tier || Math.abs(b.z) - Math.abs(a.z))[0];
    if (!ev.sev || !w) return { title: L3('All good — readings in your usual range', 'ปกติดี — ค่าอยู่ในช่วงปกติของคุณ', '良好 — いつもの範囲内です'), msg: L3('Nothing to do now. Keep logging so Everwell learns your normal.', 'ตอนนี้ไม่ต้องทำอะไร บันทึกต่อไปเพื่อให้ระบบรู้จักค่าปกติของคุณ', '今は何もしなくて大丈夫。記録を続けるとあなたの「いつも」を学習します。'), action: L3('Keep monitoring as usual', 'ติดตามต่อตามปกติ', 'いつも通り経過観察') };
    const isBp = w.k === 'sbp' || w.k === 'dbp';
    const val = `${isBp ? L3('Blood pressure', 'ความดัน', '血圧') : mn(w.k)} ${isBp ? bpText(ev) : w.v + (M[w.k].uom === '/10' ? '/10' : ' ' + M[w.k].uom)}`;
    const msg = w.unusual ? L3(`${val} is unusual for you (your usual is about ${fmtV(w.k, w.base.mean)}).`, `${val} ผิดไปจากปกติของคุณ (ปกติประมาณ ${fmtV(w.k, w.base.mean)})`, `${val}はいつもと違います（普段は約${fmtV(w.k, w.base.mean)}）。`)
      : w.dir === 'lo' ? L3(`${val} is lower than the safe range.`, `${val} ต่ำกว่าช่วงปลอดภัย`, `${val}は安全範囲より低めです。`) : L3(`${val} is higher than the safe range.`, `${val} สูงกว่าช่วงปลอดภัย`, `${val}は安全範囲より高めです。`);
    const k = w.k === 'dbp' ? 'sbp' : w.k, hi = w.dir !== 'lo';
    const A = {
      sbp: hi ? [`Sit and rest 15 minutes, then measure again. If it stays high, contact your clinic today.`, `นั่งพัก 15 นาทีแล้ววัดซ้ำ ถ้ายังสูงให้ติดต่อคลินิกวันนี้`, `15分座って休み、もう一度測定。高いままなら今日中にクリニックへ連絡。`]
        : [`Sit or lie down, drink water and stand up slowly. Measure again in 15 minutes.`, `นั่งหรือนอนพัก ดื่มน้ำ ลุกช้าๆ แล้ววัดซ้ำใน 15 นาที`, `座るか横になり、水を飲み、ゆっくり立ち上がる。15分後に再測定。`],
      hr: hi ? [`Rest 10 minutes and measure again. Avoid coffee and energy drinks today.`, `พัก 10 นาทีแล้ววัดซ้ำ งดกาแฟและเครื่องดื่มชูกำลังวันนี้`, `10分休んで再測定。今日はコーヒーやエナジードリンクを控えて。`]
        : [`If you feel dizzy or faint, sit down and contact your doctor today.`, `ถ้าเวียนหัวหรือจะเป็นลม ให้นั่งลงและติดต่อแพทย์วันนี้`, `めまいや失神しそうなら座って、今日中に医師へ連絡。`],
      glu: hi ? [`Drink water, take your medicines as prescribed and re-test in 2 hours.`, `ดื่มน้ำ กินยาตามที่แพทย์สั่ง แล้ววัดซ้ำใน 2 ชั่วโมง`, `水を飲み、処方どおり服薬し、2時間後に再測定。`]
        : [`Have 15 g of fast sugar now (½ glass of juice) and re-test in 15 minutes.`, `กินน้ำตาลเร็ว 15 กรัมทันที (น้ำผลไม้ครึ่งแก้ว) แล้ววัดซ้ำใน 15 นาที`, `すぐにブドウ糖15g（ジュース半分）をとり、15分後に再測定。`],
      spo2: [[`Sit upright, warm your hands and measure again in 10 minutes. Call 1669 if you are short of breath.`, `นั่งตัวตรง ทำมือให้อุ่น แล้ววัดซ้ำใน 10 นาที ถ้าหายใจลำบากโทร 1669`, `背筋を伸ばして座り、手を温めて10分後に再測定。息苦しければ1669へ。`]][0],
      temp: hi ? [`Rest, drink fluids and re-check in 1 hour. See a doctor if fever lasts more than 2 days.`, `พักผ่อน ดื่มน้ำ แล้ววัดซ้ำใน 1 ชั่วโมง ถ้าไข้เกิน 2 วันให้พบแพทย์`, `休んで水分をとり、1時間後に再測定。2日以上熱が続けば受診を。`]
        : [`Warm up (blanket, warm drink) and re-check in 30 minutes.`, `ทำให้ร่างกายอุ่น (ห่มผ้า ดื่มน้ำอุ่น) แล้ววัดซ้ำใน 30 นาที`, `毛布や温かい飲み物で体を温め、30分後に再測定。`],
      weight: [`Check again tomorrow morning at the same time. Tell your doctor about a fast change with swelling or breathlessness.`, `ชั่งซ้ำพรุ่งนี้เช้าเวลาเดิม ถ้าน้ำหนักเปลี่ยนเร็วร่วมกับบวมหรือหอบ ให้แจ้งแพทย์`, `明朝同じ時刻に再測定。むくみや息切れを伴う急な変化は医師へ。`],
      pain: [`Rest and use your usual pain plan. See a doctor if the pain is severe or comes with new weakness or numbness.`, `พักและใช้วิธีบรรเทาปวดตามปกติ ถ้าปวดมากหรือมีอ่อนแรง/ชาใหม่ ให้พบแพทย์`, `休んでいつもの対処を。強い痛みや新たな脱力・しびれがあれば受診を。`]
    }[k];
    const lbl = k === 'sbp' ? L3('Blood pressure', 'ความดัน', '血圧') : mn(k);
    let action = L3(A[0], A[1], A[2]);
    if (ev.sev >= 3) action = L3('Emergency range. If you feel unwell (chest pain, trouble breathing, fainting, confusion), call 1669 now. ', 'อยู่ในช่วงฉุกเฉิน ถ้ารู้สึกไม่ดี (เจ็บหน้าอก หายใจลำบาก จะเป็นลม สับสน) โทร 1669 ทันที ', '緊急域です。具合が悪い（胸痛・呼吸困難・失神・混乱）ならすぐ1669へ。') + action;
    const title = ev.sev >= 3 ? L3('Emergency range reading', 'ค่าอยู่ในช่วงฉุกเฉิน', '緊急域の測定値') : ev.sev === 2 ? L3(`${lbl} needs action`, `${lbl}ต้องดูแล`, `${lbl}：対応が必要`) : L3(`Keep an eye on your ${lbl.toLowerCase()}`, `เฝ้าระวัง${lbl}`, `${lbl}に注意`);
    return { title, msg, action };
  }
  const fmtV = (k, v) => (M[k].step ? v.toFixed(1) : Math.round(v)) + (M[k].uom === '/10' ? '/10' : ' ' + M[k].uom);
  const bpText = (ev) => { const s = ev.items.find((i) => i.k === 'sbp'), d = ev.items.find((i) => i.k === 'dbp'); return `${s ? s.v : '–'}/${d ? d.v : '–'} mmHg`; };
  // alerts are shown in the language chosen now, rebuilt from the stored items (stored text is the fallback)
  function alertText(a) {
    if (!Array.isArray(a.items) || !a.items.length || !a.items.every((i) => M[i.k])) return thirdNs({ title: a.title, msg: a.msg, action: a.action }, aboutName());
    return thirdNs(nextStep({ sev: a.severity, items: a.items.map((i) => ({ k: i.k, v: Number(i.v), tier: i.tier, dir: i.dir || (tierOf(i.k, Number(i.v)).dir), z: i.z || 0, unusual: !!i.u, base: i.bm != null ? { mean: i.bm } : null })) }), aboutName());
  }
  const latest = (k) => st.readings.find((r) => r.k === k && r.verification !== 'rejected') || null;
  const activeAlert = () => st.alerts.find((a) => a.status === 'active') || null;

  // ---------- medicines ----------
  function todayDoses() {
    const d0 = dayStart(Date.now()); const out = [];
    st.rx.filter((r) => !r.stoptime && !r.prn).forEach((rx) => (rx.slots || []).forEach((s) => {
      const [h, m] = s.split(':').map(Number); const sch = d0 + (h * 60 + m) * MIN;
      const e = st.emar.find((x) => x.prescription_id === rx.id && x.sch === sch);
      out.push({ rx, slot: s, sch, e });
    }));
    return out.sort((a, b) => a.sch - b.sch);
  }
  function adherence(days) {
    const since = dayStart(Date.now()) - (days - 1) * DAY; let due = 0, given = 0;
    st.rx.filter((r) => !r.prn).forEach((rx) => {
      const start = Math.max(since, dayStart(Date.parse(rx.starttime)));
      for (let d = start; d <= dayStart(Date.now()); d += DAY) (rx.slots || []).forEach((s) => {
        const [h, m] = s.split(':').map(Number); const sch = d + (h * 60 + m) * MIN;
        if (sch > Date.now() || (rx.stoptime && sch > Date.parse(rx.stoptime))) return;
        due++; if (st.emar.some((x) => x.prescription_id === rx.id && x.sch === sch && x.event_txt === 'Administered')) given++;
      });
    });
    return due ? Math.round(given / due * 100) : null;
  }

  // ---------- routing ----------
  const AUTH_VIEWS = ['signin', 'signup', 'forgot', 'reset'];
  const V = { patients: [vPatients, 'users', ['Patients', 'ผู้ป่วย', '患者一覧']], home: [vHome, 'home', ['Home', 'หน้าหลัก', 'ホーム'], 'Summary'], log: [vLog, 'plus', ['Log', 'บันทึก', '記録']], meds: [vMeds, 'pill', ['Medicines', 'ยา', '薬'], 'Medicines'], history: [vHistory, 'chart', ['History', 'ประวัติ', '履歴'], 'History'], sharing: [vSharing, 'shield', ['Sharing', 'การแชร์', '共有']], profile: [vProfile, 'user', ['Profile', 'โปรไฟล์', 'プロフィール']] };
  const VIEWS_FOR = { patient: ['home', 'log', 'meds', 'history', 'sharing', 'profile'], caregiver: ['home', 'log', 'meds', 'history', 'profile'], doctor: ['patients', 'home', 'meds', 'history', 'profile'] };
  const route = () => (location.hash || '').replace('#', '').split('?')[0];
  const go = (r) => { if (route() !== r) location.hash = r; else render(); };

  function render() {
    document.documentElement.lang = st.lang;
    const app = document.getElementById('app');
    if (!st.cfg) { app.innerHTML = `<div class="loading"><span class="spin"></span></div>`; return; }
    let r = route();
    if (!st.cfg.accounts) { app.innerHTML = top() + `<main>${vNotConfigured()}</main>`; return renderOverlays(); }
    if (r === 'reset' && st.session) { app.innerHTML = top() + `<main>${vReset()}</main>`; return renderOverlays(); }
    if (!st.session) { if (AUTH_VIEWS.indexOf(r) < 0 || r === 'reset') r = 'signin'; app.innerHTML = top() + `<main>${({ signin: vSignin, signup: vSignup, forgot: vForgot })[r]()}</main>` + footer(); return renderOverlays(); }
    if (!st.loaded) { app.innerHTML = top() + `<div class="loading"><span class="spin"></span></div>`; return; }
    const views = VIEWS_FOR[st.role] || VIEWS_FOR.patient;
    if (views.indexOf(r) < 0) r = st.role === 'doctor' && !st.viewing ? 'patients' : 'home';
    if (ro() && r !== 'patients' && r !== 'profile' && !st.viewing) r = st.role === 'doctor' ? 'patients' : 'home';
    let body = ''; try { body = (ro() && r !== 'profile' && r !== 'patients' && !st.viewing) ? vNoPatients() : V[r][0](); } catch (e) { console.error(e); body = `<div class="card"><h3>Error</h3><pre>${esc(e.message)}</pre></div>`; }
    if (V[r][3] && st.viewing) logView(V[r][3]);
    const nav = (cls) => `<nav class="${cls}">${views.map((k) => `<a href="#${k}" class="${k === r ? 'on' : ''}">${ic(V[k][1])}<span>${esc(L3(...V[k][2]))}</span></a>`).join('')}</nav>`;
    app.innerHTML = top() + nav('tabs') + `<main>${viewBar(r)}${body}</main>` + footer() + nav('bnav');
    renderOverlays();
    drawChart();
  }
  function top() {
    return `<header class="top"><a class="brand" href="${st.session ? '#home' : '#signin'}" aria-label="Everwell">${window.EW_BRAND ? `<img class="logo" src="${window.EW_BRAND.logo}" alt="" width="29" height="34">` : logo()}<span><b class="wm">${window.EW_BRAND ? `<img src="${window.EW_BRAND.wordmark}" alt="Everwell" width="130" height="24">` : 'Everwell'}</b><small>${st.loaded && ro() ? esc(roleName(st.role)) + ' · ' + esc((st.profile && st.profile.display_name) || '') : L3('My health record', 'บันทึกสุขภาพของฉัน', 'わたしの健康記録')}</small></span></a>
      <div class="langs" role="group" aria-label="Language">${['en', 'th', 'ja'].map((l) => `<button data-act="lang" data-v="${l}" class="${st.lang === l ? 'on' : ''}" lang="${l}">${{ en: 'EN', th: 'TH', ja: '日本語' }[l]}</button>`).join('')}</div></header>`;
  }
  const footer = () => `<p class="foot">${ic('lock')}${L3('Your rows are private to your account (row-level security) and sent over TLS. Suggestions, not a diagnosis. In an emergency call 1669.', 'ข้อมูลของคุณเห็นได้เฉพาะบัญชีคุณ (row-level security) และส่งผ่าน TLS เป็นคำแนะนำ ไม่ใช่การวินิจฉัย กรณีฉุกเฉินโทร 1669', 'データはあなたのアカウントだけが読めます（行レベルセキュリティ）、TLSで送信。提案であり診断ではありません。緊急時は1669へ。')}</p>`;
  function renderOverlays() {
    document.getElementById('toast').innerHTML = st.toast ? `<div class="toast ${st.toast.kind || ''}">${ic(st.toast.kind === 'err' ? 'alert' : 'check')}<span>${esc(st.toast.msg)}</span></div>` : '';
    document.getElementById('modal').innerHTML = st.modal ? `<div class="modal" data-act="modal-bg"><div class="card" role="dialog" aria-modal="true">${st.modal}</div></div>` : '';
  }
  let toastT = null;
  function toast(msg, kind) { st.toast = { msg, kind }; renderOverlays(); clearTimeout(toastT); toastT = setTimeout(() => { st.toast = null; renderOverlays(); }, 3600); }
  const flash = () => { const f = st.flash; st.flash = null; return f ? `<div class="note ${f.kind}">${ic(f.kind === 'err' ? 'alert' : f.kind === 'ok' ? 'check' : 'info')}<span>${esc(f.msg)}${f.raw && f.raw !== f.msg ? `<br><small>${esc(f.raw)}${st.cfg && st.cfg.supabaseUrl ? ' · ' + esc(String(st.cfg.supabaseUrl).replace(/^https?:\/\//, '').split('.')[0]) : ''}</small>` : ''}</span></div>` : ''; };

  // ---------- auth screens ----------
  function vNotConfigured() {
    return `<div class="auth card"><h2>${L3('Accounts are not switched on yet', 'ยังไม่ได้เปิดระบบบัญชี', 'アカウント機能はまだ有効ではありません')}</h2>
      <p class="muted">${L3('The site owner needs to connect a Supabase project (SUPABASE_URL and SUPABASE_ANON_KEY in Vercel), then redeploy.', 'เจ้าของเว็บต้องเชื่อมโปรเจกต์ Supabase (ตั้ง SUPABASE_URL และ SUPABASE_ANON_KEY ใน Vercel) แล้ว deploy ใหม่', 'サイト管理者がSupabaseを接続し（VercelでSUPABASE_URLとSUPABASE_ANON_KEYを設定）、再デプロイする必要があります。')}</p></div>`;
  }
  function rolePick() {
    const hint = { patient: L3('Log readings and medicines, and choose who can see them.', 'บันทึกค่าสุขภาพและยา และเลือกว่าใครดูได้', '測定値と薬を記録し、誰に見せるかを選べます。'), caregiver: L3('See the record of the person you care for, once they share it with you.', 'ดูข้อมูลของคนที่คุณดูแล เมื่อเขาแชร์ให้คุณ', '介護する方が共有すると、その記録を見られます。'), doctor: L3('See every patient who shares their record with you.', 'ดูผู้ป่วยทุกคนที่แชร์ข้อมูลให้คุณ', '記録を共有した全ての患者を見られます。') }[st.signRole];
    return `<p class="lbl">${L3('I am a…', 'ฉันคือ…', '私は…')}</p><div class="rolepick" role="radiogroup">${Object.keys(ROLES).map((r) => `<button type="button" role="radio" aria-checked="${st.signRole === r}" data-act="signrole" data-v="${r}" class="${st.signRole === r ? 'on' : ''}">${ic(ROLES[r][3])}<span>${esc(roleName(r))}</span></button>`).join('')}</div><p class="fine" style="margin-bottom:12px">${esc(hint)}</p>`;
  }
  function vSignin() {
    return `<div class="auth"><div class="hero"><h1>${L3('Your health record, at home', 'บันทึกสุขภาพของคุณ ที่บ้าน', '自宅でつける、あなたの健康記録')}</h1><p>${L3('Log readings and medicines, see what is unusual for you, and get one clear next step.', 'บันทึกค่าสุขภาพและยา ดูว่าอะไรผิดไปจากปกติของคุณ และรู้ขั้นตอนถัดไปที่ชัดเจน', '測定値と服薬を記録し、いつもと違う点と次の一歩がわかります。')}</p></div>
      <div class="card"><h2>${L3('Log in', 'เข้าสู่ระบบ', 'ログイン')}</h2>${flash()}
      <form data-form="signin">${rolePick()}
        <label class="f"><span>${L3('Email', 'อีเมล', 'メール')}</span><input type="email" name="email" autocomplete="username" autocapitalize="off" required></label>
        <label class="f"><span>${L3('Password', 'รหัสผ่าน', 'パスワード')}</span><input type="password" name="password" autocomplete="current-password" required minlength="8" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
        <label class="check"><input type="checkbox" data-ch="showpw"><span>${L3('Show password', 'แสดงรหัสผ่าน', 'パスワードを表示')}</span></label>
        <button class="btn pri wide" type="submit"${st.busy ? ' disabled' : ''}>${st.busy ? '<span class="spin"></span>' : L3('Log in', 'เข้าสู่ระบบ', 'ログイン')}</button>
      </form>
      ${st.needConfirm ? `<button class="btn sm" data-act="resend" style="margin-top:10px">${L3('Send the confirmation email again', 'ส่งอีเมลยืนยันอีกครั้ง', '確認メールを再送')}</button>` : ''}
      <p class="row" style="justify-content:space-between;margin-top:12px"><a href="#signup">${L3('Create a new account', 'สร้างบัญชีใหม่', '新規アカウント作成')}</a><a href="#forgot">${L3('Forgot password?', 'ลืมรหัสผ่าน?', 'パスワードを忘れた？')}</a></p></div></div>`;
  }
  function vSignup() {
    return `<div class="auth card"><h2>${L3('Create your account', 'สร้างบัญชีของคุณ', 'アカウントを作成')}</h2>${flash()}
      <form data-form="signup">${rolePick()}
        <label class="f"><span>${L3('Your name', 'ชื่อของคุณ', 'お名前')}</span><input type="text" name="name" autocomplete="name" required maxlength="80"></label>
        <label class="f"><span>${L3('Email', 'อีเมล', 'メール')}</span><input type="email" name="email" autocomplete="email" required></label>
        <label class="f"><span>${L3('Password', 'รหัสผ่าน', 'パスワード')} <small>${L3('(at least 8 characters)', '(อย่างน้อย 8 ตัวอักษร)', '（8文字以上）')}</small></span><input type="password" name="password" autocomplete="new-password" required minlength="8"></label>
        <label class="check"><input type="checkbox" name="consent" required><span>${L3('I agree that Everwell stores the health data I enter in my account so that I can see it. Only I can read it. I can export or delete it at any time. Everwell is a student prototype and gives suggestions, not medical diagnoses.', 'ฉันยินยอมให้ Everwell เก็บข้อมูลสุขภาพที่ฉันบันทึกไว้ในบัญชีของฉันเพื่อให้ฉันดูได้ มีเพียงฉันที่อ่านได้ ฉันส่งออกหรือลบได้ทุกเมื่อ Everwell เป็นต้นแบบของนักศึกษาและให้คำแนะนำ ไม่ใช่การวินิจฉัยทางการแพทย์', '入力した健康データを自分のアカウントに保存し閲覧することに同意します。読めるのは自分だけで、いつでもエクスポート・削除できます。Everwellは学生のプロトタイプで、医学的診断ではなく提案を行います。')}</span></label>
        <button class="btn pri wide" type="submit"${st.busy ? ' disabled' : ''}>${st.busy ? '<span class="spin"></span>' : L3('Create account', 'สร้างบัญชี', 'アカウント作成')}</button>
      </form><p style="margin-top:12px"><a href="#signin">${L3('I already have an account', 'ฉันมีบัญชีแล้ว', 'アカウントをお持ちの方')}</a></p></div>`;
  }
  function vForgot() {
    return `<div class="auth card"><h2>${L3('Reset your password', 'ตั้งรหัสผ่านใหม่', 'パスワードの再設定')}</h2>${flash()}
      <form data-form="forgot"><label class="f"><span>${L3('Email', 'อีเมล', 'メール')}</span><input type="email" name="email" autocomplete="email" required></label>
      <button class="btn pri wide" type="submit"${st.busy ? ' disabled' : ''}>${L3('Email me a reset link', 'ส่งลิงก์ตั้งรหัสใหม่ทางอีเมล', '再設定リンクを送る')}</button></form>
      <p style="margin-top:12px"><a href="#signin">${L3('Back to log in', 'กลับไปเข้าสู่ระบบ', 'ログインに戻る')}</a></p></div>`;
  }
  function vReset() {
    return `<div class="auth card"><h2>${L3('Choose a new password', 'ตั้งรหัสผ่านใหม่', '新しいパスワード')}</h2>${flash()}
      <form data-form="reset"><label class="f"><span>${L3('New password', 'รหัสผ่านใหม่', '新しいパスワード')}</span><input type="password" name="password" autocomplete="new-password" required minlength="8"></label>
      <button class="btn pri wide" type="submit">${L3('Save password', 'บันทึกรหัสผ่าน', '保存')}</button></form></div>`;
  }

  // ---------- app screens ----------
  function statusCard() {
    const a = activeAlert();
    if (!a) {
      const l = st.readings[0];
      return `<div class="card status s0"><div class="row" style="justify-content:space-between">${sevBadge(0)}<small>${l ? L3('Last reading ', 'ค่าล่าสุด ', '最新の測定 ') + fDT(l.t) : ''}</small></div>
        <h2 style="margin-top:8px">${l ? L3('All good', 'ปกติดี', '良好') : L3('Welcome! Log your first reading', 'ยินดีต้อนรับ! บันทึกค่าแรกของคุณ', 'ようこそ！最初の測定を記録しましょう')}</h2>
        <p class="muted">${l ? third(L3('No active alerts. Your latest readings are in range.', 'ไม่มีการแจ้งเตือน ค่าล่าสุดอยู่ในเกณฑ์', 'アラートはありません。最新の値は範囲内です。'), aboutName()) : L3('After about a week of readings, Everwell also learns what is normal for you.', 'หลังบันทึกประมาณหนึ่งสัปดาห์ ระบบจะเรียนรู้ค่าปกติของคุณด้วย', '1週間ほど記録すると、あなたの「いつも」も学習します。')}</p>
        ${cw() ? `<a class="btn pri" href="#log">${ic('plus')}${L3('Log a reading', 'บันทึกค่า', '測定を記録')}</a>` : ''}</div>`;
    }
    const at = alertText(a);
    return `<div class="card status s${a.severity}"><div class="row" style="justify-content:space-between">${sevBadge(a.severity)}<small>${fDT(a.t)}</small></div>
      <h2 style="margin-top:8px">${esc(at.title)}</h2><p>${esc(at.msg)}</p>
      <div class="next"><small>${L3('Next step', 'ขั้นตอนถัดไป', '次の一歩')}</small><b>${esc(at.action)}</b></div>
      <div class="row">${!cw() ? '' : `<a class="btn pri" href="#log">${ic('plus')}${L3('Log a re-test', 'บันทึกค่าวัดซ้ำ', '再測定を記録')}</a><button class="btn" data-act="resolve" data-v="${a.id}">${ic('check')}${L3('Mark as handled', 'ทำเครื่องหมายว่าจัดการแล้ว', '対応済みにする')}</button>`}
      ${a.severity >= 3 ? `<a class="btn danger solid" href="tel:1669">${ic('phone')}1669</a>` : ''}</div>
      ${a.line_sent ? `<p class="fine" style="margin-top:8px">${ic('msg')}${L3('Sent to your LINE', 'ส่งไปที่ LINE ของคุณแล้ว', 'LINEに送信済み')}</p>` : ''}</div>`;
  }
  function vHome() {
    const p = pat() || {};
    const doses = todayDoses(); const done = doses.filter((d) => d.e && d.e.event_txt === 'Administered').length;
    const tile = (k, label, val, sub) => { const l = latest(k); const tr = l ? tierOf(k, l.v).t : 0; return `<div class="tile t${tr}"><small>${esc(label)}</small><b>${val}</b><span>${sub}</span></div>`; };
    const s = latest('sbp'), d = latest('dbp');
    const tiles = [tile('sbp', L3('Blood pressure', 'ความดัน', '血圧'), s ? `${s.v}/${d && Math.abs(d.t - s.t) < 5 * MIN ? d.v : '–'}` : '–', s ? 'mmHg · ' + fD(s.t) : L3('no reading yet', 'ยังไม่มีค่า', '未記録'))]
      .concat(['hr', 'glu', 'spo2', 'temp', 'weight', 'pain'].map((k) => { const l = latest(k); return tile(k, mn(k), l ? (M[k].step ? l.v.toFixed(1) : l.v) : '–', l ? M[k].uom + ' · ' + fD(l.t) : L3('no reading yet', 'ยังไม่มีค่า', '未記録')); }));
    return `${ro() ? `<h1>${esc(p.display_name || '—')}</h1>` : `<h1>${L3('Hi', 'สวัสดี', 'こんにちは')}${p.display_name ? ', ' + esc(p.display_name) : ''}</h1>`}<p class="muted">${new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      ${flash()}${statusCard()}${ro() ? patientInfo(p) : ''}
      <div class="tiles" style="margin-bottom:14px">${tiles.join('')}</div>
      <div class="grid"><div class="card"><div class="row" style="justify-content:space-between"><h3>${L3('Today’s medicines', 'ยาวันนี้', '今日の薬')}</h3><small>${doses.length ? `${done}/${doses.length}` : ''}</small></div>
        ${doses.length ? doses.map(doseRow).join('') : `<p class="muted">${L3('No scheduled medicines yet.', 'ยังไม่มียาตามเวลา', '予定された薬はまだありません。')}</p>${!md() ? '' : `<a class="btn sm" href="#meds">${ic('plus')}${L3('Add a medicine', 'เพิ่มยา', '薬を追加')}</a>`}`}</div>
      <div class="card"><h3>${L3('Recent alerts', 'การแจ้งเตือนล่าสุด', '最近のアラート')}</h3>${st.alerts.length ? `<ul class="list">${st.alerts.slice(0, 5).map((a) => `<li><span>${sevBadge(a.severity)} ${esc(alertText(a).title)}</span><small>${fDT(a.t)}${a.status === 'resolved' ? ' · ' + L3('handled', 'จัดการแล้ว', '対応済') : ''}</small></li>`).join('')}</ul>` : `<p class="muted">${L3('None yet.', 'ยังไม่มี', 'まだありません。')}</p>`}</div></div>
      ${careCard(true)}`;
  }
  function careCard(home) {
    const since = Date.now() - (home ? DAY : 7 * DAY), rows = (st.care || []).filter((c) => c.t >= since);
    if (home && !rows.length && !cw()) return '';
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>${home ? L3('Care notes today', 'บันทึกการดูแลวันนี้', '今日の介護メモ') : L3('Care notes this week', 'บันทึกการดูแลสัปดาห์นี้', '今週の介護メモ')}</h3>${home && cw() ? `<a class="btn sm" href="#log">${ic('plus')}${L3('Add', 'เพิ่ม', '追加')}</a>` : ''}</div>
      ${rows.length ? `<ul class="list">${rows.slice(0, 30).map((c) => `<li><span>${ic(careIcon(c.kind))} <b>${esc(c.kind === 'other' ? (c.value || careName('other')) : careName(c.kind) + (c.value ? ': ' + c.value : ''))}</b>${c.note ? '<br><small>' + esc(c.note) + '</small>' : ''}</span><small>${fDT(c.t)} · ${esc(L3('by ', 'โดย ', '記録: '))}${esc(byName(c.entered_by))}</small></li>`).join('')}</ul>` : `<p class="muted">${L3('Nothing noted yet.', 'ยังไม่มีบันทึก', 'まだ記録はありません。')}</p>`}</div>`;
  }
  function doseRow(d) {
    const rx = d.rx; const label = `${esc(rx.drug)} ${esc(rx.dose_val_rx || '')} ${esc(rx.dose_unit_rx || '')}`;
    const state = d.e ? (d.e.event_txt === 'Administered' ? `<span class="taken">${ic('check')} ${L3('Taken', 'กินแล้ว', '服用済')} ${fT(d.e.t)}</span>` : `<span class="missed">${L3('Skipped', 'ข้าม', 'スキップ')}</span>`)
      : !cw() ? `<span class="muted">${d.sch < Date.now() ? L3('Not recorded', 'ยังไม่บันทึก', '未記録') : L3('Due', 'ถึงเวลา', '予定')}</span>` : `<span class="row"><button class="btn sm pri" data-act="take" data-rx="${rx.id}" data-sch="${d.sch}">${L3('Take', 'กิน', '服用')}</button><button class="btn sm" data-act="skip" data-rx="${rx.id}" data-sch="${d.sch}">${L3('Skip', 'ข้าม', 'スキップ')}</button></span>`;
    return `<div class="dose"><span><span class="tm">${esc(d.slot)}</span> <b>${label}</b> <small>${esc(slotName(d.slot))}</small></span>${state}</div>`;
  }
  function vLog() {
    const res = st.last; st.last = null;
    const num = (k, extra) => `<label class="f"><span>${esc(mn(k))} <small>${esc(M[k].uom)}</small></span><input type="number" inputmode="decimal" name="${k}" step="${M[k].step || '1'}" min="${M[k].range[0]}" max="${M[k].range[1]}" ${extra || ''}></label>`;
    if (!cw()) return vNoPatients();
    const who = st.role === 'caregiver' ? `<p class="muted">${L3('You are adding to the record of ', 'คุณกำลังบันทึกให้ ', '記録先：')}<b>${esc((pat() && pat().display_name) || '—')}</b></p>` : '';
    return `<h1>${L3('Log a reading', 'บันทึกค่าสุขภาพ', '測定を記録')}</h1>${who}
      ${res ? resultCard(res) : ''}
      <div class="card"><h3>${L3('Daily care quick-log', 'บันทึกการดูแลประจำวัน', '毎日の介護クイック記録')}</h3><p class="muted">${L3('One tap to note how today is going.', 'แตะครั้งเดียวเพื่อบันทึกอาการวันนี้', 'ワンタップで今日の様子を記録。')}</p>
        <div class="ql">${CARE.map((c) => `<button type="button" data-act="care" data-v="${c[0]}">${ic(c[1])}<span>${esc(L3(...c[2]))}</span></button>`).join('')}<button type="button" class="ql-add" data-act="care" data-v="other">${ic('plus')}<span>${L3('Add your own', 'เพิ่มเอง', '自由に追加')}</span></button></div></div>
      ${careCard(false)}
      <form class="card" data-form="log">
        <p class="muted">${L3('Fill in only what you measured.', 'กรอกเฉพาะค่าที่วัด', '測ったものだけ入力してください。')}</p>
        <div class="two">${num('sbp')}${num('dbp')}</div>
        <div class="two">${num('hr')}${num('spo2')}</div>
        <div class="two">${num('glu')}${num('temp')}</div>
        <div class="two">${num('weight')}<label class="f"><span>${esc(mn('pain'))} <small>0–10</small></span><select name="pain"><option value="">–</option>${Array.from({ length: 11 }, (_, i) => `<option>${i}</option>`).join('')}</select></label></div>
        <label class="f"><span>${L3('Measured with', 'วัดด้วย', '測定機器')}</span><select name="src">${Object.keys(SOURCES).filter((k) => k !== 'self').map((k) => `<option value="${k}">${esc(L3(...SOURCES[k].label))}</option>`).join('')}</select></label>
        <label class="f"><span>${L3('When', 'เวลา', '日時')}</span><input type="datetime-local" name="when" value="${localInput(Date.now())}" max="${localInput(Date.now() + 5 * MIN)}"></label>
        <label class="f"><span>${L3('Note', 'หมายเหตุ', 'メモ')} <small>${L3('(optional)', '(ไม่บังคับ)', '（任意）')}</small></span><textarea name="note" maxlength="500" placeholder="${esc(L3('e.g. after a walk, felt dizzy', 'เช่น หลังเดิน รู้สึกเวียนหัว', '例：散歩の後、めまい'))}"></textarea></label>
        <button class="btn pri wide" type="submit"${st.busy ? ' disabled' : ''}>${st.busy ? '<span class="spin"></span>' : L3('Save reading', 'บันทึกค่า', '保存')}</button>
      </form>`;
  }
  function resultCard(res) {
    const ev = res.ev, ns = res.ns;
    return `<div class="card status s${ev.sev}"><div class="row" style="justify-content:space-between">${sevBadge(ev.sev)}<small>${L3('Saved', 'บันทึกแล้ว', '保存しました')} · ${fDT(res.t)}</small></div>
      <h2 style="margin-top:8px">${esc(ns.title)}</h2><p>${esc(ns.msg)}</p><div class="next"><small>${L3('Next step', 'ขั้นตอนถัดไป', '次の一歩')}</small><b>${esc(ns.action)}</b></div>
      <ul class="list">${ev.items.map((i) => `<li><span><b>${esc(mn(i.k))}</b> ${esc(fmtV(i.k, i.v))} ${verChip(res.ver[i.k])}</span><span>${sevBadge(i.tier)}${i.base ? ` <small>${L3('usual', 'ปกติ', 'いつも')} ${esc(fmtV(i.k, i.base.mean))}</small>` : ''}</span></li>`).join('')}
      ${res.rejected.map((r) => `<li><span><b>${esc(mn(r.k))}</b> ${esc(r.v)}</span><span class="chip unverified">${L3('Not saved: outside possible range', 'ไม่บันทึก: ค่าเป็นไปไม่ได้', '保存せず：ありえない値')}</span></li>`).join('')}</ul>
      ${res.ver && Object.values(res.ver).includes('unverified') ? `<p class="fine">${ic('info')}${L3('Readings from an unverified device are kept, but re-check with a validated device before acting on them.', 'ค่าจากอุปกรณ์ที่ยังไม่ยืนยันจะถูกเก็บไว้ แต่ควรวัดซ้ำด้วยอุปกรณ์ที่รับรองก่อนตัดสินใจ', '未確認の機器の値は保存されますが、判断の前に認証済み機器で再測定を。')}</p>` : ''}
      ${res.line ? `<p class="fine">${ic('msg')}${esc(res.line)}</p>` : ''}</div>`;
  }
  function vMeds() {
    const active = st.rx.filter((r) => !r.stoptime), stopped = st.rx.filter((r) => r.stoptime);
    const adh = adherence(7);
    return `<h1>${L3('Medicines', 'ยา', '薬')}</h1>${flash()}
      <div class="grid"><div class="card"><div class="row" style="justify-content:space-between"><h3>${L3('Today', 'วันนี้', '今日')}</h3>${adh != null ? `<small>${L3('Last 7 days', '7 วันล่าสุด', '過去7日')}: <b>${adh}%</b></small>` : ''}</div>
        ${todayDoses().map(doseRow).join('') || `<p class="muted">${L3('Nothing scheduled today.', 'วันนี้ไม่มียาตามเวลา', '今日の予定はありません。')}</p>`}
        ${active.filter((r) => r.prn).map((rx) => { const last = st.emar.find((e) => e.prescription_id === rx.id && e.event_txt === 'Administered'); return `<div class="dose"><span><span class="tm">PRN</span> <b>${esc(rx.drug)} ${esc(rx.dose_val_rx || '')} ${esc(rx.dose_unit_rx || '')}</b> <small>${last ? L3('last ', 'ล่าสุด ', '前回 ') + fDT(last.t) : ''}</small></span>${!cw() ? '' : `<button class="btn sm" data-act="take" data-rx="${rx.id}">${L3('Took one', 'กินแล้ว 1 ครั้ง', '1回服用')}</button>`}</div>`; }).join('')}</div>
      <div class="card"><h3>${aboutName() ? esc(L3(`${aboutName()}'s medicine list`, `รายการยาของ${aboutName()}`, `${aboutName()}さんの薬のリスト`)) : L3('My medicine list', 'รายการยาของฉัน', '薬のリスト')}</h3>
        ${active.length ? `<ul class="list">${active.map((r) => `<li><span><b>${esc(r.drug)}</b> ${esc(r.dose_val_rx || '')} ${esc(r.dose_unit_rx || '')}<br><small>${r.prn ? L3('When needed', 'เมื่อมีอาการ', '必要時') : (r.slots || []).map(slotName).join(' · ')}${r.plain ? ' · ' + esc(r.plain) : ''}${esc(rxBy(r.prescribed_by))}</small></span>${!md() ? '' : `<button class="btn sm danger" data-act="stop" data-v="${r.id}">${L3('Stop', 'หยุดยา', '中止')}</button>`}</li>`).join('')}</ul>` : `<p class="muted">${L3('No medicines yet.', 'ยังไม่มียา', 'まだ薬はありません。')}</p>`}
        ${stopped.length ? `<details><summary>${L3('Stopped', 'หยุดแล้ว', '中止済み')} (${stopped.length})</summary><ul class="list">${stopped.map((r) => `<li><span>${esc(r.drug)} ${esc(r.dose_val_rx || '')} ${esc(r.dose_unit_rx || '')}</span><small>${fD(Date.parse(r.stoptime))}</small></li>`).join('')}</ul></details>` : ''}</div></div>
      ${!md() ? '' : `<form class="card" data-form="med"><h3>${L3('Add a medicine', 'เพิ่มยา', '薬を追加')}</h3>
        <label class="f"><span>${L3('Medicine name', 'ชื่อยา', '薬の名前')}</span><input type="text" name="drug" required maxlength="120" placeholder="Metformin"></label>
        <div class="two"><label class="f"><span>${L3('Dose', 'ขนาด', '用量')}</span><input type="text" name="dose" maxlength="30" placeholder="500"></label>
        <label class="f"><span>${L3('Unit', 'หน่วย', '単位')}</span><select name="unit">${['mg', 'tablet', 'capsule', 'mL', 'unit', 'puff', 'drop'].map((u) => `<option>${u}</option>`).join('')}</select></label></div>
        <label class="f"><span>${L3('When to take', 'เวลาที่กิน', '服用時間')}</span><div class="slotpick">${SLOTS.map((s) => `<label><input type="checkbox" name="slot" value="${s[0]}">${esc(L3(s[1], s[2], s[3]))} <small>${s[0]}</small></label>`).join('')}<label><input type="checkbox" name="prn">${L3('Only when needed', 'เฉพาะเมื่อมีอาการ', '必要時のみ')}</label></div></label>
        <label class="f"><span>${L3('Instructions', 'วิธีใช้', '用法')} <small>${L3('(optional)', '(ไม่บังคับ)', '（任意）')}</small></span><input type="text" name="plain" maxlength="300" placeholder="${esc(L3('after food', 'หลังอาหาร', '食後'))}"></label>
        <button class="btn pri" type="submit"${st.busy ? ' disabled' : ''}>${ic('plus')}${L3('Add medicine', 'เพิ่มยา', '追加')}</button></form>`}`;
  }
  function vHistory() {
    const opts = [['bp', L3('Blood pressure', 'ความดัน', '血圧')]].concat(['hr', 'glu', 'spo2', 'temp', 'weight', 'pain'].map((k) => [k, mn(k)]));
    const keys = st.metric === 'bp' ? ['sbp', 'dbp'] : [st.metric];
    const rows = st.readings.filter((r) => keys.includes(r.k));
    const b = baseline(keys[0], Date.now() + 1);
    return `<h1>${L3('History', 'ประวัติ', '履歴')}</h1>
      <div class="chips">${opts.map((o) => `<button data-act="metric" data-v="${o[0]}" class="${st.metric === o[0] ? 'on' : ''}">${esc(o[1])}</button>`).join('')}</div>
      <div class="card"><div class="row" style="justify-content:space-between"><h3>${L3('Last 30 days', '30 วันล่าสุด', '過去30日')}</h3><small>${b ? L3('Your usual', 'ปกติของคุณ', 'いつもの値') + `: ${esc(fmtV(keys[0], b.mean))} ± ${esc(b.sd.toFixed(1))} (n=${b.n})` : L3('Your usual range appears after 7 readings', 'ช่วงปกติของคุณจะแสดงหลังบันทึก 7 ครั้ง', '7回記録すると「いつもの範囲」が表示されます')}</small></div>
        <div id="chart" data-keys="${keys.join(',')}"></div></div>
      <div class="card"><h3>${L3('Readings', 'ค่าที่บันทึก', '測定値')}</h3>
        ${rows.length ? `<ul class="list">${rows.slice(0, 60).map((r) => `<li><span><b>${esc(mn(r.k))}</b> ${esc(fmtV(r.k, r.v))} ${verChip(r.verification)}<br><small>${fDT(r.t)}${r.note ? ' · ' + esc(r.note) : ''}</small></span>${ro() ? '' : `<button class="btn sm danger" data-act="delreading" data-v="${r.id}" aria-label="${esc(L3('Delete', 'ลบ', '削除'))}">${ic('trash')}</button>`}</li>`).join('')}</ul>` : `<p class="empty">${L3('No readings yet.', 'ยังไม่มีค่า', 'まだ記録がありません。')}</p>`}</div>`;
  }
  function drawChart() {
    const el = document.getElementById('chart'); if (!el) return;
    const keys = el.dataset.keys.split(','); const W = Math.max(280, el.clientWidth || 600), Hh = 220, pl = 36, pr = 10, pt = 10, pb = 26;
    const now = Date.now(), from = now - 30 * DAY;
    const series = keys.map((k) => st.readings.filter((r) => r.k === k && r.t >= from).sort((a, b) => a.t - b.t));
    const all = series.flat();
    if (!all.length) { el.innerHTML = `<p class="empty">${L3('Log readings to see your trend here.', 'บันทึกค่าเพื่อดูแนวโน้มที่นี่', '記録するとここに推移が表示されます。')}</p>`; return; }
    const m = M[keys[0]]; const lim = [].concat(m.hi ? [m.hi[0]] : [], m.lo ? [m.lo[0]] : []).filter(Boolean);
    let lo = Math.min(...all.map((r) => r.v), ...lim), hi = Math.max(...all.map((r) => r.v), ...lim); if (hi - lo < 4) { hi += 2; lo -= 2; } const padv = (hi - lo) * 0.12; lo -= padv; hi += padv;
    if (keys[0] === 'pain') { lo = 0; hi = 10; }
    const X = (t) => pl + (t - from) / (now - from) * (W - pl - pr), Y = (v) => pt + (hi - v) / (hi - lo) * (Hh - pt - pb);
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; g += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${M[keys[0]].step ? v.toFixed(1) : Math.round(v)}</text>`; }
    for (let d = 0; d <= 30; d += 10) { const t = now - (30 - d) * DAY; g += `<text class="ax" x="${X(t)}" y="${Hh - 6}" text-anchor="middle">${esc(new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }))}</text>`; }
    const b = baseline(keys[0], now + 1);
    if (b) g += `<rect class="band" x="${pl}" width="${W - pl - pr}" y="${Y(b.mean + b.sd)}" height="${Math.max(1, Y(b.mean - b.sd) - Y(b.mean + b.sd))}"/>`;
    lim.forEach((v) => (g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#F59E0B" stroke-dasharray="6 4" stroke-width="1.3"/>`));
    const cols = ['#163D36', '#5B7FA6'];
    series.forEach((s, si) => {
      if (s.length > 1) g += `<polyline fill="none" stroke="${cols[si]}" stroke-width="2.2" points="${s.map((r) => X(r.t) + ',' + Y(r.v)).join(' ')}"/>`;
      s.forEach((r) => { const tr = tierOf(r.k, r.v).t; g += `<circle cx="${X(r.t)}" cy="${Y(r.v)}" r="4.2" fill="${r.verification === 'unverified' ? '#fff' : tr ? ['', '#F59E0B', '#F97316', '#EF4444'][tr] : cols[si]}" stroke="${tr ? ['', '#F59E0B', '#F97316', '#EF4444'][tr] : cols[si]}" stroke-width="2"><title>${esc(mn(r.k))} ${esc(fmtV(r.k, r.v))} · ${esc(fDT(r.t))}</title></circle>`; });
    });
    el.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(keys.map(mn).join(', '))}">${g}</svg>`;
  }

  // ---------- caregiver / doctor ----------
  const ageOf = (y) => (y ? new Date().getFullYear() - Number(y) : null);
  const sexName = (x) => ({ F: L3('Female', 'หญิง', '女性'), M: L3('Male', 'ชาย', '男性'), X: L3('Other', 'อื่นๆ', 'その他') })[x] || '';
  function viewBar(r) {
    if (!ro() || r === 'profile') return '';
    if (st.role === 'doctor' && st.patients.length && r !== 'patients') return `<div class="viewbar">${ic('users')}<label><span>${L3('Patient', 'ผู้ป่วย', '患者')}</span><select data-ch="patient">${st.patients.map((p) => `<option value="${esc(p.user_id)}"${p.user_id === st.viewing ? ' selected' : ''}>${esc(p.display_name || '—')} · ${esc(p.subject_id)}</option>`).join('')}</select></label><small>${ic('eye')}${L3('Your views are logged for the patient', 'การเข้าดูของคุณถูกบันทึกให้ผู้ป่วยเห็น', '閲覧は患者に記録されます')}</small></div>`;
    if (st.role === 'caregiver' && st.viewing) { const p = pat() || {}; return `<div class="viewbar">${ic('users')}<span>${L3('Caring for', 'ดูแล', '介護中：')} <b>${esc(p.display_name || '—')}</b></span><small>${ic('eye')}${L3('Your views are logged for them', 'การเข้าดูของคุณถูกบันทึกให้เขาเห็น', '閲覧は本人に記録されます')}</small></div>`; }
    return '';
  }
  function vNoPatients() {
    const email = (st.session.user && st.session.user.email) || '';
    return `<div class="card empty"><h2>${st.role === 'doctor' ? L3('No patients yet', 'ยังไม่มีผู้ป่วย', 'まだ患者がいません') : L3('Nobody has shared with you yet', 'ยังไม่มีใครแชร์ข้อมูลให้คุณ', 'まだ誰も共有していません')}</h2>
      <p>${L3('Ask the patient to open Everwell → Sharing and add this email as', 'ให้ผู้ป่วยเปิด Everwell → การแชร์ แล้วเพิ่มอีเมลนี้เป็น', '患者に Everwell → 共有 で次のメールを追加してもらってください：')} ${esc(roleName(st.role))}:</p><p><span class="code">${esc(email)}</span></p>
      <button class="btn" data-act="refresh">${L3('Check again', 'ตรวจอีกครั้ง', '再確認')}</button></div>`;
  }
  function vPatients() {
    if (!st.patients.length) return vNoPatients();
    return `<h1>${L3('My patients', 'ผู้ป่วยของฉัน', '担当患者')}</h1><p class="muted">${L3('Only patients who switched your access on are listed. Choose one to open their record.', 'แสดงเฉพาะผู้ป่วยที่เปิดสิทธิ์ให้คุณ เลือกเพื่อเปิดข้อมูล', 'アクセスを許可した患者だけが表示されます。選んで記録を開きます。')}</p>
      <div class="plist">${st.patients.map((p) => `<button class="prow${p.user_id === st.viewing ? ' on' : ''}" data-act="pick" data-v="${esc(p.user_id)}"><span class="pav">${esc((p.display_name || '?').slice(0, 1).toUpperCase())}</span><span><b>${esc(p.display_name || '—')}</b><small>subject_id ${esc(p.subject_id)}${p.birth_year ? ' · ' + ageOf(p.birth_year) + ' ' + L3('y', 'ปี', '歳') : ''}${p.sex ? ' · ' + esc(sexName(p.sex)) : ''}${p.conditions ? ' · ' + esc(p.conditions) : ''}</small></span>${ic('play')}</button>`).join('')}</div>
      <button class="btn sm" data-act="refresh" style="margin-top:10px">${L3('Refresh list', 'รีเฟรชรายชื่อ', '一覧を更新')}</button>`;
  }
  function patientInfo(p) {
    const adh = adherence(7);
    const row = (k, v) => v ? `<div><small>${k}</small><b>${v}</b></div>` : '';
    return `<div class="card pinfo">${row(L3('Age · sex', 'อายุ · เพศ', '年齢・性別'), [p.birth_year ? ageOf(p.birth_year) : '', esc(sexName(p.sex))].filter(Boolean).join(' · '))}${row(L3('Conditions', 'โรคประจำตัว', '持病'), esc(p.conditions))}${row(L3('Allergies', 'แพ้', 'アレルギー'), `<span class="${p.allergies ? 'allergy' : ''}">${esc(p.allergies || L3('None recorded', 'ไม่ได้ระบุ', '記録なし'))}</span>`)}${row(L3('Medicines taken, 7 days', 'กินยาครบ 7 วัน', '服薬率 7日'), adh == null ? '–' : adh + '%')}${p.emergency_phone ? `<div><small>${L3('Emergency contact', 'ผู้ติดต่อฉุกเฉิน', '緊急連絡先')}</small><b><a href="tel:${esc(p.emergency_phone.replace(/[^0-9+]/g, ''))}">${esc(p.emergency_name || '')} ${esc(p.emergency_phone)}</a></b></div>` : ''}</div>`;
  }

  // ---------- patient: sharing ----------
  function vSharing() {
    const group = (role) => { const rows = st.team.filter((m) => m.viewer_role === role); return `<div class="card"><h3>${ic(ROLES[role][3])} ${role === 'doctor' ? L3('Doctors', 'แพทย์', '医師') : L3('Caregivers', 'ผู้ดูแล', '介護者')}</h3>
      ${rows.length ? rows.map((m) => `<div class="mem"><span><b>${esc(m.display_name || m.email)}</b><small>${esc(m.email)}</small></span>
        <label class="switch"><input type="checkbox" data-ch="share" data-v="${m.id}"${m.active ? ' checked' : ''}><i></i><span>${m.active ? L3('Access on', 'เปิดสิทธิ์', 'アクセス可') : L3('Access off', 'ปิดสิทธิ์', 'アクセス停止')}</span></label>
        <button class="btn sm danger" data-act="unshare" data-v="${m.id}" aria-label="${esc(L3('Remove', 'นำออก', '削除'))}">${ic('trash')}</button></div>`).join('') : `<p class="muted">${role === 'doctor' ? L3('No doctor added yet.', 'ยังไม่ได้เพิ่มแพทย์', '医師はまだ追加されていません。') : L3('No caregiver added yet.', 'ยังไม่ได้เพิ่มผู้ดูแล', '介護者はまだ追加されていません。')}</p>`}</div>`; };
    const nm = (id) => id === uid() ? L3('You', 'คุณ', 'あなた') : ((st.names[id] && st.names[id].display_name) || L3('Removed person', 'ผู้ที่ถูกนำออก', '削除された人'));
    return `<h1>${L3('Sharing', 'การแชร์ข้อมูล', '共有')}</h1>${flash()}
      <p class="muted">${L3('You decide who can see your record. Switch a person off at any time and they lose access straight away. Caregivers and doctors can only read; they cannot change your data.', 'คุณเป็นผู้กำหนดว่าใครดูข้อมูลได้ ปิดสิทธิ์ได้ทุกเมื่อและมีผลทันที ผู้ดูแลและแพทย์อ่านได้อย่างเดียว แก้ไขข้อมูลไม่ได้', '誰が記録を見られるかはあなたが決めます。いつでもオフにでき、すぐにアクセスできなくなります。介護者と医師は閲覧のみで、変更はできません。')}</p>
      <form class="card" data-form="share"><h3>${L3('Add a caregiver or doctor', 'เพิ่มผู้ดูแลหรือแพทย์', '介護者・医師を追加')}</h3>
        <p class="fine">${ic('info')}${L3('They need their own Everwell account first, as a caregiver or a doctor.', 'เขาต้องมีบัญชี Everwell ของตัวเองก่อน (บัญชีผู้ดูแลหรือแพทย์)', '先に相手が介護者または医師としてEverwellアカウントを作成する必要があります。')}</p>
        <div class="two"><label class="f"><span>${L3('Their email', 'อีเมลของเขา', '相手のメール')}</span><input type="email" name="email" required autocomplete="off"></label>
        <label class="f"><span>${L3('As', 'ในฐานะ', '役割')}</span><select name="role"><option value="caregiver">${esc(roleName('caregiver'))}</option><option value="doctor">${esc(roleName('doctor'))}</option></select></label></div>
        <button class="btn pri" type="submit"${st.busy ? ' disabled' : ''}>${ic('plus')}${L3('Give access', 'ให้สิทธิ์', 'アクセスを許可')}</button></form>
      <div class="grid">${group('caregiver')}${group('doctor')}</div>
      <div class="card"><h3>${ic('eye')} ${L3('Who looked at my record', 'ใครเข้าดูข้อมูลของฉัน', '記録の閲覧履歴')}</h3>
        <ul class="list">${st.audit.filter((a) => a.viewer_id !== uid() || a.section_viewed === 'Sharing').slice(0, 30).map((a) => `<li><span><b>${esc(nm(a.viewer_id))}</b> ${a.viewer_id !== uid() && st.names[a.viewer_id] ? '<small>' + esc(roleName(st.names[a.viewer_id].viewer_role)) + '</small>' : ''} · ${esc(a.section_viewed)} · ${esc(a.action)}</span><small>${fDT(Date.parse(a.timestamp))}</small></li>`).join('') || `<li class="muted">${L3('No one has viewed it yet.', 'ยังไม่มีใครเข้าดู', 'まだ閲覧はありません。')}</li>`}</ul></div>`;
  }
  function lineCard() {
    const p = st.profile || {}; const linked = !!p.line_link;
    return `<div class="card"><h3>${ic('msg')} ${L3('LINE alerts', 'การแจ้งเตือนทาง LINE', 'LINEアラート')}</h3>
        ${st.cfg.lineLinking ? `<p class="muted">${st.role === 'caregiver' ? L3('Get a LINE message from the Everwell Official Account whenever a reading of the people you care for is unusual (Watch, Act or Emergency), the same ones they get.', 'รับข้อความ LINE ทุกครั้งที่ค่าของคนที่คุณดูแลผิดปกติ (เฝ้าระวัง ต้องทำ ฉุกเฉิน)จาก LINE Official Account ของ Everwell แบบเดียวกับที่ผู้ป่วยได้รับ', 'ケアしている人の値がいつもと違うとき（注意・対応・緊急）のアラートを、本人と同じくEverwellのLINE公式アカウントで受け取れます。') : L3('Get a LINE message from the Everwell Official Account whenever a reading is unusual (Watch, Act or Emergency). Caregivers you share with can get them too.', 'รับข้อความทุกครั้งที่ค่าผิดปกติ (เฝ้าระวัง ต้องทำ ฉุกเฉิน) จาก LINE Official Account ของ Everwell ผู้ดูแลที่คุณแชร์ด้วยก็รับได้', '値がいつもと違うとき（注意・対応・緊急）のアラートをEverwellのLINE公式アカウントで受け取れます。共有した介護者も受け取れます。')}</p>
        ${linked ? `<p class="note ok">${ic('check')}${L3('LINE is linked.', 'เชื่อม LINE แล้ว', 'LINE連携済み')}</p>
          <label class="check"><input type="checkbox" data-ch="line_alerts"${p.line_alerts ? ' checked' : ''}><span>${L3('Send Watch, Act and Emergency alerts to my LINE', 'ส่งการแจ้งเตือนระดับเฝ้าระวัง ต้องทำ และฉุกเฉินไปที่ LINE ของฉัน', '注意・対応・緊急アラートを自分のLINEに送る')}</span></label>
          <div class="row"><button class="btn sm" data-act="line-test">${L3('Send a test alert', 'ส่งข้อความทดสอบ', 'テスト送信')}</button><button class="btn sm danger" data-act="line-unlink">${L3('Unlink', 'ยกเลิกการเชื่อม', '連携解除')}</button></div>`
          : `<ol class="muted" style="padding-left:20px"><li>${st.cfg.lineAddUrl ? `<a href="${esc(st.cfg.lineAddUrl)}" target="_blank" rel="noopener">${L3('Add Everwell as a LINE friend', 'เพิ่ม Everwell เป็นเพื่อนใน LINE', 'EverwellをLINEで友だち追加')}</a>` : L3('Add Everwell as a LINE friend', 'เพิ่ม Everwell เป็นเพื่อนใน LINE', 'EverwellをLINEで友だち追加')}</li><li>${L3('Send the word “link” in the chat', 'พิมพ์คำว่า “link” ในแชท', 'トークで「link」と送信')}</li><li>${L3('Paste the link code you get back here', 'นำรหัสที่ได้รับมาวางที่นี่', '返ってきた連携コードをここに貼り付け')}</li></ol>
          <form class="row" data-form="line-link"><input type="text" name="code" required placeholder="U1234…abcd.0f1e…" autocomplete="off" style="flex:1;min-width:200px"><button class="btn line" type="submit">${L3('Link LINE', 'เชื่อม LINE', 'LINE連携')}</button></form>`}`
          : `<p class="muted">${L3('LINE alerts will appear here once the site owner adds the LINE channel secret.', 'การแจ้งเตือน LINE จะใช้ได้เมื่อเจ้าของเว็บตั้งค่า LINE channel secret', 'サイト管理者がLINEチャネルシークレットを設定すると利用できます。')}</p>`}</div>`;
  }
  function vProfile() {
    const p = st.profile || {}; const email = (st.session.user && st.session.user.email) || '';
    const linked = !!p.line_link;
    if (ro()) return `<h1>${L3('Profile', 'โปรไฟล์', 'プロフィール')}</h1>${flash()}
      <form class="card" data-form="profile-lite"><h3>${esc(roleName(st.role))}</h3><p class="muted">${esc(email)}</p>
        <label class="f"><span>${L3('Name shown to patients', 'ชื่อที่ผู้ป่วยเห็น', '患者に表示される名前')}</span><input type="text" name="display_name" maxlength="80" value="${esc(p.display_name || '')}"></label>
        <p class="fine">${ic('info')}${L3('Patients add you in Everwell → Sharing with this email. They can switch your access off at any time.', 'ผู้ป่วยเพิ่มคุณได้ที่ Everwell → การแชร์ ด้วยอีเมลนี้ และปิดสิทธิ์ได้ทุกเมื่อ', '患者は Everwell → 共有 でこのメールを追加します。いつでもアクセスをオフにできます。')}</p>
        <button class="btn pri" type="submit">${L3('Save', 'บันทึก', '保存')}</button></form>
      ${st.role === 'caregiver' ? lineCard() : ''}
      <div class="card"><button class="btn" data-act="signout">${ic('out')}${L3('Log out', 'ออกจากระบบ', 'ログアウト')}</button></div>`;
    return `<h1>${L3('Profile', 'โปรไฟล์', 'プロフィール')}</h1>${flash()}
      <div class="grid"><form class="card" data-form="profile"><h3>${L3('About me', 'เกี่ยวกับฉัน', '基本情報')}</h3>
        <p class="muted">${esc(email)} · subject_id <span class="code">${esc(p.subject_id || '')}</span></p>
        <label class="f"><span>${L3('Name', 'ชื่อ', '名前')}</span><input type="text" name="display_name" maxlength="80" value="${esc(p.display_name || '')}"></label>
        <div class="two"><label class="f"><span>${L3('Birth year', 'ปีเกิด (ค.ศ.)', '生まれ年')}</span><input type="number" name="birth_year" min="1900" max="${new Date().getFullYear()}" value="${esc(p.birth_year || '')}"></label>
        <label class="f"><span>${L3('Sex', 'เพศ', '性別')}</span><select name="sex"><option value="">–</option>${[['F', 'Female', 'หญิง', '女性'], ['M', 'Male', 'ชาย', '男性'], ['X', 'Other', 'อื่นๆ', 'その他']].map((o) => `<option value="${o[0]}"${p.sex === o[0] ? ' selected' : ''}>${esc(L3(o[1], o[2], o[3]))}</option>`).join('')}</select></label></div>
        <label class="f"><span>${L3('Conditions', 'โรคประจำตัว', '持病')}</span><input type="text" name="conditions" maxlength="500" value="${esc(p.conditions || '')}" placeholder="${esc(L3('e.g. high blood pressure, diabetes', 'เช่น ความดันสูง เบาหวาน', '例：高血圧、糖尿病'))}"></label>
        <label class="f"><span>${L3('Allergies', 'การแพ้ยา/อาหาร', 'アレルギー')}</span><input type="text" name="allergies" maxlength="300" value="${esc(p.allergies || '')}"></label>
        <div class="two"><label class="f"><span>${L3('Emergency contact', 'ผู้ติดต่อฉุกเฉิน', '緊急連絡先')}</span><input type="text" name="emergency_name" maxlength="80" value="${esc(p.emergency_name || '')}"></label>
        <label class="f"><span>${L3('Their phone', 'เบอร์โทร', '電話番号')}</span><input type="tel" name="emergency_phone" maxlength="30" value="${esc(p.emergency_phone || '')}"></label></div>
        <button class="btn pri" type="submit"${st.busy ? ' disabled' : ''}>${L3('Save', 'บันทึก', '保存')}</button></form>
      <div>
      ${lineCard()}
      <div class="card"><h3>${ic('lock')} ${L3('My data', 'ข้อมูลของฉัน', 'わたしのデータ')}</h3>
        <p class="muted">${L3('Stored in MIMIC-IV-style tables (chartevents, prescriptions, emar). Only your account can read them.', 'เก็บในตารางแบบ MIMIC-IV (chartevents, prescriptions, emar) มีเพียงบัญชีของคุณที่อ่านได้', 'MIMIC-IV形式の表（chartevents, prescriptions, emar）に保存。読めるのはあなたのアカウントだけです。')}</p>
        <div class="row"><button class="btn sm" data-act="export-json">${ic('file')}${L3('Download all (JSON)', 'ดาวน์โหลดทั้งหมด (JSON)', '全件ダウンロード (JSON)')}</button><button class="btn sm" data-act="export-csv">${ic('file')}${L3('Readings (CSV)', 'ค่าที่บันทึก (CSV)', '測定値 (CSV)')}</button></div>
        <details style="margin-top:12px"><summary>${L3('Access log', 'บันทึกการเข้าถึง', 'アクセス記録')}</summary><ul class="list">${st.audit.map((a) => `<li><span>${esc(a.section_viewed)} · ${esc(a.action)}</span><small>${fDT(Date.parse(a.timestamp))}</small></li>`).join('') || `<li class="muted">–</li>`}</ul></details></div>
      <div class="card"><div class="row"><button class="btn" data-act="signout">${ic('out')}${L3('Log out', 'ออกจากระบบ', 'ログアウト')}</button><button class="btn danger" data-act="wipe">${ic('trash')}${L3('Delete all my health data', 'ลบข้อมูลสุขภาพทั้งหมดของฉัน', '健康データをすべて削除')}</button></div></div>
      </div></div>`;
  }

  // ---------- actions ----------
  async function guard(fn) {
    if (st.busy) return; st.busy = true; render();
    try { await fn(); } catch (e) { console.error(e); st.flash = { kind: 'err', msg: e.message || String(e), raw: e.raw }; toast(e.message || String(e), 'err'); }
    st.busy = false; render();
  }
  async function sendLine(alertRow, test, texts) {
    // the server sends it to the patient and to each caregiver who linked LINE; doctors are not included
    if (!st.cfg.lineLinking || alertRow.severity < 1) return '';
    try {
      await api.fresh();
      const r = await fetch('/api/line-me', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + st.session.access_token }, body: JSON.stringify({ alert_id: alertRow.id, test: !!test, texts: texts || null }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.sent) { alertRow.line_sent = true; return j.caregivers ? L3(`Also sent on LINE (${j.sent}, including ${j.caregivers} caregiver${j.caregivers > 1 ? 's' : ''}).`, `ส่งทาง LINE แล้ว (${j.sent} คน รวมผู้ดูแล ${j.caregivers} คน)`, `LINEにも送信しました（${j.sent}人、うち介護者${j.caregivers}人）。`) : L3('Also sent to LINE.', 'ส่งไปที่ LINE แล้วด้วย', 'LINEにも送信しました。'); }
      if (r.status === 409) return test ? L3('Link LINE first.', 'เชื่อม LINE ก่อน', '先にLINEを連携してください。') : '';
      return L3('Could not send to LINE right now.', 'ส่งไปที่ LINE ไม่ได้ในขณะนี้', '今はLINEに送信できませんでした。');
    } catch (e) { return L3('Could not send to LINE right now.', 'ส่งไปที่ LINE ไม่ได้ในขณะนี้', '今はLINEに送信できませんでした。'); }
  }
  async function signinOnly(fd) {
      setSession(await api.auth('token?grant_type=password', { email: fd.get('email').trim(), password: fd.get('password') }));
      await loadAll();
      if (st.role !== st.signRole) { const real = st.role; try { await api.auth('logout'); } catch (e) { } signedOut(); st.signRole = real; persist(); throw new Error(L3(`This email is registered as a ${roleName(real)} account. ${roleName(real)} is now selected; log in again.`, `อีเมลนี้เป็นบัญชี${roleName(real)} เลือก${roleName(real)}ให้แล้ว กรุณาเข้าสู่ระบบอีกครั้ง`, `このメールは${roleName(real)}アカウントです。${roleName(real)}を選択しました。もう一度ログインしてください。`)); }
      go(st.role === 'doctor' ? 'patients' : 'home');
    }
  const F = {
    signin: (fd) => guard(async () => {
      st.lastEmail = fd.get('email').trim(); st.needConfirm = false;
      try { await signinOnly(fd); } catch (e) { if (e.code === 'email_not_confirmed' || /not confirmed/i.test(e.raw || '')) st.needConfirm = true; throw e; }
    }),
    signup: (fd) => guard(async () => {
      if (!fd.get('consent')) throw new Error(L3('Please tick the consent box.', 'กรุณาติ๊กช่องยินยอม', '同意にチェックしてください。'));
      const j = await api.auth('signup?redirect_to=' + encodeURIComponent(here()), { email: fd.get('email').trim(), password: fd.get('password'), data: { display_name: String(fd.get('name') || '').trim().slice(0, 80), consent_at: new Date().toISOString(), lang: st.lang, role: st.signRole } });
      if (j.access_token) { setSession(j); await loadAll(); st.flash = { kind: 'ok', msg: L3('Account created. Welcome to Everwell!', 'สร้างบัญชีแล้ว ยินดีต้อนรับสู่ Everwell!', 'アカウントを作成しました。ようこそ！') }; go(st.role === 'doctor' ? 'patients' : 'home'); }
      else { st.flash = { kind: 'ok', msg: L3('Check your email and tap the confirmation link, then log in here.', 'ตรวจอีเมลและกดลิงก์ยืนยัน แล้วกลับมาเข้าสู่ระบบที่นี่', 'メールの確認リンクを開いてから、ここでログインしてください。') }; go('signin'); }
    }),
    forgot: (fd) => guard(async () => {
      await api.auth('recover?redirect_to=' + encodeURIComponent(here()), { email: fd.get('email').trim() });
      st.flash = { kind: 'ok', msg: L3('If that email has an account, a reset link is on its way.', 'ถ้าอีเมลนี้มีบัญชี ลิงก์ตั้งรหัสใหม่จะถูกส่งไป', 'アカウントがあれば、再設定リンクを送信しました。') };
    }),
    reset: (fd) => guard(async () => {
      await api.fresh(); await api.auth('user', { password: fd.get('password') }, 'PUT');
      if (!st.loaded) await loadAll();
      st.flash = { kind: 'ok', msg: L3('Password updated.', 'อัปเดตรหัสผ่านแล้ว', 'パスワードを更新しました。') }; go('home');
    }),
    log: (fd) => guard(async () => {
      if (!cw()) throw new Error(L3('You can’t add to this record.', 'คุณเพิ่มข้อมูลในบันทึกนี้ไม่ได้', 'この記録には追加できません。'));
      const when = fd.get('when') ? new Date(fd.get('when')).getTime() : Date.now();
      if (!isFinite(when) || when > Date.now() + 5 * MIN) throw new Error(L3('The time can’t be in the future.', 'เวลาต้องไม่เป็นอนาคต', '未来の日時は入力できません。'));
      const src = SOURCES[fd.get('src')] ? fd.get('src') : 'other';
      const vals = {}, rejected = [], ver = {};
      KEYS.forEach((k) => { const raw = String(fd.get(k) || '').trim(); if (raw === '') return; const v = Number(raw); if (!isFinite(v) || v < M[k].range[0] || v > M[k].range[1]) { rejected.push({ k, v: raw }); return; } vals[k] = v; ver[k] = k === 'pain' ? 'self' : SOURCES[src].ver; });
      if (!Object.keys(vals).length) throw new Error(rejected.length ? L3('Those values are outside what is possible. Please check and try again.', 'ค่าที่กรอกเป็นไปไม่ได้ กรุณาตรวจสอบอีกครั้ง', 'ありえない値です。確認してください。') : L3('Enter at least one value.', 'กรอกอย่างน้อยหนึ่งค่า', '少なくとも1つ入力してください。'));
      const ev = evaluate(vals, when);
      const note = String(fd.get('note') || '').slice(0, 500) || null;
      const rows = Object.keys(vals).map((k) => ({ user_id: rid(), charttime: new Date(when).toISOString(), itemid: M[k].itemid, value: String(vals[k]), valuenum: vals[k], valueuom: M[k].uom, source: k === 'pain' ? 'self-report' : src, verification: ver[k], note }));
      const saved = await api.ins('chartevents', rows);
      (saved || []).forEach((r) => st.readings.push({ ...r, t: Date.parse(r.charttime), k: BY_ITEM[r.itemid], v: Number(r.valuenum) }));
      st.readings.sort((a, b) => b.t - a.t || b.id - a.id);
      const ns0 = nextStep(ev), ns = thirdNs(ns0, aboutName()); let line = '';
      if (ev.sev >= 1) {
        const old = st.alerts.filter((a) => a.status === 'active');
        if (old.length) { await api.upd('alerts', `user_id=eq.${rid()}&status=eq.active`, { status: 'resolved' }); old.forEach((a) => (a.status = 'resolved')); }
        const ar = await api.ins('alerts', { user_id: rid(), time: new Date(when).toISOString(), severity: ev.sev, title: ns0.title, msg: ns0.msg, action: ns0.action, items: ev.items.map((i) => ({ k: i.k, v: i.v, tier: i.tier, dir: i.dir, z: Math.round(i.z * 100) / 100, u: i.unusual, bm: i.base ? Math.round(i.base.mean * 10) / 10 : null })) });
        const a = { ...ar[0], t: Date.parse(ar[0].time) }; st.alerts.unshift(a);
        line = await sendLine(a, false, lineTexts(ev, (pat() && pat().display_name) || null));
      } else {
        // a normal re-test closes the open alert
        const open = st.alerts.filter((a) => a.status === 'active' && a.t <= when);
        if (open.length) { await api.upd('alerts', `user_id=eq.${rid()}&status=eq.active&time=lte.${new Date(when).toISOString()}`, { status: 'resolved' }); open.forEach((a) => (a.status = 'resolved')); }
      }
      st.last = { ev, ns, t: when, ver, rejected, line };
      window.scrollTo(0, 0);
    }),
    med: (fd) => guard(async () => {
      if (!md()) throw new Error(L3('You can’t add medicines to this record.', 'คุณเพิ่มยาในบันทึกนี้ไม่ได้', 'この記録には薬を追加できません。'));
      const slots = fd.getAll('slot').filter((s) => SLOTS.some((x) => x[0] === s)); const prn = !!fd.get('prn');
      if (!slots.length && !prn) throw new Error(L3('Choose when to take it, or tick “Only when needed”.', 'เลือกเวลากิน หรือติ๊ก “เฉพาะเมื่อมีอาการ”', '服用時間を選ぶか「必要時のみ」にチェックしてください。'));
      const r = await api.ins('prescriptions', { user_id: rid(), drug: String(fd.get('drug')).trim().slice(0, 120), dose_val_rx: String(fd.get('dose') || '').slice(0, 30) || null, dose_unit_rx: String(fd.get('unit') || '').slice(0, 30), slots: prn ? [] : slots, prn, plain: String(fd.get('plain') || '').slice(0, 300) || null });
      st.rx.push(r[0]); st.flash = { kind: 'ok', msg: L3('Medicine added.', 'เพิ่มยาแล้ว', '薬を追加しました。') };
    }),
    profile: (fd) => guard(async () => {
      const row = { display_name: fd.get('display_name').trim().slice(0, 80) || null, birth_year: fd.get('birth_year') ? Number(fd.get('birth_year')) : null, sex: fd.get('sex') || null, conditions: fd.get('conditions').trim() || null, allergies: fd.get('allergies').trim() || null, emergency_name: fd.get('emergency_name').trim() || null, emergency_phone: fd.get('emergency_phone').trim() || null, updated_at: new Date().toISOString() };
      const r = await api.upd('profiles', `user_id=eq.${uid()}`, row); st.profile = r[0] || st.profile;
      st.flash = { kind: 'ok', msg: L3('Profile saved.', 'บันทึกโปรไฟล์แล้ว', '保存しました。') };
    }),
    share: (fd) => guard(async () => {
      await api.rpc('grant_access', { p_email: String(fd.get('email') || '').trim(), p_role: fd.get('role') === 'doctor' ? 'doctor' : 'caregiver' });
      const [team, names] = await Promise.all([api.rpc('my_team'), api.rpc('viewer_names')]); st.team = team || []; st.names = {}; (names || []).forEach((n) => (st.names[n.viewer_id] = n));
      const au = await api.sel('audit_view_logs', `select=*&user_id=eq.${uid()}&order=timestamp.desc&limit=40`); st.audit = au || [];
      st.flash = { kind: 'ok', msg: L3('Access given. They can now see your record.', 'ให้สิทธิ์แล้ว เขาดูข้อมูลของคุณได้แล้ว', 'アクセスを許可しました。相手はあなたの記録を見られます。') };
    }),
    'profile-lite': (fd) => guard(async () => { const r = await api.upd('profiles', `user_id=eq.${uid()}`, { display_name: String(fd.get('display_name') || '').trim().slice(0, 80) || null, updated_at: new Date().toISOString() }); st.profile = r[0] || st.profile; st.flash = { kind: 'ok', msg: L3('Saved.', 'บันทึกแล้ว', '保存しました。') }; }),
    'line-link': (fd) => guard(async () => {
      const code = String(fd.get('code') || '').trim();
      if (!/^U[0-9a-f]{32}\.[0-9a-f]{16}$/.test(code)) throw new Error(L3('That doesn’t look like a link code. Send “link” to the Everwell LINE account to get one.', 'รหัสไม่ถูกต้อง พิมพ์ “link” ใน LINE ของ Everwell เพื่อรับรหัส', '連携コードの形式が違います。Everwell公式LINEに「link」と送ってください。'));
      const r = await api.upd('profiles', `user_id=eq.${uid()}`, { line_link: code, line_alerts: true }); st.profile = r[0] || st.profile;
      await audit('LINE alerts', 'link');
      st.flash = { kind: 'ok', msg: L3('LINE linked. Send a test alert to check.', 'เชื่อม LINE แล้ว ลองส่งข้อความทดสอบ', 'LINE連携しました。テスト送信で確認できます。') };
    })
  };
  const A = {
    resend: () => guard(async () => { await api.auth('resend?redirect_to=' + encodeURIComponent(here()), { type: 'signup', email: st.lastEmail }); st.needConfirm = false; st.flash = { kind: 'ok', msg: L3('Confirmation email sent again. Open the newest one.', 'ส่งอีเมลยืนยันอีกครั้งแล้ว เปิดฉบับล่าสุด', '確認メールを再送しました。最新のメールを開いてください。') }; }),
    lang: async (el) => { st.lang = el.dataset.v; saved.langChosen = true; persist(); render(); if (st.loaded && st.profile) { try { await api.upd('profiles', `user_id=eq.${uid()}`, { lang: st.lang }); st.profile.lang = st.lang; } catch (e) { } } },
    metric: (el) => { st.metric = el.dataset.v; render(); },
    signrole: (el) => { st.signRole = ROLES[el.dataset.v] ? el.dataset.v : 'patient'; persist(); render(); },
    pick: (el) => guard(async () => { st.viewing = el.dataset.v; persist(); await loadRecord(st.viewing); go('home'); }),
    refresh: () => guard(async () => { await loadAll(); }),
    unshare: (el) => { const m = st.team.find((x) => x.id === Number(el.dataset.v)); if (!m) return; st.modal = `<h3>${L3('Remove', 'นำออก', '削除')} ${esc(m.display_name || m.email)}?</h3><p class="muted">${L3('They lose access now. You can add them again later.', 'เขาจะหมดสิทธิ์ทันที และเพิ่มกลับได้ภายหลัง', 'すぐにアクセスできなくなります。後で再追加できます。')}</p><div class="row"><button class="btn danger solid" data-act="unshare-go" data-v="${m.id}">${L3('Remove', 'นำออก', '削除')}</button><button class="btn" data-act="close">${L3('Cancel', 'ยกเลิก', 'キャンセル')}</button></div>`; renderOverlays(); },
    'unshare-go': (el) => { st.modal = null; guard(async () => { const id = Number(el.dataset.v); const m = st.team.find((x) => x.id === id); await api.del('care_team', `id=eq.${id}`); st.team = st.team.filter((x) => x.id !== id); await audit('Sharing', 'remove ' + ((m && (m.display_name || m.email)) || '')); }); },
    resolve: (el) => guard(async () => { await api.upd('alerts', `id=eq.${Number(el.dataset.v)}`, { status: 'resolved' }); const a = st.alerts.find((x) => x.id === Number(el.dataset.v)); if (a) a.status = 'resolved'; }),
    care: (el) => {
      const k = el.dataset.v, other = k === 'other';
      st.modal = `<h3>${ic(careIcon(k))} ${esc(other ? L3('Add your own entry', 'เพิ่มรายการเอง', '自由に追加') : careName(k))}</h3>
        <form data-form="care"><input type="hidden" name="kind" value="${esc(k)}">
        ${other ? `<label class="f"><span>${L3('What happened?', 'เกิดอะไรขึ้น', '何がありましたか？')}</span><input type="text" name="val" maxlength="80" required></label>` : ''}
        <label class="f"><span>${L3('Note', 'หมายเหตุ', 'メモ')} <small>${L3('(optional)', '(ไม่บังคับ)', '（任意）')}</small></span><textarea name="note" maxlength="500"></textarea></label>
        <div class="row"><button class="btn pri" type="submit">${L3('Save', 'บันทึก', '保存')}</button><button class="btn" type="button" data-act="close">${L3('Cancel', 'ยกเลิก', 'キャンセル')}</button></div></form>`;
      renderOverlays(); const f = document.querySelector('form[data-form=care] input[name=val], form[data-form=care] textarea'); if (f) f.focus();
    },
    take: (el) => takeDose(el, 'Administered'),
    skip: (el) => takeDose(el, 'Not Given'),
    stop: (el) => guard(async () => { const r = await api.upd('prescriptions', `id=eq.${Number(el.dataset.v)}`, { stoptime: new Date().toISOString() }); const i = st.rx.findIndex((x) => x.id === Number(el.dataset.v)); if (i >= 0 && r[0]) st.rx[i] = r[0]; }),
    delreading: (el) => { st.modal = `<h3>${L3('Delete this reading?', 'ลบค่านี้?', 'この測定値を削除しますか？')}</h3><p class="muted">${L3('This can’t be undone.', 'ย้อนกลับไม่ได้', '元に戻せません。')}</p><div class="row"><button class="btn danger solid" data-act="delreading-go" data-v="${esc(el.dataset.v)}">${L3('Delete', 'ลบ', '削除')}</button><button class="btn" data-act="close">${L3('Cancel', 'ยกเลิก', 'キャンセル')}</button></div>`; renderOverlays(); },
    'delreading-go': (el) => { st.modal = null; guard(async () => { const id = Number(el.dataset.v); await api.del('chartevents', `id=eq.${id}`); st.readings = st.readings.filter((r) => r.id !== id); await audit('chartevents', 'delete 1 row'); }); },
    close: () => { st.modal = null; renderOverlays(); },
    'modal-bg': (el, e) => { if (e.target === el) { st.modal = null; renderOverlays(); } },
    signout: async () => { try { await api.auth('logout'); } catch (e) { } signedOut(); go('signin'); },
    wipe: () => { st.modal = `<h3>${L3('Delete all my health data?', 'ลบข้อมูลสุขภาพทั้งหมด?', '健康データをすべて削除しますか？')}</h3><p class="muted">${L3('All readings, medicines, doses and alerts will be removed for good. Your login and the access log stay. Type DELETE to confirm.', 'ค่าที่บันทึก ยา การกินยา และการแจ้งเตือนทั้งหมดจะถูกลบถาวร บัญชีและบันทึกการเข้าถึงยังอยู่ พิมพ์ DELETE เพื่อยืนยัน', '測定値・薬・服薬記録・アラートが完全に削除されます。ログインとアクセス記録は残ります。確認のためDELETEと入力してください。')}</p>
        <form data-form="wipe"><input type="text" name="confirm" autocomplete="off" required><div class="row" style="margin-top:10px"><button class="btn danger solid" type="submit">${L3('Delete everything', 'ลบทั้งหมด', 'すべて削除')}</button><button class="btn" type="button" data-act="close">${L3('Cancel', 'ยกเลิก', 'キャンセル')}</button></div></form>`; renderOverlays(); },
    'export-json': () => guard(async () => {
      const [pr, rd, rx, em, al] = await Promise.all([api.sel('profiles', `select=*&user_id=eq.${uid()}`), api.sel('chartevents', `select=*&user_id=eq.${uid()}&order=charttime.asc`), api.sel('prescriptions', `select=*&user_id=eq.${uid()}`), api.sel('emar', `select=*&user_id=eq.${uid()}&order=charttime.asc`), api.sel('alerts', `select=*&user_id=eq.${uid()}&order=time.asc`)]);
      download(`everwell-${dateTag()}.json`, 'application/json', JSON.stringify({ exported_at: new Date().toISOString(), schema: 'MIMIC-IV v3.1 table names', profiles: pr, chartevents: rd, prescriptions: rx, emar: em, alerts: al }, null, 2));
      await audit('All data', 'export JSON');
    }),
    'export-csv': () => guard(async () => {
      const rd = await api.sel('chartevents', `select=charttime,itemid,value,valuenum,valueuom,source,verification,note&user_id=eq.${uid()}&order=charttime.asc`);
      const cols = ['charttime', 'itemid', 'label', 'valuenum', 'valueuom', 'source', 'verification', 'note'];
      const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"' : s; };
      download(`everwell-chartevents-${dateTag()}.csv`, 'text/csv', [cols.join(',')].concat((rd || []).map((r) => [r.charttime, r.itemid, BY_ITEM[r.itemid] ? M[BY_ITEM[r.itemid]].name[0] : '', r.valuenum, r.valueuom, r.source, r.verification, r.note].map(q).join(','))).join('\n'));
      await audit('chartevents', 'export CSV');
    }),
    'line-test': () => guard(async () => {
      const ar = await api.ins('alerts', { user_id: uid(), severity: 2, status: 'resolved', title: L3('Test alert', 'ทดสอบการแจ้งเตือน', 'テストアラート'), msg: L3('This is a test from your Everwell profile.', 'นี่คือข้อความทดสอบจากโปรไฟล์ Everwell ของคุณ', 'Everwellのプロフィールからのテストです。'), action: L3('Nothing to do. LINE alerts are working.', 'ไม่ต้องทำอะไร การแจ้งเตือน LINE ใช้ได้', '対応不要です。LINEアラートは正常です。') });
      const a = { ...ar[0], t: Date.parse(ar[0].time) }; st.alerts.unshift(a);
      const msg = await sendLine(a, true);
      st.flash = { kind: a.line_sent ? 'ok' : 'err', msg: a.line_sent ? L3('Test alert sent. Check LINE.', 'ส่งข้อความทดสอบแล้ว ดูใน LINE', 'テストを送信しました。LINEを確認してください。') : msg };
    }),
    'line-unlink': () => guard(async () => { const r = await api.upd('profiles', `user_id=eq.${uid()}`, { line_link: null, line_alerts: false }); st.profile = r[0] || st.profile; await audit('LINE alerts', 'unlink'); })
  };
  F.care = (fd) => {
    const kind = CARE.some((c) => c[0] === fd.get('kind')) ? fd.get('kind') : 'other';
    const value = String(fd.get('val') || '').trim().slice(0, 80) || null, note = String(fd.get('note') || '').trim().slice(0, 500) || null;
    if (kind === 'other' && !value) { toast(L3('Write what happened.', 'เขียนว่าเกิดอะไรขึ้น', '内容を入力してください。'), 'err'); return; }
    st.modal = null; guard(async () => {
      if (!cw()) throw new Error(L3('You can’t add to this record.', 'คุณเพิ่มข้อมูลในบันทึกนี้ไม่ได้', 'この記録には追加できません。'));
      const r = await api.ins('care_logs', { user_id: rid(), kind, value, note });
      st.care = st.care || []; st.care.unshift({ ...r[0], t: Date.parse(r[0].time) });
      toast(L3('Saved', 'บันทึกแล้ว', '保存しました'), 'ok');
    });
  };
  F.wipe = (fd) => { if (String(fd.get('confirm')).trim().toUpperCase() !== 'DELETE') { toast(L3('Type DELETE to confirm.', 'พิมพ์ DELETE เพื่อยืนยัน', '確認のためDELETEと入力してください。'), 'err'); return; } st.modal = null; guard(async () => {
    for (const t of ['emar', 'alerts', 'chartevents', 'prescriptions', 'care_logs']) await api.del(t, `user_id=eq.${uid()}`);
    await api.upd('profiles', `user_id=eq.${uid()}`, { birth_year: null, sex: null, conditions: null, allergies: null, emergency_name: null, emergency_phone: null, line_link: null, line_alerts: false });
    await audit('All data', 'delete all');
    await loadAll(); st.flash = { kind: 'ok', msg: L3('All your health data was deleted.', 'ลบข้อมูลสุขภาพทั้งหมดแล้ว', '健康データをすべて削除しました。') };
  }); };
  async function takeDose(el, what) {
    const rxId = Number(el.dataset.rx); const rx = st.rx.find((r) => r.id === rxId); if (!rx) return;
    const sch = el.dataset.sch ? Number(el.dataset.sch) : null;
    if (what === 'Administered') {
      const recent = st.emar.find((e) => e.prescription_id === rxId && e.event_txt === 'Administered' && Date.now() - e.t < (rx.prn ? 4 : 2) * HOUR);
      if (recent && !el.dataset.sure) { st.modal = `<h3>${L3('Already taken recently', 'เพิ่งกินไปแล้ว', '最近服用済みです')}</h3><p>${esc(rx.drug)}: ${L3('taken at', 'กินเมื่อ', '服用時刻')} ${fT(recent.t)}. ${L3('Taking another dose now could be a double dose. Check with your doctor or pharmacist if unsure.', 'การกินซ้ำตอนนี้อาจเป็นการกินเกินขนาด ถ้าไม่แน่ใจให้ถามแพทย์หรือเภสัชกร', '今また飲むと二重服用になるおそれがあります。不安なら医師・薬剤師に確認を。')}</p><div class="row"><button class="btn" data-act="close">${L3('Don’t take it', 'ไม่กิน', '飲まない')}</button><button class="btn danger" data-act="take" data-sure="1" data-rx="${rxId}"${sch ? ` data-sch="${sch}"` : ''}>${L3('Record anyway', 'บันทึกต่อ', 'それでも記録')}</button></div>`; renderOverlays(); return; }
    }
    st.modal = null;
    await guard(async () => {
      const r = await api.ins('emar', { user_id: rid(), prescription_id: rxId, medication: rx.drug, event_txt: what, scheduletime: sch ? new Date(sch).toISOString() : null });
      st.emar.unshift({ ...r[0], t: Date.parse(r[0].charttime), sch: r[0].scheduletime ? Date.parse(r[0].scheduletime) : null });
    });
  }
  const dateTag = () => new Date().toISOString().slice(0, 10);
  function download(name, type, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (!el || !A[el.dataset.act]) return; if (el.tagName === 'A') e.preventDefault(); A[el.dataset.act](el, e); });
  document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-form]'); if (!f || !F[f.dataset.form]) return; e.preventDefault(); F[f.dataset.form](new FormData(f)); });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-ch]'); if (!el) return;
    if (el.dataset.ch === 'showpw') { const f = el.closest('form'); if (f) f.querySelectorAll('input[name=password]').forEach((i) => (i.type = el.checked ? 'text' : 'password')); return; }
    if (el.dataset.ch === 'patient') guard(async () => { st.viewing = el.value; persist(); await loadRecord(st.viewing); });
    if (el.dataset.ch === 'share') guard(async () => {
      const id = Number(el.dataset.v), on = el.checked; const m = st.team.find((x) => x.id === id);
      await api.upd('care_team', `id=eq.${id}`, { active: on, updated_at: new Date().toISOString() }); if (m) m.active = on;
      await audit('Sharing', (on ? 'access on: ' : 'access off: ') + ((m && (m.display_name || m.email)) || ''));
      toast(on ? L3('Access switched on', 'เปิดสิทธิ์แล้ว', 'アクセスをオンにしました') : L3('Access switched off', 'ปิดสิทธิ์แล้ว', 'アクセスをオフにしました'));
    });
    if (el.dataset.ch === 'line_alerts') guard(async () => { const r = await api.upd('profiles', `user_id=eq.${uid()}`, { line_alerts: el.checked }); st.profile = r[0] || st.profile; });
  });
  window.addEventListener('hashchange', () => { st.modal = null; render(); window.scrollTo(0, 0); });
  let rz = null; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(drawChart, 150); });

  // ---------- start ----------
  async function start() {
    try { const r = await fetch('/api/config', { cache: 'no-store' }); st.cfg = r.ok ? await r.json() : { accounts: false }; } catch (e) { st.cfg = { accounts: false }; }
    // Links from Supabase emails come back as #access_token=…&type=signup|recovery (or #error=…)
    const h = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    let next = null;
    if (h.get('error_description')) { st.flash = { kind: 'err', msg: h.get('error_description') }; next = 'signin'; }
    else if (h.get('access_token') && st.cfg.accounts) {
      try {
        const u = await fetch(st.cfg.supabaseUrl + '/auth/v1/user', { headers: { apikey: st.cfg.supabaseAnonKey, Authorization: 'Bearer ' + h.get('access_token') } }).then((r) => r.ok ? r.json() : null);
        if (u) { setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_at: Number(h.get('expires_at')) || 0, expires_in: Number(h.get('expires_in')) || 3600, user: u }); next = h.get('type') === 'recovery' ? 'reset' : 'home'; if (next === 'home') st.flash = { kind: 'ok', msg: L3('Email confirmed. Welcome to Everwell!', 'ยืนยันอีเมลแล้ว ยินดีต้อนรับสู่ Everwell!', 'メールを確認しました。ようこそ！') }; }
      } catch (e) { }
    }
    if (next) history.replaceState(null, '', location.pathname + location.search + '#' + next);
    render();
    if (st.cfg.accounts && st.session) { try { if (await api.fresh()) await loadAll(); } catch (e) { st.flash = { kind: 'err', msg: e.message }; } render(); }
    // keep a caregiver's or doctor's view current: access switched off by the patient takes effect on the next refresh
    setInterval(() => { if (st.loaded && ro() && !st.busy && document.visibilityState === 'visible') loadAll().then(render).catch(() => { }); }, 60000);
  }
  start();
})();
