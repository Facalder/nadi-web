const ACTION_LABELS: Record<string, string> = {
  active_workspace_switched: 'Pindah toko aktif',
  first_password_changed: 'Ganti kata sandi sementara',
  password_reset_completed: 'Atur ulang kata sandi selesai',
  workspace_created: 'Buat toko baru',
  workspace_updated: 'Ubah profil toko',
  workspace_soft_deleted: 'Hapus toko ke tempat sampah',
  workspace_role_created: 'Buat jabatan baru',
  workspace_role_updated: 'Ubah jabatan & izin',
  workspace_role_soft_deleted: 'Hapus jabatan ke tempat sampah',
  member_provisioned: 'Tambah akun karyawan baru',
  member_updated: 'Ubah data atau izin karyawan',
  member_password_reset: 'Atur ulang kata sandi karyawan',
  member_soft_deleted: 'Hapus karyawan ke tempat sampah',
  ai_policy_updated: 'Ubah aturan & batas asisten',
  kill_switch_activated: 'Hentikan asisten sementara',
  kill_switch_deactivated: 'Aktifkan kembali asisten',
  pos_shift_opened: 'Buka shift kasir',
  pos_shift_closed: 'Tutup shift kasir',
  pos_transaction_voided: 'Batalkan transaksi kasir',
  'ai_proposal.promoted': 'Ajukan saran ke persetujuan',
  'ai_proposal.dismissed': 'Abaikan saran ringan',
  'ai_proposal.rejected': 'Tolak saran asisten',
  'ai_proposal.approved_executed': 'Setujui & jalankan saran asisten',
  'ai_proposal.modified_approved': 'Ubah, setujui & jalankan saran asisten',
  'ai_proposal.expired': 'Saran kedaluwarsa',
  'ai_proposal.stale_conflict': 'Saran batal karena data berubah',
  'platform.workspace_suspended': 'Toko dinonaktifkan administrator',
  'platform.workspace_reactivated': 'Toko diaktifkan kembali administrator',
  'platform.user_blocked': 'Akun diblokir administrator',
  'platform.user_unblocked': 'Blokir akun dibuka administrator',
  'platform.incident_acknowledged': 'Masalah platform ditandai ditangani',
  'platform.controls_updated': 'Ubah kontrol platform',
  'platform.broadcast_created': 'Kirim email ke pemilik toko',
  'platform.broadcast_cancelled': 'Hentikan kiriman email pemilik',
  'ai_workflow.toggled': 'Nyalakan atau matikan alur kerja asisten',
  super_admin_seeded: 'Buat akun admin platform',
  session_revoked: 'Keluarkan satu perangkat',
  other_sessions_revoked: 'Keluarkan semua perangkat lain',
  product_stock_adjusted: 'Sesuaikan stok',
  'stock_count_task.submitted': 'Kirim hasil hitung stok',
  'ai_chat.replied': 'Asisten membalas obrolan',
  'ai_scan.completed': 'Asisten selesai memeriksa toko',
  'ai_learning.reset': 'Atur ulang hasil belajar asisten',
  'ai_insight.acknowledged': 'Tandai catatan kondisi sudah dibaca',
  'ai_proposal.auto_executed': 'Saran dijalankan otomatis oleh asisten',
  'ai_proposal.escalated': 'Teruskan saran ke pemilik',
  'ai_proposal.rolled_back': 'Batalkan hasil saran asisten'
}

const SUBJECT_LABELS: Record<string, string> = {
  workspace_role: 'jabatan',
  workspace_member: 'karyawan',
  workspace: 'toko',
  product_category: 'kategori',
  product: 'menu atau bahan',
  menu_option_group: 'pilihan menu',
  supplier: 'pemasok',
  promo: 'promo',
  purchase_order: 'belanja stok',
  customer_message_simulation: 'simulasi pesan',
  customer: 'pelanggan',
  cashflow_entry: 'catatan uang',
  cashflow: 'catatan uang',
  data_import: 'data impor',
  media_asset: 'berkas',
  business_calendar_event: 'agenda',
  calendar_event: 'agenda',
  calendar: 'agenda',
  ai_insight: 'catatan kondisi',
  ai_action_proposal: 'saran asisten',
  ai_workflow: 'alur kerja asisten'
}

const VERB_LABELS: Record<string, (subject: string) => string> = {
  created: (subject) => `Tambah ${subject}`,
  updated: (subject) => `Ubah ${subject}`,
  update: (subject) => `Ubah ${subject}`,
  batch_update: (subject) => `Ubah beberapa ${subject}`,
  soft_deleted: (subject) => `Hapus ${subject} ke tempat sampah`,
  delete: (subject) => `Hapus ${subject} ke tempat sampah`,
  batch_delete: (subject) => `Hapus beberapa ${subject} ke tempat sampah`,
  restored: (subject) => `Pulihkan ${subject}`,
  purged: (subject) => `Hapus ${subject} selamanya`,
  expired_purged: (subject) => `Hapus ${subject} kedaluwarsa otomatis`,
  uploaded: (subject) => `Unggah ${subject}`,
  committed: (subject) => `Simpan ${subject}`,
  executed: (subject) => `Jalankan ${subject}`,
  issued: (subject) => `Kirim ${subject}`,
  received: (subject) => `Terima ${subject}`,
  cancelled: (subject) => `Batalkan ${subject}`
}

export function formatAuditAction(action: string): string {
  const known = ACTION_LABELS[action]
  if (known) return known
  const plain = action.replace(/^ai_record\./, '')
  for (const [key, subject] of Object.entries(SUBJECT_LABELS)) {
    if (!plain.startsWith(key)) continue
    const describe = VERB_LABELS[plain.slice(key.length + 1)]
    if (describe) return describe(subject)
  }
  return action.replaceAll(/[._]/g, ' ')
}
