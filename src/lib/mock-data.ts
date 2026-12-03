import type { Agenda, AgendaStatus, Employee, Section } from '@/types/agenda';

export const TODAY_STR = '2026-12-01';

export const VALID_STATUSES: AgendaStatus[] = ['Belum Dimulai', 'Dalam Proses', 'Selesai'];

export const STATUS_STYLES: Record<AgendaStatus, string> = {
  'Belum Dimulai': 'bg-status-pending text-on-status-pending',
  'Dalam Proses': 'bg-status-progress text-on-status-progress',
  Selesai: 'bg-status-done text-on-status-done',
};

export const STATUS_DOT_COLORS: Record<AgendaStatus, string> = {
  'Belum Dimulai': '#53625A',
  'Dalam Proses': '#002E6A',
  Selesai: '#215C46',
};

export const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAY_SHORT_MON_FIRST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
export const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const DEFAULT_SECTIONS: Section[] = [
  { id: 'sec-admin', name: 'Administrator', color: '#002E6A', backgroundColor: '#D8E2FF', isActive: true },
  { id: 'sec-agro1', name: 'Agrotech 1', color: '#12503B', backgroundColor: '#E4F0E8', isActive: true },
  { id: 'sec-agro2', name: 'Agrotech 2', color: '#6E3900', backgroundColor: '#FFEDE3', isActive: true },
  { id: 'sec-resource', name: 'Resource', color: '#3F008E', backgroundColor: '#EADDFF', isActive: true },
];

export const DEFAULT_EMPLOYEES: Employee[] = [
  { id: 'emp-farhan', name: 'Farhan', email: 'farhan@pupuk-kujang.co.id', sectionId: 'sec-admin', isActive: true },
  { id: 'emp-dina', name: 'Dina Pratiwi', email: 'dina.pratiwi@pupuk-kujang.co.id', sectionId: 'sec-admin', isActive: true },
  { id: 'emp-tardi', name: 'Pak Tardi', email: 'tardi@pupuk-kujang.co.id', sectionId: 'sec-agro1', isActive: true },
  { id: 'emp-hendra', name: 'Pak Hendra', email: 'hendra@pupuk-kujang.co.id', sectionId: 'sec-agro1', isActive: true },
  { id: 'emp-nelen', name: 'Bu Nelen', email: 'nelen@pupuk-kujang.co.id', sectionId: 'sec-agro2', isActive: true },
  { id: 'emp-rizky', name: 'Rizky Pratama', email: 'rizky.pratama@pupuk-kujang.co.id', sectionId: 'sec-agro2', isActive: true },
  { id: 'emp-gunes', name: 'Pak Gunes', email: 'gunes@pupuk-kujang.co.id', sectionId: 'sec-resource', isActive: true },
  { id: 'emp-sinta', name: 'Sinta Maharani', email: 'sinta.maharani@pupuk-kujang.co.id', sectionId: 'sec-resource', isActive: true },
];

