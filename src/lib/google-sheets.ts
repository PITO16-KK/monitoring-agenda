import { google, sheets_v4 } from 'googleapis';
import type { Agenda, AgendaStatus, Employee, HistoryItem, Section } from '@/types/agenda';
import {
  formatNowTimestampID,
  normalizeAndValidateDocUrl,
  VALID_STATUSES,
} from '@/lib/mock-data';

const SHEET_NAMES = {
  SECTIONS: 'SECTIONS',
  EMPLOYEES: 'EMPLOYEES',
  AGENDAS: 'AGENDAS',
  HISTORY: 'STATUS_HISTORY',
} as const;

export function isGoogleSheetsConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SPREADSHEET_ID &&
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      process.env.GOOGLE_PRIVATE_KEY
  );
}

function getSpreadsheetId(): string {
  const id = process.env.GOOGLE_SPREADSHEET_ID?.trim();
  if (!id) throw new Error('GOOGLE_SPREADSHEET_ID belum diatur di environment variables.');
  return id;
}

function getSheetsClient(): sheets_v4.Sheets {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !rawKey) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_EMAIL atau GOOGLE_PRIVATE_KEY belum diatur.');
  }

  // Handle quotes & escaped \n from .env.local or Vercel Environment Variables
  const trimmedKey = rawKey.trim().replace(/^["']|["']$/g, '');
  const privateKey = trimmedKey.replace(/\\n/g, '\n');

  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    throw new Error(
      'GOOGLE_PRIVATE_KEY bukan format PEM valid (pastikan memakai field "private_key", bukan "private_key_id").'
    );
  }

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  return google.sheets({ version: 'v4', auth });
}

function toBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'ya';
}

function indexMap(headerRow: unknown[]): Record<string, number> {
  const map: Record<string, number> = {};
  headerRow.forEach((h, idx) => {
    map[String(h ?? '').trim()] = idx;
  });
  return map;
}

function normalizeDateString(val: unknown): string {
  const str = String(val ?? '').trim().replace(/^'/, '');
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return str;
}

function colNumberToLetter(colNum: number): string {
  let n = colNum;
  let letter = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

export async function checkSheetsHealth(): Promise<{ spreadsheetName: string; spreadsheetId: string }> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'properties.title',
  });
  return {
    spreadsheetId,
    spreadsheetName: meta.data.properties?.title || 'Google Spreadsheet',
  };
}

