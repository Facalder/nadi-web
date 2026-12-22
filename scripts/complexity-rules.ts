import path from 'node:path'
import ts from 'typescript'

export type RuleViolation = {
  file: string
  line: number
  rule: string
  message: string
}

const MAX_LOC = 300
const MAX_FN_LOC = 120
const MAX_IF_DEPTH = 4
const MAX_DIR_DEPTH = 4
const DEPTH_EXEMPT_PREFIXES = ['src/app/']
const KEBAB_SEGMENT_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function checkLineCount(file: string, sourceText: string): RuleViolation[] {
  const lines = sourceText.split(/\r?\n/)
  if (lines.length <= MAX_LOC) {
    return []
  }
  return [
    {
      file,
      line: MAX_LOC + 1,
      rule: 'max-loc',
      message: `File melebihi batas ${MAX_LOC} baris (${lines.length} baris)`
    }
  ]
}

export function checkDirectoryDepth(file: string): RuleViolation[] {
  if (DEPTH_EXEMPT_PREFIXES.some((prefix) => file.startsWith(prefix))) {
    return []
  }
  const dirDepth = file.split('/').length - 1
  if (dirDepth <= MAX_DIR_DEPTH) {
    return []
  }
  return [
    {
      file,
      line: 1,
      rule: 'max-dir-depth',
      message: `Kedalaman direktori melebihi batas ${MAX_DIR_DEPTH} segmen (${dirDepth})`
    }
  ]
}

export function checkKebabCaseFilename(file: string): RuleViolation[] {
  if (!file.includes('/') || file.startsWith('src/app/')) {
    return []
  }
  const baseName = path.posix.basename(file)
  const segments = baseName.split('.')
  if (segments.length < 2) {
    return []
  }
  const stem = segments[0]
  if (KEBAB_SEGMENT_RE.test(stem)) {
    return []
  }
  return [
    {
      file,
      line: 1,
      rule: 'kebab-case-filename',
      message: `Nama file wajib kebab-case: ${baseName}`
    }
  ]
}

export function checkZeroComments(
  file: string,
  sourceText: string,
  sourceFile: ts.SourceFile
): RuleViolation[] {
  const seen = new Set<number>()
  const violations: RuleViolation[] = []

  function recordRanges(ranges: ts.CommentRange[] | undefined): void {
    if (!ranges) {
      return
    }
    for (const range of ranges) {
      if (seen.has(range.pos)) {
        continue
      }
      seen.add(range.pos)
      const line = sourceText.slice(0, range.pos).split(/\r?\n/).length
      violations.push({
        file,
        line,
        rule: 'zero-comments',
        message: 'Komentar kode dilarang; jaga kejelasan lewat penamaan dan docs/'
      })
    }
  }

  function visit(node: ts.Node): void {
    recordRanges(ts.getLeadingCommentRanges(sourceText, node.getFullStart()))
    recordRanges(ts.getTrailingCommentRanges(sourceText, node.getEnd()))
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  recordRanges(ts.getLeadingCommentRanges(sourceText, sourceFile.endOfFileToken.getFullStart()))
  return violations.sort((a, b) => a.line - b.line)
}

function walkIfDepth(
  node: ts.Node,
  depth: number,
  sourceFile: ts.SourceFile,
  file: string,
  violations: RuleViolation[]
): void {
  if (ts.isIfStatement(node)) {
    const nextDepth = depth + 1
    if (nextDepth > MAX_IF_DEPTH) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
      violations.push({
        file,
        line,
        rule: 'max-if-depth',
        message: `Kedalaman if melebihi ${MAX_IF_DEPTH} (kedalaman ${nextDepth})`
      })
    }
    walkIfDepth(node.thenStatement, nextDepth, sourceFile, file, violations)
    if (node.elseStatement) {
      const elseDepth = ts.isIfStatement(node.elseStatement) ? depth : nextDepth
      walkIfDepth(node.elseStatement, elseDepth, sourceFile, file, violations)
    }
    return
  }

  if (ts.isFunctionLike(node) && depth > 0) {
    ts.forEachChild(node, (child) => walkIfDepth(child, 0, sourceFile, file, violations))
    return
  }

  ts.forEachChild(node, (child) => walkIfDepth(child, depth, sourceFile, file, violations))
}

export function checkIfDepth(file: string, sourceFile: ts.SourceFile): RuleViolation[] {
  const violations: RuleViolation[] = []
  walkIfDepth(sourceFile, 0, sourceFile, file, violations)
  return violations
}

export function checkFunctionLength(file: string, sourceFile: ts.SourceFile): RuleViolation[] {
  const violations: RuleViolation[] = []

  function visit(node: ts.Node): void {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isMethodDeclaration(node) ||
      ts.isArrowFunction(node)
    ) {
      const start = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line
      const end = sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line
      const span = end - start + 1
      if (span > MAX_FN_LOC) {
        violations.push({
          file,
          line: start + 1,
          rule: 'max-fn-loc',
          message: `Fungsi melebihi batas ${MAX_FN_LOC} baris (${span} baris)`
        })
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}
