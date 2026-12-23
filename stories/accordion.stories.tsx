import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion'

export const KebijakanKasir = () => {
  return (
    <div className="mx-auto max-w-xl">
      <Accordion defaultValue={['retur']}>
        <AccordionItem value="retur">
          <AccordionTrigger>Ketentuan retur transaksi kasir</AccordionTrigger>
          <AccordionContent>
            Retur barang dapat diproses maksimal 7 hari setelah struk diterbitkan dengan syarat
            kemasan belum dibuka dan kode transaksi masih aktif.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="diskon">
          <AccordionTrigger>Batas diskon manual operator</AccordionTrigger>
          <AccordionContent>
            Kasir diizinkan memberi potongan hingga 10% per item. Diskon di atas batas tersebut
            memerlukan persetujuan supervisor cabang.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="tutup-shift">
          <AccordionTrigger>Prosedur tutup shift harian</AccordionTrigger>
          <AccordionContent>
            Hitung uang tunai di laci kasir lalu cocokan dengan total penerimaan tunai di ringkasan
            shift sebelum menutup terminal.
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
