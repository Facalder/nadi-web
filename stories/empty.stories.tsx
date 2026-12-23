import { PackageIcon, PlusIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'

export const KeadaanKosong = () => {
  return (
    <div className="mx-auto max-w-lg">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <PackageIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Belum ada pesanan menunggu</EmptyTitle>
          <EmptyDescription>
            Semua usulan pengadaan stok sudah disetujui atau belum ada barang yang menyentuh batas
            minimum.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" size="lg">
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            <span>Buat PO Manual</span>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
