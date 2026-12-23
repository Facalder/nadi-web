import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TableToolbar
} from '@/components/ui/table'
import { INITIAL_MEMBERS, type MemberRow } from './table-data'
import { MemberTableRow, RoleFilterContent, type VisibleCols } from './table-row'

export const TabelPenggunaLengkap = () => {
  const [rows, setRows] = useState(INITIAL_MEMBERS)
  const [search, setSearch] = useState('')
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [sortBy, setSortBy] = useState('joinedDate')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [dataRevision, setDataRevision] = useState(0)
  const timerRef = useRef<number | null>(null)
  const [visibleCols, setVisibleCols] = useState<VisibleCols>({
    role: true,
    branch: true,
    status: true,
    joinedAt: true
  })

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const bumpRevision = () => setDataRevision((prev) => prev + 1)

  const handleRefresh = () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    timerRef.current = window.setTimeout(() => {
      setRows((prev) => (prev.length === INITIAL_MEMBERS.length ? prev : INITIAL_MEMBERS))
      setIsRefreshing(false)
      bumpRevision()
      setFeedback('Data berhasil dimuat ulang.')
    }, 450)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const next = rows.filter((row) => {
      const matchQuery =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q)
      const matchRole = selectedRoles.length === 0 || selectedRoles.includes(row.role)
      return matchQuery && matchRole
    })
    return [...next].sort((a, b) => {
      const valA = String(a[sortBy as keyof MemberRow])
      const valB = String(b[sortBy as keyof MemberRow])
      return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA)
    })
  }, [rows, search, selectedRoles, sortBy, sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const activeColumnCount = 2 + Object.values(visibleCols).filter(Boolean).length

  const toggleRole = (role: string) => {
    setPage(1)
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((item) => item !== role) : [...prev, role]
    )
    bumpRevision()
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3">
      <TableToolbar
        searchValue={search}
        onSearchChange={(next) => {
          setSearch(next)
          setPage(1)
          bumpRevision()
        }}
        searchPlaceholder="Cari nama, email, atau kode…"
        activeFilterCount={selectedRoles.length}
        onResetFilters={() => {
          setSelectedRoles([])
          setPage(1)
          bumpRevision()
        }}
        filterContent={
          <RoleFilterContent selectedRoles={selectedRoles} onToggleRole={toggleRole} />
        }
        sortOptions={[
          { value: 'name', label: 'Nama' },
          { value: 'role', label: 'Peran' },
          { value: 'joinedDate', label: 'Tanggal Daftar' }
        ]}
        sortValue={sortBy}
        sortDirection={sortDir}
        onSortChange={(next) => {
          setSortBy(next)
          bumpRevision()
        }}
        onSortDirectionChange={(next) => {
          setSortDir(next)
          bumpRevision()
        }}
        columns={[
          { id: 'role', label: 'Peran', visible: visibleCols.role },
          { id: 'branch', label: 'Cabang', visible: visibleCols.branch },
          { id: 'status', label: 'Status Akun', visible: visibleCols.status },
          { id: 'joinedAt', label: 'Terdaftar', visible: visibleCols.joinedAt }
        ]}
        onToggleColumn={(id) =>
          setVisibleCols((prev) => ({
            ...prev,
            [id]: !prev[id as keyof VisibleCols]
          }))
        }
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      {feedback && (
        <p role="status" className="type-caption text-muted-foreground">
          {feedback}
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Pengguna</TableHead>
            {visibleCols.role && <TableHead>Peran</TableHead>}
            {visibleCols.branch && <TableHead>Cabang</TableHead>}
            {visibleCols.status && <TableHead>Status Akun</TableHead>}
            {visibleCols.joinedAt && <TableHead>Terdaftar</TableHead>}
            <TableHead className="w-28 text-right">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody isRefreshing={isRefreshing} animateRows={dataRevision > 0}>
          {pageRows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={activeColumnCount}
                className="py-8 text-center text-muted-foreground"
              >
                Tidak ada data yang sesuai dengan pencarian atau filter.
              </TableCell>
            </TableRow>
          ) : (
            pageRows.map((row) => (
              <MemberTableRow
                key={`${row.id}-${dataRevision}`}
                row={row}
                visibleCols={visibleCols}
                onEdit={() => setFeedback(`Mode edit dibuka untuk ${row.name}.`)}
                onDelete={() => {
                  setRows((prev) => prev.filter((item) => item.id !== row.id))
                  bumpRevision()
                  setFeedback(`${row.name} dihapus dari daftar pratinjau.`)
                }}
                onFeedback={setFeedback}
              />
            ))
          )}
        </TableBody>
      </Table>

      <TablePagination
        page={currentPage}
        pageSize={pageSize}
        totalItems={filtered.length}
        pageSizeOptions={[5, 10, 20]}
        onPageChange={(next) => {
          setPage(next)
          bumpRevision()
        }}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize)
          setPage(1)
          bumpRevision()
        }}
      />
    </div>
  )
}
