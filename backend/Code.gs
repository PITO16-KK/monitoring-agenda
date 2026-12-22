/**
 * ============================================================================
 * RISET — Sistem Monitoring Agenda (Section-Based Activity Monitoring)
 * Backend Google Apps Script + Google Spreadsheet
 * Departemen Riset PT Pupuk Kujang
 * ============================================================================
 *
 * Struktur Sheet (4 tab):
 * 1. SECTIONS        : id | name | color | backgroundColor | isActive
 * 2. EMPLOYEES       : id | name | email | sectionId | isActive
 * 3. AGENDAS         : id | sectionId | employeeId | title | description |
 *                      startDate | targetEndDate | actualEndDate | location |
 *                      status | documentationUrl | notes | createdAt | updatedAt
 * 4. STATUS_HISTORY  : historyId | agendaId | date | time | byEmployeeId |
 *                      byName | action | createdAt
 *
 * Langkah awal setelah paste kode ini ke Apps Script:
 * 1. Jalankan fungsi `setupDatabase()` sekali (Run -> setupDatabase).
 * 2. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone (atau Anyone within PT Pupuk Kujang)
 * 3. Salin Web App URL ke sma.html (APP_CONFIG.API_BASE_URL atau via modal Koneksi Backend).
 */

const SHEET_NAMES = {
  SECTIONS: 'SECTIONS',
  EMPLOYEES: 'EMPLOYEES',
  AGENDAS: 'AGENDAS',
  HISTORY: 'STATUS_HISTORY'
};

const VALID_STATUSES = ['Belum Dimulai', 'Dalam Proses', 'Selesai'];

const HEADERS = {
  SECTIONS: ['id', 'name', 'color', 'backgroundColor', 'isActive'],
  EMPLOYEES: ['id', 'name', 'email', 'sectionId', 'isActive'],
  AGENDAS: [
    'id', 'sectionId', 'employeeId', 'title', 'description',
    'startDate', 'targetEndDate', 'actualEndDate', 'location',
    'status', 'documentationUrl', 'notes', 'createdAt', 'updatedAt'
  ],
  HISTORY: ['historyId', 'agendaId', 'date', 'time', 'byEmployeeId', 'byName', 'action', 'createdAt']
};

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// ============================================================================
// 1. INITIAL DATABASE SETUP (1-Click Idempotent Seeder)
// ============================================================================

