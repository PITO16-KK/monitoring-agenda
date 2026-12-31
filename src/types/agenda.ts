export type AgendaStatus = 'Belum Dimulai' | 'Dalam Proses' | 'Selesai';

export interface Section {
  id: string;
  name: string;
  color: string;
  backgroundColor: string;
  isActive: boolean;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  sectionId: string;
  isActive: boolean;
}

export interface HistoryItem {
  date: string;
  time: string;
  by: string;
  action: string;
}

export interface Agenda {
  id: string;
  sectionId: string;
  employeeId: string;
  title: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  targetEndDate: string; // YYYY-MM-DD
  actualEndDate: string | null; // YYYY-MM-DD | null
  location: string;
  status: AgendaStatus;
  documentationUrl: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  history?: HistoryItem[];
}

export interface BootstrapResponse {
  ok: boolean;
  source: 'google-sheets' | 'mock';
  spreadsheetName?: string;
  syncedAt: string;
  googleFormUrl: string;
  currentUser?: Employee;
  isAdmin?: boolean;
  sections: Section[];
  employees: Employee[];
  agendas: Agenda[];
  warning?: string;
}
