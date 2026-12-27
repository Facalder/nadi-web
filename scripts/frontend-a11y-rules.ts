import ts from 'typescript'
import type { RuleViolation } from './complexity-rules'

const FORM_CONTROL_TAGS = new Set(['Input', 'Textarea', 'input', 'textarea'])
const BUTTON_TAGS = new Set(['Button', 'InputGroupButton'])

const FORBIDDEN_HTML_TAGS = new Map<string, { rule: string; message: string }>([
  [
    'hr',
    {
      rule: 'no-hr-tag',
      message: 'Dilarang <hr>; gunakan whitespace, kontras permukaan, atau Separator'
    }
  ],
  [
    'img',
    {
      rule: 'no-img-element',
      message: 'Dilarang <img>; gunakan Image resmi dari next/image'
    }
  ]
])

function getAttr(attrs: ts.JsxAttributes, name: string): ts.JsxAttribute | undefined {
  for (const prop of attrs.properties) {
    if (ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === name) {
      return prop
    }
  }
  return undefined
}

function getStringLiteralAttrValue(attr: ts.JsxAttribute | undefined): string | null {
  if (!attr?.initializer) {
    return null
  }
  if (ts.isStringLiteral(attr.initializer)) {
    return attr.initializer.text
  }
  if (
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression &&
    ts.isStringLiteral(attr.initializer.expression)
  ) {
    return attr.initializer.expression.text
  }
  return null
}

function checkFormControlAttrs(
  file: string,
  tagName: string,
  attrs: ts.JsxAttributes,
  line: number
): RuleViolation[] {
  const isEnforcedScope =
    file.startsWith('src/features/') || file.startsWith('src/components/layout/')
  if (!isEnforcedScope || !FORM_CONTROL_TAGS.has(tagName)) {
    return []
  }

  const violations: RuleViolation[] = []
  if (!getAttr(attrs, 'name')) {
    violations.push({
      file,
      line,
      rule: 'a11y-form-name',
      message: `${tagName} wajib memiliki prop name`
    })
  }
  if (!getAttr(attrs, 'autoComplete')) {
    violations.push({
      file,
      line,
      rule: 'a11y-form-autocomplete',
      message: `${tagName} wajib memiliki prop autoComplete eksplisit`
    })
  }
  const placeholderAttr = getAttr(attrs, 'placeholder')
  const placeholderVal = getStringLiteralAttrValue(placeholderAttr)
  if (!placeholderAttr || (placeholderVal !== null && !placeholderVal.endsWith('…'))) {
    violations.push({
      file,
      line,
      rule: 'a11y-form-placeholder',
      message: `${tagName} wajib memiliki placeholder berakhiran elipsis tunggal …`
    })
  }
  return violations
}

function checkSelectStructure(
  file: string,
  node: ts.JsxElement,
  sourceFile: ts.SourceFile
): RuleViolation[] {
  const tagName = node.openingElement.tagName.getText(sourceFile)
  if (tagName !== 'SelectContent') {
    return []
  }
  const violations: RuleViolation[] = []
  for (const child of node.children) {
    if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
      const childTag = ts.isJsxElement(child)
        ? child.openingElement.tagName.getText(sourceFile)
        : child.tagName.getText(sourceFile)
      if (childTag === 'SelectItem') {
        const line = sourceFile.getLineAndCharacterOfPosition(child.getStart(sourceFile)).line + 1
        violations.push({
          file,
          line,
          rule: 'a11y-select-group',
          message: '<SelectItem> di dalam <SelectContent> wajib dibungkus <SelectGroup>'
        })
      }
    }
  }
  return violations
}

function collectPhosphorIconImports(sourceFile: ts.SourceFile): Set<string> {
  const icons = new Set<string>()
  for (const stmt of sourceFile.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) {
      continue
    }
    if (stmt.moduleSpecifier.text !== '@phosphor-icons/react') {
      continue
    }
    const namedBindings = stmt.importClause?.namedBindings
    if (!namedBindings || !ts.isNamedImports(namedBindings)) {
      continue
    }
    for (const element of namedBindings.elements) {
      if (element.name.text.endsWith('Icon')) {
        icons.add(element.name.text)
      }
    }
  }
  return icons
}

