import { useState } from 'react'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp'
import { Label } from '@/components/ui/label'

export const KodeOtorisasi = () => {
  const [pin, setPin] = useState('482')

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <Label>PIN Otorisasi Supervisor (6 digit)</Label>
      <InputOTP maxLength={6} value={pin} onChange={setPin}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>
      <span className="type-caption text-muted-foreground">Nilai sementara: {pin || 'kosong'}</span>
    </div>
  )
}