export const DEFAULT_AGENDAS: Agenda[] = [
  {
    id: 'AG-2026-001',
    sectionId: 'sec-admin',
    employeeId: 'emp-farhan',
    title: 'Penyusunan Laporan Riset',
    description: 'Penyusunan draf akhir laporan uji coba formulasi pupuk organik NPK untuk kuartal IV.',
    startDate: '2026-12-01',
    targetEndDate: '2026-12-04',
    actualEndDate: '2026-12-04',
    location: 'Kantor Riset',
    status: 'Selesai',
    documentationUrl: 'https://drive.google.com/drive/folders/laporan-riset-q4-2026',
    notes: 'Lampiran data uji laboratorium telah divalidasi oleh Kepala Sub-Lab.',
    createdAt: '2026-12-01T08:30:00+07:00',
    updatedAt: '4 Des 2026, 16:15',
  },
  {
    id: 'AG-2026-002',
    sectionId: 'sec-agro2',
    employeeId: 'emp-nelen',
    title: 'Evaluasi Hasil Panen',
    description: 'Analisis bobot gabah kering panen dan efisiensi serapan nitrogen pada petak percobaan.',
    startDate: '2026-12-02',
    targetEndDate: '2026-12-05',
    actualEndDate: null,
    location: 'Laboratorium Agronomi',
    status: 'Dalam Proses',
    documentationUrl: null,
    notes: 'Menunggu hasil pengeringan oven sampel blok C.',
    createdAt: '2026-12-01T09:00:00+07:00',
    updatedAt: '3 Des 2026, 11:20',
  },
  {
    id: 'AG-2026-003',
    sectionId: 'sec-agro1',
    employeeId: 'emp-tardi',
    title: 'Monitoring Greenhouse',
    description: 'Kalibrasi sensor kelembapan tanah, suhu ruang kaca, dan jadwal irigasi tetes.',
    startDate: '2026-12-03',
    targetEndDate: '2026-12-03',
    actualEndDate: '2026-12-03',
    location: 'Greenhouse Riset',
    status: 'Selesai',
    documentationUrl: 'https://drive.google.com/drive/folders/dokumentasi-greenhouse-des-2026',
    notes: 'Seluruh sensor beroperasi dalam batas toleransi normal.',
    createdAt: '2026-12-02T14:00:00+07:00',
    updatedAt: '3 Des 2026, 15:40',
  },
  {
    id: 'AG-2026-004',
    sectionId: 'sec-admin',
    employeeId: 'emp-farhan',
    title: 'Rekapitulasi Data Tanaman',
    description: 'Melakukan rekapitulasi data pertumbuhan tanaman dan menyusun dokumentasi hasil pengamatan sebagai bahan laporan penelitian.',
    startDate: '2026-12-07',
    targetEndDate: '2026-12-10',
    actualEndDate: null,
    location: 'Kantor Riset',
    status: 'Dalam Proses',
    documentationUrl: null,
    notes: 'Prioritaskan validasi data tinggi tanaman dan indeks klorofil dari lahan uji B2.',
    createdAt: '2026-12-04T09:15:00+07:00',
    updatedAt: '8 Des 2026, 14:20',
  },
  {
    id: 'AG-2026-005',
    sectionId: 'sec-resource',
    employeeId: 'emp-gunes',
    title: 'Evaluasi Anggaran',
    description: 'Melakukan evaluasi penggunaan anggaran kegiatan riset dan mencocokkan realisasi pengeluaran dengan rencana anggaran.',
    startDate: '2026-12-09',
    targetEndDate: '2026-12-11',
    actualEndDate: null,
    location: 'Kantor Riset',
    status: 'Dalam Proses',
    documentationUrl: null,
    notes: 'Dokumen realisasi pengadaan reagen Q4 dilampirkan sebagai referensi.',
    createdAt: '2026-12-05T08:45:00+07:00',
    updatedAt: '9 Des 2026, 10:05',
  },
  {
    id: 'AG-2026-013',
    sectionId: 'sec-admin',
    employeeId: 'emp-dina',
    title: 'Koordinasi Arsip Dokumen Riset',
    description: 'Pengarsipan berita acara uji laboratorium dan sinkronisasi dokumen administrasi lintas bagian riset.',
    startDate: '2026-12-09',
    targetEndDate: '2026-12-10',
    actualEndDate: null,
    location: 'Ruang Arsip Riset',
    status: 'Dalam Proses',
    documentationUrl: null,
    notes: 'Pastikan seluruh formulir persetujuan uji lapangan telah terindeks.',
    createdAt: '2026-12-06T09:00:00+07:00',
    updatedAt: '9 Des 2026, 09:30',
  },
  {
    id: 'AG-2026-006',
    sectionId: 'sec-agro2',
    employeeId: 'emp-nelen',
    title: 'Rapat Koordinasi',
    description: 'Sinkronisasi jadwal uji multilokasi bersama tim lapangan dan divisi produksi.',
    startDate: '2026-12-14',
    targetEndDate: '2026-12-14',
    actualEndDate: null,
    location: 'Ruang Rapat Riset',
    status: 'Belum Dimulai',
    documentationUrl: null,
    notes: 'Agenda pembahasan mencakup alokasi lahan dan jadwal pengiriman sampel.',
    createdAt: '2026-12-05T13:10:00+07:00',
    updatedAt: '5 Des 2026, 13:10',
  },
  {
    id: 'AG-2026-007',
    sectionId: 'sec-agro1',
    employeeId: 'emp-tardi',
    title: 'Observasi Tanaman',
    description: 'Pengamatan respons pertumbuhan fase vegetatif minggu ke-4 pada varietas padi unggulan.',
    startDate: '2026-12-15',
    targetEndDate: '2026-12-18',
    actualEndDate: null,
    location: 'Lahan Uji B2',
    status: 'Dalam Proses',
    documentationUrl: null,
    notes: 'Pengambilan sampel dilakukan setiap pagi pukul 07.30 WIB.',
    createdAt: '2026-12-10T11:00:00+07:00',
    updatedAt: '15 Des 2026, 09:30',
  },
  {
    id: 'AG-2026-008',
    sectionId: 'sec-agro2',
    employeeId: 'emp-rizky',
    title: 'Uji Kualitas Tanah',
    description: 'Pengujian pH, C-organik, dan kadar hara makro sampel tanah lahan uji.',
    startDate: '2026-12-21',
    targetEndDate: '2026-12-23',
    actualEndDate: null,
    location: 'Laboratorium Kimia Tanah',
    status: 'Dalam Proses',
    documentationUrl: null,
    notes: 'Gunakan metode spektrofotometri standar ISO.',
    createdAt: '2026-12-18T15:00:00+07:00',
    updatedAt: '21 Des 2026, 08:50',
  },
  {
    id: 'AG-2026-009',
    sectionId: 'sec-admin',
    employeeId: 'emp-farhan',
    title: 'Validasi Data Lab',
    description: 'Verifikasi hasil analisis spektrofotometri bersama analis kimia.',
    startDate: '2026-12-22',
    targetEndDate: '2026-12-22',
    actualEndDate: null,
    location: 'Kantor Riset',
    status: 'Belum Dimulai',
    documentationUrl: null,
    notes: 'Bawa lembar kerja kalibrasi bulan Desember.',
    createdAt: '2026-12-19T10:00:00+07:00',
    updatedAt: '19 Des 2026, 10:00',
  },
  {
    id: 'AG-2026-010',
    sectionId: 'sec-agro1',
    employeeId: 'emp-hendra',
    title: 'Perawatan Alat Uji',
    description: 'Pembersihan berkala dan pengecekan pompa nutrisi greenhouse.',
    startDate: '2026-12-22',
    targetEndDate: '2026-12-22',
    actualEndDate: null,
    location: 'Greenhouse Riset',
    status: 'Belum Dimulai',
    documentationUrl: null,
    notes: 'Pastikan filter irigasi diganti sebelum libur akhir tahun.',
    createdAt: '2026-12-19T14:15:00+07:00',
    updatedAt: '19 Des 2026, 14:15',
  },
  {
    id: 'AG-2026-011',
    sectionId: 'sec-resource',
    employeeId: 'emp-sinta',
    title: 'Audit Inventaris Reagen',
    description: 'Pencatatan stok bahan kimia laboratorium akhir tahun.',
    startDate: '2026-12-22',
    targetEndDate: '2026-12-23',
    actualEndDate: null,
    location: 'Gudang Reagen',
    status: 'Belum Dimulai',
    documentationUrl: null,
    notes: 'Cocokkan kartu stok fisik dengan sistem logistik.',
    createdAt: '2026-12-20T09:20:00+07:00',
    updatedAt: '20 Des 2026, 09:20',
  },
  {
    id: 'AG-2026-012',
    sectionId: 'sec-agro2',
    employeeId: 'emp-nelen',
    title: 'Review Publikasi Riset',
    description: 'Penelaahan naskah ilmiah internal sebelum pengajuan seminar.',
    startDate: '2026-12-22',
    targetEndDate: '2026-12-22',
    actualEndDate: null,
    location: 'Kantor Riset',
    status: 'Belum Dimulai',
    documentationUrl: null,
    notes: 'Fokus pada bagian metodologi dan pembahasan hasil panen.',
    createdAt: '2026-12-20T11:00:00+07:00',
    updatedAt: '20 Des 2026, 11:00',
  },
];