/**
 * Jalankan fungsi ini SEKALI dari editor Apps Script untuk membuat seluruh
 * tab sheet, header, formatting, dan data awal (tidak menimpa data yang sudah ada).
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script harus terikat (bound) ke Google Spreadsheet. Buka Spreadsheet -> Extensions -> Apps Script.');
  }

  ensureSheetWithHeaders_(ss, SHEET_NAMES.SECTIONS, HEADERS.SECTIONS);
  ensureSheetWithHeaders_(ss, SHEET_NAMES.EMPLOYEES, HEADERS.EMPLOYEES);
  ensureSheetWithHeaders_(ss, SHEET_NAMES.AGENDAS, HEADERS.AGENDAS);
  ensureSheetWithHeaders_(ss, SHEET_NAMES.HISTORY, HEADERS.HISTORY);

  // Format date columns as plain text to avoid timezone shifts
  const agendasSheet = ss.getSheetByName(SHEET_NAMES.AGENDAS);
  agendasSheet.getRange('F2:H1000').setNumberFormat('@');

  seedIfEmpty_(ss, SHEET_NAMES.SECTIONS, getSeedSections_());
  seedIfEmpty_(ss, SHEET_NAMES.EMPLOYEES, getSeedEmployees_());
  seedIfEmpty_(ss, SHEET_NAMES.AGENDAS, getSeedAgendas_());
  seedIfEmpty_(ss, SHEET_NAMES.HISTORY, getSeedHistory_());

  // Auto-resize columns on all 4 sheets
  Object.values(SHEET_NAMES).forEach(name => {
    const sh = ss.getSheetByName(name);
    if (sh && sh.getLastColumn() > 0) {
      sh.autoResizeColumns(1, sh.getLastColumn());
    }
  });

  Logger.log('Setup database RISET berhasil diselesaikan.');
  return { ok: true, message: 'Setup database RISET berhasil.' };
}

function ensureSheetWithHeaders_(ss, sheetName, headerRow) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow]);
  }
  const headerRange = sheet.getRange(1, 1, 1, headerRow.length);
  headerRange
    .setBackground('#215C46')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

function seedIfEmpty_(ss, sheetName, rows) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() > 1 || !rows.length) return;
  sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

// ============================================================================
// 2. HTTP ENTRY POINTS (doGet & doPost)
// ============================================================================

/**
 * GET endpoint:
 * - Tanpa parameter ?action -> menyajikan halaman aplikasi Web App (`index.html`)
 * - ?action=health          -> cek status koneksi backend & nama spreadsheet (JSON)
 * - ?action=bootstrap       -> ambil seluruh SECTIONS, EMPLOYEES, AGENDAS (+ history) (JSON)
 * - ?action=agendas         -> ambil daftar agendas (opsional ?sectionId=...&status=...) (JSON)
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || '').trim();

    // Tanpa ?action -> tampilkan frontend langsung dari Google Apps Script (HtmlService)
    if (!action) {
      return HtmlService.createHtmlOutputFromFile('index')
        .setTitle('RISET — Kalender Kegiatan | PT Pupuk Kujang')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    if (action === 'health') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse_({
        ok: true,
        service: 'RISET Section-Based Activity Monitoring API',
        spreadsheetName: ss ? ss.getName() : 'Unknown',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'bootstrap') {
      return jsonResponse_(handleBootstrap_());
    }

    if (action === 'agendas') {
      const data = handleBootstrap_();
      let list = data.agendas;
      if (params.sectionId && params.sectionId !== 'all') {
        list = list.filter(a => a.sectionId === params.sectionId);
      }
      if (params.status && params.status !== 'all') {
        list = list.filter(a => a.status === params.status);
      }
      return jsonResponse_({ ok: true, agendas: list, timestamp: new Date().toISOString() });
    }

    return jsonResponse_({ ok: false, error: 'Action GET tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

// ============================================================================
// 2B. DIRECT CLIENT FUNCTIONS FOR google.script.run (Hosted Apps Script Mode)
// ============================================================================

function sanitizeForClient_(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function apiBootstrap() {
  return sanitizeForClient_(handleBootstrap_());
}

function apiUpdateStatus(payload) {
  return sanitizeForClient_(withScriptLock_(function () {
    return handleUpdateStatus_(payload || {});
  }));
}

function apiCreateAgenda(payload) {
  return sanitizeForClient_(withScriptLock_(function () {
    return handleCreateAgenda_(payload || {});
  }));
}

function apiAddSection(payload) {
  return sanitizeForClient_(withScriptLock_(function () {
    return handleAddSection_(payload || {});
  }));
}

function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(15000)) {
      return { ok: false, error: 'Server sedang sibuk memproses perubahan lain. Silakan coba lagi.' };
    }
    return fn();
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/**
 * POST endpoint (gunakan Content-Type: text/plain;charset=utf-8 dari browser
 * untuk menghindari CORS preflight OPTIONS pada Google Apps Script Web App):
 * - action: 'updateStatus'  -> perbarui status & documentationUrl (validasi kepemilikan employeeId)
 * - action: 'createAgenda'  -> tambah agenda baru secara tervalidasi
 * - action: 'addSection'    -> tambah master bagian baru
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(15000)) {
      return jsonResponse_({ ok: false, error: 'Server sedang sibuk memproses perubahan lain. Silakan coba lagi.' });
    }

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch (parseErr) {
      return jsonResponse_({ ok: false, error: 'Format JSON body tidak valid.' });
    }

    const action = String(payload.action || '').trim();

    if (action === 'updateStatus') {
      return jsonResponse_(handleUpdateStatus_(payload));
    }

    if (action === 'createAgenda') {
      return jsonResponse_(handleCreateAgenda_(payload));
    }

    if (action === 'addSection') {
      return jsonResponse_(handleAddSection_(payload));
    }

    return jsonResponse_({ ok: false, error: 'Action POST tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// 3. BUSINESS LOGIC & STRICT RELATIONAL / PERMISSION VALIDATION
// ============================================================================

function handleBootstrap_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sections = readSections_(ss);
  const employees = readEmployees_(ss);
  const historyByAgenda = readHistoryMap_(ss);
  const agendas = readAgendas_(ss, historyByAgenda);

  // Deteksi email sesi Google bila tersedia (saat diakses dalam satu domain Workspace)
  let sessionEmail = '';
  try {
    sessionEmail = Session.getActiveUser().getEmail() || '';
  } catch (_) {}

  const sessionEmployee = sessionEmail
    ? employees.find(emp => emp.isActive && emp.email.toLowerCase() === sessionEmail.toLowerCase())
    : null;

  let googleFormUrl = '';
  try {
    googleFormUrl = PropertiesService.getScriptProperties().getProperty('GOOGLE_FORM_URL') || '';
  } catch (_) {}

  return {
    ok: true,
    schemaVersion: 2,
    spreadsheetName: ss.getName(),
    syncedAt: new Date().toISOString(),
    googleFormUrl: googleFormUrl || null,
    sessionEmployeeId: sessionEmployee ? sessionEmployee.id : null,
    sections: sections,
    employees: employees,
    agendas: agendas
  };
}

function handleUpdateStatus_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const agendaId = String(payload.agendaId || '').trim();
  const newStatus = String(payload.status || '').trim();
  const actorEmployeeId = String(payload.actorEmployeeId || '').trim();
  const actorEmail = String(payload.actorEmail || '').trim().toLowerCase();

  if (!agendaId) {
    return { ok: false, error: 'agendaId wajib diisi.' };
  }
  if (VALID_STATUSES.indexOf(newStatus) === -1) {
    return { ok: false, error: 'Status tidak valid. Pilihan: ' + VALID_STATUSES.join(', ') };
  }

  const sections = readSections_(ss);
  const employees = readEmployees_(ss);

  // Verifikasi pengguna aktif (prioritaskan Google Session email jika tersedia, fallback ke actorEmployeeId/actorEmail)
  let verifiedActor = null;
  let sessionEmail = '';
  try {
    sessionEmail = (Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  } catch (_) {}

  if (sessionEmail) {
    verifiedActor = employees.find(e => e.email.toLowerCase() === sessionEmail) || null;
  }
  if (!verifiedActor && actorEmployeeId) {
    verifiedActor = employees.find(e => e.id === actorEmployeeId) || null;
  }
  if (!verifiedActor && actorEmail) {
    verifiedActor = employees.find(e => e.email.toLowerCase() === actorEmail) || null;
  }

  if (!verifiedActor || !verifiedActor.isActive) {
    return { ok: false, error: 'Pegawai aktif tidak ditemukan atau tidak memiliki akses.' };
  }

  // Cari baris agenda di sheet AGENDAS
  const agendasSheet = ss.getSheetByName(SHEET_NAMES.AGENDAS);
  const rows = agendasSheet.getDataRange().getValues();
  if (rows.length < 2) {
    return { ok: false, error: 'Data agenda kosong.' };
  }

  const headers = rows[0].map(h => String(h).trim());
  const colIdx = indexMap_(headers);
  let targetRowIndex = -1;
  let existingRow = null;

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][colIdx.id]).trim() === agendaId) {
      targetRowIndex = i + 1; // 1-based row number in Sheets
      existingRow = rows[i];
      break;
    }
  }

  if (targetRowIndex === -1) {
    return { ok: false, error: 'Agenda tidak ditemukan: ' + agendaId };
  }

  const agendaSectionId = String(existingRow[colIdx.sectionId]).trim();
  const agendaEmployeeId = String(existingRow[colIdx.employeeId]).trim();
  const prevStatus = String(existingRow[colIdx.status]).trim();
  const prevActualEnd = normalizeDateCell_(existingRow[colIdx.actualEndDate]);

  // ATURAN HAK AKSES KETAT:
  // Hanya pemilik berdasarkan employeeId yang boleh mengubah status.
  // Berada di sectionId yang sama TIDAK memberikan hak ubah.
  if (agendaEmployeeId !== verifiedActor.id) {
    const sameSection = verifiedActor.sectionId === agendaSectionId;
    return {
      ok: false,
      error: sameSection
        ? 'Akses ditolak: meskipun berada dalam bagian yang sama, hanya PIC pemilik agenda yang dapat mengubah status.'
        : 'Akses ditolak: hanya PIC pemilik agenda yang dapat mengubah status.'
    };
  }

  // Validasi bahwa bagian agenda terdaftar pada master SECTIONS
  const secExists = sections.some(s => s.id === agendaSectionId);
  if (!secExists) {
    return {
      ok: false,
      error: 'Validasi gagal: bagian agenda tidak terdaftar pada master bagian.'
    };
  }

  // Validasi & normalisasi link dokumentasi (khusus status Selesai)
  let normalizedDocUrl = '';
  if (newStatus === 'Selesai') {
    const urlCheck = normalizeAndValidateDocUrl_(payload.documentationUrl);
    if (!urlCheck.valid) {
      return { ok: false, error: urlCheck.error };
    }
    normalizedDocUrl = urlCheck.url || '';
  }

  const ts = formatNowTimestampID_();
  const nextActualEnd = newStatus === 'Selesai' ? (prevActualEnd || ts.isoDate) : '';

  // Tulis pembaruan ke sheet AGENDAS
  agendasSheet.getRange(targetRowIndex, colIdx.actualEndDate + 1).setNumberFormat('@').setValue(nextActualEnd);
  agendasSheet.getRange(targetRowIndex, colIdx.status + 1).setValue(newStatus);
  agendasSheet.getRange(targetRowIndex, colIdx.documentationUrl + 1).setValue(normalizedDocUrl);
  agendasSheet.getRange(targetRowIndex, colIdx.updatedAt + 1).setValue(ts.full);

  // Catat log perubahan ke sheet STATUS_HISTORY
  const statusChanged = prevStatus !== newStatus;
  let actionText = '';
  if (statusChanged) {
    actionText = newStatus === 'Selesai'
      ? (normalizedDocUrl ? 'Agenda diselesaikan dengan link dokumentasi' : 'Agenda diselesaikan')
      : ('Status diperbarui menjadi ' + newStatus);
  } else if (newStatus === 'Selesai') {
    actionText = normalizedDocUrl
      ? 'Link dokumentasi penyelesaian diperbarui'
      : 'Link dokumentasi dihapus';
  }

  const historyEntry = {
    date: ts.date,
    time: ts.time,
    by: verifiedActor.name,
    action: actionText || ('Status diperbarui menjadi ' + newStatus)
  };
  appendHistoryRow_(ss, agendaId, verifiedActor, historyEntry, ts.isoFull);

  // Kembalikan data agenda terbaru
  const updatedHistoryMap = readHistoryMap_(ss);
  const updatedAgenda = readAgendas_(ss, updatedHistoryMap).find(a => a.id === agendaId);

  return {
    ok: true,
    message: 'Status agenda berhasil disimpan ke Google Spreadsheet.',
    agenda: updatedAgenda
  };
}

function handleCreateAgenda_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sections = readSections_(ss);
  const employees = readEmployees_(ss);

  const emp = employees.find(e => e.id === String(payload.employeeId || '').trim() && e.isActive);
  if (!emp) {
    return { ok: false, error: 'Pegawai (employeeId) tidak valid atau tidak aktif.' };
  }

  const sectionId = String(payload.sectionId || emp.sectionId).trim();
  const sec = sections.find(s => s.id === sectionId && s.isActive);
  if (!sec) {
    return { ok: false, error: 'Bagian (sectionId) tidak valid atau tidak aktif.' };
  }

  const title = String(payload.title || '').trim();
  const startDate = String(payload.startDate || '').trim();
  const targetEndDate = String(payload.targetEndDate || startDate).trim();
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(targetEndDate)) {
    return { ok: false, error: 'Judul, startDate, dan targetEndDate (YYYY-MM-DD) wajib diisi.' };
  }

  const status = VALID_STATUSES.indexOf(payload.status) !== -1 ? payload.status : 'Belum Dimulai';
  let docUrl = '';
  if (status === 'Selesai') {
    const check = normalizeAndValidateDocUrl_(payload.documentationUrl);
    if (!check.valid) return { ok: false, error: check.error };
    docUrl = check.url || '';
  }

  const ts = formatNowTimestampID_();
  const newId = generateNextAgendaId_(ss);
  const actualEndDate = status === 'Selesai' ? ts.isoDate : '';

  const agendasSheet = ss.getSheetByName(SHEET_NAMES.AGENDAS);
  const newRow = [
    newId,
    sectionId,
    emp.id,
    title,
    String(payload.description || '').trim(),
    startDate,
    targetEndDate,
    actualEndDate,
    String(payload.location || 'Kantor Riset').trim(),
    status,
    docUrl,
    String(payload.notes || '').trim(),
    ts.isoFull,
    ts.full
  ];

  const nextRowNum = agendasSheet.getLastRow() + 1;
  agendasSheet.getRange(nextRowNum, 6, 1, 3).setNumberFormat('@');
  agendasSheet.getRange(nextRowNum, 1, 1, newRow.length).setValues([newRow]);

  appendHistoryRow_(ss, newId, emp, {
    date: ts.date,
    time: ts.time,
    by: emp.name,
    action: 'Agenda dibuat'
  }, ts.isoFull);

  const updatedHistoryMap = readHistoryMap_(ss);
  const createdAgenda = readAgendas_(ss, updatedHistoryMap).find(a => a.id === newId);
  return { ok: true, message: 'Agenda baru berhasil ditambahkan.', agenda: createdAgenda };
}

function handleAddSection_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const id = String(payload.id || '').trim();
  const name = String(payload.name || '').trim();
  if (!id || !name) {
    return { ok: false, error: 'id dan name bagian wajib diisi.' };
  }

  const sections = readSections_(ss);
  if (sections.some(s => s.id === id)) {
    return { ok: false, error: 'Section dengan id "' + id + '" sudah terdaftar.' };
  }

  const color = String(payload.color || '#12503B').trim();
  const backgroundColor = String(payload.backgroundColor || '#E4F0E8').trim();
  const isActive = payload.isActive !== false;

  const sheet = ss.getSheetByName(SHEET_NAMES.SECTIONS);
  sheet.appendRow([id, name, color, backgroundColor, isActive]);

  return {
    ok: true,
    section: { id: id, name: name, color: color, backgroundColor: backgroundColor, isActive: isActive }
  };
}

// ============================================================================
// 4. GOOGLE FORMS AUTO-SYNC TRIGGER (onFormSubmit)
// ============================================================================

/**
 * Pasang trigger otomatis untuk sinkronisasi Google Forms -> sheet AGENDAS.
 * Jalankan fungsi ini SEKALI setelah Google Form ditautkan ke Spreadsheet ini.
 */
