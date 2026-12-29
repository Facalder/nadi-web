import { spawnSync } from 'node:child_process'

const isRemote = process.argv.includes('--remote')
const targetFlag = isRemote ? '--remote' : '--local'
const envIndex = process.argv.indexOf('--env')
const envName = envIndex >= 0 ? process.argv[envIndex + 1] : null

if (envIndex >= 0 && envName !== 'staging' && envName !== 'production') {
  console.error('Nilai --env harus staging atau production.')
  process.exit(1)
}

const sql =
  "UPDATE platform_settings SET maintenance_mode = 'normal', maintenance_scheduled_start_at = NULL, maintenance_scheduled_mode = NULL, updated_at = (unixepoch() * 1000) WHERE id = 'default';"

const args = ['d1', 'execute', 'DB', targetFlag, '--command', sql]
if (envName) args.push('--env', envName)

const result = spawnSync(process.execPath, ['x', 'wrangler', ...args], { stdio: 'inherit' })

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}

process.exit(result.status ?? 0)
