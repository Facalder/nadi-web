import { FileCsvIcon, FilePdfIcon, XIcon } from '@phosphor-icons/react'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle
} from '@/components/ui/attachment'

export const LampiranDokumen = () => {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <AttachmentGroup>
        <Attachment state="done" size="default">
          <AttachmentMedia>
            <FileCsvIcon aria-hidden="true" />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>impor-katalog-desember.csv</AttachmentTitle>
            <AttachmentDescription>248 KB · Siap diproses</AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <AttachmentAction aria-label="Hapus lampiran">
              <XIcon aria-hidden="true" />
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>

        <Attachment state="error" size="default">
          <AttachmentMedia>
            <FilePdfIcon aria-hidden="true" />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>faktur-pemasok.pdf</AttachmentTitle>
            <AttachmentDescription>Format berkas belum didukung</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      </AttachmentGroup>

      <Attachment state="idle" orientation="vertical" size="sm">
        <AttachmentMedia>
          <FileCsvIcon aria-hidden="true" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>template.csv</AttachmentTitle>
          <AttachmentDescription>Siap unggah</AttachmentDescription>
        </AttachmentContent>
      </Attachment>
    </div>
  )
}
