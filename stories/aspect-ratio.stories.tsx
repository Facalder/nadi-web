import { AspectRatio } from '@/components/ui/aspect-ratio'

export const RasioBingkai = () => {
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <span className="type-label">Rasio 16:9 (Pratinjau Struk / Banner)</span>
        <AspectRatio
          ratio={16 / 9}
          className="flex items-center justify-center rounded-2xl border border-border bg-card p-4"
        >
          <span className="type-mono text-sm text-muted-foreground">16 : 9</span>
        </AspectRatio>
      </div>

      <div className="flex flex-col gap-2">
        <span className="type-label">Rasio 1:1 (Foto Produk POS)</span>
        <AspectRatio
          ratio={1}
          className="flex items-center justify-center rounded-2xl border border-border bg-card p-4"
        >
          <span className="type-mono text-sm text-muted-foreground">1 : 1</span>
        </AspectRatio>
      </div>
    </div>
  )
}
