import type { FileAstFacts } from './backend-ast-facts'
import type { RuleViolation } from './complexity-rules'

const ENV_ALLOWLIST = new Set(['src/server/env.ts', 'src/shared/env.ts', 'src/instrumentation.ts'])
const HARD_DELETE_REPOS = new Set(['trash', 'session', 'auth', 'verification'])
const HARD_DELETE_REPO_FILES = new Set([
  'src/server/modules/workspace/workspace-deletion.repository.ts',
  'src/server/modules/platform/platform-telemetry.repository.ts'
])

function checkGlobalServerRules(facts: FileAstFacts): RuleViolation[] {
  const violations: RuleViolation[] = []
  const isSrc = facts.file.startsWith('src/')
  const isServer = facts.file.startsWith('src/server/')
  const isServerEntry =
    isServer || facts.file.startsWith('src/app/api/') || facts.file === 'src/instrumentation.ts'
  const isLlm = facts.file.startsWith('src/server/llm/')

  if (isServer && facts.file.endsWith('.ts') && !facts.firstStatementIsServerOnly) {
    violations.push({
      file: facts.file,
      line: 1,
      rule: 'server-only-boundary',
      message: "File di src/server/** wajib diawali import 'server-only' pada baris ke-1"
    })
  }

  if (isSrc && !ENV_ALLOWLIST.has(facts.file)) {
    for (const ref of facts.hasProcessEnv) {
      violations.push({
        file: facts.file,
        line: ref.line,
        rule: 'no-direct-process-env',
        message:
          'Dilarang akses process.env di luar src/server/env.ts, src/shared/env.ts, atau src/instrumentation.ts'
      })
    }
  }

  for (const dir of facts.directives) {
    if (isSrc && dir.text === 'use server') {
      violations.push({
        file: facts.file,
        line: dir.line,
        rule: 'no-server-actions',
        message: "Dilarang memakai 'use server'; semua mutasi wajib melalui Hono API"
      })
    }
  }

  for (const imp of facts.imports) {
    if (
      !isServerEntry &&
      (imp.specifier === 'server-only' || imp.specifier.startsWith('@/server/'))
    ) {
      if (isSrc) {
        violations.push({
          file: facts.file,
          line: imp.line,
          rule: 'no-server-import-in-client',
          message: `Client/shared dilarang mengimpor ${imp.specifier}`
        })
      }
    }
    if (
      isSrc &&
      (imp.specifier === '@neondatabase/serverless' || imp.specifier === 'drizzle-orm/pg-core')
    ) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'd1-sqlite-only',
        message: `D1 memakai sqlite-core; dilarang mengimpor ${imp.specifier}`
      })
    }
    if (isSrc && !isLlm && (imp.specifier === 'ai' || imp.specifier.startsWith('@ai-sdk/'))) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'llm-isolation',
        message: `AI SDK (${imp.specifier}) hanya boleh diimpor di src/server/llm/**`
      })
    }
  }

  if (isServer) {
    for (const call of facts.calls) {
      if (call.propertyName === 'transaction') {
        violations.push({
          file: facts.file,
          line: call.line,
          rule: 'd1-no-transaction',
          message: 'Cloudflare D1 tidak mendukung .transaction(); gunakan db.batch([...])'
        })
      }
    }
  }

  return violations
}

function checkTypesLayer(facts: FileAstFacts): RuleViolation[] {
  const violations: RuleViolation[] = []
  for (const imp of facts.imports) {
    if (!imp.isTypeOnly && imp.specifier !== 'server-only') {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'backend-types-pure',
        message: '*.types.ts hanya boleh memakai import type (selain server-only)'
      })
    }
  }
  for (const exp of facts.nonTypeExports) {
    violations.push({
      file: facts.file,
      line: exp.line,
      rule: 'backend-types-pure',
      message: '*.types.ts hanya boleh mengekspor type/interface'
    })
  }
  return violations
}

