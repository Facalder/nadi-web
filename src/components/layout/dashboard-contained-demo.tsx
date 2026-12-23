'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { TableToolbar } from '@/components/ui/table-toolbar'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const LAYOUT_DIRECTORY = [
  {
    name: 'Beranda publik',
    route: ROUTES.HOME,
    shell: 'Marketing',
    width: 'max-w-6xl'
  },
  {
    name: 'Masuk akun',
    route: ROUTES.LOGIN,
    shell: 'Auth terpusat',
    width: 'max-w-md'
  },
  {
    name: 'Daftar akun',
    route: ROUTES.REGISTER,
    shell: 'Auth terpusat',
    width: 'max-w-md'
  },
  {
    name: 'Verifikasi email',
    route: ROUTES.VERIFY_EMAIL,
    shell: 'Auth terpusat',
    width: 'max-w-md'
  },
  {
    name: 'Lupa kata sandi',
    route: ROUTES.FORGOT_PASSWORD,
    shell: 'Auth terpusat',
    width: 'max-w-md'
  },
  {
    name: 'Penyiapan ruang kerja',
    route: ROUTES.ONBOARDING,
    shell: 'Onboarding',
    width: 'Grid 7 / 5'
  },
  {
    name: 'Ringkasan dashboard',
    route: ROUTES.DASHBOARD,
    shell: 'Dashboard tidak full',
    width: 'max-w-5xl'
  },
  {
    name: 'Workspace kasir',
    route: ROUTES.POS,
    shell: 'Dashboard full',
    width: '100% split-pane'
  }
] as const

export function DashboardContainedDemo() {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) {
      return LAYOUT_DIRECTORY
    }
    return LAYOUT_DIRECTORY.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.shell.toLowerCase().includes(term) ||
        item.route.toLowerCase().includes(term)
    )
  }, [query])

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Ringkasan struktur layout"
        className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="flex flex-col gap-1 p-5">
          <span className="text-xs font-medium text-muted-foreground">Total shell</span>
          <span className="type-heading type-numeric text-foreground">5</span>
        </div>
        <div className="flex flex-col gap-1 p-5">
          <span className="text-xs font-medium text-muted-foreground">Rute aktif</span>
          <span className="type-heading type-numeric text-foreground">
            {LAYOUT_DIRECTORY.length}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-5">
          <span className="text-xs font-medium text-muted-foreground">Batas lebar konten</span>
          <span className="type-heading type-mono text-foreground">max-w-5xl</span>
        </div>
      </section>

      <Alert variant="info" role="status">
        <AlertTitle>Varian dashboard tidak full</AlertTitle>
        <AlertDescription>
          Konten dibatasi di tengah dengan margin samping lapang untuk halaman manajemen, tabel, dan
          formulir. Buka tampilan Kasir untuk melihat varian full-width split-pane.
        </AlertDescription>
      </Alert>

      <section aria-label="Daftar rute layout" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="type-title text-foreground">Direktori layout</h1>
          <Link
            href={ROUTES.POS}
            className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
          >
            Buka workspace full
          </Link>
        </div>

        <TableToolbar
          searchName="layout-search"
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder="Cari rute atau jenis shell…"
        />

        <div
          role="region"
          aria-label="Tabel direktori rute layout"
          tabIndex={0}
          className="overflow-x-auto rounded-2xl border border-border bg-popover"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Halaman</TableHead>
                <TableHead>Shell</TableHead>
                <TableHead>Rute</TableHead>
                <TableHead>Lebar</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    Tidak ada rute yang cocok dengan kata kunci tersebut.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item) => (
                  <TableRow key={item.route}>
                    <TableCell className="font-medium text-foreground">{item.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{item.shell}</Badge>
                    </TableCell>
                    <TableCell className="type-mono text-xs text-muted-foreground">
                      {item.route}
                    </TableCell>
                    <TableCell className="type-mono text-xs text-muted-foreground">
                      {item.width}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={item.route}
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                      >
                        Buka
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}
