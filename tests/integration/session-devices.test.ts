import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { session, user } from '@/server/db/schema'
import { createClient, prepareTestDatabase, testBindings } from '../support/store-fixture'

type Device = {
  id: string
  ipAddress: string | null
  lastActiveAt: string | null
  isCurrent: boolean
  isActiveNow: boolean
}

const PASSWORD = 'OwnerPassword123!'
const database = () => createDbClient(testBindings.DB)

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return createApiApp().request(
    `http://localhost:3000/api/v1${path}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        ...headers
      },
      body: JSON.stringify(body)
    },
    testBindings
  )
}

async function createAccount() {
  const email = `device-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  await post('/auth/sign-up/email', { name: 'Pemilik Uji', email, password: PASSWORD })
  await database().update(user).set({ emailVerified: true }).where(eq(user.email, email))
  return email
}

async function signIn(email: string, ip = '203.0.113.7') {
  const res = await post(
    '/auth/sign-in/email',
    { email, password: PASSWORD },
    { 'cf-connecting-ip': ip }
  )
  const cookie = res.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')
  return createClient(cookie)
}

async function listDevices(device: Awaited<ReturnType<typeof signIn>>) {
  return (await device<Device[]>('GET', '/auth/sessions')).data
}

beforeAll(prepareTestDatabase)

describe('Perangkat aktif', () => {
  it('menampilkan IP dan waktu terakhir aktif tanpa token sesi', async () => {
    const laptop = await signIn(await createAccount())

    const devices = await listDevices(laptop)

    expect(devices).toHaveLength(1)
    expect(devices[0]).toMatchObject({
      ipAddress: '203.0.113.7',
      isCurrent: true,
      isActiveNow: true
    })
    expect(devices[0].lastActiveAt).not.toBeNull()
    expect(devices[0]).not.toHaveProperty('token')
  })

  it('menutup jalur lama yang membagikan token sesi', async () => {
    for (const path of ['/auth/list-sessions', '/auth/list-sessions/']) {
      const res = await createApiApp().request(
        `http://localhost:3000/api/v1${path}`,
        {},
        testBindings
      )
      expect(res.status).toBe(404)
    }
    expect((await post('/auth/revoke-session', { token: 'apa saja' })).status).toBe(404)
  })

  it('membuat perangkat yang dikeluarkan langsung ditolak', async () => {
    const email = await createAccount()
    const laptop = await signIn(email)
    const phone = await signIn(email)
    const other = (await listDevices(laptop)).find((device) => !device.isCurrent)!

    const res = await laptop('DELETE', `/auth/sessions/${other.id}`)

    expect(res.status).toBe(200)
    expect((await phone('GET', '/auth/me')).status).toBe(401)
    expect((await laptop('GET', '/auth/me')).status).toBe(200)
  })

  it('menolak mengeluarkan perangkat akun lain', async () => {
    const owner = await signIn(await createAccount())
    const stranger = await signIn(await createAccount())
    const [target] = await listDevices(owner)

    const res = await stranger('DELETE', `/auth/sessions/${target.id}`)

    expect(res.status).toBe(404)
    expect((await owner('GET', '/auth/me')).status).toBe(200)
  })

  it('mengeluarkan semua perangkat lain sekaligus', async () => {
    const email = await createAccount()
    const laptop = await signIn(email)
    const phone = await signIn(email)
    const tablet = await signIn(email)

    await laptop('POST', '/auth/sessions/revoke-others', {})

    expect((await phone('GET', '/auth/me')).status).toBe(401)
    expect((await tablet('GET', '/auth/me')).status).toBe(401)
    expect(await listDevices(laptop)).toHaveLength(1)
  })

  it('mencatat terakhir aktif paling sering sekali semenit', async () => {
    const laptop = await signIn(await createAccount())
    const [{ id }] = await listDevices(laptop)
    const stampAfterVisit = async (secondsAgo: number) => {
      const stamp = new Date(Date.now() - secondsAgo * 1000)
      await database().update(session).set({ lastActiveAt: stamp }).where(eq(session.id, id))
      await laptop('GET', '/auth/me')
      const [row] = await database().select().from(session).where(eq(session.id, id))
      return row.lastActiveAt!.getTime() - stamp.getTime()
    }

    expect(await stampAfterVisit(30)).toBe(0)
    expect(await stampAfterVisit(120)).toBeGreaterThan(100_000)
  })
})

describe('Isolasi sesi lintas akun', () => {
  it('menjaga isolasi sesi antar akun berbeda pada satu instance app saat login dan logout bersamaan', async () => {
    const sharedApp = createApiApp()
    const send = (
      method: 'GET' | 'POST',
      path: string,
      opts: { cookie?: string; body?: unknown } = {}
    ) =>
      sharedApp.request(
        `http://localhost:3000/api/v1${path}`,
        {
          method,
          headers: {
            'content-type': 'application/json',
            origin: 'http://localhost:3000',
            'sec-fetch-site': 'same-origin',
            ...(opts.cookie ? { cookie: opts.cookie } : {})
          },
          ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {})
        },
        testBindings
      )
    const loginOnShared = async (email: string) => {
      const res = await send('POST', '/auth/sign-in/email', {
        body: { email, password: PASSWORD }
      })
      expect(res.status).toBe(200)
      const cookie = res.headers
        .getSetCookie()
        .map((raw) => raw.split(';')[0])
        .join('; ')
      return { cookie, res }
    }

    const managerEmail = await createAccount()
    const staffEmail = await createAccount()
    const manager = await loginOnShared(managerEmail)
    const staff = await loginOnShared(staffEmail)
    expect(manager.cookie).not.toBe(staff.cookie)

    const [managerMeRes, staffMeRes] = await Promise.all([
      send('GET', '/auth/me', { cookie: manager.cookie }),
      send('GET', '/auth/me', { cookie: staff.cookie })
    ])
    expect(managerMeRes.status).toBe(200)
    expect(staffMeRes.status).toBe(200)
    expect(managerMeRes.headers.get('cache-control')).toContain('no-store')
    expect(managerMeRes.headers.get('cloudflare-cdn-cache-control')).toBe('no-store')
    expect(managerMeRes.headers.get('vary')).toContain('Cookie')
    const managerMe = (await managerMeRes.json()) as { data: { user: { email: string } } }
    const staffMe = (await staffMeRes.json()) as { data: { user: { email: string } } }
    expect(managerMe.data.user.email).toBe(managerEmail)
    expect(staffMe.data.user.email).toBe(staffEmail)

    const signOutRes = await send('POST', '/auth/sign-out', {
      cookie: manager.cookie,
      body: {}
    })
    expect(signOutRes.status).toBe(200)

    const [managerAfter, staffAfter] = await Promise.all([
      send('GET', '/auth/me', { cookie: manager.cookie }),
      send('GET', '/auth/me', { cookie: staff.cookie })
    ])
    expect(managerAfter.status).toBe(401)
    expect(staffAfter.status).toBe(200)
    const staffAfterBody = (await staffAfter.json()) as { data: { user: { email: string } } }
    expect(staffAfterBody.data.user.email).toBe(staffEmail)
  })
})
