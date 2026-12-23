import { ArrowsOutLineHorizontalIcon, TextAaIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ALLO_WEIGHTS,
  FRAME_CLASSES,
  INTER_WEIGHTS,
  SPECIMENS,
  type FrameWidth,
  type RoleGroup
} from './typography-data'

export const SkalaDanPeran = () => {
  const [group, setGroup] = useState<RoleGroup>('all')
  const items = group === 'all' ? SPECIMENS : SPECIMENS.filter((item) => item.group === group)

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-muted-foreground">
          <TextAaIcon aria-hidden="true" />
          <span className="type-label">Sistem Tipografi Nadi Web</span>
        </div>
        <h1 className="type-display">Headline Allo Bold dan Body Text Inter</h1>
        <p className="type-lead prose-measure text-muted-foreground">
          Pemisahan peran untuk antarmuka POS: headline memakai Allo 700 Bold dan heading atau title
          memakai Allo 600 SemiBold dengan tracking alami 0em, sedangkan teks bacaan memakai Inter
          Variable.
        </p>
      </header>

      <Tabs value={group} onValueChange={(next) => setGroup(next as RoleGroup)}>
        <TabsList className="w-full flex-wrap justify-start gap-1 rounded-xl p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
          <TabsTrigger value="all" className="min-h-11 flex-none px-3">
            Semua Peran
          </TabsTrigger>
          <TabsTrigger value="headline" className="min-h-11 flex-none px-3">
            Headline &amp; Title (Allo)
          </TabsTrigger>
          <TabsTrigger value="body" className="min-h-11 flex-none px-3">
            Body Text (Inter)
          </TabsTrigger>
          <TabsTrigger value="technical" className="min-h-11 flex-none px-3">
            Mono &amp; Numerik
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-col divide-y divide-border rounded-3xl border border-border bg-card">
        {items.map((item) => (
          <section key={item.id} className="flex flex-col gap-2.5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="type-label text-foreground">{item.role}</span>
                <Badge variant={item.group === 'headline' ? 'default' : 'secondary'}>
                  {item.fontLabel} · {item.weightLabel}
                </Badge>
              </div>
              <code className="type-mono max-w-full text-xs wrap-break-word text-muted-foreground">
                .{item.tokenClass.split(' ')[0]} · {item.metrics}
              </code>
            </div>
            <p className={item.tokenClass}>{item.sample}</p>
          </section>
        ))}
      </div>
    </div>
  )
}

export const KomposisiAntarmuka = () => {
  const [frame, setFrame] = useState<FrameWidth>('full')

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ArrowsOutLineHorizontalIcon aria-hidden="true" />
          <span className="type-label">Uji Lebar Kontainer &amp; Reflow</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['mobile', '320px (Ponsel)'],
              ['medium', '640px (Sedang)'],
              ['full', 'Penuh (Desktop)']
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="lg"
              variant={frame === value ? 'default' : 'outline'}
              aria-pressed={frame === value}
              onClick={() => setFrame(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div
        className={`w-full ${FRAME_CLASSES[frame]} rounded-2xl border border-border bg-background p-6 transition-[max-width] duration-200 ease-out`}
      >
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-3">
            <h1 className="type-headline">Pemantauan stok cabang pusat</h1>
            <p className="type-lead prose-measure text-muted-foreground">
              Headline memakai Allo Bold 700 tanpa letter-spacing negatif agar tetap tegas namun
              profesional untuk operasional kasir dan gudang, sementara ringkasan memakai Inter.
            </p>
          </header>

          <Separator />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <article className="flex flex-col gap-3">
              <h2 className="type-heading">Ringkasan kebijakan otomatis</h2>
              <p className="type-body prose-measure text-foreground">
                Saat jumlah persediaan turun di bawah batas pengaman, sistem menyusun usulan
                pembelian dengan referensi kode{' '}
                <code className="type-mono rounded bg-muted px-1.5 py-0.5 text-sm whitespace-nowrap">
                  HITL-SCAN-24H
                </code>{' '}
                tanpa mengubah harga kontrak aktif.
              </p>
              <p className="type-caption text-muted-foreground">
                Maksimal panjang baris dibatasi 65ch agar mata tidak kehilangan awal baris saat
                membaca di layar lebar.
              </p>
            </article>

            <Card>
              <CardHeader>
                <h3 className="type-title">Usulan Pembelian Menunggu</h3>
                <p className="type-body-sm text-muted-foreground">
                  Kartu memakai type-title (Allo SemiBold 600) agar hierarkinya rapi di bawah
                  headline seksi.
                </p>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="type-label text-muted-foreground">Total Nilai PO</span>
                  <span className="type-title type-numeric">Rp 4.850.000</span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="type-body-sm text-muted-foreground">Kode Dokumen</span>
                  <span className="type-mono text-xs">PO-2026-0412</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

export const KalibrasiBobotDanAksara = () => {
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <h2 className="type-title">Allo (Headline &amp; Title)</h2>
          <p className="type-body-sm text-muted-foreground">
            Spektrum bobot Allo Variable (tracking 0em) dan Bold Oblique untuk POS.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {ALLO_WEIGHTS.map((item) => (
            <div key={item.label} className="flex flex-col gap-1">
              <span className="type-caption text-muted-foreground">{item.label}</span>
              <p className={`font-heading text-2xl leading-tight ${item.weightClass}`}>
                Stok Kritis Cabang Selatan
              </p>
            </div>
          ))}
          <Separator />
          <div className="flex flex-col gap-1">
            <span className="type-caption text-muted-foreground">700 Bold Oblique (Asli)</span>
            <p className="font-heading text-2xl leading-tight font-bold italic">
              Prioritas Pengiriman Hari Ini
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="type-title">Inter &amp; Ketajaman Glif (Body)</h2>
          <p className="type-body-sm text-muted-foreground">
            Evaluasi bobot baca, konsistensi x-height campuran, dan angka tabular.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {INTER_WEIGHTS.map((item) => (
            <div key={item.label} className="flex flex-col gap-1">
              <span className="type-caption text-muted-foreground">{item.label}</span>
              <p className={`font-sans text-base leading-relaxed ${item.weightClass}`}>
                Verifikasi jumlah barang sebelum tanda terima disimpan.
              </p>
            </div>
          ))}
          <Separator />
          <div className="flex flex-col gap-2">
            <span className="type-caption text-muted-foreground">
              Pembedaan glif &amp; angka tabular (Il1 / 0O)
            </span>
            <p className="type-body">
              Kode batch <code className="type-mono">Il1-0O-8B</code> sejajar dengan teks Inter.
            </p>
            <div className="type-body-sm type-numeric grid grid-cols-2 gap-1 rounded-lg border border-border bg-popover p-2.5">
              <span>Cabang Bandung</span>
              <span className="text-right font-medium">Rp 1.240.000</span>
              <span>Cabang Surabaya</span>
              <span className="text-right font-medium">Rp 89.500</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
