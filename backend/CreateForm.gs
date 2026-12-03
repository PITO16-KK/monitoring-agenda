/**
 * ============================================================================
 * RISET — Generator Otomatis Google Form Pengajuan Agenda
 * Departemen Riset PT Pupuk Kujang
 * ============================================================================
 *
 * Cara penggunaan (di editor Google Apps Script yang terikat ke Spreadsheet RISET):
 * 1. Tambahkan file script baru bernama `CreateForm` (`+` -> Script) lalu tempel kode ini.
 * 2. Pastikan `Code.gs` juga sudah ada di project Apps Script yang sama.
 * 3. Pilih fungsi `createAgendaGoogleForm` di toolbar atas, lalu klik Run.
 * 4. Setelah selesai, lihat Execution Log untuk melihat:
 *    - Link Isi Form (Published URL) -> otomatis tersimpan untuk tombol "Tambah Agenda"
 *    - Link Edit Form (Edit URL)
 *
 * Jika nanti Anda menambah Bagian baru atau Pegawai baru di Spreadsheet
 * (tab `SECTIONS` / `EMPLOYEES`), jalankan fungsi `syncFormChoicesFromMaster()`
 * untuk memperbarui pilihan dropdown di Google Form secara otomatis.
 */

const FORM_PROP_KEYS = {
  FORM_ID: 'GOOGLE_FORM_ID',
  FORM_URL: 'GOOGLE_FORM_URL',
  FORM_EDIT_URL: 'GOOGLE_FORM_EDIT_URL'
};

/**
 * Membuat Google Form lengkap untuk pengajuan agenda, menautkannya ke
 * Google Spreadsheet aktif, memasang trigger sinkronisasi `onFormSubmit`,
 * dan menyimpan URL Form ke ScriptProperties agar otomatis dipakai dashboard.
 */
function createAgendaGoogleForm() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script harus dijalankan dari Google Spreadsheet (Extensions -> Apps Script).');
  }

  const sections = readSections_(ss).filter(s => s.isActive);
  const employees = readEmployees_(ss).filter(e => e.isActive);

  if (sections.length === 0) {
    throw new Error('Tab SECTIONS kosong. Pastikan master bagian sudah terisi terlebih dahulu.');
  }
  if (employees.length === 0) {
    throw new Error('Tab EMPLOYEES kosong. Pastikan master pegawai sudah terisi terlebih dahulu.');
  }

  const form = FormApp.create('RISET — Pengajuan Agenda Kegiatan Departemen Riset');
  form
    .setTitle('Pengajuan Agenda Kegiatan — Departemen Riset')
    .setDescription(
      'Formulir pengajuan agenda pekerjaan PT Pupuk Kujang (Departemen Riset).\n' +
      'Data yang dikirim akan otomatis masuk ke Kalender Monitoring Kegiatan Berbasis Bagian.\n\n' +
      'Catatan: Pastikan Bagian yang dipilih sesuai dengan penugasan PIC.'
    )
    .setCollectEmail(true)
    .setConfirmationMessage(
      'Terima kasih! Agenda kegiatan Anda telah tercatat dan otomatis disinkronkan ke Kalender Monitoring RISET.'
    )
    .setAllowResponseEdits(false);

  // 1. Bagian (dinamis dari tab SECTIONS)
  const sectionChoices = sections.map(s => s.name);
  form.addListItem()
    .setTitle('Bagian')
    .setHelpText('Pilih bagian pekerjaan yang sesuai dengan penugasan PIC.')
    .setChoiceValues(sectionChoices)
    .setRequired(true);

  // 2. Nama PIC (dinamis dari tab EMPLOYEES, menyertakan email agar unik & tervalidasi)
  const employeeChoices = buildEmployeeChoiceLabels_(employees, sections);
  form.addListItem()
    .setTitle('Nama PIC')
    .setHelpText('Pilih pegawai yang bertanggung jawab sebagai pemilik agenda (hak ubah status hanya dimiliki PIC ini).')
    .setChoiceValues(employeeChoices)
    .setRequired(true);

  // 3. Nama Kegiatan
  form.addTextItem()
    .setTitle('Nama Kegiatan')
    .setHelpText('Contoh: Monitoring Greenhouse, Penyusunan Laporan Riset, Evaluasi Anggaran.')
    .setRequired(true);

  // 4. Deskripsi Kegiatan
  form.addParagraphTextItem()
    .setTitle('Deskripsi Kegiatan')
    .setHelpText('Jelaskan ruang lingkup, tujuan, atau aktivitas utama yang akan dilaksanakan.')
    .setRequired(true);

  // 5. Tanggal Mulai
  form.addDateItem()
    .setTitle('Tanggal Mulai')
    .setHelpText('Tanggal dimulainya kegiatan.')
    .setRequired(true);

  // 6. Target Selesai
  form.addDateItem()
    .setTitle('Target Selesai')
    .setHelpText('Tanggal target penyelesaian kegiatan (isi sama dengan Tanggal Mulai jika hanya 1 hari).')
    .setRequired(true);

  // 7. Lokasi Kegiatan
  form.addTextItem()
    .setTitle('Lokasi Kegiatan')
    .setHelpText('Contoh: Kantor Riset, Greenhouse Riset, Lahan Uji B2, Laboratorium Agronomi.')
    .setRequired(true);

  // 8. Status Awal
  form.addMultipleChoiceItem()
    .setTitle('Status Awal')
    .setHelpText('Pilih status awal agenda saat diajukan.')
    .setChoiceValues(['Belum Dimulai', 'Dalam Proses'])
    .setRequired(true);

  // 9. Catatan (opsional)
  form.addParagraphTextItem()
    .setTitle('Catatan')
    .setHelpText('Informasi tambahan, referensi dokumen, atau persyaratan khusus (opsional).')
    .setRequired(false);

  // Tautkan jawaban Google Form langsung ke Spreadsheet aktif
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  // Pasang trigger sinkronisasi otomatis onFormSubmit (fungsi dari Code.gs)
  if (typeof installFormSubmitTrigger === 'function') {
    installFormSubmitTrigger();
  }

  // Simpan ID & URL Form ke ScriptProperties agar otomatis dibaca tombol "Tambah Agenda"
  const formId = form.getId();
  const publishedUrl = form.getPublishedUrl();
  const editUrl = form.getEditUrl();
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    [FORM_PROP_KEYS.FORM_ID]: formId,
    [FORM_PROP_KEYS.FORM_URL]: publishedUrl,
    [FORM_PROP_KEYS.FORM_EDIT_URL]: editUrl
  });

  Logger.log('============================================================');
  Logger.log('Google Form RISET berhasil dibuat & ditautkan ke Spreadsheet!');
  Logger.log('Link Isi Form (untuk pegawai / Tambah Agenda) : ' + publishedUrl);
  Logger.log('Link Edit Form (untuk admin)                  : ' + editUrl);
  Logger.log('Form ID                                       : ' + formId);
  Logger.log('============================================================');

  return {
    ok: true,
    formId: formId,
    publishedUrl: publishedUrl,
    editUrl: editUrl
  };
}

