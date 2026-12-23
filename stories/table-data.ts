export type MemberRow = {
  id: string
  name: string
  code: string
  email: string
  role: 'Owner' | 'Admin' | 'Supervisor' | 'Kasir'
  branch: string
  status: 'Aktif' | 'Nonaktif'
  joinedAt: string
  joinedDate: string
}

export const INITIAL_MEMBERS: MemberRow[] = [
  {
    id: 'usr-1',
    name: 'Rizky Pratama',
    code: 'OPR-0005',
    email: 'rizky.pratama@nadi.local',
    role: 'Kasir',
    branch: 'Bandung Selatan',
    status: 'Aktif',
    joinedAt: '21 Des 2026',
    joinedDate: '2026-12-21'
  },
  {
    id: 'usr-2',
    name: 'Budi Santoso',
    code: 'OPR-0001',
    email: 'budi.santoso@nadi.local',
    role: 'Kasir',
    branch: 'Jakarta Pusat',
    status: 'Aktif',
    joinedAt: '21 Des 2026',
    joinedDate: '2026-12-21'
  },
  {
    id: 'usr-3',
    name: 'Nadia Kusuma',
    code: 'OPR-0006',
    email: 'nadia.kusuma@nadi.local',
    role: 'Kasir',
    branch: 'Bandung Selatan',
    status: 'Aktif',
    joinedAt: '21 Des 2026',
    joinedDate: '2026-12-21'
  },
  {
    id: 'usr-4',
    name: 'Hendra Wijaya',
    code: 'SPV-0002',
    email: 'hendra.wijaya@nadi.local',
    role: 'Supervisor',
    branch: 'Surabaya Timur',
    status: 'Aktif',
    joinedAt: '21 Des 2026',
    joinedDate: '2026-12-21'
  },
  {
    id: 'usr-5',
    name: 'Dewi Lestari',
    code: 'OPR-0004',
    email: 'dewi.lestari@nadi.local',
    role: 'Kasir',
    branch: 'Yogyakarta Utara',
    status: 'Aktif',
    joinedAt: '21 Des 2026',
    joinedDate: '2026-12-21'
  },
  {
    id: 'usr-6',
    name: 'Ahmad Fauzi',
    code: 'OPR-0003',
    email: 'ahmad.fauzi@nadi.local',
    role: 'Kasir',
    branch: 'Jakarta Pusat',
    status: 'Aktif',
    joinedAt: '21 Des 2026',
    joinedDate: '2026-12-21'
  },
  {
    id: 'usr-7',
    name: 'Siti Rahma',
    code: 'OPR-0002',
    email: 'siti.rahma@nadi.local',
    role: 'Kasir',
    branch: 'Yogyakarta Utara',
    status: 'Nonaktif',
    joinedAt: '20 Des 2026',
    joinedDate: '2026-12-20'
  },
  {
    id: 'usr-8',
    name: 'Fajar Nugroho',
    code: 'SPV-0001',
    email: 'fajar.nugroho@nadi.local',
    role: 'Supervisor',
    branch: 'Bandung Selatan',
    status: 'Aktif',
    joinedAt: '19 Des 2026',
    joinedDate: '2026-12-19'
  },
  {
    id: 'usr-9',
    name: 'Ratna Sari',
    code: 'ADM-0001',
    email: 'ratna.sari@nadi.local',
    role: 'Admin',
    branch: 'Kantor Pusat',
    status: 'Aktif',
    joinedAt: '18 Des 2026',
    joinedDate: '2026-12-18'
  },
  {
    id: 'usr-10',
    name: 'Dimas Saputra',
    code: 'OWN-0001',
    email: 'dimas.saputra@nadi.local',
    role: 'Owner',
    branch: 'Kantor Pusat',
    status: 'Aktif',
    joinedAt: '12 Des 2026',
    joinedDate: '2026-12-12'
  }
]
