import { afterEach, describe, expect, it, vi } from 'vitest'
import { slugifyKebab } from '@/server/api/module-helpers'
import { hashPassword, verifyPassword } from '@/server/auth/password'
import { validateServerEnv } from '@/server/env'
import * as loggerModule from '@/server/logging/logger'
import { sendEmailWithResend } from '@/server/mail/resend'
import {
  buildOtpEmail,
  buildResetPasswordEmail,
  buildVerificationEmail
} from '@/server/mail/templates'
import {
  APP_PERMISSIONS,
  extraPermissionsSchema,
  isSubsetPermissions,
  parseExtraPermissionsJson,
  parseRolePermissionsJson,
  resolveEffectivePermissions
} from '@/shared/permissions'
import { buildSuperAdminSeedSql, resolveWranglerSeedArgs } from '../../scripts/seed-super-admin'

describe('Shared permissions catalog and RBAC resolver', () => {
  it('selalu memberi seluruh permission untuk systemKey owner (anti-lockout)', () => {
    const resolved = resolveEffectivePermissions({
      systemKey: 'owner',
      rolePermissions: ['pos:transact'],
      overrides: { grant: [], revoke: ['workspace:manage', 'roles:manage'] }
    })
    expect(resolved).toEqual([...APP_PERMISSIONS])
  })

  it('menghitung effective permissions (role ∪ grant) \\ revoke untuk non-owner', () => {
    const resolved = resolveEffectivePermissions({
      systemKey: null,
      rolePermissions: ['workspace:read', 'pos:transact', 'pos:void'],
      overrides: { grant: ['members:read'], revoke: ['pos:void'] }
    })
    expect(resolved).toEqual(['workspace:read', 'members:read', 'pos:transact'])
  })

  it('menolak overlap antara grant dan revoke pada extraPermissionsSchema', () => {
    const result = extraPermissionsSchema.safeParse({
      grant: ['pos:void'],
      revoke: ['pos:void']
    })
    expect(result.success).toBe(false)
  })

  it('mem-parsing JSON permission secara aman dan memeriksa subset izin', () => {
    expect(parseRolePermissionsJson('["*"]')).toEqual([...APP_PERMISSIONS])
    expect(parseRolePermissionsJson('["pos:transact","invalid:perm"]')).toEqual(['pos:transact'])
    expect(parseRolePermissionsJson('{malformed')).toEqual([])
    expect(parseExtraPermissionsJson('{"grant":["pos:void"],"revoke":[]}')).toEqual({
      grant: ['pos:void'],
      revoke: []
    })
    expect(isSubsetPermissions(['pos:transact'], ['pos:transact', 'pos:void'])).toBe(true)
    expect(isSubsetPermissions(['ai:governance'], ['pos:transact', 'pos:void'])).toBe(false)
  })
})

describe('Server auth env validation', () => {
  it('menolak production tanpa BETTER_AUTH_SECRET minimal 32 karakter', () => {
    expect(() =>
      validateServerEnv({
        NODE_ENV: 'production',
        APP_NAME: 'nadi-web',
        BETTER_AUTH_SECRET: 'too-short'
      })
    ).toThrow()
  })

  it('menolak production tanpa RESEND_API_KEY', () => {
    expect(() =>
      validateServerEnv({
        NODE_ENV: 'production',
        APP_NAME: 'nadi-web',
        BETTER_AUTH_SECRET: 'secret-super-panjang-minimal-32-karakter',
        RESEND_API_KEY: ''
      })
    ).toThrow()
  })

  it('menolak AUTH_SESSION_UPDATE_AGE_SECONDS melebihi AUTH_SESSION_EXPIRES_IN_SECONDS', () => {
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        AUTH_SESSION_EXPIRES_IN_SECONDS: '600',
        AUTH_SESSION_UPDATE_AGE_SECONDS: '1200'
      })
    ).toThrow()
  })

  it('memvalidasi format EMAIL_FROM sesuai aturan Resend', () => {
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        EMAIL_FROM: 'Nadi nadipos.biz.id'
      })
    ).toThrow()

    expect(
      validateServerEnv({
        APP_NAME: 'nadi-web',
        EMAIL_FROM: 'Nadi <noreply@nadipos.biz.id>'
      }).EMAIL_FROM
    ).toBe('Nadi <noreply@nadipos.biz.id>')

    expect(
      validateServerEnv({
        APP_NAME: 'nadi-web',
        EMAIL_FROM: 'noreply@nadipos.biz.id'
      }).EMAIL_FROM
    ).toBe('noreply@nadipos.biz.id')
  })
})

