-- Migration: 0002_seed_placeholders
-- Seeds initial extensible subjects, levels, editable placeholder CMS content, FAQs, sample courses/sessions, and site settings.
-- NOTE: No invented qualifications, testimonials, exam statistics, addresses, phones, or binding legal claims are included.

INSERT OR IGNORE INTO school_levels (id, code, name_zh, name_en, sort_order, is_active) VALUES
  ('lvl_s4', 'S4', '中四', 'Secondary 4 (S4)', 1, 1),
  ('lvl_s5', 'S5', '中五', 'Secondary 5 (S5)', 2, 1),
  ('lvl_s6', 'S6', '中六', 'Secondary 6 (S6)', 3, 1);

INSERT OR IGNORE INTO subjects (id, code, name_zh, name_en, accent_color, sort_order, is_active) VALUES
  ('sub_math', 'MATH', '數學', 'Mathematics', '#1E3A8A', 1, 1),
  ('sub_phys', 'PHYS', '物理', 'Physics', '#0F766E', 2, 1);

-- Site Settings (All missing business details clearly marked as editable placeholders)
INSERT OR IGNORE INTO site_settings (key, value_json) VALUES
  ('branding', '{"logoR2Key":"","brandNameZh":"李Sir教室","brandNameEn":"Li Sir Classroom","taglineZh":"中學數學及物理面授小班教室","taglineEn":"Face-to-Face Secondary Mathematics & Physics Tutorial Centre"}'),
  ('contact', '{"addressZh":"[待填寫：面授教室地址 — 請於管理後台設定]","addressEn":"[Placeholder: Physical Classroom Address — Update in Admin Settings]","email":"[placeholder-email@example.com]","phone":"[待填寫：聯絡電話]","hoursZh":"[待填寫：辦公及課堂時間]","hoursEn":"[Placeholder: Opening & Class Hours]","socialLinks":{"facebook":"","instagram":"","whatsapp":""}}'),
  ('payments', '{"fps":{"enabled":true,"accountName":"[Placeholder: FPS Account Name]","accountId":"[Placeholder: FPS ID / Phone]","instructionsZh":"請於轉數快（FPS）備註欄填寫報名參考編號及學生姓名，完成後上載付款截圖或收據。","instructionsEn":"Please enter your Registration Reference Number and Student Name in the FPS remark, then upload your receipt.","qrR2Key":""},"alipay":{"enabled":true,"accountName":"[Placeholder: AlipayHK Merchant / Account]","accountId":"[Placeholder: AlipayHK Account]","instructionsZh":"請使用 AlipayHK 掃描二維碼或轉賬至指定賬戶，並於此頁上載付款收據。","instructionsEn":"Please pay via AlipayHK and upload your payment confirmation screenshot or PDF receipt here.","qrR2Key":""},"wechat_pay":{"enabled":true,"accountName":"[Placeholder: WeChat Pay HK Account]","accountId":"[Placeholder: WeChat Pay ID]","instructionsZh":"請使用微信支付香港（WeChat Pay HK）完成轉賬並上載付款紀錄截圖。","instructionsEn":"Please complete transfer via WeChat Pay HK and upload your payment receipt screenshot.","qrR2Key":""},"defaultDeadlineHours":48}'),
  ('general', '{"defaultLanguage":"zh-HK","timezone":"Asia/Hong_Kong","calendarDefaultView":"dayGridMonth","allowWaitlist":true,"dataRetentionDays":365,"emailNotifications":{"registrationAck":true,"welcomeEmail":true,"receiptAck":true,"paymentConfirm":true,"paymentReject":true,"classReminders":true,"paymentDeadlineReminders":true,"scheduleChanges":true,"ownerNewRegAlert":true,"ownerEnquiryAlert":true}}');

