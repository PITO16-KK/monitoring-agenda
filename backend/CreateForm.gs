/**
 * ============================================================================
 * RISET — Generator Otomatis Google Form Pengajuan Agenda (Verified Email)
 * Departemen Riset PT Pupuk Kujang
 * ============================================================================
 *
 * Cara penggunaan (di editor Google Apps Script yang terikat ke Spreadsheet RISET):
 * 1. Tempel kode ini pada file script `CreateForm.gs` bersama `Code.gs`.
 * 2. - Jika membuat Form baru: pilih fungsi `createAgendaGoogleForm`, klik Run.
 *    - Jika sudah punya Form sebelumnya dan ingin mengubah field `Nama PIC`
 *      dari dropdown menjadi isian teks (berbasis Verified Email): jalankan
 *      `migrateExistingFormToEmailBasedPic()`.
 * 3. WAJIB di tampilan Edit Google Form -> tab Settings -> Responses:
 *    pastikan "Collect email addresses" diatur ke "Verified" agar Google
 *    merekam email akun pengisi secara otomatis (tidak bisa dipalsukan).
 *
 * Jika nanti Anda menambah Bagian baru di Spreadsheet (tab `SECTIONS`),
 * jalankan `syncFormChoicesFromMaster()` agar pilihan dropdown Bagian di
 * Google Form otomatis ikut diperbarui.
 */

const FORM_PROP_KEYS = {
  FORM_ID: 'GOOGLE_FORM_ID',
  FORM_URL: 'GOOGLE_FORM_URL',
  FORM_EDIT_URL: 'GOOGLE_FORM_EDIT_URL'
};

/**
 * Membuat Google Form lengkap untuk pengajuan agenda berbasis Verified Email:
 * - Email Address (Verified) -> identitas pemilik agenda (hak edit status)
 * - Bagian (Dropdown)        -> dinamis dari master tab SECTIONS
 * - Nama Lengkap PIC (Teks)  -> bebas diisi nama masing-masing pegawai
 */
function createAgendaGoogleForm() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script harus dijalankan dari Google Spreadsheet (Extensions -> Apps Script).');
  }

  const sections = readSections_(ss).filter(s => s.isActive);
  if (sections.length === 0) {
    throw new Error('Tab SECTIONS kosong. Pastikan master bagian sudah terisi terlebih dahulu.');
  }

  const form = FormApp.create('RISET — Pengajuan Agenda Kegiatan Departemen Riset');
  form
    .setTitle('Pengajuan Agenda Kegiatan — Departemen Riset')
    .setDescription(
      'Formulir pengajuan agenda pekerjaan PT Pupuk Kujang (Departemen Riset).\n' +
      'Data yang dikirim akan otomatis masuk ke Kalender Monitoring Kegiatan Berbasis Bagian.\n\n' +
      'Penting: Email akun Google yang Anda gunakan saat mengisi formulir ini akan tercatat ' +
      'sebagai identitas pemilik agenda untuk mengubah status & mengunggah bukti selesai di dashboard.'
    )
    .setCollectEmail(true)
    .setConfirmationMessage(
      'Terima kasih! Agenda kegiatan Anda telah tercatat dan otomatis disinkronkan ke Kalender Monitoring RISET.'
    )
    .setAllowResponseEdits(false);

  // 1. Kelompok Kerja Fungsional (dinamis dari master tab SECTIONS)
  const sectionChoices = sections.map(s => s.name);
  form.addMultipleChoiceItem()
    .setTitle('Kelompok Kerja Fungsional')
    .setHelpText('Pilih Fungsi Sesuai Penugasan')
    .setChoiceValues(sectionChoices)
    .setRequired(true);

  // 2. Nama PIC (isian singkat — pegawai menulis nama sendiri; kepemilikan dikunci ke Verified Email)
  form.addTextItem()
    .setTitle('Nama PIC')
    .setHelpText(
      'Tulis nama lengkap Anda sebagai PIC kegiatan. Hak ubah status agenda otomatis terikat ' +
      'pada alamat Email Google yang terverifikasi saat mengirim formulir ini.'
    )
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
  Logger.log('Google Form RISET (Verified Email) berhasil dibuat!');
  Logger.log('Link Isi Form (untuk pegawai / Tambah Agenda) : ' + publishedUrl);
  Logger.log('Link Edit Form (untuk admin)                  : ' + editUrl);
  Logger.log('Form ID                                       : ' + formId);
  Logger.log('PENTING: Buka Link Edit Form -> Settings -> Responses ->');
  Logger.log('         Collect email addresses -> pilih "Verified".');
  Logger.log('============================================================');

  return {
    ok: true,
    formId: formId,
    publishedUrl: publishedUrl,
    editUrl: editUrl
  };
}

