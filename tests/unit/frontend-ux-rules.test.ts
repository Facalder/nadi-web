import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { checkFrontendA11yRules } from '../../scripts/frontend-a11y-rules'
import { checkShadcnUsage } from '../../scripts/frontend-component-rules'
import { checkUserLanguage } from '../../scripts/frontend-copy-rules'

const FEATURE_FILE = 'src/features/pos/components/sample.tsx'

function rulesFor(jsx: string, file = FEATURE_FILE): string[] {
  const source = ts.createSourceFile(
    file,
    `export const view = ${jsx}`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  )
  return checkFrontendA11yRules(file, source).map((violation) => violation.rule)
}

describe('frontend UX rules', () => {
  it.each([
    '<Button size="xs">Ubah</Button>',
    '<Button size="icon-xs" aria-label="Hapus" />',
    '<InputGroupButton>Tampilkan</InputGroupButton>'
  ])('rejects 24px targets: %s', (jsx) => {
    expect(rulesFor(jsx)).toEqual(['ux-target-size'])
  })

  it('rejects icon buttons without an accessible name', () => {
    expect(rulesFor('<Button size="icon" />')).toEqual(['a11y-icon-button-label'])
  })

  it.each([
    '<Button>Simpan</Button>',
    '<Button size={size}>Simpan</Button>',
    '<Button size="icon" aria-label="Hapus" />',
    '<Button size="icon" aria-labelledby="delete-label" />',
    '<InputGroupButton size="icon-sm" aria-label="Tampilkan" />'
  ])('accepts %s', (jsx) => {
    expect(rulesFor(jsx)).toEqual([])
  })

  it('leaves the UI primitives alone', () => {
    expect(rulesFor('<Button size="xs">Ubah</Button>', 'src/components/ui/sample.tsx')).toEqual([])
  })
})

describe('shadcn component rules', () => {
  function shadcnRules(jsx: string, file = FEATURE_FILE): string[] {
    const source = ts.createSourceFile(
      file,
      `export const view = ${jsx}`,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    )
    return checkShadcnUsage(file, source).map((violation) => violation.rule)
  }

  it.each(['<button type="button" />', '<input />', '<label />', '<fieldset />', '<table />'])(
    'rejects native elements: %s',
    (jsx) => {
      expect(shadcnRules(jsx)).toEqual(['ui-use-shadcn'])
    }
  )

  it('rejects hand-built card surfaces', () => {
    expect(shadcnRules('<div className="border border-border bg-card" />')).toEqual([
      'ui-use-shadcn-surface'
    ])
    expect(shadcnRules('<li className="rounded-xl border border-border bg-popover" />')).toEqual([
      'ui-use-shadcn-surface'
    ])
    expect(
      shadcnRules('<div className="rounded-xl border border-dashed border-border bg-card" />')
    ).toEqual(['ui-use-shadcn-surface'])
  })

  it('accepts shadcn components and exempts primitives and email templates', () => {
    expect(shadcnRules('<Card className="p-4" />')).toEqual([])
    expect(shadcnRules('<button />', 'src/components/ui/button.tsx')).toEqual([])
    expect(shadcnRules('<table />', 'src/server/mail/components/sample.tsx')).toEqual([])
  })

  it.each([
    '<Input name="amountIdr" />',
    '<ValidatedInput name="unitCostIdr" />',
    '<NumberField name="sellPriceIdr" />',
    '<SettingsTextField label="Batas pemilik (Rp)" />'
  ])('rejects plain money fields: %s', (jsx) => {
    expect(shadcnRules(jsx)).toEqual(['ui-use-rupiah-input'])
  })

  it('accepts formatted money fields and plain numeric fields', () => {
    expect(shadcnRules('<RupiahInput name="amountIdr" />')).toEqual([])
    expect(shadcnRules('<form.Field name="amountIdr" />')).toEqual([])
    expect(shadcnRules('<Input name="stockQty" />')).toEqual([])
  })
})

describe('user language rules', () => {
  function copyRules(code: string, file = FEATURE_FILE): string[] {
    const source = ts.createSourceFile(
      file,
      code,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    )
    return checkUserLanguage(file, source).map((violation) => violation.rule)
  }

  it.each([
    'export const view = <p>Workspace ini belum aktif.</p>',
    'export const view = <p>Akun Anda sudah terdaftar.</p>',
    'export const view = <Button>Buat Pesanan Stok</Button>',
    'export const view = <p>Batas nominal PO</p>',
    'export const view = <p>Proposal menunggu persetujuan</p>',
    'export const view = <p>Status RBAC dan HITL</p>',
    'export const view = <p>Data tetap aman — coba lagi.</p>'
  ])('rejects system terms in UI copy: %s', (code) => {
    expect(copyRules(code)).toEqual(['ux-user-language'])
  })

  it('rejects system terms in server errors', () => {
    expect(
      copyRules(
        'export function fail() { throw new NotFoundError("Workspace tidak ditemukan") }',
        'src/server/modules/workspace/workspace.service.ts'
      )
    ).toEqual(['ux-user-language'])
  })

  it('accepts plain shop language and technical identifiers', () => {
    expect(
      copyRules(
        'export const view = <Button name="workspaceId" value="PO-20261224-01">Buat Belanja Stok</Button>'
      )
    ).toEqual([])
    expect(
      copyRules(
        'export const view = <p>Asisten aktif. Perubahan penting tetap menunggu izinmu.</p>'
      )
    ).toEqual([])
  })
})
