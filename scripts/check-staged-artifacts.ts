import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const MAX_STAGED_BYTES = 512 * 1024
const ALLOWED_LARGE_FILES = new Set(['bun.lock'])
const ALLOWED_ENV_FILES = new Set(['.env.example', '.env.remote.example', '.dev.vars.example'])

const FORBIDDEN_PREFIXES = [
  '.next/',
  '.open-next/',
  '.wrangler/',
  '.turbo/',
  '.swc/',
  '.auth/',
  '.vitest/',
  'coverage/',
  'playwright-report/',
  'test-results/',
  'blob-report/',
  'playwright/.cache/',
  'ladle-build/',
  'logs/',
  'out/',
  'build/',
  'tmp/'
]

const FORBIDDEN_EXTENSION_RE = /\.(sqlite|sqlite3|db|db-wal|db-shm|pem|key|p12|crt|lcov)$/i

const SECRET_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'private-key', pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { name: 'aws-access-key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'github-token', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  { name: 'openai-or-gateway-key', pattern: /\bsk-[A-Za-z0-9_-]{24,}\b/ }
]

function runGit(args: string[]): string {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return ''
  }
}

function isForbiddenPath(filePath: string): string | null {
  if (FORBIDDEN_PREFIXES.some((prefix) => filePath.startsWith(prefix))) {
    return `Direktori hasil build/test/log dilarang di-commit: ${filePath}`
  }
  const baseName = filePath.split('/').pop() ?? filePath
  if (
    (baseName.startsWith('.env') || baseName.startsWith('.dev.vars')) &&
    !ALLOWED_ENV_FILES.has(filePath)
  ) {
    return `File environment rahasia dilarang di-commit: ${filePath}`
  }
  if (FORBIDDEN_EXTENSION_RE.test(filePath)) {
    return `File database lokal, sertifikat, atau coverage dilarang di-commit: ${filePath}`
  }
  return null
}

function scanAddedLinesForSecrets(filePath: string): string[] {
  if (filePath === 'scripts/check-staged-artifacts.ts') {
    return []
  }
  const diff = runGit(['diff', '--cached', '-U0', '--', filePath])
  if (!diff) {
    return []
  }
  const violations: string[] = []
  for (const line of diff.split(/\r?\n/)) {
    if (!line.startsWith('+') || line.startsWith('+++')) {
      continue
    }
    for (const check of SECRET_PATTERNS) {
      if (check.pattern.test(line)) {
        violations.push(`Terdeteksi pola rahasia (${check.name}) pada ${filePath}`)
      }
    }
  }
  return violations
}

function main(): void {
  const rawList = runGit(['diff', '--cached', '--name-only', '--diff-filter=ACM'])
  const files = rawList
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)

  if (files.length === 0) {
    return
  }

  const errors: string[] = []
  for (const filePath of files) {
    const pathError = isForbiddenPath(filePath)
    if (pathError) {
      errors.push(pathError)
      continue
    }
    if (!ALLOWED_LARGE_FILES.has(filePath) && fs.existsSync(filePath)) {
      const size = fs.statSync(filePath).size
      if (size > MAX_STAGED_BYTES) {
        errors.push(`Ukuran file staged melebihi ${MAX_STAGED_BYTES} byte: ${filePath} (${size})`)
      }
    }
    errors.push(...scanAddedLinesForSecrets(filePath))
  }

  if (errors.length > 0) {
    for (const err of errors) {
      console.error(`[staged-artifacts] ${err}`)
    }
    process.exit(1)
  }
}

main()
