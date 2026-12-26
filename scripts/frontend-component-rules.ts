import ts from 'typescript'
import type { RuleViolation } from './complexity-rules'

const SHADCN_REPLACEMENTS: Record<string, string> = {
  button: 'Button, Toggle, atau ToggleGroup',
  input: 'Input, Checkbox, RadioGroup, atau Switch',
  textarea: 'Textarea',
  select: 'Select atau NativeSelect',
  label: 'Label atau FieldLabel',
  fieldset: 'FieldSet',
  legend: 'FieldLegend',
  table: 'Table',
  dialog: 'Dialog, AlertDialog, atau Sheet',
  progress: 'Progress'
}

const CARD_SURFACE = 'border border-border bg-card'
const PLAIN_MONEY_TAGS = new Set([
  'Input',
  'InputGroupInput',
  'ValidatedInput',
  'SettingsTextField',
  'NumberField'
])

function literalAttr(attrs: ts.JsxAttributes, name: string, sourceFile: ts.SourceFile): string {
  const attr = attrs.properties.find(
    (item): item is ts.JsxAttribute =>
      ts.isJsxAttribute(item) && item.name.getText(sourceFile) === name
  )
  const value = attr?.initializer
  return value && ts.isStringLiteral(value) ? value.text : ''
}

function isPlainMoneyField(
  tag: string,
  attrs: ts.JsxAttributes,
  sourceFile: ts.SourceFile
): boolean {
  return (
    PLAIN_MONEY_TAGS.has(tag) &&
    (literalAttr(attrs, 'name', sourceFile).endsWith('Idr') ||
      literalAttr(attrs, 'label', sourceFile).includes('(Rp)'))
  )
}

export function checkShadcnUsage(file: string, sourceFile: ts.SourceFile): RuleViolation[] {
  const isExempt =
    !file.endsWith('.tsx') ||
    !file.startsWith('src/') ||
    file.startsWith('src/components/ui/') ||
    file.startsWith('src/server/')
  if (isExempt) return []
  const violations: RuleViolation[] = []

  function report(node: ts.Node, rule: string, message: string): void {
    const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
    violations.push({ file, line, rule, message })
  }

  function visit(node: ts.Node): void {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(sourceFile)
      const replacement = SHADCN_REPLACEMENTS[tag]
      if (isPlainMoneyField(tag, node.attributes, sourceFile)) {
        report(node, 'ui-use-rupiah-input', 'Isian uang wajib memakai RupiahInput atau RupiahField')
      }
      if (replacement) {
        report(node, 'ui-use-shadcn', `Dilarang <${tag}>; gunakan ${replacement}`)
      } else if (/^[a-z]/.test(tag) && node.attributes.getText(sourceFile).includes(CARD_SURFACE)) {
        report(
          node,
          'ui-use-shadcn-surface',
          `<${tag}> berpermukaan kartu; gunakan Card, Panel, atau Item`
        )
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}
