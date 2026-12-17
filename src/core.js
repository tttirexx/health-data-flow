/* The Health Data Flow — shared client-side store + Collect → Verify → Govern → Archive → Interpret & Act engine.
   Protect (RBAC, audit logging, minimisation) is enforced inside these functions, not in the screens. */
(function () {
  'use strict';
  const H = window.H;
  const KEY = 'hdf-state-v1';
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  H.MIN = MIN; H.HOUR = HOUR; H.DAY = DAY;
  const CASE_KEYS = ['peam', 'boonmee', 'soe'];
  H.CASE_KEYS = CASE_KEYS;
  H.FAMILY_DEFAULT = { peam: 'u_prema', boonmee: 'u_ann', soe: 'u_soe' };
  H.START_CLOCK = { peam: [9, 45], boonmee: [7, 10], soe: [18, 30] };

  function localMidnight(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }

  function fresh(keep) {
    const day0 = localMidnight(Date.now());
    const clock = {};
    CASE_KEYS.forEach((k) => (clock[k] = day0 + (H.START_CLOCK[k][0] * 60 + H.START_CLOCK[k][1]) * MIN));
    const s = {
      v: 1, day0, role: keep ? keep.role : null, caseKey: keep ? keep.caseKey : 'peam', lang: keep ? keep.lang : 'en', clock,
      persona: { family: Object.assign({}, H.FAMILY_DEFAULT), clinician: 'u_araya' },
      prefs: { patientView: 'simple', largeText: false, numbersView: false, digest: false, trendDays: 14, histFilter: 'all' },
      simulated: {}, trace: null, seq: 1000,
      db: H.buildSeed(day0)
    };
    sealAudit(s.db);
    return s;
  }

  let S;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (s && s.v === 1 && s.db && s.db.patients) return s; }
    } catch (e) { /* storage may be blocked in a sandbox: run in memory */ }
    return fresh();
  }
  S = load();
  H.S = () => S;

  const listeners = [];
  let chan = null;
  try { chan = new BroadcastChannel('hdf-sync'); chan.onmessage = (e) => { if (e.data && e.data.v === 1) { S = e.data; listeners.forEach((f) => f('remote')); } }; } catch (e) { chan = null; }
  try { window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { try { S = JSON.parse(e.newValue); listeners.forEach((f) => f('remote')); } catch (x) { } } }); } catch (e) { }

  H.on = (f) => listeners.push(f);
  H.commit = function (quiet) {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
    try { if (chan) chan.postMessage(JSON.parse(JSON.stringify(S))); } catch (e) { }
    if (!quiet) listeners.forEach((f) => f('local'));
  };
  H.reset = function () { S = fresh(S); H.commit(); };
  H.nextId = () => ++S.seq;

  // ---------- accessors ----------
  H.ck = () => S.caseKey;
  H.case = (k) => H.CASES[k || S.caseKey];
  H.sid = (k) => H.CASES[k || S.caseKey].subject_id;
  H.keyOf = (sid) => CASE_KEYS.find((k) => H.CASES[k].subject_id === sid);
  H.now = (k) => S.clock[k || S.caseKey];
  H.setNow = (t, k) => { S.clock[k || S.caseKey] = t; };
  H.rows = (table, sid) => S.db[table].filter((r) => r.subject_id === (sid || H.sid()));
  H.thresholds = (sid) => S.db.thresholds.find((t) => t.subject_id === (sid || H.sid()));
  H.rx = (sid) => H.rows('prescriptions', sid).filter((p) => !p.stoptime);
  H.viewer = () => S.role === 'patient' ? ({ peam: 'u_peam', boonmee: 'u_boonmee', soe: 'u_mother' })[S.caseKey] : S.role === 'family' ? S.persona.family[S.caseKey] : S.role === 'clinician' ? S.persona.clinician : null;
  H.person = (id) => H.PEOPLE[id] || { name: id, role: '?' };

  // ---------- Protect: tamper-evident audit chain ----------
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
  function auditBody(a, prev) { return prev + '|' + a.log_id + '|' + a.subject_id + '|' + a.viewer_id + '|' + a.timestamp + '|' + a.section_viewed + '|' + a.action; }
  function sealAudit(db) {
    const bySid = {};
    db.audit_view_logs.sort((a, b) => a.log_id - b.log_id).forEach((a) => { const prev = bySid[a.subject_id] || '00000000'; if (!a.hash) { a.prev = prev; a.hash = fnv(auditBody(a, prev)); } bySid[a.subject_id] = a.hash; });
  }
  H.verifyChain = function (sid) {
    let prev = '00000000';
    for (const a of S.db.audit_view_logs.filter((x) => x.subject_id === sid).sort((x, y) => x.log_id - y.log_id)) { if (a.prev !== prev || a.hash !== fnv(auditBody(a, prev))) return false; prev = a.hash; }
    return true;
  };
  H.audit = function (sid, viewerId, section, action) {
    if (!viewerId) return;
    const list = S.db.audit_view_logs.filter((a) => a.subject_id === sid);
    const last = list[list.length - 1];
    if (last && last.viewer_id === viewerId && last.section_viewed === section && (action || 'view') === last.action && H.now(H.keyOf(sid)) - last.timestamp < 30 * MIN) return false;
    const p = H.person(viewerId);
    const id = (S.db.audit_view_logs.reduce((m, a) => Math.max(m, a.log_id), 0)) + 1;
    const a = { log_id: id, subject_id: sid, viewer_id: viewerId, viewer_name: p.name, viewer_role: p.role, timestamp: H.now(H.keyOf(sid)), section_viewed: section, action: action || 'view' };
    a.prev = last ? last.hash : '00000000';
    a.hash = fnv(auditBody(a, a.prev));
    S.db.audit_view_logs.push(a);
    return true;
  };

  // ---------- Govern: access control ----------
  H.access = function (viewerId, sid) {
    sid = sid || H.sid();
    const t = H.now(H.keyOf(sid));
    const g = S.db.care_team_access.filter((a) => a.subject_id === sid && a.viewer_id === viewerId && a.status === 'active' && (!a.expires_at || a.expires_at > t));
    if (!g.length) return null;
    const rank = { simple: 1, 'read-only-temp': 2, technical: 2, full: 3 };
    return g.sort((a, b) => rank[b.access_level] - rank[a.access_level])[0];
  };
  H.canSeeNumbers = function (viewerId, sid) {
    const a = H.access(viewerId, sid);
    return !!a && (a.access_level !== 'simple' || a.decision_maker);
  };
  H.grant = function (sid, viewerId, level, hours, by, via) {
    const t = H.now(H.keyOf(sid));
    S.db.care_team_access.filter((a) => a.subject_id === sid && a.viewer_id === viewerId && a.status === 'active' && a.access_level === level).forEach((a) => (a.status = 'replaced'));
    const p = H.person(viewerId);
    const row = { access_id: H.nextId(), subject_id: sid, viewer_id: viewerId, viewer_role: p.role, access_level: level, primary_contact: false, decision_maker: false, granted_at: t, granted_by: by, expires_at: hours ? t + hours * HOUR : null, status: 'active', via: via || 'patient' };
    S.db.care_team_access.push(row);
    H.audit(sid, by, `Granted ${level} access to ${p.name}${hours ? ' (' + hours + 'h)' : ''}`, 'grant');
    return row;
  };
  H.revoke = function (accessId, by) {
    const a = S.db.care_team_access.find((x) => x.access_id === accessId);
    if (!a) return;
    a.status = 'revoked';
    H.audit(a.subject_id, by, `Revoked ${a.access_level} access for ${H.person(a.viewer_id).name}`, 'revoke');
  };
  H.requestAccess = function (sid, viewerId, level, reason) {
    const ex = S.db.access_requests.find((r) => r.subject_id === sid && r.viewer_id === viewerId && r.status === 'pending');
    if (ex) return ex;
    const r = { req_id: H.nextId(), subject_id: sid, viewer_id: viewerId, level, reason, created: H.now(H.keyOf(sid)), status: 'pending' };
    S.db.access_requests.push(r);
    H.audit(sid, viewerId, `Requested ${level} access`, 'request');
    return r;
  };
  H.answerRequest = function (reqId, allow, by) {
    const r = S.db.access_requests.find((x) => x.req_id === reqId);
    if (!r) return;
    r.status = allow ? 'approved' : 'declined';
    r.answered = H.now(H.keyOf(r.subject_id));
    if (allow) H.grant(r.subject_id, r.viewer_id, r.level, H.person(r.viewer_id).role === 'clinician' ? 24 : 0, by, 'request');
    else H.audit(r.subject_id, by, `Declined access request from ${H.person(r.viewer_id).name}`, 'decline');
  };
  H.makePass = function (sid, by) {
    const t = H.now(H.keyOf(sid));
    const al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let tok = 'HDF-';
    for (let i = 0; i < 8; i++) { tok += al[Math.floor(Math.random() * al.length)]; if (i === 3) tok += '-'; }
    const p = { token: tok, subject_id: sid, created: t, expires_at: t + 24 * HOUR, by, used_by: null, status: 'active' };
    S.db.passes.push(p);
    H.audit(sid, by, 'Generated 24h temporary clinic pass', 'pass');
    return p;
  };
  H.redeemPass = function (token, viewerId) {
    const tok = String(token || '').trim().toUpperCase();
    const p = S.db.passes.find((x) => x.token === tok && x.status === 'active');
    if (!p) return { ok: false, why: 'invalid' };
    if (p.expires_at <= H.now(H.keyOf(p.subject_id))) return { ok: false, why: 'expired' };
    p.used_by = viewerId;
    const a = H.grant(p.subject_id, viewerId, 'read-only-temp', 0, viewerId, 'pass');
    a.expires_at = p.expires_at;
    return { ok: true, pass: p };
  };

  // ---------- Verify + Interpret ----------
  const RANGE = { hr: [25, 250], sbp: [60, 260], dbp: [30, 160], spo2: [70, 100], glu: [20, 600], pain: [0, 10] };
  H.RANGE = RANGE;
  H.series = function (sid, key, from, to) {
    const itemid = H.KEY2ITEM[key];
    const logs = S.db.home_device_logs;
    return S.db.chartevents.filter((c) => c.subject_id === sid && c.itemid === itemid && c.charttime >= from && c.charttime < to && !c.warning)
      .map((c) => ({ t: c.charttime, v: c.valuenum, row: c, log: logs.find((l) => l.log_id === c.home_log_id) })).sort((a, b) => a.t - b.t);
  };
  H.baseline = function (sid, key) {
    const k = H.keyOf(sid);
    const end = localMidnight(H.now(k));
    const s = H.series(sid, key, end - 30 * DAY, end).map((x) => x.v);
    if (!s.length) return null;
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, s.length - 1)) || 1;
    return { mean, sd: Math.max(sd, key === 'pain' ? 0.8 : 1.5), n: s.length, min: Math.min(...s), max: Math.max(...s) };
  };
  H.latest = function (sid, key) {
    const k = H.keyOf(sid);
    const s = H.series(sid, key, 0, H.now(k) + 1);
    return s[s.length - 1] || null;
  };
  H.weightKg = function (sid, upto) {
    return S.db.omr.filter((o) => o.subject_id === sid && o.result_name === 'Weight (Lbs)' && o.chartdate <= upto).sort((a, b) => a.chartdate - b.chartdate)
      .map((o) => ({ t: o.chartdate, kg: +(o.result_value / 2.20462).toFixed(1), src: o.source_tag }));
  };
  H.weightGain3d = function (sid) {
    const t = H.now(H.keyOf(sid));
    const w = H.weightKg(sid, t);
    if (w.length < 2) return 0;
    const last = w[w.length - 1];
    const ref = w.filter((x) => x.t <= last.t - 3 * DAY + HOUR).pop() || w[0];
    return +(last.kg - ref.kg).toFixed(1);
  };
  function tierOf(sid, key, v) {
    const th = H.thresholds(sid)[key];
    if (!th) return 0;
    let t = 0;
    if (th.hi) for (let i = 2; i >= 0; i--) if (th.hi[i] && v >= th.hi[i]) { t = i + 1; break; }
    if (th.lo) for (let i = 2; i >= 0; i--) if (th.lo[i] && v < th.lo[i]) { t = Math.max(t, i + 1); break; }
    return t;
  }
  H.tierOf = tierOf;
  H.evaluate = function (sid, readings) {
    const items = readings.map((r) => {
      const b = H.baseline(sid, r.key);
      const z = b ? (r.val - b.mean) / b.sd : 0;
      let tier = tierOf(sid, r.key, r.val);
      const dev = b && b.n >= 5 && Math.abs(z) >= 2.5 && r.key !== 'spo2';
      if (dev && tier === 0) tier = 1;
      const ver = H.SOURCE[r.src] ? H.SOURCE[r.src].ver : 'self';
      return { key: r.key, val: r.val, tier, z, base: b, dev, src: r.src, ver };
    });
    const sev = items.reduce((m, i) => Math.max(m, i.tier), 0);
    return { sev, items };
  };

  // ---------- Interpret & Act: plain-language next step ----------
  const T = (en, th, ja) => ({ en, th, ja: ja || en });
  H.fmtT = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function plan(ck, sid, ev, t, ctx) {
    const worst = ev.items.slice().sort((a, b) => b.tier - a.tier || Math.abs(b.z) - Math.abs(a.z))[0];
    const c = H.CASES[ck];
    const nm = c.short, nmT = c.short_th;
    const he = c.pron === 'he';
    const key = worst ? worst.key : null;
    const p = { retestAt: null };
    const recheck = ev.items.some((i) => i.ver === 'unverified' && i.tier > 0);
    if (ev.sev === 0) {
      p.title = T('All good — no abnormal readings', 'ปกติดี — ไม่มีค่าผิดปกติ', '良好 — 異常な測定値はありません'); p.msg = T(`${nm}'s readings are within ${he ? 'his' : 'her'} usual range.`, `ค่าของ${nmT}อยู่ในช่วงปกติ`, `${nm}の測定値はいつもの範囲内です。`);
      p.action = T('Continue monitoring', 'ติดตามต่อตามปกติ', '経過観察を続ける'); p.advice = T('No action needed.', 'ไม่ต้องทำอะไรเพิ่ม', '対応は不要です。'); p.ladder = 0; return p;
    }
    if (key === 'pain') {
      const rx = H.rx(sid).find((m) => !m.prn) || H.rx(sid)[0];
      p.retestAt = t + 75 * MIN;
      p.title = T('Back pain flare-up', 'ปวดหลังกำเริบ', '腰痛の再燃');
      p.msg = T(`Your back pain${ev.items.some((i) => i.key === 'hr' && i.tier) ? ' and heart rate are' : ' is'} higher than usual.`, `อาการปวดหลัง${ev.items.some((i) => i.key === 'hr' && i.tier) ? 'และชีพจร' : ''}สูงกว่าปกติ`, `腰の痛み${ev.items.some((i) => i.key === 'hr' && i.tier) ? 'と心拍数' : ''}がいつもより高めです。`);
      p.familyStatus = T(`${nm}'s back pain flared up${ctx.location ? ' while traveling (' + ctx.location + ')' : ''} at ${H.fmtT(t)}.`, `${nmT}ปวดหลังกำเริบ${ctx.location ? 'ระหว่างเดินทาง (' + ctx.location + ')' : ''} เวลา ${H.fmtT(t)}`, `${nm}の腰痛が${ctx.location ? '出張先（' + ctx.location + '）で' : ''}${H.fmtT(t)}に再燃しました。`);
      p.action = T(`Take ${rx.drug} ${rx.dose_val_rx} ${rx.dose_unit_rx} now (after food), then re-test at ${H.fmtT(p.retestAt)}`, `กิน ${rx.drug} ${rx.dose_val_rx} ${rx.dose_unit_rx} ตอนนี้ (หลังอาหาร) แล้ววัดซ้ำเวลา ${H.fmtT(p.retestAt)}`, `今すぐ${rx.drug} ${rx.dose_val_rx} ${rx.dose_unit_rx}を服用（食後）し、${H.fmtT(p.retestAt)}に再測定`);
      p.advice = T('Encourage a stretch break every 2 hours and avoid lifting luggage today.', 'ชวนให้ยืดเส้นทุก 2 ชั่วโมง และงดยกกระเป๋าหนักวันนี้', '2時間ごとにストレッチ休憩を勧め、今日は重い荷物を持たないように。');
      p.dueDrug = rx.drug; p.ladder = 2;
      if (ev.sev >= 3) { p.action = T('Severe pain: check for leg weakness or numbness. If present, go to the nearest hospital now (1669).', 'ปวดรุนแรง: ถ้าขาอ่อนแรงหรือชา ไปโรงพยาบาลใกล้ที่สุดทันที (1669)', '激しい痛み：脚の脱力やしびれを確認。あればすぐ最寄りの病院へ（1669）。'); p.ladder = 5; }
    } else if (key === 'glu' && worst.val < 100) {
      p.retestAt = t + 15 * MIN;
      p.title = T('Low blood sugar', 'น้ำตาลในเลือดต่ำ', '低血糖');
      p.msg = T(`${nm}'s morning sugar is ${worst.val} mg/dL — lower than usual.`, `น้ำตาลเช้าของ${nmT} ${worst.val} mg/dL ต่ำกว่าปกติ`, `${nm}の朝の血糖値は${worst.val} mg/dL — いつもより低めです。`);
      p.familyStatus = T(`${nm}'s fasting sugar was ${worst.val} mg/dL at ${H.fmtT(t)} (low).`, `น้ำตาลขณะอดอาหารของ${nmT} ${worst.val} mg/dL เวลา ${H.fmtT(t)} (ต่ำ)`, `${nm}の空腹時血糖は${H.fmtT(t)}に${worst.val} mg/dL（低値）でした。`);
      p.action = T(`Give a sweet drink now (½ glass of juice) and re-test at ${H.fmtT(p.retestAt)}. Hold Metformin until breakfast is eaten.`, `ให้ดื่มน้ำหวานทันที (น้ำผลไม้ครึ่งแก้ว) แล้ววัดซ้ำเวลา ${H.fmtT(p.retestAt)} งด Metformin จนกว่าจะกินอาหารเช้า`, `今すぐ甘い飲み物（ジュース半分）を飲ませ、${H.fmtT(p.retestAt)}に再測定。朝食を食べるまでメトホルミンは控える。`);
      p.advice = T('Give sweet drink & re-test in 15 min. Serve breakfast before any diabetes medicine.', 'ให้น้ำหวานแล้ววัดซ้ำใน 15 นาที ให้กินอาหารเช้าก่อนยาเบาหวาน', '甘い飲み物を与え15分後に再測定。糖尿病の薬の前に朝食を。');
      p.ladder = 2;
      if (ev.sev >= 3) { p.action = T('Sugar dangerously low. If drowsy or unable to swallow, call 1669 now. If awake, give sugar first.', 'น้ำตาลต่ำอันตราย ถ้าซึมหรือกลืนไม่ได้ โทร 1669 ทันที ถ้ารู้สึกตัวให้น้ำตาลก่อน', '危険な低血糖。眠そう・飲み込めない場合はすぐ1669へ。意識があれば先に糖分を。'); p.ladder = 5; }
    } else if (key === 'glu') {
      p.retestAt = t + 120 * MIN;
      p.title = T('High blood sugar', 'น้ำตาลในเลือดสูง', '高血糖'); p.msg = T(`Sugar is ${worst.val} mg/dL, higher than usual.`, `น้ำตาล ${worst.val} mg/dL สูงกว่าปกติ`, `血糖値${worst.val} mg/dL、いつもより高めです。`);
      p.action = T(`Drink water, keep medicines as scheduled and re-test at ${H.fmtT(p.retestAt)}.`, `ดื่มน้ำ กินยาตามเวลา และวัดซ้ำเวลา ${H.fmtT(p.retestAt)}`, `水を飲み、薬は予定どおり、${H.fmtT(p.retestAt)}に再測定。`);
      p.advice = T('Avoid sweet drinks and white rice refills today.', 'งดเครื่องดื่มหวานและข้าวขาวเพิ่มวันนี้', '今日は甘い飲み物とご飯のおかわりを控えて。'); p.ladder = 1;
    } else if (key === 'sbp' || key === 'dbp') {
      p.retestAt = t + 15 * MIN;
      p.title = T('Blood pressure higher than usual', 'ความดันสูงกว่าปกติ', '血圧がいつもより高め');
      const bp = ev.items.find((i) => i.key === 'sbp'), bd = ev.items.find((i) => i.key === 'dbp');
      const bpTxt = (bp ? bp.val : '–') + '/' + (bd ? bd.val : '–');
      p.msg = T(`Blood pressure ${bpTxt} mmHg is above ${nm}'s usual range.`, `ความดัน ${bpTxt} mmHg สูงกว่าช่วงปกติของ${nmT}`, `血圧${bpTxt} mmHgは${nm}のいつもの範囲を超えています。`);
      p.action = ev.sev >= 2 ? T(`Sit and rest 15 min, re-measure at ${H.fmtT(p.retestAt)}. If still high, call the clinic today.`, `นั่งพัก 15 นาที วัดซ้ำเวลา ${H.fmtT(p.retestAt)} ถ้ายังสูง โทรหาคลินิกวันนี้`, `座って15分休み、${H.fmtT(p.retestAt)}に再測定。まだ高ければ今日クリニックに電話。`) : T(`Rest 5 min and re-measure at ${H.fmtT(p.retestAt)}.`, `พัก 5 นาทีแล้ววัดซ้ำเวลา ${H.fmtT(p.retestAt)}`, `5分休んで${H.fmtT(p.retestAt)}に再測定。`);
      p.advice = T('Avoid high-sodium meals today (fish sauce, instant noodles, pickles).', 'งดอาหารเค็มวันนี้ (น้ำปลา บะหมี่กึ่งสำเร็จรูป ของดอง)', '今日は塩分の多い食事を避けて（ナンプラー、インスタント麺、漬物）。'); p.ladder = ev.sev >= 2 ? 3 : 1;
      if (ev.sev >= 3) { p.action = T('Very high blood pressure. If chest pain, severe headache or weakness: call 1669 now.', 'ความดันสูงมาก ถ้าเจ็บหน้าอก ปวดหัวรุนแรง หรืออ่อนแรง โทร 1669 ทันที', '非常に高い血圧。胸痛・激しい頭痛・脱力があればすぐ1669へ。'); p.ladder = 5; }
    } else if (key === 'spo2') {
      p.retestAt = t + 10 * MIN;
      p.title = T('Oxygen lower than usual', 'ออกซิเจนต่ำกว่าปกติ', '酸素がいつもより低め'); p.msg = T(`SpO2 ${worst.val}% is lower than usual.`, `ออกซิเจน ${worst.val}% ต่ำกว่าปกติ`, `SpO2 ${worst.val}%はいつもより低めです。`);
      p.action = ev.sev >= 3 ? T('Call 1669 now if short of breath.', 'ถ้าหายใจลำบาก โทร 1669 ทันที', '息苦しければすぐ1669へ。') : T(`Sit upright, warm the finger and re-measure at ${H.fmtT(p.retestAt)}.`, `นั่งตัวตรง ถูนิ้วให้อุ่น แล้ววัดซ้ำเวลา ${H.fmtT(p.retestAt)}`, `まっすぐ座り、指を温めて${H.fmtT(p.retestAt)}に再測定。`);
      p.advice = T('Consumer oximeters can misread with cold fingers.', 'เครื่องวัดออกซิเจนทั่วไปอาจคลาดเคลื่อนเมื่อมือเย็น', '市販のパルスオキシメーターは指が冷たいと誤差が出ます。'); p.ladder = ev.sev >= 3 ? 5 : 1;
    } else {
      p.retestAt = t + 15 * MIN;
      p.title = T('Heart rate higher than usual', 'ชีพจรสูงกว่าปกติ', '心拍数がいつもより高め'); p.msg = T(`Heart rate ${worst.val} bpm is above ${nm}'s usual ${Math.round(worst.base ? worst.base.mean : 0)} bpm.`, `ชีพจร ${worst.val} ครั้ง/นาที สูงกว่าปกติ`, `心拍数${worst.val} bpmは${nm}のいつもの${Math.round(worst.base ? worst.base.mean : 0)} bpmより高めです。`);
      p.action = T(`Rest and re-measure at ${H.fmtT(p.retestAt)}.`, `พักแล้ววัดซ้ำเวลา ${H.fmtT(p.retestAt)}`, `休んで${H.fmtT(p.retestAt)}に再測定。`); p.advice = T('Avoid coffee and heavy exertion for the next hour.', 'งดกาแฟและการออกแรงหนักในชั่วโมงถัดไป', '次の1時間はコーヒーと激しい運動を控えて。'); p.ladder = 1;
    }
    if (recheck) { p.recheck = T('One reading came from an unverified pharmacy cuff — re-check with a verified device.', 'มีค่าจากเครื่องวัดที่ร้านยาซึ่งยังไม่ยืนยัน — วัดซ้ำด้วยเครื่องที่ยืนยันแล้ว', '未確認の薬局の血圧計による値があります — 確認済みの機器で再測定を。'); }
    p.familyStatus = p.familyStatus || p.msg;
    return p;
  }

  // who gets told: primary contact first, others via evening digest, hospital only at Act/Emergency
  function route(sid, sev) {
    const team = S.db.care_team_access.filter((a) => a.subject_id === sid && a.status === 'active');
    const out = [];
    team.forEach((a) => {
      const p = H.person(a.viewer_id);
      if (a.viewer_role === 'clinician') { if (sev >= 2 && a.viewer_id !== 'u_big') out.push({ to: a.viewer_id, how: sev >= 3 ? 'urgent' : 'inbox' }); }
      else if (a.primary_contact) out.push({ to: a.viewer_id, how: 'push' });
      else out.push({ to: a.viewer_id, how: sev >= 3 ? 'push' : 'digest' });
      return p;
    });
    return out;
  }
  H.route = route;

  // ---------- the pipeline: one entry point for every new reading ----------
  H.ingest = function (opts) {
    const ck = opts.ck || S.caseKey;
    const sid = H.CASES[ck].subject_id;
    const t = opts.time || H.now(ck);
    if (t > H.now(ck)) H.setNow(t, ck);
    const trace = { time: t, ck, stages: [] };
    // 1 Collect
    trace.stages.push({ k: 'collect', ok: true, d: T(`${opts.readings.length} reading(s) from ${[...new Set(opts.readings.map((r) => H.SOURCE[r.src].device))].join(', ')}`, `${opts.readings.length} ค่า จาก ${[...new Set(opts.readings.map((r) => H.SOURCE[r.src].device))].join(', ')}`, `${opts.readings.length}件の測定値（${[...new Set(opts.readings.map((r) => H.SOURCE[r.src].device))].join('、')}）`) });
    // 2 Verify
    const good = [], bad = [];
    opts.readings.forEach((r) => { const rg = RANGE[r.key]; (r.val >= rg[0] && r.val <= rg[1] && !isNaN(r.val) ? good : bad).push(r); });
    const unv = good.filter((r) => H.SOURCE[r.src].ver !== 'verified');
    trace.stages.push({ k: 'verify', ok: !bad.length, d: T(`${good.length} plausible${bad.length ? ', ' + bad.length + ' rejected as sensor error' : ''}; ${good.length - unv.length} device-verified, ${unv.length} need re-check/self-report`, `${good.length} ค่าสมเหตุผล${bad.length ? ', ปฏิเสธ ' + bad.length + ' ค่า (เซนเซอร์ผิดพลาด)' : ''}; ยืนยันจากอุปกรณ์ ${good.length - unv.length} ค่า`, `${good.length}件が妥当${bad.length ? '、' + bad.length + '件はセンサーエラーとして除外' : ''}；機器確認済み${good.length - unv.length}件、再確認/自己申告${unv.length}件`) });
    // 3 Govern
    const routing = route(sid, 0);
    trace.stages.push({ k: 'govern', ok: true, d: T(`Owner: ${H.CASES[ck].name}. Visible to ${S.db.care_team_access.filter((a) => a.subject_id === sid && a.status === 'active').length} care-team members per their access level.`, `เจ้าของ: ${H.CASES[ck].name} มองเห็นได้โดยทีมดูแลตามระดับสิทธิ์`, `所有者：${H.CASES[ck].name}。アクセス権に応じてケアチーム${S.db.care_team_access.filter((a) => a.subject_id === sid && a.status === 'active').length}名が閲覧可能。`) });
    // 4 Archive
    const rowIds = [];
    let lid = S.db.home_device_logs.reduce((m, l) => Math.max(m, l.log_id), 0);
    let rid = S.db.chartevents.reduce((m, l) => Math.max(m, l.row_id), 0);
    opts.readings.forEach((r) => {
      const itemid = H.KEY2ITEM[r.key];
      const isBad = bad.includes(r);
      lid++; rid++;
      S.db.chartevents.push({ row_id: rid, subject_id: sid, hadm_id: null, stay_id: null, caregiver_id: null, charttime: t, storetime: t + 30000, itemid, value: String(r.val), valuenum: r.val, valueuom: H.ITEMS[itemid].unit, warning: isBad ? 1 : 0, home_log_id: lid });
      S.db.home_device_logs.push({ log_id: lid, subject_id: sid, charttime: t, itemid, valuenum: r.val, source_tag: H.SOURCE[r.src].tag, device: H.SOURCE[r.src].device, verification: isBad ? 'rejected' : H.SOURCE[r.src].ver, entered_by: r.by || H.viewer(), tags: r.tags || [], chartevent_row_id: rid, context: opts.ctx || null });
      if (!isBad) rowIds.push(rid);
    });
    trace.stages.push({ k: 'archive', ok: true, d: T(`Written to chartevents rows ${rowIds.join(', ') || '—'} and home_device_logs, on the patient's own timeline.`, `บันทึกลง chartevents แถว ${rowIds.join(', ') || '—'} และ home_device_logs บนไทม์ไลน์ของผู้ป่วย`, `chartevents（行 ${rowIds.join(', ') || '—'}）と home_device_logs に、患者自身のタイムラインとして保存。`) });
    // 5 Interpret & Act
    const ev = H.evaluate(sid, good);
    const active = H.activeAlert(sid);
    let alert = null;
    if (active && active.retestAt && opts.retest) {
      // a re-test of an active event
      if (ev.sev <= 1 && ev.items.every((i) => i.tier === 0 || (i.tier === 1 && i.dev))) {
        active.status = 'resolved'; active.resolvedAt = t;
        active.events.push({ t, text: T(`Re-test at ${H.fmtT(t)}: back to usual range. Event handled.`, `วัดซ้ำเวลา ${H.fmtT(t)}: กลับสู่ช่วงปกติ จัดการเรียบร้อย`, `${H.fmtT(t)}の再測定：いつもの範囲に戻りました。対応完了。`) });
        active.outcome = 'handled';
        trace.stages.push({ k: 'act', ok: true, sev: 0, d: T('Re-test normal → event marked handled, family and clinician updated.', 'วัดซ้ำปกติ → ปิดเหตุการณ์ แจ้งครอบครัวและแพทย์แล้ว', '再測定正常 → 対応完了、家族と医療者に更新済み。') });
      } else {
        active.events.push({ t, text: T(`Re-test at ${H.fmtT(t)}: still above usual range.`, `วัดซ้ำเวลา ${H.fmtT(t)}: ยังสูงกว่าปกติ`, `${H.fmtT(t)}の再測定：まだいつもより高めです。`) });
        const p = plan(ck, sid, ev, t, opts.ctx || {});
        active.severity = Math.max(ev.sev, 2); active.action = p.action; active.retestAt = p.retestAt;
        if (ev.sev >= 2) active.escalateHint = true;
        trace.stages.push({ k: 'act', ok: true, sev: active.severity, d: T('Re-test still abnormal → next step updated; consider contacting the doctor.', 'วัดซ้ำยังผิดปกติ → ปรับขั้นตอนถัดไป', '再測定も異常 → 次の手順を更新、医師への連絡を検討。') });
      }
      alert = active;
    } else if (ev.sev > 0) {
      const p = plan(ck, sid, ev, t, opts.ctx || {});
      alert = H.raise(sid, { kind: opts.kind || 'reading', severity: ev.sev, time: t, ...p, eval: ev, rowIds, ctx: opts.ctx || {} });
      trace.stages.push({ k: 'act', ok: true, sev: ev.sev, d: T(`${['Normal', 'Watch', 'Act', 'Emergency'][ev.sev]}: ${p.action.en}`, `${['ปกติ', 'เฝ้าระวัง', 'ต้องทำ', 'ฉุกเฉิน'][ev.sev]}: ${p.action.th}`, `${['正常', '注意', '対応', '緊急'][ev.sev]}：${p.action.ja}`) });
    } else {
      trace.stages.push({ k: 'act', ok: true, sev: 0, d: T('Within personal baseline → continue monitoring. No one is notified.', 'อยู่ในค่าปกติของตัวเอง → ติดตามต่อ ไม่แจ้งเตือนใคร', '本人の基準値内 → 経過観察。誰にも通知しません。') });
    }
    S.trace = trace;
    H.multiSignal(sid);
    return { ev, alert, trace, rejected: bad };
  };

  H.activeAlert = (sid) => S.db.alerts.filter((a) => a.subject_id === sid && a.status === 'active').sort((a, b) => b.severity - a.severity || b.time - a.time)[0] || null;
  H.raise = function (sid, a) {
    const ck = H.keyOf(sid);
    const existing = S.db.alerts.find((x) => x.subject_id === sid && x.status === 'active' && x.kind === a.kind);
    const routing = route(sid, a.severity);
    const al = Object.assign({ alert_id: H.nextId(), subject_id: sid, status: 'active', events: [], routing, created: a.time }, a);
    al.events = [{ t: a.time, text: a.familyStatus || a.msg }];
    if (existing && a.kind !== 'sos') { existing.status = 'superseded'; }
    S.db.alerts.push(al);
    routing.forEach((r) => S.db.notifications.push({ id: H.nextId(), subject_id: sid, to: r.to, how: r.how, time: a.time, alert_id: al.alert_id, severity: a.severity, read: false }));
    return al;
  };

  // multi-signal rule: behaviour log + weight gain / high BP
  H.multiSignal = function (sid) {
    const ck = H.keyOf(sid);
    const t = H.now(ck);
    const logs = S.db.care_logs.filter((l) => l.subject_id === sid && l.time > t - DAY && l.time <= t);
    const back = logs.some((l) => l.kind === 'backpain'), fall = logs.some((l) => l.kind === 'fall');
    if (!back && !fall) return null;
    const wg = H.weightGain3d(sid);
    const th = H.thresholds(sid);
    const wgAct = th.wgain ? th.wgain.hi[1] : 1.5;
    const bp = H.latest(sid, 'sbp');
    const bpHigh = bp && bp.t > t - DAY && bp.v >= 150;
    if (!(wg >= wgAct || bpHigh)) return null;
    if (S.db.alerts.some((a) => a.subject_id === sid && a.kind === 'multi' && a.status === 'active')) return null;
    const c = H.CASES[ck];
    const sig = [], sigT = [], sigJ = [];
    if (back) { sig.push('back pain'); sigT.push('ปวดหลัง'); sigJ.push('腰痛'); }
    if (fall) { sig.push('fall/wandering risk'); sigT.push('เสี่ยงหกล้ม/เดินออกนอกบ้าน'); sigJ.push('転倒/徘徊リスク'); }
    if (logs.some((l) => l.kind === 'restless')) { sig.push('restlessness'); sigT.push('กระสับกระส่าย'); sigJ.push('落ち着きのなさ'); }
    if (wg >= wgAct) { sig.push(`weight +${wg} kg in 3 days`); sigT.push(`น้ำหนัก +${wg} กก. ใน 3 วัน`); sigJ.push(`3日で体重+${wg} kg`); }
    if (bpHigh) { sig.push(`BP ${bp.v} mmHg`); sigT.push(`ความดัน ${bp.v}`); sigJ.push(`血圧${bp.v}`); }
    return H.raise(sid, {
      kind: 'multi', severity: 2, time: t, retestAt: null, ladder: 3,
      title: T('Several warning signs together', 'สัญญาณเตือนหลายอย่างพร้อมกัน', '複数の警告サインが同時に'),
      msg: T(`${c.short}: ${sig.join(' + ')}. Together these need a nurse check today.`, `${c.short_th}: ${sigT.join(' + ')} รวมกันควรให้พยาบาลประเมินวันนี้`, `${c.short}：${sigJ.join(' + ')}。重なっているため今日看護師の確認が必要です。`),
      familyStatus: T(`${c.short}: ${sig.join(' + ')}. Together these need a nurse check today.`, `${c.short_th}: ${sigT.join(' + ')} รวมกันควรให้พยาบาลประเมินวันนี้`, `${c.short}：${sigJ.join(' + ')}。重なっているため今日看護師の確認が必要です。`),
      action: T('Call the hospital nurse line today with this summary. Do not give extra Furosemide unless the doctor says so.', 'โทรหาพยาบาลโรงพยาบาลวันนี้พร้อมสรุปนี้ ห้ามให้ยาขับน้ำเพิ่มเองถ้าแพทย์ไม่สั่ง', 'このまとめを持って今日病院の看護師ラインに電話。医師の指示なしにフロセミドを追加しない。'),
      advice: T('Help her rest in a comfortable position and avoid lifting, limit salty food today, weigh again tomorrow at 07:30. Stay with her at night (door alarm on).', 'ช่วยให้นอนพักในท่าที่สบาย งดยกของ ลดอาหารเค็มวันนี้ ชั่งน้ำหนักอีกครั้งพรุ่งนี้ 07:30 อยู่ใกล้ตอนกลางคืน (เปิดสัญญาณประตู)', '楽な姿勢で休ませ、物を持ち上げないように。今日は塩分を控え、明日07:30に再度体重測定。夜はそばに（ドアアラームON）。'),
      eval: { sev: 2, items: [] }, signals: sig
    });
  };

  // ---------- medication administration (emar) ----------
  H.dueDoses = function (sid, horizonMin) {
    const ck = H.keyOf(sid);
    const t = H.now(ck);
    const d0 = localMidnight(t);
    const out = [];
    H.rx(sid).forEach((m) => {
      if (m.prn) return;
      m.slots.forEach((s) => {
        const [h, mm] = s.split(':').map(Number);
        const st = d0 + (h * 60 + mm) * MIN;
        const given = S.db.emar.find((e) => e.subject_id === sid && e.medication === m.drug && e.scheduletime === st);
        out.push({ rx: m, slot: s, st, given, overdue: !given && st < t - 60 * MIN });
      });
    });
    return out.sort((a, b) => a.st - b.st);
  };
  H.give = function (sid, rx, st, opts) {
    const ck = H.keyOf(sid);
    const t = opts.time || H.now(ck);
    if (t > H.now(ck)) H.setNow(t, ck);
    // double-dose protection
    const dup = S.db.emar.find((e) => e.subject_id === sid && e.medication === rx.drug && e.event_txt === 'Administered' && ((st && e.scheduletime === st) || (!st && e.charttime && t - e.charttime < 4 * HOUR)));
    if (dup && !opts.force) return { dup };
    const seq = S.db.emar.reduce((m, e) => Math.max(m, e.emar_seq), 0) + 1;
    const row = { subject_id: sid, hadm_id: null, emar_id: `${sid}-${seq}`, emar_seq: seq, poe_id: rx.poe_id, pharmacy_id: rx.pharmacy_id, enter_provider_id: null, charttime: opts.event === 'Not Given' ? null : t, medication: rx.drug, event_txt: opts.event || 'Administered', scheduletime: st || null, storetime: t + 30000, entered_by: opts.by, witnessed: !!opts.witnessed, note: opts.note || '' };
    S.db.emar.push(row);
    if (row.event_txt === 'Administered') rx.supply_remaining = Math.max(0, rx.supply_remaining - 1);
    const al = H.activeAlert(sid);
    if (al && row.event_txt === 'Administered') al.events.push({ t, text: T(`${H.person(opts.by).short || H.person(opts.by).name} ${opts.witnessed ? 'saw ' + H.CASES[ck].short + ' take' : 'took'} ${rx.drug} at ${H.fmtT(t)}${al.retestAt ? ' and will re-test at ' + H.fmtT(al.retestAt) : ''}.`, `${opts.witnessed ? 'ยืนยันเห็นกลืน ' : 'กิน '}${rx.drug} เวลา ${H.fmtT(t)}${al.retestAt ? ' และจะวัดซ้ำเวลา ' + H.fmtT(al.retestAt) : ''}`, `${H.person(opts.by).short || H.person(opts.by).name}が${opts.witnessed ? H.CASES[ck].short + 'の服用を確認：' : '服用：'}${rx.drug}（${H.fmtT(t)}）${al.retestAt ? '。' + H.fmtT(al.retestAt) + 'に再測定予定' : ''}。`) });
    if (al && al.dueDrug === rx.drug && row.event_txt === 'Administered') { al.medTaken = t; if (al.retestAt) al.action = T(`Medicine taken at ${H.fmtT(t)}. Rest, then re-test at ${H.fmtT(al.retestAt)}.`, `กินยาแล้วเวลา ${H.fmtT(t)} พักแล้ววัดซ้ำเวลา ${H.fmtT(al.retestAt)}`, `${H.fmtT(t)}に服薬済み。休んで${H.fmtT(al.retestAt)}に再測定。`); }
    return { row };
  };
  H.adherence = function (sid, days) {
    const ck = H.keyOf(sid);
    const end = localMidnight(H.now(ck));
    const from = end - (days || 30) * DAY;
    const rows = S.db.emar.filter((e) => e.subject_id === sid && e.scheduletime && e.scheduletime >= from && e.scheduletime < end);
    const given = rows.filter((e) => e.event_txt === 'Administered').length;
    return { given, total: rows.length, pct: rows.length ? Math.round((given / rows.length) * 100) : 100, late: rows.filter((e) => e.charttime && e.charttime - e.scheduletime > 90 * MIN).length };
  };
  H.daysLeft = (rx) => rx.prn ? Math.floor(rx.supply_remaining / 3) : Math.floor(rx.supply_remaining / Math.max(1, rx.slots.length));

  // ---------- acute event scripts (Prototype Control Bar) ----------
  H.EVENTS = {
    peam: { at: [13, 45], label: T("Peam's back-pain flare-up while traveling · 13:45", 'พีมปวดหลังกำเริบระหว่างเดินทาง · 13:45', 'ピームの出張中の腰痛再燃・13:45') },
    boonmee: { at: [7, 32], label: T("Grandma's morning hypoglycaemia 65 mg/dL · 07:32", 'คุณยายน้ำตาลต่ำตอนเช้า 65 mg/dL · 07:32', 'ブンミーおばあちゃんの朝の低血糖 65 mg/dL・07:32') },
    soe: { at: [19, 40], label: T("Mother: back pain + weight gain + high BP · 19:40", 'คุณแม่: ปวดหลัง + น้ำหนักขึ้น + ความดันสูง · 19:40', 'お母さん：腰痛 + 体重増加 + 高血圧・19:40') }
  };
  H.simulate = function (ck) {
    const sid = H.CASES[ck].subject_id;
    const d0 = localMidnight(H.now(ck));
    const ev = H.EVENTS[ck];
    const t = d0 + (ev.at[0] * 60 + ev.at[1]) * MIN;
    S.db.alerts.filter((a) => a.subject_id === sid && a.status === 'active').forEach((a) => (a.status = 'superseded'));
    H.setNow(Math.max(t, H.now(ck)) === t ? t : t, ck);
    S.clock[ck] = t;
    if (ck === 'peam') {
      return H.ingest({ ck, time: t, kind: 'flare', ctx: { location: 'Chiang Mai' }, readings: [
        { key: 'hr', val: 98, src: 'watch', by: 'u_peam' }, { key: 'pain', val: 7, src: 'self', by: 'u_peam' },
        { key: 'sbp', val: 148, src: 'cuffPharm', by: 'u_peam' }, { key: 'dbp', val: 92, src: 'cuffPharm', by: 'u_peam' }, { key: 'spo2', val: 97, src: 'oxi', by: 'u_peam' }] });
    }
    if (ck === 'boonmee') {
      return H.ingest({ ck, time: t, kind: 'hypo', ctx: {}, readings: [{ key: 'glu', val: 65, src: 'gluco', by: 'u_ann', tags: ['Fasting Morning Tag'] }, { key: 'hr', val: 88, src: 'cuffHome', by: 'u_ann' }] });
    }
    // soe: behaviour + weight + BP → multi-signal
    S.db.care_logs.push({ id: H.nextId(), subject_id: sid, time: t - 20 * MIN, kind: 'backpain', by: 'u_soe', note: T('Lower back aching, hard to stand up from the chair', 'ปวดหลังส่วนล่าง ลุกจากเก้าอี้ลำบาก', '腰が痛み、椅子から立ち上がりにくい') });
    S.db.care_logs.push({ id: H.nextId(), subject_id: sid, time: t - 15 * MIN, kind: 'restless', by: 'u_soe', note: T('Restless, refusing to sit', 'กระสับกระส่าย ไม่ยอมนั่ง', '落ち着きがなく、座ろうとしない') });
    const lbs = +((51.5 + 1.8) * 2.20462).toFixed(1);
    const omrToday = S.db.omr.filter((o) => o.subject_id === sid && o.result_name === 'Weight (Lbs)').sort((a, b) => b.chartdate - a.chartdate)[0];
    if (omrToday && omrToday.chartdate >= d0) omrToday.result_value = String(lbs);
    const r = H.ingest({ ck, time: t, kind: 'reading', ctx: {}, readings: [{ key: 'sbp', val: 158, src: 'carer', by: 'u_soe' }, { key: 'dbp', val: 92, src: 'carer', by: 'u_soe' }, { key: 'hr', val: 84, src: 'carer', by: 'u_soe' }] });
    // the multi-signal alert supersedes the plain BP alert
    S.db.alerts.filter((a) => a.subject_id === sid && a.kind === 'reading' && a.status === 'active').forEach((a) => (a.status = 'superseded'));
    if (!H.activeAlert(sid)) H.multiSignal(sid);
    return r;
  };

  H.sos = function (ck, by) {
    const sid = H.CASES[ck].subject_id;
    const t = H.now(ck);
    const c = H.CASES[ck];
    return H.raise(sid, { kind: 'sos', severity: 3, time: t, ladder: 5, retestAt: null,
      title: T('Help button pressed', 'กดปุ่มขอความช่วยเหลือ', 'ヘルプボタンが押されました'),
      msg: T(`${c.short} pressed the help button at ${H.fmtT(t)}. Location shared.`, `${c.short_th} กดปุ่มขอความช่วยเหลือเวลา ${H.fmtT(t)} แชร์ตำแหน่งแล้ว`, `${c.short}が${H.fmtT(t)}にヘルプボタンを押しました。位置情報を共有済み。`),
      familyStatus: T(`${c.short} pressed the help button at ${H.fmtT(t)}. Location shared: ${c.location}.`, `${c.short_th} กดปุ่มขอความช่วยเหลือเวลา ${H.fmtT(t)} ตำแหน่ง: ${c.location}`, `${c.short}が${H.fmtT(t)}にヘルプボタンを押しました。位置：${c.location}。`),
      action: T(`Call ${c.short} now. If no answer in 2 minutes, call 1669.`, `โทรหา${c.short_th}ทันที ถ้าไม่รับสายใน 2 นาที โทร 1669`, `今すぐ${c.short}に電話。2分以内に応答がなければ1669へ。`),
      advice: T('Stay on the line; the summary is ready to share with responders.', 'อยู่ในสาย สรุปข้อมูลพร้อมส่งให้ทีมฉุกเฉิน', '電話をつないだままに。救急隊に渡すまとめは準備済みです。'), eval: { sev: 3, items: [] }, by });
  };
  H.cancelSos = function (sid, by) {
    S.db.alerts.filter((a) => a.subject_id === sid && a.kind === 'sos' && a.status === 'active').forEach((a) => { a.status = 'resolved'; a.resolvedAt = H.now(H.keyOf(sid)); a.outcome = 'cancelled'; a.events.push({ t: a.resolvedAt, text: T("Patient confirmed: I'm OK.", 'ผู้ป่วยยืนยัน: ฉันปลอดภัย', '患者が確認：大丈夫です。') }); });
  };

  H.escalate = function (sid, by, note) {
    const ck = H.keyOf(sid);
    const al = H.activeAlert(sid);
    const e = { id: H.nextId(), subject_id: sid, time: H.now(ck), by, alert_id: al ? al.alert_id : null, severity: al ? al.severity : 0, note: note || '', status: 'new', sbar: H.sbar(sid) };
    S.db.escalations.push(e);
    if (al) al.events.push({ t: e.time, text: T(`${H.person(by).short || H.person(by).name} sent a structured summary to the hospital.`, `${H.person(by).short || H.person(by).name} ส่งสรุปข้อมูลให้โรงพยาบาลแล้ว`, `${H.person(by).short || H.person(by).name}が病院に構造化サマリーを送信しました。`) });
    return e;
  };
  // structured message (SBAR) instead of a panicked phone call
  H.sbar = function (sid) {
    const ck = H.keyOf(sid);
    const c = H.CASES[ck];
    const al = H.activeAlert(sid);
    const meds = H.rx(sid).map((m) => `${m.drug} ${m.dose_val_rx} ${m.dose_unit_rx} ${m.route} ${m.frequency}${m.pc ? ' ' + m.pc : ''}`).join('; ');
    const last = ['hr', 'sbp', 'dbp', 'spo2', 'glu', 'pain'].map((k) => { const l = H.latest(sid, k); return l && l.t > H.now(ck) - DAY ? `${H.ITEMS[H.KEY2ITEM[k]].abbr} ${l.v}${H.ITEMS[H.KEY2ITEM[k]].unit === '/10' ? '/10' : ''} @${H.fmtT(l.t)}` : null; }).filter(Boolean).join(', ');
    const lastDose = S.db.emar.filter((e) => e.subject_id === sid && e.event_txt === 'Administered').sort((a, b) => b.charttime - a.charttime)[0];
    return [
      `S: ${c.name} (${c.anchor_age}${c.gender}, subject_id ${c.subject_id}). ${al ? al.title.en + ' — ' + al.familyStatus.en : 'No active alert.'}`,
      `B: ${H.rows('diagnoses_icd', sid).map((d) => d.icd_code).filter((v, i, a) => a.indexOf(v) === i).join(', ')}. Meds: ${meds}. Allergies: ${c.allergies.map((a) => a.agent).join(', ')}.`,
      `A: Latest readings: ${last || 'none in 24h'}. Last dose: ${lastDose ? lastDose.medication + ' ' + H.fmtT(lastDose.charttime) : '—'}.`,
      `R: ${al ? 'Advice requested. Step taken: ' + al.action.en : 'For information.'}`
    ].join('\n');
  };
})();