function installFormSubmitTrigger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const existing = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'onFormSubmit');
  if (existing) {
    Logger.log('Trigger onFormSubmit sudah terpasang.');
    return { ok: true, message: 'Trigger onFormSubmit sudah terpasang.' };
  }
  ScriptApp.newTrigger('onFormSubmit')
    .forSpreadsheet(ss)
    .onFormSubmit()
    .create();
  Logger.log('Trigger onFormSubmit berhasil dipasang.');
  return { ok: true, message: 'Trigger onFormSubmit berhasil dipasang.' };
}

/**
 * Handler otomatis saat pegawai mengirim pengajuan agenda baru via Google Form.
 *
 * Skema Identifikasi Berbasis Verified Email:
 * 1. Email terverifikasi dari Google Form ("Email Address") menjadi kunci unik pemilik agenda.
 * 2. Bagian ("Bagian") wajib berasal dari master tab SECTIONS yang sudah ditentukan di sistem.
 * 3. Nama PIC ("Nama Lengkap PIC" / "Nama PIC") bebas ditulis pegawai:
 *    - Jika email sudah ada di tab EMPLOYEES -> pakai employeeId yang sudah ada.
 *    - Jika email belum ada di tab EMPLOYEES -> otomatis didaftarkan ke tab EMPLOYEES
 *      dengan nama yang ditulis pegawai & sectionId dari Bagian yang dipilih.
 */
