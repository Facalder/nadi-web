import { ArrowsClockwiseIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'

export const VarianDanUkuran = () => {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button">
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          <span>Simpan Transaksi</span>
        </Button>
        <Button type="button" variant="outline">
          <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
          <span>Sinkronkan</span>
        </Button>
        <Button type="button" variant="secondary">
          Simpan Draft
        </Button>
        <Button type="button" variant="ghost">
          Batal
        </Button>
        <Button type="button" variant="destructive">
          <TrashIcon data-icon="inline-start" aria-hidden="true" />
          <span>Hapus</span>
        </Button>
        <Button type="button" variant="link">
          Lihat Riwayat
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="xs">
          XS (24px)
        </Button>
        <Button type="button" size="sm">
          SM (32px)
        </Button>
        <Button type="button" size="default">
          Default (36px)
        </Button>
        <Button type="button" size="lg">
          LG (44px)
        </Button>
        <Button type="button" size="icon-lg" aria-label="Tambah barang">
          <PlusIcon aria-hidden="true" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled>
          Nonaktif
        </Button>
        <Button type="button" variant="outline" disabled>
          Outline Nonaktif
        </Button>
      </div>
    </div>
  )
}