-- Bilingual Content Pages (Strictly editable placeholders, zero invented credentials)
INSERT OR IGNORE INTO content_pages (id, slug, title_zh, title_en, sections_json_zh, sections_json_en) VALUES
  (
    'page_home',
    'home',
    '李Sir教室｜中學數學及物理面授課程',
    'Li Sir Classroom | Secondary Mathematics & Physics',
    '{"heroKicker":"面授小班教學 · 中四至中六","heroHeadline":"以清晰物理思維與嚴謹數學推演，建立穩固高中根基","heroSubheadline":"李Sir教室專注中學數學及物理面授課堂，強調概念理解、解題邏輯與即時堂上指導，陪伴學生循序漸進掌握核心課題。","heroCtaPrimary":"瀏覽課程時間表","heroCtaSecondary":"查看所有課程","philosophyLead":"我們相信數學與物理並非死記公式，而是理解世界運作與訓練嚴謹思考的過程。","whyTitle":"為何選擇李Sir教室面授課堂","whyItems":[{"title":"專注面授互動","description":"課堂堅持實體面授，導師能即時觀察學生運算步驟與思考盲點，即場解答疑問。"},{"title":"結構化課程編排","description":"按年級、週次與節數分層教授核心概念及題型拆解，協助學生建立清晰溫習脈絡。"},{"title":"中英對照概念解說","description":"照顧不同學校教學語言需要，確保學生準確理解題目字眼與答題要求。"},{"title":"透明時間表與報名流程","description":"家長及學生可隨時透過公開日曆查閱開課日期、名額狀態及完成報名與收據核實。"}]}',
    '{"heroKicker":"Face-to-Face Small Group · Secondary 4–6","heroHeadline":"Building Rigorous Mathematical Reasoning & Physical Intuition in Person","heroSubheadline":"Li Sir Classroom is a dedicated face-to-face tutorial centre for Secondary 4–6 Mathematics and Physics, focused on conceptual clarity, structured problem-solving, and attentive classroom guidance.","heroCtaPrimary":"View Class Calendar","heroCtaSecondary":"Explore Courses","philosophyLead":"We believe Mathematics and Physics are not about memorising formulas, but developing disciplined reasoning and genuine conceptual understanding.","whyTitle":"Why Study at Li Sir Classroom","whyItems":[{"title":"Dedicated Face-to-Face Instruction","description":"In-person lessons allow immediate observation of student working steps and prompt clarification of misconceptions."},{"title":"Structured Weekly Progression","description":"Courses are organised by level, week, and session so students follow a clear, cumulative study sequence."},{"title":"Bilingual Conceptual Precision","description":"Supportive explanations bridging Traditional Chinese and English terminology for school examinations."},{"title":"Clear Scheduling & Enrolment","description":"Parents and students can inspect upcoming regular and special courses on the public calendar and submit receipts seamlessly."}]}'
  ),
  (
    'page_about',
    'about',
    '關於我們｜李Sir教室',
    'About Us | Li Sir Classroom',
    '{"intro":"李Sir教室是一所專注中學數學與物理的實體面授補習教室。我們重視面授課堂中的即時交流與專注氛圍，為中四至中六學生提供具系統的學習支援。","background":"[待填寫：教室背景與創辦理念詳情 — 請於管理後台 CMS 編輯真實教室歷程。]","mission":"協助中學生從根本理解數學及物理概念，培養獨立思考與有條理的解題習慣。","vision":"成為讓學生安心發問、讓家長放心託付的專科面授學習空間。","values":["概念為本，拒絕盲目操練","面授交流，即時回饋","誠實溝通，清晰教學","尊重每位學生的學習節奏"],"teacherPlaceholder":"[待填寫：導師簡介及背景資料 — 請於管理後台填寫，切勿使用未經核實資料。]"}',
    '{"intro":"Li Sir Classroom is a dedicated physical face-to-face tutorial centre focusing on Secondary Mathematics and Physics. We value direct classroom interaction and a focused study environment for S4–S6 students.","background":"[Placeholder: Centre background and founding story — Please edit with verified details in the Admin CMS.]","mission":"To help secondary students grasp core mathematical and physical principles from first concepts while cultivating clear, structured problem-solving habits.","vision":"To provide a trustworthy, calm, face-to-face learning space where students feel confident asking questions and building mastery.","values":["Concepts before rote memorisation","Direct in-person feedback","Clarity and academic rigour","Respect for individual learning pace"],"teacherPlaceholder":"[Placeholder: Teacher profile & background — Edit in Admin CMS with verified information.]"}'
  ),
  (
    'page_philosophy',
    'philosophy',
    '教學理念｜李Sir教室',
    'Teaching Philosophy | Li Sir Classroom',
    '{"rationale":"高中數學及物理課題環環相扣，若僅背誦步驟而未理解背後原理，面對變形題目時便容易失分。我們著重先建立定義與物理圖像，再進階至綜合應用。","methodology":"每節課堂按「核心概念釐清 → 經典例題拆解 → 課堂即時練習 → 常見錯誤分析」四個階段推進，讓學生在堂內消化關鍵技巧。","objectives":["準確理解定義、定理與物理定律的適用條件","學會有條理地寫出清晰、合乎評分標準的推演步驟","識別題目關鍵字眼並選擇合適解題策略","建立穩定應試心態與自我檢查習慣"],"lessonStructure":"常規課程每週按主題進度教授，配合特別重溫班及假期專題班（例如聖誕專題溫習班）針對重點課題作深度鞏固。","whyValuable":"面授教學讓導師能從學生的表情、筆記與即堂算式判斷理解程度，這正是純粹觀看錄影無法取代的學習價值。"}',
    '{"rationale":"Senior secondary Mathematics and Physics topics are deeply interconnected. Memorising isolated steps without understanding underlying principles leads to difficulty when tackling unfamiliar exam variations. We establish definitions and physical intuition first, then build towards multi-step applications.","methodology":"Each face-to-face lesson progresses through four structured stages: Core Concept Clarification, Worked Example Analysis, Guided In-Class Practice, and Common Pitfall Review.","objectives":["Understand the exact conditions under which definitions, theorems, and physical laws apply","Present clear, logical, marking-scheme-aligned working steps","Identify question cues and select effective solving strategies","Develop steady exam habits and systematic self-checking"],"lessonStructure":"Regular courses follow a progressive weekly and session structure, complemented by special and seasonal courses (such as Christmas intensive workshops) for targeted consolidation.","whyValuable":"In-person teaching lets the instructor observe student working steps and hesitation in real time—immediate diagnostic feedback that passive video platforms cannot replace."}'
  ),
  (
    'page_contact',
    'contact',
    '聯絡我們｜李Sir教室',
    'Contact Us | Li Sir Classroom',
    '{"intro":"歡迎家長或學生就課程內容、時間表安排及報名事宜與我們聯絡。提交查詢後，我們會盡快透過電郵或電話回覆。","mapNote":"[待填寫：前往教室交通指引及大廈入口說明 — 請於管理後台更新]"}',
    '{"intro":"Parents and students are welcome to contact us regarding course syllabi, class schedules, and enrolment enquiries. After submitting the form, we will respond via email or telephone as soon as possible.","mapNote":"[Placeholder: Directions and building entrance notes — Update in Admin CMS]"}'
  ),
  (
    'page_privacy',
    'privacy',
    '私隱政策及收集個人資料聲明｜李Sir教室',
    'Privacy Policy & Personal Information Collection Statement | Li Sir Classroom',
    '{"draftNotice":"重要提示：本頁面目前為系統預設範本，尚未構成正式法律意見。教室負責人於網站正式啟用前，必須檢視並核實所有資料收集、保留期限及聯絡詳情，確保符合香港《個人資料（私隱）條例》（第486章）要求。","purpose":"李Sir教室（下稱「本教室」）收集學生姓名、就讀學校、年級，以及家長／監護人姓名、電郵地址、聯絡電話及關係資料，僅用於處理課程報名、核實學費付款收據、安排上課通知、發出課程調動或緊急聯絡之用。","minors":"由於本教室服務對象包括十八歲以下的中學生，所有報名均須由家長／監護人知悉及同意後方可提交。我們不會收集身份證號碼、完整出生日期或家庭住址等非必要敏感資料。","receipts":"上載之付款收據（JPG、PNG 或 PDF）只會儲存於受嚴格存取控制的私人儲存空間，不設公開連結，僅供教室授權管理員核實付款之用。","retention":"[待核實：個人資料保留期限（系統預設參考為報名結束或最後聯絡後 365 日），請負責人按實際營運需要確認。]","rights":"家長／監護人及資料當事人有權要求查閱、更正或刪除本教室所持有的個人資料。如有查詢，請透過「聯絡我們」頁面提供的資料與本教室聯絡。"}',
    '{"draftNotice":"Important Notice: This page currently contains a draft template and does not constitute formal legal advice. Before public launch, the centre owner must review and verify all data collection purposes, retention periods, and contact particulars to ensure compliance with the Hong Kong Personal Data (Privacy) Ordinance (Cap. 486).","purpose":"Li Sir Classroom collects student name, school, secondary level, and parent/guardian name, email, telephone number, and relationship solely for processing course enrolments, verifying manual tuition payment receipts, sending class schedules/reminders, and urgent parent contact.","minors":"Because our centre serves secondary school students including minors under 18, enrolments require parent/guardian acknowledgement and consent. We deliberately do not collect HKID numbers, exact dates of birth, or home addresses.","receipts":"Uploaded payment receipts (JPG, PNG, or PDF) are stored in access-restricted private object storage with no public URLs and are accessible solely to the authenticated centre administrator for payment verification.","retention":"[Placeholder to Verify: Personal data retention period (provisional system default: 365 days after course completion or last interaction). Please confirm before launch.]","rights":"Parents/guardians and data subjects have the right to request access to, correction of, or deletion of personal data held by us. Please contact the data enquiry contact listed on the Contact Us page."}'
  )