describe('Password scrypt hashing dan SQL seeder', () => {
  it('mem-hash dan memverifikasi password secara konsisten serta menolak format rusak', async () => {
    const hash = await hashPassword('RahasiaKuat123!')
    expect(hash).toContain(':')
    expect(await verifyPassword({ hash, password: 'RahasiaKuat123!' })).toBe(true)
    expect(await verifyPassword({ hash, password: 'SalahPassword1!' })).toBe(false)
    expect(await verifyPassword({ hash: 'invalid-hash', password: 'RahasiaKuat123!' })).toBe(false)
  })

  it('menghasilkan SQL idempoten untuk seeder super_admin', () => {
    const sql = buildSuperAdminSeedSql({
      email: "Admin+1'Test@nadi.id",
      name: "O'Connor Admin",
      passwordHash: 'salt:hash',
      nowMs: 1700000000000
    })
    expect(sql).toContain('ON CONFLICT(email) DO UPDATE SET')
    expect(sql).toContain("role = 'super_admin'")
    expect(sql).toContain("admin+1''test@nadi.id")
    expect(sql).toContain("O''Connor Admin")
  })
})

describe('Email templates dan provider Resend', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('merender template verifikasi, reset password, dan OTP dengan HTML escaping', async () => {
    const verify = await buildVerificationEmail({
      to: 'ibu@toko.id',
      name: '<Bu Sari>',
      url: 'https://nadi.app/verify?t=1&a=2'
    })
    expect(verify.html).toContain('&lt;Bu Sari&gt;')
    expect(verify.html).toContain('#0055ff')
    expect(verify.html).not.toContain('#2563eb')
    expect(verify.html).not.toContain('—')

    const reset = await buildResetPasswordEmail({
      to: 'ibu@toko.id',
      name: 'Bu Sari',
      url: 'https://nadi.app/reset?t=1'
    })
    expect(reset.text).toContain('4 jam')

    const otp = await buildOtpEmail({
      to: 'ibu@toko.id',
      name: 'Bu Sari',
      otp: '482910',
      type: 'sign-in'
    })
    expect(otp.html).toContain('482910')
    expect(otp.text).toContain('10 menit')
  })

  it('mengirim email melalui HTTP API Resend saat RESEND_API_KEY tersedia', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"id":"email_1"}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await sendEmailWithResend(
      {
        to: 'owner@nadi.test',
        subject: 'Uji Resend',
        html: '<p>Halo</p>',
        text: 'Halo'
      },
      {
        NODE_ENV: 'test',
        APP_NAME: 'nadi-web',
        EMAIL_FROM: 'Nadi <noreply@nadi.id>',
        RESEND_API_KEY: 're_test_key_123'
      }
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.resend.com/emails')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key_123')
  })

  it('melempar ServiceUnavailableError dan mencatat detail error Resend', async () => {
    const errorSpy = vi.fn()
    vi.spyOn(loggerModule, 'getLogger').mockReturnValue({ error: errorSpy } as never)
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ name: 'validation_error', message: 'Invalid from field' }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' }
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      sendEmailWithResend(
        {
          to: 'owner@nadi.test',
          subject: 'Uji Resend Error',
          html: '<p>Halo</p>',
          text: 'Halo'
        },
        {
          NODE_ENV: 'test',
          APP_NAME: 'nadi-web',
          EMAIL_FROM: 'Nadi <noreply@nadipos.biz.id>',
          RESEND_API_KEY: 're_test_key_123'
        }
      )
    ).rejects.toThrow('Gagal mengirim email verifikasi atau pemulihan akun')
    expect(errorSpy).toHaveBeenCalledWith(
      { status: 422, errorName: 'validation_error', errorMessage: 'Invalid from field' },
      'Gagal mengirim email lewat Resend'
    )
  })
})

describe('Helper slugifyKebab dan argumen wrangler seeder', () => {
  it('menormalkan slug tanpa backtracking regex dan menjaga batas 48 karakter', () => {
    expect(slugifyKebab('  ---Toko Kopi & Kue!!!---  ', 'toko')).toBe('toko-kopi-kue')
    expect(slugifyKebab('---', 'fallback')).toBe('fallback')
    expect(slugifyKebab(`${'a'.repeat(47)} b`, 'toko')).toBe('a'.repeat(47))
    expect(slugifyKebab('a'.repeat(60), 'toko')).toBe('a'.repeat(48))
  })

  it('menyusun argumen wrangler lokal, remote, dan env untuk seeder', () => {
    expect(resolveWranglerSeedArgs(['bun', 'script'], 'SELECT 1;')).toEqual([
      'd1',
      'execute',
      'DB',
      '--local',
      '--command',
      'SELECT 1;'
    ])
    expect(
      resolveWranglerSeedArgs(['bun', 'script', '--remote', '--env', 'staging'], 'SELECT 1;')
    ).toEqual(['d1', 'execute', 'DB', '--remote', '--env', 'staging', '--command', 'SELECT 1;'])
    expect(
      resolveWranglerSeedArgs(['bun', 'script', '--remote', '--env=production'], 'SELECT 1;')
    ).toEqual(['d1', 'execute', 'DB', '--remote', '--env', 'production', '--command', 'SELECT 1;'])
  })
})