export async function fetchAllFromGoogleSheets(): Promise<{
  spreadsheetName: string;
  sections: Section[];
  employees: Employee[];
  agendas: Agenda[];
}> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const [metaRes, batchRes] = await Promise.all([
    sheets.spreadsheets.get({ spreadsheetId, fields: 'properties.title' }),
    sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: [
        `${SHEET_NAMES.SECTIONS}!A1:E1000`,
        `${SHEET_NAMES.EMPLOYEES}!A1:E1000`,
        `${SHEET_NAMES.AGENDAS}!A1:N2000`,
        `${SHEET_NAMES.HISTORY}!A1:H5000`,
      ],
    }),
  ]);

  const valueRanges = batchRes.data.valueRanges || [];
  const secRows = valueRanges[0]?.values || [];
  const empRows = valueRanges[1]?.values || [];
  const agRows = valueRanges[2]?.values || [];
  const histRows = valueRanges[3]?.values || [];

  const sections: Section[] = [];
  if (secRows.length >= 2) {
    const col = indexMap(secRows[0]);
    for (const r of secRows.slice(1)) {
      const id = String(r[col.id] ?? '').trim();
      if (!id) continue;
      sections.push({
        id,
        name: String(r[col.name] ?? '').trim(),
        color: String(r[col.color] ?? '#12503B').trim(),
        backgroundColor: String(r[col.backgroundColor] ?? '#E4F0E8').trim(),
        isActive: toBool(r[col.isActive]),
      });
    }
  }

  const employees: Employee[] = [];
  if (empRows.length >= 2) {
    const col = indexMap(empRows[0]);
    for (const r of empRows.slice(1)) {
      const id = String(r[col.id] ?? '').trim();
      if (!id) continue;
      employees.push({
        id,
        name: String(r[col.name] ?? '').trim(),
        email: String(r[col.email] ?? '').trim(),
        sectionId: String(r[col.sectionId] ?? '').trim(),
        isActive: toBool(r[col.isActive]),
      });
    }
  }

  const historyMap: Record<string, HistoryItem[]> = {};
  if (histRows.length >= 2) {
    const col = indexMap(histRows[0]);
    for (const r of histRows.slice(1)) {
      const agendaId = String(r[col.agendaId] ?? '').trim();
      if (!agendaId) continue;
      if (!historyMap[agendaId]) historyMap[agendaId] = [];
      historyMap[agendaId].push({
        date: String(r[col.date] ?? '').trim(),
        time: String(r[col.time] ?? '').trim(),
        by: String(r[col.byName] ?? '').trim(),
        action: String(r[col.action] ?? '').trim(),
      });
    }
  }

  const agendas: Agenda[] = [];
  if (agRows.length >= 2) {
    const col = indexMap(agRows[0]);
    for (const r of agRows.slice(1)) {
      const id = String(r[col.id] ?? '').trim();
      if (!id) continue;
      const rawStatus = String(r[col.status] ?? 'Belum Dimulai').trim() as AgendaStatus;
      const status: AgendaStatus = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'Belum Dimulai';
      const docUrlRaw = String(r[col.documentationUrl] ?? '').trim();
      agendas.push({
        id,
        sectionId: String(r[col.sectionId] ?? '').trim(),
        employeeId: String(r[col.employeeId] ?? '').trim(),
        title: String(r[col.title] ?? '').trim(),
        description: String(r[col.description] ?? '').trim(),
        startDate: normalizeDateString(r[col.startDate]),
        targetEndDate: normalizeDateString(r[col.targetEndDate]),
        actualEndDate: normalizeDateString(r[col.actualEndDate]) || null,
        location: String(r[col.location] ?? 'Kantor Riset').trim(),
        status,
        documentationUrl: docUrlRaw || null,
        notes: String(r[col.notes] ?? '').trim(),
        createdAt: String(r[col.createdAt] ?? '').trim(),
        updatedAt: String(r[col.updatedAt] ?? '-').trim(),
        history: historyMap[id] || [],
      });
    }
  }

  return {
    spreadsheetName: metaRes.data.properties?.title || 'RISET — Database Monitoring Agenda',
    sections,
    employees,
    agendas,
  };
}

