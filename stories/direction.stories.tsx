import { DirectionProvider } from '@/components/ui/direction'

export const ArahTeks = () => {
  return (
    <div className="mx-auto grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
      <DirectionProvider direction="ltr">
        <div className="rounded-2xl border border-border bg-card p-4 text-start">
          <span className="type-label">LTR (Default Indonesia)</span>
          <p className="type-body-sm mt-1 text-muted-foreground">
            Penyelarasan teks mulai dari sisi kiri.
          </p>
        </div>
      </DirectionProvider>
      <DirectionProvider direction="rtl">
        <div dir="rtl" className="rounded-2xl border border-border bg-card p-4 text-start">
          <span className="type-label">RTL (Uji Properti Logis)</span>
          <p className="type-body-sm mt-1 text-muted-foreground">
            Penyelarasan otomatis berpindah ke kanan.
          </p>
        </div>
      </DirectionProvider>
    </div>
  )
}
