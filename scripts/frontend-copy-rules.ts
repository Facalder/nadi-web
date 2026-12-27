import ts from 'typescript'
import type { RuleViolation } from './complexity-rules'

const IGNORED_JSX_ATTRS = new Set([
  'accept',
  'aria-controls',
  'aria-describedby',
  'aria-labelledby',
  'autoComplete',
  'className',
  'defaultValue',
  'enterKeyHint',
  'href',
  'htmlFor',
  'id',
  'inputMode',
  'key',
  'method',
  'name',
  'rel',
  'role',
  'size',
  'src',
  'target',
  'type',
  'value',
  'variant'
])

const SHARED_COPY_FILES = new Set([
  'src/lib/axios.ts',
  'src/shared/api-error.ts',
  'src/shared/format.ts',
  'src/shared/hitl-labels.ts',
  'src/shared/permission-labels.ts',
  'src/shared/rbac-labels.ts'
])

const FORBIDDEN_TERMS: readonly { pattern: RegExp; hint: string }[] = [
  { pattern: /\bbarang\s*&\s*stok\b/i, hint: 'Ganti "Barang & Stok" dengan "Menu & Stok"' },
  { pattern: /\bworkspace\b/i, hint: 'Ganti "workspace" dengan "toko"' },
  { pattern: /\banda\b/i, hint: 'Ganti "Anda" dengan "kamu" atau akhiran "-mu"' },
  { pattern: /\bpesanan stok\b/i, hint: 'Ganti "Pesanan Stok" dengan "Belanja Stok"' },
  { pattern: /\bpurchase order\b/i, hint: 'Ganti "Purchase Order" dengan "Belanja Stok"' },
  { pattern: /(?<![A-Za-z0-9-])PO(?![A-Za-z0-9-])/, hint: 'Ganti "PO" dengan "Belanja Stok"' },
  { pattern: /\bproposal\b/i, hint: 'Ganti "proposal" dengan "saran" atau "usulan"' },
  { pattern: /\bkill switch\b/i, hint: 'Ganti "kill switch" dengan "jeda asisten"' },
  {
    pattern: /\b(hitl|rbac|tenant|entitas|payload)\b/i,
    hint: 'Hindari istilah sistem pada teks pengguna'
  },
  { pattern: /—/, hint: 'Hindari em dash (—) pada teks pengguna' }
]

const SERVER_COPY_PROPS = new Set(['title', 'body', 'summaryText', 'description', 'message'])

function isUiOrMailCopyFile(file: string): boolean {
  if (file.startsWith('src/app/') && file.endsWith('.tsx')) return true
  if (file.startsWith('src/components/layout/')) return true
  if (file.startsWith('src/server/mail/templates/') && file.endsWith('.tsx')) return true
  if (file.startsWith('src/features/')) {
    if (file.includes('/api/') || file.endsWith('/types.ts')) return false
    return true
  }
  if (SHARED_COPY_FILES.has(file)) return true
  if (file.startsWith('src/shared/') && file.endsWith('-schemas.ts')) return true
  return false
}

function isServerCopyFile(file: string): boolean {
  return (
    (file.startsWith('src/server/modules/') || file.startsWith('src/server/api/')) &&
    !file.endsWith('.types.ts')
  )
}

function isTechnicalLiteral(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed || trimmed.length < 2) return true
  if (trimmed.startsWith('/') || trimmed.startsWith('?') || trimmed.startsWith('http')) return true
  if (trimmed.startsWith('nadi:') || trimmed.includes('://')) return true
  if (trimmed.includes('_') && /^[A-Z0-9_]+$/.test(trimmed)) return true
  return /^[a-z0-9_.:/?&=-]+$/.test(trimmed)
}

function isInsideIgnoredContext(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent
  while (current) {
    if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current)) return true
    if (ts.isPropertyAssignment(current) && current.name === node) return true
    if (ts.isTypeNode(current)) return true
    if (ts.isJsxAttribute(current)) {
      const attrName = current.name.getText()
      if (IGNORED_JSX_ATTRS.has(attrName) || attrName.startsWith('data-')) return true
    }
    if (ts.isCallExpression(current)) {
      const callee = current.expression.getText()
      if (
        callee.startsWith('console.') ||
        callee.startsWith('logger.') ||
        callee.startsWith('log.') ||
        callee === 'z.enum' ||
        callee === 'z.literal'
      ) {
        return true
      }
    }
    current = current.parent
  }
  return false
}

function isServerUserString(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent
  while (current) {
    if (ts.isNewExpression(current) && current.expression.getText().endsWith('Error')) {
      return true
    }
    if (
      ts.isPropertyAssignment(current) &&
      ts.isIdentifier(current.name) &&
      SERVER_COPY_PROPS.has(current.name.text)
    ) {
      return true
    }
    if (ts.isCallExpression(current)) {
      const callee = current.expression.getText()
      if (
        callee.startsWith('logger.') ||
        callee.startsWith('log.') ||
        callee.startsWith('console.')
      ) {
        return false
      }
    }
    current = current.parent
  }
  return false
}

function checkText(
  file: string,
  node: ts.Node,
  text: string,
  sourceFile: ts.SourceFile,
  violations: RuleViolation[]
): void {
  if (isTechnicalLiteral(text)) return
  for (const rule of FORBIDDEN_TERMS) {
    if (rule.pattern.test(text)) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
      violations.push({
        file,
        line,
        rule: 'ux-user-language',
        message: `${rule.hint} ("${text.trim().replace(/\s+/g, ' ').slice(0, 60)}")`
      })
      return
    }
  }
}

export function checkUserLanguage(file: string, sourceFile: ts.SourceFile): RuleViolation[] {
  const uiMode = isUiOrMailCopyFile(file)
  const serverMode = !uiMode && isServerCopyFile(file)
  if (!uiMode && !serverMode) return []

  const violations: RuleViolation[] = []

  function visit(node: ts.Node): void {
    if (uiMode && ts.isJsxText(node)) {
      checkText(file, node, node.text, sourceFile, violations)
    } else if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      if (!isInsideIgnoredContext(node) && (uiMode || isServerUserString(node))) {
        checkText(file, node, node.text, sourceFile, violations)
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}