function onFormSubmit(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;
  try {
    const named = (e && e.namedValues) ? e.namedValues : {};
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sections = readSections_(ss);
    const employees = readEmployees_(ss);

    // 1. Ambil email terverifikasi dari Google Form
    let verifiedEmail = pickField_(named, ['Email Address', 'Alamat Email', 'Email PIC', 'Email']).toLowerCase();
    if (!verifiedEmail && e && e.response && typeof e.response.getRespondentEmail === 'function') {
      verifiedEmail = String(e.response.getRespondentEmail() || '').trim().toLowerCase();
    }

    const sectionName = pickField_(named, ['Bagian', 'Nama Bagian']);
    const picRaw = pickField_(named, ['Nama Lengkap PIC', 'Nama PIC', 'PIC', 'Nama Pegawai']);
    const title = pickField_(named, ['Nama Kegiatan', 'Judul Agenda', 'Judul Kegiatan', 'Agenda']);
    const description = pickField_(named, ['Deskripsi Kegiatan', 'Deskripsi']);
    const rawStart = pickField_(named, ['Tanggal Mulai', 'Mulai']);
    const rawEnd = pickField_(named, ['Target Selesai', 'Tanggal Selesai', 'Selesai']) || rawStart;
    const location = pickField_(named, ['Lokasi Kegiatan', 'Lokasi']) || 'Kantor Riset';
    const rawStatus = pickField_(named, ['Status Awal', 'Status']);
    const notes = pickField_(named, ['Catatan', 'Catatan Tambahan']);

    if (!title) {
      Logger.log('[onFormSubmit] Dilewati: Nama Kegiatan kosong.');
      return;
    }

    // 2. Validasi Bagian dari master SECTIONS yang telah ditentukan di sistem
    const matchedSec = sections.find(
      s => s.isActive && sectionName && s.name.toLowerCase() === sectionName.toLowerCase()
    );
    if (!matchedSec) {
      Logger.log('[onFormSubmit] Dilewati: Bagian tidak valid atau tidak aktif: "' + sectionName + '"');
      return;
    }

    // Bersihkan nama PIC (kompatibel baik untuk isian teks maupun format dropdown lama)
    const cleanPicName = picRaw
      ? picRaw.split('(')[0].split('—')[0].trim()
      : '';

    // 3. Identifikasi pemilik agenda UTAMA berdasarkan Verified Email
    let emp = null;
    if (verifiedEmail) {
      const existingByEmail = employees.find(x => x.email.toLowerCase() === verifiedEmail);
      if (existingByEmail) {
        if (!existingByEmail.isActive) {
          Logger.log('[onFormSubmit] Ditolak: akun pegawai dinonaktifkan untuk email: ' + verifiedEmail);
          return;
        }
        emp = existingByEmail;
      } else {
        // Pegawai baru -> auto-register ke tab EMPLOYEES berbasis Verified Email
        const displayName = cleanPicName || deriveDisplayNameFromEmail_(verifiedEmail);
        emp = autoRegisterEmployee_(ss, displayName, verifiedEmail, matchedSec.id);
        Logger.log('[onFormSubmit] Pegawai baru otomatis didaftarkan ke EMPLOYEES: ' + JSON.stringify(emp));
      }
    } else if (picRaw) {
      // Fallback hanya bila form lama belum mengaktifkan Collect Email
      const emailMatch = picRaw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      const picEmail = emailMatch ? emailMatch[0].toLowerCase() : '';
      emp = employees.find(x => x.isActive && picEmail && x.email.toLowerCase() === picEmail)
        || employees.find(x => x.isActive && cleanPicName && x.name.toLowerCase() === cleanPicName.toLowerCase());
    }

    if (!emp) {
      Logger.log(
        '[onFormSubmit] Dilewati: Email terverifikasi kosong dan PIC tidak ditemukan di EMPLOYEES. ' +
        'Pastikan "Collect email addresses -> Verified" aktif di pengaturan Google Form.'
      );
      return;
    }

    const startDate = parseFlexibleDateToISO_(rawStart);
    let targetEndDate = parseFlexibleDateToISO_(rawEnd) || startDate;
    if (targetEndDate < startDate) {
      targetEndDate = startDate;
    }

    const status = (rawStatus === 'Dalam Proses' || rawStatus === 'Belum Dimulai')
      ? rawStatus
      : 'Belum Dimulai';

    const result = handleCreateAgenda_({
      sectionId: matchedSec.id,
      employeeId: emp.id,
      title: title,
      description: description,
      startDate: startDate,
      targetEndDate: targetEndDate,
      location: location,
      status: status,
      notes: notes
    });

    Logger.log('[onFormSubmit] Hasil sinkronisasi: ' + JSON.stringify(result));
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function autoRegisterEmployee_(ss, name, email, sectionId) {
  const sheet = ss.getSheetByName(SHEET_NAMES.EMPLOYEES);
  const existing = readEmployees_(ss);
  const usedIds = {};
  existing.forEach(e => { usedIds[e.id] = true; });

  const slug = String(name || 'pegawai')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 18) || 'pegawai';

  let newId = 'emp-' + slug;
  let seq = 2;
  while (usedIds[newId]) {
    newId = 'emp-' + slug + '-' + seq;
    seq++;
  }

  const cleanName = String(name || deriveDisplayNameFromEmail_(email)).trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  sheet.appendRow([newId, cleanName, cleanEmail, sectionId, true]);

  return {
    id: newId,
    name: cleanName,
    email: cleanEmail,
    sectionId: sectionId,
    isActive: true
  };
}

function deriveDisplayNameFromEmail_(email) {
  const local = String(email || '').split('@')[0] || 'Pegawai';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Pegawai';
}

function pickField_(namedValues, candidateKeys) {
  for (let i = 0; i < candidateKeys.length; i++) {
    const key = candidateKeys[i];
    if (namedValues[key] && namedValues[key][0]) {
      return String(namedValues[key][0]).trim();
    }
  }
  return '';
}

function parseFlexibleDateToISO_(raw) {
  if (!raw) return formatNowTimestampID_().isoDate;
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Format DD/MM/YYYY atau MM/DD/YYYY dari Google Forms
  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, getTz_(), 'yyyy-MM-dd');
  }
  return formatNowTimestampID_().isoDate;
}