;

-- Sample Editable FAQs
INSERT OR IGNORE INTO faqs (id, question_zh, question_en, answer_zh, answer_en, sort_order, is_published) VALUES
  (
    'faq_1',
    '李Sir教室是網上課程還是實體面授課程？',
    'Are classes at Li Sir Classroom online or face-to-face?',
    '本教室專注實體面授小班教學，並非網上學習平台。所有常規課堂及特別課程均於教室面授進行，確保師生即時互動。',
    'Li Sir Classroom is strictly a physical, face-to-face tutorial centre—not an online learning platform. All regular and special courses are conducted in person.',
    1,
    1
  ),
  (
    'faq_2',
    '如何報名及繳交學費？',
    'How do I register and pay for a course?',
    '請於「課程時間表」或「課程一覽」選擇合適課程並填寫報名表。提交後系統會顯示參考編號及轉數快（FPS）、AlipayHK 或 WeChat Pay 付款指示。完成轉賬後，請於同一頁面或憑參考編號上載付款收據，待管理員人手核實後即會確認名額。',
    'Select a course from the Calendar or Courses page and complete the registration form. You will receive a reference number and manual payment instructions (FPS, AlipayHK, or WeChat Pay). After payment, upload your receipt for manual administrator verification.',
    2,
    1
  ),
  (
    'faq_3',
    '上載付款收據後會即時確認報名嗎？',
    'Is my registration confirmed immediately after uploading a receipt?',
    '不會。上載收據後，報名狀態會更新為「已提交收據／待核實」。教室管理員會在核對轉賬紀錄後人手確認您的報名。',
    'No. Uploading a receipt updates your status to Receipt Submitted / Awaiting Verification. The centre owner manually verifies each payment before confirming the seat.',
    3,
    1
  ),
  (
    'faq_4',
    '如果課程名額已滿怎麼辦？',
    'What happens if a course reaches full capacity?',
    '視乎該課程設定，已滿額的課程會顯示為「候補名單」或「名額已滿」。若設有候補名單，您仍可提交登記資料，有空缺時我們會按次序聯絡。',
    'Depending on the course settings, full courses display either Waitlist or Full. When waitlist is enabled, you may submit your details and we will contact you if a place opens.',
    4,
    1
  );

