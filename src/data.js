/* The Health Data Flow — seed database.
   Table and column names follow PhysioNet MIMIC-IV v3.1 (hosp + icu modules).
   ALL VALUES ARE SYNTHETIC. Real MIMIC-IV data is credentialed (PhysioNet DUA) and is never embedded here.
   Home-care + governance tables (home_device_logs, care_team_access, audit_view_logs, ...) are project extensions. */
(function () {
  'use strict';
  const H = (window.H = window.H || {});

  // ---- deterministic PRNG so every reset gives the same synthetic data ----
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // ---- MIMIC-IV d_items subset used by the app ----
  H.ITEMS = {
    220045: { key: 'hr', label: 'Heart Rate', abbr: 'HR', unit: 'bpm', category: 'Routine Vital Signs', linksto: 'chartevents' },
    220179: { key: 'sbp', label: 'Non Invasive Blood Pressure systolic', abbr: 'NBPs', unit: 'mmHg', category: 'Routine Vital Signs', linksto: 'chartevents' },
    220180: { key: 'dbp', label: 'Non Invasive Blood Pressure diastolic', abbr: 'NBPd', unit: 'mmHg', category: 'Routine Vital Signs', linksto: 'chartevents' },
    220277: { key: 'spo2', label: 'O2 saturation pulseoxymetry', abbr: 'SpO2', unit: '%', category: 'Respiratory', linksto: 'chartevents' },
    220621: { key: 'glu', label: 'Glucose (serum)', abbr: 'Glucose', unit: 'mg/dL', category: 'Labs', linksto: 'chartevents' },
    223791: { key: 'pain', label: 'Pain Level', abbr: 'Pain', unit: '/10', category: 'Pain/Sedation', linksto: 'chartevents' }
  };
  H.LAB_ITEMS = { 50931: { label: 'Glucose', fluid: 'Blood', category: 'Chemistry', unit: 'mg/dL' } };
  H.KEY2ITEM = { hr: 220045, sbp: 220179, dbp: 220180, spo2: 220277, glu: 220621, pain: 223791 };

  const SOURCE = {
    watch: { tag: 'Smartwatch - Auto [Device Verified]', ver: 'verified', device: 'Smartwatch (auto-sync)' },
    cuffHome: { tag: 'Home BP Cuff - Validated [Device Verified]', ver: 'verified', device: 'Home upper-arm BP cuff (validated)' },
    cuffPharm: { tag: 'Manual - Pharmacy Cuff [Unverified - Re-check]', ver: 'unverified', device: 'Pharmacy BP cuff (manual entry)' },
    gluco: { tag: 'Thai FDA / อย. Approved Glucometer', ver: 'verified', device: 'Glucometer (Thai FDA approved)' },
    oxi: { tag: 'Finger Pulse Oximeter - Consumer [Not for Diagnosis]', ver: 'consumer', device: 'Finger pulse oximeter (consumer)' },
    self: { tag: 'Self-reported (Patient)', ver: 'self', device: 'Patient self-report' },
    carer: { tag: 'Caregiver-entered (Manual)', ver: 'unverified', device: 'Caregiver manual entry' },
    scale: { tag: 'Bathroom Scale - Manual', ver: 'unverified', device: 'Bathroom scale' }
  };
  H.SOURCE = SOURCE;

  // simple SVG "photos" for the seeded media inbox
  function svgUri(body, bg) {
    const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${bg}"/>${body}</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  const MEDIA_SVG = {
    pill: svgUri('<rect x="60" y="60" width="280" height="180" rx="14" fill="#f8fafc" stroke="#94a3b8" stroke-width="3"/>' +
      [0, 1, 2, 3].map(c => [0, 1].map(r => `<ellipse cx="${110 + c * 60}" cy="${115 + r * 70}" rx="20" ry="13" fill="${r ? '#fde68a' : '#e2e8f0'}" stroke="#64748b"/>`).join('')).join('') +
      '<text x="200" y="50" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#334155">METFORMIN 500 MG · AMLODIPINE 5 MG</text>', '#cbd5e1'),
    wound: svgUri('<ellipse cx="200" cy="170" rx="150" ry="95" fill="#e8b796"/><path d="M150 160 q50 -18 105 6" stroke="#b45346" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M150 160 q50 -18 105 6" stroke="#f3c6b6" stroke-width="3" fill="none"/><rect x="20" y="18" width="150" height="34" rx="6" fill="#fff"/><text x="30" y="41" font-family="sans-serif" font-size="16" fill="#334155">L shin · 3 cm</text>', '#a3b8a8'),
    referral: svgUri('<rect x="70" y="24" width="260" height="252" fill="#fff" stroke="#94a3b8"/><text x="90" y="58" font-family="sans-serif" font-size="16" font-weight="bold" fill="#0f4c5c">REFERRAL LETTER</text>' +
      [80, 100, 120, 140, 170, 190, 210, 230].map((y, i) => `<rect x="90" y="${y}" width="${i % 3 === 2 ? 140 : 220}" height="8" fill="#cbd5e1"/>`).join('') + '<circle cx="280" cy="250" r="16" fill="none" stroke="#ef4444" stroke-width="3"/>', '#e2e8f0'),
    xray: svgUri('<rect x="130" y="20" width="140" height="260" rx="10" fill="#111827"/>' + [0, 1, 2, 3, 4].map(i => `<rect x="165" y="${40 + i * 48}" width="70" height="36" rx="10" fill="#d1d5db" opacity="${0.55 + i * 0.08}"/>`).join(''), '#030712')
  };

  // ---- case definitions ----
  const CASES = {
    peam: {
      subject_id: 10014354, gender: 'M', anchor_age: 50, anchor_year: 2026, anchor_year_group: '2023 - 2025', dod: null,
      name: 'Peam Kanjanaprapun', short: 'Peam', name_th: 'พีม กาญจนประพันธ์', short_th: 'พีม', pron: 'he',
      height_cm: 174, location: 'Bangkok · traveling (Chiang Mai)',
      chief: { en: 'Chronic low back pain, recurring flare-ups while traveling', th: 'ปวดหลังส่วนล่างเรื้อรัง กำเริบซ้ำขณะเดินทาง', ja: '慢性腰痛、出張中に繰り返す再燃', duration: { en: '3 years', th: '3 ปี', ja: '3年' } },
      allergies: [{ agent: 'Ibuprofen', reaction: { en: 'Gastric pain (intolerance)', th: 'ปวดกระเพาะ (แพ้แบบไม่รุนแรง)', ja: '胃痛（不耐性）' }, severity: 'mild' }],
      firstTreatment: { en: 'Diclofenac IM injection at Phuket clinic; physiotherapy referral', th: 'ฉีด Diclofenac ที่คลินิกภูเก็ต; ส่งต่อกายภาพบำบัด', ja: 'プーケットのクリニックでジクロフェナク筋注、理学療法へ紹介' },
      wearable: true
    },
    boonmee: {
      subject_id: 10028912, gender: 'F', anchor_age: 84, anchor_year: 2026, anchor_year_group: '2023 - 2025', dod: null,
      name: 'Grandma Boonmee', short: 'Grandma Boonmee', name_th: 'คุณยายบุญมี', short_th: 'คุณยายบุญมี', pron: 'she',
      height_cm: 152, location: 'Nonthaburi · lives with family',
      chief: { en: 'Type 2 diabetes with hypertension; recurrent morning low sugar', th: 'เบาหวานชนิดที่ 2 ร่วมกับความดันสูง; น้ำตาลต่ำตอนเช้าซ้ำ', ja: '2型糖尿病と高血圧、朝の低血糖を繰り返す', duration: { en: '12 years', th: '12 ปี', ja: '12年' } },
      allergies: [{ agent: 'Sulfonamides', reaction: { en: 'Rash', th: 'ผื่น', ja: '発疹' }, severity: 'moderate' }],
      firstTreatment: { en: 'IV dextrose 50% at ED (Aug 2025 hypoglycaemia); Glipizide stopped', th: 'ให้ Dextrose 50% ทางหลอดเลือดที่ห้องฉุกเฉิน (ส.ค. 2025); หยุด Glipizide', ja: '救急外来でブドウ糖50%静注（2025年8月 低血糖）、グリピジド中止' },
      wearable: false
    },
    soe: {
      subject_id: 10039104, gender: 'F', anchor_age: 85, anchor_year: 2026, anchor_year_group: '2023 - 2025', dod: null,
      name: "Mother of P'Soe", short: "P'Soe's mother", name_th: "คุณแม่ของ P'Soe", short_th: "คุณแม่ของ P'Soe", pron: 'she',
      height_cm: 150, location: 'Bangkok · lives with daughter',
      chief: { en: 'Moderate dementia with heart disease; falls and night wandering', th: 'สมองเสื่อมระดับปานกลางร่วมกับโรคหัวใจ; หกล้มและเดินออกนอกบ้านตอนกลางคืน', ja: '中等度の認知症と心疾患、転倒と夜間徘徊', duration: { en: '4 years', th: '4 ปี', ja: '4年' } },
      allergies: [{ agent: 'Penicillin', reaction: { en: 'Hives', th: 'ลมพิษ', ja: 'じんましん' }, severity: 'moderate' }],
      firstTreatment: { en: 'Admitted Jul 2026 after fall + fluid overload; IV furosemide, wound dressing', th: 'นอนโรงพยาบาล ก.ค. 2026 หลังหกล้มและน้ำเกิน; ให้ Furosemide ทางหลอดเลือด ทำแผล', ja: '2026年7月 転倒と体液過剰で入院、フロセミド静注・創傷処置' },
      wearable: false
    }
  };
  H.CASES = CASES;

  H.PEOPLE = {
    u_peam: { name: 'Peam Kanjanaprapun', short: 'Peam', role: 'patient' },
    u_boonmee: { name: 'Grandma Boonmee', short: 'Grandma Boonmee', role: 'patient' },
    u_mother: { name: "Mother of P'Soe", role: 'patient' },
    u_prema: { name: 'Prema Kanjanaprapun', short: 'Prema', role: 'family', age: 48, rel: { en: 'Younger sister', th: 'น้องสาว', ja: '妹' }, phone: '081-555-0148', quote: { en: 'I just want to know when he needs help.', th: 'แค่อยากรู้ว่าเมื่อไหร่ที่เขาต้องการความช่วยเหลือ', ja: '助けが必要なときだけ知りたい。' } },
    u_ann: { name: "P'Ann", short: "P'Ann", role: 'family', rel: { en: 'Granddaughter', th: 'หลานสาว', ja: '孫娘' }, phone: '089-555-0172', quote: { en: 'A number that looks okay could still be dangerous.', th: 'ตัวเลขที่ดูปกติก็อาจอันตรายได้', ja: '普通に見える数値でも危険なことがある。' } },
    u_soe: { name: "P'Soe", short: "P'Soe", role: 'family', rel: { en: 'Daughter · decision-maker', th: 'ลูกสาว · ผู้ตัดสินใจแทน', ja: '娘・代理意思決定者' }, phone: '086-555-0119', quote: { en: 'One evening summary, one main contact.', th: 'สรุปตอนเย็นครั้งเดียว ติดต่อคนหลักคนเดียว', ja: '夕方のまとめは1回、連絡先は1人。' } },
    u_noi: { name: 'Noi (hired caregiver)', short: 'Noi', role: 'caregiver', rel: { en: 'Hired caregiver', th: 'ผู้ดูแลที่จ้าง', ja: '雇用介護者' }, phone: '092-555-0133' },
    u_lek: { name: 'Lek (day carer)', short: 'Lek', role: 'caregiver', rel: { en: 'Day carer', th: 'ผู้ดูแลกลางวัน', ja: '日中の介護者' }, phone: '095-555-0187' },
    u_araya: { name: 'Dr. Araya Suthichai', short: 'Dr. Araya', role: 'clinician', title: { en: 'General Practitioner · Bangkok Provincial Hospital', th: 'แพทย์เวชปฏิบัติทั่วไป · โรงพยาบาลจังหวัดกรุงเทพฯ', ja: '総合診療医・バンコク県立病院' } },
    u_big: { name: 'Dr. Big', short: 'Dr. Big', role: 'clinician', title: { en: 'Orthopedic Surgeon · knee & hip', th: 'ศัลยแพทย์กระดูกและข้อ', ja: '整形外科医・膝と股関節' } },
    u_numphueng: { name: "P'Numphueng", short: "P'Numphueng", role: 'clinician', title: { en: 'OPD Nurse · private hospital, Bangkok', th: 'พยาบาลผู้ป่วยนอก · รพ.เอกชน กรุงเทพฯ', ja: '外来看護師・バンコクの私立病院' } },
    u_kittipong: { name: 'Dr. Kittipong', short: 'Dr. Kittipong', role: 'clinician', title: { en: 'Visiting doctor · Chiang Mai Clinic', th: 'แพทย์ · คลินิกเชียงใหม่', ja: '訪問医・チェンマイのクリニック' } }
  };

  // medication definitions per case. slots = scheduled clock times. prn = as needed (not counted for adherence)
  const MEDS = {
    peam: [
      { drug: 'Naproxen', strength: '250 mg', dose_val_rx: '250', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'BID', pc: 'PC', slots: ['08:00', '20:00'], supply: 9, start: -60, gsn: '008314', ndc: '00093014901', icons: ['meal', 'am', 'pm'], plain: { en: 'Pain/anti-inflammatory · 1 tab after breakfast & dinner', th: 'ยาแก้ปวดลดอักเสบ · 1 เม็ด หลังอาหารเช้าและเย็น', ja: '痛み止め・抗炎症薬・朝夕食後に1錠' } },
      { drug: 'Paracetamol', strength: '500 mg', dose_val_rx: '500', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'TID PRN', pc: 'PC', slots: ['08:00', '13:00', '19:00'], prn: true, supply: 24, start: -60, gsn: '004489', ndc: '00904198060', icons: ['meal', 'prn'], plain: { en: 'Pain relief · 1 tab after meals when needed (max 3/day)', th: 'ยาแก้ปวด · 1 เม็ด หลังอาหารเมื่อมีอาการ (ไม่เกิน 3 ครั้ง/วัน)', ja: '痛み止め・痛いときに食後1錠（1日3回まで）' } }
    ],
    boonmee: [
      { drug: 'Metformin', strength: '500 mg', dose_val_rx: '500', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'BID', pc: 'PC', slots: ['08:00', '18:00'], supply: 40, start: -900, gsn: '010852', ndc: '00093104801', icons: ['meal', 'am', 'pm'], plain: { en: 'Diabetes · 1 tab right after breakfast & dinner', th: 'ยาเบาหวาน · 1 เม็ด หลังอาหารเช้าและเย็นทันที', ja: '糖尿病・朝夕食直後に1錠' } },
      { drug: 'Amlodipine', strength: '5 mg', dose_val_rx: '5', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'QAM', pc: '', slots: ['08:00'], supply: 22, start: -700, gsn: '016926', ndc: '00069152066', icons: ['am'], plain: { en: 'Blood pressure · 1 tab every morning', th: 'ยาความดัน · 1 เม็ด ทุกเช้า', ja: '血圧・毎朝1錠' } },
      { drug: 'Apixaban', strength: '2.5 mg', dose_val_rx: '2.5', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'BID', pc: '', slots: ['08:00', '20:00'], supply: 9, start: -480, gsn: '066990', ndc: '00003089321', anticoag: true, icons: ['am', 'pm', 'blood'], plain: { en: 'Blood thinner · 1 tab morning & night. Never double a dose.', th: 'ยาต้านการแข็งตัวของเลือด · เช้าและก่อนนอน ห้ามกินซ้ำ', ja: '抗凝固薬・朝と夜に1錠。絶対に2回飲まない。' } }
    ],
    soe: [
      { drug: 'Donepezil', strength: '5 mg', dose_val_rx: '5', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'HS', pc: '', slots: ['21:00'], supply: 25, start: -1200, gsn: '040424', ndc: '62856024530', icons: ['night', 'brain'], plain: { en: 'Memory · 1 tab at bedtime', th: 'ยาความจำ · 1 เม็ด ก่อนนอน', ja: '記憶・就寝前に1錠' } },
      { drug: 'Memantine', strength: '10 mg', dose_val_rx: '10', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'BID', pc: '', slots: ['08:00', '20:00'], supply: 30, start: -800, gsn: '058869', ndc: '00456321060', icons: ['am', 'pm', 'brain'], plain: { en: 'Memory · 1 tab morning & evening', th: 'ยาความจำ · เช้าและเย็น', ja: '記憶・朝と夕に1錠' } },
      { drug: 'Warfarin', strength: '3 mg', dose_val_rx: '3', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'QPM', pc: '', slots: ['18:00'], supply: 6, start: -500, gsn: '006562', ndc: '00056017270', anticoag: true, icons: ['pm', 'blood'], plain: { en: 'Blood thinner · 1 tab at 18:00. Watch for bruising.', th: 'ยาต้านการแข็งตัวของเลือด · 18:00 ระวังจ้ำเลือด', ja: '抗凝固薬・18:00に1錠。あざに注意。' } },
      { drug: 'Bisoprolol', strength: '2.5 mg', dose_val_rx: '2.5', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'QAM', pc: '', slots: ['08:00'], supply: 28, start: -500, gsn: '018117', ndc: '00591053301', icons: ['am', 'heart'], plain: { en: 'Heart rate · 1 tab every morning', th: 'ยาคุมชีพจร · 1 เม็ด ทุกเช้า', ja: '脈拍・毎朝1錠' } },
      { drug: 'Furosemide', strength: '20 mg', dose_val_rx: '20', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'QAM', pc: '', slots: ['08:00'], supply: 20, start: -150, gsn: '008208', ndc: '00054429725', icons: ['am', 'water'], plain: { en: 'Water pill · morning only (not after 16:00)', th: 'ยาขับปัสสาวะ · ตอนเช้าเท่านั้น', ja: '利尿薬・朝のみ（16時以降は飲まない）' } },
      { drug: 'Atorvastatin', strength: '20 mg', dose_val_rx: '20', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'HS', pc: '', slots: ['21:00'], supply: 26, start: -900, gsn: '029968', ndc: '00071015523', icons: ['night'], plain: { en: 'Cholesterol · 1 tab at bedtime', th: 'ยาลดไขมัน · ก่อนนอน', ja: 'コレステロール・就寝前に1錠' } },
      { drug: 'Omeprazole', strength: '20 mg', dose_val_rx: '20', dose_unit_rx: 'mg', form_rx: 'CAP', route: 'PO', frequency: 'QAM AC', pc: 'AC', slots: ['07:30'], supply: 18, start: -500, gsn: '015022', ndc: '00186074231', icons: ['am', 'before'], plain: { en: 'Stomach protection · 30 min before breakfast', th: 'ยาป้องกันกระเพาะ · ก่อนอาหารเช้า 30 นาที', ja: '胃の保護・朝食30分前' } },
      { drug: 'Losartan', strength: '50 mg', dose_val_rx: '50', dose_unit_rx: 'mg', form_rx: 'TAB', route: 'PO', frequency: 'QAM', pc: '', slots: ['08:00'], supply: 27, start: -500, gsn: '021908', ndc: '00006095154', icons: ['am', 'heart'], plain: { en: 'Blood pressure · 1 tab every morning', th: 'ยาความดัน · 1 เม็ด ทุกเช้า', ja: '血圧・毎朝1錠' } }
    ]
  };
  H.MEDS = MEDS;

  // default alert thresholds (watch / act / emergency), overridable by the clinician
  H.DEFAULT_THRESHOLDS = {
    peam: { hr: { hi: [100, 120, 140], lo: [55, 45, 40] }, sbp: { hi: [140, 160, 180], lo: [100, 90, 80] }, dbp: { hi: [90, 100, 120], lo: [0, 0, 0] }, spo2: { lo: [94, 92, 88] }, pain: { hi: [5, 7, 9] }, glu: { hi: [180, 250, 350], lo: [70, 60, 54] } },
    boonmee: { hr: { hi: [100, 120, 140], lo: [55, 45, 40] }, sbp: { hi: [150, 170, 180], lo: [105, 95, 85] }, dbp: { hi: [90, 100, 120], lo: [0, 0, 0] }, spo2: { lo: [94, 92, 88] }, pain: { hi: [5, 7, 9] }, glu: { hi: [200, 250, 350], lo: [80, 70, 54] } },
    soe: { hr: { hi: [95, 110, 130], lo: [55, 48, 40] }, sbp: { hi: [145, 160, 180], lo: [100, 90, 80] }, dbp: { hi: [90, 100, 120], lo: [0, 0, 0] }, spo2: { lo: [94, 92, 88] }, pain: { hi: [5, 7, 9] }, glu: { hi: [200, 250, 350], lo: [70, 60, 54] }, wgain: { hi: [1.0, 1.5, 3.0] } }
  };

  const pad = (n) => String(n).padStart(2, '0');
  const hm = (s) => s.split(':').map(Number);

  /* build the whole synthetic database relative to `day0` (local midnight of the simulated "today", ms) */
  H.buildSeed = function (day0) {
    const DAY = 86400000;
    const at = (d, h, m) => day0 + d * DAY + (h * 60 + (m || 0)) * 60000;
    const db = {
      patients: [], admissions: [], diagnoses_icd: [], omr: [], prescriptions: [], pharmacy: [], emar: [],
      chartevents: [], labevents: [], home_device_logs: [], wearable_daily: [], care_team_access: [], access_requests: [],
      audit_view_logs: [], encounters: [], appointments: [], alerts: [], care_logs: [], checkins: [], media: [],
      thresholds: [], escalations: [], notifications: [], passes: []
    };
    let rowId = 1, logId = 5001, emarSeq = 1, auditId = 1;

    function reading(subject, d, h, m, key, val, src, by, extra) {
      const itemid = H.KEY2ITEM[key];
      const t = at(d, h, m);
      const lid = logId++;
      const rid = rowId++;
      db.chartevents.push({ row_id: rid, subject_id: subject, hadm_id: null, stay_id: null, caregiver_id: null, charttime: t, storetime: t + 60000, itemid, value: String(val), valuenum: val, valueuom: H.ITEMS[itemid].unit, warning: 0, home_log_id: lid });
      db.home_device_logs.push(Object.assign({ log_id: lid, subject_id: subject, charttime: t, itemid, valuenum: val, source_tag: SOURCE[src].tag, device: SOURCE[src].device, verification: SOURCE[src].ver, entered_by: by, tags: [], chartevent_row_id: rid }, extra || {}));
      return rid;
    }

    Object.keys(CASES).forEach((ck) => {
      const c = CASES[ck];
      const sid = c.subject_id;
      const r = rng(sid);
      db.patients.push({ subject_id: sid, gender: c.gender, anchor_age: c.anchor_age, anchor_year: c.anchor_year, anchor_year_group: c.anchor_year_group, dod: c.dod });
      db.thresholds.push({ subject_id: sid, ...JSON.parse(JSON.stringify(H.DEFAULT_THRESHOLDS[ck])), set_by: 'system default', set_at: at(-30, 9) });

      // ---- prescriptions + pharmacy (frequency lives in pharmacy in MIMIC-IV) ----
      MEDS[ck].forEach((m, i) => {
        const pid = sid * 10 + i;
        const poe = `${sid}-${100 + i}`;
        db.prescriptions.push({ subject_id: sid, hadm_id: null, pharmacy_id: pid, poe_id: poe, poe_seq: 100 + i, order_provider_id: 'P' + (31000 + i), starttime: at(m.start, 9), stoptime: null, drug_type: 'MAIN', drug: m.drug, formulary_drug_cd: m.drug.slice(0, 5).toUpperCase() + m.dose_val_rx.replace('.', ''), gsn: m.gsn, ndc: m.ndc, prod_strength: `${m.strength} ${m.form_rx === 'CAP' ? 'Capsule' : 'Tablet'}`, form_rx: m.form_rx, dose_val_rx: m.dose_val_rx, dose_unit_rx: m.dose_unit_rx, form_val_disp: '1', form_unit_disp: m.form_rx, doses_per_24_hrs: m.prn ? null : m.slots.length, route: m.route, frequency: m.frequency, pc: m.pc, prn: !!m.prn, anticoag: !!m.anticoag, slots: m.slots, supply_remaining: m.supply, icons: m.icons, plain: m.plain, source: 'Hospital order' });
        db.pharmacy.push({ subject_id: sid, pharmacy_id: pid, poe_id: poe, starttime: at(m.start, 9), stoptime: null, medication: m.drug, proc_type: 'Unit Dose', status: 'Active', frequency: m.frequency, disp_sched: m.slots.join(','), route: m.route });
      });

      // ---- emar: 30 days of scheduled doses ----
      const sched = MEDS[ck].filter((m) => !m.prn);
      const missPlan = { peam: [[-23, 0, 1], [-15, 0, 1], [-6, 0, 1]], boonmee: [[-20, 1, 0], [-13, 0, 1], [-13, 2, 1], [-8, 1, 0], [-6, 0, 1]], soe: [[-18, 1, 0], [-11, 3, 0], [-9, 0, 0], [-4, 2, 0]] }[ck];
      // index of last Sunday (for "evening dose 2h late")
      const todayDow = new Date(day0).getDay();
      const lastSun = -(todayDow === 0 ? 7 : todayDow);
      for (let d = -30; d <= -1; d++) {
        sched.forEach((m, mi) => {
          m.slots.forEach((s, si) => {
            const [h, mm] = hm(s);
            const missed = missPlan.some((x) => x[0] === d && x[1] === mi && x[2] === si);
            let delay = Math.round(r() * 20);
            if (ck === 'boonmee' && d === lastSun && mi === 0 && si === 1) delay = 125;
            const by = ck === 'peam' ? 'u_peam' : (ck === 'boonmee' ? (new Date(at(d, 0)).getDay() % 6 === 0 ? 'u_noi' : 'u_ann') : (h < 17 ? 'u_lek' : 'u_soe'));
            db.emar.push({ subject_id: sid, hadm_id: null, emar_id: `${sid}-${emarSeq}`, emar_seq: emarSeq++, poe_id: `${sid}-${100 + MEDS[ck].indexOf(m)}`, pharmacy_id: sid * 10 + MEDS[ck].indexOf(m), enter_provider_id: null, charttime: missed ? null : at(d, h, mm + delay), medication: m.drug, event_txt: missed ? 'Not Given' : 'Administered', scheduletime: at(d, h, mm), storetime: at(d, h, mm + delay + 1), entered_by: by, witnessed: ck !== 'peam' && !missed, note: missed ? (ck === 'soe' ? 'Found hidden under bedding' : 'Missed') : (delay > 90 ? 'Given 2h late' : '') });
          });
        });
      }
      // a few PRN paracetamol for Peam
      if (ck === 'peam') [-12, -12, -11, -3].forEach((d, i) => db.emar.push({ subject_id: sid, hadm_id: null, emar_id: `${sid}-${emarSeq}`, emar_seq: emarSeq++, poe_id: `${sid}-101`, pharmacy_id: sid * 10 + 1, charttime: at(d, i === 1 ? 19 : 13, 10), medication: 'Paracetamol', event_txt: 'Administered', scheduletime: null, storetime: at(d, 13, 11), entered_by: 'u_peam', witnessed: false, note: 'PRN' }));

      // today's morning doses already given (before 09:42)
      sched.forEach((m) => m.slots.forEach((s) => {
        const [h, mm] = hm(s);
        if (h * 60 + mm > 9 * 60) return;
        if (ck === 'boonmee') return; // Grandma's morning doses wait for breakfast (event at 07:32)
        db.emar.push({ subject_id: sid, hadm_id: null, emar_id: `${sid}-${emarSeq}`, emar_seq: emarSeq++, poe_id: `${sid}-${100 + MEDS[ck].indexOf(m)}`, pharmacy_id: sid * 10 + MEDS[ck].indexOf(m), charttime: at(0, h, mm + 5), medication: m.drug, event_txt: 'Administered', scheduletime: at(0, h, mm), storetime: at(0, h, mm + 6), entered_by: ck === 'peam' ? 'u_peam' : 'u_lek', witnessed: ck !== 'peam', note: '' });
      }));

      // ---- home readings (chartevents + home_device_logs), 30 days ----
      for (let d = -30; d <= -1; d++) {
        if (ck === 'peam') {
          const flare = d === -12 || d === -11;
          reading(sid, d, 9, 40, 'hr', Math.round(72 + gauss(r) * 4 + (flare && d === -12 ? 18 : 0)), 'watch', 'u_peam');
          reading(sid, d, 20, 30, 'pain', Math.max(1, Math.min(10, Math.round(2.4 + gauss(r) * 0.7 + (d === -12 ? 4 : d === -11 ? 2 : 0)))), 'self', 'u_peam');
          if (d % 4 === 0 || d === -12) { reading(sid, d, 10, 5, 'sbp', Math.round(126 + gauss(r) * 5 + (d === -12 ? 14 : 0)), d === -12 ? 'cuffPharm' : 'cuffHome', 'u_peam'); reading(sid, d, 10, 5, 'dbp', Math.round(81 + gauss(r) * 3 + (d === -12 ? 7 : 0)), d === -12 ? 'cuffPharm' : 'cuffHome', 'u_peam'); }
          if (d % 7 === 0) reading(sid, d, 10, 8, 'spo2', Math.round(97 + r() * 2), 'oxi', 'u_peam');
          db.wearable_daily.push({ subject_id: sid, day: d, steps: Math.round(flare ? 2100 + r() * 800 : 6500 + gauss(r) * 1500), sleep_h: +(flare ? 5.1 : 7 + gauss(r) * 0.5).toFixed(1), resting_hr: 0 });
        } else if (ck === 'boonmee') {
          reading(sid, d, 7, 15, 'glu', Math.round(122 + gauss(r) * 12 - (d === -9 ? 34 : 0)), 'gluco', d % 6 === 0 ? 'u_noi' : 'u_ann', { tags: ['Fasting Morning Tag'] });
          reading(sid, d, 8, 30, 'sbp', Math.round(138 + gauss(r) * 6), 'cuffHome', 'u_ann'); reading(sid, d, 8, 30, 'dbp', Math.round(82 + gauss(r) * 4), 'cuffHome', 'u_ann');
          reading(sid, d, 8, 30, 'hr', Math.round(74 + gauss(r) * 4), 'cuffHome', 'u_ann');
          if (d % 5 === 0) reading(sid, d, 8, 35, 'spo2', Math.round(96 + r() * 2), 'oxi', 'u_ann');
        } else {
          const trend = d >= -3 ? (d + 4) * 3 : 0;
          reading(sid, d, 8, 45, 'sbp', Math.round(134 + gauss(r) * 6 + trend), 'carer', d % 2 ? 'u_lek' : 'u_soe'); reading(sid, d, 8, 45, 'dbp', Math.round(78 + gauss(r) * 4 + trend / 2), 'carer', d % 2 ? 'u_lek' : 'u_soe');
          reading(sid, d, 8, 45, 'hr', Math.round(66 + gauss(r) * 4), 'carer', d % 2 ? 'u_lek' : 'u_soe');
          if (d % 3 === 0) reading(sid, d, 8, 50, 'spo2', Math.round(95 + r() * 2), 'oxi', 'u_soe');
        }
      }
      // today, morning
      if (ck === 'peam') { reading(sid, 0, 9, 42, 'hr', 74, 'watch', 'u_peam'); db.wearable_daily.push({ subject_id: sid, day: 0, steps: 1840, sleep_h: 6.8, resting_hr: 74 }); }
      if (ck === 'soe') { reading(sid, 0, 8, 40, 'sbp', 148, 'carer', 'u_lek'); reading(sid, 0, 8, 40, 'dbp', 88, 'carer', 'u_lek'); reading(sid, 0, 8, 40, 'hr', 70, 'carer', 'u_lek'); }

      // ---- omr (weight in Lbs as in MIMIC-IV omr, BMI, clinic BP) ----
      let seq = 1;
      const baseKg = { peam: 78, boonmee: 56, soe: 51.5 }[ck];
      const step = ck === 'soe' ? 1 : 7;
      for (let d = -28; d <= 0; d += step) {
        let kg = baseKg + gauss(r) * (ck === 'soe' ? 0.15 : 0.3);
        if (ck === 'soe' && d >= -3) kg = baseKg + (d + 3) * 0.55 + 0.1;
        if (ck === 'soe' && d === 0) kg = baseKg + 1.8;
        const lbs = +(kg * 2.20462).toFixed(1);
        const bmi = +(kg / Math.pow(c.height_cm / 100, 2)).toFixed(1);
        db.omr.push({ subject_id: sid, chartdate: at(d, 7, 30), seq_num: seq++, result_name: 'Weight (Lbs)', result_value: String(lbs), source_tag: ck === 'peam' ? 'Smart scale [Device Verified]' : SOURCE.scale.tag });
        db.omr.push({ subject_id: sid, chartdate: at(d, 7, 30), seq_num: seq++, result_name: 'BMI (kg/m2)', result_value: String(bmi), source_tag: 'Derived' });
      }
      db.omr.push({ subject_id: sid, chartdate: at(-66, 10, 40), seq_num: seq++, result_name: 'Blood Pressure', result_value: { peam: '124/80', boonmee: '142/84', soe: '130/76' }[ck], source_tag: 'Clinic measurement' });
      db.omr.push({ subject_id: sid, chartdate: at(-66, 10, 40), seq_num: seq++, result_name: 'Height (Inches)', result_value: String(+(c.height_cm / 2.54).toFixed(1)), source_tag: 'Clinic measurement' });
    });

    // ---- admissions + diagnoses_icd ----
    const adm = [
      ['peam', 21874512, -632, 7, -632, 21, 'EU OBSERVATION', 'EMERGENCY ROOM', 'HOME', 'Bangkok Provincial Hospital', { en: 'Acute lumbar strain, low back pain', th: 'กล้ามเนื้อหลังส่วนล่างอักเสบเฉียบพลัน', ja: '急性腰部捻挫、腰痛' }],
      ['peam', 25519083, -82, 18, -81, 11, 'EU OBSERVATION', 'WALK-IN/SELF REFERRAL', 'HOME', 'Phuket clinic (outside network)', { en: 'Low back pain flare, travel-related', th: 'ปวดหลังกำเริบระหว่างเดินทาง', ja: '出張に関連した腰痛の再燃' }],
      ['boonmee', 27740211, -475, 6, -472, 12, 'EW EMER.', 'EMERGENCY ROOM', 'HOME', 'Bangkok Provincial Hospital', { en: 'Hypoglycaemia 48 mg/dL on sulfonylurea', th: 'น้ำตาลในเลือดต่ำ 48 mg/dL จากยากลุ่มซัลโฟนิลยูเรีย', ja: 'SU薬服用中の低血糖 48 mg/dL' }],
      ['boonmee', 22093377, -840, 8, -839, 14, 'ELECTIVE', 'PHYSICIAN REFERRAL', 'HOME', 'Eye centre', { en: 'Cataract surgery, right eye', th: 'ผ่าตัดต้อกระจกตาขวา', ja: '右眼白内障手術' }],
      ['soe', 29384410, -150, 22, -145, 15, 'EW EMER.', 'EMERGENCY ROOM', 'HOME HEALTH CARE', 'Bangkok Provincial Hospital', { en: 'Fall at home with shin laceration; acute on chronic heart failure', th: 'หกล้มที่บ้าน แผลที่หน้าแข้ง; หัวใจล้มเหลวกำเริบ', ja: '自宅で転倒しすねを裂傷、慢性心不全の急性増悪' }],
      ['soe', 23615702, -510, 10, -507, 10, 'URGENT', 'CLINIC REFERRAL', 'HOME', 'Bangkok Provincial Hospital', { en: 'New atrial fibrillation; warfarin started', th: 'หัวใจห้องบนสั่นพลิ้วรายใหม่; เริ่ม Warfarin', ja: '新規の心房細動、ワルファリン開始' }]
    ];
    adm.forEach((a) => {
      const sid = CASES[a[0]].subject_id;
      db.admissions.push({ subject_id: sid, hadm_id: a[1], admittime: at(a[2], a[3]), dischtime: at(a[4], a[5]), deathtime: null, admission_type: a[6], admit_provider_id: 'P4' + (a[1] % 1000), admission_location: a[7], discharge_location: a[8], insurance: 'Other', language: 'Thai', marital_status: a[0] === 'peam' ? 'SINGLE' : 'WIDOWED', race: 'ASIAN', edregtime: a[6].startsWith('E') ? at(a[2], a[3] - 1) : null, edouttime: a[6].startsWith('E') ? at(a[2], a[3]) : null, hospital_expire_flag: 0, facility: a[9], diagnosis: a[10] });
    });
    const dx = [
      ['peam', 21874512, 1, 'M54.5', 'Low back pain'], ['peam', 25519083, 1, 'M54.5', 'Low back pain'],
      ['boonmee', 27740211, 1, 'E11.649', 'Type 2 diabetes mellitus with hypoglycemia without coma'], ['boonmee', 27740211, 2, 'E11.9', 'Type 2 diabetes mellitus without complications'], ['boonmee', 27740211, 3, 'I10', 'Essential (primary) hypertension'], ['boonmee', 27740211, 4, 'I48.91', 'Unspecified atrial fibrillation'], ['boonmee', 22093377, 1, 'H25.9', 'Unspecified age-related cataract'],
      ['soe', 29384410, 1, 'I50.9', 'Heart failure, unspecified'], ['soe', 29384410, 2, 'S81.811A', 'Laceration without foreign body, right lower leg, initial encounter'], ['soe', 29384410, 3, 'F03.90', 'Unspecified dementia without behavioral disturbance'], ['soe', 29384410, 4, 'Z91.81', 'History of falling'], ['soe', 23615702, 1, 'I48.91', 'Unspecified atrial fibrillation'], ['soe', 23615702, 2, 'I25.10', 'Atherosclerotic heart disease of native coronary artery without angina pectoris']
    ];
    dx.forEach((d) => db.diagnoses_icd.push({ subject_id: CASES[d[0]].subject_id, hadm_id: d[1], seq_num: d[2], icd_code: d[3], icd_version: 10, long_title: d[4] }));

    // labevents (hospital glucose for Boonmee)
    db.labevents.push({ labevent_id: 9001, subject_id: 10028912, hadm_id: 27740211, itemid: 50931, charttime: at(-475, 6, 20), value: '48', valuenum: 48, valueuom: 'mg/dL', ref_range_lower: 70, ref_range_upper: 100, flag: 'abnormal' });
    db.labevents.push({ labevent_id: 9002, subject_id: 10028912, hadm_id: null, itemid: 50931, charttime: at(-35, 8, 10), value: '131', valuenum: 131, valueuom: 'mg/dL', ref_range_lower: 70, ref_range_upper: 100, flag: 'abnormal' });

    // ---- encounters / referrals / medication changes (extension) ----
    const enc = [
      ['peam', -82, 'flare', { en: 'Back pain flare-up in Phuket · clinic visit, Diclofenac injection', th: 'ปวดหลังกำเริบที่ภูเก็ต · พบคลินิก ฉีด Diclofenac', ja: 'プーケットで腰痛再燃・クリニック受診、ジクロフェナク注射' }, 'Phuket clinic'],
      ['peam', -81, 'referral', { en: 'Referral letter: Phuket clinic → Dr. Araya (scanned)', th: 'ใบส่งตัว: คลินิกภูเก็ต → พญ.อารยา (สแกน)', ja: '紹介状：プーケットのクリニック → アラヤ医師（スキャン）' }, 'Phuket clinic'],
      ['peam', -66, 'visit', { en: 'Routine check-up with Dr. Araya — normal', th: 'ตรวจติดตามกับ พญ.อารยา — ปกติ', ja: 'アラヤ医師の定期受診 — 異常なし' }, 'Bangkok Provincial Hospital'],
      ['peam', -60, 'medchange', { en: 'Ibuprofen 400 mg stopped (gastric pain) → Naproxen 250 mg BID PC started; physiotherapy prescribed', th: 'หยุด Ibuprofen (ปวดท้อง) → เริ่ม Naproxen 250 mg; สั่งกายภาพบำบัด', ja: 'イブプロフェン400 mg中止（胃痛）→ ナプロキセン250 mg BID PC開始、理学療法を処方' }, 'Dr. Araya'],
      ['peam', -12, 'flare', { en: 'Flare-up in Hat Yai (pain 7/10) · pharmacy BP cuff 140/88 · self-managed with Paracetamol', th: 'ปวดกำเริบที่หาดใหญ่ (7/10) · วัดความดันที่ร้านยา 140/88 · กิน Paracetamol', ja: 'ハジャイで再燃（痛み7/10）・薬局の血圧計 140/88・パラセタモールで自己対処' }, 'Hat Yai'],
      ['boonmee', -475, 'visit', { en: 'ED: hypoglycaemia 48 mg/dL · Glipizide stopped, Metformin continued', th: 'ห้องฉุกเฉิน: น้ำตาลต่ำ 48 · หยุด Glipizide', ja: '救急外来：低血糖 48 mg/dL・グリピジド中止、メトホルミン継続' }, 'Bangkok Provincial Hospital'],
      ['boonmee', -40, 'visit', { en: 'NCD clinic follow-up · HbA1c 7.2%', th: 'ติดตามคลินิกโรคเรื้อรัง · HbA1c 7.2%', ja: 'NCDクリニック再診・HbA1c 7.2%' }, 'Dr. Araya'],
      ['boonmee', -9, 'flare', { en: 'Morning sugar 88 mg/dL after skipped dinner (caregiver note)', th: 'น้ำตาลเช้า 88 หลังงดมื้อเย็น', ja: '夕食を抜いた翌朝の血糖 88 mg/dL（介護者メモ）' }, 'Home'],
      ['soe', -150, 'visit', { en: 'Admitted after fall · shin laceration sutured · IV furosemide for fluid overload', th: 'นอนรพ.หลังหกล้ม · เย็บแผล · ให้ยาขับน้ำ', ja: '転倒で入院・すねの裂傷を縫合・体液過剰にフロセミド静注' }, 'Bangkok Provincial Hospital'],
      ['soe', -145, 'medchange', { en: 'Furosemide 20 mg QAM started at discharge', th: 'เริ่ม Furosemide 20 mg ตอนจำหน่าย', ja: '退院時にフロセミド20 mg 朝1回を開始' }, 'Dr. Araya'],
      ['soe', -30, 'visit', { en: 'Memory clinic: moderate dementia stable · INR 2.4', th: 'คลินิกความจำ: คงที่ · INR 2.4', ja: 'もの忘れ外来：中等度認知症は安定・INR 2.4' }, 'Bangkok Provincial Hospital']
    ];
    enc.forEach((e, i) => db.encounters.push({ enc_id: 700 + i, subject_id: CASES[e[0]].subject_id, time: at(e[1], 10, 30), kind: e[2], text: e[3], place: e[4] }));

    // ---- appointments (next F/U) ----
    const dow = new Date(day0).getDay();
    const toMon = ((8 - dow) % 7) || 7;
    db.appointments.push({ appt_id: 1, subject_id: 10014354, time: at(toMon, 10, 30), with: 'u_araya', clinic: { en: 'Orthopedics Clinic · Bangkok Provincial Hospital', th: 'คลินิกกระดูกและข้อ · รพ.จังหวัดกรุงเทพฯ', ja: '整形外科外来・バンコク県立病院' } });
    db.appointments.push({ appt_id: 2, subject_id: 10028912, time: at(toMon + 2, 9, 0), with: 'u_araya', clinic: { en: 'NCD Clinic · Bangkok Provincial Hospital', th: 'คลินิกโรคเรื้อรัง · รพ.จังหวัดกรุงเทพฯ', ja: 'NCD外来・バンコク県立病院' } });
    db.appointments.push({ appt_id: 3, subject_id: 10039104, time: at(toMon + 3, 13, 30), with: 'u_araya', clinic: { en: 'Heart Failure & Memory Clinic', th: 'คลินิกหัวใจล้มเหลวและความจำ', ja: '心不全・もの忘れ外来' } });

    // ---- care_team_access (Govern) ----
    const acc = [
      [10014354, 'u_prema', 'family', 'simple', true, false], [10014354, 'u_araya', 'clinician', 'full', false, false], [10014354, 'u_big', 'clinician', 'full', false, false], [10014354, 'u_numphueng', 'clinician', 'full', false, false],
      [10028912, 'u_ann', 'family', 'technical', true, false], [10028912, 'u_noi', 'caregiver', 'simple', false, false], [10028912, 'u_araya', 'clinician', 'full', false, false], [10028912, 'u_numphueng', 'clinician', 'full', false, false],
      [10039104, 'u_soe', 'family', 'technical', true, true], [10039104, 'u_lek', 'caregiver', 'simple', false, false], [10039104, 'u_araya', 'clinician', 'full', false, false], [10039104, 'u_numphueng', 'clinician', 'full', false, false]
    ];
    acc.forEach((a, i) => db.care_team_access.push({ access_id: 300 + i, subject_id: a[0], viewer_id: a[1], viewer_role: a[2], access_level: a[3], primary_contact: a[4], decision_maker: a[5], granted_at: at(-90, 9), granted_by: a[0] === 10039104 ? 'u_soe' : (a[0] === 10028912 ? 'u_ann' : 'u_peam'), expires_at: null, status: 'active' }));
    db.access_requests.push({ req_id: 1, subject_id: 10014354, viewer_id: 'u_kittipong', level: 'full', reason: { en: "before today's visit", th: 'ก่อนการตรวจวันนี้', ja: '本日の受診前に' }, created: at(0, 9, 20), status: 'pending' });

    // ---- audit_view_logs (seeded history) ----
    const aud = [
      [10014354, 'u_araya', -1, 16, 10, 'Pre-visit summary'], [10014354, 'u_prema', 0, 9, 50, 'Family status'], [10014354, 'u_numphueng', -1, 11, 2, 'Trends & sources'],
      [10028912, 'u_ann', 0, 7, 20, 'Family status'], [10028912, 'u_araya', -2, 14, 5, 'Pre-visit summary'], [10039104, 'u_soe', 0, 8, 55, 'Care log'], [10039104, 'u_numphueng', -3, 10, 15, 'Full record']
    ];
    aud.forEach((a) => db.audit_view_logs.push({ log_id: auditId++, subject_id: a[0], viewer_id: a[1], viewer_name: H.PEOPLE[a[1]].name, viewer_role: H.PEOPLE[a[1]].role, timestamp: at(a[2], a[3], a[4]), section_viewed: a[5], action: 'view' }));

    // ---- caregiver logs, check-ins ----
    db.care_logs.push({ id: 1, subject_id: 10039104, time: at(-2, 2, 40), kind: 'night', by: 'u_soe', note: { en: 'Up at 02:40, tried to open front door', th: 'ตื่นตี 2.40 พยายามเปิดประตูหน้าบ้าน', ja: '02:40に起きて玄関を開けようとした' } });
    db.care_logs.push({ id: 2, subject_id: 10039104, time: at(-1, 12, 30), kind: 'eat', value: 'partly', by: 'u_lek', note: { en: 'Ate half of lunch', th: 'กินข้าวกลางวันได้ครึ่งหนึ่ง', ja: '昼食を半分食べた' } });
    db.care_logs.push({ id: 3, subject_id: 10039104, time: at(-1, 18, 10), kind: 'restless', by: 'u_soe', note: { en: 'Irritable before dinner', th: 'หงุดหงิดก่อนอาหารเย็น', ja: '夕食前にいらいら' } });
    db.care_logs.push({ id: 4, subject_id: 10028912, time: at(-1, 12, 15), kind: 'eat', value: 'yes', by: 'u_noi', note: { en: 'Ate full lunch', th: 'กินข้าวกลางวันหมด', ja: '昼食を完食' } });
    db.checkins.push({ id: 1, subject_id: 10014354, time: at(-7, 20, 0), nightPain: false, walk: '>1 km', redflags: { numbness: false, bladder: false, weakness: false, fever: false } });
    db.checkins.push({ id: 2, subject_id: 10014354, time: at(-14, 20, 0), nightPain: true, walk: '500 m–1 km', redflags: { numbness: false, bladder: false, weakness: false, fever: false } });

    // ---- media inbox ----
    db.media.push({ id: 1, subject_id: 10014354, time: at(-81, 15, 0), by: 'u_peam', kind: 'referral', title: { en: 'Referral letter · Phuket clinic', th: 'ใบส่งตัว · คลินิกภูเก็ต', ja: '紹介状・プーケットのクリニック' }, src: MEDIA_SVG.referral });
    db.media.push({ id: 2, subject_id: 10014354, time: at(-82, 17, 0), by: 'u_peam', kind: 'xray', title: { en: 'Lumbar X-ray photo (phone)', th: 'ภาพเอกซเรย์หลัง (ถ่ายจากมือถือ)', ja: '腰椎X線写真（スマホ撮影）' }, src: MEDIA_SVG.xray });
    db.media.push({ id: 3, subject_id: 10028912, time: at(-3, 19, 5), by: 'u_ann', kind: 'pill', title: { en: 'Pill packet photo · weekly box', th: 'ภาพกล่องยารายสัปดาห์', ja: '薬の袋の写真・1週間分の箱' }, src: MEDIA_SVG.pill });
    db.media.push({ id: 4, subject_id: 10039104, time: at(-2, 2, 5), by: 'u_soe', kind: 'wound', title: { en: 'Wound photo · left shin (sent 02:05)', th: 'ภาพแผล · หน้าแข้งซ้าย (ส่ง 02:05)', ja: '傷の写真・左すね（02:05送信）' }, src: MEDIA_SVG.wound });
    db.media.push({ id: 5, subject_id: 10039104, time: at(-145, 11, 0), by: 'u_soe', kind: 'referral', title: { en: 'Discharge summary · Jul 2026', th: 'สรุปการจำหน่าย · ก.ค. 2026', ja: '退院サマリー・2026年7月' }, src: MEDIA_SVG.referral });

    return db;
  };
})();