// ============================================================================
// 5. SHEET READERS & HELPERS
// ============================================================================

function readSections_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.SECTIONS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows = sheet.getDataRange().getValues();
  const col = indexMap_(rows[0]);
  return rows.slice(1)
    .filter(r => String(r[col.id] || '').trim() !== '')
    .map(r => ({
      id: String(r[col.id]).trim(),
      name: String(r[col.name]).trim(),
      color: String(r[col.color] || '#12503B').trim(),
      backgroundColor: String(r[col.backgroundColor] || '#E4F0E8').trim(),
      isActive: toBool_(r[col.isActive])
    }));
}

function readEmployees_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.EMPLOYEES);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows = sheet.getDataRange().getValues();
  const col = indexMap_(rows[0]);
  return rows.slice(1)
    .filter(r => String(r[col.id] || '').trim() !== '')
    .map(r => ({
      id: String(r[col.id]).trim(),
      name: String(r[col.name]).trim(),
      email: String(r[col.email] || '').trim(),
      sectionId: String(r[col.sectionId]).trim(),
      isActive: toBool_(r[col.isActive])
    }));
}

function readHistoryMap_(ss) {
  const map = {};
  const sheet = ss.getSheetByName(SHEET_NAMES.HISTORY);
  if (!sheet || sheet.getLastRow() < 2) return map;
  const rows = sheet.getDataRange().getValues();
  const col = indexMap_(rows[0]);
  rows.slice(1).forEach(r => {
    const agendaId = String(r[col.agendaId] || '').trim();
    if (!agendaId) return;
    if (!map[agendaId]) map[agendaId] = [];
    map[agendaId].push({
      date: String(r[col.date] || '').trim(),
      time: String(r[col.time] || '').trim(),
      by: String(r[col.byName] || '').trim(),
      action: String(r[col.action] || '').trim()
    });
  });
  return map;
}