/**
 * Mengubah Google Form yang SUDAH ADA agar:
 * - Collect Email aktif
 * - Bagian tetap berupa dropdown dari master SECTIONS
 * - Nama PIC diubah dari dropdown menjadi isian teks singkat ("Nama Lengkap PIC")
 *
 * Cocok bila Anda tidak ingin mengganti link Google Form yang sudah dibagikan.
 */
function migrateExistingFormToEmailBasedPic() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  const formId = props.getProperty(FORM_PROP_KEYS.FORM_ID);
  if (!formId) {
    throw new Error('GOOGLE_FORM_ID belum tersimpan. Jalankan createAgendaGoogleForm() terlebih dahulu.');
  }

  const form = FormApp.openById(formId);
  form.setCollectEmail(true);

  const sections = readSections_(ss).filter(s => s.isActive);
  const sectionChoices = sections.map(s => s.name);

  let replacedPicField = false;
  const items = form.getItems();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const title = String(item.getTitle() || '').trim();
    if (
      (title === 'Kelompok Kerja Fungsional' || title === 'Bagian') &&
      sectionChoices.length > 0
    ) {
      if (item.getType() === FormApp.ItemType.LIST) {
        item.asListItem().setChoiceValues(sectionChoices);
      } else if (item.getType() === FormApp.ItemType.MULTIPLE_CHOICE) {
        item.asMultipleChoiceItem().setChoiceValues(sectionChoices);
      }
    } else if (
      (title === 'Nama PIC' || title === 'Nama Lengkap PIC') &&
      (item.getType() === FormApp.ItemType.LIST || item.getType() === FormApp.ItemType.MULTIPLE_CHOICE)
    ) {
      const idx = item.getIndex();
      form.deleteItem(item);
      const textItem = form.addTextItem()
        .setTitle('Nama PIC')
        .setHelpText(
          'Tulis nama lengkap Anda sebagai PIC kegiatan. Hak ubah status agenda otomatis terikat ' +
          'pada alamat Email Google yang terverifikasi saat mengirim formulir ini.'
        )
        .setRequired(true);
      form.moveItem(textItem.getIndex(), idx);
      replacedPicField = true;
    }
  }

  Logger.log(
    'Migrasi form selesai. Pilihan Kelompok Kerja Fungsional disinkronkan (' + sectionChoices.length + ' bagian). ' +
    (replacedPicField
      ? 'Field Nama PIC berhasil diubah menjadi isian teks singkat.'
      : 'Field Nama PIC sudah berupa isian teks singkat.')
  );
  Logger.log('PENTING: Buka Edit Form -> Settings -> Responses -> Collect email addresses -> pilih "Verified".');

  return { ok: true, replacedPicField: replacedPicField, sectionsCount: sectionChoices.length };
}

/**
 * Jalankan fungsi ini kapan saja setelah Anda menambah Bagian baru di tab `SECTIONS`
 * agar pilihan `Kelompok Kerja Fungsional` di Google Form otomatis ikut diperbarui.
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
  const sectionChoices = sections.map(s => s.name);

  form.getItems().forEach(item => {
    const title = String(item.getTitle() || '').trim();
    if ((title === 'Kelompok Kerja Fungsional' || title === 'Bagian') && sectionChoices.length > 0) {
      if (item.getType() === FormApp.ItemType.LIST) {
        item.asListItem().setChoiceValues(sectionChoices);
      } else if (item.getType() === FormApp.ItemType.MULTIPLE_CHOICE) {
        item.asMultipleChoiceItem().setChoiceValues(sectionChoices);
      }
    }
  });

  Logger.log(
    'Pilihan Kelompok Kerja Fungsional pada Google Form berhasil disinkronkan (' + sectionChoices.length + ' bagian).'
  );
  return {
    ok: true,
    sectionsCount: sectionChoices.length
  };
}