-- Sample Published Announcement (Placeholder notice)
INSERT OR IGNORE INTO announcements (id, title_zh, title_en, body_zh, body_en, category, is_published, published_at) VALUES
  (
    'ann_welcome',
    '歡迎瀏覽李Sir教室新學期課程時間表（可於管理後台編輯）',
    'Welcome to Li Sir Classroom — New Term Schedule Open (Editable in Admin)',
    '中四至中六數學及物理常規課程及特別專題班現已載於公開課程時間表。請注意：目前部份教室地址、電話及學費屬待更新範本，管理員可隨時於後台更改。',
    'Regular and special courses for S4–S6 Mathematics and Physics are now listed on our public calendar. Note: Placeholder venue, contact, and fee entries can be updated directly by the owner in the Admin Dashboard.',
    'general',
    1,
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  );

-- Sample Courses & Sessions (using clear editable placeholders for venue, teacher, and fee)
INSERT OR IGNORE INTO courses (
  id, slug, subject_id, level_id, week_number, session_number, course_type, season_tag,
  title_zh, title_en, description_zh, description_en, rationale_zh, rationale_en,
  objectives_zh, objectives_en, duration_minutes, venue_zh, venue_en, teacher_info_zh, teacher_info_en,
  fee_hkd, fee_note_zh, fee_note_en, max_capacity, waitlist_enabled, enrolment_status, is_published, is_archived, image_r2_key
) VALUES
  (
    'crs_s4_math_w1s1',
    's4-math-quadratic-w1-s1',
    'sub_math',
    'lvl_s4',
    1,
    1,
    'regular',
    '',
    '中四數學常規班：一元二次方程與圖像基礎',
    'S4 Mathematics Regular: Quadratic Equations & Graph Foundations',
    '深入講解一元二次方程的根與係數關係、配方法及抛物線圖像特徵，建立中四代數核心基礎。',
    'Comprehensive face-to-face grounding in quadratic roots, completing the square, and parabolic graph transformations for S4 Mathematics.',
    '二次函數是整個高中數學的基石，直接影響往後多項式、不等式及微積分理解。',
    'Quadratic functions form the cornerstone of senior secondary algebra and underpin polynomials, inequalities, and later calculus.',
    '掌握判別式分析；熟練配方法求極值；準確繪畫及解讀二次圖像。',
    'Master discriminant analysis; apply completing the square fluently; sketch and interpret quadratic graphs accurately.',
    90,
    '[待填寫：課室地點 A — 請於後台修改]',
    '[Placeholder: Classroom Venue A — Edit in Admin]',
    '[待填寫：導師資料（可選）]',
    '[Placeholder: Teacher Info (Optional)]',
    0,
    '[待設定學費 — 請於管理後台填寫實際港幣學費]',
    '[Placeholder Fee — Set actual HKD fee in Admin]',
    16,
    1,
    'open',
    1,
    0,
    'default-math'
  ),
  (
    'crs_s5_phys_w1s2',
    's5-physics-waves-optics-w1-s2',
    'sub_phys',
    'lvl_s5',
    1,
    2,
    'regular',
    '',
    '中五物理常規班：波動現象、折射與干涉專題',
    'S5 Physics Regular: Wave Motion, Refraction & Interference',
    '以實體圖解及實驗概念剖析橫波與縱波性質、Snell 定律、全內反射及雙縫干涉條紋。',
    'In-person conceptual and problem-solving workshop covering transverse/longitudinal waves, Snell''s law, total internal reflection, and interference.',
    '波動與光學概念抽象，透過面授即時繪圖與推導，有助避免常見正負號與相位差誤解。',
    'Wave and optics questions often trip students on phase and path-difference reasoning; live whiteboard derivation resolves these early.',
    '區分波形圖與振動圖；運用折射及全內反射條件；計算干涉極大極小位置。',
    'Distinguish displacement-distance and displacement-time graphs; apply refraction and TIR conditions; solve interference fringe problems.',
    90,
    '[待填寫：課室地點 A — 請於後台修改]',
    '[Placeholder: Classroom Venue A — Edit in Admin]',
    '[待填寫：導師資料（可選）]',
    '[Placeholder: Teacher Info (Optional)]',
    0,
    '[待設定學費 — 請於管理後台填寫實際港幣學費]',
    '[Placeholder Fee — Set actual HKD fee in Admin]',
    16,
    1,
    'open',
    1,
    0,
    'default-physics'
  ),
  (
    'crs_s6_math_xmas',
    's6-math-christmas-intensive-w1-s1',
    'sub_math',
    'lvl_s6',
    1,
    1,
    'special',
    'Christmas',
    '中六數學聖誕特別班：空間幾何與概率綜合訓練',
    'S6 Mathematics Christmas Special: 3D Geometry & Probability Intensive',
    '聖誕假期限定面授專題班，集中處理中六長題目常見的立體幾何夾角及條件概率拆題思路。',
    'Seasonal Christmas face-to-face intensive targeting 3D trigonometry angles and conditional probability structured questions for S6.',
    '於假期前集中整合跨課題題型，協助中六學生建立清晰的長題目分段搶分策略。',
    'Consolidates high-weight cross-topic Section B problems before mocks with step-by-step reasoning checks.',
    '掌握立體直角三角形投影法；釐清排列組合與條件概率分類；提升作答完整性。',
    'Construct accurate 3D right-angled projections; avoid overcounting in combinatorics and conditional probability.',
    120,
    '[待填寫：課室地點 B — 請於後台修改]',
    '[Placeholder: Classroom Venue B — Edit in Admin]',
    '[待填寫：導師資料（可選）]',
    '[Placeholder: Teacher Info (Optional)]',
    0,
    '[待設定學費 — 請於管理後台填寫實際港幣學費]',
    '[Placeholder Fee — Set actual HKD fee in Admin]',
    14,
    1,
    'open',
    1,
    0,
    'default-math'
  ),
  (
    'crs_s6_phys_w2s1',
    's6-physics-electromagnetism-w2-s1',
    'sub_phys',
    'lvl_s6',
    2,
    1,
    'regular',
    '',
    '中六物理常規班：電磁感應與交流電系統分析',
    'S6 Physics Regular: Electromagnetic Induction & AC Circuits',
    '全面梳理法拉第定律、楞次定律方向判斷、發電機原理及變壓器功率損耗計算。',
    'Focused S6 lesson on Faraday''s and Lenz''s laws, generator EMF waveforms, and transformer power transmission analysis.',
    '電磁學涉及三維方向判斷與文字闡述題，課堂特別訓練標準物理詞彙表達。',
    'Electromagnetism requires disciplined 3D vector reasoning and concise verbal explanations of Lenz''s law.',
    '準確判斷感生電流方向；分析磁通量變化率圖像；計算理想及非理想變壓器效率。',
    'Determine induced current direction reliably; interpret flux-time graphs; solve transformer transmission problems.',
    90,
    '[待填寫：課室地點 A — 請於後台修改]',
    '[Placeholder: Classroom Venue A — Edit in Admin]',
    '[待填寫：導師資料（可選）]',
    '[Placeholder: Teacher Info (Optional)]',
    0,
    '[待設定學費 — 請於管理後台填寫實際港幣學費]',
    '[Placeholder Fee — Set actual HKD fee in Admin]',
    16,
    1,
    'open',
    1,
    0,
    'default-physics'
  );

