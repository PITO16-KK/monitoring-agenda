/**
 * ============================================================================
 * RISET — Auto-Sync Google Form -> Google Spreadsheet
 * Departemen Riset PT Pupuk Kujang
 * ============================================================================
 *
 * Script ringkas khusus sinkronisasi Google Form ke 4 tab Spreadsheet:
 * - SECTIONS        : id | name | color | backgroundColor | isActive
 * - EMPLOYEES       : id | name | email | sectionId | isActive
 * - AGENDAS         : id | sectionId | employeeId | title | description |
 *                     startDate | targetEndDate | actualEndDate | location |
 *                     status | documentationUrl | notes | createdAt | updatedAt
 * - STATUS_HISTORY  : historyId | agendaId | date | time | byEmployeeId |
 *                     byName | action | createdAt
 */

const SHEET_NAMES = {
  SECTIONS: 'SECTIONS',
  EMPLOYEES: 'EMPLOYEES',
  AGENDAS: 'AGENDAS',
  HISTORY: 'STATUS_HISTORY'
};

const VALID_STATUSES = ['Belum Dimulai', 'Dalam Proses', 'Selesai'];
const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Pasang trigger otomatis onFormSubmit (cukup jalankan sekali).
 */
function installFormSubmitTrigger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'onFormSubmit');
  if (exists) {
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
 * Trigger otomatis saat pegawai mengirim Google Form.
 * - Email Address (Verified) -> kunci unik pemilik agenda (auto-daftar ke EMPLOYEES)
 * - Kelompok Kerja Fungsional -> dicocokkan ke master tab SECTIONS
 * - Nama PIC -> bebas ditulis pegawai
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
    let verifiedEmail = pickField_(named, ['Email Address', 'Alamat Email', 'Email', 'Email PIC']).toLowerCase();
    if (!verifiedEmail && e && e.response && typeof e.response.getRespondentEmail === 'function') {
      verifiedEmail = String(e.response.getRespondentEmail() || '').trim().toLowerCase();
    }

    const fungsiInput = pickField_(named, [
      'Kelompok Kerja Fungsional',
      'Bagian',
      'Nama Bagian',
      'Fungsi'
    ]);
    const picRaw = pickField_(named, ['Nama PIC', 'Nama Lengkap PIC', 'PIC', 'Nama Pegawai']);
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

    // 2. Cocokkan Kelompok Kerja Fungsional ke master tab SECTIONS
    const matchedSec = sections.find(
      s => s.isActive && fungsiInput && s.name.toLowerCase() === fungsiInput.toLowerCase()
    );
    if (!matchedSec) {
      Logger.log('[onFormSubmit] Dilewati: Kelompok Kerja Fungsional tidak ditemukan di SECTIONS: "' + fungsiInput + '"');
      return;
    }

    const cleanPicName = picRaw ? picRaw.split('(')[0].split('—')[0].trim() : '';

    // 3. Identifikasi pemilik agenda berdasarkan Verified Email (auto-daftar jika baru)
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
        const displayName = cleanPicName || deriveDisplayNameFromEmail_(verifiedEmail);
        emp = autoRegisterEmployee_(ss, displayName, verifiedEmail, matchedSec.id);
        Logger.log('[onFormSubmit] Pegawai baru otomatis didaftarkan ke EMPLOYEES: ' + JSON.stringify(emp));
      }
    } else if (picRaw) {
      const emailMatch = picRaw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      const picEmail = emailMatch ? emailMatch[0].toLowerCase() : '';
      emp = employees.find(x => x.isActive && picEmail && x.email.toLowerCase() === picEmail)
        || employees.find(x => x.isActive && cleanPicName && x.name.toLowerCase() === cleanPicName.toLowerCase());
    }

    if (!emp) {
      Logger.log(
        '[onFormSubmit] Dilewati: Email terverifikasi kosong dan PIC belum terdaftar. ' +
        'Pastikan Google Form Settings -> Responses -> Collect email addresses = Verified.'
      );
      return;
    }

    const startDate = parseFlexibleDateToISO_(rawStart);
    let targetEndDate = parseFlexibleDateToISO_(rawEnd) || startDate;
    if (targetEndDate < startDate) targetEndDate = startDate;

    const status = (rawStatus === 'Dalam Proses' || rawStatus === 'Belum Dimulai')
      ? rawStatus
      : 'Belum Dimulai';

    const ts = formatNowTimestampID_();
    const newId = generateNextAgendaId_(ss);

    const agendasSheet = ss.getSheetByName(SHEET_NAMES.AGENDAS);
    const newRow = [
      newId,
      matchedSec.id,
      emp.id,
      title,
      description,
      startDate,
      targetEndDate,
      '',
      location,
      status,
      '',
      notes,
      ts.isoFull,
      ts.full
    ];

    const nextRowNum = agendasSheet.getLastRow() + 1;
    agendasSheet.getRange(nextRowNum, 6, 1, 3).setNumberFormat('@');
    agendasSheet.getRange(nextRowNum, 1, 1, newRow.length).setValues([newRow]);

    appendHistoryRow_(ss, newId, emp, {
      date: ts.date,
      time: ts.time,
      action: 'Agenda dibuat melalui Google Form'
    }, ts.isoFull);

    Logger.log('[onFormSubmit] Berhasil menambahkan agenda ' + newId + ' untuk ' + emp.email);
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// ============================================================================
// HELPERS
// ============================================================================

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

  return { id: newId, name: cleanName, email: cleanEmail, sectionId: sectionId, isActive: true };
}

function deriveDisplayNameFromEmail_(email) {
  const local = String(email || '').split('@')[0] || 'Pegawai';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Pegawai';
}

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
      sectionId: String(r[col.sectionId] || '').trim(),
      isActive: toBool_(r[col.isActive])
    }));
}

function appendHistoryRow_(ss, agendaId, actor, entry, isoFull) {
  const sheet = ss.getSheetByName(SHEET_NAMES.HISTORY);
  if (!sheet) return;
  const histId = 'HIS-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  sheet.appendRow([histId, agendaId, entry.date, entry.time, actor.id, actor.name, entry.action, isoFull]);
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

function pickField_(namedValues, candidateKeys) {
  for (let i = 0; i < candidateKeys.length; i++) {
    const key = candidateKeys[i];
    if (namedValues[key] && namedValues[key][0]) {
      return String(namedValues[key][0]).trim();
    }
  }
  const keys = Object.keys(namedValues || {});
  const normalizedCandidates = candidateKeys.map(k => String(k).trim().toLowerCase());
  for (let i = 0; i < normalizedCandidates.length; i++) {
    const target = normalizedCandidates[i];
    for (let j = 0; j < keys.length; j++) {
      if (String(keys[j]).trim().toLowerCase() === target) {
        const val = namedValues[keys[j]];
        if (val && val[0]) return String(val[0]).trim();
      }
    }
  }
  return '';
}

function parseFlexibleDateToISO_(raw) {
  if (!raw) return formatNowTimestampID_().isoDate;
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, getTz_(), 'yyyy-MM-dd');
  }
  return formatNowTimestampID_().isoDate;
}

function indexMap_(headerRow) {
  const map = {};
  headerRow.forEach((h, idx) => { map[String(h).trim()] = idx; });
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
