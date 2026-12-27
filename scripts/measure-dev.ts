import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PORT = Number(process.env.MEASURE_PORT ?? '3100')
const BASE_URL = `http://127.0.0.1:${PORT}`
const ROUTES = ['/', '/masuk', '/daftar', '/dasbor/pemilik', '/dasbor/pemilik/kasir'] as const
const TOUCH_TARGET = resolve(process.cwd(), 'src/app/(autentikasi)/masuk/page.tsx')

function readProcessTreeMemoryMb(rootPid: number): { rssMb: number; peakMb: number } {
  const ps = spawnSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8' })
  if (ps.status !== 0) return { rssMb: 0, peakMb: 0 }
  const childrenMap = new Map<number, number[]>()
  for (const line of ps.stdout.split('\n')) {
    const parts = line.trim().split(/\s+/)
    if (parts.length < 2) continue
    const pid = Number(parts[0])
    const ppid = Number(parts[1])
    if (!Number.isFinite(pid) || !Number.isFinite(ppid)) continue
    const list = childrenMap.get(ppid) ?? []
    list.push(pid)
    childrenMap.set(ppid, list)
  }
  const pids = new Set<number>([rootPid])
  const queue = [rootPid]
  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined) break
    for (const child of childrenMap.get(current) ?? []) {
      if (!pids.has(child)) {
        pids.add(child)
        queue.push(child)
      }
    }
  }
  let rssKb = 0
  let peakKb = 0
  for (const pid of pids) {
    const statusPath = `/proc/${pid}/status`
    if (!existsSync(statusPath)) continue
    const text = readFileSync(statusPath, 'utf8')
    const rssMatch = text.match(/VmRSS:\s+(\d+)\s+kB/)
    const peakMatch = text.match(/VmHWM:\s+(\d+)\s+kB/)
    if (rssMatch) rssKb += Number(rssMatch[1])
    if (peakMatch) peakKb += Number(peakMatch[1])
  }
  return { rssMb: Math.round(rssKb / 1024), peakMb: Math.round(peakKb / 1024) }
}

function readNextDirSizeMb(): number {
  if (!existsSync(resolve(process.cwd(), '.next'))) return 0
  const du = spawnSync('du', ['-sk', '.next'], { encoding: 'utf8' })
  if (du.status !== 0) return 0
  const kb = Number(du.stdout.trim().split(/\s+/)[0])
  return Number.isFinite(kb) ? Math.round(kb / 1024) : 0
}

async function timedFetch(path: string): Promise<{ status: number; ms: number }> {
  const start = performance.now()
  const res = await fetch(`${BASE_URL}${path}`, { redirect: 'manual' })
  await res.text()
  return { status: res.status, ms: Math.round(performance.now() - start) }
}

async function waitForReady(childExit: () => number | null): Promise<number> {
  const start = performance.now()
  while (performance.now() - start < 45_000) {
    const code = childExit()
    if (code !== null) {
      throw new Error(`next dev berhenti lebih awal (exit ${code})`)
    }
    try {
      const res = await fetch(`${BASE_URL}/masuk`, { redirect: 'manual' })
      await res.text()
      return Math.round(performance.now() - start)
    } catch {
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  throw new Error('Timeout menunggu server dev siap di port 3100')
}

async function runMeasurement(): Promise<void> {
  let exitCode: number | null = null
  const child = spawn('bunx', ['next', 'dev', '--port', String(PORT)], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true
  })
  child.on('exit', (code) => {
    exitCode = code ?? 0
  })

  const originalContent = readFileSync(TOUCH_TARGET, 'utf8')
  try {
    const readyMs = await waitForReady(() => exitCode)
    const cold: Record<string, { status: number; ms: number }> = {}
    const warm: Record<string, { status: number; ms: number }> = {}
    for (const route of ROUTES) {
      cold[route] = await timedFetch(route)
    }
    for (const route of ROUTES) {
      warm[route] = await timedFetch(route)
    }
    const apiHealthCold = await timedFetch('/api/v1/health')
    const apiHealthWarm = await timedFetch('/api/v1/health')

    writeFileSync(TOUCH_TARGET, `${originalContent}\n`, 'utf8')
    await new Promise((r) => setTimeout(r, 400))
    const afterEdit = await timedFetch('/masuk')
    writeFileSync(TOUCH_TARGET, originalContent, 'utf8')

    const memory = child.pid ? readProcessTreeMemoryMb(child.pid) : { rssMb: 0, peakMb: 0 }
    const nextSizeMb = readNextDirSizeMb()

    const report = {
      port: PORT,
      remoteBindings: process.env.NADI_REMOTE_BINDINGS ?? 'default',
      readyMs,
      apiHealthCold,
      apiHealthWarm,
      cold,
      warm,
      afterEditMasukMs: afterEdit.ms,
      memory,
      nextSizeMb
    }
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
  } finally {
    writeFileSync(TOUCH_TARGET, originalContent, 'utf8')
    if (child.pid) {
      try {
        process.kill(-child.pid, 'SIGTERM')
      } catch {
        child.kill('SIGTERM')
      }
    }
  }
}

runMeasurement().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`measure-dev gagal: ${message}\n`)
  process.exit(1)
})
