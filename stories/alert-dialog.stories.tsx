import { CheckCircleIcon, TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

export const KonfirmasiHapus = () => {
  const [status, setStatus] = useState('Data aktif')

  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4">
      <p className="type-body-sm text-muted-foreground">Status saat ini: {status}</p>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" />}>
          <TrashIcon data-icon="inline-start" aria-hidden="true" />
          <span>Hapus Data</span>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <TrashIcon aria-hidden="true" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus Data Ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Data untuk Rizky Pratama akan dihapus. Pastikan tindakan ini memang diperlukan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => setStatus('Data dihapus')}>
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export const KonfirmasiPublikasi = () => {
  const [status, setStatus] = useState('Menunggu konfirmasi')

  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4">
      <p className="type-body-sm text-muted-foreground">Status saat ini: {status}</p>
      <AlertDialog>
        <AlertDialogTrigger render={<Button />}>Terbitkan Laporan</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-primary/10 text-primary dark:text-[#6699FF]">
              <CheckCircleIcon aria-hidden="true" />
            </AlertDialogMedia>
            <AlertDialogTitle>Terbitkan Laporan Bulanan?</AlertDialogTitle>
            <AlertDialogDescription>
              Laporan cabang Bandung Selatan akan dibagikan ke seluruh supervisor terkait.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => setStatus('Laporan diterbitkan')}>
              Terbitkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