export function parseDate(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatFullDateID(str: string): string {
  const d = parseDate(str);
  return `${DAY_NAMES_ID[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDateID(str: string): string {
  const d = parseDate(str);
  return `${d.getDate()} ${MONTH_SHORT_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function getDurationDays(startStr: string, endStr: string): number {
  const s = parseDate(startStr);
  const e = parseDate(endStr);
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
}

export function getInitials(name: string): string {
  const parts = String(name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const cleaned = String(hex || '#24332D').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `rgba(36, 51, 45, ${alpha})`;
  }
  const full = cleaned.length === 3 ? cleaned.split('').map((c) => c + c).join('') : cleaned;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getSectionStyle(section?: Section | null) {
  const backgroundColor = section?.backgroundColor || '#F0F3F1';
  const color = section?.color || '#24332D';
  const borderColor = hexToRgba(color, 0.25);
  return { backgroundColor, color, borderColor };
}

export function normalizeAndValidateDocUrl(raw: string | null | undefined): {
  valid: boolean;
  url: string | null;
  error: string;
} {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { valid: true, url: null, error: '' };
  const lower = trimmed.toLowerCase();
  const hasHttp = lower.startsWith('http://') || lower.startsWith('https://');
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !hasHttp) {
    return { valid: false, url: null, error: 'Gunakan tautan http:// atau https:// yang valid.' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, url: null, error: 'Tautan tidak boleh mengandung spasi.' };
  }
  const candidate = hasHttp ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, url: null, error: 'Gunakan tautan http:// atau https:// yang valid.' };
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { valid: false, url: null, error: 'Format tautan tidak valid (contoh: https://drive.google.com/...).' };
    }
    return { valid: true, url: parsed.href, error: '' };
  } catch {
    return { valid: false, url: null, error: 'Format tautan tidak valid (contoh: https://drive.google.com/...).' };
  }
}

export function formatNowTimestampID() {
  const now = new Date();
  const wibStr = now.toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', hour12: false });
  // en-GB format: DD/MM/YYYY, HH:MM:SS
  const [datePart, timePart] = wibStr.split(', ');
  const [dd, mm, yyyy] = datePart.split('/').map(Number);
  const [hh, min] = timePart.split(':');
  const dateLabel = `${dd} ${MONTH_SHORT_ID[mm - 1]} ${yyyy}`;
  return {
    date: dateLabel,
    time: `${hh}:${min}`,
    full: `${dateLabel}, ${hh}:${min}`,
    isoDate: `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`,
    isoFull: now.toISOString(),
  };
}
