import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const FORBIDDEN_SECRET_KEYS = [
  'BETTER_AUTH_SECRET',
  'RESEND_API_KEY',
  'OPENROUTER_API_KEY',
  'CRON_SECRET',
  'TAVILY_API_KEY'
] as const

const TARGET_FILES = ['.env', '.env.development.local', '.env.production'] as const
const LOCAL_HOST_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i
const ENV_KEY_DECL_RE = /^\s+([A-Z][A-Z0-9_]+)\s*:/gm

export type EnvLeakFinding = {
  file: string
  key: string
  reason: string
}

type ParsedEnvEntry = {
  key: string
  value: string
  lineNumber: number
}

function parseEnvEntries(content: string): ParsedEnvEntry[] {
  const entries: ParsedEnvEntry[] = []
  const lines = content.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]?.trim() ?? ''
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    const rawValue = line.slice(eqIndex + 1).trim()
    const value = rawValue.replace(/^['"]|['"]$/g, '').trim()
    entries.push({ key, value, lineNumber: i + 1 })
  }
  return entries
}

export function extractSchemaEnvKeys(schemaSource: string): string[] {
  const keys = new Set<string>()
  for (const match of schemaSource.matchAll(ENV_KEY_DECL_RE)) {
    const key = match[1]
    if (key) keys.add(key)
  }
  return Array.from(keys)
}

export function inspectEnvTextForLeaks(file: string, content: string): EnvLeakFinding[] {
  const findings: EnvLeakFinding[] = []
  const forbidden = new Set<string>(FORBIDDEN_SECRET_KEYS)
  const seen = new Set<string>()

  for (const entry of parseEnvEntries(content)) {
    if (seen.has(entry.key)) {
      findings.push({
        file,
        key: entry.key,
        reason: 'kunci ganda dalam file yang sama'
      })
    }
    seen.add(entry.key)

    if (forbidden.has(entry.key) && entry.value.length > 0) {
      findings.push({
        file,
        key: entry.key,
        reason: 'rahasia produksi tidak boleh berada di file .env yang ikut terbundel OpenNext'
      })
    }
    if (entry.key === 'RATE_LIMIT_DRIVER' && entry.value === 'memory') {
      findings.push({
        file,
        key: entry.key,
        reason: 'RATE_LIMIT_DRIVER bernilai lokal (memory) tidak boleh terbawa ke produksi'
      })
    }
    if (file === '.env.production') {
      if (entry.key === 'CACHE_DRIVER' && entry.value === 'memory') {
        findings.push({
          file,
          key: entry.key,
          reason: 'CACHE_DRIVER di .env.production harus cloudflare-kv'
        })
      }
      if (
        (entry.key === 'NEXT_PUBLIC_APP_URL' || entry.key === 'BETTER_AUTH_URL') &&
        LOCAL_HOST_RE.test(entry.value)
      ) {
        findings.push({
          file,
          key: entry.key,
          reason: 'URL produksi di .env.production tidak boleh mengarah ke localhost'
        })
      }
      if (entry.key === 'DEV_ALLOWED_ORIGINS' && entry.value.length > 0) {
        findings.push({
          file,
          key: entry.key,
          reason: 'DEV_ALLOWED_ORIGINS di .env.production harus kosong'
        })
      }
    }
  }

  return findings
}

export function inspectDevVarsForOverlap(file: string, content: string): EnvLeakFinding[] {
  const allowedSecrets = new Set<string>(FORBIDDEN_SECRET_KEYS)
  const findings: EnvLeakFinding[] = []
  const seen = new Set<string>()
  for (const entry of parseEnvEntries(content)) {
    if (seen.has(entry.key)) {
      findings.push({ file, key: entry.key, reason: 'kunci ganda dalam file rahasia' })
    }
    seen.add(entry.key)
    if (!allowedSecrets.has(entry.key)) {
      findings.push({
        file,
        key: entry.key,
        reason: 'pengaturan non-rahasia tidak boleh ada di .dev.vars karena menimpa .env'
      })
    }
  }
  return findings
}

export function inspectEnvCompleteness(
  file: string,
  content: string,
  requiredKeys: readonly string[]
): EnvLeakFinding[] {
  const present = new Set(parseEnvEntries(content).map((entry) => entry.key))
  const findings: EnvLeakFinding[] = []
  for (const key of requiredKeys) {
    if (!present.has(key)) {
      findings.push({
        file,
        key,
        reason: `kunci konfigurasi belum terdaftar di ${file}`
      })
    }
  }
  return findings
}

function collectRequiredNonSecretKeys(rootDir: string): string[] {
  const secretSet = new Set<string>([...FORBIDDEN_SECRET_KEYS, 'NODE_ENV'])
  const serverSource = readFileSync(resolve(rootDir, 'src/server/env.ts'), 'utf8')
  const publicSource = readFileSync(resolve(rootDir, 'src/shared/env.ts'), 'utf8')
  const allKeys = new Set([
    ...extractSchemaEnvKeys(serverSource),
    ...extractSchemaEnvKeys(publicSource)
  ])
  return Array.from(allKeys).filter((key) => !secretSet.has(key))
}

function main(): void {
  const rootDir = process.cwd()
  const findings: EnvLeakFinding[] = []

  for (const filename of TARGET_FILES) {
    const fullPath = resolve(rootDir, filename)
    if (!existsSync(fullPath)) continue
    findings.push(...inspectEnvTextForLeaks(filename, readFileSync(fullPath, 'utf8')))
  }

  for (const devFile of ['.dev.vars', '.dev.vars.example']) {
    const fullPath = resolve(rootDir, devFile)
    if (!existsSync(fullPath)) continue
    findings.push(...inspectDevVarsForOverlap(devFile, readFileSync(fullPath, 'utf8')))
  }

  const requiredKeys = collectRequiredNonSecretKeys(rootDir)
  for (const templateFile of ['.env.example', '.env.remote.example', '.env.production']) {
    const fullPath = resolve(rootDir, templateFile)
    if (!existsSync(fullPath)) {
      if (templateFile === '.env.production') continue
      findings.push({
        file: templateFile,
        key: '*',
        reason: `${templateFile} wajib tersedia`
      })
      continue
    }
    const content = readFileSync(fullPath, 'utf8')
    findings.push(...inspectEnvTextForLeaks(templateFile, content))
    findings.push(...inspectEnvCompleteness(templateFile, content, requiredKeys))
  }

  if (findings.length > 0) {
    process.stderr.write(
      'check:env gagal — ditemukan kebocoran rahasia, konfigurasi ganda, atau env belum lengkap:\n'
    )
    for (const item of findings) {
      process.stderr.write(`- ${item.file}: ${item.key} (${item.reason})\n`)
    }
    process.stderr.write(
      'Pindahkan rahasia ke .dev.vars (lokal) atau wrangler secret put (produksi).\n'
    )
    process.exit(1)
  }

  process.stdout.write(
    `check:env lulus (${requiredKeys.length} kunci konfigurasi lengkap, tanpa rahasia atau tumpang tindih).\n`
  )
}

if (import.meta.main) {
  main()
}