function readAgendas_(ss, historyByAgenda) {
  const sheet = ss.getSheetByName(SHEET_NAMES.AGENDAS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows = sheet.getDataRange().getValues();
  const col = indexMap_(rows[0]);
  return rows.slice(1)
    .filter(r => String(r[col.id] || '').trim() !== '')
    .map(r => {
      const id = String(r[col.id]).trim();
      const docUrlRaw = String(r[col.documentationUrl] || '').trim();
      return {
        id: id,
        sectionId: String(r[col.sectionId]).trim(),
        employeeId: String(r[col.employeeId]).trim(),
        title: String(r[col.title] || '').trim(),
        description: String(r[col.description] || '').trim(),
        startDate: normalizeDateCell_(r[col.startDate]),
        targetEndDate: normalizeDateCell_(r[col.targetEndDate]),
        actualEndDate: normalizeDateCell_(r[col.actualEndDate]) || null,
        location: String(r[col.location] || 'Kantor Riset').trim(),
        status: String(r[col.status] || 'Belum Dimulai').trim(),
        documentationUrl: docUrlRaw || null,
        notes: String(r[col.notes] || '').trim(),
        createdAt: String(r[col.createdAt] || '').trim(),
        updatedAt: String(r[col.updatedAt] || '-').trim(),
        history: (historyByAgenda && historyByAgenda[id]) ? historyByAgenda[id] : []
      };
    });
}

function appendHistoryRow_(ss, agendaId, actor, entry, isoFull) {
  const sheet = ss.getSheetByName(SHEET_NAMES.HISTORY);
  if (!sheet) return;
  const histId = 'HIS-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  sheet.appendRow([
    histId,
    agendaId,
    entry.date,
    entry.time,
    actor.id,
    actor.name,
    entry.action,
    isoFull
  ]);
}