function checkPhosphorIconA11y(
  file: string,
  tagName: string,
  attrs: ts.JsxAttributes,
  line: number,
  phosphorIcons: Set<string>
): RuleViolation[] {
  const isEnforcedScope =
    file.startsWith('src/features/') ||
    file.startsWith('src/components/layout/') ||
    file.startsWith('src/app/')
  if (!isEnforcedScope || !phosphorIcons.has(tagName)) {
    return []
  }
  const hasAriaHidden = Boolean(getAttr(attrs, 'aria-hidden'))
  const hasAriaLabel = Boolean(getAttr(attrs, 'aria-label') || getAttr(attrs, 'aria-labelledby'))
  if (hasAriaHidden || hasAriaLabel) {
    return []
  }
  return [
    {
      file,
      line,
      rule: 'a11y-phosphor-aria-hidden',
      message: `Ikon dekoratif ${tagName} wajib memiliki aria-hidden="true" atau aria-label`
    }
  ]
}

function checkButtonUx(
  file: string,
  tagName: string,
  attrs: ts.JsxAttributes,
  line: number
): RuleViolation[] {
  const isEnforcedScope =
    file.startsWith('src/features/') ||
    file.startsWith('src/components/layout/') ||
    file.startsWith('src/app/')
  if (!isEnforcedScope || !BUTTON_TAGS.has(tagName)) {
    return []
  }

  const sizeAttr = getAttr(attrs, 'size')
  const implicitSize = tagName === 'InputGroupButton' ? 'xs' : 'default'
  const size = sizeAttr ? getStringLiteralAttrValue(sizeAttr) : implicitSize
  const violations: RuleViolation[] = []
  if (size === 'xs' || size === 'icon-xs') {
    violations.push({
      file,
      line,
      rule: 'ux-target-size',
      message: `${tagName} ukuran ${size} (24px) terlalu kecil untuk disentuh; gunakan default atau icon`
    })
  }
  const hasLabel = Boolean(getAttr(attrs, 'aria-label') || getAttr(attrs, 'aria-labelledby'))
  if (size?.startsWith('icon') && !hasLabel) {
    violations.push({
      file,
      line,
      rule: 'a11y-icon-button-label',
      message: `${tagName} khusus ikon wajib memiliki aria-label atau aria-labelledby`
    })
  }
  return violations
}

export function checkFrontendA11yRules(file: string, sourceFile: ts.SourceFile): RuleViolation[] {
  if (!file.endsWith('.tsx')) {
    return []
  }
  const phosphorIcons = collectPhosphorIconImports(sourceFile)
  const violations: RuleViolation[] = []

  function visit(node: ts.Node): void {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
      if (node.text.includes('transition-all')) {
        violations.push({
          file,
          line,
          rule: 'no-transition-all',
          message: 'Dilarang transition-all; tentukan properti transisi spesifik'
        })
      }
      if (node.text.includes('...')) {
        violations.push({
          file,
          line,
          rule: 'use-unicode-ellipsis',
          message: 'Gunakan elipsis tunggal … alih-alih ... ASCII di UI'
        })
      }
    }

    if (ts.isJsxText(node) && node.text.includes('...')) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
      violations.push({
        file,
        line,
        rule: 'use-unicode-ellipsis',
        message: 'Gunakan elipsis tunggal … alih-alih ... ASCII di teks JSX'
      })
    }

    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tagName = node.tagName.getText(sourceFile)
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
      const forbiddenTag = FORBIDDEN_HTML_TAGS.get(tagName)
      if (forbiddenTag) {
        violations.push({
          file,
          line,
          rule: forbiddenTag.rule,
          message: forbiddenTag.message
        })
      }
      if (
        !file.startsWith('src/components/ui/') &&
        getAttr(node.attributes, 'dangerouslySetInnerHTML')
      ) {
        violations.push({
          file,
          line,
          rule: 'no-dangerously-set-inner-html',
          message: 'Dilarang dangerouslySetInnerHTML di luar src/components/ui/**'
        })
      }
      violations.push(...checkFormControlAttrs(file, tagName, node.attributes, line))
      violations.push(...checkButtonUx(file, tagName, node.attributes, line))
      violations.push(...checkPhosphorIconA11y(file, tagName, node.attributes, line, phosphorIcons))
    }

    if (ts.isJsxElement(node)) {
      violations.push(...checkSelectStructure(file, node, sourceFile))
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}