/**
 * Jalankan fungsi ini kapan saja setelah Anda menambah Bagian baru (tab SECTIONS)
 * atau Pegawai baru (tab EMPLOYEES) di Spreadsheet agar pilihan dropdown di
 * Google Form otomatis ikut diperbarui.
 */
function syncFormChoicesFromMaster() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  const formId = props.getProperty(FORM_PROP_KEYS.FORM_ID);
  if (!formId) {
    throw new Error('GOOGLE_FORM_ID belum tersimpan. Jalankan createAgendaGoogleForm() terlebih dahulu.');
  }

  const form = FormApp.openById(formId);
  const sections = readSections_(ss).filter(s => s.isActive);
  const employees = readEmployees_(ss).filter(e => e.isActive);

  const sectionChoices = sections.map(s => s.name);
  const employeeChoices = buildEmployeeChoiceLabels_(employees, sections);

  const items = form.getItems(FormApp.ItemType.LIST);
  items.forEach(item => {
    const title = item.getTitle();
    if (title === 'Bagian' && sectionChoices.length > 0) {
      item.asListItem().setChoiceValues(sectionChoices);
    } else if (title === 'Nama PIC' && employeeChoices.length > 0) {
      item.asListItem().setChoiceValues(employeeChoices);
    }
  });

  Logger.log(
    'Pilihan dropdown Google Form berhasil disinkronkan: ' +
    sectionChoices.length + ' bagian, ' + employeeChoices.length + ' pegawai.'
  );
  return {
    ok: true,
    sectionsCount: sectionChoices.length,
    employeesCount: employeeChoices.length
  };
}

function buildEmployeeChoiceLabels_(employees, sections) {
  const secById = {};
  sections.forEach(s => { secById[s.id] = s.name; });
  return employees.map(e => {
    const secName = secById[e.sectionId] || e.sectionId;
    return e.name + ' (' + secName + ') — ' + e.email;
  });
}
