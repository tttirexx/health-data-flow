/* The Health Data Flow — screens, routing and interactions */
(function () {
  'use strict';
  const H = window.H;
  const S = () => H.S();
  const MIN = H.MIN, HOUR = H.HOUR, DAY = H.DAY;
  const UI = { modal: null, toast: null, lastResult: null, ocr: null, voice: null, histFilter: 'all', passShown: null, auditAll: false };

  // ---------- helpers ----------
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lang = () => S().lang;
  const L3 = (en, th, ja) => (lang() === 'th' ? th : lang() === 'ja' ? (ja == null ? en : ja) : en);
  const LI = () => ({ en: 0, th: 1, ja: 2 })[lang()] || 0;
  const t = (k) => { const e = H.L[k]; return e ? (e[LI()] || e[0]) : k; };
  const tx = (o) => (o == null ? '' : typeof o === 'string' ? o : o[lang()] || o.en || '');
  const fT = (ms) => H.fmtT(ms);
  const loc = () => (L3('en-GB', 'th-TH', 'ja-JP'));
  const fD = (ms, opt) => new Date(ms).toLocaleDateString(loc(), opt || { weekday: 'short', day: 'numeric', month: 'short' });
  const fDY = (ms) => new Date(ms).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' });
  const fDT = (ms) => fD(ms) + ' · ' + fT(ms);
  const SEV = [{ c: '#10B981', k: 'sev0' }, { c: '#F59E0B', k: 'sev1' }, { c: '#F97316', k: 'sev2' }, { c: '#EF4444', k: 'sev3' }];
  const sevBadge = (s, big) => `<span class="sev s${s}${big ? ' big' : ''}"><i></i>${t(SEV[s].k)}</span>`;
  const nm = (id) => { const p = H.person(id); return p.short || p.name; };
  const ITEM = (k) => H.ITEMS[H.KEY2ITEM[k]];
  const mLabel = { hr: ['Heart rate', 'ชีพจร', '心拍数'], sbp: ['BP systolic', 'ความดันตัวบน', '収縮期血圧'], dbp: ['BP diastolic', 'ความดันตัวล่าง', '拡張期血圧'], spo2: ['SpO2', 'ออกซิเจน', 'SpO2'], glu: ['Glucose', 'น้ำตาล', '血糖'], pain: ['Pain score', 'คะแนนปวด', '痛みスコア'] };
  const ml = (k) => mLabel[k][LI()];
  const verChip = (v, tag) => { const m = { verified: ['ok', 'Device Verified', 'ยืนยันจากอุปกรณ์', '機器確認済み'], unverified: ['warn', 'Unverified - Re-check', 'ยังไม่ยืนยัน - วัดซ้ำ', '未確認 - 再測定'], consumer: ['muted', 'Consumer Device - Not for Diagnosis', 'อุปกรณ์ทั่วไป - ไม่ใช้วินิจฉัย', '市販機器 - 診断不可'], self: ['muted', 'Self-reported', 'รายงานเอง', '自己申告'], rejected: ['bad', 'Rejected - sensor error', 'ปฏิเสธ - เซนเซอร์ผิดพลาด', '除外 - センサーエラー'] }[v] || ['muted', v, v]; return `<span class="chip ${m[0]}" title="${esc(tag || '')}">${esc(L3(m[1], m[2], m[3]))}</span>`; };

  // ---------- icons (inline SVG, stroke) ----------
  const P = {
    home: 'M3 11l9-8 9 8M5 10v10h14V10', plus: 'M12 5v14M5 12h14', pill: 'M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7zM8.5 8.5l7 7', clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 3.5a4 4 0 010 7.5M22 21a7 7 0 00-4-6.3',
    steth: 'M6 3v6a5 5 0 0010 0V3M11 14v2a5 5 0 0010 0v-2M21 12a2 2 0 100-4 2 2 0 000 4z', heart: 'M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z', act: 'M3 12h4l3-8 4 16 3-8h4',
    alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z', check: 'M5 12l5 5L20 7', phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z',
    msg: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.4A8 8 0 1121 12z', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
    scan: 'M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M7 12h10', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
    chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7', file: 'M6 2h9l5 5v15H6zM14 2v6h6', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
    meal: 'M7 3v8a2 2 0 004 0V3M9 11v10M16 3c-2 2-2 6 0 8v10', am: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6L4.2 4.2M19.8 19.8l-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4M12 16a4 4 0 100-8 4 4 0 000 8z', pm: 'M12 16a4 4 0 100-8 4 4 0 000 8zM3 20h18M6 17l-1.5 1.5M18 17l1.5 1.5',
    night: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', drop: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z', brain: 'M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V5a2 2 0 00-3-1zM15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1',
    back: 'M12 2.5a2 2 0 100 4 2 2 0 000-4zM10 21l1-6-2-4 1-3.5M14 21l-1-6 1.5-3.5L13 8M8 11l2.5-3h3l2 2.5', foot: 'M8 21c-2 0-3-2-3-5s1-6 3-9 4-3 4 0-1 5-1 8 1 6-3 6zM16 5h.01M18 8h.01M19 11h.01', walk: 'M13 4a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM9 21l3-7 3 3v4M7 11l3-4 4 1 2 4M12 14l-2-3',
    bed: 'M3 18V7M3 13h18v5M21 13a3 3 0 00-3-3h-7v3M7 11a1.5 1.5 0 100-3 1.5 1.5 0 000 3z', x: 'M6 6l12 12M18 6L6 18', info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01', watch: 'M8 6V2h8v4M8 18v4h8v-4M12 9v3l2 1M17 12a5 5 0 11-10 0 5 5 0 0110 0z',
    globe: 'M12 22a10 10 0 100-20 10 10 0 000 20zM2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20', db: 'M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2', arrow: 'M5 12h14M13 6l6 6-6 6', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', blood: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11zM9 14h6M12 11v6',
    prn: 'M12 22a10 10 0 100-20 10 10 0 000 20zM9 9a3 3 0 015 2c0 2-3 2-3 4M12 18h.01', before: 'M12 8v4l-3 2M3 12a9 9 0 1018 0 9 9 0 00-18 0M2 4l3 3', water: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z', door: 'M5 21V3h11v18M16 21h3M12 12h.01'
  };
  const ic = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.info}"/></svg>`;
  const iconName = { meal: ['With meal', 'พร้อมอาหาร', '食事と一緒'], am: ['Morning', 'เช้า', '朝'], pm: ['Evening', 'เย็น', '夕'], night: ['Bedtime', 'ก่อนนอน', '就寝前'], prn: ['When needed', 'เมื่อมีอาการ', '必要時'], blood: ['Blood thinner', 'ยาละลายลิ่มเลือด', '抗凝固薬'], brain: ['Memory', 'ความจำ', '記憶'], heart: ['Heart', 'หัวใจ', '心臓'], water: ['Water pill', 'ยาขับน้ำ', '利尿薬'], before: ['Before food', 'ก่อนอาหาร', '食前'] };

  // ---------- routes ----------
  const ROUTES = {
    start: { role: null, view: vLanding },
    'patient-home': { role: 'patient', view: vPatientHome, nav: 'nHome', icon: 'home' },
    'patient-log': { role: 'patient', view: vPatientLog, nav: 'nLog', icon: 'plus' },
    'patient-meds': { role: 'patient', view: vPatientMeds, nav: 'nMeds', icon: 'pill' },
    'patient-timeline': { role: 'patient', view: vPatientTimeline, nav: 'nTimeline', icon: 'clock' },
    'patient-sharing': { role: 'patient', view: vPatientSharing, nav: 'nSharing', icon: 'shield' },
    'family-home': { role: 'family', view: vFamilyHome, nav: 'nStatus', icon: 'heart', section: 'Family status' },
    'family-care-log': { role: 'family', view: vFamilyCare, nav: 'nCare', icon: 'check', section: 'Care log' },
    'family-timeline': { role: 'family', view: vFamilyDays, nav: 'nDays', icon: 'cal', section: 'Recent days' },
    'clinician-summary': { role: 'clinician', view: vClinSummary, nav: 'nSummary', icon: 'file', section: 'Pre-visit summary' },
    'clinician-trends': { role: 'clinician', view: vClinTrends, nav: 'nTrends', icon: 'chart', section: 'Trends & sources' },
    'clinician-history': { role: 'clinician', view: vClinHistory, nav: 'nHistory', icon: 'clock', section: 'Full record' },
    data: { role: 'any', view: vData }
  };
  const HOME = { patient: 'patient-home', family: 'family-home', clinician: 'clinician-summary' };
  const route = () => { const h = (location.hash || '').replace('#', ''); return ROUTES[h] ? h : 'start'; };
  const go = (r) => { if (location.hash !== '#' + r) location.hash = r; else render(); };

  // ---------- render ----------
  function render() {
    const r = route();
    const R = ROUTES[r];
    const s = S();
    if (R.role && R.role !== 'any' && s.role !== R.role) { s.role = R.role; H.commit(true); }
    if (r === 'start' && s.role) { s.role = null; H.commit(true); }
    document.documentElement.lang = s.lang;
    document.body.classList.toggle('large', s.role === 'family' && s.prefs.largeText);
    document.body.dataset.role = s.role || 'none';
    // Protect: every family/clinician view is written to audit_view_logs
    if (R.section && s.role !== 'patient') {
      const v = H.viewer();
      const allowed = s.role === 'family' ? !!H.access(v) : !!H.access(v);
      if (allowed && H.audit(H.sid(), v, R.section)) H.commit(true);
    }
    let body = '';
    try { body = R.view(); } catch (e) { console.error(e); body = `<div class="card"><h3>Screen error</h3><pre>${esc(e.stack || e)}</pre></div>`; }
    const nav = R.role && R.role !== 'any' ? navFor(R.role, r) : '';
    document.getElementById('app').innerHTML = controlBar(r) + (R.role && R.role !== 'any' ? pipelineStrip() : '') +
      `<main class="wrap w-${R.role || 'start'}">${nav}<div class="screen">${body}</div></main>` + (R.role && R.role !== 'any' ? protectBar() : '') +
      (s.role === 'patient' ? `<button class="sosfab" data-act="sos" aria-label="SOS">${ic('alert')}<b>${t('sos')}</b></button>` : '');
    renderModal();
    renderToast();
    drawCharts();
    afterRender();
  }

  function controlBar(r) {
    const s = S();
    const ev = H.EVENTS[s.caseKey];
    const fam = s.db.care_team_access.filter((a) => a.subject_id === H.sid() && a.status === 'active' && (a.viewer_role === 'family' || a.viewer_role === 'caregiver')).map((a) => a.viewer_id).filter((v, i, a) => a.indexOf(v) === i);
    const famSel = s.persona.family[s.caseKey];
    if (fam.indexOf(famSel) < 0) fam.unshift(famSel);
    const clins = ['u_araya', 'u_big', 'u_numphueng', 'u_kittipong'];
    let persona = '';
    if (s.role === 'family') persona = `<label class="cb-f"><span>${t('as')}</span><select data-ch="persona-family">${fam.map((id) => `<option value="${id}"${id === famSel ? ' selected' : ''}>${esc(nm(id))}</option>`).join('')}</select></label>`;
    if (s.role === 'clinician') persona = `<label class="cb-f"><span>${t('as')}</span><select data-ch="persona-clin">${clins.map((id) => `<option value="${id}"${id === s.persona.clinician ? ' selected' : ''}>${esc(nm(id))}</option>`).join('')}</select></label>`;
    return `<header class="cbar"><div class="cb-in">
      <a class="brand" href="#start" aria-label="Everwell">${brandMark()}<span><b class="wm"><img src="${(window.EW_BRAND || {}).wordmark || ''}" alt="Everwell" width="130" height="24"></b></span></a>
      <div class="cb-g">
        <div class="seg" role="group" aria-label="${t('role')}">
          ${['patient', 'family', 'clinician'].map((ro) => `<button data-act="role" data-v="${ro}" class="${s.role === ro ? 'on' : ''}">${ic(ro === 'patient' ? 'user' : ro === 'family' ? 'users' : 'steth')}<span>${t(ro === 'patient' ? 'patient' : ro === 'family' ? 'familyShort' : 'clinicianShort')}</span></button>`).join('')}
        </div>
        <button class="cb-tg" data-act="cbtoggle" aria-expanded="${UI.cbOpen ? 'true' : 'false'}" aria-label="${L3('Prototype controls', 'ตัวควบคุม', '操作パネル')}">${ic(UI.cbOpen ? 'x' : 'sliders')}<b>${fT(H.now())}</b></button>
        <div class="cb-more${UI.cbOpen ? ' open' : ''}">
        ${persona}
        ${s.role === 'clinician' ? `<label class="cb-f"><span>${t('case')}</span><select data-ch="case">${H.CASE_KEYS.map((k) => `<option value="${k}"${k === s.caseKey ? ' selected' : ''}>${esc(lang() === 'th' ? H.CASES[k].short_th : H.CASES[k].short)} · ${H.CASES[k].subject_id}</option>`).join('')}</select></label>` : ''}
        <div class="clock" title="${t('simTime')}">${ic('clock')}<b>${fT(H.now())}</b><button data-act="tick" title="+15 min">+15m</button></div>
        <div class="seg langs" role="group" aria-label="Language">${['en', 'th', 'ja'].map((l) => `<button data-act="lang" data-v="${l}" class="${s.lang === l ? 'on' : ''}" lang="${l}">${{ en: 'EN', th: 'TH', ja: '日本語' }[l]}</button>`).join('')}</div>
        <button class="simbtn" data-act="simulate" title="${esc(tx(ev.label))}">${ic('bolt')}<span>${t('simulate')}<small>${esc(tx(ev.label))}</small></span></button>
        <a class="cb-l${r === 'data' ? ' on' : ''}" href="#data">${ic('db')}<span>${t('data')}</span></a>
        <button class="cb-l" data-act="reset">${t('reset')}</button>
      </div></div></div></header>`;
  }
  const brandMark = () => (window.EW_BRAND ? `<img class="logo ewlogo" src="${window.EW_BRAND.logo}" alt="" width="27" height="32">` : logo());
  const logo = () => `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#E4EFE8"/><path d="M5 17h5l2.5-6 4 11 3-8 2 3H27" fill="none" stroke="#163D36" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function pipelineStrip() {
    const tr = S().trace && S().trace.ck === S().caseKey ? S().trace : null;
    const st = ['collect', 'verify', 'govern', 'archive', 'act'];
    return `<button class="pipe" data-act="trace" aria-label="${t('lastTrace')}">
      ${st.map((k, i) => { const s = tr && tr.stages.find((x) => x.k === k); const sev = s && s.sev != null ? s.sev : null; return `<span class="ps${tr ? ' lit' : ''}${s && !s.ok ? ' bad' : ''}" style="--d:${i * 120}ms">${sev != null ? `<i style="background:${SEV[sev].c}"></i>` : ''}${t(k)}</span>${i < 4 ? '<em>→</em>' : ''}`; }).join('')}
      <span class="pprot">${ic('lock')}${t('protect')}</span>
      <span class="pwhen">${tr ? t('lastTrace') + ' · ' + fT(tr.time) : t('noTrace')}</span></button>`;
  }
  function protectBar() {
    const s = S();
    const v = H.viewer();
    const a = s.role === 'patient' ? { access_level: 'owner' } : H.access(v);
    return `<footer class="prot">${ic('lock')}<span>${t('encrypted')}</span><span>${t('signedIn')} <b>${esc(H.person(v).name)}</b></span><span>${t('level')}: <b>${esc(a ? a.access_level : 'none')}</b></span>${s.role !== 'patient' ? `<span>${ic('eye')}${t('loggedView')}</span>` : ''}<span class="muted">${t('simulated')}</span></footer>`;
  }
  function navFor(role, r) {
    const items = Object.keys(ROUTES).filter((k) => ROUTES[k].role === role);
    return `<nav class="tabs t-${role}">${items.map((k) => `<a href="#${k}" class="${k === r ? 'on' : ''}">${ic(ROUTES[k].icon)}<span>${t(ROUTES[k].nav)}</span></a>`).join('')}</nav>`;
  }

  // ======================= SCREEN 0: LANDING =======================
  function vLanding() {
    const s = S();
    const c = H.case();
    const fam = H.person(H.FAMILY_DEFAULT[s.caseKey]);
    const card = (role, icon, who, sub, quote, extra) => `<article class="rcard r-${role}">
      <div class="rc-top">${ic(icon, 'big')}<h3>${t(role === 'patient' ? 'patient' : role === 'family' ? 'family' : 'clinician')}</h3></div>
      <p class="who">${who}</p><p class="sub">${sub}</p><blockquote>“${quote}”</blockquote>${extra || ''}
      <button class="btn pri" data-act="enter" data-v="${role}">${t('enterAs')} ${t(role === 'patient' ? 'patient' : role === 'family' ? 'familyShort' : 'clinicianShort')} ${ic('arrow')}</button></article>`;
    const stages = ['collect', 'verify', 'govern', 'archive', 'act'];
    const sdesc = { collect: ['Smartwatch, manual cuff, glucometer, caregiver notes', 'นาฬิกา เครื่องวัดความดัน เครื่องวัดน้ำตาล บันทึกผู้ดูแล', 'スマートウォッチ、手動血圧計、血糖計、介護者メモ'], verify: ['Range checks, device trust tags, personal 30-day baseline', 'ตรวจช่วงค่า ป้ายความน่าเชื่อถือ ค่าพื้นฐาน 30 วัน', '範囲チェック、機器の信頼タグ、本人の30日基準値'], govern: ['Patient owns it; role-based, revocable access', 'ผู้ป่วยเป็นเจ้าของ สิทธิ์ตามบทบาท เพิกถอนได้', '所有者は患者、役割ベースで取り消し可能なアクセス'], archive: ['Stored around the person, in MIMIC-IV tables', 'จัดเก็บรอบตัวบุคคลในตาราง MIMIC-IV', '施設ではなく人を中心にMIMIC-IVテーブルへ保存'], act: ['One plain-language next step for each role', 'ขั้นตอนถัดไปภาษาง่ายสำหรับแต่ละบทบาท', '役割ごとに分かりやすい次の一歩を1つ'] };
    return `<section class="hero">
      <div class="hero-t"><p class="kick">${t('tagline')}</p><h1>${t('appName')}</h1><p class="lead">${t('landingLead')}</p>
        ${ACCOUNTS.on ? `<div class="realcta"><a class="btn pri" href="/app">${ic('user')}${L3('Create your own account', 'สร้างบัญชีของคุณเอง', '自分のアカウントを作成')}</a><a class="btn" href="/app#signin">${L3('Log in', 'เข้าสู่ระบบ', 'ログイン')}</a><small>${L3('Real sign-in. Your own data, private to you.', 'เข้าสู่ระบบจริง ข้อมูลของคุณเป็นส่วนตัว', '実際のログイン。あなたのデータはあなただけのもの。')}</small></div>` : ''}
        <div class="rec">${ic('db')}<div><small>${t('activeRecord')}</small><div class="rec-sw">${H.CASE_KEYS.map((k) => `<button data-act="case" data-v="${k}" class="${k === s.caseKey ? 'on' : ''}"><b>${esc(lang() === 'th' ? H.CASES[k].short_th : H.CASES[k].short)}</b><span>subject_id ${H.CASES[k].subject_id} · ${H.CASES[k].anchor_age}${H.CASES[k].gender} · ${[...new Set(H.rows('diagnoses_icd', H.CASES[k].subject_id).map((d) => d.icd_code))].filter((x) => ['M54.5', 'E11.9', 'I10', 'F03.90', 'I48.91', 'I50.9'].includes(x)).join(', ')}</span></button>`).join('')}</div></div></div>
      </div>
      <div class="flow">${stages.map((k, i) => `<div class="fl" style="--i:${i}"><b>${i + 1}</b><div><h4>${t(k)}</h4><p>${sdesc[k][LI()]}</p></div></div>`).join('')}<div class="fl-prot">${ic('lock')}<span>${t('protectLine')}</span></div></div>
    </section>
    <h2 class="sect">${t('chooseRole')}</h2>
    <div class="rgrid">
      ${card('patient', 'user', esc(c.name) + ', ' + c.anchor_age, esc(tx(c.chief)), s.caseKey === 'peam' ? t('qPatient') : (L3('I want my family to know I am okay without calling me every day.', 'อยากให้ลูกหลานรู้ว่าฉันโอเค โดยไม่ต้องโทรถามทุกวัน', '毎日電話しなくても、家族に元気だと分かってほしい。')))}
      ${card('family', 'users', esc(fam.name) + (fam.age ? ', ' + fam.age : '') + ` <span class="muted">· ${esc(tx(fam.rel))}</span>`, (L3('Caring for ', 'ดูแล ', 'ケア対象：')) + esc(lang() === 'th' ? c.short_th : c.short) + ` · <span class="muted">Prema · P'Ann · P'Soe</span>`, t('qFamily'))}
      ${card('clinician', 'steth', 'Dr. Araya Suthichai, GP', "Dr. Big · P'Numphueng (OPD nurse) · Dr. Kittipong (visiting clinic)", t('qClin'))}
    </div>
    <p class="fine">${ic('info')} ${t('simulated')}. ${L3('Real MIMIC-IV data is credentialed on PhysioNet, so none is embedded; values are synthetic but follow its table and column names and itemids.', 'ข้อมูล MIMIC-IV จริงต้องได้รับอนุญาตจาก PhysioNet จึงไม่ได้ฝังไว้ในต้นแบบนี้', '実際のMIMIC-IVデータはPhysioNetの認証が必要なため含めていません。値は合成ですが、テーブル名・列名・itemidは準拠しています。')}</p>`;
  }

  // ======================= PATIENT =======================
  function statusCard(sid, forWho) {
    const al = H.activeAlert(sid);
    const s = S();
    const tech = forWho === 'patient' && s.prefs.patientView === 'technical';
    if (!al) {
      const lastResolved = s.db.alerts.filter((a) => a.subject_id === sid && a.status === 'resolved' && a.resolvedAt > H.now() - 12 * HOUR).pop();
      return `<section class="card status s0">${sevBadge(0, true)}<h2>${lastResolved ? (L3('Handled — back to your usual range', 'จัดการเรียบร้อย — กลับสู่ปกติ', '対応完了 — いつもの範囲に戻りました')) : (L3('All good — no abnormal readings today', 'ปกติดี — วันนี้ไม่มีค่าผิดปกติ', '良好 — 今日は異常な測定値はありません'))}</h2>
        <div class="next"><small>${t('nextStep')}</small><b>${L3('Continue monitoring', 'ติดตามต่อตามปกติ', '経過観察を続ける')}</b></div>
        ${lastResolved ? `<p class="muted">${esc(tx(lastResolved.events[lastResolved.events.length - 1].text))}</p>` : ''}
        <button class="link" data-act="why" data-v="">${ic('info')}${t('why')}</button>${tech ? techTable(sid) : ''}</section>`;
    }
    const retest = al.retestAt ? `<button class="btn pri" data-act="retest">${ic('act')}${t('retestNow')} · ${fT(Math.max(al.retestAt, H.now()))}</button>` : '';
    const sos = al.kind === 'sos' ? `<button class="btn" data-act="cancel-sos">${t('imOk')}</button>` : '';
    return `<section class="card status s${al.severity}">${sevBadge(al.severity, true)}<span class="when">${fT(al.time)}</span>
      <h2>${esc(tx(al.title))}</h2><p class="plain">${esc(tx(forWho === 'patient' ? (al.msg || al.familyStatus) : al.familyStatus))}</p>
      <div class="next"><small>${t('nextStep')}</small><b>${esc(tx(al.action))}</b></div>
      ${al.recheck ? `<p class="note warn">${ic('alert')}${esc(tx(al.recheck))}</p>` : ''}
      ${al.medTaken ? `<p class="note ok">${ic('check')}${esc(tx(al.events.filter((e) => /took|กิน|saw|ยืนยัน/.test(e.text.en + e.text.th)).pop()?.text || ''))}</p>` : ''}
      <div class="row">${retest}${sos}<button class="btn ghost" data-act="why" data-v="${al.alert_id}">${ic('info')}${t('why')}</button></div>
      <p class="disc">${t('disclaimer')}</p>${tech ? techTable(sid) : ''}</section>`;
  }
  function techTable(sid) {
    const keys = ['hr', 'sbp', 'dbp', 'spo2', 'glu', 'pain'].filter((k) => H.baseline(sid, k));
    return `<table class="tt"><thead><tr><th>${t('measure')}</th><th class="n">${L3('Latest', 'ล่าสุด', '最新')}</th><th class="n">${t('baseline30')}</th><th>itemid</th></tr></thead><tbody>${keys.map((k) => { const l = H.latest(sid, k), b = H.baseline(sid, k); return `<tr><td>${ml(k)}</td><td class="n"><b>${l ? l.v : '–'}</b> <small>${ITEM(k).unit}</small></td><td class="n">${b.mean.toFixed(0)} ± ${b.sd.toFixed(1)}</td><td><code>${H.KEY2ITEM[k]}</code></td></tr>`; }).join('')}</tbody></table>`;
  }

  function vPatientHome() {
    const s = S(), c = H.case(), sid = H.sid();
    const watch = s.db.home_device_logs.filter((l) => l.subject_id === sid && l.verification === 'verified' && /Smartwatch/.test(l.source_tag) && l.charttime <= H.now()).sort((a, b) => b.charttime - a.charttime)[0];
    const reqs = s.db.access_requests.filter((r) => r.subject_id === sid && r.status === 'pending');
    const due = H.dueDoses(sid);
    const al = H.activeAlert(sid);
    let next = null;
    if (al && al.dueDrug && !al.medTaken) { const d = due.find((x) => x.rx.drug === al.dueDrug && !x.given); if (d) next = Object.assign({ now: true }, d); }
    if (!next) next = due.find((d) => !d.given && d.st <= H.now() + 3 * HOUR) || due.find((d) => !d.given);
    const appt = s.db.appointments.filter((a) => a.subject_id === sid && a.time > H.now()).sort((a, b) => a.time - b.time)[0];
    const low = H.rx(sid).filter((m) => H.daysLeft(m) <= 5);
    const mgr = s.caseKey === 'soe' ? `<p class="note">${ic('users')}${L3("Managed together with P'Soe (designated decision-maker)", "ดูแลร่วมกับ P'Soe (ผู้ตัดสินใจแทน)", "P'Soe（代理意思決定者）と一緒に管理")}</p>` : '';
    return `<div class="phead"><div><h1>${t('hi')}, ${esc(lang() === 'th' ? c.short_th : c.short)}</h1><p class="muted">${fD(H.now(), { weekday: 'long', day: 'numeric', month: 'long' })} · ${fT(H.now())}</p>
        <p class="sync">${c.wearable && watch ? `${ic('watch')}${t('lastSynced')} ${fT(watch.charttime)} · ${L3('smartwatch', 'สมาร์ตวอทช์', 'スマートウォッチ')}` : `${ic('watch')}${t('noWearable')}`}</p></div>
        <div class="seg sm">${['simple', 'technical'].map((v) => `<button data-act="pview" data-v="${v}" class="${s.prefs.patientView === v ? 'on' : ''}">${t(v)}</button>`).join('')}</div></div>
      ${mgr}
      ${reqs.map((r) => `<div class="banner req">${ic('shield')}<div><b>${esc(H.person(r.viewer_id).name)}</b>${H.person(r.viewer_id).title ? ' · ' + esc(tx(H.person(r.viewer_id).title)) : ''} ${t('accessReq')} ${r.level === 'technical' ? (L3('detailed numbers', 'ตัวเลขละเอียด', '詳細な数値')) : (L3('timeline', 'ไทม์ไลน์ของคุณ', 'タイムライン'))} ${esc(tx(r.reason))}.
        <div class="row"><button class="btn pri sm" data-act="req-ans" data-v="${r.req_id}" data-a="1">${H.person(r.viewer_id).role === 'clinician' ? t('allow24') : t('allow')}</button><button class="btn sm" data-act="req-ans" data-v="${r.req_id}" data-a="0">${t('decline')}</button></div></div></div>`).join('')}
      ${statusCard(sid, 'patient')}
      <div class="g2">
      <section class="card med">${ic('pill', 'h')}<h3>${t('dueMed')}</h3>
        ${next ? `<p class="drug"><b>${esc(next.rx.drug)} ${esc(next.rx.strength || next.rx.dose_val_rx + ' ' + next.rx.dose_unit_rx)}</b></p><p class="sig">${esc(next.rx.dose_val_rx)} ${esc(next.rx.dose_unit_rx)} · 1 ${next.rx.form_rx === 'CAP' ? 'cap' : 'tab'} · ${esc(next.rx.route)} · ${esc(next.rx.frequency)}${next.rx.pc ? ' · ' + esc(next.rx.pc) : ''}</p>
          <p class="icons">${next.rx.icons.map((i) => `<span>${ic(i === 'blood' ? 'drop' : i)}${iconName[i] ? iconName[i][LI()] : ''}</span>`).join('')}</p>
          <p class="when ${next.now || next.overdue ? 'hot' : ''}">${next.now ? (L3('Take now (flare-up plan) — replaces the ', 'กินตอนนี้ (แผนรับมืออาการกำเริบ) — แทนมื้อ ', '今すぐ服用（再燃時プラン）— 次の分を前倒し：')) + next.slot + (L3(' dose', '', '')) : t('due') + ' ' + next.slot + (next.overdue ? ' · ' + (L3('overdue', 'เลยเวลา', '時間超過')) : '')}</p>
          <button class="btn pri wide" data-act="take" data-drug="${esc(next.rx.drug)}" data-st="${next.st}">${ic('check')}${t('markTaken')}</button>` : `<p class="ok big">${ic('check')}${t('allTaken')}</p>`}
        ${low.map((m) => `<p class="note warn">${ic('alert')}${esc(m.drug)}: ${H.daysLeft(m)} ${t('daysLeft')} — <a href="#patient-meds">${t('requestRefill')}</a></p>`).join('')}
      </section>
      <section class="card">${ic('cal', 'h')}<h3>${t('followUp')}</h3>${appt ? `<p class="big">${esc(nm(appt.with))} · ${esc(tx(appt.clinic))}</p><p class="appt">${fD(appt.time, { weekday: 'short', day: 'numeric', month: 'short' })}, ${fT(appt.time)}</p><p class="muted">${L3('Reminder the day before and on the morning.', 'จะเตือนก่อน 1 วัน และเช้าวันนัด', '前日と当日朝にリマインドします。')}</p>` : '<p class="muted">—</p>'}</section>
      </div>`;
  }

  function vPatientLog() {
    const s = S(), c = H.case(), sid = H.sid();
    const w = s.db.wearable_daily.filter((x) => x.subject_id === sid).sort((a, b) => b.day - a.day)[0];
    const hr = H.latest(sid, 'hr');
    const isAM = new Date(H.now()).getHours() < 10;
    const srcOpts = (keys) => keys.map((k) => `<option value="${k}">${esc(H.SOURCE[k].device)}</option>`).join('');
    const res = UI.lastResult && UI.lastResult.ck === s.caseKey ? UI.lastResult : null;
    return `<h1 class="ptitle">${t('nLog')}</h1>
    ${res ? resultCard(res) : ''}
    <section class="card">${ic('watch', 'h')}<h3>${t('deviceFeed')}</h3>
      ${c.wearable ? `<div class="feed"><div><small>${t('heartRate')}</small><b>${hr ? hr.v : '–'}</b><span>bpm · ${hr ? fT(hr.t) : ''}</span></div><div><small>${t('steps')}</small><b>${w ? w.steps.toLocaleString() : '–'}</b><span>Smartwatch</span></div><div><small>${t('sleep')}</small><b>${w ? w.sleep_h : '–'}</b><span>h</span></div></div>
        <p>${verChip('verified', H.SOURCE.watch.tag)} <span class="muted">Smartwatch - Auto [Device Verified]</span></p><button class="btn" data-act="sync">${ic('watch')}${t('syncNow')}</button>`
        : `<p class="muted">${L3('No smartwatch (refused or not owned). The system works from caregiver entries and the door sensor.', 'ไม่ได้ใช้นาฬิกาอัจฉริยะ ระบบใช้ค่าที่ผู้ดูแลบันทึกและเซนเซอร์ประตู', 'スマートウォッチなし（拒否または未所持）。介護者の入力とドアセンサーで動作します。')}</p>`}
    </section>
    <form class="card" data-form="manual">${ic('plus', 'h')}<h3>${t('manualEntry')}</h3><p class="muted">${t('manualLead')}</p>
      <fieldset><legend>${t('bp')} <small>mmHg · itemid 220179 / 220180</small></legend><div class="bp"><input name="sbp" type="number" inputmode="numeric" placeholder="SYS" min="40" max="300"><span>/</span><input name="dbp" type="number" inputmode="numeric" placeholder="DIA" min="20" max="200"></div>
        <label class="sel"><span>${t('source')}</span><select name="bpsrc">${srcOpts(s.caseKey === 'soe' ? ['carer', 'cuffHome', 'cuffPharm'] : ['cuffHome', 'cuffPharm', 'carer'])}</select></label></fieldset>
      <div class="g2"><fieldset><legend>${t('spo2')} <small>% · 220277</small></legend><input name="spo2" type="number" inputmode="numeric" placeholder="98" min="50" max="100"></fieldset>
      <fieldset><legend>${t('glucose')} <small>mg/dL · 220621</small></legend><input name="glu" type="number" inputmode="numeric" placeholder="110" min="10" max="700">
        <label class="chk"><input type="checkbox" name="fasting"${isAM ? ' checked' : ''}> ${t('fastingTag')} ${isAM ? `<small>(${L3('auto-tagged before 10:00', 'ติดป้ายอัตโนมัติก่อน 10:00', '10:00前は自動タグ付け')})</small>` : ''}</label></fieldset></div>
      <fieldset><legend>${t('pain')} <small>0–10 · 223791</small></legend><div class="slider"><input type="range" name="pain" min="0" max="10" value="0" data-out="painOut"><output id="painOut">—</output></div><label class="chk"><input type="checkbox" name="painOn"> ${L3('Include pain score', 'บันทึกคะแนนปวด', '痛みスコアを含める')}</label></fieldset>
      <button class="btn pri wide" type="submit">${ic('check')}${t('save')}</button>
    </form>
    <div class="g2">
    <form class="card" data-form="checkin">${ic('cal', 'h')}<h3>${t('checkin')}</h3>
      <fieldset><legend>${t('nightPain')}</legend><div class="seg"><label><input type="radio" name="night" value="no" checked><span>${t('no')}</span></label><label><input type="radio" name="night" value="yes"><span>${t('yes')}</span></label></div></fieldset>
      <fieldset><legend>${t('walkDist')}</legend><select name="walk"><option>&gt;1 km</option><option>500 m–1 km</option><option>100–500 m</option><option>&lt;100 m</option></select></fieldset>
      <fieldset><legend>${t('redflags')}</legend>${[['numbness', 'Numbness around groin/saddle', 'ชาบริเวณขาหนีบ/ก้น', '股間/会陰部のしびれ'], ['bladder', 'New bladder or bowel problem', 'ปัสสาวะ/อุจจาระผิดปกติใหม่', '新たな排尿・排便の異常'], ['weakness', 'Leg weakness', 'ขาอ่อนแรง', '脚の脱力'], ['fever', 'Fever with back pain', 'ไข้ร่วมกับปวดหลัง', '腰痛を伴う発熱']].map((r) => `<label class="chk"><input type="checkbox" name="rf_${r[0]}"> ${L3(r[1], r[2], r[3])}</label>`).join('')}</fieldset>
      <button class="btn wide" type="submit">${t('save')}</button></form>
    ${voiceCard()}
    </div>`;
  }
  function voiceCard() {
    const v = UI.voice || {};
    return `<section class="card">${ic('mic', 'h')}<h3>${t('voice')}</h3>
      <button class="rec${v.rec ? ' on' : ''}" data-act="voice">${ic('mic')}<span>${v.rec ? t('recording') + ' ' + v.sec + 's' : t('record')}</span>${v.rec ? '<i class="wave"><b></b><b></b><b></b><b></b><b></b></i>' : ''}</button>
      ${v.text != null ? `<label class="blk"><span>${t('transcript')}</span><textarea id="vtext" rows="3">${esc(v.text)}</textarea></label><button class="btn pri" data-act="voice-save">${t('saveNote')}</button>` : ''}
      <p class="fine">${L3('Recording is simulated in this prototype; the transcript is editable.', 'จำลองการอัดเสียงในต้นแบบนี้ ข้อความถอดเสียงแก้ไขได้', 'このプロトタイプでは録音は模擬です。文字起こしは編集できます。')}</p></section>`;
  }
  function resultCard(res) {
    const ev = res.ev;
    return `<section class="card result s${ev.sev}">${sevBadge(ev.sev, true)}<h3>${t('result')} · ${fT(res.time)}</h3>
      <ul class="rlist">${ev.items.map((i) => `<li><b>${ml(i.key)}</b> ${i.val}${ITEM(i.key).unit === '/10' ? '/10' : ' ' + ITEM(i.key).unit} ${sevBadge(i.tier)} ${i.base ? `<small>${L3('your usual', 'ปกติของคุณ', 'いつもは')} ${i.base.mean.toFixed(0)}</small>` : ''} ${verChip(i.ver)}</li>`).join('')}${(res.rejected || []).map((r) => `<li class="bad"><b>${ml(r.key)}</b> ${r.val} ${verChip('rejected')}</li>`).join('')}</ul>
      ${res.alert ? `<div class="next"><small>${t('nextStep')}</small><b>${esc(tx(res.alert.action))}</b></div>` : `<p>${L3('Within your usual range. Nobody is notified.', 'อยู่ในช่วงปกติ ไม่มีการแจ้งเตือนใคร', 'いつもの範囲内です。誰にも通知しません。')}</p>`}
      <button class="link" data-act="trace">${ic('act')}${L3('See how this reading flowed', 'ดูเส้นทางข้อมูล', 'この測定値の流れを見る')}</button><button class="link" data-act="dismiss-result">${t('close')}</button></section>`;
  }

  function vPatientMeds() {
    const s = S(), sid = H.sid();
    const rx = H.rx(sid);
    const due = H.dueDoses(sid);
    const tech = s.prefs.patientView === 'technical';
    const recent = s.db.emar.filter((e) => e.subject_id === sid).sort((a, b) => (b.storetime || 0) - (a.storetime || 0)).slice(0, 8);
    return `<div class="phead"><h1 class="ptitle">${t('nMeds')}</h1><button class="btn pri" data-act="ocr">${ic('scan')}${t('scan')}</button></div>
      ${rx.map((m) => { const dl = H.daysLeft(m); const ds = due.filter((d) => d.rx.drug === m.drug); return `<article class="card rx${m.anticoag ? ' crit' : ''}">
        <div class="rx-h"><div><h3>${esc(m.drug)} ${esc(m.dose_val_rx)} ${esc(m.dose_unit_rx)}</h3><p class="sig">${esc(m.dose_val_rx)} ${esc(m.dose_unit_rx)} · ${esc(m.route)} · ${esc(m.frequency)}${m.pc ? ' · ' + esc(m.pc) : ''}${m.anticoag ? ` · <b class="crit-t">${L3('Anticoagulant', 'ยาต้านการแข็งตัวของเลือด', '抗凝固薬')}</b>` : ''}</p></div>
          <div class="refill ${dl <= 5 ? 'low' : ''}"><b>${dl}</b><small>${t('daysLeft')}</small></div></div>
        <p class="plain">${esc(tx(m.plain))}</p>
        <p class="icons">${m.icons.map((i) => `<span>${ic(i === 'blood' ? 'drop' : i)}${iconName[i] ? iconName[i][LI()] : ''}</span>`).join('')}</p>
        ${!m.prn ? `<div class="slots">${ds.map((d) => `<span class="slot ${d.given ? (d.given.event_txt === 'Administered' ? 'done' : 'miss') : d.overdue ? 'late' : ''}">${d.slot} ${d.given ? (d.given.event_txt === 'Administered' ? '✓ ' + fT(d.given.charttime) : '✕') : ''}</span>`).join('')}</div>` : ''}
        ${dl <= 5 ? `<div class="banner warn">${ic('alert')}<div>${L3(`Runs out in ${dl} days — 5-day refill alert`, `ยาจะหมดใน ${dl} วัน — ขอเติมยาตอนนี้`, `あと${dl}日でなくなります — 5日前の補充アラート`)}<div class="row"><button class="btn sm pri" data-act="refill" data-drug="${esc(m.drug)}">${t('requestRefill')}</button></div></div></div>` : ''}
        ${tech ? `<p class="tech"><code>prescriptions</code> pharmacy_id ${m.pharmacy_id} · poe_id ${m.poe_id} · gsn ${m.gsn} · ndc ${m.ndc} · doses_per_24_hrs ${m.doses_per_24_hrs == null ? 'PRN' : m.doses_per_24_hrs} · ${esc(m.source)}</p>` : ''}
      </article>`; }).join('')}
      ${tech ? `<section class="card"><h3><code>emar</code> · ${L3('latest administration records', 'บันทึกการให้ยาล่าสุด', '最新の投与記録')}</h3><div class="scroll"><table class="tt"><thead><tr><th>emar_id</th><th>medication</th><th>event_txt</th><th>scheduletime</th><th>charttime</th><th>entered_by</th></tr></thead><tbody>${recent.map((e) => `<tr><td><code>${e.emar_id}</code></td><td>${esc(e.medication)}</td><td>${esc(e.event_txt)}${e.witnessed ? ' · witnessed' : ''}</td><td>${e.scheduletime ? fDT(e.scheduletime) : 'PRN'}</td><td>${e.charttime ? fDT(e.charttime) : '—'}</td><td>${esc(nm(e.entered_by))}</td></tr>`).join('')}</tbody></table></div></section>` : `<p class="fine">${L3('Switch to Technical view (Home) to see the raw emar log.', 'สลับเป็นมุมมองละเอียดเพื่อดูตาราง emar', '生のemarログは「ホーム」で技術ビューに切り替えると表示されます。')}</p>`}`;
  }

  // ---- timeline (shared by patient, family, clinician) ----
  function timelineItems(sid, opts) {
    opts = opts || {};
    const s = S();
    const out = [];
    const now = H.now();
    s.db.admissions.filter((a) => a.subject_id === sid).forEach((a) => out.push({ t: a.admittime, cat: 'adm', icon: 'file', title: tx(a.diagnosis), sub: `${a.admission_type} · ${a.facility} · hadm_id ${a.hadm_id} · ${Math.max(1, Math.round((a.dischtime - a.admittime) / DAY))}d`, src: { table: 'admissions', row: a } }));
    s.db.encounters.filter((e) => e.subject_id === sid).forEach((e) => out.push({ t: e.time, cat: e.kind === 'flare' ? 'flare' : e.kind === 'medchange' ? 'med' : 'adm', icon: e.kind === 'flare' ? 'alert' : e.kind === 'medchange' ? 'pill' : e.kind === 'referral' ? 'send' : 'steth', title: tx(e.text), sub: e.place, src: { table: 'encounters', row: e } }));
    s.db.alerts.filter((a) => a.subject_id === sid && a.status !== 'superseded').forEach((a) => out.push({ t: a.time, cat: 'flare', icon: 'act', sev: a.severity, title: tx(a.title) + (a.status === 'resolved' ? (L3(' — handled', ' — จัดการแล้ว', ' — 対応済み')) : ''), sub: a.events.map((e) => fT(e.t) + ' ' + tx(e.text)).join(' · '), src: { table: 'alerts', row: a } }));
    s.db.care_logs.filter((l) => l.subject_id === sid).forEach((l) => out.push({ t: l.time, cat: 'beh', icon: { eat: 'meal', restless: 'alert', night: 'bed', backpain: 'back', swollen: 'back', other: 'plus', fall: 'walk', voice: 'mic' }[l.kind] || 'info', title: careLabel(l.kind) + (l.value ? ': ' + l.value : ''), sub: tx(l.note) + ' · ' + nm(l.by), src: { table: 'care_logs', row: l } }));
    s.db.media.filter((m) => m.subject_id === sid).forEach((m) => out.push({ t: m.time, cat: 'beh', icon: 'image', title: tx(m.title), sub: nm(m.by), media: m }));
    s.db.escalations.filter((e) => e.subject_id === sid).forEach((e) => out.push({ t: e.time, cat: 'flare', icon: 'send', title: L3('Structured summary sent to hospital', 'ส่งสรุปให้โรงพยาบาล', '病院へ構造化サマリーを送信'), sub: nm(e.by), src: { table: 'escalations', row: e } }));
    // medication adherence per day (last 14 days + today)
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    for (let d = 0; d < (opts.days || 14); d++) {
      const from = d0.getTime() - d * DAY, to = from + DAY;
      const rows = s.db.emar.filter((e) => e.subject_id === sid && e.scheduletime >= from && e.scheduletime < to && e.scheduletime <= now);
      if (!rows.length) continue;
      const miss = rows.filter((e) => e.event_txt !== 'Administered').length;
      const late = rows.filter((e) => e.charttime && e.charttime - e.scheduletime > 90 * MIN).length;
      out.push({ t: to - 60000 > now ? now - 1 : to - 60000, cat: 'med', icon: 'pill', sev: miss ? 1 : 0, title: (L3('Medication: ', 'ยา: ', '服薬：')) + (rows.length - miss) + '/' + rows.length + (L3(' doses', ' มื้อ', '回')) + (miss ? (L3(` · ${miss} missed`, ` · พลาด ${miss}`, ` · ${miss}回飲み忘れ`)) : '') + (late ? (L3(` · ${late} late`, ` · ช้า ${late}`, ` · ${late}回遅れ`)) : ''), sub: rows.filter((e) => e.note).map((e) => e.medication + ': ' + e.note).join(' · '), src: { table: 'emar', row: { subject_id: sid, from, rows: rows.length } } });
    }
    return out.filter((x) => x.t <= now).sort((a, b) => b.t - a.t);
  }
  const careLabel = (k) => ({ eat: t('eating'), restless: t('restless'), night: t('night'), backpain: t('backpain'), swollen: t('backpain'), other: t('other'), fall: t('fall'), voice: t('voice') }[k] || k);
  function timelineHtml(items, opts) {
    opts = opts || {};
    let lastDay = '';
    return `<ol class="tl">${items.map((x, i) => { const day = fDY(x.t); const hd = day !== lastDay ? `<li class="tl-d">${day}</li>` : ''; lastDay = day; return hd + `<li class="tl-i c-${x.cat}">${x.sev != null ? `<i class="dot" style="background:${SEV[x.sev].c}"></i>` : '<i class="dot"></i>'}<span class="tl-t">${fT(x.t)}</span><div>${ic(x.icon)}<b>${esc(x.title)}</b>${x.sub ? `<p>${esc(x.sub)}</p>` : ''}${x.media ? `<button class="thumb" data-act="media" data-v="${x.media.id}"><img src="${x.media.src}" alt=""></button>` : ''}${opts.src && x.src ? `<button class="link sm" data-act="src" data-tl="${i}">${L3('source row', 'แหล่งข้อมูล', '元データ')}</button>` : ''}</div></li>`; }).join('')}</ol>`;
  }
  function vPatientTimeline() {
    const items = timelineItems(H.sid(), { days: 14 });
    UI.tl = items;
    return `<h1 class="ptitle">${t('nTimeline')}</h1><p class="muted">${L3('Hospital visits, clinic referrals, home flare-ups and medicine — in one place that travels with you.', 'การไปโรงพยาบาล การส่งต่อ อาการกำเริบที่บ้าน และการกินยา รวมไว้ที่เดียว', '通院、紹介、自宅での再燃、服薬 — あなたと一緒に移動する1つの記録。')}</p>${timelineHtml(items, { src: S().prefs.patientView === 'technical' })}`;
  }

  function vPatientSharing() {
    const s = S(), sid = H.sid(), now = H.now();
    const team = s.db.care_team_access.filter((a) => a.subject_id === sid && a.status === 'active' && (!a.expires_at || a.expires_at > now));
    const reqs = s.db.access_requests.filter((r) => r.subject_id === sid && r.status === 'pending');
    const passes = s.db.passes.filter((p) => p.subject_id === sid && p.status === 'active' && p.expires_at > now);
    const audit = s.db.audit_view_logs.filter((a) => a.subject_id === sid).sort((a, b) => b.timestamp - a.timestamp);
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    const shown = UI.auditAll ? audit : audit.filter((a) => a.timestamp >= d0.getTime());
    const ok = H.verifyChain(sid);
    const candidates = Object.keys(H.PEOPLE).filter((id) => H.PEOPLE[id].role !== 'patient' && !team.some((a) => a.viewer_id === id));
    const lvl = (l) => ({ simple: L3('Simple status', 'สถานะแบบง่าย', '簡易ステータス'), technical: L3('Technical numbers', 'ตัวเลขละเอียด', '詳細な数値'), full: L3('Full record (care team)', 'ทั้งหมด (ทีมรักษา)', '全記録（ケアチーム）'), 'read-only-temp': L3('Temporary read-only', 'อ่านอย่างเดียวชั่วคราว', '一時的な閲覧のみ') }[l] || l);
    return `<h1 class="ptitle">${t('nSharing')}</h1>
    ${reqs.length ? `<section class="card"><h3>${t('requests')}</h3>${reqs.map((r) => `<div class="mem"><div><b>${esc(H.person(r.viewer_id).name)}</b><small>${esc(r.level)} · ${fDT(r.created)} · ${esc(tx(r.reason))}</small></div><div class="row"><button class="btn sm pri" data-act="req-ans" data-v="${r.req_id}" data-a="1">${H.person(r.viewer_id).role === 'clinician' ? t('allow24') : t('allow')}</button><button class="btn sm" data-act="req-ans" data-v="${r.req_id}" data-a="0">${t('decline')}</button></div></div>`).join('')}</section>` : ''}
    <section class="card">${ic('users', 'h')}<h3>${t('careTeam')}</h3>
      ${team.map((a) => `<div class="mem"><div><b>${esc(H.person(a.viewer_id).name)}</b>${a.primary_contact ? ` <span class="chip ok">${ic('star')}${t('primary')}</span>` : ''}${a.decision_maker ? ` <span class="chip">${L3('Decision-maker', 'ผู้ตัดสินใจแทน', '代理意思決定者')}</span>` : ''}
        <small>${esc(a.viewer_role)} · ${lvl(a.access_level)}${a.expires_at ? ' · ' + t('expiresIn') + ' ' + dur(a.expires_at - now) : ''}${a.via === 'pass' ? ' · clinic pass' : ''}</small></div>
        <div class="row">${a.viewer_role !== 'clinician' && !a.primary_contact ? `<button class="btn sm" data-act="primary" data-v="${a.access_id}">${t('makePrimary')}</button>` : ''}${a.viewer_role !== 'clinician' ? `<select data-ch="level" data-v="${a.access_id}" aria-label="${t('level')}"><option value="simple"${a.access_level === 'simple' ? ' selected' : ''}>${lvl('simple')}</option><option value="technical"${a.access_level === 'technical' ? ' selected' : ''}>${lvl('technical')}</option></select>` : ''}<button class="btn sm danger" data-act="revoke" data-v="${a.access_id}">${t('remove')}</button></div></div>`).join('')}
      <form class="addm" data-form="addmember"><select name="who">${candidates.map((id) => `<option value="${id}">${esc(H.PEOPLE[id].name)} · ${esc(H.PEOPLE[id].role)}</option>`).join('')}</select><select name="lvl"><option value="simple">${lvl('simple')}</option><option value="technical">${lvl('technical')}</option><option value="full">${lvl('full')}</option></select><button class="btn" type="submit">${ic('plus')}${t('addMember')}</button></form>
    </section>
    <section class="card">${ic('qr', 'h')}<h3>${t('clinicPass')}</h3><p class="muted">${t('passLead')}</p>
      ${passes.map((p) => `<div class="pass"><div class="qr" data-qr="hdf://pass/${p.token}"></div><div><code class="tok">${p.token}</code><p>${t('expiresIn')} <b>${dur(p.expires_at - now)}</b>${p.used_by ? ' · ' + (L3('used by ', 'ใช้โดย ', '使用者 ')) + esc(nm(p.used_by)) : ''}</p><div class="row"><button class="btn sm" data-act="copy" data-v="${p.token}">${t('copy')}</button><button class="btn sm danger" data-act="kill-pass" data-v="${p.token}">${t('remove')}</button></div></div></div>`).join('')}
      <button class="btn pri" data-act="pass">${ic('qr')}${t('generate')}</button></section>
    <section class="card">${ic('eye', 'h')}<h3>${t('auditLog')}</h3>
      <p class="chain ${ok ? 'ok' : 'bad'}">${ic(ok ? 'check' : 'alert')}${ok ? t('chainOk') : t('chainBad')} · <code>audit_view_logs</code></p>
      <div class="seg sm"><button data-act="audit-all" data-v="0" class="${UI.auditAll ? '' : 'on'}">${t('todayLogs')}</button><button data-act="audit-all" data-v="1" class="${UI.auditAll ? 'on' : ''}">${t('fAll')}</button></div>
      <div class="scroll"><table class="tt stack"><thead><tr><th>${L3('Time', 'เวลา', '時刻')}</th><th>${L3('Viewer', 'ผู้เข้าดู', '閲覧者')}</th><th>${L3('Role', 'บทบาท', '役割')}</th><th>${L3('Section', 'ส่วนที่ดู', '閲覧箇所')}</th><th>hash</th></tr></thead><tbody>
      ${shown.length ? shown.map((a) => `<tr><td>${fDT(a.timestamp)}</td><td>${esc(a.viewer_name)}</td><td>${esc(a.viewer_role)}</td><td>${esc(a.section_viewed)}${a.action !== 'view' ? ` <span class="chip">${esc(a.action)}</span>` : ''}</td><td><code>${a.hash}</code></td></tr>`).join('') : `<tr><td colspan="5" class="muted">${L3('Nobody has viewed your record today.', 'วันนี้ยังไม่มีใครเข้าดู', '今日はまだ誰も記録を閲覧していません。')}</td></tr>`}</tbody></table></div></section>`;
  }
  const dur = (ms) => { if (ms <= 0) return '0m'; const h = Math.floor(ms / HOUR), m = Math.floor((ms % HOUR) / MIN); return (h ? h + 'h ' : '') + m + 'm'; };

  // ======================= FAMILY =======================
  function famHeader(extra) {
    const s = S(), c = H.case(), v = H.viewer();
    const can = H.canSeeNumbers(v);
    const req = s.db.access_requests.find((r) => r.subject_id === H.sid() && r.viewer_id === v && r.status === 'pending');
    return `<div class="phead fam"><div><h1>${esc(nm(v))}${L3("'s dashboard", ' · แดชบอร์ด', 'さんのダッシュボード')}</h1><p class="muted">${L3('Caring for ', 'ดูแล ', 'ケア対象：')}<b>${esc(lang() === 'th' ? c.short_th : c.short)}</b> · ${fD(H.now())} ${fT(H.now())}</p></div>
      <div class="acc"><label class="tg"><input type="checkbox" data-ch="large"${s.prefs.largeText ? ' checked' : ''}><span>${t('largeText')}</span></label>
      <div class="seg sm"><button data-act="numview" data-v="0" class="${!s.prefs.numbersView || !can ? 'on' : ''}">${t('colorView')}</button><button data-act="numview" data-v="1" class="${s.prefs.numbersView && can ? 'on' : ''}">${can ? '' : ic('lock')}${t('numbersView')}</button></div>
      ${!can ? (req ? `<span class="chip warn">${t('pending')}</span>` : '') : ''}</div></div>${extra || ''}`;
  }
  function vFamilyHome() {
    const s = S(), sid = H.sid(), v = H.viewer(), c = H.case();
    const a = H.access(v);
    if (!a) return famHeader() + `<section class="card"><h3>${t('noAccess')}</h3></section>`;
    const al = H.activeAlert(sid);
    const digestHold = al && s.prefs.digest && al.severity <= 1;
    const due = H.dueDoses(sid);
    const takenToday = s.db.emar.filter((e) => e.subject_id === sid && e.event_txt === 'Administered' && e.charttime >= startOfDay(H.now()) && e.charttime <= H.now()).sort((x, y) => y.charttime - x.charttime)[0];
    const nextDue = due.find((d) => !d.given && d.st >= H.now() - 60 * MIN);
    const overdue = due.find((d) => d.overdue);
    const help = al && al.severity >= 3;
    const next = al && al.retestAt ? fT(Math.max(al.retestAt, H.now())) : nextDue ? nextDue.slot : '—';
    const routeMe = al && al.routing.find((r) => r.to === v);
    const showNums = s.prefs.numbersView && H.canSeeNumbers(v);
    const lastRes = s.db.alerts.filter((x) => x.subject_id === sid && x.status === 'resolved' && x.resolvedAt > H.now() - 12 * HOUR).pop();
    return famHeader() + `
      ${al && !digestHold ? `<section class="card alertb s${al.severity}">${sevBadge(al.severity, true)}<span class="when">${fT(al.time)}</span><h2>${esc(tx(al.title))}</h2>
        <p class="plain">${esc(al.events.map((e) => tx(e.text)).join(' '))}</p>
        <div class="next"><small>${t('nextStep')}</small><b>${esc(tx(al.action))}</b></div>
        <div class="advice">${ic('heart')}<div><small>${t('advice')}</small><p>${esc(tx(al.advice))}</p></div></div>
        <div class="row"><button class="btn ghost" data-act="why" data-v="${al.alert_id}">${ic('info')}${t('why')}</button>${routeMe ? `<span class="chip ${routeMe.how === 'push' ? 'ok' : ''}">${routeMe.how === 'push' ? t('youArePrimary') : (L3('You get this in the evening digest', 'คุณจะได้รับในสรุปตอนเย็น', '夕方のまとめで受け取ります'))}</span>` : ''}</div>
        <p class="disc">${t('disclaimer')}</p></section>`
        : `<section class="card alertb s0">${sevBadge(0, true)}<h2>${lastRes ? (L3('Earlier event handled', 'เหตุการณ์จัดการเรียบร้อย', '先ほどの出来事は対応済み')) : t('allGood')}</h2><p class="plain">${lastRes ? esc(lastRes.events.map((e) => tx(e.text)).join(' ')) : (L3(`${c.short}'s readings are in ${c.pron === 'he' ? 'his' : 'her'} usual range.`, `${c.short_th} อยู่ในช่วงปกติของตัวเอง`, `${c.short}の測定値はいつもの範囲内です。`))}</p>${digestHold ? `<p class="note">${ic('clock')}${L3('1 Watch item held for the 20:00 evening digest.', 'มีเรื่องเฝ้าระวัง 1 เรื่อง จะรวมในสรุป 20:00', '注意レベル1件を20:00の夕方のまとめに保留中。')}</p>` : ''}</section>`}
      <div class="tiles">
        <div class="tile ${help ? 'bad' : 'ok'}"><small>${t('helpNeeded')}</small><b>${help ? t('yes') : t('no')}</b></div>
        <div class="tile ${overdue ? 'warn' : 'ok'}"><small>${t('medicine')}</small><b>${overdue ? t('missed') + ' ' + overdue.slot : takenToday ? t('taken') + ' ' + fT(takenToday.charttime) : t('due') + ' ' + (nextDue ? nextDue.slot : '—')}</b>${overdue ? `<span>${esc(overdue.rx.drug)}</span>` : ''}${overdue ? '' : takenToday && takenToday.witnessed ? `<span>${L3('witnessed', 'ยืนยันเห็นกลืน', '服用確認済み')}</span>` : takenToday ? `<span>${esc(takenToday.medication)}</span>` : ''}</div>
        <div class="tile"><small>${t('nextCheck')}</small><b>${next}</b></div>
      </div>
      ${showNums ? `<section class="card">${ic('chart', 'h')}<h3>${t('numbersView')}</h3>${techTable(sid)}</section>` : ''}
      <div class="actbar">
        <button class="btn big" data-act="call">${ic('phone')}${t('callPt')} ${esc(lang() === 'th' ? c.short_th : c.short)}</button>
        <button class="btn big line" data-act="line">${ic('msg')}${t('lineMsg')}</button>
        <button class="btn big esc" data-act="escalate">${ic('send')}${t('escalate')}</button>
      </div>
      <p class="fine">${L3('Escalation sends a structured SBAR summary instead of a panicked phone call. The hospital is alerted automatically only at Act/Emergency.', 'แจ้งโรงพยาบาลเป็นสรุปที่มีโครงสร้าง (SBAR) แทนการโทรด้วยความตกใจ โรงพยาบาลได้รับแจ้งอัตโนมัติเฉพาะระดับ ต้องทำ/ฉุกเฉิน', 'エスカレーションは慌てた電話ではなく構造化SBARサマリーを送ります。病院への自動通知は対応/緊急レベルのみ。')}</p>`;
  }
  const startOfDay = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

  function vFamilyCare() {
    const s = S(), sid = H.sid(), v = H.viewer(), c = H.case();
    const due = H.dueDoses(sid);
    const low = H.rx(sid).filter((m) => H.daysLeft(m) <= 5);
    const logs = s.db.care_logs.filter((l) => l.subject_id === sid && l.time >= startOfDay(H.now())).sort((a, b) => b.time - a.time);
    const ql = [['eat', 'meal'], ['restless', 'alert'], ['night', 'bed'], ['backpain', 'back'], ['fall', 'walk']];
    return famHeader() + `
      <section class="card">${ic('pill', 'h')}<h3>${t('witnessed')}</h3><p class="muted">${L3('A plain "taken" button is not enough. Confirm you saw the dose swallowed, to prevent hidden pills or double doses.', 'ปุ่ม "กินแล้ว" อย่างเดียวไม่พอ ยืนยันว่าเห็นกลืนจริง เพื่อป้องกันยาซ่อนหรือกินซ้ำ', '「飲んだ」ボタンだけでは不十分です。隠し薬や二重服用を防ぐため、飲み込むのを見たことを確認してください。')}</p>
        ${due.map((d, i) => d.given ? `<div class="dose done">${ic(d.given.event_txt === 'Administered' ? 'check' : 'x')}<div><b>${d.slot} · ${esc(d.rx.drug)} ${esc(d.rx.dose_val_rx)} ${esc(d.rx.dose_unit_rx)}</b><small>${d.given.event_txt === 'Administered' ? (L3('Given ', 'ให้แล้ว ', '投与 ')) + fT(d.given.charttime) + ' · ' + esc(nm(d.given.entered_by)) + (d.given.witnessed ? (L3(' · witnessed', ' · เห็นกลืน', ' · 服用確認済み')) : '') : esc(d.given.event_txt + ' · ' + (d.given.note || ''))}</small></div></div>`
          : `<form class="dose${d.overdue ? ' late' : ''}${d.rx.anticoag ? ' crit' : ''}" data-form="witness" data-drug="${esc(d.rx.drug)}" data-st="${d.st}"><div class="dh"><b>${d.slot} · ${esc(d.rx.drug)} ${esc(d.rx.dose_val_rx)} ${esc(d.rx.dose_unit_rx)}</b>${d.rx.anticoag ? `<span class="chip bad">${L3('Blood thinner · never double', 'ยาละลายลิ่มเลือด ห้ามซ้ำ', '抗凝固薬・二重服用禁止')}</span>` : ''}<small>${esc(tx(d.rx.plain))}</small></div>
            <label class="chk big"><input type="checkbox" name="saw" id="saw${i}"> ${t('sawSwallow')}</label>
            <div class="row"><button class="btn pri sm" type="submit" name="ev" value="Administered">${ic('check')}${t('confirm')}</button><button class="btn sm" type="submit" name="ev" value="Refused">${t('refused')}</button><button class="btn sm" type="submit" name="ev" value="Hidden">${t('hidden')}</button></div></form>`).join('')}
        ${low.map((m) => `<div class="banner warn">${ic('alert')}<div>${esc(m.drug)}: ${L3(`${H.daysLeft(m)} days left — 5-day refill alert`, `เหลือ ${H.daysLeft(m)} วัน — แจ้งเตือนเติมยาล่วงหน้า 5 วัน`, `残り${H.daysLeft(m)}日 — 5日前の補充アラート`)} <button class="btn sm" data-act="refill" data-drug="${esc(m.drug)}">${t('requestRefill')}</button></div></div>`).join('')}
      </section>
      <section class="card">${ic('check', 'h')}<h3>${t('quickLog')}</h3>
        <div class="ql">${ql.map((q) => `<button data-act="qlog" data-v="${q[0]}">${ic(q[1])}<span>${careLabel(q[0])}</span></button>`).join('')}<button class="ql-add" data-act="qlog" data-v="other" aria-label="${L3('Add your own entry', 'เพิ่มรายการเอง', '自由に追加')}">${ic('plus')}<span>${L3('Add your own', 'เพิ่มเอง', '自由に追加')}</span></button></div>
        <p class="fine">${L3('Back pain or fall risk combined with weight gain or high BP triggers a multi-signal alert.', 'ปวดหลังหรือเสี่ยงหกล้ม ร่วมกับน้ำหนักขึ้นหรือความดันสูง จะเกิดการแจ้งเตือนหลายสัญญาณ', '腰痛や転倒リスクに体重増加や高血圧が重なると、複数シグナルのアラートが出ます。')}</p>
        ${logs.length ? `<h4>${t('todayLogs')}</h4><ul class="logs">${logs.map((l) => `<li>${fT(l.time)} · <b>${l.kind === 'other' ? esc(l.value || careLabel('other')) : careLabel(l.kind) + (l.value ? ': ' + esc(l.value) : '')}</b> ${esc(tx(l.note))} <small>${esc(nm(l.by))}</small></li>`).join('')}</ul>` : ''}
      </section>
      ${voiceCard()}`;
  }

  function vFamilyDays() {
    const s = S(), sid = H.sid(), v = H.viewer(), now = H.now();
    const a = H.access(v);
    const days = [];
    for (let d = 0; d < 7; d++) {
      const from = startOfDay(now) - d * DAY, to = from + DAY;
      const als = s.db.alerts.filter((x) => x.subject_id === sid && x.time >= from && x.time < to && x.status !== 'superseded');
      const rows = s.db.emar.filter((e) => e.subject_id === sid && e.scheduletime >= from && e.scheduletime < to && e.scheduletime <= now);
      const miss = rows.filter((e) => e.event_txt !== 'Administered');
      const late = rows.filter((e) => e.charttime && e.charttime - e.scheduletime > 90 * MIN);
      const flares = s.db.encounters.filter((e) => e.subject_id === sid && e.kind === 'flare' && e.time >= from && e.time < to);
      let sev = als.reduce((m, x) => Math.max(m, x.severity), 0);
      if (flares.length) sev = Math.max(sev, 1);
      if (miss.length || late.length) sev = Math.max(sev, 1);
      let label = L3('Normal', 'ปกติ', '正常');
      if (als.length) { const x = als.sort((p, q) => q.severity - p.severity)[0]; label = tx(x.title) + (x.status === 'resolved' ? (L3(' handled', ' จัดการแล้ว', ' 対応済み')) : ''); }
      else if (flares.length) label = L3('Flare-up', 'ปวดกำเริบ', '再燃');
      else if (miss.length) label = (L3('Missed ', 'พลาดยา ', '飲み忘れ ')) + miss[0].medication;
      else if (late.length) label = L3('Evening dose 2h late', 'ยามื้อเย็นช้า 2 ชม.', '夕方の服薬が2時間遅れ');
      days.push({ from, sev, label, d });
    }
    const req = s.db.access_requests.find((r) => r.subject_id === sid && r.viewer_id === v && r.status === 'pending');
    const can = H.canSeeNumbers(v);
    // evening digest content
    const today = startOfDay(now);
    const dig = [];
    s.db.alerts.filter((x) => x.subject_id === sid && x.time >= today && x.severity <= 1 && x.status !== 'superseded').forEach((x) => dig.push(tx(x.title) + ' · ' + fT(x.time)));
    s.db.emar.filter((e) => e.subject_id === sid && e.scheduletime >= today && e.scheduletime <= now).forEach((e) => { if (e.event_txt !== 'Administered') dig.push(e.medication + ': ' + e.event_txt + (e.note ? ' (' + e.note + ')' : '')); });
    const given = s.db.emar.filter((e) => e.subject_id === sid && e.scheduletime >= today && e.scheduletime <= now && e.event_txt === 'Administered').length;
    const tot = H.dueDoses(sid).filter((d) => d.st <= now).length;
    dig.push((L3('Medicine today: ', 'ยาวันนี้: ', '今日の服薬：')) + given + '/' + tot);
    s.db.care_logs.filter((l) => l.subject_id === sid && l.time >= today).forEach((l) => dig.push(careLabel(l.kind) + ' · ' + fT(l.time)));
    const nRead = s.db.chartevents.filter((c) => c.subject_id === sid && c.charttime >= today && c.charttime <= now).length;
    dig.push((L3('Readings today: ', 'ค่าที่วัดวันนี้: ', '今日の測定数：')) + nRead);
    return famHeader() + `
      <section class="card">${ic('cal', 'h')}<h3>${t('days7')}</h3>
        <div class="strip">${days.map((d) => `<div class="day s${d.sev}"><small>${d.d === 0 ? (L3('Today', 'วันนี้', '今日')) : fD(d.from, { weekday: 'short' })}</small><i></i><span>${esc(d.label)}</span></div>`).join('')}</div></section>
      <section class="card">${ic('clock', 'h')}<div class="rowsb"><h3>${t('digest')}</h3><label class="tg"><input type="checkbox" data-ch="digest"${s.prefs.digest ? ' checked' : ''}><span>${s.prefs.digest ? 'ON' : 'OFF'}</span></label></div><p class="muted">${t('digestLead')}</p>
        ${s.prefs.digest ? `<div class="digest"><h4>${L3('Evening digest · 20:00', 'สรุปตอนเย็น · 20:00', '夕方のまとめ・20:00')}</h4><ul>${dig.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</section>
      <section class="card">${ic('lock', 'h')}<h3>${t('reqTech')}</h3>
        ${can ? `<p class="ok">${ic('check')}${a && a.decision_maker ? (L3('You are the designated decision-maker, so you can switch straight to the technical view.', 'คุณเป็นผู้ตัดสินใจแทน สลับดูข้อมูลละเอียดได้ทันที', 'あなたは代理意思決定者なので、すぐに技術ビューに切り替えられます。')) : (L3('The patient has given you access to the numbers.', 'ผู้ป่วยอนุญาตให้คุณดูตัวเลขแล้ว', '患者から数値の閲覧を許可されています。'))}</p><button class="btn pri" data-act="numview" data-v="1">${t('numbersView')}</button>`
        : req ? `<p class="chip warn">${t('pending')} · ${fDT(req.created)}</p>` : `<p class="muted">${L3('The patient owns the data, so the request goes to them to approve.', 'ผู้ป่วยเป็นเจ้าของข้อมูล คำขอจะไปที่ผู้ป่วยเพื่ออนุมัติ', 'データの所有者は患者なので、リクエストは患者の承認に回ります。')}</p><button class="btn pri" data-act="req-tech">${t('reqTech')}</button>`}
      </section>
      <section class="card"><h3>${t('nTimeline')}</h3>${timelineHtml(timelineItems(sid, { days: 7 }).filter((x) => x.t > now - 7 * DAY).map((x) => can && s.prefs.numbersView ? x : Object.assign({}, x, { sub: x.cat === 'adm' ? '' : x.sub })))}</section>`;
  }

  // ======================= CLINICIAN =======================
  function clinGate() {
    const s = S(), v = H.viewer(), sid = H.sid();
    const req = s.db.access_requests.find((r) => r.subject_id === sid && r.viewer_id === v && r.status === 'pending');
    const declined = s.db.access_requests.filter((r) => r.subject_id === sid && r.viewer_id === v && r.status === 'declined').pop();
    return `<section class="card gate">${ic('lock', 'big')}<h2>${t('noAccess')}</h2><p class="muted">${esc(H.person(v).name)} · ${esc(tx(H.person(v).title))}</p>
      <p>${L3('The patient owns this record. Ask for 24-hour access, or enter the clinic pass the patient shows you.', 'ผู้ป่วยเป็นเจ้าของข้อมูล ขอสิทธิ์ 24 ชม. หรือใช้บัตรผ่านคลินิกที่ผู้ป่วยสร้างให้', 'この記録の所有者は患者です。24時間アクセスを依頼するか、患者が提示するクリニックパスを入力してください。')}</p>
      ${req ? `<p class="chip warn">${t('pending')} · ${fDT(req.created)}</p><p class="fine">${L3('Switch to the Patient role to approve it.', 'สลับไปบทบาทผู้ป่วยเพื่ออนุมัติ', '承認するには患者の役割に切り替えてください。')}</p>` : `<button class="btn pri" data-act="clin-req">${t('requestAccess')}</button>`}
      ${declined ? `<p class="note warn">${L3('An earlier request was declined.', 'คำขอก่อนหน้าถูกปฏิเสธ', '以前のリクエストは拒否されました。')}</p>` : ''}
      <form class="row" data-form="redeem"><input name="tok" placeholder="HDF-XXXX-XXXX" autocomplete="off"><button class="btn" type="submit">${ic('qr')}${t('redeem')}</button></form></section>`;
  }
  function sessionBar() {
    const v = H.viewer(), a = H.access(v);
    return `<div class="sess"><span class="chip ok">${ic('db')}${t('hisReady')}</span><button class="link" data-act="fhir">${t('fhir')}</button>
      <span>${esc(H.person(v).name)} · <b>${esc(a.access_level)}</b></span>${a.expires_at ? `<span class="chip warn">${ic('clock')}${t('readOnly')} · ${t('expiresIn')} ${dur(a.expires_at - H.now())}</span>` : ''}<span class="chip">${ic('eye')}${t('loggedView')}</span></div>`;
  }
  function clinWrap(fn) { const v = H.viewer(); if (!H.access(v)) return clinGate(); return sessionBar() + fn(); }

  function vClinSummary() {
    return clinWrap(() => {
      const s = S(), c = H.case(), sid = H.sid(), now = H.now();
      const rx = H.rx(sid).slice().sort((a, b) => (b.anticoag ? 1 : 0) - (a.anticoag ? 1 : 0));
      const crit = rx.filter((m) => m.anticoag);
      const nsaid = rx.some((m) => /Naproxen|Ibuprofen|Diclofenac/.test(m.drug));
      const w = H.weightKg(sid, now).pop();
      const bmi = w ? (w.kg / Math.pow(c.height_cm / 100, 2)).toFixed(1) : '–';
      const vit = ['sbp', 'hr', 'spo2', 'glu', 'pain'].map((k) => ({ k, l: H.latest(sid, k) })).filter((x) => x.l);
      const fam = s.db.care_team_access.find((a) => a.subject_id === sid && a.primary_contact && a.status === 'active');
      const adh = H.adherence(sid, 30);
      const al = H.activeAlert(sid);
      const esc2 = s.db.escalations.filter((e) => e.subject_id === sid && e.status === 'new');
      const ci = s.db.checkins.filter((x) => x.subject_id === sid).sort((a, b) => b.time - a.time)[0];
      const flares = s.db.alerts.filter((a) => a.subject_id === sid && a.status !== 'superseded');
      const enc = s.db.encounters.filter((e) => e.subject_id === sid && e.kind === 'flare' && e.time > now - 90 * DAY);
      const bullets = [];
      const src = (table, ids) => `<button class="srcl" data-act="rawsrc" data-t="${table}" data-ids="${ids.join(',')}">${ic('db')}${table}${ids.length ? ' #' + ids.slice(0, 3).join(',') + (ids.length > 3 ? '…' : '') : ''}</button>`;
      if (al) bullets.push(`<b>${L3('Active', 'เหตุการณ์ปัจจุบัน', '進行中')} (${t(SEV[al.severity].k)}, ${fT(al.time)}):</b> ${esc(tx(al.familyStatus))} ${esc(al.events.slice(1).map((e) => tx(e.text)).join(' '))} ${src('chartevents', al.rowIds || [])}`);
      const handled = flares.filter((a) => a.status === 'resolved');
      if (handled.length) bullets.push(`${L3('Handled today', 'จัดการแล้ววันนี้', '今日対応済み')}: ${handled.map((a) => esc(tx(a.title)) + ' ' + fT(a.time) + '→' + fT(a.resolvedAt)).join('; ')} ${src('chartevents', [].concat(...handled.map((a) => a.rowIds || [])))}`);
      if (enc.length) bullets.push(`${enc.length} ${L3('home flare-up(s) in 90 days', 'อาการกำเริบใน 90 วัน', '件の自宅での再燃（90日間）')}: ${enc.map((e) => fDY(e.time) + ' — ' + esc(tx(e.text))).join('; ')} ${src('encounters', enc.map((e) => e.enc_id))}`);
      bullets.push(`${L3('Medication adherence (30 d)', 'การกินยา 30 วัน', '服薬遵守率（30日）')}: <b>${adh.given}/${adh.total} doses · ${adh.pct}%</b>${adh.late ? ` · ${adh.late} late` : ''} ${src('emar', [])}`);
      const keyM = { peam: 'pain', boonmee: 'glu', soe: 'sbp' }[s.caseKey];
      const b = H.baseline(sid, keyM);
      if (b) bullets.push(`${ml(keyM)} 30-day baseline ${b.mean.toFixed(1)} ± ${b.sd.toFixed(1)} (n=${b.n}, range ${b.min}–${b.max}) · itemid ${H.KEY2ITEM[keyM]} ${src('chartevents', [])}`);
      if (s.caseKey === 'soe') { const wg = H.weightGain3d(sid); bullets.push(`${L3('Weight change, 3 days', 'น้ำหนัก 3 วัน', '体重変化（3日間）')}: <b>${wg > 0 ? '+' : ''}${wg} kg</b> · omr "Weight (Lbs)" ${src('omr', [])}`); }
      if (ci) { const rf = Object.keys(ci.redflags).filter((k) => ci.redflags[k]); bullets.push(`${L3('Red-flag check', 'เช็กสัญญาณอันตราย', 'レッドフラッグ確認')} (${fDY(ci.time)}): ${rf.length ? '<b class="crit-t">' + rf.join(', ') + '</b>' : (L3('none (saddle numbness, bladder/bowel, leg weakness, fever)', 'ไม่มี (ชา/ปัสสาวะ/อ่อนแรง/ไข้)', 'なし（会陰部のしびれ、膀胱/直腸障害、下肢脱力、発熱）'))} · night pain ${ci.nightPain ? 'yes' : 'no'} · walks ${esc(ci.walk)} ${src('checkins', [ci.id])}`); }
      const beh = s.db.care_logs.filter((l) => l.subject_id === sid && l.time > now - 3 * DAY);
      if (beh.length) bullets.push(`${L3('Caregiver logs (3 d)', 'บันทึกพฤติกรรม 3 วัน', '介護記録（3日間）')}: ${beh.map((l) => careLabel(l.kind) + ' ' + fD(l.time, { weekday: 'short' }) + ' ' + fT(l.time)).join('; ')} ${src('care_logs', beh.map((l) => l.id))}`);
      return `<section class="chead">
        <div class="ch-id"><h1>${esc(c.name)}</h1><p><code>subject_id ${c.subject_id}</code> · ${c.anchor_age} ${c.gender === 'M' ? (L3('Male', 'ชาย', '男性')) : (L3('Female', 'หญิง', '女性'))} · ${esc(c.location)}</p></div>
        <div class="ch-g">
          <div><small>${t('cc')}</small><b>${esc(tx(c.chief))}</b><span>${L3('Duration', 'ระยะเวลา', '期間')}: ${esc(tx(c.chief.duration))}</span></div>
          <div class="al"><small>${t('allergies')}</small>${c.allergies.map((a) => `<b class="crit-t">${esc(a.agent)}</b><span>${esc(tx(a.reaction))}</span>`).join('')}</div>
          <div class="cm"><small>${t('critMeds')}</small>${crit.length ? crit.map((m) => `<b class="crit-t">${ic('drop')}${esc(m.drug)} ${esc(m.dose_val_rx)} ${esc(m.dose_unit_rx)} ${esc(m.frequency)}</b>`).join('') : `<b>${L3('No anticoagulants', 'ไม่มียาต้านการแข็งตัวของเลือด', '抗凝固薬なし')}</b>`}${nsaid ? `<span>NSAID: ${esc(rx.find((m) => /Naproxen/.test(m.drug)) ? 'Naproxen' : 'yes')} · ${L3('Ibuprofen intolerance', 'แพ้ Ibuprofen', 'イブプロフェン不耐性')}</span>` : ''}</div>
          <div><small>${t('vitals')} · BMI ${bmi}</small><b>${vit.map((x) => `${ITEM(x.k).abbr} ${x.l.v}${x.k === 'pain' ? '/10' : ''}`).join(' · ')}</b><span>${w ? (L3('Weight ', 'น้ำหนัก ', '体重 ')) + w.kg + ' kg' : ''}</span></div>
          <div><small>${t('caregiver')}</small><b>${fam ? esc(H.person(fam.viewer_id).name) : '—'}</b><span>${fam ? esc(H.person(fam.viewer_id).phone || '') + ' · ' + esc(tx(H.person(fam.viewer_id).rel)) : ''}</span></div>
          <div><small>${t('firstTx')}</small><b>${esc(tx(c.firstTreatment))}</b></div>
        </div></section>
        ${esc2.map((e) => `<section class="card escal s${e.severity}">${ic('send', 'h')}<h3>${t('escalations')} · ${fT(e.time)} · ${esc(nm(e.by))}</h3><pre class="sbar">${esc(e.sbar)}</pre><button class="btn pri sm" data-act="ack" data-v="${e.id}">${t('ack')}</button></section>`).join('')}
        <div class="g2c">
        <section class="card">${ic('file', 'h')}<h3>${t('synthesis')}</h3><ul class="synth">${bullets.map((b) => `<li>${b}</li>`).join('')}</ul><p class="disc">${t('synthDisc')}</p></section>
        <section class="card">${ic('pill', 'h')}<h3>${L3('Medications (critical first)', 'รายการยา (ยาวิกฤตก่อน)', '薬剤（重要なものを先に）')}</h3><ul class="mlist">${rx.map((m) => `<li class="${m.anticoag ? 'crit' : ''}"><b>${esc(m.drug)} ${esc(m.dose_val_rx)} ${esc(m.dose_unit_rx)}</b> ${esc(m.route)} ${esc(m.frequency)}${m.pc ? ' ' + esc(m.pc) : ''}${m.anticoag ? ' <span class="chip bad">' + t('critMeds') + '</span>' : ''}<small>${H.daysLeft(m)} ${t('daysLeft')}</small></li>`).join('')}</ul>
          <h4>${L3('Diagnoses', 'การวินิจฉัย', '診断')} <small>diagnoses_icd · ICD-10</small></h4><ul class="mlist">${[...new Map(H.rows('diagnoses_icd', sid).map((d) => [d.icd_code, d])).values()].map((d) => `<li><code>${d.icd_code}</code> ${esc(d.long_title)}</li>`).join('')}</ul></section>
        </div>`;
    });
  }

  function vClinTrends() {
    return clinWrap(() => {
      const s = S(), sid = H.sid(), now = H.now();
      const days = s.prefs.trendDays;
      const charts = { peam: [['pain'], ['sbp', 'dbp'], ['hr']], boonmee: [['glu'], ['sbp', 'dbp'], ['hr']], soe: [['sbp', 'dbp'], ['hr'], ['wt']] }[s.caseKey];
      const today = startOfDay(now);
      const rows = ['pain', 'hr', 'sbp', 'dbp', 'spo2', 'glu'].map((k) => {
        const ser = H.series(sid, k, today, now + 1);
        if (!ser.length) return null;
        const b = H.baseline(sid, k);
        const on = ser.find((x) => H.tierOf(sid, k, x.v) > 0 || (b && Math.abs((x.v - b.mean) / b.sd) >= 2.5)) || ser[0];
        const rp = ser.filter((x) => x.t > on.t).pop();
        return { k, on, rp, b, ser };
      }).filter(Boolean);
      const cell = (x, k) => x ? `<b>${x.v}</b>${k === 'pain' ? '/10' : ''} <small>${fT(x.t)}</small> ${sevBadge(H.evaluate(sid, [{ key: k, val: x.v, src: 'self' }]).sev)}` : '—';
      return `<div class="rowsb"><h2 class="ct">${t('trendTitle')}</h2><div class="seg sm">${[14, 30].map((d) => `<button data-act="tdays" data-v="${d}" class="${days === d ? 'on' : ''}">${d === 14 ? L3('2-week', '2 สัปดาห์', '2週間') : L3('30-day', '30 วัน', '30日')}</button>`).join('')}</div></div>
        <div class="legend"><span><i class="lg-band"></i>${L3('30-day baseline (±1 SD)', 'ค่าพื้นฐาน 30 วัน (±1 SD)', '30日基準値（±1 SD）')}</span><span><i class="lg-v"></i>${L3('Device verified', 'ยืนยันจากอุปกรณ์', '機器確認済み')}</span><span><i class="lg-u"></i>${L3('Unverified / re-check', 'ยังไม่ยืนยัน / วัดซ้ำ', '未確認 / 再測定')}</span><span><i class="lg-s"></i>${L3('Self-report / consumer', 'รายงานเอง / อุปกรณ์ทั่วไป', '自己申告 / 市販機器')}</span><span><i class="lg-t"></i>${L3('Watch / Act threshold', 'เกณฑ์เฝ้าระวัง/ต้องทำ', '注意/対応の閾値')}</span></div>
        <div class="charts">${charts.map((ks) => `<section class="card ch"><h3>${ks[0] === 'wt' ? (L3('Weight (omr)', 'น้ำหนัก (omr)', '体重（omr）')) : ks.map(ml).join(' / ')} <small>${ks[0] === 'wt' ? 'kg · Weight (Lbs)÷2.2046' : ks.map((k) => H.KEY2ITEM[k]).join(' / ') + ' · ' + ITEM(ks[0]).unit}</small></h3><div class="fig" data-chart="${ks.join(',')}" data-days="${days}"></div></section>`).join('')}</div>
        <section class="card">${ic('shield', 'h')}<h3>${t('readingsToday')}</h3>
        <div class="scroll"><table class="tt stack"><thead><tr><th>${t('measure')}</th><th>${t('onset')}${rows[0] ? ' (' + fT(rows.map((r) => r.on.t).sort()[0]) + ')' : ''}</th><th>${t('repeat')}</th><th>${t('baseline30')}</th><th>${t('srcVer')}</th></tr></thead><tbody>
        ${rows.length ? rows.map((r) => `<tr><td><b>${ml(r.k)}</b> <code>${H.KEY2ITEM[r.k]}</code></td><td>${cell(r.on, r.k)}</td><td>${cell(r.rp, r.k)}</td><td>${r.b ? r.b.mean.toFixed(0) + ' ± ' + r.b.sd.toFixed(1) + ' <small>n=' + r.b.n + '</small>' : '—'}</td><td>${[r.on, r.rp].filter(Boolean).map((x) => x.log ? verChip(x.log.verification, x.log.source_tag) + ` <small>${esc(x.log.source_tag)}</small>` : '').join('<br>')}</td></tr>`).join('') : `<tr><td colspan="5" class="muted">${L3('No readings yet today.', 'ยังไม่มีค่าวันนี้', '今日の測定値はまだありません。')}</td></tr>`}
        </tbody></table></div><p class="fine">${L3('Consumer wearables are not used for diagnosis. Pharmacy-cuff values need a re-check on a verified device.', 'ข้อมูลจากอุปกรณ์ทั่วไปไม่ใช้สำหรับวินิจฉัย ค่าจากร้านยาต้องวัดซ้ำด้วยอุปกรณ์ที่ยืนยันแล้ว', '市販ウェアラブルは診断に使いません。薬局の血圧計の値は確認済み機器での再測定が必要です。')}</p></section>`;
    });
  }

  function vClinHistory() {
    return clinWrap(() => {
      const s = S(), sid = H.sid();
      const f = UI.histFilter;
      const all = timelineItems(sid, { days: 30 });
      const items = f === 'all' ? all : all.filter((x) => x.cat === f);
      UI.tl = items;
      const th = H.thresholds(sid);
      const media = s.db.media.filter((m) => m.subject_id === sid).sort((a, b) => b.time - a.time);
      const thRows = [['sbp', 'hi'], ['dbp', 'hi'], ['hr', 'hi'], ['spo2', 'lo'], ['glu', 'lo'], ['glu', 'hi'], ['pain', 'hi']].concat(th.wgain ? [['wgain', 'hi']] : []);
      return `<div class="g2c wide-l"><section class="card">${ic('clock', 'h')}<h3>${L3('Unified cross-setting timeline', 'ไทม์ไลน์รวมทุกสถานที่', '施設をまたぐ統合タイムライン')}</h3>
        <div class="chips">${[['all', 'fAll'], ['adm', 'fAdm'], ['flare', 'fFlare'], ['beh', 'fBeh'], ['med', 'fMed']].map((x) => `<button data-act="hfilter" data-v="${x[0]}" class="${f === x[0] ? 'on' : ''}">${t(x[1])}</button>`).join('')}</div>
        ${timelineHtml(items, { src: true })}</section>
        <div>
        <section class="card">${ic('image', 'h')}<h3>${t('media')}</h3><p class="muted">${L3('Wound photos, pill packets and referral letters from caregivers — out of personal chat apps, in the record.', 'ภาพแผล ซองยา และใบส่งตัวที่ผู้ดูแลส่งมา โดยไม่ปนกับแชทส่วนตัว', '介護者からの傷の写真、薬の袋、紹介状 — 個人のチャットではなく記録の中に。')}</p>
          <div class="gal">${media.map((m) => `<button class="gi" data-act="media" data-v="${m.id}"><img src="${m.src}" alt="${esc(tx(m.title))}"><span>${esc(tx(m.title))}<small>${fDT(m.time)} · ${esc(nm(m.by))}</small></span></button>`).join('')}</div>
          <label class="btn up">${ic('image')}${t('upload')}<input type="file" accept="image/*" data-ch="upload" hidden></label></section>
        <form class="card" data-form="thresholds">${ic('sliders', 'h')}<h3>${t('thresholds')}</h3><p class="muted">${t('thLead')}</p>
          <div class="scroll"><table class="tt th"><thead><tr><th>${t('measure')}</th><th class="sw">${t('sev1')}</th><th class="sa">${t('sev2')}</th><th class="se">${t('sev3')}</th></tr></thead><tbody>
          ${thRows.map(([k, d]) => `<tr><td>${k === 'wgain' ? (L3('Weight gain 3 d (kg)', 'น้ำหนักขึ้น 3 วัน (kg)', '3日間の体重増加（kg）')) : ml(k)} <small>${d === 'hi' ? '≥' : '<'}</small></td>${[0, 1, 2].map((i) => `<td><input type="number" step="${k === 'wgain' ? '0.1' : '1'}" name="${k}.${d}.${i}" value="${th[k][d][i]}"></td>`).join('')}</tr>`).join('')}
          </tbody></table></div><p class="fine">${L3('Last set by', 'ตั้งโดย', '最終設定者')} ${esc(th.set_by)} · ${fDT(th.set_at)}</p><button class="btn pri" type="submit">${t('saveTh')}</button></form>
        </div></div>`;
    });
  }

  // ======================= DATABASE EXPLORER =======================
  function vData() {
    const s = S(), sid = H.sid();
    const groups = [
      ['MIMIC-IV hosp', ['patients', 'admissions', 'diagnoses_icd', 'omr', 'prescriptions', 'pharmacy', 'emar', 'labevents']],
      ['MIMIC-IV icu', ['chartevents']],
      ['Home-care & governance extension', ['home_device_logs', 'wearable_daily', 'care_team_access', 'access_requests', 'audit_view_logs', 'alerts', 'care_logs', 'checkins', 'encounters', 'appointments', 'media', 'thresholds', 'escalations', 'notifications', 'passes']]
    ];
    const sel = UI.table || 'chartevents';
    const rows = (s.db[sel] || []).filter((r) => r.subject_id == null || r.subject_id === sid);
    const cols = rows[0] ? Object.keys(rows[0]).filter((k) => !['src', 'plain', 'icons'].includes(k)) : [];
    const show = rows.slice().sort((a, b) => JSON.stringify(b).length && ((b.charttime || b.timestamp || b.time || b.starttime || b.chartdate || 0) - (a.charttime || a.timestamp || a.time || a.starttime || a.chartdate || 0))).slice(0, 40);
    const fmtv = (k, v) => v == null ? '<span class="muted">NULL</span>' : (/time|chartdate|created|granted_at|expires_at|set_at|answered|edregtime|edouttime/.test(k) && typeof v === 'number') ? fDT(v) : typeof v === 'object' ? esc(JSON.stringify(v).slice(0, 80)) : esc(String(v).slice(0, 80));
    return `<div class="wrap-data"><h1 class="ptitle">${t('data')} · ${esc(H.case().name)} <code>subject_id ${sid}</code></h1>
      <p class="muted">${t('simulated')}. ${L3('Table and column names follow MIMIC-IV v3.1 (hosp, icu). Extension tables carry home-device provenance and governance. Every home reading is one chartevents row linked 1:1 to home_device_logs.', 'ชื่อตารางและคอลัมน์ตาม MIMIC-IV v3.1; ตารางส่วนขยายสำหรับข้อมูลจากบ้านและการกำกับสิทธิ์', 'テーブル名と列名はMIMIC-IV v3.1（hosp, icu）に準拠。拡張テーブルは家庭機器の出所とガバナンスを保持。家庭の各測定値は1件のchartevents行で、home_device_logsと1対1で紐づきます。')}</p>
      <div class="dgrid"><aside>${groups.map((g) => `<h4>${g[0]}</h4>${g[1].map((tb) => `<button data-act="table" data-v="${tb}" class="${tb === sel ? 'on' : ''}"><span>${tb}</span><small>${(s.db[tb] || []).filter((r) => r.subject_id == null || r.subject_id === sid).length}</small></button>`).join('')}`).join('')}
        <button class="btn sm" data-act="copy-db">${t('copy')} JSON</button></aside>
      <section class="card"><h3><code>${sel}</code> <small>${rows.length} rows · ${L3('latest 40 shown', 'แสดงล่าสุด 40', '最新40件を表示')}</small></h3><div class="scroll"><table class="tt dt"><thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${show.map((r) => `<tr>${cols.map((c) => `<td>${fmtv(c, r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section></div></div>`;
  }

  // ======================= MODALS =======================
  function renderModal() {
    const root = document.getElementById('modal');
    const m = UI.modal;
    if (!m) { root.innerHTML = ''; root.hidden = true; return; }
    root.hidden = false;
    let body = '';
    const s = S(), sid = H.sid();
    if (m.kind === 'why') {
      const al = s.db.alerts.find((a) => a.alert_id === m.id);
      const items = al && al.eval && al.eval.items.length ? al.eval.items : ['hr', 'sbp', 'dbp', 'spo2', 'glu', 'pain'].map((k) => { const l = H.latest(sid, k); if (!l || l.t < startOfDay(H.now())) return null; const ev = H.evaluate(sid, [{ key: k, val: l.v, src: 'self' }]); return Object.assign(ev.items[0], { ver: l.log ? l.log.verification : 'self' }); }).filter(Boolean);
      const fam = s.role === 'family' && !(s.prefs.numbersView && H.canSeeNumbers(H.viewer()));
      body = `<h2>${t('why')} ${al ? '· ' + esc(tx(al.title)) : ''}</h2>
        <p>${L3("The system compares each new reading with the patient's own last 30 days (MIMIC-IV chartevents) and with the thresholds set by the doctor.", 'ระบบเทียบค่าปัจจุบันกับค่าของผู้ป่วยเองใน 30 วันที่ผ่านมา (MIMIC-IV chartevents) และเกณฑ์ที่แพทย์ตั้งไว้', '新しい測定値を、患者本人の過去30日（MIMIC-IV chartevents）と医師が設定した閾値と比較します。')}</p>
        ${al && al.signals ? `<p><b>${L3('Signals combined', 'สัญญาณที่รวมกัน', '組み合わさったシグナル')}:</b> ${esc(al.signals.join(' + '))}</p>` : ''}
        ${fam ? `<ul class="whyl">${items.map((i) => `<li>${sevBadge(i.tier)} <b>${ml(i.key)}</b> ${i.tier ? (L3('is outside their usual range', 'สูง/ต่ำกว่าปกติของเขา', 'はいつもの範囲外です')) : (L3('is in their usual range', 'อยู่ในช่วงปกติ', 'はいつもの範囲内です'))} ${verChip(i.ver)}</li>`).join('')}</ul><p class="fine">${L3('Exact numbers need the patient\'s permission (Full numbers view).', 'ตัวเลขละเอียดต้องได้รับอนุญาตจากผู้ป่วย', '正確な数値には患者の許可が必要です（数値表示）。')}</p>`
        : `<div class="scroll"><table class="tt"><thead><tr><th>${t('measure')}</th><th class="n">${L3('Now', 'ตอนนี้', '現在')}</th><th class="n">${t('baseline30')}</th><th class="n">z</th><th>${L3('Threshold', 'เกณฑ์', '閾値')}</th><th>${t('source')}</th></tr></thead><tbody>
          ${items.map((i) => { const th = H.thresholds(sid)[i.key] || {}; return `<tr><td><b>${ml(i.key)}</b><br><code>itemid ${H.KEY2ITEM[i.key]}</code></td><td class="n"><b>${i.val}</b></td><td class="n">${i.base ? i.base.mean.toFixed(1) + ' ± ' + i.base.sd.toFixed(1) + '<br><small>n=' + i.base.n + ', ' + i.base.min + '–' + i.base.max + '</small>' : '—'}</td><td class="n">${i.base ? (i.z >= 0 ? '+' : '') + i.z.toFixed(1) : '—'}</td><td>${sevBadge(i.tier)}<br><small>${th.hi ? '≥' + th.hi.join('/') : ''} ${th.lo ? '<' + th.lo.filter(Boolean).join('/') : ''}</small></td><td>${verChip(i.ver)}</td></tr>`; }).join('')}</tbody></table></div>`}
        ${al ? `<p><b>${t('notifiedVia')}:</b> ${al.routing.map((r) => esc(nm(r.to)) + ' (' + r.how + ')').join(', ')}</p>` : ''}
        <p class="disc">${t('disclaimer')} ${L3('If things feel worse, call 1669 (Thailand EMS).', 'หากรู้สึกแย่ลง โทร 1669', '悪化したと感じたら1669（タイ救急）へ。')}</p>`;
    } else if (m.kind === 'trace') {
      const tr = s.trace && s.trace.ck === s.caseKey ? s.trace : null;
      body = `<h2>${t('lastTrace')}</h2>${tr ? `<ol class="trace">${tr.stages.map((x, i) => `<li class="${x.ok ? 'ok' : 'bad'}" style="--d:${i * 140}ms"><b>${i + 1}. ${t(x.k)}</b>${x.sev != null ? ' ' + sevBadge(x.sev) : ''}<p>${esc(tx(x.d))}</p></li>`).join('')}<li class="prot"><b>${ic('lock')}${t('protect')}</b><p>${t('protectLine')}</p></li></ol>` : `<p>${t('noTrace')}</p>`}`;
    } else if (m.kind === 'sos') {
      body = `<div class="sosm"><h2>${t('sosTitle')}</h2><p>${t('sosBody')}</p><div class="count">${m.left}</div><p>${t('sosSend')} ${m.left}s</p><div class="row"><button class="btn big" data-act="close">${t('cancel')}</button><button class="btn big danger" data-act="sos-now">${t('sendNow')}</button></div></div>`;
    } else if (m.kind === 'retest') {
      const al = H.activeAlert(sid);
      const keys = al && al.eval && al.eval.items.length ? al.eval.items.map((i) => i.key) : ['hr'];
      const def = { peam: { pain: 3, hr: 80, sbp: 128, dbp: 82, spo2: 98 }, boonmee: { glu: 102, hr: 78 }, soe: { sbp: 150, dbp: 86, hr: 78 } }[s.caseKey];
      body = `<h2>${t('retestNow')} · ${fT(Math.max(al ? al.retestAt : 0, H.now()))}</h2><form data-form="retest">${keys.map((k) => `<label class="blk"><span>${ml(k)} <small>${ITEM(k).unit}</small></span><input type="number" name="${k}" value="${def[k] != null ? def[k] : ''}"></label>`).join('')}
        ${keys.some((k) => k === 'sbp') ? `<label class="blk"><span>${t('source')}</span><select name="src"><option value="${s.caseKey === 'soe' ? 'carer' : 'cuffHome'}">${esc(H.SOURCE[s.caseKey === 'soe' ? 'carer' : 'cuffHome'].device)}</option><option value="cuffPharm">${esc(H.SOURCE.cuffPharm.device)}</option></select></label>` : ''}
        <button class="btn pri wide" type="submit">${t('save')}</button></form>`;
    } else if (m.kind === 'ocr') {
      const o = UI.ocr || {};
      const labels = H.rx(sid).map((r) => ({ name: r.drug, str: r.dose_val_rx + ' ' + r.dose_unit_rx })).concat([{ name: 'Omeprazole', str: '20 mg', fresh: true }, { name: 'Tramadol', str: '50 mg', fresh: true }]).filter((v, i, a) => a.findIndex((x) => x.name === v.name) === i).slice(0, 6);
      body = `<h2>${t('scan')}</h2><p class="muted">${t('ocrLead')}</p>
        ${o.state === 'scanning' ? `<div class="ocrscan"><div class="lbl">${labelSvg(o.label)}</div><div class="bar"><i style="width:${o.p}%"></i></div><p>${t('scanning')} ${o.p}%</p></div>`
        : o.state === 'done' ? (() => { const match = H.rx(sid).find((r) => r.drug === o.label.name); return `<div class="ocrres"><div class="lbl">${labelSvg(o.label)}</div><dl><dt>drug</dt><dd><b>${esc(o.label.name)}</b></dd><dt>strength</dt><dd>${esc(o.label.str)}</dd><dt>form_rx</dt><dd>TAB</dd><dt>route</dt><dd>PO</dd><dt>${L3('confidence', 'ความมั่นใจ', '信頼度')}</dt><dd>${o.label.conf}%</dd></dl></div>
            ${match ? `<p class="note ok">${ic('check')}${L3('Matches your prescription', 'ตรงกับใบสั่งยาของคุณ', '処方と一致')}: ${esc(match.drug)} ${esc(match.dose_val_rx)} ${esc(match.dose_unit_rx)} ${esc(match.frequency)}</p><div class="row"><button class="btn pri" data-act="ocr-take" data-drug="${esc(match.drug)}">${t('markTaken')}</button><button class="btn" data-act="ocr">${L3('Scan another', 'สแกนอีกครั้ง', '別のラベルをスキャン')}</button></div>`
            : `<p class="note warn">${ic('alert')}${L3('New medicine not on your prescriptions. It will be saved as patient-reported (unverified) until a doctor confirms.', 'ยาใหม่ที่ไม่อยู่ในใบสั่งยา จะบันทึกเป็น "ผู้ป่วยรายงาน" จนกว่าแพทย์ยืนยัน', '処方にない新しい薬です。医師が確認するまで「患者申告（未確認）」として保存します。')}</p><div class="row"><button class="btn pri" data-act="ocr-add">${L3('Add as patient-reported', 'เพิ่มเป็นยาที่ผู้ป่วยรายงาน', '患者申告として追加')}</button><button class="btn" data-act="ocr">${L3('Scan another', 'สแกนอีกครั้ง', '別のラベルをスキャン')}</button></div>`}`; })()
        : `<p>${t('pickSample')}</p><div class="ocrpick">${labels.map((l, i) => `<button data-act="ocr-go" data-v="${i}">${labelSvg(l)}<span>${esc(l.name)}</span></button>`).join('')}</div><label class="btn up">${ic('image')}${t('upload')}<input type="file" accept="image/*" data-ch="ocr-file" hidden></label>`}`;
      UI.ocrLabels = labels;
    } else if (m.kind === 'media') {
      const md = s.db.media.find((x) => x.id === m.id);
      body = md ? `<h2>${esc(tx(md.title))}</h2><img class="full" src="${md.src}" alt=""><p class="muted">${fDT(md.time)} · ${esc(nm(md.by))} · ${L3('encrypted, view logged', 'เข้ารหัสและบันทึกการเข้าดู', '暗号化・閲覧記録あり')}</p>` : '';
    } else if (m.kind === 'raw') {
      body = `<h2><code>${esc(m.table)}</code></h2><p class="muted">${L3('Raw rows behind this line of the summary.', 'แถวข้อมูลดิบที่สรุปนี้อ้างอิง', 'このサマリー行の元データ。')}</p><pre class="raw">${esc(JSON.stringify(m.rows, (k, v) => (k === 'src' ? '[image]' : v), 2))}</pre>`;
    } else if (m.kind === 'fhir') {
      body = `<h2>HL7 FHIR R4 · Bundle</h2><p class="muted">${L3('Example bundle the HIS integration layer would exchange with the hospital system.', 'ตัวอย่าง Bundle ที่จะส่งเข้าระบบ HIS ของโรงพยาบาล', 'HIS連携層が病院システムとやり取りするBundleの例。')}</p><button class="btn sm" data-act="copy" data-v="__fhir">${t('copy')}</button><pre class="raw">${esc(JSON.stringify(fhirBundle(sid), null, 2))}</pre>`;
    } else if (m.kind === 'call') {
      const c = H.case();
      const ph = { peam: '089-555-0150', boonmee: '02-555-0171', soe: '086-555-0119' }[s.caseKey];
      body = `<h2>${t('callPt')} ${esc(c.short)}</h2><p class="big">${ic('phone')} <a href="tel:${ph.replace(/-/g, '')}">${ph}</a></p><p class="fine">${L3('Sample number (simulated). Some viewers cannot open phone links.', 'หมายเลขตัวอย่าง (จำลอง) เบราว์เซอร์บางตัวเปิดลิงก์โทรไม่ได้', 'サンプル番号（模擬）。電話リンクを開けない環境もあります。')}</p>`;
    } else if (m.kind === 'line') {
      const al = H.activeAlert(sid);
      const ln = LINE.st;
      body = `<h2>${t('lineMsg')}</h2>
        ${ln && ln.configured ? `<p class="muted">${L3('Sends an alert card from the LINE Official Account to its followers.', 'ส่งการ์ดแจ้งเตือนจาก LINE Official Account ไปยังผู้ติดตาม', 'LINE公式アカウントからフォロワーにアラートカードを送ります。')}</p>
          <div class="lcard s${al ? al.severity : 0}"><div class="lc-h"><b>The Health Data Flow</b>${sevBadge(al ? al.severity : 0)}</div><div class="lc-b"><b>${esc(al ? tx(al.title) : t('allGood'))}</b><p>${esc(al ? tx(al.familyStatus) : lineText())}</p>${al ? `<div class="next"><small>${t('nextStep')}</small><b>${esc(tx(al.action))}</b></div>` : ''}</div></div>
          ${ln.passcodeRequired ? `<label class="blk"><span>${L3('Demo passcode', 'รหัสเดโม', 'デモ用パスコード')}</span><input id="linepass" type="password" autocomplete="off" value="${esc(LINE.pass || '')}"></label>` : ''}
          <div class="row"><button class="btn line big" data-act="line-send">${ic('send')}${L3('Send from Official Account', 'ส่งจาก Official Account', '公式アカウントから送信')}</button></div>
          <label class="tg" style="margin-top:12px"><input type="checkbox" data-ch="line-auto"${S().prefs.lineAuto ? ' checked' : ''}><span>${L3('Auto-send new Act / Emergency alerts', 'ส่งอัตโนมัติเมื่อมีการแจ้งเตือนระดับ ต้องทำ/ฉุกเฉิน', '対応/緊急アラートを自動送信')}</span></label>
          <details><summary>${L3('Plain text version', 'ข้อความธรรมดา', 'テキスト版')}</summary><textarea id="linetxt" rows="4">${esc(lineText())}</textarea><button class="btn sm" data-act="copy" data-v="__line">${t('copy')}</button></details>`
        : `<p class="muted">${L3('A calm, ready-made message. Copy it into LINE.', 'ข้อความสั้นที่พร้อมส่ง คัดลอกไปวางใน LINE', '落ち着いた定型メッセージ。LINEにコピーしてください。')}</p><textarea id="linetxt" rows="5">${esc(lineText())}</textarea><button class="btn pri" data-act="copy" data-v="__line">${t('copy')}</button>
          <p class="fine">${ic('info')}${L3('Real LINE Official Account alerts work in the deployed web version, once a channel token is set.', 'การแจ้งเตือนผ่าน LINE OA จริงใช้ได้ในเวอร์ชันที่ deploy แล้วเมื่อตั้งค่า token', 'LINE公式アカウントからの実際の送信は、トークン設定済みの公開版で使えます。')}</p>`}`;
    } else if (m.kind === 'escalate') {
      body = `<h2>${t('escalate')}</h2><p class="muted">${L3('Sends this structured SBAR summary to the care team inbox at the hospital.', 'ส่งสรุปที่มีโครงสร้าง (SBAR) ไปที่กล่องข้อความของทีมรักษา', 'この構造化SBARサマリーを病院のケアチーム受信箱に送ります。')}</p><pre class="sbar">${esc(H.sbar(sid))}</pre><label class="blk"><span>${L3('Add a note (optional)', 'หมายเหตุเพิ่มเติม', 'メモを追加（任意）')}</span><input id="escnote"></label><button class="btn pri wide" data-act="escalate-send">${ic('send')}${L3('Send to hospital', 'ส่งให้โรงพยาบาล', '病院へ送信')}</button>`;
    } else if (m.kind === 'qlog') {
      const k = m.v;
      body = `<h2>${k === 'other' ? L3('Add your own entry', 'เพิ่มรายการเอง', '自由に記録') : careLabel(k)}</h2><form data-form="qlog" data-k="${k}">${k === 'eat' ? `<div class="seg"><label><input type="radio" name="val" value="yes" checked><span>${L3('Ate well', 'กินได้ดี', 'よく食べた')}</span></label><label><input type="radio" name="val" value="partly"><span>${L3('Partly', 'บางส่วน', '少し')}</span></label><label><input type="radio" name="val" value="no"><span>${L3('Did not eat', 'ไม่กิน', '食べなかった')}</span></label></div>` : ''}
        ${k === 'other' ? `<label class="blk"><span>${L3('What happened?', 'เกิดอะไรขึ้น?', '何がありましたか？')}</span><input name="val" required maxlength="80" placeholder="${L3('e.g. Dizzy after standing up', 'เช่น เวียนหัวหลังลุกยืน', '例：立ち上がった後にめまい')}"></label>` : ''}
        <label class="blk"><span>${L3('Note (or use a voice note)', 'หมายเหตุ (หรือใช้บันทึกเสียง)', 'メモ（または音声メモ）')}</span><input name="note" placeholder="${k === 'other' ? L3('Any details (optional)', 'รายละเอียดเพิ่มเติม (ไม่บังคับ)', '詳細（任意）') : L3('e.g. lower back aching, hard to stand up', 'เช่น ปวดหลังส่วนล่าง ลุกยืนลำบาก', '例：腰が痛く、立ち上がりにくい')}"></label><button class="btn pri wide" type="submit">${t('save')}</button></form>`;
    }
    root.innerHTML = `<div class="mbg" data-act="close"></div><div class="mbox" role="dialog" aria-modal="true"><button class="mx" data-act="close" aria-label="${t('close')}">${ic('x')}</button>${body}</div>`;
    root.querySelectorAll('[data-qr]').forEach(makeQr);
  }
  function labelSvg(l) {
    return `<svg viewBox="0 0 160 90" class="lsvg"><rect x="2" y="2" width="156" height="86" rx="8" fill="#fff" stroke="#94a3b8"/><rect x="2" y="2" width="156" height="20" rx="8" fill="#163D36"/><text x="10" y="16" fill="#fff" font-size="10" font-family="sans-serif">Rx · โรงพยาบาล</text><text x="10" y="42" font-size="15" font-weight="700" font-family="sans-serif" fill="#1e293b">${esc(l.name.toUpperCase())}</text><text x="10" y="60" font-size="12" font-family="sans-serif" fill="#334155">${esc(l.str)} TAB</text><text x="10" y="78" font-size="9" font-family="sans-serif" fill="#64748b">ครั้งละ 1 เม็ด · หลังอาหาร</text></svg>`;
  }
  function lineText() {
    const s = S(), sid = H.sid(), c = H.case();
    const al = H.activeAlert(sid);
    if (lang() === 'th') return al ? `${c.short_th}: ${tx(al.title)} (${fT(al.time)}). ${al.events.map((e) => tx(e.text)).join(' ')} ขั้นต่อไป: ${tx(al.action)}` : `${c.short_th} วันนี้ปกติดี ยาเป็นไปตามเวลา`;
    if (lang() === 'ja') return al ? `${c.short}：${tx(al.title)}（${fT(al.time)}）。${al.events.map((e) => tx(e.text)).join(' ')} 次：${tx(al.action)}` : `${c.short}は今日も元気です。薬も予定どおり。`;
    return al ? `${c.short}: ${al.title.en} (${fT(al.time)}). ${al.events.map((e) => e.text.en).join(' ')} Next: ${al.action.en}` : `${c.short} is okay today. Medicines on track.`;
  }
  function fhirBundle(sid) {
    const c = H.CASES[H.keyOf(sid)];
    const obs = S().db.chartevents.filter((x) => x.subject_id === sid && !x.warning).sort((a, b) => b.charttime - a.charttime).slice(0, 4);
    const loinc = { 220045: ['8867-4', 'Heart rate'], 220179: ['8480-6', 'Systolic blood pressure'], 220180: ['8462-4', 'Diastolic blood pressure'], 220277: ['59408-5', 'Oxygen saturation by pulse oximetry'], 220621: ['2339-0', 'Glucose [Mass/volume] in Blood'], 223791: ['72514-3', 'Pain severity - 0-10 verbal numeric rating'] };
    return { resourceType: 'Bundle', type: 'collection', meta: { tag: [{ code: 'SIMULATED' }] }, entry: [
      { resource: { resourceType: 'Patient', id: String(sid), identifier: [{ system: 'https://physionet.org/content/mimiciv/3.1/#subject_id', value: String(sid) }], gender: c.gender === 'M' ? 'male' : 'female' } },
      ...obs.map((o) => { const lg = S().db.home_device_logs.find((l) => l.log_id === o.home_log_id); return { resource: { resourceType: 'Observation', id: 'ce-' + o.row_id, status: 'final', code: { coding: [{ system: 'http://loinc.org', code: loinc[o.itemid][0], display: loinc[o.itemid][1] }, { system: 'mimic-iv:d_items', code: String(o.itemid) }] }, subject: { reference: 'Patient/' + sid }, effectiveDateTime: new Date(o.charttime).toISOString(), valueQuantity: { value: o.valuenum, unit: o.valueuom }, device: { display: lg ? lg.source_tag : '' }, extension: [{ url: 'hdf:verification', valueString: lg ? lg.verification : '' }] } }; }),
      ...H.rx(sid).map((m) => ({ resource: { resourceType: 'MedicationRequest', id: 'rx-' + m.pharmacy_id, status: 'active', intent: 'order', medicationCodeableConcept: { text: `${m.drug} ${m.dose_val_rx} ${m.dose_unit_rx}`, coding: [{ system: 'http://hl7.org/fhir/sid/ndc', code: m.ndc }] }, subject: { reference: 'Patient/' + sid }, dosageInstruction: [{ text: `${m.dose_val_rx} ${m.dose_unit_rx} ${m.route} ${m.frequency} ${m.pc}`.trim() }] } }))
    ] };
  }
  function makeQr(el) {
    const txt = el.getAttribute('data-qr');
    el.innerHTML = '';
    try { if (window.QRCode) { new window.QRCode(el, { text: txt, width: 132, height: 132, colorDark: '#163D36', colorLight: '#ffffff' }); return; } } catch (e) { }
    el.innerHTML = `<div class="qrfb">${ic('qr')}<small>${esc(txt)}</small></div>`;
  }
  function afterRender() {
    document.querySelectorAll('#app [data-qr]').forEach(makeQr);
    const r = document.querySelector('input[type=range][data-out]');
    if (r) { const o = document.getElementById(r.dataset.out); const f = () => { o.textContent = r.value + '/10'; const cb = r.form && r.form.querySelector('[name=painOn]'); if (cb && r.dataset.touched) cb.checked = true; }; r.addEventListener('input', () => { r.dataset.touched = 1; f(); }); }
  }

  // ======================= CHARTS =======================
  const ros = [];
  function drawCharts() {
    ros.forEach((r) => r.disconnect()); ros.length = 0;
    document.querySelectorAll('.fig[data-chart]').forEach((fig) => {
      const draw = () => chart(fig);
      const ro = new ResizeObserver(draw); ro.observe(fig); ros.push(ro);
    });
  }
  function chart(fig) {
    const s = S(), sid = H.sid(), now = H.now();
    const keys = fig.dataset.chart.split(','), days = +fig.dataset.days;
    const W = fig.clientWidth, Hh = fig.clientHeight;
    if (!W) return;
    const from = startOfDay(now) - days * DAY, to = startOfDay(now) + DAY;
    const pad = { l: 40, r: 12, t: 12, b: 26 };
    const isPain = keys[0] === 'pain';
    let series, base = [], th = [];
    if (keys[0] === 'wt') {
      series = [{ k: 'wt', pts: H.weightKg(sid, now).filter((w) => w.t >= from).map((w) => ({ t: w.t, v: w.kg, ver: /Verified/.test(w.src) ? 'verified' : 'unverified', tag: w.src })) }];
      const vals = series[0].pts.map((p) => p.v); if (vals.length) { const m = vals.slice(0, -3).reduce((a, b) => a + b, 0) / Math.max(1, vals.length - 3); base.push({ m, sd: 0.4 }); }
    } else {
      series = keys.map((k) => ({ k, pts: H.series(sid, k, from, now + 1).map((x) => ({ t: x.t, v: x.v, ver: x.log ? x.log.verification : 'self', tag: x.log ? x.log.source_tag : '' })) }));
      keys.forEach((k) => { const b = H.baseline(sid, k); if (b) base.push({ m: b.mean, sd: b.sd }); const tt = H.thresholds(sid)[k]; if (tt && tt.hi && k !== 'dbp') th.push({ v: tt.hi[0], c: '#F59E0B' }, { v: tt.hi[1], c: '#F97316' }); if (tt && tt.lo && tt.lo[1] && (k === 'glu' || k === 'spo2')) th.push({ v: tt.lo[0], c: '#F59E0B' }, { v: tt.lo[1], c: '#F97316' }); });
    }
    const all = [].concat(...series.map((x) => x.pts.map((p) => p.v))).concat(base.map((b) => b.m + b.sd), base.map((b) => b.m - b.sd)).concat(th.map((x) => x.v));
    if (!all.length) { fig.innerHTML = `<p class="muted">—</p>`; return; }
    let lo = Math.min(...all), hi = Math.max(...all);
    if (isPain) { lo = 0; hi = 10; }
    const sp = (hi - lo) || 1; if (!isPain) { lo -= sp * 0.08; hi += sp * 0.08; }
    const X = (tt) => pad.l + ((tt - from) / (to - from)) * (W - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (Hh - pad.t - pad.b);
    const narrow = W < 520;
    let g = '';
    // y grid
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) { const v = lo + ((hi - lo) * i) / ticks; g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pad.l - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${keys[0] === 'wt' ? v.toFixed(1) : Math.round(v)}</text>`; }
    // x labels
    const step = days > 14 ? (narrow ? 10 : 5) : (narrow ? 4 : 2);
    for (let d = 0; d <= days; d += step) { const tt = startOfDay(now) - (days - d) * DAY; g += `<text x="${X(tt + DAY / 2)}" y="${Hh - 8}" class="ax" text-anchor="middle">${d === days ? (L3('Today', 'วันนี้', '今日')) : new Date(tt).getDate() + '/' + (new Date(tt).getMonth() + 1)}</text>`; }
    // baseline band
    base.forEach((b) => { g += `<rect x="${pad.l}" width="${W - pad.l - pad.r}" y="${Y(b.m + b.sd)}" height="${Math.max(2, Y(b.m - b.sd) - Y(b.m + b.sd))}" class="band"/><line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(b.m)}" y2="${Y(b.m)}" class="bl"/>`; });
    th.forEach((x) => { if (x.v > lo && x.v < hi) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(x.v)}" y2="${Y(x.v)}" stroke="${x.c}" class="thl"/>`; });
    // today shade
    g += `<rect x="${X(startOfDay(now))}" y="${pad.t}" width="${X(to) - X(startOfDay(now))}" height="${Hh - pad.t - pad.b}" class="today"/>`;
    series.forEach((se, si) => {
      const col = si === 0 ? '#163D36' : '#6E9A86';
      if (se.pts.length > 1) g += `<polyline points="${se.pts.map((p) => X(p.t).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="1.6" opacity=".55"/>`;
      se.pts.forEach((p) => {
        const isToday = p.t >= startOfDay(now);
        const r = isToday ? 5.5 : 3.2;
        const tip = `<title>${fDT(p.t)} · ${p.v} · ${esc(p.tag)}</title>`;
        if (p.ver === 'verified') g += `<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="${r}" fill="${col}">${tip}</circle>`;
        else if (p.ver === 'unverified') g += `<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="${r}" fill="#fff" stroke="#F97316" stroke-width="2.2">${tip}</circle>`;
        else g += `<rect x="${X(p.t) - r}" y="${Y(p.v) - r}" width="${r * 2}" height="${r * 2}" transform="rotate(45 ${X(p.t)} ${Y(p.v)})" fill="#94a3b8">${tip}</rect>`;
      });
    });
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" role="img" aria-label="${esc(keys.join(' '))} trend">${g}</svg>`;
  }

  // ======================= LINE OFFICIAL ACCOUNT =======================
  const LINE = { st: null, pass: '' };
  function linePayload(al) {
    const c = H.case();
    return { severity: al ? al.severity : 0, title: al ? tx(al.title) : t('allGood'), status: al ? tx(al.familyStatus) : lineText(), action: al ? tx(al.action) : L3('Continue monitoring', 'ติดตามต่อตามปกติ', '経過観察を続ける'), advice: al ? tx(al.advice) : '', patient: `${c.name} · ${c.subject_id}`, time: fDT(al ? al.time : H.now()), lang: lang(), url: location.origin + location.pathname + '#family-home' };
  }
  async function lineSend(al, quiet) {
    if (!LINE.st || !LINE.st.configured) return false;
    try {
      const r = await fetch('/api/line', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-demo-passcode': LINE.pass || '' }, body: JSON.stringify(linePayload(al)) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { toast(r.status === 401 ? L3('Wrong passcode', 'รหัสไม่ถูกต้อง', 'パスコードが違います') : 'LINE: ' + (j.error || r.status), 'bad'); return false; }
      if (!quiet || true) toast(L3('Alert sent from the LINE Official Account', 'ส่งการแจ้งเตือนจาก LINE OA แล้ว', 'LINE公式アカウントから送信しました'));
      return true;
    } catch (e) { toast('LINE: ' + e.message, 'bad'); return false; }
  }
  const ACCOUNTS = { on: false };
  (async () => { try { if (!/^https?:$/.test(location.protocol)) return; const r = await fetch('/api/config', { headers: { accept: 'application/json' } }); if (!r.ok) return; const j = await r.json(); if (j && j.accounts) { ACCOUNTS.on = true; render(); } } catch (e) { } })();
  (async () => { try { if (!/^https?:$/.test(location.protocol)) return; const r = await fetch('/api/line', { headers: { accept: 'application/json' } }); if (!r.ok) return; const j = await r.json(); if (j && typeof j.configured === 'boolean') { LINE.st = j; try { LINE.pass = sessionStorage.getItem('hdf-line-pass') || ''; } catch (e) { } } } catch (e) { } })();
  // auto-send: only from the tab where the alert was raised
  function lineAuto() {
    const s = S();
    if (!s.prefs.lineAuto || !LINE.st || !LINE.st.configured) return;
    s.lineSent = s.lineSent || [];
    s.db.alerts.filter((a) => a.status === 'active' && a.severity >= 2 && !s.lineSent.includes(a.alert_id)).forEach((a) => {
      s.lineSent.push(a.alert_id);
      if (a.subject_id === H.sid()) lineSend(a, true);
    });
  }

  // ======================= TOAST =======================
  function toast(msg, kind) { UI.toast = { msg, kind: kind || 'ok', id: Date.now() }; renderToast(); const id = UI.toast.id; setTimeout(() => { if (UI.toast && UI.toast.id === id) { UI.toast = null; renderToast(); } }, 3800); }
  function renderToast() { const el = document.getElementById('toast'); el.innerHTML = UI.toast ? `<div class="toast ${UI.toast.kind}">${ic(UI.toast.kind === 'ok' ? 'check' : 'alert')}<span>${esc(UI.toast.msg)}</span></div>` : ''; }

  // ======================= ACTIONS =======================
  let sosTimer = null;
  const A = {
    role: (el) => { const r = el.dataset.v; S().role = r; H.commit(true); go(HOME[r]); },
    enter: (el) => A.role(el),
    case: (el) => { S().caseKey = el.dataset.v; UI.lastResult = null; H.commit(); },
    'line-send': () => { const pe = document.getElementById('linepass'); if (pe) { LINE.pass = pe.value; try { sessionStorage.setItem('hdf-line-pass', pe.value); } catch (e) { } } lineSend(H.activeAlert(H.sid())); },
    cbtoggle: () => { UI.cbOpen = !UI.cbOpen; render(); },
    lang: (el) => { S().lang = el.dataset.v || 'en'; H.commit(); },
    tick: () => { H.setNow(H.now() + 15 * MIN); H.commit(); },
    reset: () => { UI.lastResult = null; UI.modal = null; H.reset(); toast(L3('Demo data reset', 'รีเซ็ตข้อมูลจำลองแล้ว', 'デモデータをリセットしました')); },
    simulate: () => {
      const s = S(); UI.cbOpen = false;
      H.simulate(s.caseKey);
      if (s.caseKey === 'soe' && s.trace) { const st = s.trace.stages.find((x) => x.k === 'act'); const al = H.activeAlert(H.sid()); if (st && al) { st.sev = al.severity; st.d = { en: 'Multi-signal rule: ' + al.signals.join(' + ') + ' → Act. Primary contact + hospital nurse inbox notified.', th: 'กฎหลายสัญญาณ: ' + al.signals.join(' + ') + ' → ต้องทำ แจ้งผู้ติดต่อหลักและพยาบาล' }; } }
      H.commit(); toast(tx(H.EVENTS[s.caseKey].label), 'warn');
      if (!s.role) go(HOME.patient);
    },
    pview: (el) => { S().prefs.patientView = el.dataset.v; H.commit(); },
    why: (el) => { UI.modal = { kind: 'why', id: el.dataset.v ? +el.dataset.v : null }; renderModal(); },
    trace: () => { UI.modal = { kind: 'trace' }; renderModal(); },
    close: () => { if (sosTimer) { clearInterval(sosTimer); sosTimer = null; } UI.modal = null; renderModal(); },
    retest: () => { UI.modal = { kind: 'retest' }; renderModal(); },
    take: (el) => {
      const sid = H.sid(); const rx = H.rx(sid).find((m) => m.drug === el.dataset.drug); const st = +el.dataset.st;
      const al = H.activeAlert(sid);
      const when = al && al.dueDrug === rx.drug && !al.medTaken ? Math.max(H.now(), al.time + 20 * MIN) : H.now();
      const r = H.give(sid, rx, st, { by: H.viewer(), witnessed: false, time: when, note: al && al.dueDrug === rx.drug ? 'Taken early per flare-up plan' : '' });
      if (r.dup) { toast((L3('Already taken at ', 'กินไปแล้วเวลา ', '服用済み：')) + fT(r.dup.charttime) + (L3(' — do not double the dose', ' — ห้ามกินซ้ำ', ' — 二重に飲まないで')), 'warn'); return; }
      H.commit(); toast(`${rx.drug} ${L3('logged to emar · family & doctor views updated', 'บันทึกใน emar แล้ว · ครอบครัวและแพทย์เห็นแล้ว', 'emarに記録・家族と医師の画面に反映済み')}`);
    },
    'req-ans': (el) => { H.answerRequest(+el.dataset.v, el.dataset.a === '1', H.viewer() || 'u_peam'); H.commit(); toast(el.dataset.a === '1' ? (L3('Access granted', 'อนุญาตแล้ว', 'アクセスを許可しました')) : (L3('Request declined', 'ปฏิเสธแล้ว', 'リクエストを拒否しました'))); },
    sos: () => {
      UI.modal = { kind: 'sos', left: 5 }; renderModal();
      sosTimer = setInterval(() => { if (!UI.modal || UI.modal.kind !== 'sos') { clearInterval(sosTimer); sosTimer = null; return; } UI.modal.left--; if (UI.modal.left <= 0) { A['sos-now'](); } else renderModal(); }, 1000);
    },
    'sos-now': () => { if (sosTimer) { clearInterval(sosTimer); sosTimer = null; } UI.modal = null; H.sos(S().caseKey, H.viewer()); H.commit(); toast(t('helpSent'), 'bad'); },
    'cancel-sos': () => { H.cancelSos(H.sid(), H.viewer()); H.commit(); },
    sync: () => { const sid = H.sid(); const b = H.baseline(sid, 'hr'); const v = Math.round(b.mean + (Math.random() - 0.5) * 6); const r = H.ingest({ readings: [{ key: 'hr', val: v, src: 'watch', by: H.viewer() }] }); UI.lastResult = Object.assign({ ck: S().caseKey, time: H.now() }, r); H.commit(); },
    'dismiss-result': () => { UI.lastResult = null; render(); },
    voice: () => {
      if (UI.voice && UI.voice.rec) return;
      UI.voice = { rec: true, sec: 0 }; render();
      const iv = setInterval(() => { if (!UI.voice) { clearInterval(iv); return; } UI.voice.sec++; if (UI.voice.sec >= 3) { clearInterval(iv); const sample = { peam: ['Pain is worse after the long drive, mostly left side, no numbness.', 'ปวดมากขึ้นหลังขับรถนาน ปวดด้านซ้าย ไม่มีชา', '長時間の運転後に痛みが悪化、主に左側、しびれなし。'], boonmee: ['Grandma felt shaky before breakfast and skipped dinner last night.', 'คุณยายใจสั่นก่อนอาหารเช้า เมื่อคืนไม่ได้กินข้าวเย็น', 'おばあちゃんは朝食前に震えがあり、昨夜は夕食を抜いた。'], soe: ['Mum was restless tonight and says her lower back hurts.', 'แม่กระสับกระส่ายคืนนี้ บอกว่าปวดหลังส่วนล่าง', '母は今夜落ち着きがなく、腰が痛いと言っている。'] }[S().caseKey]; UI.voice = { rec: false, text: sample[LI()] }; } render(); }, 1000);
    },
    'voice-save': () => { const tx2 = (document.getElementById('vtext') || {}).value || ''; S().db.care_logs.push({ id: H.nextId(), subject_id: H.sid(), time: H.now(), kind: 'voice', by: H.viewer(), note: { en: tx2, th: tx2 } }); UI.voice = null; H.commit(); toast(L3('Voice note added to the timeline', 'บันทึกเสียงลงไทม์ไลน์แล้ว', '音声メモをタイムラインに追加しました')); },
    ocr: () => { UI.ocr = {}; UI.modal = { kind: 'ocr' }; renderModal(); },
    'ocr-go': (el) => {
      const l = Object.assign({ conf: 92 + Math.floor(Math.random() * 7) }, UI.ocrLabels[+el.dataset.v]);
      UI.ocr = { state: 'scanning', label: l, p: 0 }; renderModal();
      const iv = setInterval(() => { if (!UI.ocr || UI.ocr.state !== 'scanning') { clearInterval(iv); return; } UI.ocr.p = Math.min(100, UI.ocr.p + 20); if (UI.ocr.p >= 100) { clearInterval(iv); UI.ocr.state = 'done'; } renderModal(); }, 220);
    },
    'ocr-take': (el) => { UI.modal = null; A.take({ dataset: { drug: el.dataset.drug, st: (H.dueDoses(H.sid()).find((d) => d.rx.drug === el.dataset.drug && !d.given) || {}).st || 0 } }); renderModal(); },
    'ocr-add': () => { const l = UI.ocr.label; const sid = H.sid(); const i = H.rx(sid).length; S().db.prescriptions.push({ subject_id: sid, hadm_id: null, pharmacy_id: sid * 10 + 50 + i, poe_id: null, starttime: H.now(), stoptime: null, drug_type: 'MAIN', drug: l.name, dose_val_rx: l.str.split(' ')[0], dose_unit_rx: l.str.split(' ')[1], form_rx: 'TAB', route: 'PO', frequency: 'PRN', pc: '', prn: true, slots: [], supply_remaining: 10, icons: ['prn'], plain: { en: 'Patient-reported via label scan · awaiting doctor confirmation', th: 'ผู้ป่วยรายงานจากการสแกน · รอแพทย์ยืนยัน', ja: 'ラベルスキャンで患者申告・医師の確認待ち' }, source: 'Patient-reported (OCR) [Unverified]', gsn: '—', ndc: '—', doses_per_24_hrs: null }); S().db.encounters.push({ enc_id: H.nextId(), subject_id: sid, time: H.now(), kind: 'medchange', text: { en: `Patient added ${l.name} ${l.str} via label scan (unverified)`, th: `ผู้ป่วยเพิ่ม ${l.name} ${l.str} จากการสแกน (ยังไม่ยืนยัน)`, ja: `患者がラベルスキャンで${l.name} ${l.str}を追加（未確認）` }, place: 'Home' }); UI.modal = null; H.commit(); toast(L3('Added — awaiting doctor confirmation', 'เพิ่มแล้ว รอแพทย์ยืนยัน', '追加しました — 医師の確認待ち')); },
    refill: (el) => { const sid = H.sid(); S().db.encounters.push({ enc_id: H.nextId(), subject_id: sid, time: H.now(), kind: 'medchange', text: { en: `Refill requested: ${el.dataset.drug}`, th: `ขอเติมยา: ${el.dataset.drug}`, ja: `補充依頼：${el.dataset.drug}` }, place: nm(H.viewer()) }); const rx = H.rx(sid).find((m) => m.drug === el.dataset.drug); if (rx) rx.supply_remaining += rx.slots.length ? rx.slots.length * 30 : 30; H.commit(); toast(L3('Refill request sent to pharmacy (simulated: 30-day supply added)', 'ส่งคำขอเติมยาไปที่ห้องยาแล้ว (จำลอง: เติม 30 วัน)', '薬局に補充を依頼しました（模擬：30日分を追加）')); },
    primary: (el) => { const a = S().db.care_team_access.find((x) => x.access_id === +el.dataset.v); S().db.care_team_access.filter((x) => x.subject_id === a.subject_id).forEach((x) => (x.primary_contact = false)); a.primary_contact = true; H.audit(a.subject_id, H.viewer(), 'Primary contact set to ' + H.person(a.viewer_id).name, 'govern'); H.commit(); },
    revoke: (el) => { H.revoke(+el.dataset.v, H.viewer()); H.commit(); toast(L3('Access removed', 'ยกเลิกสิทธิ์แล้ว', 'アクセスを削除しました')); },
    pass: () => { H.makePass(H.sid(), H.viewer()); H.commit(); },
    'kill-pass': (el) => { const p = S().db.passes.find((x) => x.token === el.dataset.v); if (p) { p.status = 'revoked'; S().db.care_team_access.filter((a) => a.via === 'pass' && a.subject_id === p.subject_id && a.status === 'active').forEach((a) => (a.status = 'revoked')); H.audit(p.subject_id, H.viewer(), 'Revoked clinic pass', 'revoke'); } H.commit(); },
    copy: (el) => { let v = el.dataset.v; if (v === '__line') v = document.getElementById('linetxt').value; if (v === '__fhir') v = JSON.stringify(fhirBundle(H.sid()), null, 2); try { navigator.clipboard.writeText(v).then(() => toast(t('copied')), () => toast(v, 'warn')); } catch (e) { toast(v, 'warn'); } },
    'copy-db': () => { const v = JSON.stringify(S().db); try { navigator.clipboard.writeText(v).then(() => toast(t('copied') + ' · ' + Math.round(v.length / 1024) + ' KB'), () => toast('Clipboard blocked', 'warn')); } catch (e) { toast('Clipboard blocked', 'warn'); } },
    'audit-all': (el) => { UI.auditAll = el.dataset.v === '1'; render(); },
    numview: (el) => {
      const want = el.dataset.v === '1';
      if (want && !H.canSeeNumbers(H.viewer())) { A['req-tech'](); return; }
      S().prefs.numbersView = want; if (want) H.audit(H.sid(), H.viewer(), 'Technical numbers view'); H.commit();
    },
    'req-tech': () => { H.requestAccess(H.sid(), H.viewer(), 'technical', { en: 'to see exact numbers', th: 'เพื่อดูตัวเลขละเอียด', ja: '正確な数値を見るため' }); H.commit(); toast(L3('Request sent to the patient', 'ส่งคำขอไปที่ผู้ป่วยแล้ว', '患者にリクエストを送りました')); },
    call: () => { UI.modal = { kind: 'call' }; renderModal(); },
    line: () => { UI.modal = { kind: 'line' }; renderModal(); },
    escalate: () => { UI.modal = { kind: 'escalate' }; renderModal(); },
    'escalate-send': () => { const n = (document.getElementById('escnote') || {}).value; H.escalate(H.sid(), H.viewer(), n); UI.modal = null; H.commit(); toast(L3('Structured summary sent to the hospital', 'ส่งสรุปให้โรงพยาบาลแล้ว', '病院に構造化サマリーを送りました')); },
    qlog: (el) => { UI.modal = { kind: 'qlog', v: el.dataset.v }; renderModal(); },
    'clin-req': () => { H.requestAccess(H.sid(), H.viewer(), 'full', { en: "before today's visit", th: 'ก่อนการตรวจวันนี้', ja: '本日の受診前に' }); H.commit(); toast(L3('Access request sent to the patient', 'ส่งคำขอไปที่ผู้ป่วยแล้ว', '患者にアクセス依頼を送りました')); },
    fhir: () => { UI.modal = { kind: 'fhir' }; renderModal(); },
    ack: (el) => { const e = S().db.escalations.find((x) => x.id === +el.dataset.v); if (e) { e.status = 'ack'; e.ackBy = H.viewer(); const al = S().db.alerts.find((a) => a.alert_id === e.alert_id); if (al) al.events.push({ t: H.now(), text: { en: `${nm(H.viewer())} acknowledged the summary.`, th: `${nm(H.viewer())} รับทราบสรุปแล้ว`, ja: `${nm(H.viewer())}がサマリーを確認しました。` } }); } H.commit(); },
    tdays: (el) => { S().prefs.trendDays = +el.dataset.v; H.commit(); },
    hfilter: (el) => { UI.histFilter = el.dataset.v; render(); },
    media: (el) => { const id = +el.dataset.v; UI.modal = { kind: 'media', id }; if (S().role !== 'patient') { H.audit(H.sid(), H.viewer(), 'Media #' + id); H.commit(true); } renderModal(); },
    rawsrc: (el) => {
      const tb = el.dataset.t; const ids = el.dataset.ids ? el.dataset.ids.split(',').filter(Boolean).map(Number) : []; const sid = H.sid();
      const pk = { chartevents: 'row_id', encounters: 'enc_id', care_logs: 'id', checkins: 'id' }[tb];
      let rows = S().db[tb].filter((r) => r.subject_id === sid);
      if (ids.length && pk) rows = rows.filter((r) => ids.includes(r[pk]));
      else rows = rows.slice().sort((a, b) => (b.charttime || b.chartdate || b.scheduletime || 0) - (a.charttime || a.chartdate || a.scheduletime || 0)).slice(0, 12);
      if (tb === 'chartevents') rows = rows.map((r) => Object.assign({}, r, { _home_device_log: S().db.home_device_logs.find((l) => l.log_id === r.home_log_id) }));
      UI.modal = { kind: 'raw', table: tb, rows }; H.audit(sid, H.viewer(), 'Raw source: ' + tb); H.commit(true); renderModal();
    },
    src: (el) => { const x = UI.tl && UI.tl[+el.dataset.tl]; if (x && x.src) { UI.modal = { kind: 'raw', table: x.src.table, rows: [x.src.row] }; renderModal(); } },
    table: (el) => { UI.table = el.dataset.v; render(); }
  };

  // forms
  const F = {
    manual: (f) => {
      const fd = new FormData(f), s = S();
      const by = H.viewer();
      const rd = [];
      const num = (n) => { const v = fd.get(n); return v === '' || v == null ? null : +v; };
      const sbp = num('sbp'), dbp = num('dbp');
      const bpsrc = fd.get('bpsrc');
      if (sbp != null) rd.push({ key: 'sbp', val: sbp, src: bpsrc, by });
      if (dbp != null) rd.push({ key: 'dbp', val: dbp, src: bpsrc, by });
      if (num('spo2') != null) rd.push({ key: 'spo2', val: num('spo2'), src: 'oxi', by });
      if (num('glu') != null) rd.push({ key: 'glu', val: num('glu'), src: 'gluco', by, tags: fd.get('fasting') ? ['Fasting Morning Tag'] : [] });
      if (fd.get('painOn')) rd.push({ key: 'pain', val: +fd.get('pain'), src: 'self', by });
      if (!rd.length) { toast(L3('Enter at least one reading', 'กรอกอย่างน้อย 1 ค่า', '少なくとも1つの値を入力してください'), 'warn'); return; }
      const al = H.activeAlert(H.sid());
      const r = H.ingest({ readings: rd, retest: !!(al && al.retestAt && H.now() >= al.retestAt - 10 * MIN) });
      UI.lastResult = Object.assign({ ck: s.caseKey, time: H.now() }, r);
      H.commit(); window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    checkin: (f) => {
      const fd = new FormData(f), sid = H.sid();
      const rf = { numbness: !!fd.get('rf_numbness'), bladder: !!fd.get('rf_bladder'), weakness: !!fd.get('rf_weakness'), fever: !!fd.get('rf_fever') };
      S().db.checkins.push({ id: H.nextId(), subject_id: sid, time: H.now(), nightPain: fd.get('night') === 'yes', walk: fd.get('walk'), redflags: rf });
      const any = Object.keys(rf).filter((k) => rf[k]);
      if (any.length) {
        H.raise(sid, { kind: 'redflag', severity: rf.numbness || rf.bladder ? 3 : 2, time: H.now(), ladder: 5, retestAt: null, title: { en: 'Red-flag symptom reported', th: 'มีอาการสัญญาณอันตราย', ja: 'レッドフラッグ症状の報告' }, msg: { en: 'You reported: ' + any.join(', ') + '. This needs a doctor today.', th: 'คุณรายงาน: ' + any.join(', ') + ' ควรพบแพทย์วันนี้' }, familyStatus: { en: H.case().short + ' reported a red-flag back symptom: ' + any.join(', ') + '.', th: H.case().short_th + ' รายงานอาการอันตราย: ' + any.join(', ') }, action: rf.numbness || rf.bladder ? { en: 'Go to the nearest emergency department now (1669).', th: 'ไปห้องฉุกเฉินใกล้ที่สุดทันที (1669)', ja: '今すぐ最寄りの救急外来へ（1669）。' } : { en: 'Book a same-day doctor visit.', th: 'นัดพบแพทย์ภายในวันนี้', ja: '当日中に受診を予約してください。' }, advice: { en: 'Do not drive yourself; ask someone to go with you.', th: 'อย่าขับรถเอง ให้มีคนไปด้วย', ja: '自分で運転せず、誰かに付き添ってもらって。' }, eval: { sev: 3, items: [] } });
      }
      H.commit(); toast(any.length ? (L3('Saved — red flag raised', 'บันทึกแล้ว — มีสัญญาณอันตราย', '保存しました — レッドフラッグ発生')) : (L3('Check-in saved', 'บันทึกเช็กอินแล้ว', 'チェックインを保存しました')), any.length ? 'bad' : 'ok');
    },
    retest: (f) => {
      const fd = new FormData(f), al = H.activeAlert(H.sid());
      const rd = [];
      ['pain', 'hr', 'sbp', 'dbp', 'spo2', 'glu'].forEach((k) => { const v = fd.get(k); if (v !== null && v !== '') rd.push({ key: k, val: +v, src: k === 'pain' ? 'self' : k === 'glu' ? 'gluco' : k === 'hr' && H.case().wearable ? 'watch' : k === 'spo2' ? 'oxi' : (fd.get('src') || 'cuffHome'), by: H.viewer() }); });
      const time = al && al.retestAt ? Math.max(al.retestAt, H.now()) : H.now();
      const r = H.ingest({ readings: rd, time, retest: true });
      UI.modal = null; UI.lastResult = Object.assign({ ck: S().caseKey, time }, r);
      H.commit(); toast(r.alert && r.alert.status === 'resolved' ? (L3('Back to usual range — event handled', 'กลับสู่ปกติ — ปิดเหตุการณ์', 'いつもの範囲に戻りました — 対応完了')) : (L3('Still above usual range', 'ยังผิดปกติ', 'まだいつもより高めです')), r.alert && r.alert.status === 'resolved' ? 'ok' : 'warn');
    },
    addmember: (f) => { const fd = new FormData(f); if (!fd.get('who')) return; H.grant(H.sid(), fd.get('who'), fd.get('lvl'), 0, H.viewer(), 'patient'); H.commit(); toast(L3('Added to care team', 'เพิ่มในทีมดูแลแล้ว', 'ケアチームに追加しました')); },
    witness: (f, sub) => {
      const fd = new FormData(f);
      const ev = sub ? sub.value : 'Administered';
      const sid = H.sid(); const rx = H.rx(sid).find((m) => m.drug === f.dataset.drug);
      if (ev === 'Administered' && !fd.get('saw')) { toast(L3('Tick "I saw them swallow" first', 'กรุณายืนยันว่าเห็นกลืนยา', '先に「飲み込むのを見た」にチェックしてください'), 'warn'); return; }
      const r = H.give(sid, rx, +f.dataset.st, { by: H.viewer(), witnessed: ev === 'Administered', event: ev === 'Administered' ? 'Administered' : 'Not Given', note: ev === 'Refused' ? 'Refused' : ev === 'Hidden' ? 'Found hidden under bedding' : '' });
      if (r.dup) { toast((L3('Already given at ', 'ให้ไปแล้วเวลา ', '投与済み：')) + fT(r.dup.charttime) + ' · ' + nm(r.dup.entered_by) + (L3(' — do not give again', ' — ห้ามให้ซ้ำ', ' — 再投与しないで')), 'bad'); return; }
      H.commit(); toast(ev === 'Administered' ? (L3('Witnessed dose recorded', 'บันทึกการให้ยา (เห็นกลืน)', '服用確認を記録しました')) : (L3('Recorded as not given', 'บันทึกว่าไม่ได้กินยา', '未服用として記録しました')), ev === 'Administered' ? 'ok' : 'warn');
    },
    qlog: (f) => {
      const fd = new FormData(f), sid = H.sid(); const k = f.dataset.k; const note = fd.get('note') || '';
      S().db.care_logs.push({ id: H.nextId(), subject_id: sid, time: H.now(), kind: k, value: String(fd.get('val') || '').trim().slice(0, 80) || null, by: H.viewer(), note: { en: note, th: note, ja: note } });
      if (k === 'other' && !S().db.care_logs[S().db.care_logs.length - 1].value) { S().db.care_logs.pop(); toast(L3('Type what happened first', 'กรุณาพิมพ์สิ่งที่เกิดขึ้น', '内容を入力してください'), 'bad'); return; }
      const al = H.multiSignal(sid);
      UI.modal = null; H.commit();
      toast(al ? (L3('Multi-signal alert raised', 'เกิดการแจ้งเตือนหลายสัญญาณ', '複数シグナルのアラートが発生しました')) : (L3('Logged', 'บันทึกแล้ว', '記録しました')), al ? 'warn' : 'ok');
    },
    redeem: (f) => { const r = H.redeemPass(new FormData(f).get('tok'), H.viewer()); if (!r.ok) { toast(r.why === 'expired' ? 'Pass expired' : (L3('Pass not valid', 'บัตรผ่านไม่ถูกต้อง', 'パスが無効です')), 'bad'); return; } H.commit(); toast(L3('Read-only access until the pass expires', 'เข้าถึงแบบอ่านอย่างเดียว 24 ชม.', 'パスの有効期限まで閲覧のみ可能')); },
    thresholds: (f) => {
      const fd = new FormData(f), sid = H.sid(); const th = H.thresholds(sid);
      for (const [k, v] of fd.entries()) { const [m, d, i] = k.split('.'); if (th[m] && th[m][d]) th[m][d][+i] = +v; }
      th.set_by = H.person(H.viewer()).name; th.set_at = H.now();
      S().db.encounters.push({ enc_id: H.nextId(), subject_id: sid, time: H.now(), kind: 'medchange', text: { en: `Alert thresholds updated by ${nm(H.viewer())}`, th: `ปรับเกณฑ์แจ้งเตือนโดย ${nm(H.viewer())}`, ja: `${nm(H.viewer())}がアラート閾値を更新` }, place: 'Clinician' });
      H.audit(sid, H.viewer(), 'Thresholds updated', 'edit'); H.commit(); toast(L3('Thresholds saved — applied to the next reading', 'บันทึกเกณฑ์แล้ว', '閾値を保存しました — 次の測定値から適用'));
    }
  };
  // change handlers
  const C = {
    case: (el) => { S().caseKey = el.value; UI.lastResult = null; H.commit(); },
    'persona-family': (el) => { S().persona.family[S().caseKey] = el.value; H.commit(); },
    'persona-clin': (el) => { S().persona.clinician = el.value; H.commit(); },
    'line-auto': (el) => { S().prefs.lineAuto = el.checked; if (el.checked) { S().lineSent = S().db.alerts.filter((a) => a.status === 'active').map((a) => a.alert_id); } H.commit(true); },
    large: (el) => { S().prefs.largeText = el.checked; H.commit(); },
    digest: (el) => { S().prefs.digest = el.checked; H.commit(); },
    level: (el) => { const a = S().db.care_team_access.find((x) => x.access_id === +el.dataset.v); if (!a) return; const old = a.access_level; a.access_level = el.value; H.audit(a.subject_id, H.viewer(), `Changed ${H.person(a.viewer_id).name} from ${old} to ${el.value}`, 'govern'); H.commit(); },
    upload: (el) => {
      const file = el.files && el.files[0]; if (!file) return;
      const rd = new FileReader();
      rd.onload = () => { downscale(rd.result, (src) => { S().db.media.push({ id: H.nextId(), subject_id: H.sid(), time: H.now(), by: H.viewer(), kind: 'upload', title: { en: file.name, th: file.name }, src }); H.audit(H.sid(), H.viewer(), 'Uploaded media', 'upload'); H.commit(); toast(L3('Uploaded to the secure inbox', 'อัปโหลดแล้ว', '安全な受信箱にアップロードしました')); }); };
      rd.readAsDataURL(file);
    },
    'ocr-file': (el) => { if (el.files && el.files[0]) A['ocr-go']({ dataset: { v: 0 } }); }
  };
  function downscale(url, cb) { const img = new Image(); img.onload = () => { const k = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); try { cb(c.toDataURL('image/jpeg', 0.72)); } catch (e) { cb(url); } }; img.onerror = () => cb(url); img.src = url; }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = A[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const fn = F[f.dataset.form];
    if (fn) fn(f, e.submitter);
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-ch]'); if (el && C[el.dataset.ch]) C[el.dataset.ch](el); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && UI.modal) A.close(); });
  window.addEventListener('hashchange', () => { UI.modal = null; render(); window.scrollTo(0, 0); });
  H.on((src) => { if (src === 'local') lineAuto(); render(); });
  render();
  // keep countdowns fresh
  setInterval(() => { if (/sharing|clinician/.test(route()) && !UI.modal && !document.activeElement.matches('input,select,textarea')) render(); }, 30000);
})();