export async function updateAgendaStatusInSheets(params: {
  agendaId: string;
  actorEmployeeId?: string;
  actorEmail: string;
  actorName?: string;
  isAdmin?: boolean;
  status: AgendaStatus;
  documentationUrl?: string | null;
}): Promise<{ ok: true; agenda: Agenda } | { ok: false; statusCode: number; error: string }> {
  const { agendaId, actorEmployeeId, actorEmail, actorName, isAdmin = false, status, documentationUrl } = params;

  if (!VALID_STATUSES.includes(status)) {
    return { ok: false, statusCode: 400, error: `Status tidak valid: ${status}` };
  }

  const normalizedActorEmail = actorEmail.trim().toLowerCase();
  if (!normalizedActorEmail) {
    return { ok: false, statusCode: 401, error: 'Email sesi tidak valid.' };
  }

  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const snapshot = await fetchAllFromGoogleSheets();

  // Resolve actor strictly by verified session email against active EMPLOYEES
  const matchedActor = snapshot.employees.find(
    (e) => e.isActive && e.email.trim().toLowerCase() === normalizedActorEmail
  );

  if (!isAdmin) {
    if (!matchedActor) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Akses ditolak: hanya PIC pemilik agenda yang terdaftar yang dapat mengubah status.',
      };
    }
    if (
      actorEmployeeId &&
      !actorEmployeeId.startsWith('viewer:') &&
      matchedActor.id !== actorEmployeeId
    ) {
      return { ok: false, statusCode: 403, error: 'Identitas sesi tidak sesuai dengan data pegawai.' };
    }
  }

  const agendaIndex = snapshot.agendas.findIndex((a) => a.id === agendaId);
  if (agendaIndex === -1) {
    return { ok: false, statusCode: 404, error: `Agenda tidak ditemukan: ${agendaId}` };
  }
  const agenda = snapshot.agendas[agendaIndex];

  // Strict ownership rule for non-admins: ONLY verified email -> employeeId owner may edit
  // (same sectionId NEVER grants edit permission). Admins may override any agenda status.
  const isOwner = Boolean(matchedActor && agenda.employeeId === matchedActor.id);
  if (!isAdmin && !isOwner) {
    const sameSection = Boolean(matchedActor?.sectionId && matchedActor.sectionId === agenda.sectionId);
    return {
      ok: false,
      statusCode: 403,
      error: sameSection
        ? 'Akses ditolak: meskipun berada dalam bagian yang sama, hanya PIC pemilik agenda yang dapat mengubah status.'
        : 'Akses ditolak: hanya PIC pemilik agenda yang dapat mengubah status.',
    };
  }

  // Validate that agenda section exists in master SECTIONS
  const sectionExists = snapshot.sections.some((s) => s.id === agenda.sectionId);
  if (!sectionExists) {
    return { ok: false, statusCode: 400, error: 'Validasi gagal: bagian agenda tidak terdaftar pada master bagian.' };
  }

  const auditActorId = matchedActor?.id || `admin:${normalizedActorEmail}`;
  const auditActorName =
    matchedActor?.name || actorName?.trim() || normalizedActorEmail.split('@')[0] || 'Admin';
  const adminSuffix = isAdmin && !isOwner ? ' (oleh Admin)' : '';

  let normalizedDocUrl: string | null = null;
  if (status === 'Selesai') {
    const check = normalizeAndValidateDocUrl(documentationUrl);
    if (!check.valid) {
      return { ok: false, statusCode: 400, error: check.error };
    }
    normalizedDocUrl = check.url;
  }

  // Locate exact row in AGENDAS sheet (header = row 1)
  const agSheetRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${SHEET_NAMES.AGENDAS}!A1:N2000`,
  });
  const rows = agSheetRes.data.values || [];
  if (rows.length < 2) {
    return { ok: false, statusCode: 404, error: 'Data agenda pada spreadsheet kosong.' };
  }

  const col = indexMap(rows[0]);
  let rowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][col.id] ?? '').trim() === agendaId) {
      rowNumber = i + 1;
      break;
    }
  }
  if (rowNumber === -1) {
    return { ok: false, statusCode: 404, error: `Baris agenda tidak ditemukan: ${agendaId}` };
  }

  const ts = formatNowTimestampID();
  const nextActualEnd = status === 'Selesai' ? agenda.actualEndDate || ts.isoDate : '';
  const statusChanged = agenda.status !== status;

  const updates: { range: string; values: string[][] }[] = [
    {
      range: `${SHEET_NAMES.AGENDAS}!${colNumberToLetter(col.actualEndDate + 1)}${rowNumber}`,
      values: [[nextActualEnd ? `'${nextActualEnd}` : '']],
    },
    {
      range: `${SHEET_NAMES.AGENDAS}!${colNumberToLetter(col.status + 1)}${rowNumber}`,
      values: [[status]],
    },
    {
      range: `${SHEET_NAMES.AGENDAS}!${colNumberToLetter(col.documentationUrl + 1)}${rowNumber}`,
      values: [[normalizedDocUrl || '']],
    },
    {
      range: `${SHEET_NAMES.AGENDAS}!${colNumberToLetter(col.updatedAt + 1)}${rowNumber}`,
      values: [[ts.full]],
    },
  ];

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: updates,
    },
  });

  // Append audit entry to STATUS_HISTORY
  let actionText = `Status diperbarui menjadi ${status}`;
  if (statusChanged) {
    actionText =
      status === 'Selesai'
        ? normalizedDocUrl
          ? 'Agenda diselesaikan dengan link dokumentasi'
          : 'Agenda diselesaikan'
        : `Status diperbarui menjadi ${status}`;
  } else if (status === 'Selesai') {
    actionText = normalizedDocUrl
      ? 'Link dokumentasi penyelesaian diperbarui'
      : 'Link dokumentasi dihapus';
  }

  const histId = `HIS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${SHEET_NAMES.HISTORY}!A:H`,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [[histId, agendaId, ts.date, ts.time, auditActorId, auditActorName, `${actionText}${adminSuffix}`, ts.isoFull]],
    },
  });

  const updatedAgenda: Agenda = {
    ...agenda,
    status,
    actualEndDate: nextActualEnd || null,
    documentationUrl: normalizedDocUrl,
    updatedAt: ts.full,
  };

  return { ok: true, agenda: updatedAgenda };
}