function checkControllerLayer(facts: FileAstFacts): RuleViolation[] {
  const violations: RuleViolation[] = []
  for (const imp of facts.imports) {
    if (
      imp.specifier.startsWith('drizzle-orm') ||
      imp.specifier.startsWith('@/server/db') ||
      imp.specifier.startsWith('@/server/cache') ||
      imp.specifier.startsWith('@/server/storage') ||
      imp.specifier.endsWith('.repository')
    ) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'controller-layer',
        message: `Controller dilarang mengimpor ${imp.specifier}`
      })
    }
  }
  for (const call of facts.calls) {
    if (call.callee === 'c.req' && call.propertyName === 'json') {
      violations.push({
        file: facts.file,
        line: call.line,
        rule: 'controller-zvalidator',
        message: 'Controller wajib memakai zValidator, dilarang c.req.json() mentah'
      })
    }
    if (call.callee === 'zValidator' && call.argCount < 3) {
      violations.push({
        file: facts.file,
        line: call.line,
        rule: 'controller-zvalidator-hook',
        message: 'zValidator wajib menyertakan zodValidationHook sebagai argumen ke-3'
      })
    }
  }
  return violations
}

function checkServiceLayer(facts: FileAstFacts): RuleViolation[] {
  const violations: RuleViolation[] = []
  for (const imp of facts.imports) {
    if (imp.specifier === 'hono' || imp.specifier.startsWith('hono/')) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'service-framework-agnostic',
        message: 'Service harus framework-agnostic dan dilarang mengimpor hono'
      })
    }
    const isOwnRepo = imp.specifier.startsWith('./') && imp.specifier.endsWith('.repository')
    if (imp.specifier.endsWith('.repository') && !isOwnRepo) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'service-no-cross-repo',
        message: `Service dilarang mengimpor repository modul lain: ${imp.specifier}`
      })
    }
  }
  return violations
}

function checkRepositoryLayer(facts: FileAstFacts, moduleName: string): RuleViolation[] {
  const violations: RuleViolation[] = []
  for (const imp of facts.imports) {
    if (
      imp.specifier === 'hono' ||
      imp.specifier.startsWith('@/server/cache') ||
      imp.specifier.endsWith('.service') ||
      imp.specifier.endsWith('.controller')
    ) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'repository-layer',
        message: `Repository dilarang mengimpor ${imp.specifier}`
      })
    }
  }
  if (!HARD_DELETE_REPOS.has(moduleName) && !HARD_DELETE_REPO_FILES.has(facts.file)) {
    for (const call of facts.calls) {
      if (call.propertyName === 'delete' && (call.callee === 'db' || call.callee.endsWith('.db'))) {
        violations.push({
          file: facts.file,
          line: call.line,
          rule: 'soft-delete-to-trash',
          message:
            'Dilarang hard-delete via db.delete(); gunakan soft-delete ke tabel trash via db.batch()'
        })
      }
    }
  }
  return violations
}

function checkBackendModuleLayer(facts: FileAstFacts): RuleViolation[] {
  const match =
    /^src\/server\/modules\/([^/]+)\/[^/]+\.(controller|service|repository|types)\.ts$/.exec(
      facts.file
    )
  if (!match) {
    return []
  }

  const moduleName = match[1]
  const role = match[2]
  const violations: RuleViolation[] = []

  for (const iface of facts.interfaceNames) {
    if (/^I[A-Z]/.test(iface.name)) {
      violations.push({
        file: facts.file,
        line: iface.line,
        rule: 'no-hungarian-interface',
        message: `Dilarang interface berawalan I (${iface.name})`
      })
    }
  }

  if (role === 'controller' || role === 'service') {
    for (const ctor of facts.newClassNames) {
      if (ctor.name === 'Error') {
        violations.push({
          file: facts.file,
          line: ctor.line,
          rule: 'use-app-error',
          message: 'Gunakan subclass AppError dari @/server/api/errors, dilarang new Error()'
        })
      }
    }
  }

  if (role === 'types') {
    return [...violations, ...checkTypesLayer(facts)]
  }
  if (role === 'controller') {
    return [...violations, ...checkControllerLayer(facts)]
  }
  if (role === 'service') {
    return [...violations, ...checkServiceLayer(facts)]
  }
  return [...violations, ...checkRepositoryLayer(facts, moduleName)]
}

export function checkBackendRules(facts: FileAstFacts): RuleViolation[] {
  return [...checkGlobalServerRules(facts), ...checkBackendModuleLayer(facts)]
}
