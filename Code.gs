/**
 * ============================================================================
 * ระบบขอรับการสงเคราะห์และช่วยเหลือสาธารณภัย (Disaster Relief & Assistance System)
 * มาตรฐาน ปภ. · ระเบียบกระทรวงมหาดไทย พ.ศ. 2566 · พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)
 * Backend Core — Code.gs (ครบทั้ง 7 เฟสในไฟล์เดียว)
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. CONSTANTS & DATABASE SCHEMA (10 TABLES)
// ----------------------------------------------------------------------------

var APP_TIMEZONE = 'Asia/Bangkok';
var SESSION_TTL_SECONDS = 21600; // 6 ชั่วโมง
var DEFAULT_OFFICIAL_SLIDE_ID = '1B7ZJZuYpfGvECXOAnlu4kCTuEToxkkIk7rzsY5Kcq1E';

var SHEET_SCHEMAS = {
  Requests: [
    'request_code', 'fiscal_year', 'track_type', 'help_type', 'applicant_name',
    'national_id', 'phone', 'household_count', 'village', 'address',
    'house_ownership', 'incident_date', 'incident_detail', 'requested_support', 'photo_urls',
    'status', 'damage_detail', 'estimated_damage', 'survey_result', 'survey_photos',
    'surveyor_name', 'approved_amount', 'approved_items', 'committee_remark', 'posting_start_date',
    'posting_end_date', 'paid_date', 'fact_pdf_url', 'created_at', 'updated_at',
    'gps_coords', 'bank_name', 'bank_account_name', 'bank_account_no', 'vulnerable_groups',
    'house_floors', 'house_wall_type', 'house_roof_type', 'damage_level', 'informant_name',
    'informant_relation', 'damage_items_json', 'committee_team_json', 'doc_idcard_id', 'doc_house_reg_id',
    'doc_bankbook_id', 'auto_pdf_url', 'slide_pdfs_json', 'form_extra_json', 'doc_extra_id',
    'prefix', 'first_name', 'last_name', 'age', 'occupation',
    'incident_time', 'incident_end_date', 'incident_end_time', 'moo', 'road',
    'subdistrict', 'district', 'province', 'house_no_status', 'ownership_code',
    'help_cases', 'agri_summary', 'village_council_member', 'pdpa_consent_at', 'next_followup_date'
  ],
  Household_Members: [
    'member_id', 'request_code', 'full_name', 'age', 'relation',
    'occupation', 'monthly_income', 'injury_status', 'education', 'remark'
  ],
  Urgent_Reports: [
    'report_code', 'incident_date', 'incident_end_date', 'disaster_type', 'severity',
    'affected_villages', 'affected_households', 'affected_people', 'injured_count', 'death_count',
    'missing_count', 'damage_summary', 'estimated_cost', 'initial_relief', 'reporter_name',
    'pdf_url', 'created_at', 'evacuated_households', 'evacuated_people', 'building_damage_json',
    'agri_damage_json', 'public_damage_json', 'disaster_status', 'support_request_status', 'photo_urls'
  ],
  Timelines: [
    'timeline_id', 'request_code', 'status_title', 'description', 'action_by', 'created_at',
    'category', 'visibility', 'next_followup_date'
  ],
  SLA_Settings: [
    'step_key', 'step_name', 'track_type', 'max_days', 'unit'
  ],
  Budgets: [
    'fiscal_year', 'total_amount'
  ],
  Villages: [
    'village_id', 'village_name', 'moo_no'
  ],
  Help_Types: [
    'type_id', 'type_name', 'default_track'
  ],
  Users: [
    'username', 'password', 'full_name', 'position', 'role'
  ],
  Settings: [
    'key', 'value', 'description'
  ],
  Slide_Templates: [
    'template_id', 'template_name', 'slide_id', 'trigger_event',
    'override_doc_type', 'is_private', 'is_active', 'notes', 'created_at'
  ]
};

var TEXT_COLUMNS_BY_SHEET = {
  Requests: ['request_code', 'fiscal_year', 'national_id', 'phone', 'bank_account_no', 'gps_coords', 'doc_idcard_id', 'doc_house_reg_id', 'doc_bankbook_id', 'doc_extra_id', 'incident_date', 'incident_time', 'incident_end_date', 'incident_end_time', 'moo', 'ownership_code', 'pdpa_consent_at', 'next_followup_date', 'posting_start_date', 'posting_end_date', 'paid_date', 'created_at', 'updated_at'],
  Timelines: ['timeline_id', 'request_code', 'category', 'visibility', 'next_followup_date', 'created_at'],
  Urgent_Reports: ['report_code', 'incident_date', 'incident_end_date', 'created_at'],
  Villages: ['village_id', 'moo_no'],
  Users: ['username', 'password'],
  Settings: ['key', 'value'],
  Budgets: ['fiscal_year'],
  Slide_Templates: ['template_id', 'slide_id', 'trigger_event', 'override_doc_type', 'is_private', 'is_active', 'created_at']
};

var THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
var THAI_MONTHS_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

var DDPM_DISASTER_TYPES = [
  'อุทกภัย', 'วาตภัย', 'อัคคีภัย', 'ภัยแล้ง', 'ภัยหนาว',
  'ดินโคลนถล่ม', 'แผ่นดินไหว', 'โรคระบาด/ศัตรูพืช', 'สารเคมี/วัตถุอันตราย', 'ภัยอื่นๆ'
];

var DDPM_SEVERITIES = ['เล็กน้อย', 'ปานกลาง', 'รุนแรง', 'รุนแรงมาก'];

var DDPM_DAMAGE_CATEGORIES = [
  { key: 'living', label: '1. ด้านการดำรงชีพ (เครื่องนุ่งห่ม/เครื่องนอน/เครื่องครัว/อุปกรณ์การเรียน)' },
  { key: 'housing', label: '2. ด้านที่อยู่อาศัย (ค่าวัสดุซ่อมแซมที่อยู่อาศัยประจำ/ค่าเช่าบ้าน)' },
  { key: 'occupation', label: '3. ด้านการประกอบอาชีพ (เครื่องมือประกอบอาชีพ/เงินทุนประกอบอาชีพ)' },
  { key: 'agri_crop', label: '4. ด้านการเกษตร - พืชไร่/นาข้าว/พืชสวน' },
  { key: 'agri_livestock', label: '5. ด้านการเกษตร - ปศุสัตว์' },
  { key: 'agri_fishery', label: '6. ด้านการเกษตร - ประมง' },
  { key: 'casualty', label: '7. ด้านผู้บาดเจ็บ/เสียชีวิต (ค่าจัดการศพ/ค่ารักษา/เงินปลอบขวัญ)' },
  { key: 'household_infra', label: '8. ด้านสาธารณูปโภค/สิ่งก่อสร้างภายในครัวเรือน' },
  { key: 'other', label: '9. ความเสียหายและการช่วยเหลือด้านอื่นๆ' }
];

// ----------------------------------------------------------------------------
// 2. WEB APP ENTRY POINT
// ----------------------------------------------------------------------------

function doGet(e) {
  var tpl = HtmlService.createTemplateFromFile('Index');
  return tpl.evaluate()
    .setTitle('ระบบขอรับการสงเคราะห์และช่วยเหลือสาธารณภัย')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

// ----------------------------------------------------------------------------
// 3. DATABASE INSTALLER & AUTO-UPGRADE (setupDatabase)
// ----------------------------------------------------------------------------

function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('ไม่พบ Google Spreadsheet กรุณาผูกสคริปต์นี้กับไฟล์ Google Sheets (Container-bound Script)');
  }

  var createdSheets = [];
  var upgradedColumns = [];

  Object.keys(SHEET_SCHEMAS).forEach(function(sheetName) {
    var expectedCols = SHEET_SCHEMAS[sheetName];
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.getRange(1, 1, 1, expectedCols.length).setValues([expectedCols]);
      styleHeaderRow_(sheet, expectedCols.length);
      sheet.setFrozenRows(1);
      createdSheets.push(sheetName);
    } else {
      var lastCol = sheet.getLastColumn();
      if (lastCol === 0) {
        sheet.getRange(1, 1, 1, expectedCols.length).setValues([expectedCols]);
        styleHeaderRow_(sheet, expectedCols.length);
        sheet.setFrozenRows(1);
      } else {
        var existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) {
          return String(h || '').trim();
        });
        var missingCols = expectedCols.filter(function(col) {
          return existingHeaders.indexOf(col) === -1;
        });
        if (missingCols.length > 0) {
          sheet.getRange(1, lastCol + 1, 1, missingCols.length).setValues([missingCols]);
          styleHeaderRow_(sheet, lastCol + missingCols.length);
          upgradedColumns.push(sheetName + ': +' + missingCols.join(', '));
        }
      }
    }

    // ตั้งค่ารูปแบบคอลัมน์ข้อความเพื่อป้องกันเลข 0 นำหน้าหาย
    var textCols = TEXT_COLUMNS_BY_SHEET[sheetName] || [];
    if (textCols.length > 0) {
      var hdr = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      var formatRows = Math.max(1, sheet.getMaxRows() - 1);
      textCols.forEach(function(colName) {
        var idx = hdr.indexOf(colName);
        if (idx !== -1) {
          sheet.getRange(2, idx + 1, formatRows, 1).setNumberFormat('@');
        }
      });
    }
  });

  // สร้างโฟลเดอร์ Google Drive อัตโนมัติ (ถ้ายังไม่มีใน Settings)
  var settingsMap = getSettingsMap_();
  var folderIds = ensureDriveFoldersInternal_(settingsMap);

  // เติมข้อมูลตั้งต้นเฉพาะเมื่อตารางว่าง
  seedSettingsIfNeeded_(folderIds);
  seedSlaIfNeeded_();
  seedBudgetsIfNeeded_();
  seedVillagesIfNeeded_();
  seedHelpTypesIfNeeded_();
  seedUsersIfNeeded_();
  seedSlideTemplatesIfNeeded_();
  seedDemoRequestsIfNeeded_();
  seedDemoUrgentReportsIfNeeded_();

  return {
    ok: true,
    message: 'ติดตั้งและอัปเกรดฐานข้อมูลเรียบร้อยแล้ว (11 ตาราง รวมคลังแม่แบบ Google Slides)',
    createdSheets: createdSheets,
    upgradedColumns: upgradedColumns,
    folders: folderIds
  };
}

function styleHeaderRow_(sheet, numCols) {
  var range = sheet.getRange(1, 1, 1, numCols);
  range.setBackground('#162044')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 30);
}

function seedSettingsIfNeeded_(folderIds) {
  var sheet = getSheet_('Settings');
  var existing = getRowsAsObjects_('Settings');
  var existingKeys = {};
  existing.forEach(function(r) { existingKeys[r.key] = true; });

  var defaults = [
    ['org_name', 'องค์การบริหารส่วนตำบลต้นแบบ', 'ชื่อองค์กรปกครองส่วนท้องถิ่น'],
    ['district_name', 'อำเภอเมือง', 'ชื่ออำเภอ'],
    ['province_name', 'จังหวัดขอนแก่น', 'ชื่อจังหวัด'],
    ['official_doc_prefix', 'ขก 70101/', 'เลขที่หนังสือราชการส่วนหน้า'],
    ['mayor_name', 'นายกิตติศักดิ์ บริหารดี', 'ชื่อผู้บริหาร อปท.'],
    ['mayor_position', 'นายกองค์การบริหารส่วนตำบลต้นแบบ', 'ตำแหน่งผู้บริหาร อปท.'],
    ['current_fiscal_year', '2570', 'ปีงบประมาณปัจจุบัน (พ.ศ.)'],
    ['use_thai_numerals', 'true', 'แปลงตัวเลขเป็นเลขไทย (๐-๙) ในเอกสาร PDF'],
    ['photo_folder_id', folderIds.photo_folder_id || '', 'Google Drive Folder ID รูปถ่ายความเสียหาย'],
    ['pdf_folder_id', folderIds.pdf_folder_id || '', 'Google Drive Folder ID คลังเอกสาร PDF'],
    ['sensitive_docs_folder_id', folderIds.sensitive_docs_folder_id || '', 'Google Drive Folder ID เอกสารส่วนบุคคล (Private PDPA)'],
    ['urgent_template_id', '', 'Google Docs Template ID รายงานเหตุด่วนสาธารณภัย'],
    ['fact_template_id', '', 'Google Docs Template ID แบบสอบข้อเท็จจริงผู้ประสบภัย'],
    ['posting_template_id', '', 'Google Docs Template ID ประกาศรายชื่อ 15 วัน'],
    ['org_logo_file_id', '', 'Google Drive File ID โลโก้ อปท. / ตราครุฑ (PNG/JPG) สำหรับหัวเอกสาร PDF'],
    ['auto_slide_pdf_on_submit', 'true', 'สร้าง PDF อัตโนมัติจากแม่แบบ Google Slides เมื่อประชาชนยื่นคำร้องใหม่'],
    ['slide_tpl_urgent', '', 'Google Slides Template ID แทนที่ รายงานเหตุด่วนสาธารณภัย'],
    ['slide_tpl_fact', '', 'Google Slides Template ID แทนที่ แบบสอบข้อเท็จจริงผู้ประสบภัย'],
    ['slide_tpl_posting', '', 'Google Slides Template ID แทนที่ ประกาศรายชื่อ 15 วัน'],
    ['slide_tpl_receipt', '', 'Google Slides Template ID แทนที่ ใบสำคัญรับเงิน'],
    ['slide_tpl_cert', '', 'Google Slides Template ID แทนที่ หนังสือรับรองผู้ประสบภัย'],
    ['slide_tpl_req_receipt', '', 'Google Slides Template ID แทนที่ ใบรับคำร้อง / ใบนัดสำรวจ (QR)'],
    ['telegram_bot_token', '', 'Telegram Bot Token สำหรับแจ้งเตือน'],
    ['telegram_chat_id', '', 'Telegram Chat ID / Group ID สำหรับแจ้งเตือน']
  ];

  var toAppend = [];
  defaults.forEach(function(item) {
    if (!existingKeys[item[0]]) {
      toAppend.push(item);
    }
  });
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, 3).setValues(toAppend);
  }

  // อัปเดต Folder ID หากของเดิมเป็นค่าว่าง
  ['photo_folder_id', 'pdf_folder_id', 'sensitive_docs_folder_id'].forEach(function(k) {
    if (folderIds[k]) {
      var cur = getSettingsMap_()[k];
      if (!cur) setSettingValue_(k, folderIds[k]);
    }
  });
}

function seedSlaIfNeeded_() {
  var sheet = getSheet_('SLA_Settings');
  if (sheet.getLastRow() > 1) return;
  var rows = [
    ['emergency_survey', 'สำรวจความเสียหายเบื้องต้น (ฉุกเฉิน)', 'ฉุกเฉิน', 24, 'ชั่วโมง'],
    ['emergency_relief', 'ดำเนินการช่วยเหลือเบื้องต้น (ฉุกเฉิน)', 'ฉุกเฉิน', 2, 'วันทำการ'],
    ['relief_fact_finding', 'สอบข้อเท็จจริงและสำรวจความเสียหาย', 'เยียวยา', 3, 'วันทำการ'],
    ['committee_review', 'คณะกรรมการช่วยเหลือประชาชนพิจารณา', 'เยียวยา', 7, 'วันทำการ'],
    ['public_posting_15', 'ปิดประกาศรายชื่อผู้มีสิทธิรับความช่วยเหลือ', 'เยียวยา', 15, 'วันปฏิทิน'],
    ['disbursement', 'ดำเนินการเบิกจ่ายเงิน/มอบสิ่งของ', 'เยียวยา', 5, 'วันทำการ'],
    ['result_posting_24', 'ปิดประกาศรายงานผลการช่วยเหลือ (ข้อ 24)', 'เยียวยา', 15, 'วันปฏิทิน']
  ];
  sheet.getRange(2, 1, rows.length, 5).setValues(rows);
}

function seedBudgetsIfNeeded_() {
  var sheet = getSheet_('Budgets');
  if (sheet.getLastRow() > 1) return;
  var rows = [
    ['2570', 300000],
    ['2569', 250000]
  ];
  sheet.getRange(2, 1, rows.length, 2).setValues(rows);
}

function seedVillagesIfNeeded_() {
  var sheet = getSheet_('Villages');
  if (sheet.getLastRow() <= 1) {
    var rows = [
      ['V01', 'หมู่ที่ 1 บ้านหนองบัว', '1'],
      ['V02', 'หมู่ที่ 2 บ้านดอนกลาง', '2'],
      ['V03', 'หมู่ที่ 3 บ้านโคกสูง', '3'],
      ['V04', 'หมู่ที่ 4 บ้านท่าทราย', '4']
    ];
    sheet.getRange(2, 1, rows.length, 3).setValues(rows);
    return;
  }
  // อัปเกรดแถวหมู่บ้านเดิมที่ยังไม่มีเลขหมู่ (moo_no) โดยดึงเลขหมู่อัตโนมัติจากชื่อหมู่บ้าน
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return;
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
  var mooIdx = headers.indexOf('moo_no');
  var nameIdx = headers.indexOf('village_name');
  if (mooIdx === -1 || nameIdx === -1) return;
  var dataRange = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol);
  var vals = dataRange.getValues();
  var changed = false;
  for (var i = 0; i < vals.length; i++) {
    if (!String(vals[i][mooIdx] || '').trim() && String(vals[i][nameIdx] || '').trim()) {
      var extracted = extractMooNumber_(vals[i][nameIdx], '');
      if (extracted) {
        vals[i][mooIdx] = extracted;
        changed = true;
      }
    }
  }
  if (changed) dataRange.setValues(vals);
}

function seedHelpTypesIfNeeded_() {
  var sheet = getSheet_('Help_Types');
  if (sheet.getLastRow() > 1) return;
  var rows = [
    ['HT01', 'อัคคีภัย', 'ฉุกเฉิน'],
    ['HT02', 'วาตภัย', 'เยียวยา'],
    ['HT03', 'อุทกภัย', 'ฉุกเฉิน'],
    ['HT04', 'ผู้ยากไร้/ผู้ด้อยโอกาส', 'เยียวยา'],
    ['HT05', 'ซ่อมแซมบ้านผู้ยากไร้', 'เยียวยา']
  ];
  sheet.getRange(2, 1, rows.length, 3).setValues(rows);
}

function seedUsersIfNeeded_() {
  var sheet = getSheet_('Users');
  if (sheet.getLastRow() > 1) return;
  var rows = [
    ['admin', 'admin1234', 'นายสมชาย พัฒนากิจ', 'ปลัดองค์การบริหารส่วนตำบล', 'admin'],
    ['committee', '1234', 'นายพิจารณา รอบคอบ', 'ประธานคณะกรรมการช่วยเหลือประชาชน', 'committee'],
    ['surveyor', '1234', 'นางสาวมานี สำรวจไว', 'เจ้าพนักงานป้องกันและบรรเทาสาธารณภัย', 'surveyor']
  ];
  sheet.getRange(2, 1, rows.length, 5).setValues(rows);
}

function seedDemoRequestsIfNeeded_() {
  var reqSheet = getSheet_('Requests');
  if (reqSheet.getLastRow() > 1) return;

  var now = new Date();
  function daysAgoIso(d, hour) {
    var dt = new Date(now.getTime() - d * 86400000);
    dt.setHours(hour || 9, 0, 0, 0);
    return Utilities.formatDate(dt, APP_TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  }
  function daysOffsetDate(d) {
    var dt = new Date(now.getTime() + d * 86400000);
    return Utilities.formatDate(dt, APP_TIMEZONE, 'yyyy-MM-dd');
  }

  var sampleDamageJson4 = JSON.stringify([
    { key: 'living', label: DDPM_DAMAGE_CATEGORIES[0].label, reported: 3500, initial: 1500, committee: 0 },
    { key: 'housing', label: DDPM_DAMAGE_CATEGORIES[1].label, reported: 24000, initial: 0, committee: 0 },
    { key: 'occupation', label: DDPM_DAMAGE_CATEGORIES[2].label, reported: 4500, initial: 0, committee: 0 }
  ]);
  var sampleTeamJson4 = JSON.stringify({
    certifier_name: 'นายประเสริฐ รักถิ่น',
    certifier_position: 'ผู้ใหญ่บ้านหมู่ที่ 2 บ้านดอนกลาง',
    member1_name: 'นางสาวมานี สำรวจไว',
    member1_position: 'เจ้าพนักงานป้องกันและบรรเทาสาธารณภัย',
    member2_name: 'นายวิชัย ช่างสำรวจ',
    member2_position: 'นายช่างโยธาชำนาญงาน',
    member3_name: 'นางสุดา พัฒนาชุมชน',
    member3_position: 'นักพัฒนาชุมชนปฏิบัติการ'
  });

  // งบปี 2570 = 300,000 | อนุมัติรวม = 18,000 + 15,000 + 6,500 = 39,500 | จ่ายแล้ว = 18,000 + 15,000 = 33,000
  var demoRequests = [
    {
      request_code: 'R69-0001', fiscal_year: '2570', track_type: 'ฉุกเฉิน', help_type: 'อัคคีภัย',
      applicant_name: 'นายประสิทธิ์ ใจกล้า', national_id: '3400100123451', phone: '0891112233',
      household_count: 4, village: 'หมู่ที่ 1 บ้านหนองบัว', address: '12/1 หมู่ 1 ต.ต้นแบบ',
      house_ownership: 'เจ้าของบ้าน', incident_date: daysOffsetDate(-35),
      incident_detail: 'เกิดไฟฟ้าลัดวงจรบริเวณห้องครัว ลุกลามเสียหายบางส่วน',
      requested_support: 'ขอรับเงินช่วยเหลือค่าวัสดุซ่อมแซมและถุงยังชีพฉุกเฉิน',
      photo_urls: '[]', status: 'ปิดประกาศผล',
      damage_detail: 'โครงสร้างห้องครัวและหลังคาถูกไฟไหม้เสียหายประมาณ 40%',
      estimated_damage: 25000, survey_result: 'ตรวจสอบข้อเท็จจริงแล้ว เสียหายจริงตามคำร้อง สมควรช่วยเหลือเร่งด่วน',
      survey_photos: '[]', surveyor_name: 'นางสาวมานี สำรวจไว',
      approved_amount: 18000, approved_items: 'ถุงยังชีพ 2 ชุด, ผ้าห่ม 4 ผืน',
      committee_remark: 'อนุมัติช่วยเหลือตามหลักเกณฑ์ฉุกเฉินและค่าวัสดุซ่อมแซมบางส่วน',
      posting_start_date: '', posting_end_date: '', paid_date: daysOffsetDate(-20),
      fact_pdf_url: '', created_at: daysAgoIso(35, 9), updated_at: daysAgoIso(18, 15),
      gps_coords: '16.432190, 102.823621', bank_name: 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)',
      bank_account_name: 'นายประสิทธิ์ ใจกล้า', bank_account_no: '020112345678',
      vulnerable_groups: 'ผู้สูงอายุ (60+)', house_floors: '2 ชั้น',
      house_wall_type: 'ครึ่งตึกครึ่งไม้', house_roof_type: 'กระเบื้อง', damage_level: 'บางส่วน (30-70%)',
      informant_name: 'นายประสิทธิ์ ใจกล้า', informant_relation: 'เจ้าบ้าน',
      damage_items_json: '[]', committee_team_json: '{}',
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    },
    {
      request_code: 'R69-0002', fiscal_year: '2570', track_type: 'เยียวยา', help_type: 'วาตภัย',
      applicant_name: 'นางคำปุ่น ศรีสุข', national_id: '3400100234562', phone: '0823334455',
      household_count: 3, village: 'หมู่ที่ 3 บ้านโคกสูง', address: '88 หมู่ 3 ต.ต้นแบบ',
      house_ownership: 'เจ้าของบ้าน', incident_date: daysOffsetDate(-28),
      incident_detail: 'พายุฤดูร้อนพัดหลังคาสังกะสีหลุดปลิว 18 แผ่น ฝ้าเพดานพัง',
      requested_support: 'ขอรับค่าวัสดุซ่อมแซมหลังคาบ้าน',
      photo_urls: '[]', status: 'จ่ายแล้ว',
      damage_detail: 'หลังคาบ้านหลุดเสียหายกว่า 50% โครงจันทันหัก 4 ท่อน',
      estimated_damage: 19500, survey_result: 'เข้าสำรวจพร้อมช่างโยธา ยืนยันความเสียหายจริง',
      survey_photos: '[]', surveyor_name: 'นางสาวมานี สำรวจไว',
      approved_amount: 15000, approved_items: 'สังกะสีมุงหลังคา 10 แผ่น',
      committee_remark: 'ผ่านการปิดประกาศ 15 วันครบถ้วน ไม่มีผู้คัดค้าน อนุมัติเบิกจ่าย',
      posting_start_date: daysOffsetDate(-21), posting_end_date: daysOffsetDate(-6), paid_date: daysOffsetDate(-3),
      fact_pdf_url: '', created_at: daysAgoIso(28, 10), updated_at: daysAgoIso(3, 14),
      gps_coords: '16.440120, 102.831110', bank_name: 'ธนาคารกรุงไทย',
      bank_account_name: 'นางคำปุ่น ศรีสุข', bank_account_no: '4050987654',
      vulnerable_groups: 'ผู้สูงอายุ (60+), ผู้ป่วยติดเตียง', house_floors: '1 ชั้น',
      house_wall_type: 'ไม้', house_roof_type: 'สังกะสี', damage_level: 'บางส่วน (30-70%)',
      informant_name: 'นางคำปุ่น ศรีสุข', informant_relation: 'เจ้าบ้าน',
      damage_items_json: '[]', committee_team_json: '{}',
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    },
    {
      request_code: 'R69-0003', fiscal_year: '2570', track_type: 'เยียวยา', help_type: 'ซ่อมแซมบ้านผู้ยากไร้',
      applicant_name: 'นายบุญมี อ่อนน้อม', national_id: '3400100345673', phone: '0811012963',
      household_count: 2, village: 'หมู่ที่ 4 บ้านท่าทราย', address: '45/2 หมู่ 4 ต.ต้นแบบ',
      house_ownership: 'เจ้าของบ้าน', incident_date: daysOffsetDate(-18),
      incident_detail: 'บ้านพักอาศัยทรุดโทรมหนัก ฝนรั่วซึม ฝาบ้านผุพัง ไม่ปลอดภัยต่อการอยู่อาศัย',
      requested_support: 'ขอรับการสงเคราะห์ซ่อมแซมที่อยู่อาศัยผู้ยากไร้',
      photo_urls: '[]', status: 'ปิดประกาศ 15 วัน',
      damage_detail: 'ฝาผนังไม้ผุพังและหลังคารั่วซึมทั้งแถบ',
      estimated_damage: 12000, survey_result: 'เป็นผู้มีรายได้น้อยและเป็นผู้สูงอายุ สมควรสงเคราะห์ซ่อมแซมบ้าน',
      survey_photos: '[]', surveyor_name: 'นางสาวมานี สำรวจไว',
      approved_amount: 6500, approved_items: 'ชุดอุปกรณ์ซ่อมแซมเบื้องต้น',
      committee_remark: 'อนุมัติวงเงิน 6,500 บาท ให้ปิดประกาศรายชื่อ 15 วันตามระเบียบฯ',
      posting_start_date: daysOffsetDate(-10), posting_end_date: daysOffsetDate(5), paid_date: '',
      fact_pdf_url: '', created_at: daysAgoIso(18, 11), updated_at: daysAgoIso(10, 16),
      gps_coords: '16.425500, 102.819900', bank_name: 'ธนาคารออมสิน',
      bank_account_name: 'นายบุญมี อ่อนน้อม', bank_account_no: '020345678901',
      vulnerable_groups: 'ผู้สูงอายุ (60+), ผู้พิการ', house_floors: '1 ชั้น',
      house_wall_type: 'ไม้', house_roof_type: 'สังกะสี', damage_level: 'บางส่วน (30-70%)',
      informant_name: 'นายบุญมี อ่อนน้อม', informant_relation: 'เจ้าบ้าน',
      damage_items_json: '[]', committee_team_json: '{}',
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    },
    {
      request_code: 'R69-0004', fiscal_year: '2570', track_type: 'เยียวยา', help_type: 'วาตภัย',
      applicant_name: 'นางสมพร ร่มเย็น', national_id: '1409900456784', phone: '0811012963',
      household_count: 5, village: 'หมู่ที่ 2 บ้านดอนกลาง', address: '99/5 หมู่ 2 ต.ต้นแบบ',
      house_ownership: 'เจ้าของบ้าน', incident_date: daysOffsetDate(-6),
      incident_detail: 'ลมกระโชกแรงพัดต้นไม้ล้มทับหลังคาบ้านและโรงเก็บอุปกรณ์การเกษตรเสียหายหนัก',
      requested_support: 'ขอรับเงินช่วยเหลือค่าวัสดุซ่อมแซมบ้านและเครื่องมือประกอบอาชีพ',
      photo_urls: '[]', status: 'สำรวจแล้ว',
      damage_detail: 'หลังคาเมทัลชีทฉีกขาด 12 แผ่น โครงเหล็กยุบ เครื่องตัดหญ้าเสียหาย 1 เครื่อง',
      estimated_damage: 32000, survey_result: 'สอบข้อเท็จจริงพร้อมผู้ใหญ่บ้านแล้ว ความเสียหายสอดคล้องข้อเท็จจริง เสนอคณะกรรมการพิจารณา',
      survey_photos: '[]', surveyor_name: 'นางสาวมานี สำรวจไว',
      approved_amount: 0, approved_items: '', committee_remark: '',
      posting_start_date: '', posting_end_date: '', paid_date: '',
      fact_pdf_url: '', created_at: daysAgoIso(6, 8), updated_at: daysAgoIso(4, 15),
      gps_coords: '16.438812, 102.827745', bank_name: 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)',
      bank_account_name: 'นางสมพร ร่มเย็น', bank_account_no: '020198765432',
      vulnerable_groups: 'ผู้สูงอายุ (60+), เด็กเล็ก (0-6 ปี)', house_floors: '2 ชั้น',
      house_wall_type: 'ครึ่งตึกครึ่งไม้', house_roof_type: 'เมทัลชีท', damage_level: 'บางส่วน (30-70%)',
      informant_name: 'นางสมพร ร่มเย็น', informant_relation: 'เจ้าบ้าน',
      damage_items_json: sampleDamageJson4, committee_team_json: sampleTeamJson4,
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    },
    {
      request_code: 'R69-0005', fiscal_year: '2570', track_type: 'ฉุกเฉิน', help_type: 'อุทกภัย',
      applicant_name: 'นายวีระพงษ์ น้ำใส', national_id: '1409900567895', phone: '0865556677',
      household_count: 4, village: 'หมู่ที่ 4 บ้านท่าทราย', address: '17 หมู่ 4 ต.ต้นแบบ',
      house_ownership: 'เจ้าของบ้าน', incident_date: daysOffsetDate(-2),
      incident_detail: 'น้ำป่าไหลหลากเข้าท่วมชั้นล่างสูง 80 ซม. เครื่องใช้ไฟฟ้าและข้าวสารเสียหาย',
      requested_support: 'ขอรับถุงยังชีพ น้ำดื่ม และสำรวจความเสียหายเร่งด่วน',
      photo_urls: '[]', status: 'รับคำร้อง',
      damage_detail: '', estimated_damage: 15000, survey_result: '',
      survey_photos: '[]', surveyor_name: '',
      approved_amount: 0, approved_items: '', committee_remark: '',
      posting_start_date: '', posting_end_date: '', paid_date: '',
      fact_pdf_url: '', created_at: daysAgoIso(2, 7), updated_at: daysAgoIso(2, 7),
      gps_coords: '16.422110, 102.815432', bank_name: 'ธนาคารกรุงไทย',
      bank_account_name: 'นายวีระพงษ์ น้ำใส', bank_account_no: '4051239876',
      vulnerable_groups: 'เด็กเล็ก (0-6 ปี), หญิงตั้งครรภ์', house_floors: '2 ชั้น',
      house_wall_type: 'ตึก/คอนกรีต', house_roof_type: 'กระเบื้อง', damage_level: 'บางส่วน (30-70%)',
      informant_name: '', informant_relation: '',
      damage_items_json: '[]', committee_team_json: '{}',
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    },
    {
      request_code: 'R69-0006', fiscal_year: '2570', track_type: 'เยียวยา', help_type: 'ผู้ยากไร้/ผู้ด้อยโอกาส',
      applicant_name: 'นางสาววันเพ็ญ ดวงดี', national_id: '1409900678906', phone: '0847778899',
      household_count: 3, village: 'หมู่ที่ 1 บ้านหนองบัว', address: '63 หมู่ 1 ต.ต้นแบบ',
      house_ownership: 'ผู้อาศัย', incident_date: daysOffsetDate(-1),
      incident_detail: 'หัวหน้าครอบครัวประสบอุบัติเหตุไม่สามารถทำงานได้ ขาดรายได้เลี้ยงดูบุตรและมารดาป่วยติดเตียง',
      requested_support: 'ขอรับเครื่องอุปโภคบริโภคและเงินสงเคราะห์ครอบครัวผู้ยากไร้',
      photo_urls: '[]', status: 'รับคำร้อง',
      damage_detail: '', estimated_damage: 5000, survey_result: '',
      survey_photos: '[]', surveyor_name: '',
      approved_amount: 0, approved_items: '', committee_remark: '',
      posting_start_date: '', posting_end_date: '', paid_date: '',
      fact_pdf_url: '', created_at: daysAgoIso(1, 13), updated_at: daysAgoIso(1, 13),
      gps_coords: '16.433900, 102.825100', bank_name: 'ธนาคารออมสิน',
      bank_account_name: 'นางสาววันเพ็ญ ดวงดี', bank_account_no: '020998877665',
      vulnerable_groups: 'ผู้ป่วยติดเตียง, เด็กเล็ก (0-6 ปี)', house_floors: '1 ชั้น',
      house_wall_type: 'ครึ่งตึกครึ่งไม้', house_roof_type: 'สังกะสี', damage_level: 'เล็กน้อย (<30%)',
      informant_name: '', informant_relation: '',
      damage_items_json: '[]', committee_team_json: '{}',
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    },
    {
      request_code: 'R69-0007', fiscal_year: '2570', track_type: 'เยียวยา', help_type: 'วาตภัย',
      applicant_name: 'นายสมศักดิ์ มั่งคั่ง', national_id: '3400100789017', phone: '0852223344',
      household_count: 2, village: 'หมู่ที่ 2 บ้านดอนกลาง', address: '150 หมู่ 2 ต.ต้นแบบ',
      house_ownership: 'เจ้าของบ้าน', incident_date: daysOffsetDate(-15),
      incident_detail: 'กันสาดโรงจอดรถด้านนอกเสียหายเล็กน้อยจากลมแรง',
      requested_support: 'ขอรับเงินซ่อมแซมกันสาดโรงจอดรถ',
      photo_urls: '[]', status: 'ไม่อนุมัติ',
      damage_detail: 'เสียหายเฉพาะโรงจอดรถนอกตัวบ้านพักอาศัยหลัก ไม่กระทบการดำรงชีพ',
      estimated_damage: 4000, survey_result: 'ตรวจพื้นที่แล้วไม่ใช่ที่อยู่อาศัยประจำตามหลักเกณฑ์',
      survey_photos: '[]', surveyor_name: 'นางสาวมานี สำรวจไว',
      approved_amount: 0, approved_items: '',
      committee_remark: 'ไม่อยู่ในหลักเกณฑ์ที่อยู่อาศัยประจำตามระเบียบกระทรวงมหาดไทย พ.ศ. 2566',
      posting_start_date: '', posting_end_date: '', paid_date: '',
      fact_pdf_url: '', created_at: daysAgoIso(15, 11), updated_at: daysAgoIso(11, 16),
      gps_coords: '16.437200, 102.828900', bank_name: '',
      bank_account_name: '', bank_account_no: '',
      vulnerable_groups: '', house_floors: '2 ชั้น',
      house_wall_type: 'ตึก/คอนกรีต', house_roof_type: 'กระเบื้อง', damage_level: 'เล็กน้อย (<30%)',
      informant_name: 'นายสมศักดิ์ มั่งคั่ง', informant_relation: 'เจ้าบ้าน',
      damage_items_json: '[]', committee_team_json: '{}',
      doc_idcard_id: '', doc_house_reg_id: '', doc_bankbook_id: ''
    }
  ];

  var reqCols = SHEET_SCHEMAS.Requests;
  var reqRows = demoRequests.map(function(obj) {
    return reqCols.map(function(c) { return obj[c] !== undefined ? obj[c] : ''; });
  });
  reqSheet.getRange(2, 1, reqRows.length, reqCols.length).setValues(reqRows);

  // เติมสมาชิกครัวเรือน 5 คน สำหรับเคส R69-0004 และเจ้าบ้านของเคสตัวอย่างอื่นให้สมบูรณ์
  var memSheet = getSheet_('Household_Members');
  if (memSheet.getLastRow() <= 1) {
    var members = [
      ['MEM-0001', 'R69-0004', 'นางสมพร ร่มเย็น', 48, 'เจ้าบ้าน', 'เกษตรกรรม', 6500, 'ปกติ', 'ม.3', 'ผู้ยื่นคำร้อง'],
      ['MEM-0002', 'R69-0004', 'นายสำราญ ร่มเย็น', 51, 'คู่สมรส', 'รับจ้างทั่วไป', 5000, 'ปกติ', 'ป.6', ''],
      ['MEM-0003', 'R69-0004', 'นางทองดี ร่มเย็น', 74, 'มารดา', 'ไม่ได้ประกอบอาชีพ', 700, 'ปกติ', 'ป.4', 'ผู้สูงอายุ (รับเบี้ยยังชีพ)'],
      ['MEM-0004', 'R69-0004', 'ด.ช.ต้นกล้า ร่มเย็น', 12, 'บุตร', 'นักเรียน', 0, 'ปกติ', 'ป.6', ''],
      ['MEM-0005', 'R69-0004', 'ด.ญ.ใบบัว ร่มเย็น', 4, 'บุตร', 'ในความปกครอง', 0, 'ปกติ', 'อนุบาล 1', 'เด็กเล็ก (0-6 ปี)'],
      ['MEM-0006', 'R69-0001', 'นายประสิทธิ์ ใจกล้า', 56, 'เจ้าบ้าน', 'ค้าขาย', 9000, 'ปกติ', 'ม.3', 'ผู้ยื่นคำร้อง'],
      ['MEM-0007', 'R69-0002', 'นางคำปุ่น ศรีสุข', 67, 'เจ้าบ้าน', 'เกษตรกรรม', 4500, 'ปกติ', 'ป.6', 'ผู้สูงอายุ'],
      ['MEM-0008', 'R69-0003', 'นายบุญมี อ่อนน้อม', 71, 'เจ้าบ้าน', 'ไม่ได้ประกอบอาชีพ', 1500, 'พิการ', 'ป.4', 'ผู้สูงอายุ/ผู้พิการ'],
      ['MEM-0009', 'R69-0005', 'นายวีระพงษ์ น้ำใส', 36, 'เจ้าบ้าน', 'รับจ้างทั่วไป', 8500, 'ปกติ', 'ม.6', 'ผู้ยื่นคำร้อง'],
      ['MEM-0010', 'R69-0006', 'นางสาววันเพ็ญ ดวงดี', 32, 'เจ้าบ้าน', 'รับจ้างรายวัน', 4000, 'ปกติ', 'ม.3', 'ดูแลมารดาป่วยติดเตียง'],
      ['MEM-0011', 'R69-0007', 'นายสมศักดิ์ มั่งคั่ง', 49, 'เจ้าบ้าน', 'ค้าขาย', 15000, 'ปกติ', 'ปวส.', 'ผู้ยื่นคำร้อง']
    ];
    memSheet.getRange(2, 1, members.length, 10).setValues(members);
  }

  // เติมประวัติ Timelines
  var tlSheet = getSheet_('Timelines');
  if (tlSheet.getLastRow() <= 1) {
    var timelines = [
      ['TL-0001', 'R69-0001', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (อัคคีภัย - ฉุกเฉิน)', 'นายประสิทธิ์ ใจกล้า', daysAgoIso(35, 9)],
      ['TL-0002', 'R69-0001', 'สำรวจแล้ว', 'ลงพื้นที่ตรวจสอบความเสียหายเร่งด่วนภายใน 24 ชม.', 'นางสาวมานี สำรวจไว', daysAgoIso(35, 14)],
      ['TL-0003', 'R69-0001', 'อนุมัติ', 'อนุมัติช่วยเหลือเร่งด่วน 18,000 บาท และถุงยังชีพ 2 ชุด', 'นายพิจารณา รอบคอบ', daysAgoIso(34, 11)],
      ['TL-0004', 'R69-0001', 'จ่ายแล้ว', 'โอนเงินช่วยเหลือและมอบสิ่งของเรียบร้อยแล้ว', 'นายสมชาย พัฒนากิจ', daysAgoIso(20, 13)],
      ['TL-0005', 'R69-0001', 'ปิดประกาศผล', 'ปิดประกาศรายงานผลการช่วยเหลือ (ข้อ 24) ครบถ้วน', 'นายสมชาย พัฒนากิจ', daysAgoIso(18, 15)],

      ['TL-0006', 'R69-0002', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (วาตภัย)', 'นางคำปุ่น ศรีสุข', daysAgoIso(28, 10)],
      ['TL-0007', 'R69-0002', 'สำรวจแล้ว', 'สำรวจความเสียหายหลังคาบ้านและสอบข้อเท็จจริงแล้ว', 'นางสาวมานี สำรวจไว', daysAgoIso(26, 15)],
      ['TL-0008', 'R69-0002', 'ปิดประกาศ 15 วัน', 'คณะกรรมการอนุมัติ 15,000 บาท และเริ่มปิดประกาศรายชื่อ 15 วัน', 'นายพิจารณา รอบคอบ', daysAgoIso(21, 10)],
      ['TL-0009', 'R69-0002', 'จ่ายแล้ว', 'ครบกำหนดปิดประกาศ 15 วัน เบิกจ่ายเงินช่วยเหลือ 15,000 บาทแล้ว', 'นายสมชาย พัฒนากิจ', daysAgoIso(3, 14)],

      ['TL-0010', 'R69-0003', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (ซ่อมแซมบ้านผู้ยากไร้)', 'นายบุญมี อ่อนน้อม', daysAgoIso(18, 11)],
      ['TL-0011', 'R69-0003', 'สำรวจแล้ว', 'ลงพื้นที่ตรวจสภาพบ้านพักอาศัยผู้ยากไร้เรียบร้อย', 'นางสาวมานี สำรวจไว', daysAgoIso(15, 14)],
      ['TL-0012', 'R69-0003', 'ปิดประกาศ 15 วัน', 'คณะกรรมการอนุมัติ 6,500 บาท เริ่มปิดประกาศรายชื่อ 15 วัน', 'นายพิจารณา รอบคอบ', daysAgoIso(10, 16)],

      ['TL-0013', 'R69-0004', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (วาตภัย)', 'นางสมพร ร่มเย็น', daysAgoIso(6, 8)],
      ['TL-0014', 'R69-0004', 'สำรวจแล้ว', 'บันทึกแบบสอบข้อเท็จจริงครบถ้วน พร้อมสมาชิก 5 ราย เสนอคณะกรรมการพิจารณา', 'นางสาวมานี สำรวจไว', daysAgoIso(4, 15)],

      ['TL-0015', 'R69-0005', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (อุทกภัย - ฉุกเฉิน)', 'นายวีระพงษ์ น้ำใส', daysAgoIso(2, 7)],
      ['TL-0016', 'R69-0006', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (ผู้ยากไร้/ผู้ด้อยโอกาส)', 'นางสาววันเพ็ญ ดวงดี', daysAgoIso(1, 13)],

      ['TL-0017', 'R69-0007', 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (วาตภัย)', 'นายสมศักดิ์ มั่งคั่ง', daysAgoIso(15, 11)],
      ['TL-0018', 'R69-0007', 'สำรวจแล้ว', 'ตรวจสอบพื้นที่แล้วเป็นกันสาดโรงจอดรถนอกบ้านพัก', 'นางสาวมานี สำรวจไว', daysAgoIso(13, 10)],
      ['TL-0019', 'R69-0007', 'ไม่อนุมัติ', 'ไม่อนุมัติ เนื่องจากไม่อยู่ในหลักเกณฑ์ที่อยู่อาศัยประจำ', 'นายพิจารณา รอบคอบ', daysAgoIso(11, 16)]
    ];
    tlSheet.getRange(2, 1, timelines.length, 6).setValues(timelines);
  }
}

function seedDemoUrgentReportsIfNeeded_() {
  var sheet = getSheet_('Urgent_Reports');
  if (sheet.getLastRow() > 1) return;

  var now = new Date();
  var incStart = new Date(now.getTime() - 6 * 86400000);
  incStart.setHours(16, 30, 0, 0);
  var incEnd = new Date(now.getTime() - 6 * 86400000);
  incEnd.setHours(18, 0, 0, 0);

  var buildingJson = JSON.stringify([
    { label: 'บ้านพักอาศัยเสียหายทั้งหลัง', qty: 0, unit: 'หลัง', cost: 0 },
    { label: 'บ้านพักอาศัยเสียหายบางส่วน', qty: 3, unit: 'หลัง', cost: 51500 },
    { label: 'วัด/โรงเรียน/สถานที่ราชการ', qty: 0, unit: 'แห่ง', cost: 0 },
    { label: 'ยุ้งข้าว/คอกสัตว์/โรงเรือน', qty: 1, unit: 'แห่ง', cost: 8500 }
  ]);
  var agriJson = JSON.stringify([
    { label: 'พื้นที่การเกษตร (นาข้าว/พืชไร่/สวน)', qty: 12, unit: 'ไร่', cost: 15000 },
    { label: 'ปศุสัตว์', qty: 0, unit: 'ตัว', cost: 0 },
    { label: 'ประมง', qty: 0, unit: 'บ่อ/กระชัง', cost: 0 }
  ]);
  var publicJson = JSON.stringify([
    { label: 'ถนนได้รับความเสียหาย', qty: 1, unit: 'สาย', cost: 12000 },
    { label: 'สะพาน/ท่อระบายน้ำ', qty: 0, unit: 'แห่ง', cost: 0 },
    { label: 'ระบบไฟฟ้า/ประปา/ฝาย', qty: 1, unit: 'แห่ง', cost: 8000 }
  ]);

  var rowObj = {
    report_code: 'UR69-0001',
    incident_date: Utilities.formatDate(incStart, APP_TIMEZONE, 'yyyy-MM-dd HH:mm'),
    incident_end_date: Utilities.formatDate(incEnd, APP_TIMEZONE, 'yyyy-MM-dd HH:mm'),
    disaster_type: 'วาตภัย',
    severity: 'ปานกลาง',
    affected_villages: 'หมู่ที่ 2 บ้านดอนกลาง, หมู่ที่ 3 บ้านโคกสูง',
    affected_households: 3,
    affected_people: 10,
    injured_count: 0,
    death_count: 0,
    missing_count: 0,
    damage_summary: 'พายุลมกระโชกแรงและฝนตกหนัก ส่งผลให้หลังคาบ้านพักอาศัยประชาชนเสียหายบางส่วน 3 หลังคาเรือน ต้นไม้ล้มขวางถนนสายรอง 1 จุด และพื้นที่เกษตรเสียหายเล็กน้อย',
    estimated_cost: 95000,
    initial_relief: 'งาน ปภ. อบต.ต้นแบบ ลงพื้นที่ตัดกิ่งไม้เปิดเส้นทางจราจร แจกจ่ายถุงยังชีพเบื้องต้น 3 ชุด และจัดส่งเจ้าหน้าที่เร่งสำรวจสอบข้อเท็จจริง',
    reporter_name: 'นางสาวมานี สำรวจไว',
    pdf_url: '',
    created_at: Utilities.formatDate(incEnd, APP_TIMEZONE, 'yyyy-MM-dd HH:mm:ss'),
    evacuated_households: 0,
    evacuated_people: 0,
    building_damage_json: buildingJson,
    agri_damage_json: agriJson,
    public_damage_json: publicJson,
    disaster_status: 'สถานการณ์คลี่คลาย',
    support_request_status: 'อปท.ดำเนินการได้เอง',
    photo_urls: '[]'
  };

  var cols = SHEET_SCHEMAS.Urgent_Reports;
  var row = cols.map(function(c) { return rowObj[c] !== undefined ? rowObj[c] : ''; });
  sheet.getRange(2, 1, 1, cols.length).setValues([row]);
}

// ----------------------------------------------------------------------------
// 4. CORE SHEET, LOCK, DATE, THAI NUMERALS & SLA HELPERS
// ----------------------------------------------------------------------------

function getSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(name);
  }
  return sheet;
}

function getRowsAsObjects_(sheetName) {
  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];
  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function(h) { return String(h || '').trim(); });
  var result = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var isEmpty = true;
    var obj = { _rowIndex: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      var val = row[j];
      if (val !== '' && val !== null && val !== undefined) isEmpty = false;
      if (val instanceof Date) {
        val = Utilities.formatDate(val, APP_TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
      }
      obj[headers[j]] = val;
    }
    if (!isEmpty) result.push(obj);
  }
  return result;
}

function appendObjectToSheet_(sheetName, obj) {
  var sheet = getSheet_(sheetName);
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
  var row = headers.map(function(h) {
    return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
  });
  var targetRow = sheet.getLastRow() + 1;
  var textCols = TEXT_COLUMNS_BY_SHEET[sheetName] || [];
  sheet.getRange(targetRow, 1, 1, headers.length).setValues([row]);
  textCols.forEach(function(colName) {
    var idx = headers.indexOf(colName);
    if (idx !== -1) {
      sheet.getRange(targetRow, idx + 1).setNumberFormat('@').setValue(String(obj[colName] || ''));
    }
  });
  return targetRow;
}

function updateObjectInSheet_(sheetName, keyCol, keyVal, updates) {
  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1) return false;
  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function(h) { return String(h || '').trim(); });
  var keyIdx = headers.indexOf(keyCol);
  if (keyIdx === -1) return false;

  var textCols = TEXT_COLUMNS_BY_SHEET[sheetName] || [];
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][keyIdx]) === String(keyVal)) {
      var rowNum = i + 1;
      var rowVals = values[i].slice();
      Object.keys(updates).forEach(function(col) {
        var cIdx = headers.indexOf(col);
        if (cIdx !== -1) {
          rowVals[cIdx] = updates[col] !== undefined && updates[col] !== null ? updates[col] : '';
        }
      });
      sheet.getRange(rowNum, 1, 1, headers.length).setValues([rowVals]);
      textCols.forEach(function(colName) {
        if (updates.hasOwnProperty(colName)) {
          var idx = headers.indexOf(colName);
          if (idx !== -1) {
            sheet.getRange(rowNum, idx + 1).setNumberFormat('@').setValue(String(updates[colName] || ''));
          }
        }
      });
      return true;
    }
  }
  return false;
}

function deleteRowsByMatch_(sheetName, keyCol, keyVal) {
  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1) return 0;
  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function(h) { return String(h || '').trim(); });
  var keyIdx = headers.indexOf(keyCol);
  if (keyIdx === -1) return 0;

  var deleted = 0;
  for (var i = values.length - 1; i >= 1; i--) {
    if (String(values[i][keyIdx]) === String(keyVal)) {
      sheet.deleteRow(i + 1);
      deleted++;
    }
  }
  return deleted;
}

function getSettingsMap_() {
  var rows = getRowsAsObjects_('Settings');
  var map = {};
  rows.forEach(function(r) {
    if (r.key) map[String(r.key).trim()] = String(r.value !== undefined && r.value !== null ? r.value : '');
  });
  return map;
}

function setSettingValue_(key, value, description) {
  var sheet = getSheet_('Settings');
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var data = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
    for (var i = 0; i < data.length; i++) {
      if (String(data[i][0]).trim() === key) {
        sheet.getRange(i + 2, 2).setNumberFormat('@').setValue(String(value !== undefined && value !== null ? value : ''));
        if (description !== undefined) sheet.getRange(i + 2, 3).setValue(description);
        return;
      }
    }
  }
  sheet.appendRow([key, String(value !== undefined && value !== null ? value : ''), description || '']);
}

function nowIso_() {
  return Utilities.formatDate(new Date(), APP_TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function todayDateStr_() {
  return Utilities.formatDate(new Date(), APP_TIMEZONE, 'yyyy-MM-dd');
}

function parseDateSafe_(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  var s = String(val).trim();
  if (!s) return null;
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    var yr = parseInt(m[1], 10);
    if (yr > 2400) yr -= 543;
    return new Date(yr, parseInt(m[2], 10) - 1, parseInt(m[3], 10),
      parseInt(m[4] || '0', 10), parseInt(m[5] || '0', 10), parseInt(m[6] || '0', 10));
  }
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function toThaiNumerals_(input) {
  var digits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return String(input !== undefined && input !== null ? input : '').replace(/\d/g, function(d) {
    return digits[parseInt(d, 10)];
  });
}

function fmtPdfText_(input, useThai) {
  var s = String(input !== undefined && input !== null ? input : '');
  return useThai ? toThaiNumerals_(s) : s;
}

function formatMoney_(num) {
  var n = Number(num) || 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function toThaiBahtText_(amount) {
  var num = Number(amount);
  if (isNaN(num) || num < 0) num = 0;
  var fixed = num.toFixed(2);
  var parts = fixed.split('.');
  var intPart = parts[0];
  var decPart = parts[1];

  var thaiDigits = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  var thaiUnits = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

  function readSection(str) {
    var out = '';
    var len = str.length;
    for (var i = 0; i < len; i++) {
      var d = parseInt(str.charAt(i), 10);
      var pos = len - i - 1;
      if (d === 0) continue;
      if (pos === 0 && d === 1 && len > 1 && str.replace(/^0+/, '').length > 1) {
        out += 'เอ็ด';
      } else if (pos === 1 && d === 2) {
        out += 'ยี่สิบ';
      } else if (pos === 1 && d === 1) {
        out += 'สิบ';
      } else {
        out += thaiDigits[d] + thaiUnits[pos];
      }
    }
    return out;
  }

  function readInteger(str) {
    var clean = str.replace(/^0+/, '');
    if (!clean) return 'ศูนย์';
    var groups = [];
    while (clean.length > 0) {
      groups.unshift(clean.slice(-6));
      clean = clean.slice(0, -6);
    }
    var res = '';
    for (var g = 0; g < groups.length; g++) {
      var seg = readSection(groups[g]);
      if (seg) res += seg;
      if (g < groups.length - 1) res += 'ล้าน';
    }
    return res;
  }

  var bahtText = readInteger(intPart) + 'บาท';
  if (decPart === '00') {
    return bahtText + 'ถ้วน';
  }
  return bahtText + readSection(decPart) + 'สตางค์';
}

function formatThaiDateShort_(val, includeTime) {
  var d = parseDateSafe_(val);
  if (!d) return '-';
  var day = d.getDate();
  var month = THAI_MONTHS_SHORT[d.getMonth()];
  var year2 = String((d.getFullYear() + 543) % 100);
  if (year2.length < 2) year2 = '0' + year2;
  if (includeTime) {
    var hh = ('0' + d.getHours()).slice(-2);
    var mm = ('0' + d.getMinutes()).slice(-2);
    return day + ' ' + month + ' ' + year2 + ' ' + hh + ':' + mm;
  }
  return day + ' ' + month + ' ' + year2;
}

function formatThaiDateFull_(val) {
  var d = parseDateSafe_(val);
  if (!d) return '-';
  return d.getDate() + ' ' + THAI_MONTHS_FULL[d.getMonth()] + ' ' + (d.getFullYear() + 543);
}

function addCalendarDaysStr_(dateStr, days) {
  var d = parseDateSafe_(dateStr) || new Date();
  var out = new Date(d.getFullYear(), d.getMonth(), d.getDate() + Number(days || 0));
  return Utilities.formatDate(out, APP_TIMEZONE, 'yyyy-MM-dd');
}

function countWorkingDaysBetween_(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  var s = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  var e = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  if (e <= s) return 0;
  var count = 0;
  var cur = new Date(s.getTime());
  while (cur < e) {
    cur.setDate(cur.getDate() + 1);
    var dow = cur.getDay();
    if (dow !== 0 && dow !== 6) count++;
  }
  return count;
}

function countCalendarDaysBetween_(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  var s = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  var e = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  return Math.floor((e.getTime() - s.getTime()) / 86400000);
}

function generateNextCode_(sheetName, colName, prefixLetter) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var now = new Date();
    var yy = String((now.getFullYear() + 543) % 100);
    if (yy.length < 2) yy = '0' + yy;
    var prefix = prefixLetter + yy + '-';

    var rows = getRowsAsObjects_(sheetName);
    var maxSeq = 0;
    rows.forEach(function(r) {
      var code = String(r[colName] || '').trim();
      if (code.indexOf(prefix) === 0) {
        var num = parseInt(code.substring(prefix.length), 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    });
    var nextNum = ('0000' + (maxSeq + 1)).slice(-4);
    return prefix + nextNum;
  } finally {
    lock.releaseLock();
  }
}

function generateUniqueId_(prefix) {
  return prefix + '-' + Utilities.formatDate(new Date(), APP_TIMEZONE, 'yyMMddHHmmss') + '-' + Math.floor(100 + Math.random() * 900);
}

function parseJsonSafe_(str, fallback) {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(String(str));
  } catch (e) {
    return fallback;
  }
}

function maskNationalId_(nid) {
  var clean = String(nid || '').replace(/\D/g, '');
  if (clean.length !== 13) return clean ? 'X-XXXX-XXXXX-XX-X' : '-';
  return clean.slice(0, 1) + '-' + clean.slice(1, 5) + '-XXXXX-XX-' + clean.slice(12);
}

function normalizePhone_(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function evaluateRequestSla_(req, slaList, nowRef) {
  var now = nowRef || new Date();
  var status = String(req.status || '').trim();
  var track = String(req.track_type || 'เยียวยา').trim();

  var slaMap = {};
  (slaList || []).forEach(function(s) { slaMap[s.step_key] = s; });

  function getRule(key, defaultMax, defaultUnit, defaultName) {
    var r = slaMap[key];
    return {
      step_key: key,
      step_name: r ? r.step_name : defaultName,
      max_days: r ? Number(r.max_days) : defaultMax,
      unit: r ? String(r.unit) : defaultUnit
    };
  }

  var createdAt = parseDateSafe_(req.created_at) || now;
  var updatedAt = parseDateSafe_(req.updated_at) || createdAt;
  var totalAgeDays = Math.max(0, countCalendarDaysBetween_(createdAt, now));

  if (status === 'ปิดประกาศผล') {
    return {
      color: 'gray', label: 'เสร็จสิ้นกระบวนการ', stepName: 'ปิดประกาศรายงานผลแล้ว (ข้อ 24)',
      elapsedText: 'เสร็จสิ้น', remainingText: '-', ageDays: totalAgeDays,
      isOverdue: false, isWarning: false, isPostingReady: false
    };
  }
  if (status === 'ไม่อนุมัติ') {
    return {
      color: 'gray', label: 'ไม่อนุมัติ', stepName: 'สิ้นสุดการพิจารณา',
      elapsedText: 'ไม่อนุมัติ', remainingText: '-', ageDays: totalAgeDays,
      isOverdue: false, isWarning: false, isPostingReady: false
    };
  }

  if (status === 'ปิดประกาศ 15 วัน') {
    var postStart = parseDateSafe_(req.posting_start_date) || updatedAt;
    var postEnd = parseDateSafe_(req.posting_end_date);
    var postRule = getRule('public_posting_15', 15, 'วันปฏิทิน', 'ปิดประกาศรายชื่อ 15 วัน');
    if (!postEnd) {
      postEnd = new Date(postStart.getFullYear(), postStart.getMonth(), postStart.getDate() + postRule.max_days);
    }
    var daysPassed = Math.max(0, countCalendarDaysBetween_(postStart, now));
    var daysLeft = countCalendarDaysBetween_(now, postEnd);
    if (daysLeft <= 0) {
      return {
        color: 'blue', label: 'ครบ 15 วัน (พร้อมจ่าย)', stepName: postRule.step_name,
        elapsedText: 'ครบกำหนดแล้ว (' + daysPassed + ' วัน)', remainingText: 'พร้อมเบิกจ่าย',
        ageDays: Math.max(totalAgeDays, daysPassed),
        isOverdue: false, isWarning: false, isPostingReady: true
      };
    }
    return {
      color: 'blue', label: 'ปิดประกาศฯ (เหลือ ' + daysLeft + ' วัน)', stepName: postRule.step_name,
      elapsedText: daysPassed + '/' + postRule.max_days + ' วัน', remainingText: 'เหลือ ' + daysLeft + ' วัน',
      ageDays: totalAgeDays,
      isOverdue: false, isWarning: false, isPostingReady: false
    };
  }

  var rule, baseDate;
  if (status === 'รับคำร้อง') {
    baseDate = createdAt;
    if (track === 'ฉุกเฉิน') {
      rule = getRule('emergency_survey', 24, 'ชั่วโมง', 'สำรวจความเสียหายเบื้องต้น (ฉุกเฉิน)');
    } else {
      rule = getRule('relief_fact_finding', 3, 'วันทำการ', 'สอบข้อเท็จจริงและสำรวจความเสียหาย');
    }
  } else if (status === 'สำรวจแล้ว') {
    baseDate = updatedAt;
    if (track === 'ฉุกเฉิน') {
      rule = getRule('emergency_relief', 2, 'วันทำการ', 'ดำเนินการช่วยเหลือเบื้องต้น (ฉุกเฉิน)');
    } else {
      rule = getRule('committee_review', 7, 'วันทำการ', 'คณะกรรมการช่วยเหลือประชาชนพิจารณา');
    }
  } else if (status === 'อนุมัติ') {
    baseDate = updatedAt;
    if (track === 'ฉุกเฉิน') {
      rule = getRule('emergency_relief', 2, 'วันทำการ', 'ดำเนินการช่วยเหลือเบื้องต้น (ฉุกเฉิน)');
    } else {
      rule = getRule('disbursement', 5, 'วันทำการ', 'ดำเนินการเบิกจ่ายเงิน/มอบสิ่งของ');
    }
  } else if (status === 'จ่ายแล้ว') {
    baseDate = parseDateSafe_(req.paid_date) || updatedAt;
    rule = getRule('result_posting_24', 15, 'วันปฏิทิน', 'ปิดประกาศรายงานผลการช่วยเหลือ (ข้อ 24)');
  } else {
    return {
      color: 'green', label: 'ปกติ', stepName: status, elapsedText: '-', remainingText: '-',
      ageDays: totalAgeDays, isOverdue: false, isWarning: false, isPostingReady: false
    };
  }

  var elapsed = 0;
  var unitLabel = rule.unit;
  if (rule.unit === 'ชั่วโมง') {
    elapsed = Math.max(0, Math.round((now.getTime() - baseDate.getTime()) / 3600000));
  } else if (rule.unit === 'วันทำการ') {
    elapsed = countWorkingDaysBetween_(baseDate, now);
  } else {
    elapsed = Math.max(0, countCalendarDaysBetween_(baseDate, now));
  }

  var maxVal = Math.max(1, Number(rule.max_days) || 1);
  var ratio = elapsed / maxVal;
  var color = 'green';
  var label = 'ปกติ (' + elapsed + '/' + maxVal + ' ' + unitLabel + ')';
  var isOverdue = false;
  var isWarning = false;

  if (elapsed > maxVal) {
    color = 'red';
    label = 'เกิน SLA (+' + (elapsed - maxVal) + ' ' + unitLabel + ')';
    isOverdue = true;
  } else if (ratio >= 0.75) {
    color = 'yellow';
    label = 'ใกล้ครบกำหนด (' + elapsed + '/' + maxVal + ' ' + unitLabel + ')';
    isWarning = true;
  }

  var rem = maxVal - elapsed;
  var remText = rem >= 0 ? ('เหลือ ' + rem + ' ' + unitLabel) : ('เกิน ' + Math.abs(rem) + ' ' + unitLabel);

  return {
    color: color,
    label: label,
    stepName: rule.step_name,
    elapsedText: elapsed + '/' + maxVal + ' ' + unitLabel,
    remainingText: remText,
    ageDays: totalAgeDays,
    isOverdue: isOverdue,
    isWarning: isWarning,
    isPostingReady: false
  };
}

function normalizeDateOnly_(val) {
  if (!val) return '';
  var d = parseDateSafe_(val);
  if (!d) return String(val).slice(0, 10);
  return Utilities.formatDate(d, APP_TIMEZONE, 'yyyy-MM-dd');
}

function enrichRequestObj_(req, slaList) {
  var copy = {};
  Object.keys(req).forEach(function(k) {
    if (k !== '_rowIndex') copy[k] = req[k];
  });
  copy.incident_date = normalizeDateOnly_(req.incident_date);
  copy.posting_start_date = normalizeDateOnly_(req.posting_start_date);
  copy.posting_end_date = normalizeDateOnly_(req.posting_end_date);
  copy.paid_date = normalizeDateOnly_(req.paid_date);
  copy.estimated_damage = Number(req.estimated_damage) || 0;
  copy.approved_amount = Number(req.approved_amount) || 0;
  copy.household_count = Number(req.household_count) || 1;
  copy.photo_list = parseJsonSafe_(req.photo_urls, []);
  copy.survey_photo_list = parseJsonSafe_(req.survey_photos, []);
  copy.damage_items = parseJsonSafe_(req.damage_items_json, []);
  copy.committee_team = parseJsonSafe_(req.committee_team_json, {});
  copy.created_at_th = formatThaiDateShort_(req.created_at, true);
  copy.updated_at_th = formatThaiDateShort_(req.updated_at, true);
  copy.incident_date_th = formatThaiDateShort_(copy.incident_date, false);
  copy.posting_start_th = copy.posting_start_date ? formatThaiDateShort_(copy.posting_start_date, false) : '';
  copy.posting_end_th = copy.posting_end_date ? formatThaiDateShort_(copy.posting_end_date, false) : '';
  copy.paid_date_th = copy.paid_date ? formatThaiDateShort_(copy.paid_date, false) : '';
  copy.has_idcard = !!String(req.doc_idcard_id || '').trim();
  copy.has_house_reg = !!String(req.doc_house_reg_id || '').trim();
  copy.has_bankbook = !!String(req.doc_bankbook_id || '').trim();
  copy.has_doc_extra = !!String(req.doc_extra_id || '').trim();
  copy.form_extra = parseJsonSafe_(req.form_extra_json, {});
  // ซิงค์คอลัมน์แยกจากชีต Requests เข้า form_extra (รองรับกรณีแก้ไขค่าตรงใน Google Sheet หรือข้อมูลเก่า)
  ['prefix', 'first_name', 'last_name', 'age', 'occupation', 'incident_time', 'incident_end_date', 'incident_end_time',
    'moo', 'road', 'subdistrict', 'district', 'province', 'house_no_status', 'ownership_code', 'village_council_member'
  ].forEach(function(k) {
    var colVal = k === 'incident_end_date' ? normalizeDateOnly_(req[k]) : String(req[k] !== undefined && req[k] !== null ? req[k] : '').trim();
    if (colVal && (copy.form_extra[k] === undefined || copy.form_extra[k] === '')) {
      copy.form_extra[k] = colVal;
    }
  });
  copy.auto_pdf_url = String(req.auto_pdf_url || '');
  copy.slide_pdfs = parseJsonSafe_(req.slide_pdfs_json, []);
  copy.next_followup_date = normalizeDateOnly_(req.next_followup_date);
  copy.next_followup_th = copy.next_followup_date ? formatThaiDateShort_(copy.next_followup_date, false) : '';
  copy.sla = evaluateRequestSla_(copy, slaList);
  return copy;
}

function buildReadableRequestColumns_(extra, pdpaConsentAt) {
  var ex = (extra && typeof extra === 'object') ? extra : {};
  var cases = [];
  if (ex.case_house) cases.push('บ้านเรือนเสียหาย');
  if (ex.case_asset) cases.push('ทรัพย์สิน/เครื่องมืออาชีพ');
  if (ex.case_agri) cases.push('ด้านการเกษตร');
  if (ex.case_death) cases.push('ผู้บาดเจ็บ/เสียชีวิต');

  var agriParts = [];
  if (Number(ex.crop_rice_rai) > 0) agriParts.push('นาข้าว ' + ex.crop_rice_rai + ' ไร่');
  if (Number(ex.crop_field_rai) > 0) agriParts.push('พืชไร่ ' + ex.crop_field_rai + ' ไร่');
  if (Number(ex.crop_tree_rai) > 0) agriParts.push('ไม้ผล ' + ex.crop_tree_rai + ' ไร่');
  if (Number(ex.crop_other_rai) > 0) agriParts.push((ex.crop_other_name || 'พืชอื่นๆ') + ' ' + ex.crop_other_rai + ' ไร่');
  if (Number(ex.fish_pond_qty) > 0) agriParts.push('บ่อปลา ' + ex.fish_pond_qty + ' บ่อ');
  if (Number(ex.shrimp_pond_qty) > 0) agriParts.push('บ่อกุ้ง ' + ex.shrimp_pond_qty + ' บ่อ');
  if (Number(ex.fish_other_qty) > 0) agriParts.push((ex.fish_other_name || 'สัตว์น้ำอื่น') + ' ' + ex.fish_other_qty + ' บ่อ');
  if (Number(ex.live_cattle_qty) > 0) agriParts.push('โค/กระบือ ' + ex.live_cattle_qty + ' ตัว');
  if (Number(ex.live_pig_qty) > 0) agriParts.push('สุกร ' + ex.live_pig_qty + ' ตัว');
  if (Number(ex.live_poultry_qty) > 0) agriParts.push('เป็ด/ไก่ ' + ex.live_poultry_qty + ' ตัว');
  if (Number(ex.live_other_qty) > 0) agriParts.push((ex.live_other_name || 'สัตว์อื่น') + ' ' + ex.live_other_qty + ' ตัว');

  var out = {
    prefix: String(ex.prefix || '').trim(),
    first_name: String(ex.first_name || '').trim(),
    last_name: String(ex.last_name || '').trim(),
    age: ex.age !== '' && ex.age !== null && ex.age !== undefined ? String(ex.age).trim() : '',
    occupation: String(ex.occupation || '').trim(),
    incident_time: String(ex.incident_time || '').trim(),
    incident_end_date: normalizeDateOnly_(ex.incident_end_date),
    incident_end_time: String(ex.incident_end_time || '').trim(),
    moo: String(ex.moo || '').trim(),
    road: String(ex.road || '').trim(),
    subdistrict: String(ex.subdistrict || '').trim(),
    district: String(ex.district || '').trim(),
    province: String(ex.province || '').trim(),
    house_no_status: String(ex.house_no_status || '').trim(),
    ownership_code: String(ex.ownership_code || '').trim(),
    help_cases: cases.join(', '),
    agri_summary: agriParts.join(', '),
    village_council_member: String(ex.village_council_member || '').trim()
  };
  if (pdpaConsentAt !== undefined) {
    out.pdpa_consent_at = String(pdpaConsentAt || '');
  }
  return out;
}

function getVillagesList_() {
  return getRowsAsObjects_('Villages').map(function(v) {
    var vName = String(v.village_name || '').trim();
    var mNo = String(v.moo_no !== undefined && v.moo_no !== null ? v.moo_no : '').trim() || extractMooNumber_(vName, '');
    return {
      village_id: String(v.village_id || ''),
      village_name: vName,
      moo_no: mNo
    };
  });
}

// ----------------------------------------------------------------------------
// 5. GOOGLE DRIVE STORAGE & PDPA PRIVATE DOCUMENT VAULT
// ----------------------------------------------------------------------------

function getOrCreateFolderByName_(folderName, parentFolder) {
  var parent = parentFolder || DriveApp.getRootFolder();
  var iter = parent.getFoldersByName(folderName);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(folderName);
}

function getFolderSafe_(folderId, fallbackName) {
  if (folderId) {
    try {
      var f = DriveApp.getFolderById(folderId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  return getOrCreateFolderByName_(fallbackName);
}

function ensureDriveFoldersInternal_(settingsMap) {
  var photoFolder = getFolderSafe_(settingsMap.photo_folder_id, 'Disaster_Photos');
  var pdfFolder = getFolderSafe_(settingsMap.pdf_folder_id, 'Disaster_PDFs');
  var sensitiveFolder = getFolderSafe_(settingsMap.sensitive_docs_folder_id, 'Disaster_Sensitive_Docs');
  try {
    sensitiveFolder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  } catch (e) {}
  return {
    photo_folder_id: photoFolder.getId(),
    pdf_folder_id: pdfFolder.getId(),
    sensitive_docs_folder_id: sensitiveFolder.getId()
  };
}

function ensureSystemFolders(token) {
  requireRole_(token, ['admin']);
  var settings = getSettingsMap_();
  var ids = ensureDriveFoldersInternal_(settings);
  setSettingValue_('photo_folder_id', ids.photo_folder_id);
  setSettingValue_('pdf_folder_id', ids.pdf_folder_id);
  setSettingValue_('sensitive_docs_folder_id', ids.sensitive_docs_folder_id);
  return { ok: true, folders: ids, message: 'ตรวจสอบและสร้างโฟลเดอร์ Google Drive ครบทั้ง 3 โฟลเดอร์แล้ว' };
}

function decodeBase64DataUrl_(base64Data, defaultMime) {
  var str = String(base64Data || '');
  var mimeType = defaultMime || 'image/jpeg';
  var raw = str;
  var m = str.match(/^data:([^;]+);base64,(.+)$/);
  if (m) {
    mimeType = m[1];
    raw = m[2];
  }
  var bytes = Utilities.base64Decode(raw);
  return { bytes: bytes, mimeType: mimeType };
}

function uploadBase64ImageToDrive_(base64Data, fileName, folderId) {
  if (!base64Data) return '';
  var settings = getSettingsMap_();
  var folder = getFolderSafe_(folderId || settings.photo_folder_id, 'Disaster_Photos');
  if (!settings.photo_folder_id) setSettingValue_('photo_folder_id', folder.getId());

  var decoded = decodeBase64DataUrl_(base64Data, 'image/jpeg');
  var blob = Utilities.newBlob(decoded.bytes, decoded.mimeType, fileName || ('photo_' + Date.now() + '.jpg'));
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  // ใช้ thumbnail URL ความละเอียดสูงเพื่อรองรับการแสดงผล <img> ใน GAS Web App ได้อย่างเสถียร
  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600';
}

function uploadSensitiveDocToDrive_(base64Data, fileName, folderId) {
  if (!base64Data) return '';
  var settings = getSettingsMap_();
  var folder = getFolderSafe_(folderId || settings.sensitive_docs_folder_id, 'Disaster_Sensitive_Docs');
  if (!settings.sensitive_docs_folder_id) setSettingValue_('sensitive_docs_folder_id', folder.getId());

  var decoded = decodeBase64DataUrl_(base64Data, 'image/jpeg');
  var blob = Utilities.newBlob(decoded.bytes, decoded.mimeType, fileName || ('pdpa_doc_' + Date.now() + '.jpg'));
  var file = folder.createFile(blob);
  // PDPA Security: ห้ามเปิดแชร์สาธารณะเด็ดขาด เก็บเฉพาะ File ID ลงฐานข้อมูล
  try {
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  } catch (e) {}
  return file.getId();
}

function getProtectedDocImage(token, fileId) {
  requireAuth_(token);
  if (!fileId) return { ok: false, message: 'ไม่พบรหัสไฟล์เอกสาร' };
  try {
    var file = DriveApp.getFileById(String(fileId).trim());
    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/jpeg';
    var b64 = Utilities.base64Encode(blob.getBytes());
    return {
      ok: true,
      fileName: file.getName(),
      mimeType: mimeType,
      dataUrl: 'data:' + mimeType + ';base64,' + b64
    };
  } catch (e) {
    return { ok: false, message: 'ไม่สามารถเปิดไฟล์เอกสารได้: ' + e.message };
  }
}

function getProtectedPdfFile(token, fileUrlOrId) {
  requireAuth_(token);
  var fileId = extractDriveFileIdFromUrl_(fileUrlOrId);
  if (!fileId) return { ok: false, message: 'ไม่พบรหัสไฟล์ PDF ในระบบ' };
  try {
    var file = DriveApp.getFileById(fileId);
    if (file.isTrashed()) return { ok: false, message: 'ไฟล์ PDF นี้ถูกลบออกจาก Google Drive แล้ว' };
    var blob = file.getBlob();
    var bytes = blob.getBytes();
    var sizeTooLarge = bytes.length > (8 * 1024 * 1024);
    return {
      ok: true,
      fileName: file.getName(),
      pdfUrl: file.getUrl(),
      pdfBase64: sizeTooLarge ? '' : Utilities.base64Encode(bytes),
      sizeTooLargeForInline: sizeTooLarge,
      isPrivate: true
    };
  } catch (e) {
    return { ok: false, message: 'ไม่สามารถเปิดไฟล์ PDF ได้: ' + e.message };
  }
}

function extractDriveFileIdFromUrl_(url) {
  var s = String(url || '').trim();
  if (!s) return '';
  var m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{8,}$/.test(s) ? s : '';
}

function getOrganizedPdfSubfolder_(fiscalYear, docTypeFolderName, isPrivate) {
  var settings = getSettingsMap_();
  var baseFolder = isPrivate
    ? getFolderSafe_(settings.sensitive_docs_folder_id, 'Disaster_Sensitive_Docs')
    : getFolderSafe_(settings.pdf_folder_id, 'Disaster_PDFs');
  var fyFolder = getOrCreateFolderByName_('ปีงบประมาณ_' + (fiscalYear || settings.current_fiscal_year || '2570'), baseFolder);
  var subFolder = getOrCreateFolderByName_(docTypeFolderName, fyFolder);
  if (isPrivate) {
    try { subFolder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) {}
  }
  return subFolder;
}

// ----------------------------------------------------------------------------
// 6. AUTHENTICATION & RBAC SESSION MANAGEMENT
// ----------------------------------------------------------------------------

function loginStaff(username, password) {
  var u = String(username || '').trim();
  var p = String(password || '').trim();
  if (!u || !p) return { ok: false, message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' };

  var users = getRowsAsObjects_('Users');
  var found = null;
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].username).trim() === u && String(users[i].password) === p) {
      found = users[i];
      break;
    }
  }
  if (!found) {
    return { ok: false, message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  var token = Utilities.getUuid();
  var sessionUser = {
    username: String(found.username),
    full_name: String(found.full_name),
    position: String(found.position),
    role: String(found.role)
  };
  CacheService.getScriptCache().put('SESSION_' + token, JSON.stringify(sessionUser), SESSION_TTL_SECONDS);
  return { ok: true, token: token, user: sessionUser };
}

function logoutStaff(token) {
  if (token) {
    CacheService.getScriptCache().remove('SESSION_' + token);
  }
  return { ok: true };
}

function getSessionUser_(token) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get('SESSION_' + token);
  if (!raw) return null;
  return parseJsonSafe_(raw, null);
}

function validateSession(token) {
  var user = getSessionUser_(token);
  if (!user) return { ok: false };
  return { ok: true, user: user };
}

function requireAuth_(token) {
  var user = getSessionUser_(token);
  if (!user) {
    throw new Error('UNAUTHORIZED: เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
  }
  return user;
}

function requireRole_(token, allowedRoles) {
  var user = requireAuth_(token);
  if (allowedRoles.indexOf(user.role) === -1) {
    throw new Error('FORBIDDEN: บัญชีของคุณไม่มีสิทธิ์ดำเนินการในส่วนนี้');
  }
  return user;
}

// ----------------------------------------------------------------------------
// 7. PUBLIC PORTAL APIs (NO LOGIN REQUIRED)
// ----------------------------------------------------------------------------

function getPublicBootstrap() {
  var settings = getSettingsMap_();
  var villages = getVillagesList_();
  var helpTypes = getRowsAsObjects_('Help_Types').map(function(h) {
    return { type_id: String(h.type_id), type_name: String(h.type_name), default_track: String(h.default_track || 'เยียวยา') };
  });
  return {
    ok: true,
    settings: {
      org_name: settings.org_name || 'องค์กรปกครองส่วนท้องถิ่น',
      district_name: settings.district_name || '',
      province_name: settings.province_name || '',
      current_fiscal_year: settings.current_fiscal_year || '2570'
    },
    villages: villages,
    helpTypes: helpTypes
  };
}

function submitPublicRequest(payload) {
  if (!payload) return { ok: false, message: 'ไม่พบข้อมูลคำร้อง' };

  var extra = (payload.form_extra && typeof payload.form_extra === 'object') ? payload.form_extra : {};
  var prefix = String(payload.prefix || extra.prefix || '').trim();
  var firstName = String(payload.first_name || extra.first_name || '').trim();
  var lastName = String(payload.last_name || extra.last_name || '').trim();
  var applicantName = String(payload.applicant_name || '').trim();
  if (!applicantName && (firstName || lastName)) {
    applicantName = (prefix + firstName + (lastName ? (' ' + lastName) : '')).trim();
  }
  if (!firstName && applicantName) {
    var sp = splitThaiFullName_(applicantName);
    prefix = prefix || sp.prefix;
    firstName = sp.firstName;
    lastName = lastName || sp.lastName;
  }
  extra.prefix = prefix;
  extra.first_name = firstName;
  extra.last_name = lastName;

  var nationalId = String(payload.national_id || '').replace(/\D/g, '');
  var phone = normalizePhone_(payload.phone);
  var helpType = String(payload.help_type || '').trim();
  var village = String(payload.village || '').trim();
  var address = String(payload.address || '').trim();
  if (!address && extra.house_no_status === 'บ้านไม่มีเลขที่') {
    address = 'บ้านไม่มีเลขที่';
  }
  var incidentDate = String(payload.incident_date || todayDateStr_()).trim();
  var incidentDetail = String(payload.incident_detail || extra.house_damage_desc || extra.asset_damage_desc || '').trim();

  if (!applicantName || !helpType || !village || !address || !incidentDetail) {
    return { ok: false, message: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน' };
  }
  if (nationalId.length !== 13) {
    return { ok: false, message: 'เลขบัตรประจำตัวประชาชนต้องมีครบ 13 หลัก' };
  }
  if (phone.length < 9) {
    return { ok: false, message: 'กรุณากรอกเบอร์โทรศัพท์ที่ติดต่อได้ให้ถูกต้อง' };
  }
  if (!payload.pdpa_consent) {
    return { ok: false, message: 'กรุณายืนยันการยินยอมตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)' };
  }

  var settings = getSettingsMap_();
  var helpTypes = getRowsAsObjects_('Help_Types');
  var matchedHt = helpTypes.filter(function(h) { return String(h.type_name) === helpType; })[0];
  var trackType = payload.track_type || (matchedHt ? matchedHt.default_track : 'เยียวยา');
  var fiscalYear = settings.current_fiscal_year || '2570';

  var reqCode = generateNextCode_('Requests', 'request_code', 'R');
  var nowStr = nowIso_();

  // อัปโหลดรูปถ่ายความเสียหาย (สูงสุด 4 รูป)
  var uploadedPhotos = [];
  var rawPhotos = Array.isArray(payload.photos) ? payload.photos.slice(0, 4) : [];
  rawPhotos.forEach(function(b64, idx) {
    if (b64) {
      var url = uploadBase64ImageToDrive_(b64, reqCode + '_damage_' + (idx + 1) + '.jpg', settings.photo_folder_id);
      if (url) uploadedPhotos.push(url);
    }
  });

  // อัปโหลดเอกสารส่วนบุคคลแบบ Private PDPA (ไม่แชร์สาธารณะ เก็บเฉพาะ File ID)
  var docIdcardId = payload.doc_idcard ? uploadSensitiveDocToDrive_(payload.doc_idcard, reqCode + '_idcard.jpg', settings.sensitive_docs_folder_id) : '';
  var docHouseRegId = payload.doc_house_reg ? uploadSensitiveDocToDrive_(payload.doc_house_reg, reqCode + '_housereg.jpg', settings.sensitive_docs_folder_id) : '';
  var docBankbookId = payload.doc_bankbook ? uploadSensitiveDocToDrive_(payload.doc_bankbook, reqCode + '_bankbook.jpg', settings.sensitive_docs_folder_id) : '';
  var docExtraId = payload.doc_extra ? uploadSensitiveDocToDrive_(payload.doc_extra, reqCode + '_extra.jpg', settings.sensitive_docs_folder_id) : '';

  var vulnerableStr = Array.isArray(payload.vulnerable_groups)
    ? payload.vulnerable_groups.join(', ')
    : String(payload.vulnerable_groups || '');

  var pubMembers = Array.isArray(payload.members)
    ? payload.members.filter(function(m) { return m && String(m.full_name || '').trim(); }).slice(0, 10)
    : [];
  var finalHouseholdCount = Math.max(Number(payload.household_count) || 1, pubMembers.length || 1);
  if (!extra.moo) extra.moo = extractMooNumber_(village, '');
  if (!extra.house_no) extra.house_no = address;
  if (!extra.subdistrict) extra.subdistrict = String(settings.org_name || '').replace(/^องค์การบริหารส่วนตำบล|^อบต\.|^เทศบาลตำบล/, '').trim();
  if (!extra.district) extra.district = String(settings.district_name || '').replace(/^อำเภอ|^อ\./, '').trim();
  if (!extra.province) extra.province = String(settings.province_name || '').replace(/^จังหวัด|^จ\./, '').trim();

  ensureRequestSlideColumns_();

  var reqObj = {
    request_code: reqCode,
    fiscal_year: fiscalYear,
    track_type: trackType,
    help_type: helpType,
    applicant_name: applicantName,
    national_id: nationalId,
    phone: phone,
    household_count: finalHouseholdCount,
    village: village,
    address: address,
    house_ownership: String(payload.house_ownership || 'เจ้าของบ้าน'),
    incident_date: incidentDate,
    incident_detail: incidentDetail,
    requested_support: String(payload.requested_support || '').trim(),
    photo_urls: JSON.stringify(uploadedPhotos),
    status: 'รับคำร้อง',
    damage_detail: String(extra.house_damage_desc || ''),
    estimated_damage: Number(payload.estimated_damage) || 0,
    survey_result: '',
    survey_photos: '[]',
    surveyor_name: '',
    approved_amount: 0,
    approved_items: '',
    committee_remark: '',
    posting_start_date: '',
    posting_end_date: '',
    paid_date: '',
    fact_pdf_url: '',
    created_at: nowStr,
    updated_at: nowStr,
    gps_coords: String(payload.gps_coords || '').trim(),
    bank_name: String(payload.bank_name || '').trim(),
    bank_account_name: String(payload.bank_account_name || '').trim(),
    bank_account_no: String(payload.bank_account_no || '').replace(/\s+/g, ''),
    vulnerable_groups: vulnerableStr,
    house_floors: String(payload.house_floors || '').trim(),
    house_wall_type: String(payload.house_wall_type || '').trim(),
    house_roof_type: String(payload.house_roof_type || '').trim(),
    damage_level: String(payload.damage_level || '').trim(),
    informant_name: String(extra.informant_same === false && extra.informant_name ? extra.informant_name : applicantName).trim(),
    informant_relation: String(extra.informant_same === false && extra.informant_relation ? extra.informant_relation : 'เจ้าบ้าน').trim(),
    damage_items_json: '[]',
    committee_team_json: '{}',
    doc_idcard_id: docIdcardId,
    doc_house_reg_id: docHouseRegId,
    doc_bankbook_id: docBankbookId,
    auto_pdf_url: '',
    slide_pdfs_json: '[]',
    form_extra_json: JSON.stringify(extra),
    doc_extra_id: docExtraId
  };
  var readableCols = buildReadableRequestColumns_(extra, nowStr);
  Object.keys(readableCols).forEach(function(k) { reqObj[k] = readableCols[k]; });

  appendObjectToSheet_('Requests', reqObj);

  // เพิ่มรายชื่อสมาชิกใน Household_Members (สูงสุด 10 คนตามฟอร์มข้อ 8; หากไม่ได้กรอกรายคน ให้เพิ่มเจ้าบ้านเป็นแถวแรก)
  if (pubMembers.length > 0) {
    pubMembers.forEach(function(m) {
      appendObjectToSheet_('Household_Members', {
        member_id: generateUniqueId_('MEM'),
        request_code: reqCode,
        full_name: String(m.full_name || '').trim(),
        age: m.age !== '' && m.age !== null && m.age !== undefined ? Number(m.age) : '',
        relation: String(m.relation || '').trim(),
        occupation: String(m.occupation || '').trim(),
        monthly_income: Number(m.monthly_income) || 0,
        injury_status: String(m.injury_status || 'ปกติ'),
        education: String(m.education || '').trim(),
        remark: String(m.remark || '').trim()
      });
    });
  } else {
    appendObjectToSheet_('Household_Members', {
      member_id: generateUniqueId_('MEM'),
      request_code: reqCode,
      full_name: applicantName,
      age: extra.age !== undefined && extra.age !== '' ? Number(extra.age) : '',
      relation: 'เจ้าบ้าน',
      occupation: String(extra.occupation || ''),
      monthly_income: 0,
      injury_status: 'ปกติ',
      education: '',
      remark: 'ผู้ยื่นคำร้อง'
    });
  }

  // สร้าง Timeline แรก
  addTimelineEntry_(reqCode, 'รับคำร้อง', 'ประชาชนยื่นคำร้องออนไลน์ (' + helpType + ' · ' + trackType + ')', applicantName);

  // ส่งแจ้งเตือน Telegram แบบ Real-time
  notifyNewRequestTelegram_(reqObj, uploadedPhotos.length);

  var hasAutoOnSubmit = hasActiveAutoSlideOnSubmit_(settings);

  return {
    ok: true,
    request_code: reqCode,
    has_auto_slide_pdf: hasAutoOnSubmit,
    message: 'ส่งคำร้องขอรับความช่วยเหลือเรียบร้อยแล้ว'
  };
}

function trackPublicRequest(query) {
  var q = String(query || '').trim();
  if (!q) return { ok: false, message: 'กรุณาระบุเลขที่คำร้องหรือเบอร์โทรศัพท์' };

  var qUpper = q.toUpperCase();
  var qDigits = normalizePhone_(q);

  var requests = getRowsAsObjects_('Requests');
  var slaList = getRowsAsObjects_('SLA_Settings');
  var timelines = getRowsAsObjects_('Timelines');

  var matched = requests.filter(function(r) {
    var code = String(r.request_code || '').trim().toUpperCase();
    var ph = normalizePhone_(r.phone);
    if (code === qUpper) return true;
    if (qDigits.length >= 9 && ph === qDigits) return true;
    return false;
  });

  if (matched.length === 0) {
    return { ok: false, message: 'ไม่พบคำร้องที่ตรงกับ "' + q + '" กรุณาตรวจสอบเลขที่คำร้องหรือเบอร์โทรศัพท์อีกครั้ง' };
  }

  // เรียงใหม่สุดขึ้นก่อน และปกปิดข้อมูลส่วนบุคคลตาม PDPA
  matched.sort(function(a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });

  var items = matched.map(function(r) {
    var enriched = enrichRequestObj_(r, slaList);
    var reqTimelines = timelines
      .filter(function(t) {
        return String(t.request_code) === String(r.request_code) && String(t.visibility || 'public') !== 'internal';
      })
      .sort(function(a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); })
      .map(function(t) {
        var nf = normalizeDateOnly_(t.next_followup_date);
        return {
          status_title: String(t.status_title || ''),
          description: String(t.description || ''),
          action_by: String(t.action_by || ''),
          category: String(t.category || 'สถานะระบบ'),
          next_followup_th: nf ? formatThaiDateShort_(nf, false) : '',
          created_at_th: formatThaiDateShort_(t.created_at, true)
        };
      });

    return {
      request_code: enriched.request_code,
      fiscal_year: enriched.fiscal_year,
      track_type: enriched.track_type,
      help_type: enriched.help_type,
      applicant_name: enriched.applicant_name,
      national_id_masked: maskNationalId_(enriched.national_id),
      village: enriched.village,
      address: enriched.address,
      incident_date_th: enriched.incident_date_th,
      incident_detail: enriched.incident_detail,
      requested_support: enriched.requested_support,
      status: enriched.status,
      approved_amount: enriched.approved_amount,
      approved_items: enriched.approved_items,
      committee_remark: enriched.committee_remark,
      posting_start_date: enriched.posting_start_date,
      posting_end_date: enriched.posting_end_date,
      posting_start_th: enriched.posting_start_th,
      posting_end_th: enriched.posting_end_th,
      paid_date_th: enriched.paid_date_th,
      created_at_th: enriched.created_at_th,
      updated_at_th: enriched.updated_at_th,
      sla: enriched.sla,
      has_idcard: enriched.has_idcard,
      has_house_reg: enriched.has_house_reg,
      has_bankbook: enriched.has_bankbook,
      has_doc_extra: enriched.has_doc_extra,
      auto_pdf_url: enriched.auto_pdf_url || '',
      timelines: reqTimelines
    };
  });

  return { ok: true, results: items };
}

// ----------------------------------------------------------------------------
// 8. STAFF DASHBOARD & BOOTSTRAP APIs
// ----------------------------------------------------------------------------

function getAppBootstrap(token, selectedFiscalYear) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var budgets = getRowsAsObjects_('Budgets').map(function(b) {
    return { fiscal_year: String(b.fiscal_year), total_amount: Number(b.total_amount) || 0 };
  }).sort(function(a, b) { return b.fiscal_year.localeCompare(a.fiscal_year); });

  var activeFy = String(selectedFiscalYear || settings.current_fiscal_year || (budgets[0] ? budgets[0].fiscal_year : '2570'));
  var villages = getVillagesList_();
  var helpTypes = getRowsAsObjects_('Help_Types').map(function(h) {
    return { type_id: String(h.type_id), type_name: String(h.type_name), default_track: String(h.default_track || 'เยียวยา') };
  });
  var slaSettings = getRowsAsObjects_('SLA_Settings').map(function(s) {
    return {
      step_key: String(s.step_key),
      step_name: String(s.step_name),
      track_type: String(s.track_type),
      max_days: Number(s.max_days) || 1,
      unit: String(s.unit || 'วันทำการ')
    };
  });

  var allRequestsRaw = getRowsAsObjects_('Requests');
  var allRequests = allRequestsRaw.map(function(r) { return enrichRequestObj_(r, slaSettings); });
  allRequests.sort(function(a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });

  var fyRequests = allRequests.filter(function(r) { return String(r.fiscal_year) === activeFy; });
  var budgetObj = budgets.filter(function(b) { return b.fiscal_year === activeFy; })[0];
  var totalBudget = budgetObj ? budgetObj.total_amount : 0;

  var approvedStatuses = ['อนุมัติ', 'ปิดประกาศ 15 วัน', 'จ่ายแล้ว', 'ปิดประกาศผล'];
  var paidStatuses = ['จ่ายแล้ว', 'ปิดประกาศผล'];
  var pendingStatuses = ['รับคำร้อง', 'สำรวจแล้ว'];

  var approvedSum = 0;
  var paidSum = 0;
  var pendingCount = 0;
  var assistedCount = 0;
  var byHelpType = {};
  var byVillage = {};

  fyRequests.forEach(function(r) {
    if (approvedStatuses.indexOf(r.status) !== -1) approvedSum += r.approved_amount;
    if (paidStatuses.indexOf(r.status) !== -1) {
      paidSum += r.approved_amount;
      assistedCount++;
    }
    if (pendingStatuses.indexOf(r.status) !== -1) pendingCount++;
    byHelpType[r.help_type] = (byHelpType[r.help_type] || 0) + 1;
    byVillage[r.village] = (byVillage[r.village] || 0) + 1;
  });

  var remainingBudget = Math.max(0, totalBudget - approvedSum);
  var usedPercent = totalBudget > 0 ? Math.min(100, Math.round((approvedSum / totalBudget) * 1000) / 10) : 0;

  // รายการค้างดำเนินการ เรียงจากค้างนานที่สุดและเร่งด่วนสุดขึ้นก่อน
  var activePending = fyRequests.filter(function(r) {
    return r.status !== 'ปิดประกาศผล' && r.status !== 'ไม่อนุมัติ';
  }).sort(function(a, b) {
    var weight = { red: 4, yellow: 3, blue: 2, green: 1, gray: 0 };
    var dw = (weight[b.sla.color] || 0) - (weight[a.sla.color] || 0);
    if (dw !== 0) return dw;
    return (b.sla.ageDays || 0) - (a.sla.ageDays || 0);
  });

  var urgentReports = getRowsAsObjects_('Urgent_Reports').map(enrichUrgentReport_).sort(function(a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });

  // ซ่อนข้อมูลลับ (เช่น telegram_bot_token) หากไม่ใช่ admin
  var safeSettings = {
    org_name: settings.org_name || 'องค์กรปกครองส่วนท้องถิ่น',
    district_name: settings.district_name || '',
    province_name: settings.province_name || '',
    official_doc_prefix: settings.official_doc_prefix || '',
    mayor_name: settings.mayor_name || '',
    mayor_position: settings.mayor_position || '',
    current_fiscal_year: settings.current_fiscal_year || '2570',
    use_thai_numerals: settings.use_thai_numerals !== 'false',
    auto_slide_pdf_on_submit: settings.auto_slide_pdf_on_submit !== 'false'
  };
  if (user.role === 'admin') {
    safeSettings.photo_folder_id = settings.photo_folder_id || '';
    safeSettings.pdf_folder_id = settings.pdf_folder_id || '';
    safeSettings.sensitive_docs_folder_id = settings.sensitive_docs_folder_id || '';
    safeSettings.urgent_template_id = settings.urgent_template_id || '';
    safeSettings.fact_template_id = settings.fact_template_id || '';
    safeSettings.posting_template_id = settings.posting_template_id || '';
    safeSettings.org_logo_file_id = settings.org_logo_file_id || '';
    safeSettings.org_logo_url = settings.org_logo_file_id
      ? ('https://drive.google.com/thumbnail?id=' + settings.org_logo_file_id + '&sz=w400')
      : '';
    safeSettings.slide_tpl_urgent = settings.slide_tpl_urgent || '';
    safeSettings.slide_tpl_fact = settings.slide_tpl_fact || '';
    safeSettings.slide_tpl_posting = settings.slide_tpl_posting || '';
    safeSettings.slide_tpl_receipt = settings.slide_tpl_receipt || '';
    safeSettings.slide_tpl_cert = settings.slide_tpl_cert || '';
    safeSettings.slide_tpl_req_receipt = settings.slide_tpl_req_receipt || '';
    safeSettings.telegram_bot_token = settings.telegram_bot_token || '';
    safeSettings.telegram_chat_id = settings.telegram_chat_id || '';
  }

  var slideTemplates = getSlideTemplatesList_();

  var fiscalYears = budgets.map(function(b) { return b.fiscal_year; });
  if (fiscalYears.indexOf(activeFy) === -1) fiscalYears.unshift(activeFy);

  return {
    ok: true,
    user: user,
    activeFiscalYear: activeFy,
    fiscalYears: fiscalYears,
    settings: safeSettings,
    budgets: budgets,
    villages: villages,
    helpTypes: helpTypes,
    slaSettings: slaSettings,
    requests: fyRequests,
    allRequestsCount: allRequests.length,
    urgentReports: urgentReports,
    slideTemplates: slideTemplates,
    telegramTriggerEnabled: user.role === 'admin' ? isDailySlaTriggerActive_() : false,
    dashboard: {
      totalRequests: fyRequests.length,
      pendingCount: pendingCount,
      assistedCount: assistedCount,
      totalBudget: totalBudget,
      approvedSum: approvedSum,
      paidSum: paidSum,
      remainingBudget: remainingBudget,
      usedPercent: usedPercent,
      pendingQueue: activePending,
      byHelpType: byHelpType,
      byVillage: byVillage
    }
  };
}

function getRequestDetail(token, requestCode) {
  requireAuth_(token);
  var slaList = getRowsAsObjects_('SLA_Settings');
  var requests = getRowsAsObjects_('Requests');
  var req = requests.filter(function(r) { return String(r.request_code) === String(requestCode); })[0];
  if (!req) return { ok: false, message: 'ไม่พบข้อมูลคำร้อง ' + requestCode };

  var members = getRowsAsObjects_('Household_Members')
    .filter(function(m) { return String(m.request_code) === String(requestCode); })
    .map(function(m) {
      return {
        member_id: String(m.member_id || ''),
        request_code: String(m.request_code || ''),
        full_name: String(m.full_name || ''),
        age: m.age !== '' && m.age !== null ? Number(m.age) : '',
        relation: String(m.relation || ''),
        occupation: String(m.occupation || ''),
        monthly_income: Number(m.monthly_income) || 0,
        injury_status: String(m.injury_status || 'ปกติ'),
        education: String(m.education || ''),
        remark: String(m.remark || '')
      };
    });

  var timelines = getRowsAsObjects_('Timelines')
    .filter(function(t) { return String(t.request_code) === String(requestCode); })
    .sort(function(a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); })
    .map(function(t) {
      var nf = normalizeDateOnly_(t.next_followup_date);
      return {
        timeline_id: String(t.timeline_id || ''),
        status_title: String(t.status_title || ''),
        description: String(t.description || ''),
        action_by: String(t.action_by || ''),
        category: String(t.category || 'สถานะระบบ'),
        visibility: String(t.visibility || 'public') === 'internal' ? 'internal' : 'public',
        next_followup_date: nf,
        next_followup_th: nf ? formatThaiDateShort_(nf, false) : '',
        created_at: String(t.created_at || ''),
        created_at_th: formatThaiDateShort_(t.created_at, true)
      };
    });

  // คำนวณงบคงเหลือของปีงบประมาณของเคสนี้
  var budgetInfo = getFiscalBudgetSummary_(req.fiscal_year);

  return {
    ok: true,
    request: enrichRequestObj_(req, slaList),
    members: members,
    timelines: timelines,
    budgetInfo: budgetInfo
  };
}

function getFiscalBudgetSummary_(fiscalYear) {
  var fy = String(fiscalYear || getSettingsMap_().current_fiscal_year || '2570');
  var budgets = getRowsAsObjects_('Budgets');
  var b = budgets.filter(function(x) { return String(x.fiscal_year) === fy; })[0];
  var total = b ? (Number(b.total_amount) || 0) : 0;

  var approvedStatuses = ['อนุมัติ', 'ปิดประกาศ 15 วัน', 'จ่ายแล้ว', 'ปิดประกาศผล'];
  var approvedSum = 0;
  getRowsAsObjects_('Requests').forEach(function(r) {
    if (String(r.fiscal_year) === fy && approvedStatuses.indexOf(String(r.status)) !== -1) {
      approvedSum += Number(r.approved_amount) || 0;
    }
  });
  return {
    fiscal_year: fy,
    total_amount: total,
    approved_sum: approvedSum,
    remaining_amount: Math.max(0, total - approvedSum)
  };
}

function ensureTimelineColumns_() {
  var sheet = getSheet_('Timelines');
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return;
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
  var missing = SHEET_SCHEMAS.Timelines.filter(function(c) { return headers.indexOf(c) === -1; });
  if (missing.length > 0) {
    sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    styleHeaderRow_(sheet, lastCol + missing.length);
  }
}

function addTimelineEntry_(requestCode, statusTitle, description, actionBy, extraOpts) {
  ensureTimelineColumns_();
  var o = extraOpts || {};
  appendObjectToSheet_('Timelines', {
    timeline_id: generateUniqueId_('TL'),
    request_code: requestCode,
    status_title: statusTitle,
    description: description,
    action_by: actionBy || 'ระบบ',
    created_at: nowIso_(),
    category: String(o.category || 'สถานะระบบ'),
    visibility: String(o.visibility || 'public') === 'internal' ? 'internal' : 'public',
    next_followup_date: normalizeDateOnly_(o.next_followup_date)
  });
}

function syncRequestNextFollowupDate_(requestCode) {
  ensureRequestSlideColumns_();
  var tls = getRowsAsObjects_('Timelines')
    .filter(function(t) { return String(t.request_code) === String(requestCode) && normalizeDateOnly_(t.next_followup_date); })
    .sort(function(a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
  var latestDate = tls.length > 0 ? normalizeDateOnly_(tls[0].next_followup_date) : '';
  updateObjectInSheet_('Requests', 'request_code', requestCode, { next_followup_date: latestDate });
}

function addFollowupNote(token, payload) {
  var user = requireAuth_(token);
  var p = payload || {};
  var reqCode = String(p.request_code || '').trim();
  var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!req) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  var category = String(p.category || 'โทรติดตาม').trim();
  var title = String(p.status_title || category).trim();
  var desc = String(p.description || '').trim();
  if (!desc) return { ok: false, message: 'กรุณากรอกรายละเอียดการติดตามผล' };
  var visibility = String(p.visibility || 'public') === 'internal' ? 'internal' : 'public';
  var nextDate = normalizeDateOnly_(p.next_followup_date);

  addTimelineEntry_(reqCode, title, desc, user.full_name, {
    category: category,
    visibility: visibility,
    next_followup_date: nextDate
  });

  ensureRequestSlideColumns_();
  if (nextDate || p.clear_followup_date) {
    updateObjectInSheet_('Requests', 'request_code', reqCode, {
      next_followup_date: p.clear_followup_date ? '' : nextDate,
      updated_at: nowIso_()
    });
  } else {
    updateObjectInSheet_('Requests', 'request_code', reqCode, { updated_at: nowIso_() });
  }

  if (p.notify_telegram) {
    sendTelegramMessage_(
      '📝 <b>บันทึกติดตามผลคำร้อง (' + escapeTelegramHtml_(category) + ')</b>\n' +
      'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqCode) + '</b> (' + escapeTelegramHtml_(req.applicant_name) + ')\n' +
      'หัวข้อ: ' + escapeTelegramHtml_(title) + '\n' +
      'รายละเอียด: ' + escapeTelegramHtml_(desc) + '\n' +
      (nextDate ? ('📅 นัดติดตามครั้งถัดไป: ' + formatThaiDateShort_(nextDate, false) + '\n') : '') +
      'ผู้บันทึก: ' + escapeTelegramHtml_(user.full_name)
    );
  }
  return getRequestDetail(token, reqCode);
}

function updateFollowupNote(token, payload) {
  var user = requireAuth_(token);
  var p = payload || {};
  var tlId = String(p.timeline_id || '').trim();
  if (!tlId) return { ok: false, message: 'ไม่พบรหัสรายการติดตาม' };
  ensureTimelineColumns_();
  var existing = getRowsAsObjects_('Timelines').filter(function(t) { return String(t.timeline_id) === tlId; })[0];
  if (!existing) return { ok: false, message: 'ไม่พบรายการบันทึกติดตามผลนี้' };
  if (user.role !== 'admin' && String(existing.action_by || '') !== String(user.full_name || '')) {
    throw new Error('FORBIDDEN: แก้ไขได้เฉพาะผู้บันทึกหรือผู้ดูแลระบบเท่านั้น');
  }
  var desc = String(p.description || '').trim();
  if (!desc) return { ok: false, message: 'กรุณากรอกรายละเอียดการติดตามผล' };
  var category = String(p.category || existing.category || 'โทรติดตาม').trim();
  var title = String(p.status_title || category).trim();
  var visibility = String(p.visibility || existing.visibility || 'public') === 'internal' ? 'internal' : 'public';
  var nextDate = normalizeDateOnly_(p.next_followup_date);

  updateObjectInSheet_('Timelines', 'timeline_id', tlId, {
    status_title: title,
    description: desc,
    category: category,
    visibility: visibility,
    next_followup_date: nextDate
  });
  syncRequestNextFollowupDate_(existing.request_code);
  return getRequestDetail(token, existing.request_code);
}

function deleteFollowupNote(token, timelineId) {
  var user = requireAuth_(token);
  var tlId = String(timelineId || '').trim();
  if (!tlId) return { ok: false, message: 'ไม่พบรหัสรายการติดตาม' };
  var existing = getRowsAsObjects_('Timelines').filter(function(t) { return String(t.timeline_id) === tlId; })[0];
  if (!existing) return { ok: false, message: 'ไม่พบรายการบันทึกติดตามผลนี้' };
  if (user.role !== 'admin' && String(existing.action_by || '') !== String(user.full_name || '')) {
    throw new Error('FORBIDDEN: ลบได้เฉพาะผู้บันทึกหรือผู้ดูแลระบบเท่านั้น');
  }
  deleteRowsByMatch_('Timelines', 'timeline_id', tlId);
  syncRequestNextFollowupDate_(existing.request_code);
  return getRequestDetail(token, existing.request_code);
}

function sendCaseFollowupTelegram(token, requestCode, customNote) {
  var user = requireAuth_(token);
  var reqCode = String(requestCode || '').trim();
  var slaList = getRowsAsObjects_('SLA_Settings');
  var raw = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!raw) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };
  var req = enrichRequestObj_(raw, slaList);
  var missingDocs = [];
  if (!req.has_idcard) missingDocs.push('บัตร ปชช.');
  if (!req.has_house_reg) missingDocs.push('ทะเบียนบ้าน');
  if (!req.has_bankbook) missingDocs.push('สมุดบัญชี');
  var noteStr = String(customNote || '').trim();
  var msg =
    '📣 <b>แจ้งเตือนเร่งติดตามเคสคำร้อง</b>\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(req.request_code) + '</b>\n' +
    'ผู้ประสบภัย: ' + escapeTelegramHtml_(req.applicant_name) + ' (' + escapeTelegramHtml_(req.village) + ')\n' +
    'สถานะปัจจุบัน: <b>' + escapeTelegramHtml_(req.status) + '</b> · ' + escapeTelegramHtml_(req.sla ? req.sla.label : '') + '\n' +
    (missingDocs.length > 0 ? ('⚠️ เอกสารที่ยังขาด: ' + missingDocs.join(', ') + '\n') : '✅ เอกสารประจำตัวครบถ้วน\n') +
    (req.next_followup_th ? ('📅 นัดติดตาม: ' + req.next_followup_th + '\n') : '') +
    (noteStr ? ('💬 ข้อความติดตาม: ' + escapeTelegramHtml_(noteStr) + '\n') : '') +
    'ส่งเตือนโดย: ' + escapeTelegramHtml_(user.full_name);

  var tg = sendTelegramMessage_(msg);
  if (!tg.ok) {
    return { ok: false, message: tg.skipped ? 'ยังไม่ได้ตั้งค่า Telegram Bot Token / Chat ID ในหน้าตั้งค่าแท็บ 4' : ('ส่งแจ้งเตือนไม่สำเร็จ: ' + (tg.error || '')) };
  }
  addTimelineEntry_(reqCode, 'ส่งแจ้งเตือนเร่งติดตาม', (noteStr || 'ส่งข้อความเร่งติดตามเข้ากลุ่ม Telegram'), user.full_name, {
    category: 'หมายเหตุภายใน',
    visibility: 'internal'
  });
  return { ok: true, message: 'ส่งแจ้งเตือนติดตามเคส ' + reqCode + ' เข้า Telegram เรียบร้อยแล้ว' };
}

function createStaffWalkinRequest(token, payload) {
  var user = requireAuth_(token);
  var p = payload || {};
  var mergedPayload = {};
  Object.keys(p).forEach(function(k) { mergedPayload[k] = p[k]; });
  mergedPayload.pdpa_consent = true;
  var res = submitPublicRequest(mergedPayload);
  if (!res || !res.ok) return res;
  ensureRequestSlideColumns_();
  updateObjectInSheet_('Requests', 'request_code', res.request_code, {
    pdpa_consent_at: 'staff_intake:' + user.username + '@' + nowIso_()
  });
  addTimelineEntry_(res.request_code, 'รับคำร้อง (Walk-in)', 'เจ้าหน้าที่บันทึกคำร้องแทนประชาชนที่สำนักงาน/ทางโทรศัพท์', user.full_name, {
    category: 'สถานะระบบ',
    visibility: 'public'
  });
  return res;
}

function batchStartPosting15Days(token, requestCodes, startDate) {
  var user = requireRole_(token, ['admin', 'committee']);
  var codes = Array.isArray(requestCodes) ? requestCodes.map(function(c) { return String(c || '').trim(); }).filter(Boolean) : [];
  if (codes.length === 0) return { ok: false, message: 'กรุณาเลือกรายการคำร้องอย่างน้อย 1 รายการ' };
  var pStart = normalizeDateOnly_(startDate) || todayDateStr_();
  var pEnd = addCalendarDaysStr_(pStart, 15);
  var allReqs = getRowsAsObjects_('Requests');
  var updated = [];
  var skipped = [];
  codes.forEach(function(code) {
    var req = allReqs.filter(function(r) { return String(r.request_code) === code; })[0];
    if (!req) { skipped.push(code + ' (ไม่พบ)'); return; }
    if (String(req.status) !== 'อนุมัติ') { skipped.push(code + ' (สถานะ ' + req.status + ')'); return; }
    updateObjectInSheet_('Requests', 'request_code', code, {
      status: 'ปิดประกาศ 15 วัน',
      posting_start_date: pStart,
      posting_end_date: pEnd,
      updated_at: nowIso_()
    });
    addTimelineEntry_(code, 'ปิดประกาศ 15 วัน', 'เริ่มปิดประกาศรายชื่อแบบกลุ่ม ' + formatThaiDateShort_(pStart, false) + ' - ' + formatThaiDateShort_(pEnd, false), user.full_name);
    updated.push(code);
  });
  if (updated.length > 0) {
    sendTelegramMessage_(
      '📢 <b>เริ่มปิดประกาศรายชื่อ 15 วันแบบกลุ่ม</b>\n' +
      'จำนวน: <b>' + updated.length + ' รายการ</b> (' + escapeTelegramHtml_(updated.join(', ')) + ')\n' +
      'ระยะเวลา: ' + formatThaiDateShort_(pStart, false) + ' ถึง ' + formatThaiDateShort_(pEnd, false) + '\n' +
      'ดำเนินการโดย: ' + escapeTelegramHtml_(user.full_name)
    );
  }
  return {
    ok: updated.length > 0,
    updated: updated,
    skipped: skipped,
    message: updated.length > 0
      ? ('เริ่มปิดประกาศ 15 วันสำเร็จ ' + updated.length + ' รายการ' + (skipped.length > 0 ? (' (ข้าม ' + skipped.length + ' รายการที่ไม่ได้อยู่สถานะอนุมัติ)') : ''))
      : ('ไม่สามารถเริ่มปิดประกาศได้ กรุณาเลือกเฉพาะคำร้องที่อยู่สถานะ "อนุมัติ" เท่านั้น')
  };
}

// ----------------------------------------------------------------------------
// 9. REQUEST LIFECYCLE: SURVEY, COMMITTEE, POSTING 15 DAYS, PAY, CLAUSE 24
// ----------------------------------------------------------------------------

function saveSurveyData(token, payload) {
  var user = requireAuth_(token);
  var reqCode = String(payload.request_code || '').trim();
  var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!req) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  var settings = getSettingsMap_();

  // จัดการรูปถ่ายลงพื้นที่สำรวจ
  var existingSurveyPhotos = Array.isArray(payload.existing_survey_photos)
    ? payload.existing_survey_photos
    : parseJsonSafe_(req.survey_photos, []);
  var newSurveyPhotos = Array.isArray(payload.new_survey_photos) ? payload.new_survey_photos : [];
  newSurveyPhotos.forEach(function(b64, idx) {
    if (b64) {
      var url = uploadBase64ImageToDrive_(b64, reqCode + '_survey_' + Date.now() + '_' + idx + '.jpg', settings.photo_folder_id);
      if (url) existingSurveyPhotos.push(url);
    }
  });

  // จัดการเอกสารส่วนบุคคล (ถ่ายเพิ่ม / ถ่ายซ่อมแทนรูปเดิม / ลบ)
  var docIdcardId = String(req.doc_idcard_id || '');
  var docHouseRegId = String(req.doc_house_reg_id || '');
  var docBankbookId = String(req.doc_bankbook_id || '');
  var docExtraId = String(req.doc_extra_id || '');

  if (payload.delete_doc_idcard) docIdcardId = '';
  if (payload.delete_doc_house_reg) docHouseRegId = '';
  if (payload.delete_doc_bankbook) docBankbookId = '';
  if (payload.delete_doc_extra) docExtraId = '';

  if (payload.new_doc_idcard) {
    docIdcardId = uploadSensitiveDocToDrive_(payload.new_doc_idcard, reqCode + '_idcard_' + Date.now() + '.jpg', settings.sensitive_docs_folder_id);
  }
  if (payload.new_doc_house_reg) {
    docHouseRegId = uploadSensitiveDocToDrive_(payload.new_doc_house_reg, reqCode + '_housereg_' + Date.now() + '.jpg', settings.sensitive_docs_folder_id);
  }
  if (payload.new_doc_bankbook) {
    docBankbookId = uploadSensitiveDocToDrive_(payload.new_doc_bankbook, reqCode + '_bankbook_' + Date.now() + '.jpg', settings.sensitive_docs_folder_id);
  }
  if (payload.new_doc_extra) {
    docExtraId = uploadSensitiveDocToDrive_(payload.new_doc_extra, reqCode + '_extra_' + Date.now() + '.jpg', settings.sensitive_docs_folder_id);
  }

  var existingExtra = parseJsonSafe_(req.form_extra_json, {});
  var mergedExtra = {};
  Object.keys(existingExtra).forEach(function(k) { mergedExtra[k] = existingExtra[k]; });
  if (payload.form_extra && typeof payload.form_extra === 'object') {
    Object.keys(payload.form_extra).forEach(function(k) {
      if (k === 'd9' && payload.form_extra.d9 && typeof payload.form_extra.d9 === 'object') {
        var mergedD9 = {};
        var oldD9 = (existingExtra.d9 && typeof existingExtra.d9 === 'object') ? existingExtra.d9 : {};
        Object.keys(oldD9).forEach(function(dk) { mergedD9[dk] = oldD9[dk]; });
        Object.keys(payload.form_extra.d9).forEach(function(dk) { mergedD9[dk] = payload.form_extra.d9[dk]; });
        mergedExtra.d9 = mergedD9;
      } else {
        mergedExtra[k] = payload.form_extra[k];
      }
    });
  }
  ensureRequestSlideColumns_();

  var nextStatus = req.status === 'รับคำร้อง' ? 'สำรวจแล้ว' : req.status;
  var vulnerableStr = Array.isArray(payload.vulnerable_groups)
    ? payload.vulnerable_groups.join(', ')
    : String(payload.vulnerable_groups || '');

  var members = Array.isArray(payload.members) ? payload.members : [];
  var updatedApplicantName = req.applicant_name;
  if (mergedExtra.first_name || mergedExtra.last_name) {
    updatedApplicantName = (String(mergedExtra.prefix || '') + String(mergedExtra.first_name || '') + (mergedExtra.last_name ? (' ' + String(mergedExtra.last_name)) : '')).trim() || req.applicant_name;
  }
  var finalInformantName = String(payload.informant_name || updatedApplicantName || '').trim();
  var finalInformantRel = String(payload.informant_relation || 'เจ้าบ้าน').trim();
  if (finalInformantName && finalInformantName !== updatedApplicantName) {
    mergedExtra.informant_same = false;
    mergedExtra.informant_name = finalInformantName;
    mergedExtra.informant_relation = finalInformantRel;
  } else if (payload.informant_name !== undefined && finalInformantName === updatedApplicantName) {
    mergedExtra.informant_same = true;
    mergedExtra.informant_name = '';
    mergedExtra.informant_relation = finalInformantRel;
  }
  var updates = {
    status: nextStatus,
    applicant_name: updatedApplicantName,
    informant_name: finalInformantName,
    informant_relation: finalInformantRel,
    gps_coords: String(payload.gps_coords || '').trim(),
    house_ownership: String(payload.house_ownership || req.house_ownership || 'เจ้าของบ้าน'),
    house_floors: String(payload.house_floors || ''),
    house_wall_type: String(payload.house_wall_type || ''),
    house_roof_type: String(payload.house_roof_type || ''),
    damage_level: String(payload.damage_level || ''),
    vulnerable_groups: vulnerableStr,
    bank_name: String(payload.bank_name || '').trim(),
    bank_account_name: String(payload.bank_account_name || '').trim(),
    bank_account_no: String(payload.bank_account_no || '').replace(/\s+/g, ''),
    damage_detail: String(payload.damage_detail || '').trim(),
    estimated_damage: Number(payload.estimated_damage) || 0,
    survey_result: String(payload.survey_result || '').trim(),
    survey_photos: JSON.stringify(existingSurveyPhotos),
    surveyor_name: user.full_name,
    damage_items_json: JSON.stringify(Array.isArray(payload.damage_items) ? payload.damage_items : []),
    committee_team_json: JSON.stringify(payload.committee_team || {}),
    household_count: members.length > 0 ? members.length : (Number(payload.household_count) || Number(req.household_count) || 1),
    doc_idcard_id: docIdcardId,
    doc_house_reg_id: docHouseRegId,
    doc_bankbook_id: docBankbookId,
    doc_extra_id: docExtraId,
    form_extra_json: JSON.stringify(mergedExtra),
    updated_at: nowIso_()
  };
  var srvReadableCols = buildReadableRequestColumns_(mergedExtra);
  Object.keys(srvReadableCols).forEach(function(k) { updates[k] = srvReadableCols[k]; });

  updateObjectInSheet_('Requests', 'request_code', reqCode, updates);

  // แทนที่ตารางสมาชิกในครัวเรือน
  deleteRowsByMatch_('Household_Members', 'request_code', reqCode);
  members.forEach(function(m) {
    if (String(m.full_name || '').trim()) {
      appendObjectToSheet_('Household_Members', {
        member_id: m.member_id || generateUniqueId_('MEM'),
        request_code: reqCode,
        full_name: String(m.full_name || '').trim(),
        age: m.age !== '' && m.age !== null && m.age !== undefined ? Number(m.age) : '',
        relation: String(m.relation || '').trim(),
        occupation: String(m.occupation || '').trim(),
        monthly_income: Number(m.monthly_income) || 0,
        injury_status: String(m.injury_status || 'ปกติ'),
        education: String(m.education || '').trim(),
        remark: String(m.remark || '').trim()
      });
    }
  });

  addTimelineEntry_(reqCode, 'สำรวจแล้ว',
    'บันทึกแบบสอบข้อเท็จจริงและผลสำรวจ (ประเมินความเสียหาย ' + formatMoney_(updates.estimated_damage) + ' บาท · สมาชิก ' + updates.household_count + ' คน)',
    user.full_name);

  sendTelegramMessage_(
    '📋 <b>บันทึกผลสำรวจ &amp; สอบข้อเท็จจริง</b>\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqCode) + '</b>\n' +
    'ผู้ประสบภัย: ' + escapeTelegramHtml_(updatedApplicantName) + ' (' + escapeTelegramHtml_(req.village) + ')\n' +
    'มูลค่าประเมิน: ' + formatMoney_(updates.estimated_damage) + ' บาท\n' +
    'ผู้บันทึก: ' + escapeTelegramHtml_(user.full_name)
  );

  return getRequestDetail(token, reqCode);
}

function uploadSingleSensitiveDoc(token, requestCode, docType, base64Data, deleteFlag) {
  var user = requireAuth_(token);
  var reqCode = String(requestCode || '').trim();
  var colMap = {
    idcard: 'doc_idcard_id',
    house_reg: 'doc_house_reg_id',
    bankbook: 'doc_bankbook_id',
    extra: 'doc_extra_id'
  };
  var labelMap = {
    idcard: 'บัตรประจำตัวประชาชน',
    house_reg: 'สำเนาทะเบียนบ้าน',
    bankbook: 'สมุดบัญชีธนาคาร',
    extra: 'เอกสารประกอบเพิ่มเติม (หนังสือรับรอง/สัญญาเช่า/ใบรับรองแพทย์)'
  };
  var targetCol = colMap[docType];
  if (!targetCol) return { ok: false, message: 'ประเภทเอกสารไม่ถูกต้อง' };
  if (docType === 'extra') ensureRequestSlideColumns_();

  var settings = getSettingsMap_();
  var newId = '';
  if (!deleteFlag) {
    if (!base64Data) return { ok: false, message: 'ไม่พบไฟล์รูปภาพ' };
    newId = uploadSensitiveDocToDrive_(base64Data, reqCode + '_' + docType + '_' + Date.now() + '.jpg', settings.sensitive_docs_folder_id);
  }

  var updates = { updated_at: nowIso_() };
  updates[targetCol] = newId;
  updateObjectInSheet_('Requests', 'request_code', reqCode, updates);

  addTimelineEntry_(reqCode, 'เอกสารประกอบฎีกา',
    (deleteFlag ? 'ลบเอกสาร: ' : 'อัปโหลด/อัปเดตเอกสาร PDPA: ') + labelMap[docType],
    user.full_name);

  return getRequestDetail(token, reqCode);
}

function updateApplicantInfo(token, payload) {
  var user = requireRole_(token, ['admin']);
  var reqCode = String(payload.request_code || '').trim();
  var nationalId = String(payload.national_id || '').replace(/\D/g, '');
  if (nationalId && nationalId.length !== 13) {
    return { ok: false, message: 'เลขบัตรประจำตัวประชาชนต้องมีครบ 13 หลัก' };
  }
  var existingReq = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!existingReq) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  var newApplicantName = String(payload.applicant_name || '').trim();
  var newVillage = String(payload.village || '').trim();
  var newAddress = String(payload.address || '').trim();
  var sp = splitThaiFullName_(newApplicantName);
  var extraObj = parseJsonSafe_(existingReq.form_extra_json, {});
  extraObj.prefix = sp.prefix;
  extraObj.first_name = sp.firstName;
  extraObj.last_name = sp.lastName;
  extraObj.moo = extractMooNumber_(newVillage, '');
  extraObj.house_no = newAddress;
  if (newAddress === 'บ้านไม่มีเลขที่') extraObj.house_no_status = 'บ้านไม่มีเลขที่';
  else if (newAddress) extraObj.house_no_status = 'บ้านมีเลขที่';
  ensureRequestSlideColumns_();

  var updates = {
    applicant_name: newApplicantName,
    national_id: nationalId,
    phone: normalizePhone_(payload.phone),
    village: newVillage,
    address: newAddress,
    help_type: String(payload.help_type || '').trim(),
    track_type: String(payload.track_type || 'เยียวยา').trim(),
    incident_date: String(payload.incident_date || '').trim(),
    incident_detail: String(payload.incident_detail || '').trim(),
    requested_support: String(payload.requested_support || '').trim(),
    form_extra_json: JSON.stringify(extraObj),
    updated_at: nowIso_()
  };
  var appReadableCols = buildReadableRequestColumns_(extraObj);
  Object.keys(appReadableCols).forEach(function(k) { updates[k] = appReadableCols[k]; });
  var ok = updateObjectInSheet_('Requests', 'request_code', reqCode, updates);
  if (!ok) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };
  addTimelineEntry_(reqCode, 'แก้ไขข้อมูลผู้ยื่น', 'ผู้ดูแลระบบแก้ไขข้อมูลพื้นฐานคำร้อง', user.full_name);
  return getRequestDetail(token, reqCode);
}

function deleteRequest(token, requestCode) {
  requireRole_(token, ['admin']);
  var reqCode = String(requestCode || '').trim();
  var deleted = deleteRowsByMatch_('Requests', 'request_code', reqCode);
  if (deleted === 0) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };
  deleteRowsByMatch_('Household_Members', 'request_code', reqCode);
  deleteRowsByMatch_('Timelines', 'request_code', reqCode);
  return { ok: true, message: 'ลบคำร้อง ' + reqCode + ' พร้อมข้อมูลสมาชิกและประวัติเรียบร้อยแล้ว' };
}

function saveCommitteeDecision(token, payload) {
  var user = requireRole_(token, ['admin', 'committee']);
  var reqCode = String(payload.request_code || '').trim();
  var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!req) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  var decision = String(payload.decision || 'อนุมัติ');
  var approvedAmount = decision === 'อนุมัติ' ? (Number(payload.approved_amount) || 0) : 0;
  var approvedItems = decision === 'อนุมัติ' ? String(payload.approved_items || '').trim() : '';
  var remark = String(payload.committee_remark || '').trim();
  var startPostingNow = decision === 'อนุมัติ' && !!payload.start_posting_now;

  // ตรวจสอบงบประมาณคงเหลือฝั่ง Server ห้ามอนุมัติเกินงบคงเหลือ
  if (decision === 'อนุมัติ' && approvedAmount > 0) {
    var budgetSummary = getFiscalBudgetSummary_(req.fiscal_year);
    var approvedStatuses = ['อนุมัติ', 'ปิดประกาศ 15 วัน', 'จ่ายแล้ว', 'ปิดประกาศผล'];
    var prevOwnApproved = approvedStatuses.indexOf(String(req.status)) !== -1 ? (Number(req.approved_amount) || 0) : 0;
    var available = budgetSummary.remaining_amount + prevOwnApproved;
    if (approvedAmount > available) {
      return {
        ok: false,
        message: 'ไม่สามารถอนุมัติเกินงบประมาณคงเหลือได้ (งบคงเหลือ ' + formatMoney_(available) + ' บาท แต่วงเงินที่อนุมัติคือ ' + formatMoney_(approvedAmount) + ' บาท)'
      };
    }
  }

  var nextStatus = decision === 'ไม่อนุมัติ' ? 'ไม่อนุมัติ' : (startPostingNow ? 'ปิดประกาศ 15 วัน' : 'อนุมัติ');
  var postStart = req.posting_start_date || '';
  var postEnd = req.posting_end_date || '';
  if (startPostingNow) {
    postStart = payload.posting_start_date || todayDateStr_();
    postEnd = addCalendarDaysStr_(postStart, 15);
  }

  updateObjectInSheet_('Requests', 'request_code', reqCode, {
    status: nextStatus,
    approved_amount: approvedAmount,
    approved_items: approvedItems,
    committee_remark: remark,
    posting_start_date: postStart,
    posting_end_date: postEnd,
    updated_at: nowIso_()
  });

  var tlDesc = decision === 'ไม่อนุมัติ'
    ? ('คณะกรรมการมีมติไม่อนุมัติ' + (remark ? ' เหตุผล: ' + remark : ''))
    : ('มติคณะกรรมการอนุมัติ ' + formatMoney_(approvedAmount) + ' บาท' +
       (approvedItems ? ' · สิ่งของ: ' + approvedItems : '') +
       (startPostingNow ? ' · เริ่มปิดประกาศรายชื่อ 15 วัน (' + formatThaiDateShort_(postStart, false) + ' - ' + formatThaiDateShort_(postEnd, false) + ')' : ''));

  addTimelineEntry_(reqCode, nextStatus, tlDesc, user.full_name);

  sendTelegramMessage_(
    (decision === 'อนุมัติ' ? '✅ <b>มติคณะกรรมการ: อนุมัติ</b>' : '❌ <b>มติคณะกรรมการ: ไม่อนุมัติ</b>') + '\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqCode) + '</b> (' + escapeTelegramHtml_(req.applicant_name) + ')\n' +
    (decision === 'อนุมัติ' ? ('วงเงินอนุมัติ: <b>' + formatMoney_(approvedAmount) + ' บาท</b>\n') : '') +
    (approvedItems ? ('สิ่งของ: ' + escapeTelegramHtml_(approvedItems) + '\n') : '') +
    (startPostingNow ? ('📢 ปิดประกาศ 15 วัน: ' + formatThaiDateShort_(postStart, false) + ' ถึง ' + formatThaiDateShort_(postEnd, false) + '\n') : '') +
    (remark ? ('ความเห็น: ' + escapeTelegramHtml_(remark) + '\n') : '') +
    'ผู้บันทึก: ' + escapeTelegramHtml_(user.full_name)
  );

  return getRequestDetail(token, reqCode);
}

function startPosting15Days(token, requestCode, startDateStr) {
  var user = requireAuth_(token);
  var reqCode = String(requestCode || '').trim();
  var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!req) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  var startStr = startDateStr || todayDateStr_();
  var endStr = addCalendarDaysStr_(startStr, 15);

  updateObjectInSheet_('Requests', 'request_code', reqCode, {
    status: 'ปิดประกาศ 15 วัน',
    posting_start_date: startStr,
    posting_end_date: endStr,
    updated_at: nowIso_()
  });

  addTimelineEntry_(reqCode, 'ปิดประกาศ 15 วัน',
    'เริ่มปิดประกาศรายชื่อผู้มีสิทธิรับความช่วยเหลือ ตั้งแต่วันที่ ' + formatThaiDateShort_(startStr, false) + ' ถึง ' + formatThaiDateShort_(endStr, false),
    user.full_name);

  sendTelegramMessage_(
    '📢 <b>เริ่มปิดประกาศรายชื่อ 15 วัน</b>\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqCode) + '</b> (' + escapeTelegramHtml_(req.applicant_name) + ')\n' +
    'วงเงิน: ' + formatMoney_(req.approved_amount) + ' บาท\n' +
    'ระยะเวลาปิดประกาศ: ' + formatThaiDateShort_(startStr, false) + ' - ' + formatThaiDateShort_(endStr, false)
  );

  return getRequestDetail(token, reqCode);
}

function saveDisbursement(token, payload) {
  var user = requireAuth_(token);
  var reqCode = String(payload.request_code || '').trim();
  var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!req) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  var paidDate = String(payload.paid_date || todayDateStr_()).trim();
  var note = String(payload.note || '').trim();
  var urgentReason = String(payload.urgent_reason || '').trim();

  // ตรวจสอบเงื่อนไขปิดประกาศ 15 วัน สำหรับเส้นทางเยียวยา
  if (String(req.track_type) === 'เยียวยา') {
    var postEnd = parseDateSafe_(req.posting_end_date);
    var paidDt = parseDateSafe_(paidDate) || new Date();
    var isBeforeEnd = !postEnd || (countCalendarDaysBetween_(paidDt, postEnd) > 0);
    if (isBeforeEnd && !urgentReason) {
      return { ok: false, message: 'คำร้องเส้นทางเยียวยายังไม่ครบกำหนดปิดประกาศ 15 วัน กรุณาระบุเหตุผลความจำเป็นเร่งด่วนก่อนบันทึกการจ่าย' };
    }
  }

  updateObjectInSheet_('Requests', 'request_code', reqCode, {
    status: 'จ่ายแล้ว',
    paid_date: paidDate,
    updated_at: nowIso_()
  });

  var desc = 'เบิกจ่ายเงินช่วยเหลือ ' + formatMoney_(req.approved_amount) + ' บาท' +
    (req.approved_items ? ' และมอบสิ่งของ: ' + req.approved_items : '') +
    ' วันที่ ' + formatThaiDateShort_(paidDate, false) +
    (note ? ' (' + note + ')' : '') +
    (urgentReason ? ' [หมายเหตุเบิกจ่ายเร่งด่วนก่อนครบประกาศ: ' + urgentReason + ']' : '');

  addTimelineEntry_(reqCode, 'จ่ายแล้ว', desc, user.full_name);

  sendTelegramMessage_(
    '💰 <b>บันทึกการเบิกจ่ายช่วยเหลือเรียบร้อย</b>\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqCode) + '</b> (' + escapeTelegramHtml_(req.applicant_name) + ')\n' +
    'จำนวนเงิน: <b>' + formatMoney_(req.approved_amount) + ' บาท</b>\n' +
    'วันที่จ่าย: ' + formatThaiDateShort_(paidDate, false) + '\n' +
    'ผู้บันทึก: ' + escapeTelegramHtml_(user.full_name)
  );

  return getRequestDetail(token, reqCode);
}

function saveResultPosting24(token, requestCode, note) {
  var user = requireAuth_(token);
  var reqCode = String(requestCode || '').trim();
  var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === reqCode; })[0];
  if (!req) return { ok: false, message: 'ไม่พบคำร้อง ' + reqCode };

  updateObjectInSheet_('Requests', 'request_code', reqCode, {
    status: 'ปิดประกาศผล',
    updated_at: nowIso_()
  });

  addTimelineEntry_(reqCode, 'ปิดประกาศผล',
    'ดำเนินการปิดประกาศรายงานผลการช่วยเหลือตามระเบียบฯ ข้อ 24 เรียบร้อยแล้ว' + (note ? ' (' + note + ')' : ''),
    user.full_name);

  sendTelegramMessage_(
    '🏁 <b>ปิดประกาศรายงานผลการช่วยเหลือ (ข้อ 24)</b>\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqCode) + '</b> (' + escapeTelegramHtml_(req.applicant_name) + ')\n' +
    'สถานะ: เสร็จสิ้นกระบวนการสมบูรณ์'
  );

  return getRequestDetail(token, reqCode);
}

// ----------------------------------------------------------------------------
// 10. URGENT DISASTER REPORTS (มาตรฐาน ปภ.)
// ----------------------------------------------------------------------------

function enrichUrgentReport_(r) {
  var copy = {};
  Object.keys(r).forEach(function(k) { if (k !== '_rowIndex') copy[k] = r[k]; });
  copy.affected_households = Number(r.affected_households) || 0;
  copy.affected_people = Number(r.affected_people) || 0;
  copy.injured_count = Number(r.injured_count) || 0;
  copy.death_count = Number(r.death_count) || 0;
  copy.missing_count = Number(r.missing_count) || 0;
  copy.evacuated_households = Number(r.evacuated_households) || 0;
  copy.evacuated_people = Number(r.evacuated_people) || 0;
  copy.estimated_cost = Number(r.estimated_cost) || 0;
  copy.building_damage = parseJsonSafe_(r.building_damage_json, []);
  copy.agri_damage = parseJsonSafe_(r.agri_damage_json, []);
  copy.public_damage = parseJsonSafe_(r.public_damage_json, []);
  copy.photo_list = parseJsonSafe_(r.photo_urls, []);
  copy.incident_date_th = formatThaiDateShort_(r.incident_date, true);
  copy.incident_end_date_th = r.incident_end_date ? formatThaiDateShort_(r.incident_end_date, true) : '-';
  copy.created_at_th = formatThaiDateShort_(r.created_at, true);
  return copy;
}

function getUrgentReports(token) {
  requireAuth_(token);
  var list = getRowsAsObjects_('Urgent_Reports').map(enrichUrgentReport_);
  list.sort(function(a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
  return { ok: true, reports: list };
}

function aggregateRequestsForUrgentReport(token, startDateStr, endDateStr, disasterType) {
  requireAuth_(token);
  var startDt = parseDateSafe_(startDateStr);
  var endDt = parseDateSafe_(endDateStr) || new Date();
  if (endDt) endDt = new Date(endDt.getFullYear(), endDt.getMonth(), endDt.getDate(), 23, 59, 59);

  var requests = getRowsAsObjects_('Requests');
  var matched = requests.filter(function(r) {
    var inc = parseDateSafe_(r.incident_date) || parseDateSafe_(r.created_at);
    if (!inc) return false;
    if (startDt && inc < new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate(), 0, 0, 0)) return false;
    if (endDt && inc > endDt) return false;
    if (disasterType && disasterType !== 'ทั้งหมด' && String(r.help_type).indexOf(disasterType) === -1) return false;
    return true;
  });

  var villageSet = {};
  var totalPeople = 0;
  var totalCost = 0;
  var summaries = [];

  matched.forEach(function(r) {
    if (r.village) villageSet[r.village] = true;
    totalPeople += Number(r.household_count) || 1;
    totalCost += Number(r.estimated_damage) || 0;
    if (r.incident_detail) {
      summaries.push('- ' + r.village + ' (' + r.applicant_name + '): ' + r.incident_detail);
    }
  });

  var villagesArr = Object.keys(villageSet);
  return {
    ok: true,
    matched_count: matched.length,
    affected_villages: villagesArr,
    affected_households: matched.length,
    affected_people: totalPeople,
    estimated_cost: totalCost,
    damage_summary: matched.length > 0
      ? ('สรุปความเสียหายจากคำร้องในระบบจำนวน ' + matched.length + ' ครัวเรือน (' + totalPeople + ' ราย) ในพื้นที่ ' + villagesArr.join(', ') + '\n' + summaries.slice(0, 8).join('\n'))
      : ''
  };
}

function saveUrgentReport(token, payload) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var isEdit = !!String(payload.report_code || '').trim();
  var reportCode = isEdit ? String(payload.report_code).trim() : generateNextCode_('Urgent_Reports', 'report_code', 'UR');

  // จัดการรูปถ่ายสถานการณ์
  var existingPhotos = Array.isArray(payload.existing_photos) ? payload.existing_photos : [];
  var newPhotos = Array.isArray(payload.new_photos) ? payload.new_photos : [];
  newPhotos.forEach(function(b64, idx) {
    if (b64 && existingPhotos.length < 4) {
      var url = uploadBase64ImageToDrive_(b64, reportCode + '_sit_' + Date.now() + '_' + idx + '.jpg', settings.photo_folder_id);
      if (url) existingPhotos.push(url);
    }
  });

  var villagesStr = Array.isArray(payload.affected_villages)
    ? payload.affected_villages.join(', ')
    : String(payload.affected_villages || '');

  var rowObj = {
    report_code: reportCode,
    incident_date: String(payload.incident_date || nowIso_().slice(0, 16)).trim(),
    incident_end_date: String(payload.incident_end_date || '').trim(),
    disaster_type: String(payload.disaster_type || 'วาตภัย').trim(),
    severity: String(payload.severity || 'ปานกลาง').trim(),
    affected_villages: villagesStr,
    affected_households: Number(payload.affected_households) || 0,
    affected_people: Number(payload.affected_people) || 0,
    injured_count: Number(payload.injured_count) || 0,
    death_count: Number(payload.death_count) || 0,
    missing_count: Number(payload.missing_count) || 0,
    damage_summary: String(payload.damage_summary || '').trim(),
    estimated_cost: Number(payload.estimated_cost) || 0,
    initial_relief: String(payload.initial_relief || '').trim(),
    reporter_name: String(payload.reporter_name || user.full_name).trim(),
    evacuated_households: Number(payload.evacuated_households) || 0,
    evacuated_people: Number(payload.evacuated_people) || 0,
    building_damage_json: JSON.stringify(Array.isArray(payload.building_damage) ? payload.building_damage : []),
    agri_damage_json: JSON.stringify(Array.isArray(payload.agri_damage) ? payload.agri_damage : []),
    public_damage_json: JSON.stringify(Array.isArray(payload.public_damage) ? payload.public_damage : []),
    disaster_status: String(payload.disaster_status || 'กำลังเกิดภัย'),
    support_request_status: String(payload.support_request_status || 'อปท.ดำเนินการได้เอง'),
    photo_urls: JSON.stringify(existingPhotos)
  };

  var existingPdfUrl = '';
  if (isEdit) {
    var oldRep = getRowsAsObjects_('Urgent_Reports').filter(function(r) { return String(r.report_code) === reportCode; })[0];
    existingPdfUrl = oldRep ? String(oldRep.pdf_url || '') : '';
    updateObjectInSheet_('Urgent_Reports', 'report_code', reportCode, rowObj);
  } else {
    rowObj.pdf_url = '';
    rowObj.created_at = nowIso_();
    appendObjectToSheet_('Urgent_Reports', rowObj);
  }

  sendTelegramMessage_(
    '🚨 <b>' + (isEdit ? 'อัปเดตรายงานเหตุด่วนสาธารณภัย' : 'รายงานเหตุด่วนสาธารณภัยฉบับใหม่') + '</b>\n' +
    'รหัส: <b>' + escapeTelegramHtml_(reportCode) + '</b>\n' +
    'ประเภทภัย: ' + escapeTelegramHtml_(rowObj.disaster_type) + ' (ระดับ: ' + escapeTelegramHtml_(rowObj.severity) + ')\n' +
    'พื้นที่: ' + escapeTelegramHtml_(rowObj.affected_villages || '-') + '\n' +
    'ผลกระทบ: ' + rowObj.affected_households + ' ครัวเรือน / ' + rowObj.affected_people + ' คน | ประเมินเสียหาย ' + formatMoney_(rowObj.estimated_cost) + ' บาท\n' +
    'สถานะภัย: ' + escapeTelegramHtml_(rowObj.disaster_status) + '\n' +
    (existingPdfUrl ? ('📄 <a href="' + escapeTelegramHtml_(existingPdfUrl) + '">เปิดไฟล์ PDF รายงานเหตุด่วนฯ</a>\n') : '') +
    'ผู้รายงาน: ' + escapeTelegramHtml_(rowObj.reporter_name)
  );

  var saved = getRowsAsObjects_('Urgent_Reports').filter(function(r) { return String(r.report_code) === reportCode; })[0];
  return { ok: true, report: enrichUrgentReport_(saved) };
}

function deleteUrgentReport(token, reportCode) {
  requireRole_(token, ['admin']);
  var code = String(reportCode || '').trim();
  if (!code) return { ok: false, message: 'ไม่พบรหัสรายงานเหตุด่วนฯ' };
  var deleted = deleteRowsByMatch_('Urgent_Reports', 'report_code', code);
  if (deleted === 0) return { ok: false, message: 'ไม่พบรายงานเหตุด่วนฯ ' + code };
  return { ok: true, message: 'ลบรายงานเหตุด่วนฯ ' + code + ' เรียบร้อยแล้ว' };
}

// ----------------------------------------------------------------------------
// 11. AUTOMATIC GOOGLE DOCS TEMPLATES & 4 OFFICIAL PDF GENERATORS
// ----------------------------------------------------------------------------

function setDocA4Margins_(body) {
  body.setPageWidth(595.28);
  body.setPageHeight(841.89);
  body.setMarginTop(42);
  body.setMarginBottom(42);
  body.setMarginLeft(50);
  body.setMarginRight(45);
}

function setDocA4LandscapeMargins_(body) {
  body.setPageWidth(841.89);
  body.setPageHeight(595.28);
  body.setMarginTop(36);
  body.setMarginBottom(36);
  body.setMarginLeft(40);
  body.setMarginRight(40);
}

function insertOrgLogoHeader_(body, settings, useFirstParagraph, maxW, maxH) {
  var logoId = String((settings && settings.org_logo_file_id) || '').trim();
  if (!logoId) return false;
  try {
    var file = DriveApp.getFileById(logoId);
    if (file.isTrashed()) return false;
    var blob = file.getBlob();
    var p = useFirstParagraph ? appendOrFirstParagraph_(body, '') : body.appendParagraph('');
    p.setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingBefore(0).setSpacingAfter(4);
    var img = p.appendInlineImage(blob);
    var w = img.getWidth();
    var h = img.getHeight();
    var scale = Math.min((maxW || 62) / w, (maxH || 62) / h, 1);
    img.setWidth(Math.round(w * scale)).setHeight(Math.round(h * scale));
    return true;
  } catch (e) {
    return false;
  }
}

function prependOrgLogoToExistingDoc_(body, settings, maxW, maxH) {
  var logoId = String((settings && settings.org_logo_file_id) || '').trim();
  if (!logoId) return false;
  try {
    var file = DriveApp.getFileById(logoId);
    if (file.isTrashed()) return false;
    var blob = file.getBlob();
    var p = body.insertParagraph(0, '');
    p.setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingBefore(0).setSpacingAfter(4);
    var img = p.appendInlineImage(blob);
    var w = img.getWidth();
    var h = img.getHeight();
    var scale = Math.min((maxW || 62) / w, (maxH || 62) / h, 1);
    img.setWidth(Math.round(w * scale)).setHeight(Math.round(h * scale));
    return true;
  } catch (e) {
    return false;
  }
}

function fetchQrCodeBlob_(targetUrl) {
  var urls = [
    'https://quickchart.io/qr?size=220&margin=1&text=' + encodeURIComponent(targetUrl),
    'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=4&data=' + encodeURIComponent(targetUrl)
  ];
  for (var i = 0; i < urls.length; i++) {
    try {
      var resp = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true });
      if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
        return resp.getBlob().setName('qr.png');
      }
    } catch (e) {}
  }
  return null;
}

function resolveWebAppBaseUrl_(clientUrl) {
  try {
    var svcUrl = ScriptApp.getService().getUrl();
    if (svcUrl) return svcUrl;
  } catch (e) {}
  return String(clientUrl || '').split('?')[0];
}

function appendOrFirstParagraph_(body, text) {
  if (body.getNumChildren() === 1) {
    var first = body.getChild(0);
    if (first.getType() === DocumentApp.ElementType.PARAGRAPH && first.asParagraph().getText() === '') {
      return first.asParagraph().setText(text);
    }
  }
  return body.appendParagraph(text);
}

function removeParagraphSafely_(body, idx) {
  if (idx < 0 || idx >= body.getNumChildren()) return;
  if (idx < body.getNumChildren() - 1) {
    body.removeChild(body.getChild(idx));
  } else {
    var el = body.getChild(idx);
    if (el.getType() === DocumentApp.ElementType.PARAGRAPH) {
      el.asParagraph().setText('').setFontSize(1).setSpacingBefore(0).setSpacingAfter(0);
    }
  }
}

function convertParagraphNumeralsToThai_(p) {
  var fullText = p.getText();
  if (!fullText || !/\d/.test(fullText) || /https?:\/\//i.test(fullText)) return;
  var digits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  for (var c = 0; c < p.getNumChildren(); c++) {
    var child = p.getChild(c);
    if (child.getType() === DocumentApp.ElementType.TEXT) {
      var textEl = child.asText();
      var txt = textEl.getText();
      if (/\d/.test(txt) && !/https?:\/\//i.test(txt)) {
        for (var d = 0; d <= 9; d++) {
          if (txt.indexOf(String(d)) !== -1) {
            textEl.replaceText(String(d), digits[d]);
          }
        }
      }
    }
  }
}

function convertBodyNumeralsToThai_(body) {
  for (var i = 0; i < body.getNumChildren(); i++) {
    var child = body.getChild(i);
    var type = child.getType();
    if (type === DocumentApp.ElementType.PARAGRAPH) {
      convertParagraphNumeralsToThai_(child.asParagraph());
    } else if (type === DocumentApp.ElementType.TABLE) {
      var tbl = child.asTable();
      for (var r = 0; r < tbl.getNumRows(); r++) {
        var row = tbl.getRow(r);
        for (var c = 0; c < row.getNumCells(); c++) {
          var cell = row.getCell(c);
          for (var k = 0; k < cell.getNumChildren(); k++) {
            var sub = cell.getChild(k);
            if (sub.getType() === DocumentApp.ElementType.PARAGRAPH) {
              convertParagraphNumeralsToThai_(sub.asParagraph());
            }
          }
        }
      }
    }
  }
}

function styleParagraph_(p, fontSize, bold, align, spacingAfter) {
  p.setFontFamily('TH Sarabun New');
  p.setFontSize(fontSize || 15);
  p.setBold(!!bold);
  if (align) p.setAlignment(align);
  if (spacingAfter !== undefined) p.setSpacingAfter(spacingAfter);
  p.setSpacingBefore(0);
  return p;
}

function styleTableFonts_(table, fontSize, borderColor) {
  if (borderColor !== undefined) {
    table.setBorderColor(borderColor);
    table.setBorderWidth(borderColor === '#FFFFFF' ? 0 : 0.75);
  }
  for (var r = 0; r < table.getNumRows(); r++) {
    var row = table.getRow(r);
    for (var c = 0; c < row.getNumCells(); c++) {
      var cell = row.getCell(c);
      cell.setPaddingTop(3).setPaddingBottom(3).setPaddingLeft(5).setPaddingRight(5);
      for (var k = 0; k < cell.getNumChildren(); k++) {
        var child = cell.getChild(k);
        if (child.getType() === DocumentApp.ElementType.PARAGRAPH) {
          var p = child.asParagraph();
          p.setFontFamily('TH Sarabun New');
          p.setFontSize(fontSize || 14);
          p.setSpacingBefore(0).setSpacingAfter(0);
        }
      }
    }
  }
}

function alignAllCellParagraphs_(cell, align, bold, bgColor) {
  if (bgColor) cell.setBackgroundColor(bgColor);
  for (var k = 0; k < cell.getNumChildren(); k++) {
    var child = cell.getChild(k);
    if (child.getType() === DocumentApp.ElementType.PARAGRAPH) {
      var p = child.asParagraph();
      p.setFontFamily('TH Sarabun New');
      if (align) p.setAlignment(align);
      if (bold !== undefined) p.setBold(!!bold);
    }
  }
}

function getValidTemplateId_(settingKey) {
  var settings = getSettingsMap_();
  var id = String(settings[settingKey] || '').trim();
  if (id) {
    try {
      var f = DriveApp.getFileById(id);
      if (!f.isTrashed()) return id;
    } catch (e) {}
  }
  var created = createOfficialTemplatesInternalIfMissing_();
  return created[settingKey];
}

function safeReplaceText_(body, placeholder, value) {
  var escaped = String(value !== undefined && value !== null ? value : '').replace(/\\/g, '\\\\').replace(/\$/g, '\\$');
  body.replaceText(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), escaped);
}

function createOfficialTemplates(token) {
  requireRole_(token, ['admin']);
  var settings = getSettingsMap_();
  var pdfRoot = getFolderSafe_(settings.pdf_folder_id, 'Disaster_PDFs');
  var tplFolder = getOrCreateFolderByName_('_Templates_Official', pdfRoot);

  // 1) Template รายงานเหตุด่วนสาธารณภัย (ปภ.)
  var docUrgent = DocumentApp.create('Template_01_แบบรายงานเหตุด่วนสาธารณภัย_ปภ');
  var b1 = docUrgent.getBody();
  setDocA4Margins_(b1);
  styleParagraph_(appendOrFirstParagraph_(b1, 'ด่วนที่สุด'), 16, true, DocumentApp.HorizontalAlignment.LEFT, 0).setForegroundColor('#C62828');
  styleParagraph_(b1.appendParagraph('แบบรายงานเหตุด่วนสาธารณภัย (มาตรฐาน ปภ.)'), 18, true, DocumentApp.HorizontalAlignment.CENTER, 2);
  styleParagraph_(b1.appendParagraph('{{org_name}} {{district_name}} {{province_name}}'), 16, true, DocumentApp.HorizontalAlignment.CENTER, 4);
  styleParagraph_(b1.appendParagraph('ที่ {{doc_no}}    วันที่ {{report_date_full}}    รหัสรายงาน {{report_code}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  styleParagraph_(b1.appendParagraph('เรียน นายอำเภอ / ผู้อำนวยการกองอำนวยการป้องกันและบรรเทาสาธารณภัย {{district_name}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b1.appendParagraph('1. ชนิดของสาธารณภัย: {{disaster_checkboxes}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 3);
  styleParagraph_(b1.appendParagraph('2. ระดับความรุนแรง: {{severity_checkboxes}}   สถานะสถานการณ์: {{disaster_status}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 3);
  styleParagraph_(b1.appendParagraph('3. วัน/เวลาเกิดเหตุ: {{incident_date}}   ถึง   {{incident_end_date}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 3);
  styleParagraph_(b1.appendParagraph('4. พื้นที่ประสบภัย: {{affected_villages}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b1.appendParagraph('5. สรุปผลกระทบและจำนวนผู้ประสบภัย'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b1.appendParagraph('{{STATS_TABLE}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b1.appendParagraph('6. ความเสียหายเบื้องต้นแยกตามด้าน (อาคารสิ่งก่อสร้าง / การเกษตร / สิ่งสาธารณประโยชน์)'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b1.appendParagraph('{{DAMAGE_3_TABLE}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b1.appendParagraph('7. สรุปรายละเอียดความเสียหาย: {{damage_summary}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  styleParagraph_(b1.appendParagraph('8. การให้ความช่วยเหลือเบื้องต้น: {{initial_relief}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  styleParagraph_(b1.appendParagraph('9. การขอรับการสนับสนุน: {{support_request_status}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b1.appendParagraph('{{SITUATION_PHOTOS}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 8);
  styleParagraph_(b1.appendParagraph('{{URGENT_SIGNATURES}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 0);
  docUrgent.saveAndClose();
  DriveApp.getFileById(docUrgent.getId()).moveTo(tplFolder);

  // 2) Template แบบสอบข้อเท็จจริงผู้ประสบภัย (ปภ.) + ภาคผนวก แบบ สค.3
  var docFact = DocumentApp.create('Template_02_แบบสอบข้อเท็จจริงผู้ประสบภัย_สค3');
  var b2 = docFact.getBody();
  setDocA4Margins_(b2);
  styleParagraph_(appendOrFirstParagraph_(b2, 'แบบสอบข้อเท็จจริงผู้ประสบภัย (มาตรฐาน ปภ.)'), 18, true, DocumentApp.HorizontalAlignment.CENTER, 2);
  styleParagraph_(b2.appendParagraph('{{org_name}} {{district_name}} {{province_name}}'), 16, true, DocumentApp.HorizontalAlignment.CENTER, 4);
  styleParagraph_(b2.appendParagraph('เลขที่คำร้อง {{request_code}}   ปีงบประมาณ {{fiscal_year}}   วันที่บันทึก {{today_full}}'), 15, false, DocumentApp.HorizontalAlignment.RIGHT, 4);
  styleParagraph_(b2.appendParagraph('ส่วนที่ 1 ข้อมูลผู้ประสบภัยและที่อยู่อาศัย'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b2.appendParagraph('{{APPLICANT_TABLE}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  styleParagraph_(b2.appendParagraph('กรรมสิทธิ์ที่อยู่อาศัย: {{ownership_checkboxes}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b2.appendParagraph('โครงสร้างบ้าน: {{house_structure}}   ระดับความเสียหาย: {{damage_level}}   กลุ่มเปราะบาง: {{vulnerable_groups}}'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  styleParagraph_(b2.appendParagraph('ส่วนที่ 2 รายชื่อสมาชิกในครัวเรือนที่ประสบภัย'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b2.appendParagraph('{{MEMBERS_TABLE}}'), 13, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b2.appendParagraph('ส่วนที่ 3 รายละเอียดความเสียหายและการขอรับความช่วยเหลือ (9 หมวดมาตรฐาน ปภ.)'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b2.appendParagraph('เหตุการณ์: {{incident_detail}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 2);
  styleParagraph_(b2.appendParagraph('ผลสำรวจความเสียหาย: {{damage_detail}} | {{survey_result}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  styleParagraph_(b2.appendParagraph('{{DAMAGE_9_TABLE}}'), 13, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b2.appendParagraph('คำรับรอง: ข้าพเจ้าขอรับรองว่าข้อความข้างต้นเป็นความจริงทุกประการ หากเป็นเท็จยินยอมรับผิดตามกฎหมายทุกประการ'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 6);
  styleParagraph_(b2.appendParagraph('{{FACT_SIGNATURES}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 0);
  docFact.saveAndClose();
  DriveApp.getFileById(docFact.getId()).moveTo(tplFolder);

  // 3) Template ประกาศรายชื่อผู้มีสิทธิรับความช่วยเหลือ (ปิดประกาศ 15 วัน)
  var docPost = DocumentApp.create('Template_03_ประกาศรายชื่อผู้มีสิทธิ_15วัน');
  var b3 = docPost.getBody();
  setDocA4Margins_(b3);
  styleParagraph_(appendOrFirstParagraph_(b3, 'ประกาศ {{org_name}}'), 19, true, DocumentApp.HorizontalAlignment.CENTER, 2);
  styleParagraph_(b3.appendParagraph('เรื่อง รายชื่อผู้มีสิทธิได้รับความช่วยเหลือประชาชนตามอำนาจหน้าที่ขององค์กรปกครองส่วนท้องถิ่น'), 16, true, DocumentApp.HorizontalAlignment.CENTER, 2);
  styleParagraph_(b3.appendParagraph('(ปิดประกาศเป็นระยะเวลา 15 วัน ตามระเบียบกระทรวงมหาดไทย พ.ศ. 2566)'), 15, true, DocumentApp.HorizontalAlignment.CENTER, 8);
  styleParagraph_(b3.appendParagraph('          อาศัยอำนาจตามระเบียบกระทรวงมหาดไทย ว่าด้วยค่าใช้จ่ายเพื่อช่วยเหลือประชาชนตามอำนาจหน้าที่ขององค์กรปกครองส่วนท้องถิ่น พ.ศ. 2566 คณะกรรมการช่วยเหลือประชาชนของ {{org_name}} ได้ดำเนินการตรวจสอบข้อเท็จจริงและพิจารณาให้ความช่วยเหลือผู้ประสบภัย/ผู้ขอรับความช่วยเหลือ ประเภท {{help_type}} เรียบร้อยแล้ว จึงขอประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือ ดังต่อไปนี้'), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 8);
  styleParagraph_(b3.appendParagraph('{{POSTING_TABLE}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 8);
  styleParagraph_(b3.appendParagraph('          ทั้งนี้ ให้ปิดประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือดังกล่าวไว้โดยเปิดเผย ณ ที่ทำการ {{org_name}} และที่ทำการผู้ใหญ่บ้าน/ชุมชนในพื้นที่ ตั้งแต่วันที่ {{posting_start_full}} ถึงวันที่ {{posting_end_full}} (รวมระยะเวลาไม่น้อยกว่า 15 วัน) หากผู้ใดมีข้อทักท้วงหรือคัดค้านประการใด สามารถยื่นคำคัดค้านเป็นลายลักษณ์อักษรต่อ {{org_name}} ภายในกำหนดระยะเวลาปิดประกาศดังกล่าว หากพ้นกำหนดแล้วไม่มีผู้ใดคัดค้าน จะดำเนินการเบิกจ่ายเงิน/มอบสิ่งของช่วยเหลือต่อไป'), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 14);
  styleParagraph_(b3.appendParagraph('ประกาศ ณ วันที่ {{posting_start_full}}'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 24);
  styleParagraph_(b3.appendParagraph('({{mayor_name}})'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 0);
  styleParagraph_(b3.appendParagraph('{{mayor_position}}'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 0);
  docPost.saveAndClose();
  DriveApp.getFileById(docPost.getId()).moveTo(tplFolder);

  setSettingValue_('urgent_template_id', docUrgent.getId());
  setSettingValue_('fact_template_id', docFact.getId());
  setSettingValue_('posting_template_id', docPost.getId());

  return {
    ok: true,
    message: 'สร้าง Template เอกสารราชการ Google Docs (TH Sarabun New) ครบ 3 ฉบับเรียบร้อยแล้ว',
    templates: {
      urgent_template_id: docUrgent.getId(),
      fact_template_id: docFact.getId(),
      posting_template_id: docPost.getId()
    }
  };
}

function findPlaceholderIndex_(body, placeholder) {
  for (var i = 0; i < body.getNumChildren(); i++) {
    var child = body.getChild(i);
    if (child.getType() === DocumentApp.ElementType.PARAGRAPH && child.asParagraph().getText().indexOf(placeholder) !== -1) {
      return i;
    }
  }
  return -1;
}

function insertTableAtPlaceholder_(body, placeholder, rowsData, fontSize, borderColor) {
  var idx = findPlaceholderIndex_(body, placeholder);
  var table;
  if (idx !== -1) {
    // แทรกตารางก่อนแล้วจึงลบ/เคลียร์ย่อหน้าอย่างปลอดภัย (กัน Google Docs Error: Can't remove last paragraph)
    table = body.insertTable(idx, rowsData);
    removeParagraphSafely_(body, idx + 1);
  } else {
    table = body.appendTable(rowsData);
  }
  styleTableFonts_(table, fontSize || 13, borderColor !== undefined ? borderColor : '#64748B');
  return table;
}

function insertPhotoGridAtPlaceholder_(body, placeholder, photoUrls, titlePrefix, useThai) {
  var idx = findPlaceholderIndex_(body, placeholder);

  var validBlobs = [];
  (photoUrls || []).forEach(function(url, i) {
    var fid = extractDriveFileIdFromUrl_(url);
    if (fid) {
      try {
        var blob = DriveApp.getFileById(fid).getBlob();
        validBlobs.push({ blob: blob, caption: fmtPdfText_((titlePrefix || 'ภาพที่ ') + (i + 1), useThai) });
      } catch (e) {}
    }
  });

  if (validBlobs.length === 0) {
    if (idx !== -1) removeParagraphSafely_(body, idx);
    return;
  }

  var rows = [];
  for (var i = 0; i < validBlobs.length; i += 2) {
    rows.push(['', '']);
  }
  var table;
  if (idx !== -1) {
    table = body.insertTable(idx, rows);
    removeParagraphSafely_(body, idx + 1);
  } else {
    table = body.appendTable(rows);
  }
  table.setBorderColor('#CBD5E1').setBorderWidth(0.5);

  for (var r = 0; r < rows.length; r++) {
    for (var c = 0; c < 2; c++) {
      var item = validBlobs[r * 2 + c];
      var cell = table.getRow(r).getCell(c);
      cell.setPaddingTop(6).setPaddingBottom(6).setPaddingLeft(6).setPaddingRight(6);
      if (item) {
        var pImg = cell.getChild(0).asParagraph();
        pImg.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
        try {
          var img = pImg.appendInlineImage(item.blob);
          var w = img.getWidth();
          var h = img.getHeight();
          var maxW = 225;
          var maxH = 165;
          var scale = Math.min(maxW / w, maxH / h, 1);
          img.setWidth(Math.round(w * scale)).setHeight(Math.round(h * scale));
        } catch (e) {
          pImg.setText('[ไม่สามารถแทรกรูปภาพได้]');
        }
        var pCap = cell.appendParagraph(item.caption);
        styleParagraph_(pCap, 13, false, DocumentApp.HorizontalAlignment.CENTER, 0);
      }
    }
  }
}

function exportDocToPdfFile_(docId, fileName, targetFolder, sharePublic) {
  var docFile = DriveApp.getFileById(docId);
  var pdfBlob = docFile.getAs('application/pdf').setName(fileName);
  var pdfFile = targetFolder.createFile(pdfBlob);
  if (sharePublic) {
    try {
      pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {}
  } else {
    try {
      pdfFile.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } catch (e) {}
  }
  docFile.setTrashed(true);
  return pdfFile;
}

// --- PDF 1: แบบรายงานเหตุด่วนสาธารณภัย (ปภ.) ---
function generateUrgentReportPDF(token, reportCode) {
  requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var repRaw = getRowsAsObjects_('Urgent_Reports').filter(function(r) { return String(r.report_code) === String(reportCode); })[0];
  if (!repRaw) return { ok: false, message: 'ไม่พบรายงานเหตุด่วนฯ ' + reportCode };
  var rep = enrichUrgentReport_(repRaw);

  // หากมีการผูกแม่แบบ Google Slides แทนที่รายงานเหตุด่วนฯ ให้สร้าง PDF จาก Google Slides
  var slideOverride = findOverrideSlideTemplate_('urgent', settings);
  if (slideOverride) {
    var sFolder = getOrganizedPdfSubfolder_(settings.current_fiscal_year, 'แบบรายงานเหตุด่วน', slideOverride.is_private);
    var sRes = renderSlideTemplateToPdfInternal_({
      slideId: slideOverride.slide_id,
      templateName: slideOverride.template_name,
      placeholders: buildUrgentSlidePlaceholders_(rep, settings),
      imageBlobs: buildUrgentSlideImages_(rep, settings),
      targetFolder: sFolder,
      fileName: 'รายงานเหตุด่วน_' + rep.report_code + '.pdf',
      isPrivate: slideOverride.is_private,
      useThai: useThai
    });
    if (!slideOverride.is_private) {
      updateObjectInSheet_('Urgent_Reports', 'report_code', rep.report_code, { pdf_url: sRes.pdfUrl });
      sendTelegramMessage_(
        '📄 <b>สร้างไฟล์ PDF รายงานเหตุด่วนฯ (Google Slides) สำเร็จ</b>\n' +
        'รหัส: <b>' + escapeTelegramHtml_(rep.report_code) + '</b> (' + escapeTelegramHtml_(rep.disaster_type) + ')\n' +
        '🔗 <a href="' + escapeTelegramHtml_(sRes.pdfUrl) + '">เปิดไฟล์ PDF รายงานเหตุด่วนฯ</a>'
      );
    }
    return sRes;
  }

  var tplId = getValidTemplateId_('urgent_template_id');

  var targetFolder = getOrganizedPdfSubfolder_(settings.current_fiscal_year, 'แบบรายงานเหตุด่วน', false);
  var copyFile = DriveApp.getFileById(tplId).makeCopy('TEMP_' + reportCode + '_' + Date.now(), targetFolder);
  try {
  var doc = DocumentApp.openById(copyFile.getId());
  var body = doc.getBody();
  prependOrgLogoToExistingDoc_(body, settings, 58, 58);

  var disasterChecks = DDPM_DISASTER_TYPES.map(function(t) {
    return (t === rep.disaster_type ? '☑ ' : '☐ ') + t;
  }).join('   ');
  var severityChecks = DDPM_SEVERITIES.map(function(s) {
    return (s === rep.severity ? '☑ ' : '☐ ') + s;
  }).join('   ');

  safeReplaceText_(body, '{{org_name}}', settings.org_name || '');
  safeReplaceText_(body, '{{district_name}}', settings.district_name || '');
  safeReplaceText_(body, '{{province_name}}', settings.province_name || '');
  safeReplaceText_(body, '{{doc_no}}', fmtPdfText_((settings.official_doc_prefix || '') + rep.report_code, useThai));
  safeReplaceText_(body, '{{report_date_full}}', fmtPdfText_(formatThaiDateFull_(rep.created_at || new Date()), useThai));
  safeReplaceText_(body, '{{report_code}}', fmtPdfText_(rep.report_code, useThai));
  safeReplaceText_(body, '{{disaster_checkboxes}}', disasterChecks);
  safeReplaceText_(body, '{{severity_checkboxes}}', severityChecks);
  safeReplaceText_(body, '{{disaster_status}}', rep.disaster_status || '-');
  safeReplaceText_(body, '{{incident_date}}', fmtPdfText_(rep.incident_date_th, useThai));
  safeReplaceText_(body, '{{incident_end_date}}', fmtPdfText_(rep.incident_end_date_th, useThai));
  safeReplaceText_(body, '{{affected_villages}}', fmtPdfText_(rep.affected_villages || '-', useThai));
  safeReplaceText_(body, '{{damage_summary}}', fmtPdfText_(rep.damage_summary || '-', useThai));
  safeReplaceText_(body, '{{initial_relief}}', fmtPdfText_(rep.initial_relief || '-', useThai));
  safeReplaceText_(body, '{{support_request_status}}', rep.support_request_status || '-');

  // ตาราง 6 สถิติผลกระทบ
  var statsRows = [
    ['ผู้เดือดร้อน (ครัวเรือน)', 'ผู้เดือดร้อน (คน)', 'บาดเจ็บ (คน)', 'เสียชีวิต (คน)', 'สูญหาย (คน)', 'อพยพ (ครัวเรือน/คน)'],
    [
      fmtPdfText_(rep.affected_households, useThai),
      fmtPdfText_(rep.affected_people, useThai),
      fmtPdfText_(rep.injured_count, useThai),
      fmtPdfText_(rep.death_count, useThai),
      fmtPdfText_(rep.missing_count, useThai),
      fmtPdfText_(rep.evacuated_households + ' / ' + rep.evacuated_people, useThai)
    ]
  ];
  var tStats = insertTableAtPlaceholder_(body, '{{STATS_TABLE}}', statsRows, 13, '#64748B');
  for (var c = 0; c < 6; c++) {
    tStats.getRow(0).getCell(c).setBackgroundColor('#E2E8F0').getChild(0).asParagraph().setBold(true).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    tStats.getRow(1).getCell(c).getChild(0).asParagraph().setBold(true).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  }

  // ตารางความเสียหาย 3 ด้าน (หัวสีเทา แถวรวมสีส้มอ่อน คอลัมน์เงินชิดขวา)
  var dmgRows = [['ด้านความเสียหาย / รายการ', 'จำนวน', 'หน่วย', 'มูลค่าประเมิน (บาท)']];
  var grandTotal = 0;
  function appendCatRows(catTitle, arr) {
    dmgRows.push([catTitle, '', '', '']);
    var list = Array.isArray(arr) ? arr : [];
    list.forEach(function(item) {
      var cost = Number(item.cost) || 0;
      grandTotal += cost;
      dmgRows.push([
        '   • ' + fmtPdfText_(item.label || '-', useThai),
        fmtPdfText_(item.qty || 0, useThai),
        item.unit || '-',
        fmtPdfText_(formatMoney_(cost), useThai)
      ]);
    });
  }
  appendCatRows('ด้านที่ 1 อาคารสิ่งก่อสร้างและที่อยู่อาศัย', rep.building_damage);
  appendCatRows('ด้านที่ 2 การเกษตร (พืช/ปศุสัตว์/ประมง)', rep.agri_damage);
  appendCatRows('ด้านที่ 3 สิ่งสาธารณประโยชน์', rep.public_damage);
  var finalTotal = grandTotal > 0 ? grandTotal : rep.estimated_cost;
  dmgRows.push(['รวมมูลค่าความเสียหายเบื้องต้นทั้งสิ้น', '', '', fmtPdfText_(formatMoney_(finalTotal), useThai)]);

  var tDmg = insertTableAtPlaceholder_(body, '{{DAMAGE_3_TABLE}}', dmgRows, 13, '#64748B');
  tDmg.setColumnWidth(0, 260).setColumnWidth(1, 60).setColumnWidth(2, 65).setColumnWidth(3, 110);
  for (var c0 = 0; c0 < 4; c0++) {
    tDmg.getRow(0).getCell(c0).setBackgroundColor('#E2E8F0').getChild(0).asParagraph().setBold(true);
  }
  for (var r1 = 1; r1 < dmgRows.length - 1; r1++) {
    var rowEl = tDmg.getRow(r1);
    if (dmgRows[r1][1] === '' && dmgRows[r1][2] === '') {
      for (var cs = 0; cs < 4; cs++) {
        rowEl.getCell(cs).setBackgroundColor('#F1F5F9').getChild(0).asParagraph().setBold(true);
      }
    } else {
      rowEl.getCell(1).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      rowEl.getCell(2).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      rowEl.getCell(3).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    }
  }
  var lastRowEl = tDmg.getRow(dmgRows.length - 1);
  for (var cl = 0; cl < 4; cl++) {
    lastRowEl.getCell(cl).setBackgroundColor('#FFF3E0').getChild(0).asParagraph().setBold(true);
  }
  lastRowEl.getCell(3).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);

  // รูปภาพสถานการณ์ 2 คอลัมน์
  insertPhotoGridAtPlaceholder_(body, '{{SITUATION_PHOTOS}}', rep.photo_list, 'ภาพสถานการณ์ที่ ', useThai);

  // ช่องลงนาม ผู้รายงาน & นายก อปท.
  var sigRows = [[
    'ลงชื่อ .................................................... ผู้รายงาน\n(' + (rep.reporter_name || '....................................') + ')\nตำแหน่ง เจ้าหน้าที่ผู้รายงาน\nวันที่ ' + fmtPdfText_(formatThaiDateFull_(new Date()), useThai),
    'ลงชื่อ .................................................... ผู้รับรอง\n(' + (settings.mayor_name || '....................................') + ')\nตำแหน่ง ' + (settings.mayor_position || 'นายก อปท.') + '\nวันที่ ' + fmtPdfText_(formatThaiDateFull_(new Date()), useThai)
  ]];
  var tSig = insertTableAtPlaceholder_(body, '{{URGENT_SIGNATURES}}', sigRows, 14, '#FFFFFF');
  alignAllCellParagraphs_(tSig.getRow(0).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
  alignAllCellParagraphs_(tSig.getRow(0).getCell(1), DocumentApp.HorizontalAlignment.CENTER);

  if (useThai) convertBodyNumeralsToThai_(body);
  doc.saveAndClose();
  var fileName = 'รายงานเหตุด่วน_' + rep.report_code + '.pdf';
  var pdfFile = exportDocToPdfFile_(copyFile.getId(), fileName, targetFolder, true);
  var pdfUrl = pdfFile.getUrl();

  updateObjectInSheet_('Urgent_Reports', 'report_code', rep.report_code, { pdf_url: pdfUrl });

  sendTelegramMessage_(
    '📄 <b>สร้างไฟล์ PDF รายงานเหตุด่วนฯ สำเร็จ</b>\n' +
    'รหัส: <b>' + escapeTelegramHtml_(rep.report_code) + '</b> (' + escapeTelegramHtml_(rep.disaster_type) + ')\n' +
    '🔗 <a href="' + escapeTelegramHtml_(pdfUrl) + '">เปิดไฟล์ PDF รายงานเหตุด่วนฯ</a>'
  );

  return { ok: true, pdfUrl: pdfUrl, fileName: fileName };
  } catch (err) {
    try { copyFile.setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 2: แบบสอบข้อเท็จจริงผู้ประสบภัย (ปภ.) + ภาคผนวก แบบ สค.3 ---
function generateFactFindingPDF(token, requestCode) {
  requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;
  var members = detail.members || [];

  // หากมีการผูกแม่แบบ Google Slides แทนที่แบบสอบข้อเท็จจริง ให้สร้าง PDF จาก Google Slides
  var slideOverride = findOverrideSlideTemplate_('fact', settings);
  if (slideOverride) {
    var sFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'แบบสอบข้อเท็จจริง', slideOverride.is_private);
    var sRes = renderSlideTemplateToPdfInternal_({
      slideId: slideOverride.slide_id,
      templateName: slideOverride.template_name,
      placeholders: buildRequestSlidePlaceholders_(req, members, settings, { isPublicMasked: false }),
      imageBlobs: buildRequestSlideImages_(req, settings, { allowSensitiveDocs: slideOverride.is_private }),
      targetFolder: sFolder,
      fileName: 'แบบสอบข้อเท็จจริง_สค3_' + req.request_code + '.pdf',
      isPrivate: slideOverride.is_private,
      useThai: useThai
    });
    if (!slideOverride.is_private) {
      updateObjectInSheet_('Requests', 'request_code', req.request_code, { fact_pdf_url: sRes.pdfUrl });
    }
    appendSlidePdfHistory_(req.request_code, {
      template_id: slideOverride.template_id || 'OVERRIDE_FACT',
      template_name: slideOverride.template_name,
      pdf_url: sRes.pdfUrl,
      file_name: sRes.fileName,
      is_private: slideOverride.is_private,
      created_at: nowIso_()
    }, false);
    return sRes;
  }

  var tplId = getValidTemplateId_('fact_template_id');

  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'แบบสอบข้อเท็จจริง', false);
  var copyFile = DriveApp.getFileById(tplId).makeCopy('TEMP_FACT_' + req.request_code + '_' + Date.now(), targetFolder);
  try {
  var doc = DocumentApp.openById(copyFile.getId());
  var body = doc.getBody();
  prependOrgLogoToExistingDoc_(body, settings, 58, 58);

  var ownershipOpts = ['เจ้าของบ้าน', 'ผู้อาศัย', 'ผู้เช่า', 'อื่นๆ'];
  var ownershipChecks = ownershipOpts.map(function(o) {
    return (o === req.house_ownership ? '☑ ' : '☐ ') + o;
  }).join('    ');

  var houseStruct = fmtPdfText_(
    (req.house_floors || '-') + ' · ตัวบ้าน: ' + (req.house_wall_type || '-') + ' · หลังคา: ' + (req.house_roof_type || '-'),
    useThai
  );

  safeReplaceText_(body, '{{org_name}}', settings.org_name || '');
  safeReplaceText_(body, '{{district_name}}', settings.district_name || '');
  safeReplaceText_(body, '{{province_name}}', settings.province_name || '');
  safeReplaceText_(body, '{{request_code}}', fmtPdfText_(req.request_code, useThai));
  safeReplaceText_(body, '{{fiscal_year}}', fmtPdfText_(req.fiscal_year, useThai));
  safeReplaceText_(body, '{{today_full}}', fmtPdfText_(formatThaiDateFull_(new Date()), useThai));
  safeReplaceText_(body, '{{ownership_checkboxes}}', ownershipChecks);
  safeReplaceText_(body, '{{house_structure}}', houseStruct);
  safeReplaceText_(body, '{{damage_level}}', fmtPdfText_(req.damage_level || '-', useThai));
  safeReplaceText_(body, '{{vulnerable_groups}}', fmtPdfText_(req.vulnerable_groups || 'ไม่มี', useThai));
  safeReplaceText_(body, '{{incident_detail}}', fmtPdfText_(req.incident_detail || '-', useThai));
  safeReplaceText_(body, '{{damage_detail}}', fmtPdfText_(req.damage_detail || '-', useThai));
  safeReplaceText_(body, '{{survey_result}}', fmtPdfText_(req.survey_result || '-', useThai));

  // ตารางข้อมูลผู้ประสบภัย 4 คอลัมน์มีเส้นขอบ
  var appRows = [
    ['ชื่อ-สกุลผู้ประสบภัย', req.applicant_name, 'เลขบัตรประชาชน', fmtPdfText_(req.national_id, useThai)],
    ['ผู้ให้ถ้อยคำ', req.informant_name || req.applicant_name, 'ความสัมพันธ์', req.informant_relation || 'เจ้าบ้าน'],
    ['ที่อยู่ / หมู่บ้าน', fmtPdfText_(req.address + ' ' + req.village, useThai), 'เบอร์โทรศัพท์', fmtPdfText_(req.phone, useThai)],
    ['ประเภทภัย / เส้นทาง', req.help_type + ' (' + req.track_type + ')', 'วันที่เกิดเหตุ', fmtPdfText_(formatThaiDateFull_(req.incident_date), useThai)],
    ['พิกัด GPS', fmtPdfText_(req.gps_coords || '-', useThai), 'จำนวนสมาชิก', fmtPdfText_(req.household_count + ' คน', useThai)],
    ['บัญชีธนาคารรับโอน', (req.bank_name || '-') + ' / ' + (req.bank_account_name || '-'), 'เลขที่บัญชี', fmtPdfText_(req.bank_account_no || '-', useThai)]
  ];
  var tApp = insertTableAtPlaceholder_(body, '{{APPLICANT_TABLE}}', appRows, 13, '#64748B');
  tApp.setColumnWidth(0, 105).setColumnWidth(1, 165).setColumnWidth(2, 95).setColumnWidth(3, 130);
  for (var ra = 0; ra < appRows.length; ra++) {
    tApp.getRow(ra).getCell(0).setBackgroundColor('#F1F5F9').getChild(0).asParagraph().setBold(true);
    tApp.getRow(ra).getCell(2).setBackgroundColor('#F1F5F9').getChild(0).asParagraph().setBold(true);
  }

  // ตารางสมาชิกครัวเรือน 9 คอลัมน์พร้อมสรุปรวมรายได้
  var memRows = [['ที่', 'ชื่อ-สกุล', 'อายุ', 'ความสัมพันธ์', 'การศึกษา', 'อาชีพ', 'รายได้/เดือน', 'สถานะ', 'หมายเหตุ']];
  var totalIncome = 0;
  if (members.length === 0) {
    memRows.push(['1', req.applicant_name, '-', 'เจ้าบ้าน', '-', '-', '0', 'ปกติ', '-']);
  } else {
    members.forEach(function(m, idx) {
      var inc = Number(m.monthly_income) || 0;
      totalIncome += inc;
      memRows.push([
        fmtPdfText_(idx + 1, useThai),
        m.full_name || '-',
        fmtPdfText_(m.age || '-', useThai),
        m.relation || '-',
        m.education || '-',
        m.occupation || '-',
        fmtPdfText_(formatMoney_(inc), useThai),
        m.injury_status || 'ปกติ',
        m.remark || '-'
      ]);
    });
  }
  memRows.push(['', 'รวมสมาชิก ' + fmtPdfText_(members.length || 1, useThai) + ' คน (รวมรายได้ครัวเรือน/เดือน)', '', '', '', '', fmtPdfText_(formatMoney_(totalIncome), useThai), '', '']);
  var tMem = insertTableAtPlaceholder_(body, '{{MEMBERS_TABLE}}', memRows, 12, '#64748B');
  for (var cm = 0; cm < 9; cm++) {
    tMem.getRow(0).getCell(cm).setBackgroundColor('#E2E8F0').getChild(0).asParagraph().setBold(true);
    tMem.getRow(memRows.length - 1).getCell(cm).setBackgroundColor('#F8FAFC').getChild(0).asParagraph().setBold(true);
  }
  for (var rm = 1; rm < memRows.length; rm++) {
    tMem.getRow(rm).getCell(0).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    tMem.getRow(rm).getCell(2).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    tMem.getRow(rm).getCell(6).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  }

  // ตารางความเสียหายและการช่วยเหลือ 9 หมวด ปภ.
  var dmgMap = {};
  (req.damage_items || []).forEach(function(d) { dmgMap[d.key] = d; });
  var dmg9Rows = [['หมวดความเสียหายและการช่วยเหลือ (มาตรฐาน ปภ.)', 'ผู้ประสบภัยแจ้ง', 'อปท.ช่วยเบื้องต้น', 'คณะกรรมการพิจารณา']];
  var sumRep = 0, sumInit = 0, sumComm = 0;
  DDPM_DAMAGE_CATEGORIES.forEach(function(cat) {
    var d = dmgMap[cat.key] || { reported: 0, initial: 0, committee: 0 };
    var v1 = Number(d.reported) || 0;
    var v2 = Number(d.initial) || 0;
    var v3 = Number(d.committee) || 0;
    sumRep += v1; sumInit += v2; sumComm += v3;
    dmg9Rows.push([
      fmtPdfText_(cat.label, useThai),
      fmtPdfText_(formatMoney_(v1), useThai),
      fmtPdfText_(formatMoney_(v2), useThai),
      fmtPdfText_(formatMoney_(v3), useThai)
    ]);
  });
  dmg9Rows.push([
    'รวมทั้งสิ้น (บาท)',
    fmtPdfText_(formatMoney_(sumRep || req.estimated_damage), useThai),
    fmtPdfText_(formatMoney_(sumInit), useThai),
    fmtPdfText_(formatMoney_(sumComm || req.approved_amount), useThai)
  ]);

  var tD9 = insertTableAtPlaceholder_(body, '{{DAMAGE_9_TABLE}}', dmg9Rows, 12, '#64748B');
  tD9.setColumnWidth(0, 255).setColumnWidth(1, 80).setColumnWidth(2, 80).setColumnWidth(3, 80);
  for (var cd = 0; cd < 4; cd++) {
    tD9.getRow(0).getCell(cd).setBackgroundColor('#E2E8F0').getChild(0).asParagraph().setBold(true);
    tD9.getRow(dmg9Rows.length - 1).getCell(cd).setBackgroundColor('#FFF3E0').getChild(0).asParagraph().setBold(true);
  }
  for (var rd = 1; rd < dmg9Rows.length; rd++) {
    tD9.getRow(rd).getCell(1).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    tD9.getRow(rd).getCell(2).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    tD9.getRow(rd).getCell(3).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  }

  // ช่องลงนาม 3 ฝ่าย
  var team = req.committee_team || {};
  var sig3Rows = [
    [
      'ลงชื่อ ....................................... ผู้ให้ถ้อยคำ\n(' + (req.informant_name || req.applicant_name) + ')\nผู้ประสบภัย/ผู้ให้ถ้อยคำ',
      'ลงชื่อ ....................................... ผู้รับรองพื้นที่\n(' + (team.certifier_name || '....................................') + ')\n' + (team.certifier_position || 'ผู้ใหญ่บ้าน/กำนัน')
    ],
    [
      'ลงชื่อ ....................................... ผู้สอบข้อเท็จจริง ๑\n(' + (team.member1_name || req.surveyor_name || '....................................') + ')\n' + (team.member1_position || 'เจ้าหน้าที่ผู้สอบข้อเท็จจริง'),
      'ลงชื่อ ....................................... ผู้สอบข้อเท็จจริง ๒\n(' + (team.member2_name || '....................................') + ')\n' + (team.member2_position || 'กรรมการสอบข้อเท็จจริง')
    ],
    [
      'ลงชื่อ ....................................... ผู้สอบข้อเท็จจริง ๓\n(' + (team.member3_name || '....................................') + ')\n' + (team.member3_position || 'กรรมการสอบข้อเท็จจริง'),
      'วันที่สอบข้อเท็จจริง\n' + fmtPdfText_(formatThaiDateFull_(new Date()), useThai)
    ]
  ];
  var tSig3 = insertTableAtPlaceholder_(body, '{{FACT_SIGNATURES}}', sig3Rows, 13, '#FFFFFF');
  for (var rs = 0; rs < 3; rs++) {
    alignAllCellParagraphs_(tSig3.getRow(rs).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
    alignAllCellParagraphs_(tSig3.getRow(rs).getCell(1), DocumentApp.HorizontalAlignment.CENTER);
  }

  // ขึ้นหน้าใหม่: ภาคผนวก ใบรับรองรูปภาพความเสียหาย (แบบ สค.3)
  body.appendPageBreak();
  styleParagraph_(body.appendParagraph('ภาคผนวก : ใบรับรองรูปภาพความเสียหาย (แบบ สค.3)'), 17, true, DocumentApp.HorizontalAlignment.CENTER, 2);
  styleParagraph_(body.appendParagraph('ประกอบแบบสอบข้อเท็จจริง เลขที่คำร้อง ' + fmtPdfText_(req.request_code, useThai) + ' · ผู้ประสบภัย: ' + req.applicant_name), 14, false, DocumentApp.HorizontalAlignment.CENTER, 4);
  styleParagraph_(body.appendParagraph('สถานที่เกิดเหตุ: ' + fmtPdfText_(req.address + ' ' + req.village, useThai) + '   พิกัด GPS: ' + fmtPdfText_(req.gps_coords || '-', useThai)), 14, false, DocumentApp.HorizontalAlignment.CENTER, 8);

  var allPhotos = (req.photo_list || []).concat(req.survey_photo_list || []);
  if (allPhotos.length > 0) {
    styleParagraph_(body.appendParagraph('{{SC3_PHOTOS}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 4);
    insertPhotoGridAtPlaceholder_(body, '{{SC3_PHOTOS}}', allPhotos.slice(0, 6), 'ภาพความเสียหายที่ ', useThai);
  } else {
    styleParagraph_(body.appendParagraph('(ไม่มีรูปถ่ายแนบในระบบ)'), 14, false, DocumentApp.HorizontalAlignment.CENTER, 16);
  }

  styleParagraph_(body.appendParagraph('ขอรับรองว่าภาพถ่ายข้างต้นเป็นภาพถ่ายสภาพความเสียหายที่เกิดขึ้นจริง ณ วันและสถานที่ดังกล่าว'), 14, false, DocumentApp.HorizontalAlignment.CENTER, 12);
  var sc3Sig = [[
    'ลงชื่อ ............................................. ผู้รับรองภาพถ่าย\n(' + (team.certifier_name || '....................................') + ')\nตำแหน่ง ' + (team.certifier_position || 'ผู้ใหญ่บ้าน/กำนัน'),
    'ลงชื่อ ............................................. เจ้าหน้าที่ผู้ตรวจสอบ\n(' + (req.surveyor_name || team.member1_name || '....................................') + ')\nตำแหน่ง ' + (team.member1_position || 'เจ้าหน้าที่ ปภ.')
  ]];
  var tSc3Sig = body.appendTable(sc3Sig);
  styleTableFonts_(tSc3Sig, 14, '#FFFFFF');
  alignAllCellParagraphs_(tSc3Sig.getRow(0).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
  alignAllCellParagraphs_(tSc3Sig.getRow(0).getCell(1), DocumentApp.HorizontalAlignment.CENTER);

  if (useThai) convertBodyNumeralsToThai_(body);
  doc.saveAndClose();
  var fileName = 'แบบสอบข้อเท็จจริง_สค3_' + req.request_code + '.pdf';
  var pdfFile = exportDocToPdfFile_(copyFile.getId(), fileName, targetFolder, true);
  var pdfUrl = pdfFile.getUrl();

  updateObjectInSheet_('Requests', 'request_code', req.request_code, { fact_pdf_url: pdfUrl });
  return { ok: true, pdfUrl: pdfUrl, fileName: fileName };
  } catch (err) {
    try { copyFile.setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 3: ประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือ (ปิดประกาศ 15 วัน) ---
function generatePosting15DaysPDF(token, requestCode) {
  requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;

  // หากมีการผูกแม่แบบ Google Slides แทนที่ประกาศ 15 วัน ให้สร้าง PDF จาก Google Slides
  var slideOverride = findOverrideSlideTemplate_('posting', settings);
  if (slideOverride) {
    var sFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'ประกาศรายชื่อ15วัน', slideOverride.is_private);
    var sRes = renderSlideTemplateToPdfInternal_({
      slideId: slideOverride.slide_id,
      templateName: slideOverride.template_name,
      placeholders: buildRequestSlidePlaceholders_(req, detail.members || [], settings, { isPublicMasked: false }),
      imageBlobs: buildRequestSlideImages_(req, settings, { allowSensitiveDocs: slideOverride.is_private }),
      targetFolder: sFolder,
      fileName: 'ประกาศรายชื่อ15วัน_' + req.request_code + '.pdf',
      isPrivate: slideOverride.is_private,
      useThai: useThai
    });
    appendSlidePdfHistory_(req.request_code, {
      template_id: slideOverride.template_id || 'OVERRIDE_POSTING',
      template_name: slideOverride.template_name,
      pdf_url: sRes.pdfUrl,
      file_name: sRes.fileName,
      is_private: slideOverride.is_private,
      created_at: nowIso_()
    }, false);
    return sRes;
  }

  var tplId = getValidTemplateId_('posting_template_id');

  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'ประกาศรายชื่อ15วัน', false);
  var copyFile = DriveApp.getFileById(tplId).makeCopy('TEMP_POST15_' + req.request_code + '_' + Date.now(), targetFolder);
  try {
  var doc = DocumentApp.openById(copyFile.getId());
  var body = doc.getBody();
  prependOrgLogoToExistingDoc_(body, settings, 58, 58);

  var startStr = req.posting_start_date || todayDateStr_();
  var endStr = req.posting_end_date || addCalendarDaysStr_(startStr, 15);

  safeReplaceText_(body, '{{org_name}}', settings.org_name || '');
  safeReplaceText_(body, '{{help_type}}', req.help_type || '');
  safeReplaceText_(body, '{{posting_start_full}}', fmtPdfText_(formatThaiDateFull_(startStr), useThai));
  safeReplaceText_(body, '{{posting_end_full}}', fmtPdfText_(formatThaiDateFull_(endStr), useThai));
  safeReplaceText_(body, '{{mayor_name}}', settings.mayor_name || '');
  safeReplaceText_(body, '{{mayor_position}}', settings.mayor_position || '');

  var postRows = [
    ['ลำดับ', 'เลขที่คำร้อง', 'ชื่อ-สกุล ผู้มีสิทธิรับความช่วยเหลือ', 'หมู่บ้าน / ที่อยู่', 'ประเภทการช่วยเหลือ', 'วงเงินอนุมัติ (บาท)', 'สิ่งของช่วยเหลือ'],
    [
      fmtPdfText_(1, useThai),
      fmtPdfText_(req.request_code, useThai),
      req.applicant_name,
      fmtPdfText_(req.address + ' ' + req.village, useThai),
      req.help_type,
      fmtPdfText_(formatMoney_(req.approved_amount), useThai),
      req.approved_items || '-'
    ],
    [
      '',
      'รวมทั้งสิ้น',
      '(' + toThaiBahtText_(req.approved_amount) + ')',
      '',
      '',
      fmtPdfText_(formatMoney_(req.approved_amount), useThai),
      ''
    ]
  ];
  var tPost = insertTableAtPlaceholder_(body, '{{POSTING_TABLE}}', postRows, 13, '#64748B');
  for (var cp = 0; cp < 7; cp++) {
    tPost.getRow(0).getCell(cp).setBackgroundColor('#E2E8F0').getChild(0).asParagraph().setBold(true).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    tPost.getRow(2).getCell(cp).setBackgroundColor('#FFF3E0').getChild(0).asParagraph().setBold(true);
  }
  tPost.getRow(1).getCell(0).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  tPost.getRow(1).getCell(5).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  tPost.getRow(2).getCell(5).getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.RIGHT);

  if (useThai) convertBodyNumeralsToThai_(body);
  doc.saveAndClose();
  var fileName = 'ประกาศรายชื่อ15วัน_' + req.request_code + '.pdf';
  var pdfFile = exportDocToPdfFile_(copyFile.getId(), fileName, targetFolder, true);
  return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName };
  } catch (err) {
    try { copyFile.setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 4: เอกสารหลักฐานประกอบฎีกาเบิกจ่าย (PDPA Private Docs) ---
function generateDisbursementDocsPDF(token, requestCode) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;

  var docItems = [];
  if (req.doc_idcard_id) docItems.push({ label: '1. สำเนาบัตรประจำตัวประชาชน', id: req.doc_idcard_id });
  if (req.doc_house_reg_id) docItems.push({ label: '2. สำเนาทะเบียนบ้าน', id: req.doc_house_reg_id });
  if (req.doc_bankbook_id) docItems.push({ label: '3. สำเนาหน้าสมุดบัญชีธนาคารสำหรับรับโอนเงิน', id: req.doc_bankbook_id });
  if (req.doc_extra_id) docItems.push({ label: '4. เอกสารประกอบเพิ่มเติม (หนังสือรับรอง/สัญญาเช่า/ใบรับรองแพทย์)', id: req.doc_extra_id });

  if (docItems.length === 0) {
    return { ok: false, message: 'คำร้องนี้ยังไม่มีเอกสารประจำตัวหรือเอกสารประกอบแนบอยู่ในระบบ' };
  }

  // จัดเก็บในโฟลเดอร์ Private PDPA แยกปีงบประมาณ (ไม่แชร์สาธารณะ)
  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'เอกสารประกอบฎีกา', true);
  var doc = DocumentApp.create('TEMP_DISB_' + req.request_code + '_' + Date.now());
  try {
  var body = doc.getBody();
  setDocA4Margins_(body);

  function appendHeaderBlock(isFirstPage) {
    var logoAdded = isFirstPage && insertOrgLogoHeader_(body, settings, true, 52, 52);
    var titleP = (isFirstPage && !logoAdded)
      ? appendOrFirstParagraph_(body, 'เอกสารหลักฐานประกอบฎีกาเบิกจ่ายเงินช่วยเหลือผู้ประสบภัย')
      : body.appendParagraph('เอกสารหลักฐานประกอบฎีกาเบิกจ่ายเงินช่วยเหลือผู้ประสบภัย');
    styleParagraph_(titleP, 17, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph((settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '')), 15, true, DocumentApp.HorizontalAlignment.CENTER, 4);
    var hdrTbl = body.appendTable([
      ['เลขที่คำร้อง', fmtPdfText_(req.request_code, useThai), 'ชื่อ-สกุล ผู้รับเงิน', req.applicant_name],
      ['เลขบัตรประชาชน', fmtPdfText_(req.national_id, useThai), 'ธนาคาร / เลขบัญชี', fmtPdfText_((req.bank_name || '-') + ' · ' + (req.bank_account_no || '-'), useThai)],
      ['ชื่อบัญชีรับโอน', req.bank_account_name || req.applicant_name, 'วงเงินอนุมัติ (บาท)', fmtPdfText_(formatMoney_(req.approved_amount) + ' บาท', useThai)]
    ]);
    styleTableFonts_(hdrTbl, 13, '#64748B');
    for (var r = 0; r < 3; r++) {
      hdrTbl.getRow(r).getCell(0).setBackgroundColor('#F1F5F9').getChild(0).asParagraph().setBold(true);
      hdrTbl.getRow(r).getCell(2).setBackgroundColor('#F1F5F9').getChild(0).asParagraph().setBold(true);
    }
    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  }

  appendHeaderBlock(true);

  docItems.forEach(function(item, idx) {
    // ขึ้นหน้าใหม่อัตโนมัติทุก 2 เอกสาร
    if (idx > 0 && idx % 2 === 0) {
      body.appendPageBreak();
      appendHeaderBlock(false);
    }

    styleParagraph_(body.appendParagraph(fmtPdfText_(item.label, useThai)), 14, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var pImg = body.appendParagraph('');
    pImg.setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingAfter(2);
    try {
      var blob = DriveApp.getFileById(item.id).getBlob();
      var img = pImg.appendInlineImage(blob);
      var w = img.getWidth();
      var h = img.getHeight();
      var maxW = 360;
      var maxH = 215;
      var scale = Math.min(maxW / w, maxH / h, 1);
      img.setWidth(Math.round(w * scale)).setHeight(Math.round(h * scale));
    } catch (e) {
      pImg.setText('[ไม่สามารถดึงภาพเอกสารจากโฟลเดอร์ลับได้: ' + e.message + ']');
    }

    styleParagraph_(body.appendParagraph('สำเนาถูกต้อง'), 14, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    var sigTbl = body.appendTable([[
      'ลงชื่อ ............................................. เจ้าของเอกสาร\n(' + req.applicant_name + ')\nวันที่ ' + fmtPdfText_(formatThaiDateFull_(new Date()), useThai),
      'ลงชื่อ ............................................. เจ้าหน้าที่ผู้ตรวจสอบ\n(' + user.full_name + ')\nตำแหน่ง ' + (user.position || 'เจ้าหน้าที่ผู้ตรวจสอบ')
    ]]);
    styleTableFonts_(sigTbl, 13, '#FFFFFF');
    alignAllCellParagraphs_(sigTbl.getRow(0).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
    alignAllCellParagraphs_(sigTbl.getRow(0).getCell(1), DocumentApp.HorizontalAlignment.CENTER);
    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 4);
  });

  if (useThai) convertBodyNumeralsToThai_(body);
  doc.saveAndClose();
  var fileName = 'เอกสารประกอบฎีกา_' + req.request_code + '.pdf';
  var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, false);
  var pdfBytes = pdfFile.getBlob().getBytes();
  var sizeTooLarge = pdfBytes.length > (8 * 1024 * 1024);
  var pdfBase64 = sizeTooLarge ? '' : Utilities.base64Encode(pdfBytes);

  return {
    ok: true,
    pdfUrl: pdfFile.getUrl(),
    fileName: fileName,
    pdfBase64: pdfBase64,
    sizeTooLargeForInline: sizeTooLarge,
    isPrivate: true
  };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

function createOfficialTemplatesInternalIfMissing_() {
  var settings = getSettingsMap_();
  var pdfRoot = getFolderSafe_(settings.pdf_folder_id, 'Disaster_PDFs');
  var tplFolder = getOrCreateFolderByName_('_Templates_Official', pdfRoot);
  // สร้างแบบ bypass token กรณีเรียกครั้งแรกก่อนแอดมินกดสร้าง
  var fakeUser = { role: 'admin', full_name: 'system' };
  var tmpToken = 'INTERNAL_' + Utilities.getUuid();
  CacheService.getScriptCache().put('SESSION_' + tmpToken, JSON.stringify(fakeUser), 60);
  try {
    var res = createOfficialTemplates(tmpToken);
    return res.templates;
  } finally {
    CacheService.getScriptCache().remove('SESSION_' + tmpToken);
  }
}

// ----------------------------------------------------------------------------
// 11B. EXTENDED OFFICIAL PDF GENERATORS (FEATURES 1 - 10)
// ----------------------------------------------------------------------------

function uploadOrgLogo(token, base64Data, deleteFlag) {
  requireRole_(token, ['admin']);
  if (deleteFlag) {
    setSettingValue_('org_logo_file_id', '');
    return { ok: true, org_logo_file_id: '', org_logo_url: '', message: 'ลบโลโก้หน่วยงานเรียบร้อยแล้ว' };
  }
  if (!base64Data) return { ok: false, message: 'ไม่พบไฟล์รูปโลโก้' };
  var settings = getSettingsMap_();
  var folder = getFolderSafe_(settings.photo_folder_id, 'Disaster_Photos');
  var decoded = decodeBase64DataUrl_(base64Data, 'image/png');
  var ext = decoded.mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';
  var blob = Utilities.newBlob(decoded.bytes, decoded.mimeType, 'Org_Logo_' + Date.now() + '.' + ext);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  var fileId = file.getId();
  setSettingValue_('org_logo_file_id', fileId);
  return {
    ok: true,
    org_logo_file_id: fileId,
    org_logo_url: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w400',
    message: 'อัปโหลดโลโก้หน่วยงาน/ตราครุฑสำหรับหัวเอกสาร PDF เรียบร้อยแล้ว'
  };
}

// --- PDF 5 (ข้อ 1): ประกาศรายชื่อผู้มีสิทธิฯ แบบรวมหลายรายในฉบับเดียว (Batch 15-Day Posting) ---
function generateBatchPosting15DaysPDF(token, requestCodes, startDateStr, fiscalYear) {
  requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var slaList = getRowsAsObjects_('SLA_Settings');
  var fy = String(fiscalYear || settings.current_fiscal_year || '2570');
  var allReqs = getRowsAsObjects_('Requests').map(function(r) { return enrichRequestObj_(r, slaList); });

  var selected;
  if (Array.isArray(requestCodes) && requestCodes.length > 0) {
    var codeSet = {};
    requestCodes.forEach(function(c) { codeSet[String(c)] = true; });
    selected = allReqs.filter(function(r) { return !!codeSet[r.request_code]; });
  } else {
    selected = allReqs.filter(function(r) {
      return String(r.fiscal_year) === fy && (r.status === 'อนุมัติ' || r.status === 'ปิดประกาศ 15 วัน');
    });
  }

  if (selected.length === 0) {
    return { ok: false, message: 'ไม่พบรายการคำร้องที่เลือก (หรือไม่มีคำร้องสถานะ อนุมัติ/ปิดประกาศ 15 วัน ในปีงบประมาณ ' + fy + ')' };
  }

  var startStr = startDateStr || todayDateStr_();
  var endStr = addCalendarDaysStr_(startStr, 15);
  var targetFolder = getOrganizedPdfSubfolder_(fy, 'ประกาศรายชื่อ15วัน', false);
  var doc = DocumentApp.create('TEMP_BATCH_POST15_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4Margins_(body);
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 60, 60);
    styleParagraph_(hasLogo ? body.appendParagraph('ประกาศ ' + (settings.org_name || '')) : appendOrFirstParagraph_(body, 'ประกาศ ' + (settings.org_name || '')), 19, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph('เรื่อง รายชื่อผู้มีสิทธิได้รับความช่วยเหลือประชาชนตามอำนาจหน้าที่ขององค์กรปกครองส่วนท้องถิ่น'), 16, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph('(ปิดประกาศรายชื่อรวมจำนวน ' + selected.length + ' ราย เป็นระยะเวลา 15 วัน ตามระเบียบกระทรวงมหาดไทย พ.ศ. 2566)'), 15, true, DocumentApp.HorizontalAlignment.CENTER, 8);
    styleParagraph_(body.appendParagraph('          อาศัยอำนาจตามระเบียบกระทรวงมหาดไทย ว่าด้วยค่าใช้จ่ายเพื่อช่วยเหลือประชาชนตามอำนาจหน้าที่ขององค์กรปกครองส่วนท้องถิ่น พ.ศ. 2566 คณะกรรมการช่วยเหลือประชาชนของ ' + (settings.org_name || '') + ' ได้ตรวจสอบข้อเท็จจริงและมีมติเห็นชอบให้ความช่วยเหลือประชาชนผู้ประสบภัย/ผู้ขอรับการสงเคราะห์ จำนวน ' + selected.length + ' ราย จึงขอประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือ ดังต่อไปนี้'), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 8);

    var rows = [['ลำดับ', 'เลขที่คำร้อง', 'ชื่อ-สกุล ผู้มีสิทธิฯ', 'หมู่บ้าน / ที่อยู่', 'ประเภทภัย', 'วงเงินอนุมัติ (บาท)', 'สิ่งของช่วยเหลือ']];
    var totalAmt = 0;
    selected.forEach(function(r, idx) {
      totalAmt += Number(r.approved_amount) || 0;
      rows.push([
        String(idx + 1),
        r.request_code,
        r.applicant_name,
        r.address + ' ' + r.village,
        r.help_type,
        formatMoney_(r.approved_amount),
        r.approved_items || '-'
      ]);
    });
    rows.push(['', 'รวมทั้งสิ้น ' + selected.length + ' ราย', '(' + toThaiBahtText_(totalAmt) + ')', '', '', formatMoney_(totalAmt), '']);

    var tbl = body.appendTable(rows);
    styleTableFonts_(tbl, 13, '#64748B');
    tbl.setColumnWidth(0, 34).setColumnWidth(1, 66).setColumnWidth(2, 105).setColumnWidth(3, 105).setColumnWidth(4, 68).setColumnWidth(5, 68).setColumnWidth(6, 54);
    for (var c = 0; c < 7; c++) {
      alignAllCellParagraphs_(tbl.getRow(0).getCell(c), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(tbl.getRow(rows.length - 1).getCell(c), null, true, '#FFF3E0');
    }
    for (var rIdx = 1; rIdx < rows.length; rIdx++) {
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(5), DocumentApp.HorizontalAlignment.RIGHT);
    }

    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 4);
    styleParagraph_(body.appendParagraph('          ทั้งนี้ ให้ปิดประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือดังกล่าวไว้โดยเปิดเผย ณ ที่ทำการ ' + (settings.org_name || '') + ' และที่ทำการผู้ใหญ่บ้าน/ชุมชนในพื้นที่ ตั้งแต่วันที่ ' + formatThaiDateFull_(startStr) + ' ถึงวันที่ ' + formatThaiDateFull_(endStr) + ' (รวมระยะเวลาไม่น้อยกว่า 15 วัน) หากผู้ใดมีข้อทักท้วงหรือคัดค้านประการใด สามารถยื่นคำคัดค้านเป็นลายลักษณ์อักษรต่อ ' + (settings.org_name || '') + ' ภายในกำหนดระยะเวลาปิดประกาศดังกล่าว หากพ้นกำหนดแล้วไม่มีผู้ใดคัดค้าน จะดำเนินการเบิกจ่ายเงิน/มอบสิ่งของช่วยเหลือต่อไป'), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 14);
    styleParagraph_(body.appendParagraph('ประกาศ ณ วันที่ ' + formatThaiDateFull_(startStr)), 15, false, DocumentApp.HorizontalAlignment.CENTER, 24);
    styleParagraph_(body.appendParagraph('(' + (settings.mayor_name || '....................................') + ')'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 0);
    styleParagraph_(body.appendParagraph(settings.mayor_position || 'นายกองค์กรปกครองส่วนท้องถิ่น'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 0);

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'ประกาศรายชื่อ15วัน_รวม_' + selected.length + 'ราย_' + Utilities.formatDate(new Date(), APP_TIMEZONE, 'yyyyMMdd_HHmm') + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName, count: selected.length };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 6 (ข้อ 2): ประกาศรายงานผลการช่วยเหลือประชาชน (ข้อ 24) ---
function generateResultPosting24PDF(token, options) {
  requireAuth_(token);
  var opts = options || {};
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var slaList = getRowsAsObjects_('SLA_Settings');
  var fy = String(opts.fiscalYear || settings.current_fiscal_year || '2570');
  var allReqs = getRowsAsObjects_('Requests').map(function(r) { return enrichRequestObj_(r, slaList); });

  var list = [];
  if (opts.requestCode) {
    list = allReqs.filter(function(r) { return String(r.request_code) === String(opts.requestCode); });
    if (list[0]) fy = String(list[0].fiscal_year || fy);
  } else {
    var startDt = parseDateSafe_(opts.startDate);
    var endDt = parseDateSafe_(opts.endDate);
    if (endDt) endDt = new Date(endDt.getFullYear(), endDt.getMonth(), endDt.getDate(), 23, 59, 59);
    list = allReqs.filter(function(r) {
      if (String(r.fiscal_year) !== fy) return false;
      if (r.status !== 'จ่ายแล้ว' && r.status !== 'ปิดประกาศผล') return false;
      if (startDt || endDt) {
        var pd = parseDateSafe_(r.paid_date) || parseDateSafe_(r.updated_at);
        if (startDt && pd && pd < new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate(), 0, 0, 0)) return false;
        if (endDt && pd && pd > endDt) return false;
      }
      return true;
    });
  }

  if (list.length === 0) {
    return { ok: false, message: 'ไม่พบรายการที่จ่ายแล้ว/ปิดประกาศผลสำหรับจัดทำประกาศรายงานผล (ข้อ 24)' };
  }

  var postStart = opts.postingStartDate || todayDateStr_();
  var postEnd = addCalendarDaysStr_(postStart, 15);
  var targetFolder = getOrganizedPdfSubfolder_(fy, 'ประกาศรายงานผลข้อ24', false);
  var doc = DocumentApp.create('TEMP_POST24_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4Margins_(body);
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 60, 60);
    styleParagraph_(hasLogo ? body.appendParagraph('ประกาศ ' + (settings.org_name || '')) : appendOrFirstParagraph_(body, 'ประกาศ ' + (settings.org_name || '')), 19, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph('เรื่อง รายงานผลการให้ความช่วยเหลือประชาชนตามอำนาจหน้าที่ขององค์กรปกครองส่วนท้องถิ่น'), 16, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph('(ตามข้อ 24 แห่งระเบียบกระทรวงมหาดไทย พ.ศ. 2566 · ปีงบประมาณ ' + fy + ')'), 15, true, DocumentApp.HorizontalAlignment.CENTER, 8);
    styleParagraph_(body.appendParagraph('          ตามที่ ' + (settings.org_name || '') + ' ได้ดำเนินการให้ความช่วยเหลือประชาชนผู้ประสบสาธารณภัย/ผู้ขอรับการสงเคราะห์ ตามระเบียบกระทรวงมหาดไทย ว่าด้วยค่าใช้จ่ายเพื่อช่วยเหลือประชาชนตามอำนาจหน้าที่ขององค์กรปกครองส่วนท้องถิ่น พ.ศ. 2566 เสร็จสิ้นแล้วนั้น อาศัยอำนาจตามข้อ 24 แห่งระเบียบดังกล่าว จึงขอประกาศรายงานผลการให้ความช่วยเหลือประชาชนให้ทราบโดยทั่วกัน ดังรายการต่อไปนี้'), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 8);

    var rows = [['ลำดับ', 'เลขที่คำร้อง', 'ชื่อ-สกุล ผู้รับความช่วยเหลือ', 'หมู่บ้าน', 'ประเภทภัย', 'จำนวนเงิน (บาท)', 'สิ่งของช่วยเหลือ', 'วันที่จ่าย']];
    var totalAmt = 0;
    list.forEach(function(r, idx) {
      totalAmt += Number(r.approved_amount) || 0;
      rows.push([
        String(idx + 1),
        r.request_code,
        r.applicant_name,
        r.village,
        r.help_type,
        formatMoney_(r.approved_amount),
        r.approved_items || '-',
        r.paid_date_th || '-'
      ]);
    });
    rows.push(['', 'รวมทั้งสิ้น ' + list.length + ' ราย', '(' + toThaiBahtText_(totalAmt) + ')', '', '', formatMoney_(totalAmt), '', '']);

    var tbl = body.appendTable(rows);
    styleTableFonts_(tbl, 12, '#64748B');
    for (var c = 0; c < 8; c++) {
      alignAllCellParagraphs_(tbl.getRow(0).getCell(c), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(tbl.getRow(rows.length - 1).getCell(c), null, true, '#FFF3E0');
    }
    for (var rIdx = 1; rIdx < rows.length; rIdx++) {
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(5), DocumentApp.HorizontalAlignment.RIGHT);
    }

    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 4);
    styleParagraph_(body.appendParagraph('          ทั้งนี้ ให้ปิดประกาศรายงานผลการให้ความช่วยเหลือประชาชนนี้ไว้โดยเปิดเผย ณ สำนักงาน ' + (settings.org_name || '') + ' และสถานที่ชุมชน/หมู่บ้านในพื้นที่ เป็นระยะเวลาไม่น้อยกว่า 15 วัน ตั้งแต่วันที่ ' + formatThaiDateFull_(postStart) + ' ถึงวันที่ ' + formatThaiDateFull_(postEnd)), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 14);
    styleParagraph_(body.appendParagraph('ประกาศ ณ วันที่ ' + formatThaiDateFull_(postStart)), 15, false, DocumentApp.HorizontalAlignment.CENTER, 24);
    styleParagraph_(body.appendParagraph('(' + (settings.mayor_name || '....................................') + ')'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 0);
    styleParagraph_(body.appendParagraph(settings.mayor_position || 'นายกองค์กรปกครองส่วนท้องถิ่น'), 15, false, DocumentApp.HorizontalAlignment.CENTER, 0);

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var suffix = opts.requestCode ? opts.requestCode : ('รวมปี' + fy + '_' + list.length + 'ราย');
    var fileName = 'ประกาศรายงานผล_ข้อ24_' + suffix + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName, count: list.length };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 7 (ข้อ 3): ใบสำคัญรับเงิน / หลักฐานการจ่ายและมอบสิ่งของช่วยเหลือ (กองคลัง/สตง.) ---
function generateReceiptVoucherPDF(token, requestCode) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;

  // หากมีการผูกแม่แบบ Google Slides แทนที่ใบสำคัญรับเงิน ให้สร้าง PDF จาก Google Slides
  var slideOverride = findOverrideSlideTemplate_('receipt', settings);
  if (slideOverride) {
    var sFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'ใบสำคัญรับเงิน', slideOverride.is_private);
    var sRes = renderSlideTemplateToPdfInternal_({
      slideId: slideOverride.slide_id,
      templateName: slideOverride.template_name,
      placeholders: buildRequestSlidePlaceholders_(req, detail.members || [], settings, { isPublicMasked: false, officerName: user.full_name, officerPosition: user.position }),
      imageBlobs: buildRequestSlideImages_(req, settings, { allowSensitiveDocs: slideOverride.is_private }),
      targetFolder: sFolder,
      fileName: 'ใบสำคัญรับเงิน_' + req.request_code + '.pdf',
      isPrivate: slideOverride.is_private,
      useThai: useThai
    });
    appendSlidePdfHistory_(req.request_code, {
      template_id: slideOverride.template_id || 'OVERRIDE_RECEIPT',
      template_name: slideOverride.template_name,
      pdf_url: sRes.pdfUrl,
      file_name: sRes.fileName,
      is_private: slideOverride.is_private,
      created_at: nowIso_()
    }, false);
    return sRes;
  }

  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'ใบสำคัญรับเงิน', false);
  var doc = DocumentApp.create('TEMP_RECEIPT_' + req.request_code + '_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4Margins_(body);
    appendReceiptVoucherSection_(body, req, settings, user, true);
    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'ใบสำคัญรับเงิน_' + req.request_code + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

function appendReceiptVoucherSection_(body, req, settings, user, isStartOfDoc) {
  var hasLogo = isStartOfDoc ? insertOrgLogoHeader_(body, settings, true, 56, 56) : insertOrgLogoHeader_(body, settings, false, 56, 56);
  var titleP = (isStartOfDoc && !hasLogo)
    ? appendOrFirstParagraph_(body, 'ใบสำคัญรับเงิน / หลักฐานการรับมอบความช่วยเหลือผู้ประสบภัย')
    : body.appendParagraph('ใบสำคัญรับเงิน / หลักฐานการรับมอบความช่วยเหลือผู้ประสบภัย');
  styleParagraph_(titleP, 18, true, DocumentApp.HorizontalAlignment.CENTER, 2);
  styleParagraph_(body.appendParagraph((settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '')), 15, true, DocumentApp.HorizontalAlignment.CENTER, 4);
  styleParagraph_(body.appendParagraph('เขียนที่ ' + (settings.org_name || '') + '     วันที่ ' + formatThaiDateFull_(req.paid_date || new Date())), 15, false, DocumentApp.HorizontalAlignment.RIGHT, 6);

  var amt = Number(req.approved_amount) || 0;
  var bahtText = toThaiBahtText_(amt);
  styleParagraph_(body.appendParagraph('          ข้าพเจ้า ' + req.applicant_name + '   เลขประจำตัวประชาชน ' + req.national_id + '   อยู่บ้านเลขที่ ' + req.address + ' ' + req.village + '   เบอร์โทรศัพท์ ' + (req.phone || '-') + '   ได้รับเงินและ/หรือสิ่งของช่วยเหลือประชาชนตามคำร้องเลขที่ ' + req.request_code + ' (ประเภท: ' + req.help_type + ') จาก ' + (settings.org_name || '') + ' ตามรายการดังต่อไปนี้'), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 8);

  var rows = [['ลำดับ', 'รายการความช่วยเหลือ', 'รายละเอียด / วิธีการจ่าย', 'จำนวนเงิน (บาท)']];
  rows.push([
    '1',
    'เงินช่วยเหลือผู้ประสบสาธารณภัย / สงเคราะห์ประชาชน (' + req.help_type + ')',
    req.bank_account_no ? ('โอนเข้าบัญชี ' + (req.bank_name || '') + ' เลขที่ ' + req.bank_account_no + ' (' + (req.bank_account_name || req.applicant_name) + ')') : 'รับเงินช่วยเหลือตามระเบียบฯ พ.ศ. 2566',
    formatMoney_(amt)
  ]);
  if (req.approved_items) {
    rows.push(['2', 'สิ่งของช่วยเหลือ / เครื่องอุปโภคบริโภค', req.approved_items, '-']);
  }
  rows.push(['', 'รวมเป็นเงินทั้งสิ้น (ตัวอักษร): (' + bahtText + ')', '', formatMoney_(amt)]);

  var tbl = body.appendTable(rows);
  styleTableFonts_(tbl, 14, '#64748B');
  tbl.setColumnWidth(0, 42).setColumnWidth(1, 185).setColumnWidth(2, 183).setColumnWidth(3, 90);
  for (var c = 0; c < 4; c++) {
    alignAllCellParagraphs_(tbl.getRow(0).getCell(c), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
    alignAllCellParagraphs_(tbl.getRow(rows.length - 1).getCell(c), null, true, '#FFF3E0');
  }
  for (var rIdx = 1; rIdx < rows.length; rIdx++) {
    alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
    alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(3), DocumentApp.HorizontalAlignment.RIGHT);
  }

  styleParagraph_(body.appendParagraph('          ข้าพเจ้าขอรับรองว่าได้รับเงินและ/หรือสิ่งของช่วยเหลือตามรายการข้างต้นครบถ้วนถูกต้องแล้ว จึงลงลายมือชื่อไว้เป็นหลักฐาน'), 15, false, DocumentApp.HorizontalAlignment.LEFT, 14);

  var team = req.committee_team || {};
  var sigTbl = body.appendTable([
    [
      'ลงชื่อ .................................................. ผู้รับเงิน/ผู้รับมอบ\n(' + req.applicant_name + ')\nผู้มีสิทธิได้รับความช่วยเหลือ',
      'ลงชื่อ .................................................. ผู้จ่ายเงิน/ผู้มอบ\n(' + ((user && user.full_name) || '....................................') + ')\nตำแหน่ง ' + ((user && user.position) || 'เจ้าหน้าที่การเงิน/ปภ.')
    ],
    [
      'ลงชื่อ .................................................. พยานคนที่ 1\n(' + (team.certifier_name || '....................................') + ')\nตำแหน่ง ' + (team.certifier_position || 'ผู้ใหญ่บ้าน/กำนัน'),
      'ลงชื่อ .................................................. พยานคนที่ 2\n(' + (team.member1_name || req.surveyor_name || '....................................') + ')\nตำแหน่ง ' + (team.member1_position || 'เจ้าหน้าที่ผู้ตรวจสอบ')
    ]
  ]);
  styleTableFonts_(sigTbl, 14, '#FFFFFF');
  for (var rs = 0; rs < 2; rs++) {
    alignAllCellParagraphs_(sigTbl.getRow(rs).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
    alignAllCellParagraphs_(sigTbl.getRow(rs).getCell(1), DocumentApp.HorizontalAlignment.CENTER);
  }
}

// --- PDF 8 (ข้อ 4): รายงานการประชุม / บัญชีมติคณะกรรมการช่วยเหลือประชาชน (A4 แนวนอน) ---
function generateCommitteeMinutesPDF(token, payload) {
  var user = requireAuth_(token);
  var opts = payload || {};
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var slaList = getRowsAsObjects_('SLA_Settings');
  var fy = String(opts.fiscalYear || settings.current_fiscal_year || '2570');
  var allReqs = getRowsAsObjects_('Requests').map(function(r) { return enrichRequestObj_(r, slaList); });

  var selected;
  if (Array.isArray(opts.requestCodes) && opts.requestCodes.length > 0) {
    var set = {};
    opts.requestCodes.forEach(function(c) { set[String(c)] = true; });
    selected = allReqs.filter(function(r) { return !!set[r.request_code]; });
  } else {
    selected = allReqs.filter(function(r) {
      return String(r.fiscal_year) === fy && r.status !== 'รับคำร้อง';
    });
  }

  if (selected.length === 0) {
    return { ok: false, message: 'ไม่พบรายการคำร้องสำหรับจัดทำรายงานการประชุมคณะกรรมการฯ' };
  }

  var meetingNo = String(opts.meetingNo || ('1/' + fy)).trim();
  var meetingDate = opts.meetingDate || todayDateStr_();
  var budget = getFiscalBudgetSummary_(fy);

  var targetFolder = getOrganizedPdfSubfolder_(fy, 'รายงานประชุมคณะกรรมการ', false);
  var doc = DocumentApp.create('TEMP_MEETING_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4LandscapeMargins_(body);
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 52, 52);
    styleParagraph_(hasLogo ? body.appendParagraph('บัญชีสรุปวาระและมติการประชุมคณะกรรมการช่วยเหลือประชาชนของ ' + (settings.org_name || '')) : appendOrFirstParagraph_(body, 'บัญชีสรุปวาระและมติการประชุมคณะกรรมการช่วยเหลือประชาชนของ ' + (settings.org_name || '')), 17, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph('ครั้งที่ ' + meetingNo + '   วันที่ ' + formatThaiDateFull_(meetingDate) + '   ณ ห้องประชุม ' + (settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '')), 14, false, DocumentApp.HorizontalAlignment.CENTER, 6);

    // ตารางสรุปสถานะงบประมาณประกอบการพิจารณา
    var budTbl = body.appendTable([
      ['ปีงบประมาณ', 'กรอบงบประมาณตั้งไว้ (บาท)', 'ยอดอนุมัติผูกพันรวม (บาท)', 'งบประมาณคงเหลือสุทธิ (บาท)', 'จำนวนเรื่องที่นำเข้าพิจารณา'],
      [fy, formatMoney_(budget.total_amount), formatMoney_(budget.approved_sum), formatMoney_(budget.remaining_amount), selected.length + ' ราย']
    ]);
    styleTableFonts_(budTbl, 13, '#64748B');
    for (var cb = 0; cb < 5; cb++) {
      alignAllCellParagraphs_(budTbl.getRow(0).getCell(cb), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(budTbl.getRow(1).getCell(cb), DocumentApp.HorizontalAlignment.CENTER, true, '#F8FAFC');
    }
    styleParagraph_(body.appendParagraph(''), 4, false, DocumentApp.HorizontalAlignment.LEFT, 4);

    // ตารางรายละเอียดรายชื่อและมติ
    var rows = [['ที่', 'เลขที่คำร้อง', 'ชื่อ-สกุล / หมู่บ้าน', 'ประเภทภัย', 'ประเมินเสียหาย', 'มติ/สถานะ', 'วงเงินอนุมัติ (บาท)', 'สิ่งของช่วยเหลือ', 'ความเห็น / เหตุผลคณะกรรมการ']];
    var sumEst = 0, sumApp = 0, cntApp = 0, cntRej = 0, cntWait = 0;
    selected.forEach(function(r, idx) {
      sumEst += Number(r.estimated_damage) || 0;
      var appAmt = Number(r.approved_amount) || 0;
      var mti = 'รอพิจารณา';
      if (r.status === 'ไม่อนุมัติ') { mti = 'ไม่อนุมัติ'; cntRej++; }
      else if (['อนุมัติ', 'ปิดประกาศ 15 วัน', 'จ่ายแล้ว', 'ปิดประกาศผล'].indexOf(r.status) !== -1) { mti = 'อนุมัติ'; cntApp++; sumApp += appAmt; }
      else { cntWait++; }
      rows.push([
        String(idx + 1),
        r.request_code,
        r.applicant_name + '\n' + r.village,
        r.help_type + ' (' + r.track_type + ')',
        formatMoney_(r.estimated_damage),
        mti,
        appAmt > 0 ? formatMoney_(appAmt) : '-',
        r.approved_items || '-',
        r.committee_remark || r.survey_result || '-'
      ]);
    });
    rows.push([
      '',
      'สรุปรวม',
      'อนุมัติ ' + cntApp + ' · ไม่อนุมัติ ' + cntRej + ' · รอ ' + cntWait + ' ราย',
      '(' + toThaiBahtText_(sumApp) + ')',
      formatMoney_(sumEst),
      '',
      formatMoney_(sumApp),
      '',
      ''
    ]);

    var tbl = body.appendTable(rows);
    styleTableFonts_(tbl, 12, '#64748B');
    for (var c = 0; c < 9; c++) {
      alignAllCellParagraphs_(tbl.getRow(0).getCell(c), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(tbl.getRow(rows.length - 1).getCell(c), null, true, '#FFF3E0');
    }
    for (var rIdx = 1; rIdx < rows.length; rIdx++) {
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(4), DocumentApp.HorizontalAlignment.RIGHT);
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(5), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(tbl.getRow(rIdx).getCell(6), DocumentApp.HorizontalAlignment.RIGHT);
    }

    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 10);
    var sigTbl = body.appendTable([[
      'ลงชื่อ ....................................... ประธานกรรมการ\n(...............................................)\nประธานคณะกรรมการช่วยเหลือประชาชน',
      'ลงชื่อ ....................................... กรรมการ\n(...............................................)\nกรรมการช่วยเหลือประชาชน',
      'ลงชื่อ ....................................... กรรมการ\n(...............................................)\nกรรมการช่วยเหลือประชาชน',
      'ลงชื่อ ....................................... กรรมการและเลขานุการ\n(' + user.full_name + ')\n' + (user.position || 'เลขานุการคณะกรรมการฯ')
    ]]);
    styleTableFonts_(sigTbl, 12, '#FFFFFF');
    for (var sc = 0; sc < 4; sc++) {
      alignAllCellParagraphs_(sigTbl.getRow(0).getCell(sc), DocumentApp.HorizontalAlignment.CENTER);
    }

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'รายงานประชุมคณะกรรมการ_ครั้งที่_' + meetingNo.replace(/[\/\\]/g, '-') + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName, count: selected.length };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 9 (ข้อ 5): หนังสือรับรองผู้ประสบสาธารณภัย ---
function generateDisasterCertificatePDF(token, requestCode, purposeText) {
  requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;

  var purpose = String(purposeText || 'เพื่อนำไปประกอบการขอรับความช่วยเหลือ ผ่อนผันหนี้สิน หรือใช้สิทธิประโยชน์ตามกฎหมายต่อหน่วยงานที่เกี่ยวข้อง').trim();

  // หากมีการผูกแม่แบบ Google Slides แทนที่หนังสือรับรองผู้ประสบภัย ให้สร้าง PDF จาก Google Slides
  var slideOverride = findOverrideSlideTemplate_('cert', settings);
  if (slideOverride) {
    var sFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'หนังสือรับรองผู้ประสบภัย', slideOverride.is_private);
    var sRes = renderSlideTemplateToPdfInternal_({
      slideId: slideOverride.slide_id,
      templateName: slideOverride.template_name,
      placeholders: buildRequestSlidePlaceholders_(req, detail.members || [], settings, { isPublicMasked: false, purposeText: purpose }),
      imageBlobs: buildRequestSlideImages_(req, settings, { allowSensitiveDocs: slideOverride.is_private }),
      targetFolder: sFolder,
      fileName: 'หนังสือรับรองผู้ประสบภัย_' + req.request_code + '.pdf',
      isPrivate: slideOverride.is_private,
      useThai: useThai
    });
    appendSlidePdfHistory_(req.request_code, {
      template_id: slideOverride.template_id || 'OVERRIDE_CERT',
      template_name: slideOverride.template_name,
      pdf_url: sRes.pdfUrl,
      file_name: sRes.fileName,
      is_private: slideOverride.is_private,
      created_at: nowIso_()
    }, false);
    return sRes;
  }

  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'หนังสือรับรองผู้ประสบภัย', false);
  var doc = DocumentApp.create('TEMP_CERT_' + req.request_code + '_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4Margins_(body);
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 64, 64);
    styleParagraph_(hasLogo ? body.appendParagraph('หนังสือรับรองผู้ประสบสาธารณภัย') : appendOrFirstParagraph_(body, 'หนังสือรับรองผู้ประสบสาธารณภัย'), 20, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph((settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '')), 16, true, DocumentApp.HorizontalAlignment.CENTER, 6);
    styleParagraph_(body.appendParagraph('ที่ ' + (settings.official_doc_prefix || '') + req.request_code), 15, false, DocumentApp.HorizontalAlignment.LEFT, 10);

    styleParagraph_(body.appendParagraph('          หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า ' + req.applicant_name + '  เลขประจำตัวประชาชน ' + req.national_id + '  อยู่บ้านเลขที่ ' + req.address + ' ' + req.village + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '') + '  มีสมาชิกในครัวเรือนจำนวน ' + req.household_count + ' คน  เป็นผู้ประสบสาธารณภัยประเภท ' + req.help_type + '  เมื่อวันที่ ' + formatThaiDateFull_(req.incident_date)), 16, false, DocumentApp.HorizontalAlignment.JUSTIFY, 8);

    styleParagraph_(body.appendParagraph('          จากการตรวจสอบข้อเท็จจริงของเจ้าหน้าที่ ' + (settings.org_name || '') + ' ปรากฏว่าได้รับความเสียหายดังนี้: ' + (req.damage_detail || req.incident_detail || '-') + (req.damage_level ? (' (ระดับความเสียหาย: ' + req.damage_level + ')') : '') + (req.estimated_damage > 0 ? (' มูลค่าความเสียหายเบื้องต้นประมาณ ' + formatMoney_(req.estimated_damage) + ' บาท (' + toThaiBahtText_(req.estimated_damage) + ')') : '')), 16, false, DocumentApp.HorizontalAlignment.JUSTIFY, 8);

    styleParagraph_(body.appendParagraph('          จึงออกหนังสือรับรองฉบับนี้ให้ไว้เป็นหลักฐาน ' + purpose), 16, false, DocumentApp.HorizontalAlignment.JUSTIFY, 16);
    styleParagraph_(body.appendParagraph('ให้ไว้ ณ วันที่ ' + formatThaiDateFull_(new Date())), 16, false, DocumentApp.HorizontalAlignment.CENTER, 28);
    styleParagraph_(body.appendParagraph('(' + (settings.mayor_name || '....................................') + ')'), 16, false, DocumentApp.HorizontalAlignment.CENTER, 0);
    styleParagraph_(body.appendParagraph(settings.mayor_position || 'นายกองค์กรปกครองส่วนท้องถิ่น'), 16, false, DocumentApp.HorizontalAlignment.CENTER, 0);

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'หนังสือรับรองผู้ประสบภัย_' + req.request_code + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 10 (ข้อ 6): รายงานทะเบียนการช่วยเหลือและสรุปงบประมาณประจำปี (A4 แนวนอน) ---
function generateRegistryReportPDF(token, fiscalYear) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var fy = String(fiscalYear || settings.current_fiscal_year || '2570');
  var slaList = getRowsAsObjects_('SLA_Settings');

  var allFyReqs = getRowsAsObjects_('Requests')
    .map(function(r) { return enrichRequestObj_(r, slaList); })
    .filter(function(r) { return String(r.fiscal_year) === fy; });

  var paidList = allFyReqs.filter(function(r) { return r.status === 'จ่ายแล้ว' || r.status === 'ปิดประกาศผล'; });
  var budget = getFiscalBudgetSummary_(fy);

  var paidSum = 0;
  var byType = {};
  var byVillage = {};
  paidList.forEach(function(r) {
    var amt = Number(r.approved_amount) || 0;
    paidSum += amt;
    if (!byType[r.help_type]) byType[r.help_type] = { count: 0, amount: 0 };
    byType[r.help_type].count++;
    byType[r.help_type].amount += amt;

    if (!byVillage[r.village]) byVillage[r.village] = { count: 0, amount: 0 };
    byVillage[r.village].count++;
    byVillage[r.village].amount += amt;
  });

  var pctPaid = budget.total_amount > 0 ? ((paidSum / budget.total_amount) * 100).toFixed(1) : '0.0';
  var targetFolder = getOrganizedPdfSubfolder_(fy, 'รายงานทะเบียนประจำปี', false);
  var doc = DocumentApp.create('TEMP_REGISTRY_' + fy + '_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4LandscapeMargins_(body);
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 52, 52);
    styleParagraph_(hasLogo ? body.appendParagraph('รายงานทะเบียนการช่วยเหลือประชาชนและสรุปผลการเบิกจ่ายงบประมาณ ประจำปีงบประมาณ ' + fy) : appendOrFirstParagraph_(body, 'รายงานทะเบียนการช่วยเหลือประชาชนและสรุปผลการเบิกจ่ายงบประมาณ ประจำปีงบประมาณ ' + fy), 17, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph((settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '') + '   ·   ข้อมูล ณ วันที่ ' + formatThaiDateFull_(new Date())), 14, false, DocumentApp.HorizontalAlignment.CENTER, 6);

    // 1) สรุปงบประมาณ
    styleParagraph_(body.appendParagraph('ส่วนที่ 1 สรุปสถานะงบประมาณช่วยเหลือประชาชน ปีงบประมาณ ' + fy), 14, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var bTbl = body.appendTable([
      ['กรอบงบประมาณตั้งไว้ (บาท)', 'ยอดอนุมัติผูกพันรวม (บาท)', 'เบิกจ่ายจริงแล้ว (บาท)', 'งบประมาณคงเหลือ (บาท)', 'ร้อยละการเบิกจ่าย', 'คำร้องทั้งหมด / จ่ายแล้ว'],
      [formatMoney_(budget.total_amount), formatMoney_(budget.approved_sum), formatMoney_(paidSum), formatMoney_(budget.remaining_amount), pctPaid + '%', allFyReqs.length + ' / ' + paidList.length + ' ราย']
    ]);
    styleTableFonts_(bTbl, 12, '#64748B');
    for (var cb = 0; cb < 6; cb++) {
      alignAllCellParagraphs_(bTbl.getRow(0).getCell(cb), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(bTbl.getRow(1).getCell(cb), DocumentApp.HorizontalAlignment.CENTER, true, '#F8FAFC');
    }

    // 2) สรุปแยกประเภทภัย & หมู่บ้าน
    styleParagraph_(body.appendParagraph('ส่วนที่ 2 สรุปผลการช่วยเหลือแยกตามประเภทภัยและหมู่บ้าน'), 14, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var typeEntries = Object.keys(byType).map(function(k) { return [k, byType[k].count + ' ราย', formatMoney_(byType[k].amount)]; });
    var vilEntries = Object.keys(byVillage).map(function(k) { return [k, byVillage[k].count + ' ราย', formatMoney_(byVillage[k].amount)]; });
    var maxLen = Math.max(typeEntries.length, vilEntries.length, 1);
    var sumRows = [['ประเภทภัย', 'จำนวน', 'ยอดจ่าย (บาท)', 'หมู่บ้าน / ชุมชน', 'จำนวน', 'ยอดจ่าย (บาท)']];
    for (var idx2 = 0; idx2 < maxLen; idx2++) {
      var te = typeEntries[idx2] || ['-', '-', '-'];
      var ve = vilEntries[idx2] || ['-', '-', '-'];
      sumRows.push([te[0], te[1], te[2], ve[0], ve[1], ve[2]]);
    }
    var sTbl = body.appendTable(sumRows);
    styleTableFonts_(sTbl, 12, '#64748B');
    for (var cs = 0; cs < 6; cs++) alignAllCellParagraphs_(sTbl.getRow(0).getCell(cs), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
    for (var rs2 = 1; rs2 < sumRows.length; rs2++) {
      alignAllCellParagraphs_(sTbl.getRow(rs2).getCell(1), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(sTbl.getRow(rs2).getCell(2), DocumentApp.HorizontalAlignment.RIGHT);
      alignAllCellParagraphs_(sTbl.getRow(rs2).getCell(4), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(sTbl.getRow(rs2).getCell(5), DocumentApp.HorizontalAlignment.RIGHT);
    }

    // 3) ทะเบียนรายชื่อผู้ได้รับความช่วยเหลือ
    styleParagraph_(body.appendParagraph('ส่วนที่ 3 ทะเบียนรายชื่อผู้ได้รับความช่วยเหลือ (เฉพาะสถานะ จ่ายแล้ว และ ปิดประกาศผล)'), 14, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var regRows = [['ลำดับ', 'เลขที่คำร้อง', 'ชื่อ-สกุล ผู้ได้รับความช่วยเหลือ', 'หมู่บ้าน / ที่อยู่', 'ประเภทภัย', 'จำนวนเงิน (บาท)', 'สิ่งของช่วยเหลือ', 'วันที่จ่าย', 'สถานะ']];
    if (paidList.length === 0) {
      regRows.push(['-', '-', 'ยังไม่มีรายการเบิกจ่ายในปีงบประมาณนี้', '-', '-', '0', '-', '-', '-']);
    } else {
      paidList.forEach(function(r, idx) {
        regRows.push([
          String(idx + 1),
          r.request_code,
          r.applicant_name,
          r.village,
          r.help_type,
          formatMoney_(r.approved_amount),
          r.approved_items || '-',
          r.paid_date_th || '-',
          r.status
        ]);
      });
    }
    regRows.push(['', 'รวมทั้งสิ้น', paidList.length + ' ราย (' + toThaiBahtText_(paidSum) + ')', '', '', formatMoney_(paidSum), '', '', '']);

    var rTbl = body.appendTable(regRows);
    styleTableFonts_(rTbl, 12, '#64748B');
    for (var cr = 0; cr < 9; cr++) {
      alignAllCellParagraphs_(rTbl.getRow(0).getCell(cr), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(rTbl.getRow(regRows.length - 1).getCell(cr), null, true, '#FFF3E0');
    }
    for (var rr = 1; rr < regRows.length; rr++) {
      alignAllCellParagraphs_(rTbl.getRow(rr).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(rTbl.getRow(rr).getCell(5), DocumentApp.HorizontalAlignment.RIGHT);
      alignAllCellParagraphs_(rTbl.getRow(rr).getCell(7), DocumentApp.HorizontalAlignment.CENTER);
      alignAllCellParagraphs_(rTbl.getRow(rr).getCell(8), DocumentApp.HorizontalAlignment.CENTER);
    }

    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 10);
    var sig3 = body.appendTable([[
      'ลงชื่อ ............................................... ผู้จัดทำรายงาน\n(' + user.full_name + ')\nตำแหน่ง ' + (user.position || 'เจ้าหน้าที่ผู้รับผิดชอบ'),
      'ลงชื่อ ............................................... ผู้ตรวจสอบ\n(...............................................)\nปลัด' + (settings.org_name || ' อปท.'),
      'ลงชื่อ ............................................... ผู้รับรอง\n(' + (settings.mayor_name || '....................................') + ')\n' + (settings.mayor_position || 'นายก อปท.')
    ]]);
    styleTableFonts_(sig3, 13, '#FFFFFF');
    for (var s3 = 0; s3 < 3; s3++) alignAllCellParagraphs_(sig3.getRow(0).getCell(s3), DocumentApp.HorizontalAlignment.CENTER);

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'รายงานทะเบียนการช่วยเหลือ_ปีงบประมาณ_' + fy + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// --- PDF 11 (ข้อ 7): ใบรับคำร้อง / ใบนัดสำรวจ พร้อม QR Code ติดตามสถานะ ---
function buildRequestReceiptQrPdfInternal_(req, settings, appointmentNote, clientUrl, isPublicMasked, officerName) {
  var useThai = settings.use_thai_numerals !== 'false';
  var baseUrl = resolveWebAppBaseUrl_(clientUrl);
  var trackUrl = baseUrl ? (baseUrl + (baseUrl.indexOf('?') !== -1 ? '&' : '?') + 'track=' + encodeURIComponent(req.request_code)) : req.request_code;

  // หากมีการผูกแม่แบบ Google Slides แทนที่ใบรับคำร้อง + QR ให้สร้าง PDF จาก Google Slides
  var slideOverride = findOverrideSlideTemplate_('req_receipt_qr', settings);
  if (slideOverride && (!isPublicMasked || !slideOverride.is_private)) {
    var membersForQr = getRowsAsObjects_('Household_Members').filter(function(m) {
      return String(m.request_code) === String(req.request_code);
    });
    var sFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'ใบรับคำร้อง', slideOverride.is_private && !isPublicMasked);
    var sRes = renderSlideTemplateToPdfInternal_({
      slideId: slideOverride.slide_id,
      templateName: slideOverride.template_name,
      placeholders: buildRequestSlidePlaceholders_(req, membersForQr, settings, {
        isPublicMasked: isPublicMasked,
        appointmentNote: appointmentNote || '',
        officerName: officerName || 'ระบบรับคำร้องออนไลน์ 24 ชม.'
      }),
      imageBlobs: buildRequestSlideImages_(req, settings, {
        trackUrl: trackUrl,
        allowSensitiveDocs: slideOverride.is_private && !isPublicMasked
      }),
      targetFolder: sFolder,
      fileName: 'ใบรับคำร้อง_QR_' + req.request_code + '.pdf',
      isPrivate: slideOverride.is_private && !isPublicMasked,
      useThai: useThai
    });
    sRes.trackUrl = trackUrl;
    appendSlidePdfHistory_(req.request_code, {
      template_id: slideOverride.template_id || 'OVERRIDE_REQ_RECEIPT',
      template_name: slideOverride.template_name,
      pdf_url: sRes.pdfUrl,
      file_name: sRes.fileName,
      is_private: sRes.isPrivate,
      created_at: nowIso_()
    }, !sRes.isPrivate);
    return sRes;
  }

  var qrBlob = fetchQrCodeBlob_(trackUrl);

  var slaHint = req.track_type === 'ฉุกเฉิน'
    ? 'เส้นทางฉุกเฉิน: เจ้าหน้าที่จะลงพื้นที่สำรวจภายใน 24 ชั่วโมง และช่วยเหลือเบื้องต้นภายใน 2 วันทำการ'
    : 'เส้นทางเยียวยา: สอบข้อเท็จจริงภายใน 3 วันทำการ · คณะกรรมการพิจารณาภายใน 7 วันทำการ · ปิดประกาศ 15 วัน';

  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'ใบรับคำร้อง', false);
  var doc = DocumentApp.create('TEMP_REQRECEIPT_' + req.request_code + '_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4Margins_(body);
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 56, 56);
    styleParagraph_(hasLogo ? body.appendParagraph('ใบรับคำร้องขอรับความช่วยเหลือผู้ประสบภัย / ใบนัดสำรวจ') : appendOrFirstParagraph_(body, 'ใบรับคำร้องขอรับความช่วยเหลือผู้ประสบภัย / ใบนัดสำรวจ'), 18, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph((settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '')), 15, true, DocumentApp.HorizontalAlignment.CENTER, 6);

    // ตารางบน 2 คอลัมน์: ข้อมูลคำร้อง + QR Code ติดตามสถานะ
    var nidDisplay = isPublicMasked ? maskNationalId_(req.national_id) : req.national_id;
    var leftInfo =
      'เลขที่คำร้อง: ' + req.request_code + '\n' +
      'วันที่รับคำร้อง: ' + req.created_at_th + '\n' +
      'ประเภทความช่วยเหลือ: ' + req.help_type + ' (' + req.track_type + ')\n' +
      'ชื่อผู้ยื่นคำร้อง: ' + req.applicant_name + '\n' +
      'เลขบัตรประชาชน: ' + nidDisplay + '\n' +
      'เบอร์โทรศัพท์: ' + (req.phone || '-') + '\n' +
      'ที่อยู่ / หมู่บ้าน: ' + req.address + ' ' + req.village + '\n' +
      'วันที่เกิดเหตุ: ' + formatThaiDateFull_(req.incident_date);

    var topTbl = body.appendTable([[leftInfo, '']]);
    styleTableFonts_(topTbl, 14, '#64748B');
    topTbl.setColumnWidth(0, 345).setColumnWidth(1, 155);
    var qrCell = topTbl.getRow(0).getCell(1);
    qrCell.setBackgroundColor('#F8FAFC');
    var pQr = qrCell.getChild(0).asParagraph();
    pQr.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    if (qrBlob) {
      try {
        var qrImg = pQr.appendInlineImage(qrBlob);
        qrImg.setWidth(115).setHeight(115);
      } catch (e) {
        pQr.setText('[QR: ' + req.request_code + ']');
      }
    } else {
      pQr.setText('รหัสติดตาม:\n' + req.request_code);
    }
    styleParagraph_(qrCell.appendParagraph('สแกน QR Code เพื่อติดตามสถานะคำร้อง 24 ชม.'), 11, true, DocumentApp.HorizontalAlignment.CENTER, 0);

    styleParagraph_(body.appendParagraph(''), 6, false, DocumentApp.HorizontalAlignment.LEFT, 4);
    var docsLine =
      (req.has_idcard ? '☑' : '☐') + ' สำเนาบัตรประชาชน     ' +
      (req.has_house_reg ? '☑' : '☐') + ' สำเนาทะเบียนบ้าน     ' +
      (req.has_bankbook ? '☑' : '☐') + ' สำเนาสมุดบัญชีธนาคาร';

    var detailTbl = body.appendTable([
      ['รายละเอียดเหตุการณ์โดยย่อ', req.incident_detail || '-'],
      ['หลักฐานเอกสารประจำตัวที่แนบ', docsLine],
      ['เกณฑ์ระยะเวลาดำเนินการ (SLA)', slaHint],
      ['หมายเหตุ / วันเวลานัดสำรวจพื้นที่', appointmentNote || 'เจ้าหน้าที่จะติดต่อประสานงานล่วงหน้าตามเบอร์โทรศัพท์ที่ท่านแจ้งไว้']
    ]);
    styleTableFonts_(detailTbl, 14, '#64748B');
    detailTbl.setColumnWidth(0, 175).setColumnWidth(1, 325);
    for (var rd = 0; rd < 4; rd++) {
      alignAllCellParagraphs_(detailTbl.getRow(rd).getCell(0), DocumentApp.HorizontalAlignment.LEFT, true, '#F1F5F9');
    }

    styleParagraph_(body.appendParagraph(''), 8, false, DocumentApp.HorizontalAlignment.LEFT, 10);
    var sigTbl = body.appendTable([[
      'ลงชื่อ .................................................. ผู้ยื่นคำร้อง\n(' + req.applicant_name + ')\nวันที่ ' + formatThaiDateFull_(new Date()),
      'ลงชื่อ .................................................. เจ้าหน้าที่ผู้รับคำร้อง\n(' + (officerName || 'ระบบรับคำร้องออนไลน์ 24 ชม.') + ')\n' + (settings.org_name || '')
    ]]);
    styleTableFonts_(sigTbl, 14, '#FFFFFF');
    alignAllCellParagraphs_(sigTbl.getRow(0).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
    alignAllCellParagraphs_(sigTbl.getRow(0).getCell(1), DocumentApp.HorizontalAlignment.CENTER);

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'ใบรับคำร้อง_QR_' + req.request_code + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, true);
    return { ok: true, pdfUrl: pdfFile.getUrl(), fileName: fileName, trackUrl: trackUrl };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

function generateRequestReceiptQrPDF(token, requestCode, appointmentNote, clientUrl) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  return buildRequestReceiptQrPdfInternal_(detail.request, settings, appointmentNote, clientUrl, false, user.full_name);
}

function generatePublicRequestReceiptQrPDF(requestCode, clientUrl) {
  var settings = getSettingsMap_();
  var slaList = getRowsAsObjects_('SLA_Settings');
  var raw = getRowsAsObjects_('Requests').filter(function(r) {
    return String(r.request_code).toUpperCase() === String(requestCode || '').trim().toUpperCase();
  })[0];
  if (!raw) return { ok: false, message: 'ไม่พบคำร้องเลขที่ ' + requestCode };
  var req = enrichRequestObj_(raw, slaList);
  return buildRequestReceiptQrPdfInternal_(req, settings, '', clientUrl, true, 'ระบบรับคำร้องออนไลน์ 24 ชม.');
}

// --- PDF 12 (ข้อ 9): รวมแฟ้มปิดเคสฉบับสมบูรณ์ (Full Case Audit Dossier PDF — Private สตง.) ---
function generateFullCaseDossierPDF(token, requestCode) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;
  var members = detail.members || [];
  var timelines = detail.timelines || [];

  // แฟ้มรวมปิดเคสมีเอกสาร PDPA จึงจัดเก็บแบบ PRIVATE เสมอ
  var targetFolder = getOrganizedPdfSubfolder_(req.fiscal_year, 'แฟ้มปิดเคส_สตง', true);
  var doc = DocumentApp.create('TEMP_DOSSIER_' + req.request_code + '_' + Date.now());
  try {
    var body = doc.getBody();
    setDocA4Margins_(body);

    // ===== หน้า 1: ปกแฟ้มปิดเคส & สารบัญเอกสาร + ประวัติ Timeline =====
    var hasLogo = insertOrgLogoHeader_(body, settings, true, 66, 66);
    styleParagraph_(hasLogo ? body.appendParagraph('แฟ้มเอกสารปิดเคสการช่วยเหลือประชาชน (ฉบับตรวจสอบ สตง.)') : appendOrFirstParagraph_(body, 'แฟ้มเอกสารปิดเคสการช่วยเหลือประชาชน (ฉบับตรวจสอบ สตง.)'), 19, true, DocumentApp.HorizontalAlignment.CENTER, 2);
    styleParagraph_(body.appendParagraph((settings.org_name || '') + ' ' + (settings.district_name || '') + ' ' + (settings.province_name || '')), 16, true, DocumentApp.HorizontalAlignment.CENTER, 6);

    var coverTbl = body.appendTable([
      ['เลขที่คำร้อง', req.request_code, 'ปีงบประมาณ', req.fiscal_year],
      ['ชื่อ-สกุล ผู้ประสบภัย', req.applicant_name, 'สถานะปัจจุบัน', req.status],
      ['ประเภทภัย / เส้นทาง', req.help_type + ' (' + req.track_type + ')', 'วันที่เกิดเหตุ', formatThaiDateFull_(req.incident_date)],
      ['มูลค่าประเมินความเสียหาย', formatMoney_(req.estimated_damage) + ' บาท', 'วงเงินอนุมัติช่วยเหลือ', formatMoney_(req.approved_amount) + ' บาท'],
      ['วงเงินตัวอักษร', toThaiBahtText_(req.approved_amount), 'วันที่เบิกจ่าย', req.paid_date ? formatThaiDateFull_(req.paid_date) : '-']
    ]);
    styleTableFonts_(coverTbl, 13, '#64748B');
    for (var rc = 0; rc < 5; rc++) {
      alignAllCellParagraphs_(coverTbl.getRow(rc).getCell(0), DocumentApp.HorizontalAlignment.LEFT, true, '#F1F5F9');
      alignAllCellParagraphs_(coverTbl.getRow(rc).getCell(2), DocumentApp.HorizontalAlignment.LEFT, true, '#F1F5F9');
    }

    styleParagraph_(body.appendParagraph('สารบัญเอกสารภายในแฟ้มปิดเคส'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var checklistTbl = body.appendTable([
      ['ส่วนที่', 'รายการเอกสารหลักฐานตามระเบียบฯ พ.ศ. 2566', 'สถานะในแฟ้ม'],
      ['1', 'แบบสอบข้อเท็จจริงผู้ประสบภัย (มาตรฐาน ปภ.) + สมาชิก + ความเสียหาย 9 หมวด', '☑ รวมอยู่ในแฟ้ม'],
      ['2', 'ใบรับรองรูปภาพความเสียหาย (แบบ สค.3)', ((req.photo_list.length + req.survey_photo_list.length) > 0 ? '☑ มีภาพถ่าย (' + (req.photo_list.length + req.survey_photo_list.length) + ' รูป)' : '☑ รวมอยู่ในแฟ้ม (ไม่มีรูป)')],
      ['3', 'ประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือ (ปิดประกาศ 15 วัน)', (req.posting_start_date ? '☑ ' + req.posting_start_th + ' - ' + req.posting_end_th : '☑ แนบตามข้อมูลคำร้อง')],
      ['4', 'ใบสำคัญรับเงิน / หลักฐานการรับมอบความช่วยเหลือ', '☑ รวมอยู่ในแฟ้ม'],
      ['5', 'เอกสารหลักฐานประกอบฎีกา (บัตร ปชช. / ทะเบียนบ้าน / สมุดบัญชี - PDPA)', ((req.has_idcard || req.has_house_reg || req.has_bankbook) ? '☑ รวมอยู่ในแฟ้ม (ลับ PDPA)' : '☐ ยังไม่แนบเอกสาร')]
    ]);
    styleTableFonts_(checklistTbl, 13, '#64748B');
    for (var cc = 0; cc < 3; cc++) alignAllCellParagraphs_(checklistTbl.getRow(0).getCell(cc), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
    for (var rck = 1; rck < 6; rck++) alignAllCellParagraphs_(checklistTbl.getRow(rck).getCell(0), DocumentApp.HorizontalAlignment.CENTER);

    styleParagraph_(body.appendParagraph('ประวัติการดำเนินการ (Audit Trail Timeline)'), 15, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var tlRows = [['วัน-เวลา', 'ขั้นตอน', 'รายละเอียดการดำเนินการ', 'ผู้ดำเนินการ']];
    timelines.forEach(function(t) {
      tlRows.push([t.created_at_th, t.status_title, t.description, t.action_by]);
    });
    if (tlRows.length === 1) tlRows.push(['-', '-', 'ไม่มีบันทึก', '-']);
    var tlTbl = body.appendTable(tlRows);
    styleTableFonts_(tlTbl, 12, '#64748B');
    for (var ct = 0; ct < 4; ct++) alignAllCellParagraphs_(tlTbl.getRow(0).getCell(ct), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');

    // ===== ส่วนที่ 1: แบบสอบข้อเท็จจริงผู้ประสบภัย =====
    body.appendPageBreak();
    styleParagraph_(body.appendParagraph('ส่วนที่ 1 : แบบสอบข้อเท็จจริงผู้ประสบภัย (มาตรฐาน ปภ.)'), 17, true, DocumentApp.HorizontalAlignment.CENTER, 4);
    var appTbl = body.appendTable([
      ['ชื่อ-สกุลผู้ประสบภัย', req.applicant_name, 'เลขบัตรประชาชน', req.national_id],
      ['ที่อยู่ / หมู่บ้าน', req.address + ' ' + req.village, 'เบอร์โทรศัพท์', req.phone || '-'],
      ['พิกัด GPS', req.gps_coords || '-', 'กลุ่มเปราะบาง', req.vulnerable_groups || 'ไม่มี'],
      ['โครงสร้างบ้าน', (req.house_floors || '-') + ' / ' + (req.house_wall_type || '-') + ' / ' + (req.house_roof_type || '-'), 'ระดับความเสียหาย', req.damage_level || '-']
    ]);
    styleTableFonts_(appTbl, 13, '#64748B');
    for (var ra = 0; ra < 4; ra++) {
      alignAllCellParagraphs_(appTbl.getRow(ra).getCell(0), DocumentApp.HorizontalAlignment.LEFT, true, '#F1F5F9');
      alignAllCellParagraphs_(appTbl.getRow(ra).getCell(2), DocumentApp.HorizontalAlignment.LEFT, true, '#F1F5F9');
    }
    styleParagraph_(body.appendParagraph('รายละเอียดความเสียหาย: ' + (req.damage_detail || req.incident_detail || '-') + ' | ผลสำรวจ: ' + (req.survey_result || '-')), 13, false, DocumentApp.HorizontalAlignment.LEFT, 4);

    // ตารางสมาชิก
    var memRows = [['ที่', 'ชื่อ-สกุล', 'อายุ', 'ความสัมพันธ์', 'อาชีพ', 'รายได้/ด.', 'สถานะ']];
    var incSum = 0;
    members.forEach(function(m, i) {
      incSum += Number(m.monthly_income) || 0;
      memRows.push([String(i + 1), m.full_name, String(m.age || '-'), m.relation || '-', m.occupation || '-', formatMoney_(m.monthly_income), m.injury_status || 'ปกติ']);
    });
    if (memRows.length === 1) memRows.push(['1', req.applicant_name, '-', 'เจ้าบ้าน', '-', '0', 'ปกติ']);
    memRows.push(['', 'รวมสมาชิก ' + (members.length || 1) + ' คน (รายได้รวม/เดือน)', '', '', '', formatMoney_(incSum), '']);
    var mTbl = body.appendTable(memRows);
    styleTableFonts_(mTbl, 12, '#64748B');
    for (var cm = 0; cm < 7; cm++) {
      alignAllCellParagraphs_(mTbl.getRow(0).getCell(cm), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(mTbl.getRow(memRows.length - 1).getCell(cm), null, true, '#F8FAFC');
    }

    // ตารางความเสียหาย 9 หมวด
    styleParagraph_(body.appendParagraph('ตารางสรุปความเสียหายและการช่วยเหลือ 9 หมวดมาตรฐาน ปภ.'), 14, true, DocumentApp.HorizontalAlignment.LEFT, 2);
    var dMap = {};
    (req.damage_items || []).forEach(function(d) { dMap[d.key] = d; });
    var d9Rows = [['หมวดความเสียหาย', 'ผู้ประสบภัยแจ้ง', 'อปท.ช่วยเบื้องต้น', 'กก.พิจารณา']];
    var sR = 0, sI = 0, sC = 0;
    DDPM_DAMAGE_CATEGORIES.forEach(function(cat) {
      var d = dMap[cat.key] || { reported: 0, initial: 0, committee: 0 };
      sR += Number(d.reported) || 0; sI += Number(d.initial) || 0; sC += Number(d.committee) || 0;
      d9Rows.push([cat.label, formatMoney_(d.reported), formatMoney_(d.initial), formatMoney_(d.committee)]);
    });
    d9Rows.push(['รวมทั้งสิ้น (บาท)', formatMoney_(sR || req.estimated_damage), formatMoney_(sI), formatMoney_(sC || req.approved_amount)]);
    var d9Tbl = body.appendTable(d9Rows);
    styleTableFonts_(d9Tbl, 12, '#64748B');
    for (var cd = 0; cd < 4; cd++) {
      alignAllCellParagraphs_(d9Tbl.getRow(0).getCell(cd), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      alignAllCellParagraphs_(d9Tbl.getRow(d9Rows.length - 1).getCell(cd), null, true, '#FFF3E0');
    }
    for (var rd9 = 1; rd9 < d9Rows.length; rd9++) {
      alignAllCellParagraphs_(d9Tbl.getRow(rd9).getCell(1), DocumentApp.HorizontalAlignment.RIGHT);
      alignAllCellParagraphs_(d9Tbl.getRow(rd9).getCell(2), DocumentApp.HorizontalAlignment.RIGHT);
      alignAllCellParagraphs_(d9Tbl.getRow(rd9).getCell(3), DocumentApp.HorizontalAlignment.RIGHT);
    }

    // ===== ส่วนที่ 2: แบบ สค.3 =====
    body.appendPageBreak();
    styleParagraph_(body.appendParagraph('ส่วนที่ 2 : ใบรับรองรูปภาพความเสียหาย (แบบ สค.3)'), 17, true, DocumentApp.HorizontalAlignment.CENTER, 4);
    var allPhotos = (req.photo_list || []).concat(req.survey_photo_list || []);
    if (allPhotos.length > 0) {
      styleParagraph_(body.appendParagraph('{{DOSSIER_SC3_PHOTOS}}'), 14, false, DocumentApp.HorizontalAlignment.LEFT, 4);
      insertPhotoGridAtPlaceholder_(body, '{{DOSSIER_SC3_PHOTOS}}', allPhotos.slice(0, 6), 'ภาพความเสียหายที่ ', false);
    } else {
      styleParagraph_(body.appendParagraph('(ไม่มีรูปถ่ายแนบในระบบ)'), 14, false, DocumentApp.HorizontalAlignment.CENTER, 12);
    }

    // ===== ส่วนที่ 3: ประกาศรายชื่อ 15 วัน =====
    if (req.approved_amount > 0 || req.posting_start_date) {
      body.appendPageBreak();
      var pStart = req.posting_start_date || todayDateStr_();
      var pEnd = req.posting_end_date || addCalendarDaysStr_(pStart, 15);
      styleParagraph_(body.appendParagraph('ส่วนที่ 3 : ประกาศรายชื่อผู้มีสิทธิได้รับความช่วยเหลือ (ปิดประกาศ 15 วัน)'), 17, true, DocumentApp.HorizontalAlignment.CENTER, 4);
      styleParagraph_(body.appendParagraph('ประกาศ ' + (settings.org_name || '') + ' เรื่อง รายชื่อผู้มีสิทธิได้รับความช่วยเหลือประชาชน ประเภท ' + req.help_type + ' ระยะเวลาปิดประกาศตั้งแต่วันที่ ' + formatThaiDateFull_(pStart) + ' ถึงวันที่ ' + formatThaiDateFull_(pEnd)), 15, false, DocumentApp.HorizontalAlignment.JUSTIFY, 6);
      var pTbl = body.appendTable([
        ['เลขที่คำร้อง', 'ชื่อ-สกุล', 'หมู่บ้าน / ที่อยู่', 'วงเงินอนุมัติ (บาท)', 'สิ่งของช่วยเหลือ'],
        [req.request_code, req.applicant_name, req.address + ' ' + req.village, formatMoney_(req.approved_amount) + '\n(' + toThaiBahtText_(req.approved_amount) + ')', req.approved_items || '-']
      ]);
      styleTableFonts_(pTbl, 13, '#64748B');
      for (var cp = 0; cp < 5; cp++) alignAllCellParagraphs_(pTbl.getRow(0).getCell(cp), DocumentApp.HorizontalAlignment.CENTER, true, '#E2E8F0');
      styleParagraph_(body.appendParagraph('\n(' + (settings.mayor_name || '....................................') + ')\n' + (settings.mayor_position || 'นายก อปท.')), 14, false, DocumentApp.HorizontalAlignment.CENTER, 0);
    }

    // ===== ส่วนที่ 4: ใบสำคัญรับเงิน =====
    body.appendPageBreak();
    styleParagraph_(body.appendParagraph('ส่วนที่ 4 : ใบสำคัญรับเงิน / หลักฐานการจ่ายและมอบสิ่งของช่วยเหลือ'), 15, true, DocumentApp.HorizontalAlignment.CENTER, 4);
    appendReceiptVoucherSection_(body, req, settings, user, false);

    // ===== ส่วนที่ 5: เอกสารหลักฐานประกอบฎีกา (PDPA Private Docs) =====
    var docItems = [];
    if (req.doc_idcard_id) docItems.push({ label: '1. สำเนาบัตรประจำตัวประชาชน', id: req.doc_idcard_id });
    if (req.doc_house_reg_id) docItems.push({ label: '2. สำเนาทะเบียนบ้าน', id: req.doc_house_reg_id });
    if (req.doc_bankbook_id) docItems.push({ label: '3. สำเนาหน้าสมุดบัญชีธนาคาร', id: req.doc_bankbook_id });
    if (req.doc_extra_id) docItems.push({ label: '4. เอกสารประกอบเพิ่มเติม (หนังสือรับรอง/สัญญาเช่า/ใบรับรองแพทย์)', id: req.doc_extra_id });

    if (docItems.length > 0) {
      docItems.forEach(function(item, idx) {
        if (idx % 2 === 0) {
          body.appendPageBreak();
          styleParagraph_(body.appendParagraph('ส่วนที่ 5 : เอกสารหลักฐานประกอบฎีกาเบิกจ่าย (PDPA Private) — ' + req.request_code), 15, true, DocumentApp.HorizontalAlignment.CENTER, 4);
        }
        styleParagraph_(body.appendParagraph(item.label), 14, true, DocumentApp.HorizontalAlignment.LEFT, 2);
        var pImg = body.appendParagraph('');
        pImg.setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingAfter(2);
        try {
          var blob = DriveApp.getFileById(item.id).getBlob();
          var img = pImg.appendInlineImage(blob);
          var scale = Math.min(350 / img.getWidth(), 210 / img.getHeight(), 1);
          img.setWidth(Math.round(img.getWidth() * scale)).setHeight(Math.round(img.getHeight() * scale));
        } catch (e) {
          pImg.setText('[ไม่สามารถดึงภาพเอกสารจากโฟลเดอร์ลับได้]');
        }
        styleParagraph_(body.appendParagraph('สำเนาถูกต้อง'), 13, true, DocumentApp.HorizontalAlignment.CENTER, 2);
        var dsTbl = body.appendTable([[
          'ลงชื่อ ............................... เจ้าของเอกสาร\n(' + req.applicant_name + ')',
          'ลงชื่อ ............................... เจ้าหน้าที่ผู้ตรวจสอบ\n(' + user.full_name + ')'
        ]]);
        styleTableFonts_(dsTbl, 12, '#FFFFFF');
        alignAllCellParagraphs_(dsTbl.getRow(0).getCell(0), DocumentApp.HorizontalAlignment.CENTER);
        alignAllCellParagraphs_(dsTbl.getRow(0).getCell(1), DocumentApp.HorizontalAlignment.CENTER);
      });
    }

    if (useThai) convertBodyNumeralsToThai_(body);
    doc.saveAndClose();
    var fileName = 'แฟ้มปิดเคส_สตง_' + req.request_code + '.pdf';
    var pdfFile = exportDocToPdfFile_(doc.getId(), fileName, targetFolder, false);
    var pdfBytes = pdfFile.getBlob().getBytes();
    var sizeTooLarge = pdfBytes.length > (8 * 1024 * 1024);
    return {
      ok: true,
      pdfUrl: pdfFile.getUrl(),
      fileName: fileName,
      pdfBase64: sizeTooLarge ? '' : Utilities.base64Encode(pdfBytes),
      sizeTooLargeForInline: sizeTooLarge,
      isPrivate: true
    };
  } catch (err) {
    try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e2) {}
    throw err;
  }
}

// ----------------------------------------------------------------------------
// 11B. GOOGLE SLIDES TEMPLATE ENGINE, OVERRIDE SYSTEM & AUTO-PDF GENERATOR
// ----------------------------------------------------------------------------

function extractSlideIdFromInput_(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  var m = s.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{8,}$/.test(s) ? s : '';
}

function ensureSlideTemplatesSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Slide_Templates');
  if (!sheet) {
    var cols = SHEET_SCHEMAS.Slide_Templates;
    sheet = ss.insertSheet('Slide_Templates');
    sheet.getRange(1, 1, 1, cols.length).setValues([cols]);
    sheet.setFrozenRows(1);
    styleHeaderRow_(sheet, cols.length);
  }
  return sheet;
}

function getSlideTemplatesList_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss || !ss.getSheetByName('Slide_Templates')) return [];
  return getRowsAsObjects_('Slide_Templates').map(function(r) {
    return {
      template_id: String(r.template_id || ''),
      template_name: String(r.template_name || ''),
      slide_id: String(r.slide_id || ''),
      trigger_event: String(r.trigger_event || 'manual'),
      override_doc_type: String(r.override_doc_type || ''),
      is_private: String(r.is_private) === 'true',
      is_active: String(r.is_active) !== 'false',
      notes: String(r.notes || ''),
      created_at: String(r.created_at || '')
    };
  });
}

function hasActiveAutoSlideOnSubmit_(settings) {
  if (settings && settings.auto_slide_pdf_on_submit === 'false') return false;
  var list = getSlideTemplatesList_().filter(function(t) {
    return t.is_active && t.slide_id && t.trigger_event === 'on_submit';
  });
  if (list.length > 0) return true;
  return !!(settings && String(settings.slide_tpl_req_receipt || '').trim());
}

function findOverrideSlideTemplate_(docType, settings) {
  if (!docType) return null;
  // 1) ค้นหาจากคลัง Slide_Templates ที่เปิดใช้งานและตั้ง override_doc_type ตรงกัน
  var list = getSlideTemplatesList_();
  for (var i = 0; i < list.length; i++) {
    if (list[i].is_active && list[i].slide_id && list[i].override_doc_type === docType) {
      return list[i];
    }
  }
  // 2) ค้นหาจากค่า Settings ช่อง Override ในแท็บตั้งค่า
  var mapKey = {
    urgent: { key: 'slide_tpl_urgent', label: 'รายงานเหตุด่วนสาธารณภัย (Slides)' },
    fact: { key: 'slide_tpl_fact', label: 'แบบสอบข้อเท็จจริงผู้ประสบภัย (Slides)' },
    posting: { key: 'slide_tpl_posting', label: 'ประกาศรายชื่อ 15 วัน (Slides)' },
    receipt: { key: 'slide_tpl_receipt', label: 'ใบสำคัญรับเงิน (Slides)' },
    cert: { key: 'slide_tpl_cert', label: 'หนังสือรับรองผู้ประสบภัย (Slides)' },
    req_receipt_qr: { key: 'slide_tpl_req_receipt', label: 'ใบรับคำร้อง / ใบนัดสำรวจ (Slides)' }
  }[docType];
  if (mapKey && settings && String(settings[mapKey.key] || '').trim()) {
    var sid = extractSlideIdFromInput_(settings[mapKey.key]);
    if (sid) {
      return {
        template_id: 'SET_' + docType.toUpperCase(),
        template_name: mapKey.label,
        slide_id: sid,
        override_doc_type: docType,
        is_private: false,
        is_active: true
      };
    }
  }
  return null;
}

function toThaiDigitsSafeUrl_(str) {
  var thaiDigits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return String(str !== undefined && str !== null ? str : '').replace(/(https?:\/\/\S+)|([0-9])/g, function(m, url, digit) {
    return url ? url : thaiDigits[Number(digit)];
  });
}

function convertSlidesNumeralsToThai_(presentation) {
  var slides = presentation.getSlides();
  slides.forEach(function(slide) {
    slide.getPageElements().forEach(function(el) {
      try {
        var elType = el.getPageElementType();
        if (elType === SlidesApp.PageElementType.SHAPE) {
          var tr = el.asShape().getText();
          var raw = tr.asString();
          if (/[0-9]/.test(raw)) {
            var converted = toThaiDigitsSafeUrl_(raw).replace(/\n$/, '');
            tr.setText(converted);
          }
        } else if (elType === SlidesApp.PageElementType.TABLE) {
          var tbl = el.asTable();
          for (var r = 0; r < tbl.getNumRows(); r++) {
            var row = tbl.getRow(r);
            for (var c = 0; c < row.getNumCells(); c++) {
              var ctr = row.getCell(c).getText();
              var craw = ctr.asString();
              if (/[0-9]/.test(craw)) {
                ctr.setText(toThaiDigitsSafeUrl_(craw).replace(/\n$/, ''));
              }
            }
          }
        }
      } catch (e) {}
    });
  });
}

function replaceSlideImagePlaceholders_(presentation, imageBlobsMap) {
  var map = imageBlobsMap || {};
  var slides = presentation.getSlides();
  slides.forEach(function(slide) {
    // คัดลอกรายการก่อนวนลูปเพราะ replaceWithImage จะเปลี่ยน element ในหน้าสไลด์
    var elements = slide.getPageElements();
    for (var i = 0; i < elements.length; i++) {
      try {
        var el = elements[i];
        if (el.getPageElementType() !== SlidesApp.PageElementType.SHAPE) continue;
        var shape = el.asShape();
        var key = String(shape.getText().asString() || '').trim();
        if (!key || !map.hasOwnProperty(key)) continue;
        var blob = map[key];
        if (blob) {
          // ใช้ crop = false เพื่อคงสัดส่วนภาพเต็มใบไม่ตัดขอบ (สำคัญมากสำหรับ QR Code และเอกสาร)
          shape.replaceWithImage(blob, false);
        } else {
          shape.getText().setText('');
        }
      } catch (e) {}
    }
  });
}

function seedSlideTemplatesIfNeeded_() {
  ensureSlideTemplatesSheet_();
  var list = getSlideTemplatesList_();
  var exists = list.some(function(t) {
    return t.template_id === 'SLD_OFFICIAL_5P' || t.slide_id === DEFAULT_OFFICIAL_SLIDE_ID;
  });
  if (!exists) {
    appendObjectToSheet_('Slide_Templates', {
      template_id: 'SLD_OFFICIAL_5P',
      template_name: 'แบบคำร้องและแบบสอบข้อเท็จจริงผู้ประสบภัย (5 หน้า อบต.)',
      slide_id: DEFAULT_OFFICIAL_SLIDE_ID,
      trigger_event: 'on_submit',
      override_doc_type: '',
      is_private: 'false',
      is_active: 'true',
      notes: 'แม่แบบ Google Slides 5 หน้าหลัก (สร้าง PDF อัตโนมัติทันทีเมื่อประชาชนยื่นคำร้อง)',
      created_at: nowIso_()
    });
  }
}

function registerOfficial5PageSlideTemplate(token) {
  requireRole_(token, ['admin']);
  ensureSlideTemplatesSheet_();
  var list = getSlideTemplatesList_();
  var existing = list.filter(function(t) {
    return t.template_id === 'SLD_OFFICIAL_5P' || t.slide_id === DEFAULT_OFFICIAL_SLIDE_ID;
  })[0];
  var rowObj = {
    template_id: existing ? existing.template_id : 'SLD_OFFICIAL_5P',
    template_name: 'แบบคำร้องและแบบสอบข้อเท็จจริงผู้ประสบภัย (5 หน้า อบต.)',
    slide_id: DEFAULT_OFFICIAL_SLIDE_ID,
    trigger_event: 'on_submit',
    override_doc_type: existing ? existing.override_doc_type : '',
    is_private: 'false',
    is_active: 'true',
    notes: 'แม่แบบ Google Slides 5 หน้าหลัก (สร้าง PDF อัตโนมัติทันทีเมื่อประชาชนยื่นคำร้อง)',
    created_at: existing ? existing.created_at : nowIso_()
  };
  if (existing) updateObjectInSheet_('Slide_Templates', 'template_id', existing.template_id, rowObj);
  else appendObjectToSheet_('Slide_Templates', rowObj);
  setSettingValue_('auto_slide_pdf_on_submit', 'true');
  return {
    ok: true,
    message: 'ผูกแม่แบบ 5 หน้าหลัก (' + DEFAULT_OFFICIAL_SLIDE_ID + ') พร้อมสร้าง PDF อัตโนมัติตอนยื่นคำร้องเรียบร้อยแล้ว',
    slideTemplates: getSlideTemplatesList_()
  };
}

function splitThaiFullName_(fullName) {
  var s = String(fullName || '').trim();
  if (!s) return { prefix: '', firstName: '', lastName: '' };
  var prefixes = ['นางสาว', 'เด็กชาย', 'เด็กหญิง', 'ด.ช.', 'ด.ญ.', 'น.ส.', 'นาย', 'นาง', 'ว่าที่ ร.ต.', 'จ.ส.อ.', 'ร.ต.อ.'];
  var prefix = '';
  for (var i = 0; i < prefixes.length; i++) {
    if (s.indexOf(prefixes[i]) === 0) {
      prefix = prefixes[i];
      s = s.slice(prefix.length).trim();
      break;
    }
  }
  var parts = s.split(/\s+/);
  var firstName = parts[0] || '';
  var lastName = parts.slice(1).join(' ');
  return { prefix: prefix, firstName: firstName, lastName: lastName };
}

function extractMooNumber_(village, explicitMoo) {
  var em = String(explicitMoo || '').trim();
  if (em) return em.replace(/[^\d]/g, '') || em;
  var m = String(village || '').match(/หมู่(?:ที่)?\s*(\d+)/);
  return m ? m[1] : '';
}

function buildRequestSlidePlaceholders_(req, members, settings, extraOpts) {
  var opts = extraOpts || {};
  var useThai = settings.use_thai_numerals !== 'false';
  var fmt = function(v) { return fmtPdfText_(v, useThai); };
  var fmtAmt = function(v) {
    var n = Number(v) || 0;
    return n > 0 ? fmt(formatMoney_(n)) : '';
  };
  var fmtNum = function(v) {
    var n = Number(v) || 0;
    return n > 0 ? fmt(n) : '';
  };
  var nidDisplay = opts.isPublicMasked ? maskNationalId_(req.national_id) : (req.national_id || '-');
  var team = req.committee_team || {};
  var ex = (req.form_extra && typeof req.form_extra === 'object') ? req.form_extra : parseJsonSafe_(req.form_extra_json, {});
  var sp = splitThaiFullName_(req.applicant_name);
  var prefix = ex.prefix !== undefined && ex.prefix !== '' ? String(ex.prefix) : sp.prefix;
  var firstName = ex.first_name !== undefined && ex.first_name !== '' ? String(ex.first_name) : sp.firstName;
  var lastName = ex.last_name !== undefined && ex.last_name !== '' ? String(ex.last_name) : sp.lastName;
  var mooNum = extractMooNumber_(req.village, ex.moo);

  var defSubdistrict = String(settings.org_name || '').replace(/^องค์การบริหารส่วนตำบล|^อบต\.|^เทศบาลตำบล/, '').trim();
  var defDistrict = String(settings.district_name || '').replace(/^อำเภอ|^อ\./, '').trim();
  var defProvince = String(settings.province_name || '').replace(/^จังหวัด|^จ\./, '').trim();
  var houseNo = String(ex.house_no || req.address || '').trim();
  var subdistrict = String(ex.subdistrict || defSubdistrict).trim();
  var district = String(ex.district || defDistrict).trim();
  var province = String(ex.province || defProvince).trim();

  var idSame = ex.id_addr_same !== false;
  var contactSame = ex.contact_addr_same !== false;
  var reqInfName = String(req.informant_name || '').trim();
  var reqAppName = String(req.applicant_name || '').trim();
  var infSame = ex.informant_same !== false && (!reqInfName || reqInfName === reqAppName);
  var infNid = infSame ? nidDisplay : (opts.isPublicMasked ? maskNationalId_(ex.informant_national_id || '') : String(ex.informant_national_id || ''));

  var postStart = req.posting_start_date || todayDateStr_();
  var postEnd = req.posting_end_date || addCalendarDaysStr_(postStart, 15);
  var slaHint = req.track_type === 'ฉุกเฉิน'
    ? 'เส้นทางฉุกเฉิน: สำรวจภายใน 24 ชม. · ช่วยเหลือเบื้องต้นภายใน 2 วันทำการ'
    : 'เส้นทางเยียวยา: สำรวจ 3 วันทำการ · คณะกรรมการพิจารณา 7 วันทำการ · ปิดประกาศ 15 วัน';

  var memArr = Array.isArray(members) ? members : [];
  var familySizeVal = Math.max(Number(req.household_count) || 1, memArr.length || 1);

  // Ownership 5.1-5.5 matching Slide 2
  var ownCode = String(ex.ownership_code || '');
  if (!ownCode) {
    if (req.house_ownership === 'เจ้าของบ้าน' || req.house_ownership === 'บ้าน/ที่ดินของตนเอง') ownCode = '5.1';
    else if (req.house_ownership === 'บ้านของตนเองที่ดินเช่า') ownCode = '5.2';
    else if (req.house_ownership === 'ผู้เช่า' || req.house_ownership === 'บ้านเช่า') ownCode = '5.3';
    else if (req.house_ownership === 'ผู้อาศัย') ownCode = '5.4';
    else if (req.house_ownership === 'อื่นๆ') ownCode = '5.5';
  }

  // Item 9 (Slide 3 & Slide 4) detailed breakdown with 3 money columns
  var d9 = (ex.d9 && typeof ex.d9 === 'object') ? ex.d9 : {};
  var d9RepTotal = 0, d9StaffTotal = 0, d9ProvTotal = 0;
  ['1', '2', '3', '4', '5', '6', '7', '9'].forEach(function(k) {
    d9RepTotal += Number(d9['r' + k + '_rep']) || 0;
    d9StaffTotal += Number(d9['r' + k + '_staff']) || 0;
    d9ProvTotal += Number(d9['r' + k + '_prov']) || 0;
  });
  if (d9RepTotal === 0) d9RepTotal = Number(req.estimated_damage) || 0;
  if (d9StaffTotal === 0 && Number(req.approved_amount) > 0) d9StaffTotal = Number(req.approved_amount) || 0;

  var isHouseNoMissing = ex.house_no_status === 'บ้านไม่มีเลขที่';
  var dmgLevelStr = String(req.damage_level || '');
  var d9_2_mode = String(d9.r2_mode || (dmgLevelStr.indexOf('ทั้งหลัง') !== -1 ? 'ทั้งหลัง' : (dmgLevelStr ? 'บางส่วน' : '')));

  var map = {
    // === ตัวแปรตรงตามแม่แบบ Slides 5 หน้า (1B7ZJZuYpfGvECXOAnlu4kCTuEToxkkIk7rzsY5Kcq1E) ===
    '{{Prefix}}': prefix,
    '{{First_Name}}': firstName,
    '{{Last_Name}}': lastName,
    '{{Moo}}': fmt(mooNum),
    '{{FamilySize}}': fmt(familySizeVal),

    // === หน่วยงาน & วันที่ ===
    '{{org_name}}': settings.org_name || '',
    '{{district_name}}': settings.district_name || '',
    '{{province_name}}': settings.province_name || '',
    '{{org_full}}': [settings.org_name, settings.district_name, settings.province_name].filter(Boolean).join(' '),
    '{{doc_no}}': fmt((settings.official_doc_prefix || '') + req.request_code),
    '{{mayor_name}}': settings.mayor_name || '....................................',
    '{{mayor_position}}': settings.mayor_position || 'นายกองค์กรปกครองส่วนท้องถิ่น',
    '{{today_full}}': fmt(formatThaiDateFull_(new Date())),
    '{{today_short}}': fmt(formatThaiDateShort_(new Date(), false)),
    '{{submit_date_full}}': fmt(formatThaiDateFull_(req.created_at || new Date())),
    '{{received_date}}': fmt(formatThaiDateFull_(req.created_at || new Date())),

    // === ข้อมูลคำร้อง & ผู้ยื่น (หน้า 1 & 2) ===
    '{{request_code}}': fmt(req.request_code),
    '{{fiscal_year}}': fmt(req.fiscal_year),
    '{{help_type}}': req.help_type || '-',
    '{{track_type}}': req.track_type || '-',
    '{{status}}': req.status || '-',
    '{{created_at}}': fmt(req.created_at_th || formatThaiDateShort_(req.created_at, true)),
    '{{applicant_name}}': req.applicant_name || '-',
    '{{national_id}}': fmt(nidDisplay),
    '{{national_id_masked}}': fmt(maskNationalId_(req.national_id)),
    '{{age}}': ex.age ? fmt(ex.age) : '',
    '{{occupation}}': String(ex.occupation || ''),
    '{{phone}}': fmt(req.phone || '-'),
    '{{address}}': fmt(req.address || '-'),
    '{{house_no}}': fmt(houseNo),
    '{{road}}': String(ex.road || '-'),
    '{{subdistrict}}': subdistrict,
    '{{district}}': district,
    '{{province}}': province,
    '{{village}}': fmt(req.village || '-'),
    '{{full_address}}': fmt([req.address, req.village, settings.district_name, settings.province_name].filter(Boolean).join(' ')),
    '{{household_count}}': fmt(familySizeVal),
    '{{house_ownership}}': req.house_ownership || '-',
    '{{house_floors}}': fmt(req.house_floors || '-'),
    '{{house_wall_type}}': req.house_wall_type || '-',
    '{{house_roof_type}}': req.house_roof_type || '-',
    '{{house_other_desc}}': String(ex.house_other_desc || ''),
    '{{house_structure}}': fmt((req.house_floors || '-') + ' / ตัวบ้าน: ' + (req.house_wall_type || '-') + ' / หลังคา: ' + (req.house_roof_type || '-')),
    '{{damage_level}}': req.damage_level || '-',
    '{{vulnerable_groups}}': req.vulnerable_groups || 'ไม่มี',
    '{{gps_coords}}': fmt(req.gps_coords || '-'),

    // === วันเวลาเกิดภัย & สิ้นสุดภัย (หน้า 1) ===
    '{{incident_date}}': fmt(req.incident_date_th || formatThaiDateShort_(req.incident_date, false)),
    '{{incident_date_full}}': fmt(formatThaiDateFull_(req.incident_date)),
    '{{incident_time}}': fmt(ex.incident_time || ''),
    '{{incident_end_date_full}}': ex.incident_end_date ? fmt(formatThaiDateFull_(ex.incident_end_date)) : '',
    '{{incident_end_time}}': fmt(ex.incident_end_time || ''),
    '{{incident_detail}}': fmt(req.incident_detail || '-'),
    '{{requested_support}}': fmt(req.requested_support || '-'),
    '{{damage_detail}}': fmt(req.damage_detail || req.incident_detail || '-'),
    '{{survey_result}}': fmt(req.survey_result || '-'),

    // === กรณีขอรับความช่วยเหลือ 4 ด้าน (หน้า 1 — ใช้ ✓ บนกล่องที่พิมพ์ไว้บนพื้นหลัง) ===
    '{{chk_death_case}}': ex.case_death ? '✓' : '',
    '{{deceased_name}}': String(ex.deceased_name || ''),
    '{{deceased_status}}': String(ex.deceased_status || ''),
    '{{deceased_relation}}': String(ex.deceased_relation || ''),
    '{{chk_house_case}}': ex.case_house ? '✓' : '',
    '{{house_damage_desc}}': fmt(ex.house_damage_desc || req.damage_detail || req.incident_detail || ''),
    '{{chk_asset_case}}': ex.case_asset ? '✓' : '',
    '{{asset_damage_desc}}': fmt(ex.asset_damage_desc || ''),
    '{{chk_agri_case}}': ex.case_agri ? '✓' : '',
    '{{chk_agri_crop}}': ex.agri_crop ? '✓' : '',
    '{{crop_rice_rai}}': fmtNum(ex.crop_rice_rai),
    '{{crop_field_rai}}': fmtNum(ex.crop_field_rai),
    '{{crop_tree_rai}}': fmtNum(ex.crop_tree_rai),
    '{{crop_other_name}}': String(ex.crop_other_name || ''),
    '{{crop_other_rai}}': fmtNum(ex.crop_other_rai),
    '{{chk_agri_fish}}': ex.agri_fish ? '✓' : '',
    '{{fish_pond_qty}}': fmtNum(ex.fish_pond_qty),
    '{{shrimp_pond_qty}}': fmtNum(ex.shrimp_pond_qty),
    '{{fish_other_name}}': String(ex.fish_other_name || ''),
    '{{fish_other_qty}}': fmtNum(ex.fish_other_qty),
    '{{chk_agri_live}}': ex.agri_live ? '✓' : '',
    '{{live_cattle_qty}}': fmtNum(ex.live_cattle_qty),
    '{{live_pig_qty}}': fmtNum(ex.live_pig_qty),
    '{{live_poultry_qty}}': fmtNum(ex.live_poultry_qty),
    '{{live_other_name}}': String(ex.live_other_name || ''),
    '{{live_other_qty}}': fmtNum(ex.live_other_qty),

    // === ผู้แจ้ง & ที่อยู่ 3 ชุด & กรรมสิทธิ์ 5.1–5.5 (หน้า 2) ===
    '{{informant_name}}': String(infSame ? req.applicant_name : (ex.informant_name || req.informant_name || req.applicant_name)),
    '{{informant_national_id}}': fmt(infNid),
    '{{informant_house_no}}': fmt(infSame ? houseNo : String(ex.informant_house_no || '')),
    '{{informant_moo}}': fmt(infSame ? mooNum : String(ex.informant_moo || '')),
    '{{informant_subdistrict}}': String(infSame ? subdistrict : (ex.informant_subdistrict || '')),
    '{{informant_district}}': String(infSame ? district : (ex.informant_district || '')),
    '{{informant_province}}': String(infSame ? province : (ex.informant_province || '')),
    '{{informant_phone}}': fmt(infSame ? (req.phone || '') : String(ex.informant_phone || '')),
    '{{informant_relation}}': String(infSame ? 'เจ้าบ้าน' : (ex.informant_relation || req.informant_relation || '')),

    '{{id_house_no}}': fmt(idSame ? houseNo : String(ex.id_house_no || '')),
    '{{id_moo}}': fmt(idSame ? mooNum : String(ex.id_moo || '')),
    '{{id_subdistrict}}': String(idSame ? subdistrict : (ex.id_subdistrict || '')),
    '{{id_district}}': String(idSame ? district : (ex.id_district || '')),
    '{{id_province}}': String(idSame ? province : (ex.id_province || '')),
    '{{id_phone}}': fmt(idSame ? (req.phone || '') : String(ex.id_phone || '')),

    '{{chk_has_house_no}}': !isHouseNoMissing ? '✓' : '',
    '{{chk_no_house_no}}': isHouseNoMissing ? '✓' : '',

    '{{contact_moo}}': fmt(contactSame ? mooNum : String(ex.contact_moo || '')),
    '{{contact_subdistrict}}': String(contactSame ? subdistrict : (ex.contact_subdistrict || '')),
    '{{contact_district}}': String(contactSame ? district : (ex.contact_district || '')),
    '{{contact_province}}': String(contactSame ? province : (ex.contact_province || '')),
    '{{contact_phone}}': fmt(contactSame ? (req.phone || '') : String(ex.contact_phone || '')),

    '{{chk_own_51}}': ownCode === '5.1' ? '✓' : '',
    '{{chk_own_52}}': ownCode === '5.2' ? '✓' : '',
    '{{chk_own_53}}': ownCode === '5.3' ? '✓' : '',
    '{{chk_own_54}}': ownCode === '5.4' ? '✓' : '',
    '{{chk_own_55}}': ownCode === '5.5' ? '✓' : '',
    '{{rent_per_month}}': fmtAmt(ex.rent_per_month),
    '{{landlord_name}}': String(ex.landlord_name || ''),
    '{{house_owner_name}}': String(ex.house_owner_name || ''),
    '{{landlord_name_54}}': String(ex.landlord_name_54 || ''),
    '{{ownership_other_text}}': String(ex.ownership_other_text || ''),

    // === ข้อ 9 ความเดือดร้อนเสียหายและการพิจารณาช่วยเหลือ (หน้า 3–4) ===
    '{{d9_1_desc}}': fmt(d9.r1_desc || ''),
    '{{d9_1_rep}}': fmtAmt(d9.r1_rep),
    '{{d9_1_staff}}': fmtAmt(d9.r1_staff),
    '{{d9_1_prov}}': fmtAmt(d9.r1_prov),

    '{{chk_d9_2_part}}': d9_2_mode === 'บางส่วน' ? '✓' : '',
    '{{chk_d9_2_all}}': d9_2_mode === 'ทั้งหลัง' ? '✓' : '',
    '{{d9_2_item1}}': fmt(d9.r2_item1 || ''), '{{d9_2_amt1}}': fmtAmt(d9.r2_amt1),
    '{{d9_2_item2}}': fmt(d9.r2_item2 || ''), '{{d9_2_amt2}}': fmtAmt(d9.r2_amt2),
    '{{d9_2_item3}}': fmt(d9.r2_item3 || ''), '{{d9_2_amt3}}': fmtAmt(d9.r2_amt3),
    '{{d9_2_rep}}': fmtAmt(d9.r2_rep), '{{d9_2_staff}}': fmtAmt(d9.r2_staff), '{{d9_2_prov}}': fmtAmt(d9.r2_prov),

    '{{chk_d9_3_part}}': d9.r3_mode === 'บางส่วน' ? '✓' : '',
    '{{chk_d9_3_all}}': d9.r3_mode === 'ทั้งหลัง' ? '✓' : '',
    '{{d9_3_item1}}': fmt(d9.r3_item1 || ''), '{{d9_3_amt1}}': fmtAmt(d9.r3_amt1),
    '{{d9_3_item2}}': fmt(d9.r3_item2 || ''), '{{d9_3_amt2}}': fmtAmt(d9.r3_amt2),
    '{{d9_3_item3}}': fmt(d9.r3_item3 || ''), '{{d9_3_amt3}}': fmtAmt(d9.r3_amt3),
    '{{d9_3_rep}}': fmtAmt(d9.r3_rep), '{{d9_3_staff}}': fmtAmt(d9.r3_staff), '{{d9_3_prov}}': fmtAmt(d9.r3_prov),

    '{{chk_d9_4_all}}': Number(d9.r4_all_qty) > 0 ? '✓' : '',
    '{{d9_4_all_qty}}': fmtNum(d9.r4_all_qty),
    '{{chk_d9_4_part}}': Number(d9.r4_part_qty) > 0 ? '✓' : '',
    '{{d9_4_part_qty}}': fmtNum(d9.r4_part_qty),
    '{{d9_4_rep}}': fmtAmt(d9.r4_rep), '{{d9_4_staff}}': fmtAmt(d9.r4_staff), '{{d9_4_prov}}': fmtAmt(d9.r4_prov),

    '{{d9_5_item1}}': fmt(d9.r5_item1 || ''), '{{d9_5_amt1}}': fmtAmt(d9.r5_amt1),
    '{{d9_5_item2}}': fmt(d9.r5_item2 || ''), '{{d9_5_amt2}}': fmtAmt(d9.r5_amt2),
    '{{d9_5_item3}}': fmt(d9.r5_item3 || ''), '{{d9_5_amt3}}': fmtAmt(d9.r5_amt3),
    '{{d9_5_rep}}': fmtAmt(d9.r5_rep), '{{d9_5_staff}}': fmtAmt(d9.r5_staff), '{{d9_5_prov}}': fmtAmt(d9.r5_prov),

    '{{d9_6_injured_qty}}': fmtNum(d9.r6_injured_qty),
    '{{chk_d9_6_hosp}}': Number(d9.r6_hosp_qty) > 0 || Number(d9.r6_hosp_days) > 0 ? '✓' : '',
    '{{d9_6_hosp_days}}': fmtNum(d9.r6_hosp_days),
    '{{d9_6_hosp_qty}}': fmtNum(d9.r6_hosp_qty),
    '{{chk_d9_6_dis}}': Number(d9.r6_disabled_qty) > 0 ? '✓' : '',
    '{{d9_6_disabled_qty}}': fmtNum(d9.r6_disabled_qty),
    '{{d9_6_rep}}': fmtAmt(d9.r6_rep), '{{d9_6_staff}}': fmtAmt(d9.r6_staff), '{{d9_6_prov}}': fmtAmt(d9.r6_prov),

    '{{chk_d9_7_head}}': Number(d9.r7_head_qty) > 0 ? '✓' : '',
    '{{d9_7_head_qty}}': fmtNum(d9.r7_head_qty),
    '{{chk_d9_7_mem}}': Number(d9.r7_member_qty) > 0 ? '✓' : '',
    '{{d9_7_member_qty}}': fmtNum(d9.r7_member_qty),
    '{{d9_7_rep}}': fmtAmt(d9.r7_rep), '{{d9_7_staff}}': fmtAmt(d9.r7_staff), '{{d9_7_prov}}': fmtAmt(d9.r7_prov),

    '{{d9_9_desc}}': fmt(d9.r9_desc || ''),
    '{{d9_9_rep}}': fmtAmt(d9.r9_rep), '{{d9_9_staff}}': fmtAmt(d9.r9_staff), '{{d9_9_prov}}': fmtAmt(d9.r9_prov),

    '{{d9_total_rep}}': fmtAmt(d9RepTotal),
    '{{d9_total_staff}}': fmtAmt(d9StaffTotal),
    '{{d9_total_prov}}': fmtAmt(d9ProvTotal),
    '{{additional_note}}': fmt(ex.additional_note || req.survey_result || ''),

    // === หน้า 5 (คำรับรองคณะอนุกรรมการ) & การเงิน ===
    '{{initial_relief_amount}}': fmtAmt(ex.initial_relief_amount),
    '{{village_council_member}}': String(ex.village_council_member || ''),
    '{{estimated_damage}}': fmt(formatMoney_(req.estimated_damage)),
    '{{estimated_damage_text}}': toThaiBahtText_(req.estimated_damage),
    '{{approved_amount}}': fmt(formatMoney_(req.approved_amount)),
    '{{approved_amount_text}}': toThaiBahtText_(req.approved_amount),
    '{{approved_items}}': fmt(req.approved_items || '-'),
    '{{committee_remark}}': fmt(req.committee_remark || '-'),
    '{{bank_name}}': req.bank_name || '-',
    '{{bank_account_name}}': req.bank_account_name || req.applicant_name || '-',
    '{{bank_account_no}}': fmt(req.bank_account_no || '-'),

    '{{posting_start}}': fmt(formatThaiDateFull_(postStart)),
    '{{posting_end}}': fmt(formatThaiDateFull_(postEnd)),
    '{{paid_date}}': req.paid_date ? fmt(formatThaiDateFull_(req.paid_date)) : '-',
    '{{sla_hint}}': fmt(slaHint),
    '{{appointment_note}}': fmt(opts.appointmentNote || 'เจ้าหน้าที่จะติดต่อประสานงานล่วงหน้าตามเบอร์โทรศัพท์ที่ท่านแจ้งไว้'),
    '{{purpose}}': fmt(opts.purposeText || 'เพื่อนำไปประกอบการขอรับความช่วยเหลือ ผ่อนผันหนี้สิน หรือใช้สิทธิประโยชน์ตามกฎหมายต่อหน่วยงานที่เกี่ยวข้อง'),
    '{{officer_name}}': opts.officerName || 'ระบบรับคำร้องออนไลน์ 24 ชม.',
    '{{officer_position}}': opts.officerPosition || 'นักป้องกันและบรรเทาสาธารณภัย',
    '{{certifier_name}}': team.certifier_name || '....................................',
    '{{certifier_position}}': team.certifier_position || 'ผู้ใหญ่บ้าน/กำนัน',
    '{{surveyor_name}}': req.surveyor_name || team.member1_name || '....................................',
    '{{surveyor_position}}': team.member1_position || 'นักป้องกันและบรรเทาสาธารณภัย',

    // ช่องติ๊กถูกมาตรฐานทั่วไป (☑ / ☐)
    '{{chk_owner}}': req.house_ownership === 'เจ้าของบ้าน' ? '☑' : '☐',
    '{{chk_resident}}': req.house_ownership === 'ผู้อาศัย' ? '☑' : '☐',
    '{{chk_renter}}': req.house_ownership === 'ผู้เช่า' ? '☑' : '☐',
    '{{chk_other}}': req.house_ownership === 'อื่นๆ' ? '☑' : '☐',
    '{{chk_urgent}}': req.track_type === 'ฉุกเฉิน' ? '☑' : '☐',
    '{{chk_relief}}': req.track_type !== 'ฉุกเฉิน' ? '☑' : '☐',
    '{{chk_idcard}}': req.has_idcard ? '☑' : '☐',
    '{{chk_house_reg}}': req.has_house_reg ? '☑' : '☐',
    '{{chk_bankbook}}': req.has_bankbook ? '☑' : '☐',
    '{{docs_checklist}}': (req.has_idcard ? '☑' : '☐') + ' บัตรประชาชน   ' + (req.has_house_reg ? '☑' : '☐') + ' ทะเบียนบ้าน   ' + (req.has_bankbook ? '☑' : '☐') + ' สมุดบัญชีธนาคาร'
  };

  // สมาชิกครัวเรือนครบ 10 แถวตามหน้า 3 (m1_* ถึง m10_*)
  var memLines = [];
  for (var i = 0; i < 10; i++) {
    var m = memArr[i];
    var idx = i + 1;
    var injStr = m ? String(m.injury_status || 'ปกติ') : '';
    map['{{m' + idx + '_name}}'] = m ? (m.full_name || '-') : '';
    map['{{m' + idx + '_age}}'] = m && m.age !== '' && m.age !== null && m.age !== undefined ? fmt(m.age) : '';
    map['{{m' + idx + '_relation}}'] = m ? (m.relation || '-') : '';
    map['{{m' + idx + '_occupation}}'] = m ? (m.occupation || '-') : '';
    map['{{m' + idx + '_education}}'] = m ? (m.education || '') : '';
    map['{{m' + idx + '_income}}'] = m && Number(m.monthly_income) > 0 ? fmt(formatMoney_(m.monthly_income)) : (m ? fmt(0) : '');
    map['{{m' + idx + '_dead}}'] = injStr === 'เสียชีวิต' ? '✓' : '';
    map['{{m' + idx + '_injured}}'] = injStr === 'บาดเจ็บ' ? '✓' : '';
    map['{{m' + idx + '_status}}'] = injStr;
    map['{{m' + idx + '_remark}}'] = m ? (m.remark || '') : '';
    if (m) memLines.push(fmt(idx) + '. ' + m.full_name + ' (' + (m.relation || '-') + ', อายุ ' + fmt(m.age || '-') + ')');
  }
  map['{{members_summary}}'] = memLines.length > 0 ? memLines.join('\n') : ('๑. ' + req.applicant_name + ' (เจ้าบ้าน)');

  // หมวดความเสียหาย 9 หมวด ปภ. (dmg1_* ถึง dmg9_*)
  var dMap = {};
  (req.damage_items || []).forEach(function(d) { dMap[d.key] = d; });
  DDPM_DAMAGE_CATEGORIES.forEach(function(cat, idx) {
    var d = dMap[cat.key] || { reported: 0, initial: 0, committee: 0 };
    var n = idx + 1;
    map['{{dmg' + n + '_reported}}'] = fmt(formatMoney_(d.reported));
    map['{{dmg' + n + '_initial}}'] = fmt(formatMoney_(d.initial));
    map['{{dmg' + n + '_committee}}'] = fmt(formatMoney_(d.committee));
  });

  return map;
}

function buildUrgentSlidePlaceholders_(rep, settings) {
  var useThai = settings.use_thai_numerals !== 'false';
  var fmt = function(v) { return fmtPdfText_(v, useThai); };
  return {
    '{{org_name}}': settings.org_name || '',
    '{{district_name}}': settings.district_name || '',
    '{{province_name}}': settings.province_name || '',
    '{{org_full}}': [settings.org_name, settings.district_name, settings.province_name].filter(Boolean).join(' '),
    '{{doc_no}}': fmt((settings.official_doc_prefix || '') + rep.report_code),
    '{{report_code}}': fmt(rep.report_code),
    '{{report_date_full}}': fmt(formatThaiDateFull_(rep.created_at || new Date())),
    '{{disaster_type}}': rep.disaster_type || '-',
    '{{severity}}': rep.severity || '-',
    '{{disaster_status}}': rep.disaster_status || '-',
    '{{incident_date}}': fmt(rep.incident_date_th || '-'),
    '{{incident_end_date}}': fmt(rep.incident_end_date_th || '-'),
    '{{affected_villages}}': fmt(rep.affected_villages || '-'),
    '{{affected_households}}': fmt(rep.affected_households || 0),
    '{{affected_people}}': fmt(rep.affected_people || 0),
    '{{injured_count}}': fmt(rep.injured_count || 0),
    '{{death_count}}': fmt(rep.death_count || 0),
    '{{missing_count}}': fmt(rep.missing_count || 0),
    '{{evacuated_households}}': fmt(rep.evacuated_households || 0),
    '{{evacuated_people}}': fmt(rep.evacuated_people || 0),
    '{{estimated_cost}}': fmt(formatMoney_(rep.estimated_cost)),
    '{{estimated_cost_text}}': toThaiBahtText_(rep.estimated_cost),
    '{{damage_summary}}': fmt(rep.damage_summary || '-'),
    '{{initial_relief}}': fmt(rep.initial_relief || '-'),
    '{{support_request_status}}': rep.support_request_status || '-',
    '{{reporter_name}}': rep.reporter_name || '-',
    '{{mayor_name}}': settings.mayor_name || '....................................',
    '{{mayor_position}}': settings.mayor_position || 'นายกองค์กรปกครองส่วนท้องถิ่น',
    '{{today_full}}': fmt(formatThaiDateFull_(new Date()))
  };
}

function getDriveBlobSafe_(fileId) {
  var fid = String(fileId || '').trim();
  if (!fid) return null;
  try {
    var f = DriveApp.getFileById(fid);
    if (f.isTrashed()) return null;
    return f.getBlob();
  } catch (e) {
    return null;
  }
}

function buildRequestSlideImages_(req, settings, opts) {
  var o = opts || {};
  var map = {
    '{{IMG_LOGO}}': getDriveBlobSafe_(settings.org_logo_file_id),
    '{{IMG_QR}}': o.trackUrl ? fetchQrCodeBlob_(o.trackUrl) : null,
    '{{IMG_PHOTO_1}}': null,
    '{{IMG_PHOTO_2}}': null,
    '{{IMG_PHOTO_3}}': null,
    '{{IMG_PHOTO_4}}': null,
    '{{IMG_DOC_IDCARD}}': null,
    '{{IMG_DOC_HOUSE}}': null,
    '{{IMG_DOC_BANK}}': null,
    '{{IMG_DOC_EXTRA}}': null
  };
  var allPhotos = (req.photo_list || []).concat(req.survey_photo_list || []);
  for (var i = 0; i < 4; i++) {
    if (allPhotos[i]) {
      var fid = extractDriveFileIdFromUrl_(allPhotos[i]);
      if (fid) map['{{IMG_PHOTO_' + (i + 1) + '}}'] = getDriveBlobSafe_(fid);
    }
  }
  // PDPA Protection: อนุญาตแทรกภาพเอกสารประจำตัวเฉพาะเอกสารที่ตั้งค่าเป็น Private เท่านั้น
  if (o.allowSensitiveDocs) {
    map['{{IMG_DOC_IDCARD}}'] = getDriveBlobSafe_(req.doc_idcard_id);
    map['{{IMG_DOC_HOUSE}}'] = getDriveBlobSafe_(req.doc_house_reg_id);
    map['{{IMG_DOC_BANK}}'] = getDriveBlobSafe_(req.doc_bankbook_id);
    map['{{IMG_DOC_EXTRA}}'] = getDriveBlobSafe_(req.doc_extra_id);
  }
  return map;
}

function buildUrgentSlideImages_(rep, settings) {
  var map = {
    '{{IMG_LOGO}}': getDriveBlobSafe_(settings.org_logo_file_id),
    '{{IMG_PHOTO_1}}': null,
    '{{IMG_PHOTO_2}}': null,
    '{{IMG_PHOTO_3}}': null,
    '{{IMG_PHOTO_4}}': null
  };
  var photos = rep.photo_list || [];
  for (var i = 0; i < 4; i++) {
    if (photos[i]) {
      var fid = extractDriveFileIdFromUrl_(photos[i]);
      if (fid) map['{{IMG_PHOTO_' + (i + 1) + '}}'] = getDriveBlobSafe_(fid);
    }
  }
  return map;
}

function renderSlideTemplateToPdfInternal_(opts) {
  var slideId = extractSlideIdFromInput_(opts.slideId);
  if (!slideId) throw new Error('รหัส Google Slides Template ID ไม่ถูกต้อง');

  var tplFile;
  try {
    tplFile = DriveApp.getFileById(slideId);
    if (tplFile.isTrashed()) throw new Error('ไฟล์แม่แบบอยู่ในถังขยะ');
  } catch (e) {
    throw new Error('ไม่สามารถเข้าถึงไฟล์แม่แบบ Google Slides (' + slideId + '): ' + e.message);
  }

  var targetFolder = opts.targetFolder;
  var copyFile = tplFile.makeCopy('TEMP_SLIDE_' + Date.now(), targetFolder);
  try {
    var pres = SlidesApp.openById(copyFile.getId());
    var ph = opts.placeholders || {};
    Object.keys(ph).forEach(function(key) {
      pres.replaceAllText(key, String(ph[key] !== undefined && ph[key] !== null ? ph[key] : ''));
    });

    replaceSlideImagePlaceholders_(pres, opts.imageBlobs || {});
    if (opts.useThai) {
      convertSlidesNumeralsToThai_(pres);
    }

    // สำคัญมาก: ต้อง saveAndClose() ก่อนแปลงเป็น PDF เพื่อให้ข้อมูลที่เติมเข้าไปถูกบันทึกครบ
    pres.saveAndClose();

    var isPrivate = !!opts.isPrivate;
    var fileName = opts.fileName || ('เอกสาร_Slides_' + Date.now() + '.pdf');
    var pdfBlob = DriveApp.getFileById(copyFile.getId()).getAs('application/pdf').setName(fileName);
    var pdfFile = targetFolder.createFile(pdfBlob);
    if (isPrivate) {
      try { pdfFile.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e1) {}
    } else {
      try { pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) {}
    }
    copyFile.setTrashed(true);

    var res = {
      ok: true,
      pdfUrl: pdfFile.getUrl(),
      fileName: fileName,
      isPrivate: isPrivate,
      usedSlideTemplate: true,
      templateName: opts.templateName || tplFile.getName()
    };
    if (isPrivate) {
      var bytes = pdfFile.getBlob().getBytes();
      var tooLarge = bytes.length > (8 * 1024 * 1024);
      res.pdfBase64 = tooLarge ? '' : Utilities.base64Encode(bytes);
      res.sizeTooLargeForInline = tooLarge;
    }
    return res;
  } catch (err) {
    try { copyFile.setTrashed(true); } catch (e3) {}
    throw err;
  }
}

function ensureRequestSlideColumns_() {
  var sheet = getSheet_('Requests');
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return;
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
  var missing = SHEET_SCHEMAS.Requests.filter(function(c) { return headers.indexOf(c) === -1; });
  if (missing.length > 0) {
    sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    styleHeaderRow_(sheet, lastCol + missing.length);
  }
}

function ensureVillagesColumns_() {
  var sheet = getSheet_('Villages');
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return;
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
  var missing = SHEET_SCHEMAS.Villages.filter(function(c) { return headers.indexOf(c) === -1; });
  if (missing.length > 0) {
    sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    styleHeaderRow_(sheet, lastCol + missing.length);
  }
}

function appendSlidePdfHistory_(requestCode, record, setAsAutoUrl) {
  try {
    ensureRequestSlideColumns_();
    var req = getRowsAsObjects_('Requests').filter(function(r) { return String(r.request_code) === String(requestCode); })[0];
    if (!req) return;
    var list = parseJsonSafe_(req.slide_pdfs_json, []);
    if (!Array.isArray(list)) list = [];
    // เก็บล่าสุดไว้บนสุด ไม่เกิน 20 รายการต่อคำร้อง
    list.unshift(record);
    if (list.length > 20) list = list.slice(0, 20);
    var updates = { slide_pdfs_json: JSON.stringify(list) };
    if (setAsAutoUrl && record && record.pdf_url && !record.is_private) {
      updates.auto_pdf_url = record.pdf_url;
    }
    updateObjectInSheet_('Requests', 'request_code', requestCode, updates);
  } catch (e) {}
}

// --- Admin CRUD & Settings สำหรับ Google Slides ---

function saveSlideOverrideSettings(token, payload) {
  requireRole_(token, ['admin']);
  var p = payload || {};
  if (p.hasOwnProperty('auto_slide_pdf_on_submit')) {
    setSettingValue_('auto_slide_pdf_on_submit', p.auto_slide_pdf_on_submit ? 'true' : 'false');
  }
  var overrideKeys = [
    'slide_tpl_urgent', 'slide_tpl_fact', 'slide_tpl_posting',
    'slide_tpl_receipt', 'slide_tpl_cert', 'slide_tpl_req_receipt'
  ];
  overrideKeys.forEach(function(k) {
    if (p.hasOwnProperty(k)) {
      var raw = String(p[k] || '').trim();
      var cleanId = raw ? extractSlideIdFromInput_(raw) : '';
      if (raw && !cleanId) {
        throw new Error('รูปแบบ Google Slides ID/URL ไม่ถูกต้องในช่อง ' + k);
      }
      setSettingValue_(k, cleanId);
    }
  });
  return { ok: true, message: 'บันทึกการตั้งค่า Google Slides Override และการสร้างอัตโนมัติเรียบร้อยแล้ว' };
}

function saveSlideTemplate(token, payload) {
  requireRole_(token, ['admin']);
  ensureSlideTemplatesSheet_();
  var p = payload || {};
  var name = String(p.template_name || '').trim();
  var slideId = extractSlideIdFromInput_(p.slide_id);
  if (!name) return { ok: false, message: 'กรุณาระบุชื่อแบบฟอร์ม Google Slides' };
  if (!slideId) return { ok: false, message: 'กรุณาระบุ Google Slides ID หรือวางลิงก์ URL ของไฟล์ Google Slides ให้ถูกต้อง' };

  var validTriggers = ['on_submit', 'on_survey', 'on_approve', 'on_pay', 'manual'];
  var triggerEv = validTriggers.indexOf(p.trigger_event) !== -1 ? p.trigger_event : 'manual';
  var validOverrides = ['', 'urgent', 'fact', 'posting', 'receipt', 'cert', 'req_receipt_qr'];
  var overrideType = validOverrides.indexOf(p.override_doc_type) !== -1 ? p.override_doc_type : '';

  var tplId = String(p.template_id || '').trim();
  var existing = tplId ? getSlideTemplatesList_().filter(function(t) { return t.template_id === tplId; })[0] : null;
  var rowObj = {
    template_id: existing ? existing.template_id : generateUniqueId_('SLD'),
    template_name: name,
    slide_id: slideId,
    trigger_event: triggerEv,
    override_doc_type: overrideType,
    is_private: p.is_private ? 'true' : 'false',
    is_active: p.is_active === false ? 'false' : 'true',
    notes: String(p.notes || '').trim(),
    created_at: existing ? existing.created_at : nowIso_()
  };

  if (existing) {
    updateObjectInSheet_('Slide_Templates', 'template_id', existing.template_id, rowObj);
  } else {
    appendObjectToSheet_('Slide_Templates', rowObj);
  }
  return {
    ok: true,
    message: existing ? 'อัปเดตแม่แบบ Google Slides เรียบร้อยแล้ว' : 'เพิ่มแม่แบบ Google Slides ใหม่เรียบร้อยแล้ว',
    slideTemplates: getSlideTemplatesList_()
  };
}

function deleteSlideTemplate(token, templateId) {
  requireRole_(token, ['admin']);
  var id = String(templateId || '').trim();
  if (!id) return { ok: false, message: 'ไม่พบรหัสแม่แบบ' };
  ensureSlideTemplatesSheet_();
  deleteRowsByMatch_('Slide_Templates', 'template_id', id);
  return { ok: true, message: 'ลบแม่แบบ Google Slides เรียบร้อยแล้ว', slideTemplates: getSlideTemplatesList_() };
}

function createSampleSlideTemplates(token) {
  requireRole_(token, ['admin']);
  ensureSlideTemplatesSheet_();
  var settings = getSettingsMap_();
  var pdfRoot = getFolderSafe_(settings.pdf_folder_id, 'Disaster_PDFs');
  var tplFolder = getOrCreateFolderByName_('_Templates_Official', pdfRoot);

  // --- แม่แบบตัวอย่างที่ 1: ใบรับคำร้อง / ใบนัดสำรวจ + QR Code (Auto on Submit) ---
  var pres1 = SlidesApp.create('SlideTemplate_01_ใบรับคำร้อง_QR_อัตโนมัติ');
  var s1 = pres1.getSlides()[0];
  s1.getPageElements().forEach(function(el) { try { el.remove(); } catch (e) {} });
  var pw1 = pres1.getPageWidth();
  var ph1 = pres1.getPageHeight();

  // แถบหัวเอกสารสีกรมท่า
  var hdr1 = s1.insertShape(SlidesApp.ShapeType.RECTANGLE, 20, 14, pw1 - 40, 56);
  hdr1.getFill().setSolidFill('#0F172A');
  hdr1.getBorder().setTransparent();
  var logo1 = s1.insertShape(SlidesApp.ShapeType.RECTANGLE, 30, 20, 44, 44);
  logo1.getFill().setSolidFill('#FFFFFF');
  logo1.getText().setText('{{IMG_LOGO}}');
  logo1.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(8);

  var title1 = s1.insertTextBox('ใบรับคำร้องขอรับความช่วยเหลือผู้ประสบสาธารณภัย / ใบนัดสำรวจ\n{{org_full}}', 84, 18, pw1 - 120, 48);
  title1.getText().getTextStyle().setFontFamily('Prompt').setFontSize(14).setBold(true).setForegroundColor('#FFFFFF');

  // กล่องข้อมูลคำร้องด้านซ้าย
  var info1 = s1.insertShape(SlidesApp.ShapeType.RECTANGLE, 20, 80, pw1 - 195, 225);
  info1.getFill().setSolidFill('#F8FAFC');
  info1.getBorder().getLineFill().setSolidFill('#CBD5E1');
  info1.getText().setText(
    'เลขที่คำร้อง: {{request_code}}     วันที่รับคำร้อง: {{created_at}}\n' +
    'ประเภทความช่วยเหลือ: {{help_type}} (เส้นทาง: {{track_type}})\n' +
    'ผู้ยื่นคำร้อง: {{applicant_name}}     เลขบัตร ปชช.: {{national_id}}\n' +
    'ที่อยู่ / หมู่บ้าน: {{full_address}}     โทร: {{phone}}\n' +
    'วันที่เกิดเหตุ: {{incident_date_full}}     สมาชิกในครัวเรือน: {{household_count}} คน\n' +
    'รายละเอียดเหตุการณ์: {{incident_detail}}\n' +
    'หลักฐานที่แนบ: {{docs_checklist}}\n' +
    'เกณฑ์ SLA: {{sla_hint}}\n' +
    'หมายเหตุ / นัดสำรวจ: {{appointment_note}}'
  );
  info1.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(11).setForegroundColor('#1E293B');

  // กล่อง QR Code ด้านขวา
  var qrBox1 = s1.insertShape(SlidesApp.ShapeType.RECTANGLE, pw1 - 165, 80, 145, 145);
  qrBox1.getFill().setSolidFill('#FFFFFF');
  qrBox1.getBorder().getLineFill().setSolidFill('#2563EB');
  qrBox1.getText().setText('{{IMG_QR}}');
  qrBox1.getText().getTextStyle().setFontFamily('Prompt').setFontSize(10).setForegroundColor('#2563EB');

  var qrCap1 = s1.insertTextBox('สแกน QR Code เพื่อติดตาม\nสถานะคำร้องออนไลน์ 24 ชม.\nรหัส: {{request_code}}', pw1 - 165, 230, 145, 75);
  qrCap1.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(10).setBold(true).setForegroundColor('#1E3A8A');

  // ช่องลงนามด้านล่าง
  var sig1 = s1.insertTextBox(
    'ลงชื่อ ........................................... ผู้ยื่นคำร้อง          ลงชื่อ ........................................... เจ้าหน้าที่ผู้รับคำร้อง\n' +
    '           ({{applicant_name}})                                           ({{officer_name}}) · วันที่ {{today_full}}',
    20, ph1 - 80, pw1 - 40, 62
  );
  sig1.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(11).setForegroundColor('#334155');
  pres1.saveAndClose();
  DriveApp.getFileById(pres1.getId()).moveTo(tplFolder);

  // --- แม่แบบตัวอย่างที่ 2: หนังสือรับรองผู้ประสบสาธารณภัย ---
  var pres2 = SlidesApp.create('SlideTemplate_02_หนังสือรับรองผู้ประสบภัย');
  var s2 = pres2.getSlides()[0];
  s2.getPageElements().forEach(function(el) { try { el.remove(); } catch (e) {} });
  var pw2 = pres2.getPageWidth();
  var ph2 = pres2.getPageHeight();

  var logo2 = s2.insertShape(SlidesApp.ShapeType.RECTANGLE, (pw2 - 50) / 2, 12, 50, 50);
  logo2.getFill().setSolidFill('#F8FAFC');
  logo2.getBorder().getLineFill().setSolidFill('#CBD5E1');
  logo2.getText().setText('{{IMG_LOGO}}');
  logo2.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(8);

  var title2 = s2.insertTextBox('หนังสือรับรองผู้ประสบสาธารณภัย\n{{org_full}}     ที่ {{doc_no}}', 30, 66, pw2 - 60, 44);
  title2.getText().getTextStyle().setFontFamily('Prompt').setFontSize(14).setBold(true).setForegroundColor('#0F172A');

  var body2 = s2.insertShape(SlidesApp.ShapeType.RECTANGLE, 30, 116, pw2 - 60, 185);
  body2.getFill().setSolidFill('#FFFFFF');
  body2.getBorder().getLineFill().setSolidFill('#CBD5E1');
  body2.getText().setText(
    '     หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า {{applicant_name}} เลขประจำตัวประชาชน {{national_id}}\n' +
    'อยู่บ้านเลขที่ {{full_address}} มีสมาชิกในครัวเรือนจำนวน {{household_count}} คน เป็นผู้ประสบสาธารณภัย\n' +
    'ประเภท {{help_type}} เมื่อวันที่ {{incident_date_full}}\n\n' +
    '     ความเสียหายที่ตรวจพบ: {{damage_detail}} (ระดับ: {{damage_level}})\n' +
    'มูลค่าความเสียหายประมาณ {{estimated_damage}} บาท ({{estimated_damage_text}})\n\n' +
    '     จึงออกหนังสือรับรองฉบับนี้ให้ไว้เป็นหลักฐาน {{purpose}}'
  );
  body2.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(12).setForegroundColor('#1E293B');

  var sig2 = s2.insertTextBox(
    'ให้ไว้ ณ วันที่ {{today_full}}\n\n({{mayor_name}})\n{{mayor_position}}',
    (pw2 - 280) / 2, ph2 - 96, 280, 82
  );
  sig2.getText().getTextStyle().setFontFamily('Sarabun').setFontSize(12).setForegroundColor('#0F172A');
  pres2.saveAndClose();
  DriveApp.getFileById(pres2.getId()).moveTo(tplFolder);

  // บันทึกลงตาราง Slide_Templates (อัปเดตถ้าเคยสร้างตัวอย่างแล้ว)
  var samples = [
    {
      template_id: 'SLD_SAMPLE_01',
      template_name: 'ใบรับคำร้อง / ใบนัดสำรวจ (แม่แบบ Slides + QR)',
      slide_id: pres1.getId(),
      trigger_event: 'on_submit',
      override_doc_type: 'req_receipt_qr',
      is_private: 'false',
      is_active: 'true',
      notes: 'สร้างอัตโนมัติทันทีเมื่อประชาชนยื่นคำร้อง (ปรับหน้ากระดาษเป็น A4 ได้ใน Google Slides)',
      created_at: nowIso_()
    },
    {
      template_id: 'SLD_SAMPLE_02',
      template_name: 'หนังสือรับรองผู้ประสบสาธารณภัย (แม่แบบ Slides)',
      slide_id: pres2.getId(),
      trigger_event: 'manual',
      override_doc_type: 'cert',
      is_private: 'false',
      is_active: 'true',
      notes: 'ใช้แทนหนังสือรับรองผู้ประสบภัยฉบับเดิม หรือกดสร้างจากหน้ารายละเอียดคำร้อง',
      created_at: nowIso_()
    }
  ];
  var existingList = getSlideTemplatesList_();
  samples.forEach(function(item) {
    var has = existingList.some(function(x) { return x.template_id === item.template_id; });
    if (has) updateObjectInSheet_('Slide_Templates', 'template_id', item.template_id, item);
    else appendObjectToSheet_('Slide_Templates', item);
  });

  setSettingValue_('auto_slide_pdf_on_submit', 'true');
  return {
    ok: true,
    message: 'สร้างไฟล์แม่แบบ Google Slides ตัวอย่าง 2 ฉบับ และผูกเข้าคลังพร้อมสร้าง PDF อัตโนมัติตอนยื่นคำร้องแล้ว!',
    slideTemplates: getSlideTemplatesList_(),
    createdIds: { receiptSlideId: pres1.getId(), certSlideId: pres2.getId() }
  };
}

// --- สร้าง PDF จากแม่แบบ Google Slides แบบกำหนดเอง (เจ้าหน้าที่กดเลือก) ---

function generateCustomSlidePDF(token, requestCode, templateId, clientUrl) {
  var user = requireAuth_(token);
  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var tpl = getSlideTemplatesList_().filter(function(t) { return t.template_id === String(templateId); })[0];
  if (!tpl || !tpl.slide_id) return { ok: false, message: 'ไม่พบแม่แบบ Google Slides ที่เลือก' };

  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;
  var baseUrl = resolveWebAppBaseUrl_(clientUrl);
  var trackUrl = baseUrl ? (baseUrl + (baseUrl.indexOf('?') !== -1 ? '&' : '?') + 'track=' + encodeURIComponent(req.request_code)) : req.request_code;

  var safeLabel = tpl.template_name.replace(/[\\\/:*?"<>|]/g, '_').slice(0, 45);
  // PDPA Protection: หากเป็นแม่แบบคำร้องชุด 5 หน้าหลักที่เจ้าหน้าที่สร้างแบบแสดงเลขบัตร 13 หลักเต็ม ให้เก็บเป็น Private เสมอ
  var effectivePrivate = tpl.is_private || tpl.template_id === 'SLD_OFFICIAL_5P';
  var folder = getOrganizedPdfSubfolder_(req.fiscal_year, 'PDF_จากแม่แบบSlides', effectivePrivate);
  var res = renderSlideTemplateToPdfInternal_({
    slideId: tpl.slide_id,
    templateName: tpl.template_name,
    placeholders: buildRequestSlidePlaceholders_(req, detail.members || [], settings, {
      isPublicMasked: false,
      officerName: user.full_name,
      officerPosition: user.position
    }),
    imageBlobs: buildRequestSlideImages_(req, settings, {
      trackUrl: trackUrl,
      allowSensitiveDocs: effectivePrivate
    }),
    targetFolder: folder,
    fileName: safeLabel + (tpl.template_id === 'SLD_OFFICIAL_5P' ? '_ฉบับเจ้าหน้าที่_' : '_') + req.request_code + '.pdf',
    isPrivate: effectivePrivate,
    useThai: useThai
  });

  appendSlidePdfHistory_(req.request_code, {
    template_id: tpl.template_id,
    template_name: tpl.template_name + (tpl.template_id === 'SLD_OFFICIAL_5P' ? ' (ฉบับเจ้าหน้าที่)' : ''),
    pdf_url: res.pdfUrl,
    file_name: res.fileName,
    is_private: effectivePrivate,
    created_at: nowIso_()
  }, false);

  return res;
}

// --- สร้าง PDF อัตโนมัติทันทีเมื่อประชาชนยื่นคำร้องใหม่ (Public Hybrid Auto-PDF, PDPA-Safe) ---

function runAutoSlidePdfsForPublicSubmit(requestCode, clientUrl) {
  var settings = getSettingsMap_();
  if (settings.auto_slide_pdf_on_submit === 'false') {
    return { ok: true, generated: [], message: 'ปิดใช้งานการสร้าง PDF อัตโนมัติเมื่อยื่นคำร้องไว้' };
  }
  var slaList = getRowsAsObjects_('SLA_Settings');
  var raw = getRowsAsObjects_('Requests').filter(function(r) {
    return String(r.request_code).toUpperCase() === String(requestCode || '').trim().toUpperCase();
  })[0];
  if (!raw) return { ok: false, message: 'ไม่พบคำร้อง ' + requestCode };

  var req = enrichRequestObj_(raw, slaList);
  var members = getRowsAsObjects_('Household_Members').filter(function(m) {
    return String(m.request_code) === String(req.request_code);
  });
  var useThai = settings.use_thai_numerals !== 'false';
  var baseUrl = resolveWebAppBaseUrl_(clientUrl);
  var trackUrl = baseUrl ? (baseUrl + (baseUrl.indexOf('?') !== -1 ? '&' : '?') + 'track=' + encodeURIComponent(req.request_code)) : req.request_code;

  // รวบรวมแม่แบบทั้งหมดที่ตั้งค่า trigger_event = 'on_submit' (หรือ fallback ไปที่ slide_tpl_req_receipt)
  var targets = getSlideTemplatesList_().filter(function(t) {
    return t.is_active && t.slide_id && t.trigger_event === 'on_submit';
  });
  if (targets.length === 0 && String(settings.slide_tpl_req_receipt || '').trim()) {
    var sid = extractSlideIdFromInput_(settings.slide_tpl_req_receipt);
    if (sid) {
      targets.push({
        template_id: 'SET_REQ_RECEIPT',
        template_name: 'ใบรับคำร้องขอรับความช่วยเหลือ (Slides)',
        slide_id: sid,
        is_private: false
      });
    }
  }

  var publicResults = [];
  var errors = [];
  targets.forEach(function(tpl) {
    try {
      var safeLabel = String(tpl.template_name || 'แบบฟอร์มคำร้อง').replace(/[\\\/:*?"<>|]/g, '_').slice(0, 45);
      var folder = getOrganizedPdfSubfolder_(req.fiscal_year, 'PDF_อัตโนมัติ_Slides', tpl.is_private);
      var out = renderSlideTemplateToPdfInternal_({
        slideId: tpl.slide_id,
        templateName: tpl.template_name,
        placeholders: buildRequestSlidePlaceholders_(req, members, settings, {
          // เพื่อความปลอดภัย PDPA: ไฟล์ที่เปิดให้ประชาชนดาวน์โหลดจะปกปิดเลขบัตรประชาชนเสมอ
          isPublicMasked: !tpl.is_private,
          officerName: 'ระบบรับคำร้องออนไลน์ 24 ชม.'
        }),
        imageBlobs: buildRequestSlideImages_(req, settings, {
          trackUrl: trackUrl,
          allowSensitiveDocs: tpl.is_private
        }),
        targetFolder: folder,
        fileName: safeLabel + '_' + req.request_code + '.pdf',
        isPrivate: tpl.is_private,
        useThai: useThai
      });

      appendSlidePdfHistory_(req.request_code, {
        template_id: tpl.template_id,
        template_name: tpl.template_name,
        pdf_url: out.pdfUrl,
        file_name: out.fileName,
        is_private: tpl.is_private,
        created_at: nowIso_()
      }, !tpl.is_private && publicResults.length === 0);

      // เฉพาะเอกสารไม่ลับ (Public-safe) เท่านั้นที่ส่ง URL กลับให้ประชาชนเปิดดาวน์โหลด
      if (!tpl.is_private) {
        publicResults.push({
          template_id: tpl.template_id,
          template_name: tpl.template_name,
          fileName: out.fileName,
          pdfUrl: out.pdfUrl
        });
        sendTelegramMessage_(
          '📄 <b>สร้างเอกสาร PDF อัตโนมัติ (Google Slides)</b>\n' +
          'คำร้อง: <b>' + escapeTelegramHtml_(req.request_code) + '</b> (' + escapeTelegramHtml_(req.applicant_name) + ')\n' +
          'แบบฟอร์ม: ' + escapeTelegramHtml_(tpl.template_name) + '\n' +
          '🔗 <a href="' + escapeTelegramHtml_(out.pdfUrl) + '">เปิดไฟล์ PDF อัตโนมัติ</a>'
        );
      }
    } catch (e) {
      errors.push((tpl.template_name || tpl.template_id) + ': ' + e.message);
    }
  });

  return {
    ok: true,
    generated: publicResults,
    errors: errors
  };
}

// --- สร้าง PDF อัตโนมัติสำหรับเหตุการณ์ฝั่งเจ้าหน้าที่ (on_survey / on_approve / on_pay) ---

function runAutoSlidePdfsForStaffEvent(token, requestCode, triggerEvent, clientUrl) {
  var user = requireAuth_(token);
  var ev = String(triggerEvent || '').trim();
  if (['on_survey', 'on_approve', 'on_pay'].indexOf(ev) === -1) {
    return { ok: true, generated: [] };
  }
  var targets = getSlideTemplatesList_().filter(function(t) {
    return t.is_active && t.slide_id && t.trigger_event === ev;
  });
  if (targets.length === 0) return { ok: true, generated: [] };

  var settings = getSettingsMap_();
  var useThai = settings.use_thai_numerals !== 'false';
  var detail = getRequestDetail(token, requestCode);
  if (!detail.ok) return detail;
  var req = detail.request;
  var baseUrl = resolveWebAppBaseUrl_(clientUrl);
  var trackUrl = baseUrl ? (baseUrl + (baseUrl.indexOf('?') !== -1 ? '&' : '?') + 'track=' + encodeURIComponent(req.request_code)) : req.request_code;

  var generated = [];
  var errors = [];
  targets.forEach(function(tpl) {
    try {
      var safeLabel = String(tpl.template_name || 'แบบฟอร์ม').replace(/[\\\/:*?"<>|]/g, '_').slice(0, 45);
      var folder = getOrganizedPdfSubfolder_(req.fiscal_year, 'PDF_อัตโนมัติ_Slides', tpl.is_private);
      var out = renderSlideTemplateToPdfInternal_({
        slideId: tpl.slide_id,
        templateName: tpl.template_name,
        placeholders: buildRequestSlidePlaceholders_(req, detail.members || [], settings, {
          isPublicMasked: false,
          officerName: user.full_name,
          officerPosition: user.position
        }),
        imageBlobs: buildRequestSlideImages_(req, settings, {
          trackUrl: trackUrl,
          allowSensitiveDocs: tpl.is_private
        }),
        targetFolder: folder,
        fileName: safeLabel + '_' + req.request_code + '.pdf',
        isPrivate: tpl.is_private,
        useThai: useThai
      });
      appendSlidePdfHistory_(req.request_code, {
        template_id: tpl.template_id,
        template_name: tpl.template_name,
        pdf_url: out.pdfUrl,
        file_name: out.fileName,
        is_private: tpl.is_private,
        created_at: nowIso_()
      }, false);
      generated.push({
        template_name: tpl.template_name,
        fileName: out.fileName,
        pdfUrl: out.pdfUrl,
        isPrivate: tpl.is_private
      });
    } catch (e) {
      errors.push((tpl.template_name || tpl.template_id) + ': ' + e.message);
    }
  });
  return { ok: true, generated: generated, errors: errors };
}

// ----------------------------------------------------------------------------
// 12. TELEGRAM NOTIFICATIONS & DAILY 08:00 SLA SUMMARY
// ----------------------------------------------------------------------------

function escapeTelegramHtml_(str) {
  return String(str !== undefined && str !== null ? str : '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sendTelegramMessage_(htmlText) {
  try {
    var settings = getSettingsMap_();
    var botToken = String(settings.telegram_bot_token || '').trim();
    var chatId = String(settings.telegram_chat_id || '').trim();
    if (!botToken || !chatId) return { ok: false, skipped: true, message: 'ยังไม่ได้ตั้งค่า Telegram Bot Token หรือ Chat ID' };

    var url = 'https://api.telegram.org/bot' + botToken + '/sendMessage';
    var resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      muteHttpExceptions: true
    });
    var code = resp.getResponseCode();
    var body = parseJsonSafe_(resp.getContentText(), {});
    if (code >= 200 && code < 300 && body.ok) {
      return { ok: true };
    }
    return { ok: false, message: 'Telegram API Error (' + code + '): ' + (body.description || resp.getContentText()) };
  } catch (e) {
    return { ok: false, message: 'ส่ง Telegram ไม่สำเร็จ: ' + e.message };
  }
}

function notifyNewRequestTelegram_(reqObj, photoCount) {
  var idMark = reqObj.doc_idcard_id ? '✅' : '❌';
  var hrMark = reqObj.doc_house_reg_id ? '✅' : '❌';
  var bkMark = reqObj.doc_bankbook_id ? '✅' : '❌';
  var exPart = reqObj.doc_extra_id ? ' · เอกสารเพิ่มเติม ✅' : '';
  var gpsLine = reqObj.gps_coords
    ? ('📍 พิกัด: <a href="https://www.google.com/maps?q=' + encodeURIComponent(reqObj.gps_coords) + '">' + escapeTelegramHtml_(reqObj.gps_coords) + '</a>\n')
    : '';

  var msg =
    '🆘 <b>มีคำร้องขอรับความช่วยเหลือใหม่!</b>\n' +
    'รหัสคำร้อง: <b>' + escapeTelegramHtml_(reqObj.request_code) + '</b>\n' +
    'ประเภท: ' + escapeTelegramHtml_(reqObj.help_type) + ' (' + escapeTelegramHtml_(reqObj.track_type) + ')\n' +
    'ผู้ยื่น: ' + escapeTelegramHtml_(reqObj.applicant_name) + '\n' +
    'โทร: ' + escapeTelegramHtml_(reqObj.phone) + '\n' +
    'พื้นที่: ' + escapeTelegramHtml_(reqObj.address + ' ' + reqObj.village) + '\n' +
    gpsLine +
    (reqObj.vulnerable_groups ? ('❤️ กลุ่มเปราะบาง: ' + escapeTelegramHtml_(reqObj.vulnerable_groups) + '\n') : '') +
    '📷 รูปถ่ายความเสียหาย: ' + (photoCount || 0) + ' รูป\n' +
    '🪪 เอกสารประจำตัว: บัตร ปชช. ' + idMark + ' · ทะเบียนบ้าน ' + hrMark + ' · สมุดบัญชี ' + bkMark + exPart;

  sendTelegramMessage_(msg);
}

function dailySlaNotification(e) {
  // ป้องกันการเรียกตรงจากเบราว์เซอร์โดยไม่ผ่าน GAS Time-driven Trigger
  if (!e || (!e.triggerUid && !e.year && !e.authMode)) {
    return { ok: false, message: 'FORBIDDEN: ฟังก์ชันนี้สงวนสิทธิ์สำหรับตัวตั้งเวลาอัตโนมัติ (Trigger) หรือสิทธิ์ Admin เท่านั้น' };
  }
  return runDailySlaNotificationInternal_();
}

function runDailySlaNotificationInternal_() {
  var settings = getSettingsMap_();
  var activeFy = settings.current_fiscal_year || '2570';
  var slaList = getRowsAsObjects_('SLA_Settings');
  var requests = getRowsAsObjects_('Requests').map(function(r) { return enrichRequestObj_(r, slaList); });
  var budget = getFiscalBudgetSummary_(activeFy);

  var overdue = [];
  var warning = [];
  var readyToPay = [];
  var totalPending = 0;

  requests.forEach(function(r) {
    if (r.status === 'ปิดประกาศผล' || r.status === 'ไม่อนุมัติ') return;
    totalPending++;
    if (r.sla.isOverdue) overdue.push(r);
    else if (r.sla.isWarning) warning.push(r);
    else if (r.sla.isPostingReady) readyToPay.push(r);
  });

  var lines = [
    '📊 <b>สรุปสถานะงานค้างและ SLA ประจำวัน</b>',
    escapeTelegramHtml_(settings.org_name || 'ระบบช่วยเหลือสาธารณภัย') + ' · ' + formatThaiDateFull_(new Date()),
    '━━━━━━━━━━━━━━━━━━━━'
  ];

  lines.push('\n🔴 <b>เกินกำหนด SLA แล้ว (' + overdue.length + ' เคส)</b>');
  if (overdue.length === 0) lines.push('  • ไม่มีรายการเกินกำหนด');
  overdue.slice(0, 10).forEach(function(r) {
    lines.push('  • <b>' + escapeTelegramHtml_(r.request_code) + '</b> ' + escapeTelegramHtml_(r.applicant_name) + ' [' + escapeTelegramHtml_(r.status) + '] — ' + escapeTelegramHtml_(r.sla.label));
  });

  lines.push('\n🟡 <b>ใกล้ครบกำหนด SLA (' + warning.length + ' เคส)</b>');
  if (warning.length === 0) lines.push('  • ไม่มีรายการใกล้ครบกำหนด');
  warning.slice(0, 10).forEach(function(r) {
    lines.push('  • <b>' + escapeTelegramHtml_(r.request_code) + '</b> ' + escapeTelegramHtml_(r.applicant_name) + ' [' + escapeTelegramHtml_(r.status) + '] — ' + escapeTelegramHtml_(r.sla.label));
  });

  lines.push('\n📢 <b>ครบกำหนดปิดประกาศ 15 วัน พร้อมเบิกจ่าย (' + readyToPay.length + ' เคส)</b>');
  if (readyToPay.length === 0) lines.push('  • ไม่มีรายการที่ครบกำหนด');
  readyToPay.slice(0, 10).forEach(function(r) {
    lines.push('  • <b>' + escapeTelegramHtml_(r.request_code) + '</b> ' + escapeTelegramHtml_(r.applicant_name) + ' — วงเงิน ' + formatMoney_(r.approved_amount) + ' บาท');
  });

  lines.push('\n━━━━━━━━━━━━━━━━━━━━');
  lines.push('📌 งานค้างดำเนินการทั้งหมด: <b>' + totalPending + ' เคส</b>');
  lines.push('💰 งบคงเหลือปี ' + escapeTelegramHtml_(activeFy) + ': <b>' + formatMoney_(budget.remaining_amount) + ' บาท</b> (จากกรอบ ' + formatMoney_(budget.total_amount) + ' บาท)');

  return sendTelegramMessage_(lines.join('\n'));
}

function isDailySlaTriggerActive_() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'dailySlaNotification') return true;
    }
  } catch (e) {}
  return false;
}

function toggleDailySlaTrigger(token, enable) {
  requireRole_(token, ['admin']);
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'dailySlaNotification') {
      ScriptApp.deleteTrigger(t);
    }
  });
  if (enable) {
    ScriptApp.newTrigger('dailySlaNotification')
      .timeBased()
      .everyDays(1)
      .atHour(8)
      .inTimezone(APP_TIMEZONE)
      .create();
    return { ok: true, enabled: true, message: 'เปิดใช้งานแจ้งเตือนสรุป SLA อัตโนมัติทุกวันเวลา 08:00 น. แล้ว' };
  }
  return { ok: true, enabled: false, message: 'ปิดการใช้งานแจ้งเตือนอัตโนมัติรายวันแล้ว' };
}

function testTelegramNotification(token) {
  var user = requireRole_(token, ['admin']);
  var settings = getSettingsMap_();
  var res = sendTelegramMessage_(
    '✅ <b>ทดสอบการเชื่อมต่อ Telegram สำเร็จ!</b>\n' +
    'หน่วยงาน: ' + escapeTelegramHtml_(settings.org_name || '-') + '\n' +
    'ทดสอบโดย: ' + escapeTelegramHtml_(user.full_name) + '\n' +
    'เวลา: ' + formatThaiDateShort_(new Date(), true)
  );
  if (!res.ok) return { ok: false, message: res.message || 'ส่งข้อความทดสอบไม่สำเร็จ' };
  return { ok: true, message: 'ส่งข้อความทดสอบไปยัง Telegram เรียบร้อยแล้ว' };
}

function runDailySlaNow(token) {
  requireRole_(token, ['admin']);
  var res = runDailySlaNotificationInternal_();
  if (!res.ok) return { ok: false, message: res.message || 'ส่งรายงาน SLA ไม่สำเร็จ' };
  return { ok: true, message: 'ส่งรายงานสรุป SLA ไปยัง Telegram เรียบร้อยแล้ว' };
}

// ----------------------------------------------------------------------------
// 13. ADMIN: USERS MANAGEMENT & 4-TAB SYSTEM SETTINGS
// ----------------------------------------------------------------------------

function getUsers(token) {
  requireRole_(token, ['admin']);
  var users = getRowsAsObjects_('Users').map(function(u) {
    return {
      username: String(u.username),
      full_name: String(u.full_name),
      position: String(u.position),
      role: String(u.role)
    };
  });
  return { ok: true, users: users };
}

function saveUser(token, payload) {
  var currentUser = requireRole_(token, ['admin']);
  var username = String(payload.username || '').trim();
  var password = String(payload.password || '').trim();
  var fullName = String(payload.full_name || '').trim();
  var position = String(payload.position || '').trim();
  var role = String(payload.role || 'surveyor').trim();
  var isEdit = !!payload.isEdit;

  if (!username || !fullName) return { ok: false, message: 'กรุณากรอกชื่อผู้ใช้และชื่อ-สกุลให้ครบถ้วน' };
  if (['admin', 'committee', 'surveyor'].indexOf(role) === -1) return { ok: false, message: 'สิทธิ์ผู้ใช้งานไม่ถูกต้อง' };

  var users = getRowsAsObjects_('Users');
  var existing = users.filter(function(u) { return String(u.username) === username; })[0];

  if (isEdit) {
    if (!existing) return { ok: false, message: 'ไม่พบบัญชีผู้ใช้ ' + username };
    if ((username === 'admin' || username === currentUser.username) && role !== 'admin') {
      return { ok: false, message: 'ไม่สามารถลดสิทธิ์บัญชี Admin หลักหรือบัญชีที่กำลังล็อกอินอยู่ได้' };
    }
    var updates = { full_name: fullName, position: position, role: role };
    if (password) updates.password = password;
    updateObjectInSheet_('Users', 'username', username, updates);
    return { ok: true, message: 'บันทึกข้อมูลผู้ใช้เรียบร้อยแล้ว', users: getUsers(token).users };
  } else {
    if (existing) return { ok: false, message: 'ชื่อผู้ใช้ "' + username + '" มีอยู่ในระบบแล้ว' };
    if (!password) return { ok: false, message: 'กรุณากำหนดรหัสผ่านสำหรับผู้ใช้ใหม่' };
    appendObjectToSheet_('Users', {
      username: username,
      password: password,
      full_name: fullName,
      position: position,
      role: role
    });
    return { ok: true, message: 'เพิ่มผู้ใช้งานใหม่เรียบร้อยแล้ว', users: getUsers(token).users };
  }
}

function deleteUser(token, username) {
  var currentUser = requireRole_(token, ['admin']);
  var u = String(username || '').trim();
  if (u === 'admin') return { ok: false, message: 'ไม่สามารถลบบัญชีผู้ดูแลระบบหลัก (admin) ได้' };
  if (u === currentUser.username) return { ok: false, message: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' };
  deleteRowsByMatch_('Users', 'username', u);
  return { ok: true, message: 'ลบบัญชีผู้ใช้ ' + u + ' เรียบร้อยแล้ว', users: getUsers(token).users };
}

function saveSettingsTab1(token, payload) {
  requireRole_(token, ['admin']);
  var keys = [
    'org_name', 'district_name', 'province_name', 'current_fiscal_year',
    'official_doc_prefix', 'mayor_name', 'mayor_position', 'use_thai_numerals',
    'photo_folder_id', 'pdf_folder_id', 'sensitive_docs_folder_id',
    'urgent_template_id', 'fact_template_id', 'posting_template_id', 'org_logo_file_id'
  ];
  var driveIdKeys = [
    'photo_folder_id', 'pdf_folder_id', 'sensitive_docs_folder_id',
    'urgent_template_id', 'fact_template_id', 'posting_template_id', 'org_logo_file_id'
  ];
  keys.forEach(function(k) {
    if (payload.hasOwnProperty(k)) {
      var val;
      if (k === 'use_thai_numerals') {
        val = payload[k] ? 'true' : 'false';
      } else if (driveIdKeys.indexOf(k) !== -1) {
        var raw = String(payload[k] || '').trim();
        val = raw ? (extractDriveFileIdFromUrl_(raw) || raw) : '';
      } else {
        val = String(payload[k] || '').trim();
      }
      setSettingValue_(k, val);
    }
  });
  return { ok: true, message: 'บันทึกข้อมูลหน่วยงานและการตั้งค่าเอกสาร PDF เรียบร้อยแล้ว' };
}

function runDatabaseUpgrade(token) {
  requireRole_(token, ['admin']);
  return setupDatabase();
}

function saveBudget(token, fiscalYear, totalAmount) {
  requireRole_(token, ['admin']);
  var fy = String(fiscalYear || '').trim();
  var amt = Number(totalAmount) || 0;
  if (!fy) return { ok: false, message: 'กรุณาระบุปีงบประมาณ' };

  var exists = getRowsAsObjects_('Budgets').some(function(b) { return String(b.fiscal_year) === fy; });
  if (exists) {
    updateObjectInSheet_('Budgets', 'fiscal_year', fy, { total_amount: amt });
  } else {
    appendObjectToSheet_('Budgets', { fiscal_year: fy, total_amount: amt });
  }
  return { ok: true, message: 'บันทึกกรอบงบประมาณปี ' + fy + ' เรียบร้อยแล้ว' };
}

function deleteBudget(token, fiscalYear) {
  requireRole_(token, ['admin']);
  var fy = String(fiscalYear || '').trim();
  var settings = getSettingsMap_();
  if (fy === String(settings.current_fiscal_year || '')) {
    return { ok: false, message: 'ไม่สามารถลบปีงบประมาณปัจจุบัน (' + fy + ') ได้' };
  }
  deleteRowsByMatch_('Budgets', 'fiscal_year', fy);
  return { ok: true, message: 'ลบกรอบงบประมาณปี ' + fy + ' เรียบร้อยแล้ว' };
}

function saveVillage(token, villageName, mooNo) {
  requireRole_(token, ['admin']);
  var name = String(villageName || '').trim();
  if (!name) return { ok: false, message: 'กรุณาระบุชื่อหมู่บ้าน' };
  ensureVillagesColumns_();
  var cleanMoo = String(mooNo !== undefined && mooNo !== null ? mooNo : '').replace(/\D/g, '').trim() || extractMooNumber_(name, '');
  var rows = getRowsAsObjects_('Villages');
  var maxNum = 0;
  rows.forEach(function(r) {
    var n = parseInt(String(r.village_id || '').replace(/\D/g, ''), 10);
    if (!isNaN(n) && n > maxNum) maxNum = n;
  });
  var newId = 'V' + ('00' + (maxNum + 1)).slice(-2);
  appendObjectToSheet_('Villages', { village_id: newId, village_name: name, moo_no: cleanMoo });
  return { ok: true, message: 'เพิ่มหมู่บ้านเรียบร้อยแล้ว' };
}

function updateVillage(token, villageId, villageName, mooNo) {
  requireRole_(token, ['admin']);
  var id = String(villageId || '').trim();
  var name = String(villageName || '').trim();
  if (!id || !name) return { ok: false, message: 'กรุณาระบุข้อมูลหมู่บ้านให้ครบถ้วน' };
  ensureVillagesColumns_();
  var cleanMoo = String(mooNo !== undefined && mooNo !== null ? mooNo : '').replace(/\D/g, '').trim() || extractMooNumber_(name, '');
  var ok = updateObjectInSheet_('Villages', 'village_id', id, { village_name: name, moo_no: cleanMoo });
  if (!ok) return { ok: false, message: 'ไม่พบหมู่บ้าน ' + id };
  return { ok: true, message: 'อัปเดตข้อมูลหมู่บ้านเรียบร้อยแล้ว' };
}

function deleteVillage(token, villageId) {
  requireRole_(token, ['admin']);
  deleteRowsByMatch_('Villages', 'village_id', String(villageId || '').trim());
  return { ok: true, message: 'ลบหมู่บ้านเรียบร้อยแล้ว' };
}

function saveHelpType(token, typeName, defaultTrack) {
  requireRole_(token, ['admin']);
  var name = String(typeName || '').trim();
  var track = defaultTrack === 'ฉุกเฉิน' ? 'ฉุกเฉิน' : 'เยียวยา';
  if (!name) return { ok: false, message: 'กรุณาระบุชื่อประเภทภัย/การช่วยเหลือ' };
  var rows = getRowsAsObjects_('Help_Types');
  var maxNum = 0;
  rows.forEach(function(r) {
    var n = parseInt(String(r.type_id || '').replace(/\D/g, ''), 10);
    if (!isNaN(n) && n > maxNum) maxNum = n;
  });
  var newId = 'HT' + ('00' + (maxNum + 1)).slice(-2);
  appendObjectToSheet_('Help_Types', { type_id: newId, type_name: name, default_track: track });
  return { ok: true, message: 'เพิ่มประเภทการช่วยเหลือเรียบร้อยแล้ว' };
}

function updateHelpType(token, typeId, typeName, defaultTrack) {
  requireRole_(token, ['admin']);
  var id = String(typeId || '').trim();
  var name = String(typeName || '').trim();
  var track = defaultTrack === 'ฉุกเฉิน' ? 'ฉุกเฉิน' : 'เยียวยา';
  if (!id || !name) return { ok: false, message: 'กรุณาระบุชื่อประเภทภัย/การช่วยเหลือ' };
  var ok = updateObjectInSheet_('Help_Types', 'type_id', id, { type_name: name, default_track: track });
  if (!ok) return { ok: false, message: 'ไม่พบประเภทภัย ' + id };
  return { ok: true, message: 'อัปเดตประเภทการช่วยเหลือเรียบร้อยแล้ว' };
}

function deleteHelpType(token, typeId) {
  requireRole_(token, ['admin']);
  deleteRowsByMatch_('Help_Types', 'type_id', String(typeId || '').trim());
  return { ok: true, message: 'ลบประเภทการช่วยเหลือเรียบร้อยแล้ว' };
}

function saveSlaSettings(token, slaRows) {
  requireRole_(token, ['admin']);
  if (!Array.isArray(slaRows)) return { ok: false, message: 'ข้อมูล SLA ไม่ถูกต้อง' };
  slaRows.forEach(function(row) {
    if (row.step_key) {
      updateObjectInSheet_('SLA_Settings', 'step_key', row.step_key, {
        max_days: Math.max(1, Number(row.max_days) || 1),
        unit: String(row.unit || 'วันทำการ')
      });
    }
  });
  return { ok: true, message: 'บันทึกระยะเวลาดำเนินการ (SLA) เรียบร้อยแล้ว' };
}

function saveTelegramSettings(token, botToken, chatId) {
  requireRole_(token, ['admin']);
  setSettingValue_('telegram_bot_token', String(botToken || '').trim());
  setSettingValue_('telegram_chat_id', String(chatId || '').trim());
  return { ok: true, message: 'บันทึกการตั้งค่า Telegram เรียบร้อยแล้ว' };
}