export async function deleteAgendaInSheets(params: {
  agendaId: string;
  adminEmail: string;
  adminName?: string;
}): Promise<{ ok: true; deletedId: string } | { ok: false; statusCode: number; error: string }> {
  const { agendaId, adminEmail, adminName } = params;
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const [metaRes, agSheetRes] = await Promise.all([
    sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'sheets.properties(sheetId,title)',
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${SHEET_NAMES.AGENDAS}!A1:N2000`,
    }),
  ]);

  const agendasSheetMeta = metaRes.data.sheets?.find(
    (s) => s.properties?.title === SHEET_NAMES.AGENDAS
  );
  const agendasSheetId = agendasSheetMeta?.properties?.sheetId;
  if (typeof agendasSheetId !== 'number') {
    return { ok: false, statusCode: 500, error: 'Tab AGENDAS tidak ditemukan di Spreadsheet.' };
  }

  const rows = agSheetRes.data.values || [];
  if (rows.length < 2) {
    return { ok: false, statusCode: 404, error: 'Data agenda pada spreadsheet kosong.' };
  }

  const col = indexMap(rows[0]);
  let rowIndexZeroBased = -1;
  let deletedTitle = agendaId;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][col.id] ?? '').trim() === agendaId) {
      rowIndexZeroBased = i; // 0-based index in sheet (header is 0)
      deletedTitle = String(rows[i][col.title] ?? agendaId).trim() || agendaId;
      break;
    }
  }

  if (rowIndexZeroBased === -1) {
    return { ok: false, statusCode: 404, error: `Agenda tidak ditemukan: ${agendaId}` };
  }

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: agendasSheetId,
              dimension: 'ROWS',
              startIndex: rowIndexZeroBased,
              endIndex: rowIndexZeroBased + 1,
            },
          },
        },
      ],
    },
  });

  // Record audit trail in STATUS_HISTORY
  const ts = formatNowTimestampID();
  const histId = `HIS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const cleanAdminEmail = adminEmail.trim().toLowerCase();
  const actorLabel = adminName?.trim() || cleanAdminEmail;
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${SHEET_NAMES.HISTORY}!A:H`,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [[
        histId,
        agendaId,
        ts.date,
        ts.time,
        `admin:${cleanAdminEmail}`,
        actorLabel,
        `Agenda dihapus oleh Admin: ${deletedTitle}`,
        ts.isoFull,
      ]],
    },
  });

  return { ok: true, deletedId: agendaId };
}

export async function setEmployeeActiveInSheets(params: {
  employeeId: string;
  isActive: boolean;
  adminEmail: string;
}): Promise<{ ok: true; employee: Employee } | { ok: false; statusCode: number; error: string }> {
  const { employeeId, isActive, adminEmail } = params;
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const empRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${SHEET_NAMES.EMPLOYEES}!A1:E1000`,
  });
  const rows = empRes.data.values || [];
  if (rows.length < 2) {
    return { ok: false, statusCode: 404, error: 'Data pegawai kosong.' };
  }

  const col = indexMap(rows[0]);
  let rowNumber = -1;
  let targetRow: unknown[] | null = null;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][col.id] ?? '').trim() === employeeId) {
      rowNumber = i + 1;
      targetRow = rows[i];
      break;
    }
  }

  if (rowNumber === -1 || !targetRow) {
    return { ok: false, statusCode: 404, error: `Pegawai tidak ditemukan: ${employeeId}` };
  }

  const targetEmail = String(targetRow[col.email] ?? '').trim().toLowerCase();
  if (!isActive && targetEmail === adminEmail.trim().toLowerCase()) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
    };
  }

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${SHEET_NAMES.EMPLOYEES}!${colNumberToLetter(col.isActive + 1)}${rowNumber}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [[isActive ? 'TRUE' : 'FALSE']],
    },
  });

  return {
    ok: true,
    employee: {
      id: String(targetRow[col.id] ?? '').trim(),
      name: String(targetRow[col.name] ?? '').trim(),
      email: String(targetRow[col.email] ?? '').trim(),
      sectionId: String(targetRow[col.sectionId] ?? '').trim(),
      isActive,
    },
  };
}
