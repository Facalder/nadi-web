import ts from 'typescript'

export type ImportFact = {
  specifier: string
  line: number
  isTypeOnly: boolean
}

export type CallFact = {
  callee: string
  propertyName: string
  argCount: number
  line: number
}

export type FileAstFacts = {
  file: string
  imports: ImportFact[]
  calls: CallFact[]
  newClassNames: Array<{ name: string; line: number }>
  directives: Array<{ text: string; line: number }>
  hasProcessEnv: Array<{ line: number }>
  firstStatementIsServerOnly: boolean
  nonTypeExports: Array<{ name: string; line: number }>
  interfaceNames: Array<{ name: string; line: number }>
}

function getLine(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
}

function checkFirstServerOnly(sourceFile: ts.SourceFile): boolean {
  const first = sourceFile.statements[0]
  if (!first || !ts.isImportDeclaration(first)) {
    return false
  }
  if (!ts.isStringLiteral(first.moduleSpecifier)) {
    return false
  }
  return first.moduleSpecifier.text === 'server-only' && !first.importClause
}

function collectImport(node: ts.ImportDeclaration, sourceFile: ts.SourceFile): ImportFact | null {
  if (!ts.isStringLiteral(node.moduleSpecifier)) {
    return null
  }
  const isTypeOnly = Boolean(node.importClause?.isTypeOnly)
  return {
    specifier: node.moduleSpecifier.text,
    line: getLine(sourceFile, node),
    isTypeOnly
  }
}

function collectNonTypeExport(
  node: ts.Statement,
  sourceFile: ts.SourceFile
): Array<{ name: string; line: number }> {
  const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined
  const isExported = Boolean(modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
  if (!isExported) {
    return []
  }
  if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) {
    return []
  }
  return [{ name: node.getText(sourceFile).slice(0, 40), line: getLine(sourceFile, node) }]
}

export function extractAstFacts(file: string, sourceFile: ts.SourceFile): FileAstFacts {
  const imports: ImportFact[] = []
  const calls: CallFact[] = []
  const newClassNames: Array<{ name: string; line: number }> = []
  const directives: Array<{ text: string; line: number }> = []
  const hasProcessEnv: Array<{ line: number }> = []
  const nonTypeExports: Array<{ name: string; line: number }> = []
  const interfaceNames: Array<{ name: string; line: number }> = []

  for (const stmt of sourceFile.statements) {
    if (ts.isExpressionStatement(stmt) && ts.isStringLiteral(stmt.expression)) {
      directives.push({ text: stmt.expression.text, line: getLine(sourceFile, stmt) })
    }
    if (ts.isImportDeclaration(stmt)) {
      const fact = collectImport(stmt, sourceFile)
      if (fact) {
        imports.push(fact)
      }
    }
    nonTypeExports.push(...collectNonTypeExport(stmt, sourceFile))
  }

  function visit(node: ts.Node): void {
    if (ts.isInterfaceDeclaration(node)) {
      interfaceNames.push({ name: node.name.text, line: getLine(sourceFile, node) })
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'process' &&
      node.name.text === 'env'
    ) {
      hasProcessEnv.push({ line: getLine(sourceFile, node) })
    }
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
      newClassNames.push({ name: node.expression.text, line: getLine(sourceFile, node) })
    }
    if (ts.isCallExpression(node)) {
      const line = getLine(sourceFile, node)
      const argCount = node.arguments.length
      if (ts.isPropertyAccessExpression(node.expression)) {
        calls.push({
          callee: node.expression.expression.getText(sourceFile),
          propertyName: node.expression.name.text,
          argCount,
          line
        })
      } else if (ts.isIdentifier(node.expression)) {
        calls.push({
          callee: node.expression.text,
          propertyName: '',
          argCount,
          line
        })
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)

  return {
    file,
    imports,
    calls,
    newClassNames,
    directives,
    hasProcessEnv,
    firstStatementIsServerOnly: checkFirstServerOnly(sourceFile),
    nonTypeExports,
    interfaceNames
  }
}
