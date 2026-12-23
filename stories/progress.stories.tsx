import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'

export const ProgresImpor = () => {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 rounded-2xl border border-border bg-card p-4">
      <Progress value={72}>
        <ProgressLabel>Memproses baris CSV katalog…</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Progress value={100}>
        <ProgressLabel>Sinkronisasi selesai</ProgressLabel>
        <ProgressValue />
      </Progress>
    </div>
  )
}
