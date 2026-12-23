'use client'

import Link from 'next/link'
import { useState } from 'react'
import { buttonVariants } from '@/components/ui/button'
import {
  Panel,
  PanelContent,
  PanelDescription,
  PanelHeader,
  PanelTitle
} from '@/components/ui/panel'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const WORKSPACE_PRESETS = [
  {
    id: 'auth',
    title: 'Alur Autentikasi',
    summary: 'Layout satu kolom terpusat dengan header sticky dan footer ringkas.',
    route: ROUTES.LOGIN,
    notes: [
      'Email memakai autocomplete="username" dan spellCheck={false}.',
      'Kata sandi mendukung tombol tampilkan atau sembunyikan serta paste.',
      'Tinggi halaman memakai min-h-dvh agar formulir panjang tetap bisa digulir.'
    ]
  },
  {
    id: 'onboarding',
    title: 'Wizard Penyiapan',
    summary: '4 langkah fokus dengan pratinjau langsung dan footer sticky.',
    route: ROUTES.ONBOARDING,
    notes: [
      'Fokus berpindah ke heading langkah baru saat navigasi maju atau mundur.',
      'Pilihan jenis usaha memakai radio terbuka dari BUSINESS_TYPES.',
      'Langkah sumber data dan undang tim dapat dilewati.'
    ]
  },
  {
    id: 'contained',
    title: 'Dashboard Tidak Full',
    summary: 'Area konten max-w-5xl untuk tabel, ringkasan, dan pengaturan.',
    route: ROUTES.DASHBOARD,
    notes: [
      'SidebarState dibaca dari cookie pada layout Server Component.',
      'Kontrol pencarian berada di dalam elemen semantik <search>.',
      'Satu landmark <main> disediakan oleh SidebarInset.'
    ]
  },
  {
    id: 'marketing',
    title: 'Beranda Publik',
    summary: 'Navbar tunggal sticky dengan grid ringkas dan drawer mobile.',
    route: ROUTES.HOME,
    notes: [
      'Header translucent tunggal dengan batas bawah tipis.',
      'Navigasi mobile memakai Sheet tanpa menumpuk sticky bar.',
      'Tetap menampilkan HealthStatusCard bawaan proyek.'
    ]
  }
] as const

function LeftPane({
  selectedId,
  onSelect
}: {
  selectedId: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="@container flex h-full flex-col gap-5 overflow-y-auto p-4 scroll-contain sm:p-5">
      <div className="flex flex-col gap-1">
        <h1 className="type-title text-foreground">Workspace full-width</h1>
        <p className="type-body-sm text-muted-foreground">
          Area kerja mengisi seluruh sisa viewport tanpa batas max-width. Geser pemisah panel di
          layar desktop untuk mengubah proporsi.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
        {WORKSPACE_PRESETS.map((preset) => {
          const active = preset.id === selectedId
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(preset.id)}
              className={cn(
                'flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-spring)] active:scale-[0.99]',
                active
                  ? 'border-primary/60 bg-primary/[0.06] dark:bg-primary/15'
                  : 'border-border bg-card hover:border-foreground/20'
              )}
            >
              <span className="font-heading text-sm font-semibold text-foreground">
                {preset.title}
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">
                {preset.summary}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function RightPane({ selectedId }: { selectedId: string }) {
  const active = WORKSPACE_PRESETS.find((item) => item.id === selectedId) ?? WORKSPACE_PRESETS[0]

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-5">
      <Panel variant="default" className="min-h-0 flex-1">
        <PanelHeader>
          <div className="min-w-0">
            <PanelTitle className="truncate">{active.title}</PanelTitle>
            <PanelDescription className="type-mono">{active.route}</PanelDescription>
          </div>
          <Link
            href={active.route}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Buka rute
          </Link>
        </PanelHeader>
        <PanelContent className="overflow-y-auto scroll-contain">
          <div className="flex flex-col gap-4">
            <p className="type-body-sm text-muted-foreground">{active.summary}</p>
            <ul className="flex flex-col gap-2.5 text-sm text-foreground">
              {active.notes.map((note) => (
                <li
                  key={note}
                  className="rounded-xl border border-border bg-card px-4 py-3 leading-relaxed"
                >
                  {note}
                </li>
              ))}
            </ul>
          </div>
        </PanelContent>
      </Panel>
    </div>
  )
}

export function DashboardFullDemo() {
  const [selectedId, setSelectedId] = useState<string>(WORKSPACE_PRESETS[0].id)

  return (
    <div className="h-full min-h-0 w-full">
      <div className="hidden h-full min-h-0 lg:block">
        <ResizablePanelGroup orientation="horizontal" className="h-full w-full">
          <ResizablePanel defaultSize={52} minSize={30}>
            <LeftPane selectedId={selectedId} onSelect={setSelectedId} />
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Ubah proporsi panel workspace" />
          <ResizablePanel defaultSize={48} minSize={30}>
            <RightPane selectedId={selectedId} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <Tabs defaultValue="kontrol" className="flex h-full min-h-0 flex-col p-3 lg:hidden">
        <TabsList className="w-full shrink-0">
          <TabsTrigger value="kontrol">Kontrol</TabsTrigger>
          <TabsTrigger value="detail">Pratinjau</TabsTrigger>
        </TabsList>
        <TabsContent value="kontrol" className="min-h-0 flex-1 overflow-hidden">
          <LeftPane selectedId={selectedId} onSelect={setSelectedId} />
        </TabsContent>
        <TabsContent value="detail" className="min-h-0 flex-1 overflow-hidden">
          <RightPane selectedId={selectedId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
