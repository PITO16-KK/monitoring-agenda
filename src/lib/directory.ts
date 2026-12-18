import { fetchAllFromGoogleSheets, isGoogleSheetsConfigured } from '@/lib/google-sheets';
import { DEFAULT_AGENDAS, DEFAULT_EMPLOYEES, DEFAULT_SECTIONS } from '@/lib/mock-data';
import type { Agenda, Employee, Section } from '@/types/agenda';

export interface DirectorySnapshot {
  source: 'google-sheets' | 'mock';
  spreadsheetName?: string;
  googleFormUrl: string;
  sections: Section[];
  employees: Employee[];
  agendas: Agenda[];
  warning?: string;
}

export function normalizeEmail(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase();
}

export function findActiveEmployeeByEmail(
  employees: Employee[],
  email: string | null | undefined
): Employee | null {
  const target = normalizeEmail(email);
  if (!target) return null;
  return employees.find((emp) => emp.isActive && normalizeEmail(emp.email) === target) || null;
}

export function findActiveEmployeeById(
  employees: Employee[],
  id: string | null | undefined
): Employee | null {
  const target = String(id ?? '').trim();
  if (!target) return null;
  return employees.find((emp) => emp.isActive && emp.id === target) || null;
}

/**
 * Loads the active sections, employees, and agendas from Google Sheets
 * when configured, falling back to local mock seed data on error or unconfigured setups.
 */
export async function loadDirectorySnapshot(): Promise<DirectorySnapshot> {
  const googleFormUrl =
    process.env.NEXT_PUBLIC_GOOGLE_FORM_URL?.trim() || 'https://docs.google.com/forms/';

  if (!isGoogleSheetsConfigured()) {
    return {
      source: 'mock',
      googleFormUrl,
      sections: DEFAULT_SECTIONS,
      employees: DEFAULT_EMPLOYEES,
      agendas: DEFAULT_AGENDAS,
    };
  }

  try {
    const live = await fetchAllFromGoogleSheets();
    return {
      source: 'google-sheets',
      spreadsheetName: live.spreadsheetName,
      googleFormUrl,
      sections: live.sections.length > 0 ? live.sections : DEFAULT_SECTIONS,
      employees: live.employees.length > 0 ? live.employees : DEFAULT_EMPLOYEES,
      agendas: live.agendas,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal membaca Google Spreadsheet.';
    return {
      source: 'mock',
      googleFormUrl,
      sections: DEFAULT_SECTIONS,
      employees: DEFAULT_EMPLOYEES,
      agendas: DEFAULT_AGENDAS,
      warning: `Gagal terhubung ke Google Sheets (${message}). Menampilkan data fallback.`,
    };
  }
}
