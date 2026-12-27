import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

function isNextDevRunningInWorkspace(cwd: string): boolean {
  const ps = spawnSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' })
  if (ps.status !== 0) return false
  for (const line of ps.stdout.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const isNextDev = trimmed.includes('next-server') || trimmed.includes('next dev')
    if (!isNextDev) continue
    const pid = Number(trimmed.split(/\s+/)[0])
    if (!Number.isFinite(pid) || pid === process.pid) continue
    const cwdLink = spawnSync('readlink', [`/proc/${pid}/cwd`], { encoding: 'utf8' })
    if (cwdLink.status === 0 && cwdLink.stdout.trim() === cwd) {
      return true
    }
  }
  return false
}

function readDirSizeMb(targetDir: string): number {
  const du = spawnSync('du', ['-sk', targetDir], { encoding: 'utf8' })
  if (du.status !== 0) return 0
  const kb = Number(du.stdout.trim().split(/\s+/)[0])
  return Number.isFinite(kb) ? Math.round(kb / 1024) : 0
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
