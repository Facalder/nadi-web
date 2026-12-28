import { hasPermission, type Permission } from '@/shared/permissions'

export type ChatCommand = {
  name: string
  label: string
  prompt: string
  requires: readonly Permission[]
}

const COMMANDS: readonly ChatCommand[] = [
  {
    name: 'grafik-omzet',
    label: 'Grafik omzet 7 hari',
    prompt: 'Tampilkan grafik omzet 7 hari terakhir.',
    requires: ['forecast:read']
  },
  {
    name: 'grafik-menu',
    label: 'Grafik menu terlaris',
    prompt: 'Tampilkan grafik menu terlaris 30 hari terakhir.',
    requires: ['forecast:read']
  },
  {
    name: 'grafik-jam',
    label: 'Grafik jam ramai',
    prompt: 'Tampilkan grafik jam ramai 30 hari terakhir.',
    requires: ['forecast:read']
  },
  {
    name: 'grafik-kas',
    label: 'Grafik uang masuk dan keluar',
    prompt: 'Tampilkan grafik arus kas 7 hari terakhir.',
    requires: ['cashflow:read']
  },
  {
    name: 'grafik-pengeluaran',
    label: 'Grafik pengeluaran per kategori',
    prompt: 'Tampilkan grafik pengeluaran 30 hari terakhir.',
    requires: ['cashflow:read']
  },
  {
    name: 'ringkas',
    label: 'Ringkas toko hari ini',
    prompt: 'Ringkaskan kondisi toko, omzet, dan stok hari ini.',
    requires: ['forecast:read']
  },
  {
    name: 'stok',
    label: 'Cek stok yang menipis',
    prompt: 'Cek menu dan bahan baku yang stoknya hampir habis.',
    requires: ['products:read']
  },
  {
    name: 'belanja',
    label: 'Draf pesanan beli',
    prompt: 'Buatkan pesanan beli untuk bahan yang stoknya menipis.',
    requires: ['suppliers:manage', 'ai:approve_draft']
  },
  {
    name: 'promo',
    label: 'Draf promo',
    prompt: 'Buatkan promo diskon 10% selama 7 hari.',
    requires: ['promos:manage', 'ai:approve_draft']
  },
  {
    name: 'menu',
    label: 'Draf menu baru beserta resep',
    prompt: 'Buatkan menu baru beserta resepnya: ',
    requires: ['products:manage', 'ai:approve_draft']
  },
  {
    name: 'catat',
    label: 'Catat pengeluaran',
    prompt: 'Catat pengeluaran operasional sebesar Rp',
    requires: ['cashflow:manage', 'ai:approve_draft']
  },
  {
    name: 'agenda',
    label: 'Tambah agenda kalender',
    prompt: 'Tambahkan agenda kalender: ',
    requires: ['forecast:manage', 'ai:approve_draft']
  },
  {
    name: 'buka-shift',
    label: 'Buka shift otomatis tiap hari',
    prompt: 'Buat otomatis buka shift jam 8.',
    requires: ['pos:shift', 'ai:approve_draft']
  },
  {
    name: 'buka-kasir',
    label: 'Buka shift sekarang',
    prompt: 'Buka shift kasir sekarang dengan modal awal Rp0.',
    requires: ['pos:shift', 'ai:approve_draft']
  },
  {
    name: 'tutup-kasir',
    label: 'Tutup shift sekarang',
    prompt: 'Tutup shift kasir saya sekarang.',
    requires: ['pos:shift', 'ai:approve_draft']
  },
  {
    name: 'tutup-shift',
    label: 'Tutup shift otomatis tiap hari',
    prompt: 'Buat otomatis tutup shift jam 9 malam.',
    requires: ['pos:shift', 'ai:approve_draft']
  }
]

export function matchChatCommands(
  draft: string,
  permissions: readonly Permission[]
): ChatCommand[] {
  if (!draft.startsWith('/') || draft.includes('\n')) return []
  const query = draft.slice(1).trim().toLowerCase().replace(/\s+/g, '-')
  return COMMANDS.filter(
    (command) =>
      command.name.includes(query) &&
      command.requires.every((permission) => hasPermission(permissions, permission))
  )
}
