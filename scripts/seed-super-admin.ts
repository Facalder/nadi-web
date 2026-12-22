import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { z } from 'zod'
import { hashPassword } from '@/server/auth/password'

const seedEnvSchema = z.object({
  SUPER_ADMIN_EMAIL: z.string().trim().email(),
  SUPER_ADMIN_NAME: z.string().trim().min(2).default('Platform Super Admin'),
  SUPER_ADMIN_PASSWORD: z.string().min(12).max(128)
})

function escapeSqlLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

export function buildSuperAdminSeedSql(params: {
  email: string
  name: string
  passwordHash: string
  nowMs?: number
}): string {
  const email = params.email.trim().toLowerCase()
  const name = params.name.trim()
  const nowMs = params.nowMs ?? Date.now()
  const newUserId = crypto.randomUUID()
  const newAccountId = crypto.randomUUID()
  const auditId = crypto.randomUUID()

  return [
    `INSERT INTO user (id, name, email, email_verified, role, must_change_password, banned, created_at, updated_at)`,
    `VALUES (${escapeSqlLiteral(newUserId)}, ${escapeSqlLiteral(name)}, ${escapeSqlLiteral(email)}, 1, 'super_admin', 0, 0, ${nowMs}, ${nowMs})`,
    `ON CONFLICT(email) DO UPDATE SET name = excluded.name, email_verified = 1, role = 'super_admin', must_change_password = 0, banned = 0, ban_reason = NULL, ban_expires = NULL, deleted_at = NULL, deleted_by = NULL, updated_at = ${nowMs};`,
    `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)`,
    `SELECT ${escapeSqlLiteral(newAccountId)}, u.id, 'credential', u.id, ${escapeSqlLiteral(params.passwordHash)}, ${nowMs}, ${nowMs} FROM user u WHERE u.email = ${escapeSqlLiteral(email)}`,
    `ON CONFLICT(provider_id, account_id) DO UPDATE SET password = excluded.password, updated_at = ${nowMs};`,
    `INSERT INTO audit_logs (id, event_category, action, entity_type, entity_id, actor_id, actor_role, execution_status, occurred_at)`,
    `SELECT ${escapeSqlLiteral(auditId)}, 'platform', 'super_admin_seeded', 'user', u.id, u.id, 'super_admin', 'success', ${nowMs} FROM user u WHERE u.email = ${escapeSqlLiteral(email)};`
  ].join('\n')
}

export function resolveWranglerSeedArgs(argv: readonly string[], sql: string): string[] {
  const targetFlag = argv.includes('--remote') ? '--remote' : '--local'
  const args = ['d1', 'execute', 'DB', targetFlag]
  const envEq = argv.find((arg) => arg.startsWith('--env='))
  if (envEq) {
    const envName = envEq.slice('--env='.length).trim()
    if (envName) {
      args.push('--env', envName)
    }
  } else {
    const envIdx = argv.indexOf('--env')
    const nextArg = envIdx !== -1 ? argv[envIdx + 1] : undefined
    if (nextArg && !nextArg.startsWith('-')) {
      args.push('--env', nextArg.trim())
    }
  }
  args.push('--command', sql)
  return args
}

async function main(): Promise<void> {
  const parsed = seedEnvSchema.parse({
    SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL,
    SUPER_ADMIN_NAME: process.env.SUPER_ADMIN_NAME,
    SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD
  })
  const passwordHash = await hashPassword(parsed.SUPER_ADMIN_PASSWORD)
  const sql = buildSuperAdminSeedSql({
    email: parsed.SUPER_ADMIN_EMAIL,
    name: parsed.SUPER_ADMIN_NAME,
    passwordHash
  })
  if (process.argv.includes('--dry-run')) {
    console.log(sql)
    return
  }
  const wranglerBin = path.resolve(process.cwd(), 'node_modules/wrangler/bin/wrangler.js')
  const wranglerArgs = resolveWranglerSeedArgs(process.argv, sql)
  execFileSync(process.execPath, [wranglerBin, ...wranglerArgs], {
    stdio: 'inherit'
  })
  console.log(`Super admin siap (${wranglerArgs[3]}): ${parsed.SUPER_ADMIN_EMAIL.toLowerCase()}`)
}

if (import.meta.main) {
  await main()
}
