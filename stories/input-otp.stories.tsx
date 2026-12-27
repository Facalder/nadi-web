import { useState } from 'react'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp'
import { Label } from '@/components/ui/label'

export const KodeOtorisasi = () => {
  const [pin, setPin] = useState('482')

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-5 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="story-otp-default">Default (Terpisah, Fleksibel)</Label>
        <InputOTP
          id="story-otp-default"
          maxLength={6}
          pattern={REGEXP_ONLY_DIGITS}
          inputMode="numeric"
          autoComplete="one-time-code"
          fullWidth
          value={pin}
          onChange={setPin}
        >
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
        <span className="type-caption text-muted-foreground">
          Nilai sementara: {pin || 'kosong'}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="story-otp-attached">Varian Menyatu (Attached, 4 Digit)</Label>
        <InputOTP
          id="story-otp-attached"
          maxLength={4}
          variant="attached"
          slotSize="sm"
          defaultValue="19"
        >
          <InputOTPGroup>
            <InputOTPSlot index={0} />
            <InputOTPSlot index={1} />
            <InputOTPSlot index={2} />
            <InputOTPSlot index={3} />
          </InputOTPGroup>
        </InputOTP>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="story-otp-error">Keadaan Galat</Label>
        <InputOTP
          id="story-otp-error"
          maxLength={6}
          fullWidth
          aria-invalid="true"
          defaultValue="123456"
        >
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
      </div>
    </div>
  )
}
