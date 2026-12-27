import { existsSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

function isNextDevRunningInWorkspace(cwd: string): boolean {
  let entries: string[]
  try {
    entries = readdirSync('/proc')
  } catch {
    return false
  }
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue
    const pid = Number(entry)
    if (!Number.isFinite(pid) || pid === process.pid) continue
    try {
      const cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ')
      if (!cmdline.includes('next-server') && !cmdline.includes('next dev')) continue
      if (readlinkSync(`/proc/${pid}/cwd`) === cwd) return true
    } catch {
      continue
    }
  }
  return false
}

function readDirSizeBytes(targetDir: string): number {
  let total = 0
  const stack = [targetDir]
  while (stack.length > 0) {
    const current = stack.pop()
    if (!current) continue
    let entries
    try {
      entries = readdirSync(current, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const fullPath = join(current, entry.name)
      try {
        if (entry.isDirectory()) {
          stack.push(fullPath)
        } else if (entry.isFile()) {
          total += statSync(fullPath).size
        }
      } catch {
        continue
      }
    }
  }
  return total
}

function readDirSizeMb(targetDir: string): number {
  return Math.round(readDirSizeBytes(targetDir) / (1024 * 1024))
}

function main(): void {
  const cwd = process.cwd()
  if (isNextDevRunningInWorkspace(cwd)) {
    process.stderr.write(
      'clean:dev dibatalkan: server next dev masih berjalan di workspace ini. Hentikan dulu sebelum membersihkan .next/dev.\n'
    )
    process.exit(1)
  }

  const targetDir = resolve(cwd, '.next/dev')
  if (!existsSync(targetDir)) {
    process.stdout.write('.next/dev tidak ditemukan; tidak ada yang dihapus.\n')
    return
  }

  const sizeMb = readDirSizeMb(targetDir)
  rmSync(targetDir, { recursive: true, force: true })
  process.stdout.write(`Berhasil menghapus .next/dev (~${sizeMb} MB dibebaskan).\n`)
}

main()
