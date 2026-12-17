/* EN / TH interface strings */
(function () {
  const H = window.H;
  H.L = {
    appName: ['The Health Data Flow', 'The Health Data Flow'],
    tagline: ['Smart home-based healthcare data management', 'ระบบจัดการข้อมูลสุขภาพที่บ้านอัจฉริยะ', 'スマートな在宅医療データ管理'],
    simulated: ['Simulated data · MIMIC-IV v3.1 schema · not real patients', 'ข้อมูลจำลอง · โครงสร้าง MIMIC-IV v3.1 · ไม่ใช่ผู้ป่วยจริง', '模擬データ・MIMIC-IV v3.1スキーマ・実在の患者ではありません'],
    role: ['Role', 'บทบาท', '役割'], case: ['Case', 'เคส', 'ケース'], as: ['As', 'ในนาม', '利用者'], simTime: ['Sim time', 'เวลาจำลอง', '模擬時刻'],
    landing: ['Start', 'หน้าแรก', 'スタート'], patient: ['Patient', 'ผู้ป่วย', '患者'], family: ['Family / Caregiver', 'ครอบครัว / ผู้ดูแล', '家族 / 介護者'], familyShort: ['Family', 'ครอบครัว', '家族'], clinician: ['Medical Personnel', 'บุคลากรการแพทย์', '医療従事者'], clinicianShort: ['Clinician', 'แพทย์/พยาบาล', '医療者'],
    simulate: ['Simulate acute event', 'จำลองเหตุการณ์เฉียบพลัน', '急性イベントを模擬'], reset: ['Reset demo', 'รีเซ็ตเดโม', 'デモをリセット'], data: ['Database', 'ฐานข้อมูล', 'データベース'],
    // pipeline
    collect: ['Collect', 'เก็บข้อมูล', '収集'], verify: ['Verify', 'ตรวจสอบ', '検証'], govern: ['Govern', 'กำกับสิทธิ์', '管理'], archive: ['Archive', 'จัดเก็บ', '保存'], act: ['Interpret & Act', 'แปลผลและลงมือ', '解釈と行動'], protect: ['Protect', 'ปกป้อง', '保護'],
    protectLine: ['Protect runs through every stage: encryption, role-based access, audit log.', 'การปกป้องอยู่ในทุกขั้น: เข้ารหัส สิทธิ์ตามบทบาท บันทึกการเข้าดู', '保護はすべての段階に組み込まれています：暗号化、役割ベースのアクセス、監査ログ。'],
    lastTrace: ['Last reading through the pipeline', 'ค่าล่าสุดที่ผ่านระบบ', 'パイプラインを通った最新の測定値'], noTrace: ['No new reading yet. Log one or simulate an event.', 'ยังไม่มีค่าใหม่ ลองบันทึกหรือจำลองเหตุการณ์', '新しい測定値はまだありません。入力するかイベントを模擬してください。'],
    // severity
    sev0: ['Normal', 'ปกติ', '正常'], sev1: ['Watch', 'เฝ้าระวัง', '注意'], sev2: ['Act', 'ต้องทำ', '対応'], sev3: ['Emergency', 'ฉุกเฉิน', '緊急'],
    // landing
    chooseRole: ['Who is using the system?', 'ใครกำลังใช้ระบบ?', '誰がシステムを使っていますか？'],
    landingLead: ['One record that follows the patient from home to hospital. Every reading is collected, verified, governed, archived and turned into one clear next step — and every view is logged.', 'บันทึกเดียวที่ตามผู้ป่วยจากบ้านถึงโรงพยาบาล ทุกค่าถูกเก็บ ตรวจสอบ กำกับสิทธิ์ จัดเก็บ และแปลเป็นขั้นตอนถัดไปที่ชัดเจน — และทุกการเข้าดูถูกบันทึก', '自宅から病院まで患者についていく1つの記録。すべての測定値は収集・検証・管理・保存され、分かりやすい次の一歩に変わります — そしてすべての閲覧が記録されます。'],
    enterAs: ['Enter as', 'เข้าใช้ในนาม', '次として入る：'], activeRecord: ['Active simulated record', 'ระเบียนจำลองที่ใช้อยู่', '使用中の模擬記録'],
    qPatient: ['I want one record that travels with me and control over who sees it.', 'อยากมีบันทึกเดียวที่ติดตัวไปทุกที่ และควบคุมได้ว่าใครเห็น', 'どこへでも持ち歩ける記録を1つ、そして誰が見るかを自分で決めたい。'],
    qFamily: ["Tell me if they're okay, if they took their meds, and what I should do next.", 'บอกฉันว่าเขาโอเคไหม กินยาหรือยัง และฉันควรทำอะไรต่อ', '元気かどうか、薬を飲んだか、次に何をすべきかを教えてほしい。'],
    qClin: ['Give me a verified 1-minute pre-visit summary and 2-week trends.', 'ขอสรุปก่อนตรวจ 1 นาทีที่ตรวจสอบแล้ว และแนวโน้ม 2 สัปดาห์', '検証済みの1分間の受診前サマリーと2週間のトレンドがほしい。'],
    // patient nav
    nHome: ['Home', 'หน้าหลัก', 'ホーム'], nLog: ['Log', 'บันทึก', '記録'], nMeds: ['Meds', 'ยา', '薬'], nTimeline: ['Timeline', 'ไทม์ไลน์', 'タイムライン'], nSharing: ['Sharing', 'การแชร์', '共有'],
    nStatus: ['Status', 'สถานะ', '状況'], nCare: ['Care log', 'บันทึกการดูแล', '介護記録'], nDays: ['Recent days', 'ย้อนหลัง', '最近の日々'],
    nSummary: ['1-min summary', 'สรุป 1 นาที', '1分サマリー'], nTrends: ['Trends & sources', 'แนวโน้มและแหล่งข้อมูล', 'トレンドと情報源'], nHistory: ['Full record', 'ประวัติทั้งหมด', '全記録'],
    hi: ['Hi', 'สวัสดี', 'こんにちは'], lastSynced: ['Last synced', 'ซิงก์ล่าสุด', '最終同期'], noWearable: ['No wearable · manual entries', 'ไม่มีอุปกรณ์สวมใส่ · บันทึกด้วยมือ', 'ウェアラブルなし・手動入力'],
    simple: ['Simple', 'แบบง่าย', 'シンプル'], technical: ['Technical', 'แบบละเอียด', '詳細'],
    why: ['Why?', 'ทำไม?', 'なぜ？'], nextStep: ['Next step', 'ขั้นตอนถัดไป', '次の一歩'], retestNow: ['Re-test now', 'วัดซ้ำตอนนี้', '今すぐ再測定'], retestAt: ['Re-test at', 'วัดซ้ำเวลา', '再測定時刻'],
    disclaimer: ['Suggestion, not a medical diagnosis.', 'เป็นคำแนะนำ ไม่ใช่การวินิจฉัยทางการแพทย์', '提案であり、医学的診断ではありません。'],
    dueMed: ['Due medication', 'ยาที่ถึงเวลา', '服薬予定'], markTaken: ['Mark as taken', 'กินแล้ว', '服用済みにする'], allTaken: ['All scheduled doses taken so far today', 'กินยาครบตามเวลาแล้ววันนี้', '今日の予定分はすべて服用済み'], nextDose: ['Next dose', 'ยาครั้งถัดไป', '次の服薬'],
    followUp: ['Upcoming follow-up', 'นัดติดตามครั้งถัดไป', '次回の受診'], accessReq: ['wants to view your', 'ขอดู', 'があなたの次の閲覧を希望：'], allow24: ['Allow for 24h', 'อนุญาต 24 ชม.', '24時間許可'], allow: ['Allow', 'อนุญาต', '許可'], decline: ['Decline', 'ปฏิเสธ', '拒否'],
    sos: ['SOS', 'SOS'], sosTitle: ['Send help alert?', 'ส่งสัญญาณขอความช่วยเหลือ?', 'ヘルプアラートを送りますか？'], sosBody: ['Your primary contact and care team will be alerted with your location and latest readings.', 'ผู้ติดต่อหลักและทีมดูแลจะได้รับแจ้งพร้อมตำแหน่งและค่าล่าสุด', '主な連絡先とケアチームに、位置情報と最新の測定値付きで通知します。'], sosSend: ['Sending in', 'ส่งใน', '送信まで'], cancel: ['Cancel', 'ยกเลิก', 'キャンセル'], sendNow: ['Send now', 'ส่งทันที', '今すぐ送信'], imOk: ["I'm OK — cancel alert", 'ฉันปลอดภัย — ยกเลิก', '大丈夫 — アラートを取り消す'],
    helpSent: ['Help alert sent', 'ส่งสัญญาณขอความช่วยเหลือแล้ว', 'ヘルプアラートを送信しました'],
    // log
    deviceFeed: ['Connected device feed', 'ข้อมูลจากอุปกรณ์ที่เชื่อมต่อ', '接続機器のデータ'], syncNow: ['Sync now', 'ซิงก์ตอนนี้', '今すぐ同期'], steps: ['Steps today', 'ก้าววันนี้', '今日の歩数'], sleep: ['Sleep last night', 'การนอนเมื่อคืน', '昨夜の睡眠'], heartRate: ['Heart rate', 'ชีพจร', '心拍数'],
    manualEntry: ['Manual entry', 'บันทึกด้วยตนเอง', '手動入力'], manualLead: ['For devices that are not connected to the cloud.', 'สำหรับอุปกรณ์ที่ไม่ได้เชื่อมต่อคลาวด์', 'クラウドにつながっていない機器用。'],
    bp: ['Blood pressure', 'ความดันโลหิต', '血圧'], spo2: ['Oxygen (SpO2)', 'ออกซิเจน (SpO2)', '酸素（SpO2）'], glucose: ['Blood glucose', 'น้ำตาลในเลือด', '血糖値'], pain: ['Pain', 'ความปวด', '痛み'], fastingTag: ['Fasting morning', 'งดอาหารตอนเช้า', '朝の空腹時'], source: ['Device', 'อุปกรณ์', '機器'],
    save: ['Save & check', 'บันทึกและตรวจ', '保存して確認'], checkin: ['Weekly check-in', 'เช็กอินรายสัปดาห์', '週1回のチェックイン'], nightPain: ['Pain at night this week?', 'สัปดาห์นี้ปวดตอนกลางคืนไหม?', '今週、夜間に痛みはありましたか？'], walkDist: ['How far can you walk?', 'เดินได้ไกลแค่ไหน?', 'どのくらい歩けますか？'], yes: ['Yes', 'ใช่', 'はい'], no: ['No', 'ไม่', 'いいえ'],
    redflags: ['Any of these?', 'มีอาการเหล่านี้ไหม?', '次のうち当てはまるものは？'], voice: ['Voice note', 'บันทึกเสียง', '音声メモ'], record: ['Tap to record', 'แตะเพื่ออัด', 'タップして録音'], recording: ['Recording…', 'กำลังอัด…', '録音中…'], transcript: ['Transcript (editable)', 'ข้อความ (แก้ไขได้)', '文字起こし（編集可）'], saveNote: ['Save note', 'บันทึก', 'メモを保存'],
    result: ['Result', 'ผลลัพธ์', '結果'],
    // meds
    activeRx: ['Active prescriptions', 'ใบสั่งยาที่ใช้อยู่', '服用中の処方'], scan: ['Scan drug label', 'สแกนฉลากยา', '薬のラベルをスキャン'], refill: ['Refill', 'เติมยา', '補充'], daysLeft: ['days left', 'วันที่เหลือ', '日分残り'], requestRefill: ['Request refill', 'ขอเติมยา', '補充を依頼'], refillSoon: ['Refill soon', 'ใกล้หมด', 'まもなく補充'],
    ocrLead: ["Point the camera at the label or pill box — no need to type English drug names.", 'ถ่ายฉลากหรือกล่องยา ไม่ต้องพิมพ์ชื่อยาภาษาอังกฤษ', 'ラベルや薬箱にカメラを向けるだけ — 英語の薬名を入力する必要はありません。'], pickSample: ['Pick a sample label or upload a photo', 'เลือกฉลากตัวอย่างหรืออัปโหลดรูป', 'サンプルラベルを選ぶか写真をアップロード'], scanning: ['Reading label…', 'กำลังอ่านฉลาก…', 'ラベルを読み取り中…'],
    // sharing
    careTeam: ['Care team', 'ทีมดูแล', 'ケアチーム'], primary: ['Primary contact', 'ผู้ติดต่อหลัก', '主な連絡先'], makePrimary: ['Make primary', 'ตั้งเป็นหลัก', '主な連絡先にする'], remove: ['Remove', 'ลบ', '削除'], addMember: ['Add to care team', 'เพิ่มในทีมดูแล', 'ケアチームに追加'], level: ['Access', 'สิทธิ์', 'アクセス'],
    clinicPass: ['Temporary clinic pass', 'บัตรผ่านคลินิกชั่วคราว', '一時クリニックパス'], passLead: ['A 24-hour, read-only pass for a doctor you are visiting.', 'บัตรผ่าน 24 ชม. แบบอ่านอย่างเดียว สำหรับแพทย์ที่ไปพบ', '受診先の医師用の24時間・閲覧のみのパス。'], generate: ['Generate 24h pass', 'สร้างบัตร 24 ชม.', '24時間パスを発行'], expiresIn: ['expires in', 'หมดอายุใน', '有効期限まで'], copy: ['Copy', 'คัดลอก', 'コピー'], copied: ['Copied', 'คัดลอกแล้ว', 'コピーしました'],
    auditLog: ['Who viewed my record', 'ใครเข้าดูข้อมูลของฉัน', '記録を閲覧した人'], chainOk: ['Tamper-evident log verified', 'ตรวจสอบบันทึกแล้ว ไม่ถูกแก้ไข', '改ざん検知ログを確認済み'], chainBad: ['Log chain broken', 'บันทึกถูกแก้ไข', 'ログチェーンが壊れています'], requests: ['Access requests', 'คำขอสิทธิ์', 'アクセスリクエスト'],
    // family
    largeText: ['Large text', 'ตัวอักษรใหญ่', '大きな文字'], colorView: ['Simple colours', 'สีอย่างเดียว', '色だけ表示'], numbersView: ['Full numbers', 'ตัวเลขเต็ม', '数値表示'], locked: ['Ask for access', 'ขอสิทธิ์', 'アクセスを依頼'],
    helpNeeded: ['Help needed', 'ต้องการความช่วยเหลือ', '助けが必要'], medicine: ['Medicine', 'ยา', '薬'], nextCheck: ['Next check', 'ตรวจครั้งถัดไป', '次の確認'], taken: ['Taken', 'กินแล้ว', '服用済み'], due: ['Due', 'ถึงเวลา', '予定'], missed: ['Missed', 'พลาด', '飲み忘れ'],
    callPt: ['Call', 'โทร', '電話'], lineMsg: ['Send LINE message', 'ส่งข้อความ LINE', 'LINEで送る'], escalate: ['Escalate to hospital', 'แจ้งโรงพยาบาล', '病院へ連絡'], advice: ['What helps today', 'สิ่งที่ช่วยได้วันนี้', '今日役立つこと'],
    allGood: ['All good today', 'วันนี้ปกติดี', '今日は良好'], youArePrimary: ['You are the primary contact', 'คุณคือผู้ติดต่อหลัก', 'あなたが主な連絡先です'], notifiedVia: ['Sent to', 'ส่งถึง', '送信先'],
    witnessed: ['Witnessed medication', 'ยืนยันการกินยา', '服薬の目視確認'], sawSwallow: ['I visually saw them swallow the medicine', 'ฉันเห็นเขากลืนยาด้วยตาตัวเอง', '飲み込むのをこの目で確認しました'], confirm: ['Confirm', 'ยืนยัน', '確認'], refused: ['Refused', 'ไม่ยอมกิน', '拒否'], hidden: ['Found hidden', 'พบยาซ่อน', '隠していた'],
    quickLog: ['Daily care quick-log', 'บันทึกการดูแลประจำวัน', '毎日の介護クイック記録'], eating: ['Eating properly', 'กินได้ดี', 'しっかり食べた'], restless: ['Restless / irritable', 'กระสับกระส่าย/หงุดหงิด', '落ち着きがない / いらいら'], night: ['Night waking', 'ตื่นกลางคืน', '夜中に起きる'], backpain: ['Back pain', 'ปวดหลัง', '腰痛'], other: ['Other', 'อื่นๆ', 'その他'], fall: ['Fall / wandering risk', 'เสี่ยงหกล้ม/เดินหาย', '転倒 / 徘徊リスク'], todayLogs: ['Today', 'วันนี้', '今日'],
    days7: ['Last 7 days', '7 วันที่ผ่านมา', '過去7日間'], digest: ['Evening summary mode', 'โหมดสรุปตอนเย็น', '夕方まとめモード'], digestLead: ['Non-urgent updates are batched into one digest at 20:00. Act and Emergency alerts still come straight away.', 'รวมเรื่องไม่เร่งด่วนส่งครั้งเดียวตอน 20:00 เรื่องต้องทำและฉุกเฉินยังแจ้งทันที', '急ぎでない更新は20:00に1回のまとめで届きます。対応・緊急のアラートはすぐに届きます。'], reqTech: ['Request detailed technical view', 'ขอดูข้อมูลละเอียด', '詳細な技術ビューを依頼'], pending: ['Waiting for approval', 'รออนุมัติ', '承認待ち'],
    // clinician
    hisReady: ['HIS / HL7 FHIR Sync Ready', 'พร้อมซิงก์ HIS / HL7 FHIR', 'HIS / HL7 FHIR 同期準備完了'], fhir: ['Preview FHIR bundle', 'ดู FHIR bundle', 'FHIR Bundleをプレビュー'], readOnly: ['Read-only pass', 'สิทธิ์อ่านอย่างเดียว', '閲覧のみパス'],
    allergies: ['Allergies', 'แพ้ยา', 'アレルギー'], critMeds: ['Critical medications', 'ยาที่ต้องระวัง', '要注意の薬'], vitals: ['Latest vitals', 'สัญญาณชีพล่าสุด', '最新のバイタル'], caregiver: ['Main caregiver', 'ผู้ดูแลหลัก', '主な介護者'], cc: ['Chief complaint', 'อาการสำคัญ', '主訴'], firstTx: ['First treatment received', 'การรักษาเบื้องต้น', '初期治療'],
    synthesis: ['Pre-visit synthesis', 'สรุปก่อนตรวจ', '受診前サマリー'], synthDisc: ['Summary built strictly from recorded data. Clinical decisions remain with the treating physician.', 'สรุปจากข้อมูลที่บันทึกเท่านั้น การตัดสินใจทางคลินิกเป็นของแพทย์ผู้รักษา', '記録されたデータのみから作成したサマリーです。臨床判断は担当医が行います。'],
    escalations: ['Incoming escalations', 'การแจ้งเข้ามา', '届いたエスカレーション'], ack: ['Acknowledge', 'รับทราบ', '確認済みにする'], noAccess: ['No active access to this record', 'ยังไม่มีสิทธิ์เข้าดูระเบียนนี้', 'この記録へのアクセス権がありません'], requestAccess: ['Request 24h access', 'ขอสิทธิ์ 24 ชม.', '24時間アクセスを依頼'], redeem: ['Use clinic pass', 'ใช้บัตรผ่าน', 'クリニックパスを使う'],
    trendTitle: ['Home readings against the 30-day baseline', 'ค่าที่บ้านเทียบค่าพื้นฐาน 30 วัน', '自宅の測定値と30日基準値の比較'], readingsToday: ['Readings today · source & trust', 'ค่าวันนี้ · แหล่งและความน่าเชื่อถือ', '今日の測定値・情報源と信頼性'],
    measure: ['Measure', 'รายการ', '項目'], onset: ['Onset', 'เริ่มต้น', '発症時'], repeat: ['Repeat', 'วัดซ้ำ', '再測定'], baseline30: ['30-day baseline', 'ค่าพื้นฐาน 30 วัน', '30日基準値'], srcVer: ['Source & verification', 'แหล่งและการยืนยัน', '情報源と検証状況'],
    filters: ['Filter', 'ตัวกรอง', 'フィルター'], fAll: ['All events', 'ทั้งหมด', 'すべて'], fAdm: ['Hospital admissions (MIMIC-IV)', 'การนอนโรงพยาบาล (MIMIC-IV)', '入院（MIMIC-IV）'], fFlare: ['Home flare-ups', 'อาการกำเริบที่บ้าน', '自宅での再燃'], fBeh: ['Behavioral logs', 'บันทึกพฤติกรรม', '行動記録'], fMed: ['Medication changes', 'การเปลี่ยนยา', '薬の変更'],
    media: ['Secure clinical media', 'สื่อทางคลินิกที่ปลอดภัย', '安全な臨床メディア'], upload: ['Upload photo', 'อัปโหลดรูป', '写真をアップロード'], thresholds: ['Patient-specific alert thresholds', 'เกณฑ์แจ้งเตือนเฉพาะผู้ป่วย', '患者別のアラート閾値'], thLead: ['Tune limits so routine changes stay at home and only real problems reach the OPD/ER.', 'ปรับเกณฑ์ให้การเปลี่ยนแปลงเล็กน้อยไม่ถึง OPD/ER', '日常の変化は自宅で留め、本当の問題だけが外来/救急に届くよう閾値を調整します。'], saveTh: ['Save thresholds', 'บันทึกเกณฑ์', '閾値を保存'],
    close: ['Close', 'ปิด', '閉じる'], loggedView: ['This view is logged', 'การเข้าดูนี้ถูกบันทึก', 'この閲覧は記録されます'], signedIn: ['Signed in as', 'เข้าสู่ระบบเป็น', 'ログイン中：'], encrypted: ['Encrypted · AES-256 at rest · TLS 1.3', 'เข้ารหัส · AES-256 · TLS 1.3', '暗号化・保存時AES-256・TLS 1.3']
  };
})();