-- Scheduled physical sessions in Asia/Hong_Kong (+08:00 stored in ISO UTC)
-- Note: Dates anchored around Dec 2026 (current calendar period) so the public calendar immediately displays rich upcoming sessions!
INSERT OR IGNORE INTO course_sessions (id, course_id, session_label_zh, session_label_en, start_at, end_at, timezone, status) VALUES
  ('ses_1', 'crs_s4_math_w1s1', '第1節：根與係數及圖像基礎', 'Session 1: Roots & Graph Basics', '2026-12-12T02:00:00.000Z', '2026-12-12T03:30:00.000Z', 'Asia/Hong_Kong', 'scheduled'),
  ('ses_2', 'crs_s4_math_w1s1', '第2節：配方法與極值應用', 'Session 2: Completing the Square', '2026-12-19T02:00:00.000Z', '2026-12-19T03:30:00.000Z', 'Asia/Hong_Kong', 'scheduled'),
  ('ses_3', 'crs_s5_phys_w1s2', '第1節：波動圖像與折射定律', 'Session 1: Wave Graphs & Snell Law', '2026-12-13T06:00:00.000Z', '2026-12-13T07:30:00.000Z', 'Asia/Hong_Kong', 'scheduled'),
  ('ses_4', 'crs_s5_phys_w1s2', '第2節：全內反射與雙縫干涉', 'Session 2: TIR & Double-Slit Interference', '2026-12-20T06:00:00.000Z', '2026-12-20T07:30:00.000Z', 'Asia/Hong_Kong', 'scheduled'),
  ('ses_5', 'crs_s6_math_xmas', '聖誕特別班第1天：立體幾何投影', 'Christmas Special Day 1: 3D Geometry', '2026-12-22T02:30:00.000Z', '2026-12-22T04:30:00.000Z', 'Asia/Hong_Kong', 'scheduled'),
  ('ses_6', 'crs_s6_math_xmas', '聖誕特別班第2天：條件概率綜合', 'Christmas Special Day 2: Conditional Probability', '2026-12-23T02:30:00.000Z', '2026-12-23T04:30:00.000Z', 'Asia/Hong_Kong', 'scheduled'),
  ('ses_7', 'crs_s6_phys_w2s1', '第1節：法拉第及楞次定律', 'Session 1: Faraday & Lenz Laws', '2026-12-15T09:00:00.000Z', '2026-12-15T10:30:00.000Z', 'Asia/Hong_Kong', 'scheduled');
