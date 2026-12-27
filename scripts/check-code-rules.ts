import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { extractAstFacts } from './backend-ast-facts'
import { checkBackendRules } from './backend-pattern-rules'
import {
  checkDirectoryDepth,
  checkFunctionLength,
  checkIfDepth,
  checkKebabCaseFilename,
  checkLineCount,
  checkZeroComments,
  type RuleViolation
} from './complexity-rules'
import { checkFrontendA11yRules } from './frontend-a11y-rules'
import { checkShadcnUsage } from './frontend-component-rules'
import { checkUserLanguage } from './frontend-copy-rules'
import { checkFrontendRules } from './frontend-pattern-rules'

const SCAN_DIRS = ['src', 'tests', 'scripts']
const EXTENSIONS = new Set(['.ts', '.tsx', '.mjs'])
const IGNORED_FILES = new Set(['next-env.d.ts', 'cloudflare-env.d.ts', 'worker-configuration.d.ts'])

function collectFiles(rootDir: string): string[] {
  const results: string[] = []

  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (
      entry.isFile() &&
      EXTENSIONS.has(path.extname(entry.name)) &&
      !IGNORED_FILES.has(entry.name)
    ) {
      results.push(entry.name)
    }
  }

  function walk(relDir: string): void {
    const absDir = path.join(rootDir, relDir)
    if (!fs.existsSync(absDir)) {
      return
    }
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      const relPath = path.posix.join(relDir, entry.name)
      if (entry.isDirectory()) {
        walk(relPath)
      } else if (entry.isFile() && EXTENSIONS.has(path.extname(entry.name))) {
        results.push(relPath)
      }
    }
  }

  for (const dir of SCAN_DIRS) {
    walk(dir)
  }
  return results.sort((a, b) => a.localeCompare(b))
}

function analyzeFile(rootDir: string, relFile: string): RuleViolation[] {
  const absPath = path.join(rootDir, relFile)
  const sourceText = fs.readFileSync(absPath, 'utf8')
  const scriptKind = relFile.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sourceFile = ts.createSourceFile(
    relFile,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  )
  const facts = extractAstFacts(relFile, sourceFile)

  return [
    ...checkDirectoryDepth(relFile),
    ...checkKebabCaseFilename(relFile),
    ...checkLineCount(relFile, sourceText),
    ...checkZeroComments(relFile, sourceText, sourceFile),
    ...checkIfDepth(relFile, sourceFile),
    ...checkFunctionLength(relFile, sourceFile),
    ...checkBackendRules(facts),
    ...checkFrontendRules(facts),
    ...checkFrontendA11yRules(relFile, sourceFile),
    ...checkShadcnUsage(relFile, sourceFile),
    ...checkUserLanguage(relFile, sourceFile)
  ]
}

function main(): void {
  const rootDir = process.cwd()
  const files = collectFiles(rootDir)
  const allViolations: RuleViolation[] = []

  for (const file of files) {
    allViolations.push(...analyzeFile(rootDir, file))
  }

  if (allViolations.length > 0) {
    for (const v of allViolations) {
      console.error(`${v.file}:${v.line} [${v.rule}] ${v.message}`)
    }
    console.error(`Total pelanggaran aturan statis: ${allViolations.length}`)
    process.exit(1)
  }

  console.log(`check:rules lulus (${files.length} file terverifikasi, 0 pelanggaran)`)
}

main()
