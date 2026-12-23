import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle
} from '@/components/ui/questionnaire'

export const AlurPengaturanKasir = () => {
  const [channel, setChannel] = useState('qris')

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardContent>
          <Questionnaire onSubmit={(event) => event.preventDefault()}>
            <QuestionnaireProgress>Langkah 1 dari 1</QuestionnaireProgress>
            <QuestionnaireItem name="defaultPayment">
              <QuestionnaireTitle>Pilih metode pembayaran utama cabang</QuestionnaireTitle>
              <QuestionnaireDescription>
                Metode terpilih menjadi tombol bawaan saat kasir menekan bayar.
              </QuestionnaireDescription>
              <QuestionnaireChoices>
                <QuestionnaireChoice
                  value="qris"
                  checked={channel === 'qris'}
                  onChange={() => setChannel('qris')}
                >
                  <span>QRIS Dinamis</span>
                  <QuestionnaireChoiceDescription>
                    Kode QR otomatis memuat total tagihan struk.
                  </QuestionnaireChoiceDescription>
                </QuestionnaireChoice>
                <QuestionnaireChoice
                  value="cash"
                  checked={channel === 'cash'}
                  onChange={() => setChannel('cash')}
                >
                  <span>Tunai Laci Kasir</span>
                  <QuestionnaireChoiceDescription>
                    Menampilkan tombol nominal cepat pecahan rupiah.
                  </QuestionnaireChoiceDescription>
                </QuestionnaireChoice>
              </QuestionnaireChoices>
            </QuestionnaireItem>
            <QuestionnaireActions>
              <QuestionnaireSubmit>Simpan Pilihan</QuestionnaireSubmit>
            </QuestionnaireActions>
          </Questionnaire>
        </CardContent>
      </Card>
    </div>
  )
}