function generateNextAgendaId_(ss) {
  const year = Utilities.formatDate(new Date(), getTz_(), 'yyyy');
  const prefix = 'AG-' + year + '-';
  const sheet = ss.getSheetByName(SHEET_NAMES.AGENDAS);
  const rows = sheet.getDataRange().getValues();
  let maxNum = 0;
  for (let i = 1; i < rows.length; i++) {
    const id = String(rows[i][0] || '').trim();
    if (id.indexOf(prefix) === 0) {
      const n = parseInt(id.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return prefix + String(maxNum + 1).padStart(3, '0');
}

function normalizeAndValidateDocUrl_(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { valid: true, url: null, error: '' };
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { valid: false, url: null, error: 'Gunakan tautan http:// atau https:// yang valid.' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, url: null, error: 'Tautan tidak boleh mengandung spasi.' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : ('https://' + trimmed);
  const urlPattern = /^https?:\/\/([a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+|localhost)(:\d+)?(\/[^\s]*)?$/i;
  if (!urlPattern.test(candidate)) {
    return { valid: false, url: null, error: 'Format tautan tidak valid (contoh: https://drive.google.com/...).' };
  }
  return { valid: true, url: candidate, error: '' };
}

function normalizeDateCell_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, getTz_(), 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function indexMap_(headerRow) {
  const map = {};
  headerRow.forEach((h, idx) => {
    map[String(h).trim()] = idx;
  });
  return map;
}

function toBool_(val) {
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'ya';
}

function getTz_() {
  try {
    return Session.getScriptTimeZone() || 'Asia/Jakarta';
  } catch (_) {
    return 'Asia/Jakarta';
  }
}

function formatNowTimestampID_() {
  const now = new Date();
  const tz = getTz_();
  const day = parseInt(Utilities.formatDate(now, tz, 'd'), 10);
  const monthIdx = parseInt(Utilities.formatDate(now, tz, 'M'), 10) - 1;
  const year = Utilities.formatDate(now, tz, 'yyyy');
  const time = Utilities.formatDate(now, tz, 'HH:mm');
  const dateLabel = day + ' ' + MONTH_SHORT_ID[monthIdx] + ' ' + year;
  return {
    date: dateLabel,
    time: time,
    full: dateLabel + ', ' + time,
    isoDate: Utilities.formatDate(now, tz, 'yyyy-MM-dd'),
    isoFull: Utilities.formatDate(now, tz, "yyyy-MM-dd'T'HH:mm:ssXXX")
  };
}

// ============================================================================
// 6. INITIAL ILLUSTRATIVE SEED DATA (Sesuai Master Data Sementara)
// ============================================================================

function getSeedSections_() {
  return [
    ['sec-admin', 'Administrator', '#002E6A', '#D8E2FF', true],
    ['sec-agro1', 'Agrotech 1', '#12503B', '#E4F0E8', true],
    ['sec-agro2', 'Agrotech 2', '#6E3900', '#FFEDE3', true],
    ['sec-resource', 'Resource', '#3F008E', '#EADDFF', true]
  ];
}

function getSeedEmployees_() {
  return [
    ['emp-farhan', 'Farhan', 'farhan@pupuk-kujang.co.id', 'sec-admin', true],
    ['emp-dina', 'Dina Pratiwi', 'dina.pratiwi@pupuk-kujang.co.id', 'sec-admin', true],
    ['emp-tardi', 'Pak Tardi', 'tardi@pupuk-kujang.co.id', 'sec-agro1', true],
    ['emp-hendra', 'Pak Hendra', 'hendra@pupuk-kujang.co.id', 'sec-agro1', true],
    ['emp-nelen', 'Bu Nelen', 'nelen@pupuk-kujang.co.id', 'sec-agro2', true],
    ['emp-rizky', 'Rizky Pratama', 'rizky.pratama@pupuk-kujang.co.id', 'sec-agro2', true],
    ['emp-gunes', 'Pak Gunes', 'gunes@pupuk-kujang.co.id', 'sec-resource', true],
    ['emp-sinta', 'Sinta Maharani', 'sinta.maharani@pupuk-kujang.co.id', 'sec-resource', true]
  ];
}

function getSeedAgendas_() {
  return [
    ['AG-2026-001', 'sec-admin', 'emp-farhan', 'Penyusunan Laporan Riset', 'Penyusunan draf akhir laporan uji coba formulasi pupuk organik NPK untuk kuartal IV.', '2026-12-01', '2026-12-04', '2026-12-04', 'Kantor Riset', 'Selesai', 'https://drive.google.com/drive/folders/laporan-riset-q4-2026', 'Lampiran data uji laboratorium telah divalidasi oleh Kepala Sub-Lab.', '2026-12-01T08:30:00+07:00', '4 Des 2026, 16:15'],
    ['AG-2026-002', 'sec-agro2', 'emp-nelen', 'Evaluasi Hasil Panen', 'Analisis bobot gabah kering panen dan efisiensi serapan nitrogen pada petak percobaan.', '2026-12-02', '2026-12-05', '', 'Laboratorium Agronomi', 'Dalam Proses', '', 'Menunggu hasil pengeringan oven sampel blok C.', '2026-12-01T09:00:00+07:00', '3 Des 2026, 11:20'],
    ['AG-2026-003', 'sec-agro1', 'emp-tardi', 'Monitoring Greenhouse', 'Kalibrasi sensor kelembapan tanah, suhu ruang kaca, dan jadwal irigasi tetes.', '2026-12-03', '2026-12-03', '2026-12-03', 'Greenhouse Riset', 'Selesai', 'https://drive.google.com/drive/folders/dokumentasi-greenhouse-des-2026', 'Seluruh sensor beroperasi dalam batas toleransi normal.', '2026-12-02T14:00:00+07:00', '3 Des 2026, 15:40'],
    ['AG-2026-004', 'sec-admin', 'emp-farhan', 'Rekapitulasi Data Tanaman', 'Melakukan rekapitulasi data pertumbuhan tanaman dan menyusun dokumentasi hasil pengamatan sebagai bahan laporan penelitian.', '2026-12-07', '2026-12-10', '', 'Kantor Riset', 'Dalam Proses', '', 'Prioritaskan validasi data tinggi tanaman dan indeks klorofil dari lahan uji B2.', '2026-12-04T09:15:00+07:00', '8 Des 2026, 14:20'],
    ['AG-2026-005', 'sec-resource', 'emp-gunes', 'Evaluasi Anggaran', 'Melakukan evaluasi penggunaan anggaran kegiatan riset dan mencocokkan realisasi pengeluaran dengan rencana anggaran.', '2026-12-09', '2026-12-11', '', 'Kantor Riset', 'Dalam Proses', '', 'Dokumen realisasi pengadaan reagen Q4 dilampirkan sebagai referensi.', '2026-12-05T08:45:00+07:00', '9 Des 2026, 10:05'],
    ['AG-2026-013', 'sec-admin', 'emp-dina', 'Koordinasi Arsip Dokumen Riset', 'Pengarsipan berita acara uji laboratorium dan sinkronisasi dokumen administrasi lintas bagian riset.', '2026-12-09', '2026-12-10', '', 'Ruang Arsip Riset', 'Dalam Proses', '', 'Pastikan seluruh formulir persetujuan uji lapangan telah terindeks.', '2026-12-06T09:00:00+07:00', '9 Des 2026, 09:30'],
    ['AG-2026-006', 'sec-agro2', 'emp-nelen', 'Rapat Koordinasi', 'Sinkronisasi jadwal uji multilokasi bersama tim lapangan dan divisi produksi.', '2026-12-14', '2026-12-14', '', 'Ruang Rapat Riset', 'Belum Dimulai', '', 'Agenda pembahasan mencakup alokasi lahan dan jadwal pengiriman sampel.', '2026-12-05T13:10:00+07:00', '5 Des 2026, 13:10'],
    ['AG-2026-007', 'sec-agro1', 'emp-tardi', 'Observasi Tanaman', 'Pengamatan respons pertumbuhan fase vegetatif minggu ke-4 pada varietas padi unggulan.', '2026-12-15', '2026-12-18', '', 'Lahan Uji B2', 'Dalam Proses', '', 'Pengambilan sampel dilakukan setiap pagi pukul 07.30 WIB.', '2026-12-10T11:00:00+07:00', '15 Des 2026, 09:30'],
    ['AG-2026-008', 'sec-agro2', 'emp-rizky', 'Uji Kualitas Tanah', 'Pengujian pH, C-organik, dan kadar hara makro sampel tanah lahan uji.', '2026-12-21', '2026-12-23', '', 'Laboratorium Kimia Tanah', 'Dalam Proses', '', 'Gunakan metode spektrofotometri standar ISO.', '2026-12-18T15:00:00+07:00', '21 Des 2026, 08:50'],
    ['AG-2026-009', 'sec-admin', 'emp-farhan', 'Validasi Data Lab', 'Verifikasi hasil analisis spektrofotometri bersama analis kimia.', '2026-12-22', '2026-12-22', '', 'Kantor Riset', 'Belum Dimulai', '', 'Bawa lembar kerja kalibrasi bulan Desember.', '2026-12-19T10:00:00+07:00', '19 Des 2026, 10:00'],
    ['AG-2026-010', 'sec-agro1', 'emp-hendra', 'Perawatan Alat Uji', 'Pembersihan berkala dan pengecekan pompa nutrisi greenhouse.', '2026-12-22', '2026-12-22', '', 'Greenhouse Riset', 'Belum Dimulai', '', 'Pastikan filter irigasi diganti sebelum libur akhir tahun.', '2026-12-19T14:15:00+07:00', '19 Des 2026, 14:15'],
    ['AG-2026-011', 'sec-resource', 'emp-sinta', 'Audit Inventaris Reagen', 'Pencatatan stok bahan kimia laboratorium akhir tahun.', '2026-12-22', '2026-12-23', '', 'Gudang Reagen', 'Belum Dimulai', '', 'Cocokkan kartu stok fisik dengan sistem logistik.', '2026-12-20T09:20:00+07:00', '20 Des 2026, 09:20'],
    ['AG-2026-012', 'sec-agro2', 'emp-nelen', 'Review Publikasi Riset', 'Penelaahan naskah ilmiah internal sebelum pengajuan seminar.', '2026-12-22', '2026-12-22', '', 'Kantor Riset', 'Belum Dimulai', '', 'Fokus pada bagian metodologi dan pembahasan hasil panen.', '2026-12-20T11:00:00+07:00', '20 Des 2026, 11:00']
  ];
}

function getSeedHistory_() {
  return [
    ['HIS-001', 'AG-2026-001', '1 Des 2026', '08:30', 'emp-farhan', 'Farhan', 'Agenda dibuat', '2026-12-01T08:30:00+07:00'],
    ['HIS-002', 'AG-2026-001', '4 Des 2026', '16:15', 'emp-farhan', 'Farhan', 'Agenda diselesaikan dengan link dokumentasi', '2026-12-04T16:15:00+07:00'],
    ['HIS-003', 'AG-2026-003', '3 Des 2026', '15:40', 'emp-tardi', 'Pak Tardi', 'Agenda diselesaikan dengan link dokumentasi', '2026-12-03T15:40:00+07:00'],
    ['HIS-004', 'AG-2026-004', '8 Des 2026', '14:20', 'emp-farhan', 'Farhan', 'Status diperbarui menjadi Dalam Proses', '2026-12-08T14:20:00+07:00']
  ];
}
