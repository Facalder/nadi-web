import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const FORBIDDEN_SECRET_KEYS = [
  'BETTER_AUTH_SECRET',
  'RESEND_API_KEY',
  'OPENROUTER_API_KEY',
  'CRON_SECRET',
  'TAVILY_API_KEY'
] as const

const TARGET_FILES = ['.env', '.env.production'] as const

export type EnvLeakFinding = {
  file: string
  key: string
  reason: string
}

export function inspectEnvTextForLeaks(file: string, content: string): EnvLeakFinding[] {
  const findings: EnvLeakFinding[] = []
  const forbidden = new Set<string>(FORBIDDEN_SECRET_KEYS)

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    const rawValue = line.slice(eqIndex + 1).trim()
    const unquoted = rawValue.replace(/^['"]|['"]$/g, '').trim()

    if (forbidden.has(key) && unquoted.length > 0) {
      findings.push({
        file,
        key,
        reason: 'rahasia produksi tidak boleh berada di file .env yang ikut terbundel OpenNext'
      })
    }
    if (key === 'RATE_LIMIT_DRIVER' && unquoted === 'memory') {
      findings.push({
        file,
        key,
        reason: 'RATE_LIMIT_DRIVER bernilai lokal (memory) tidak boleh terbawa ke produksi'
      })
    }
  }

  return findings
}

function main(): void {
  const findings: EnvLeakFinding[] = []
  for (const filename of TARGET_FILES) {
    const fullPath = resolve(process.cwd(), filename)
    if (!existsSync(fullPath)) continue
    findings.push(...inspectEnvTextForLeaks(filename, readFileSync(fullPath, 'utf8')))
  }

  if (findings.length > 0) {
    process.stderr.write(
      'check:env gagal — ditemukan konfigurasi lokal yang akan ikut terbundel ke build produksi:\n'
    )
    for (const item of findings) {
      process.stderr.write(`- ${item.file}: ${item.key} (${item.reason})\n`)
    }
    process.stderr.write(
      'Pindahkan rahasia ke .dev.vars (lokal) atau wrangler secret put (produksi).\n'
    )
    process.exit(1)
  }

  process.stdout.write('check:env lulus (tidak ada rahasia atau driver lokal di .env).\n')
}

if (import.meta.main) {
  main()
}
