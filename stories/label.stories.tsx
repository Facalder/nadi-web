import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export const LabelFormulir = () => {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-2 rounded-2xl border border-border bg-card p-4">
      <Label htmlFor="label-demo">Nama Operator Kasir</Label>
      <Input
        id="label-demo"
        name="operatorName"
        autoComplete="name"
        placeholder="Ketik nama lengkap…"
      />
    </div>
  )
}
