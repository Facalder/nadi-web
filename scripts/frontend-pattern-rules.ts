import type { FileAstFacts } from './backend-ast-facts'
import type { RuleViolation } from './complexity-rules'

function checkAppRouterRsc(facts: FileAstFacts): RuleViolation[] {
  if (!/^src\/app\/.*\/?(page|layout)\.tsx$/.test(facts.file)) {
    return []
  }
  const violations: RuleViolation[] = []
  for (const dir of facts.directives) {
    if (dir.text === 'use client') {
      violations.push({
        file: facts.file,
        line: dir.line,
        rule: 'app-rsc-only',
        message: 'page.tsx dan layout.tsx wajib Server Component (tanpa use client)'
      })
    }
  }
  return violations
}

function checkForbiddenUiLibs(facts: FileAstFacts): RuleViolation[] {
  if (
    !facts.file.startsWith('src/components/') &&
    !facts.file.startsWith('src/features/') &&
    !facts.file.startsWith('src/app/') &&
    !facts.file.startsWith('src/lib/')
  ) {
    return []
  }
  const violations: RuleViolation[] = []
  for (const imp of facts.imports) {
    if (imp.specifier.startsWith('@radix-ui/')) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'no-radix-ui',
        message: 'Gunakan @base-ui/react, dilarang @radix-ui/*'
      })
    }
    if (imp.specifier === 'hono/client') {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'no-hono-client',
        message: 'Gunakan apiClient terpusat di @/lib/axios, dilarang hono/client'
      })
    }
  }
  return violations
}

function checkFeatureLayer(facts: FileAstFacts): RuleViolation[] {
  const match = /^src\/features\/([^/]+)\/(types\.ts|(api|hooks|components)\/.*)$/.exec(facts.file)
  if (!match) {
    return []
  }

  const feature = match[1]
  const layer = match[3] ?? 'types'
  const violations: RuleViolation[] = []

  for (const imp of facts.imports) {
    const crossFeature = /^@\/features\/([^/]+)\/(api|hooks|components)/.exec(imp.specifier)
    if (crossFeature && crossFeature[1] !== feature) {
      violations.push({
        file: facts.file,
        line: imp.line,
        rule: 'no-cross-feature-internal',
        message: `Dilarang impor internal lintas fitur: ${imp.specifier}`
      })
    }
  }

  if (layer === 'types') {
    for (const dir of facts.directives) {
      if (dir.text === 'use client') {
        violations.push({
          file: facts.file,
          line: dir.line,
          rule: 'feature-types-pure',
          message: 'features/*/types.ts dilarang memakai use client'
        })
      }
    }
    for (const imp of facts.imports) {
      if (!imp.isTypeOnly) {
        violations.push({
          file: facts.file,
          line: imp.line,
          rule: 'feature-types-pure',
          message: 'features/*/types.ts hanya boleh memakai import type'
        })
      }
    }
    for (const exp of facts.nonTypeExports) {
      violations.push({
        file: facts.file,
        line: exp.line,
        rule: 'feature-types-pure',
        message: 'features/*/types.ts hanya boleh mengekspor type/interface'
      })
    }
  }

  if (layer === 'api') {
    for (const imp of facts.imports) {
      if (
        imp.specifier === 'react' ||
        imp.specifier === '@tanstack/react-query' ||
        imp.specifier.startsWith('@base-ui/') ||
        imp.specifier.includes('/hooks') ||
        imp.specifier.includes('/components')
      ) {
        violations.push({
          file: facts.file,
          line: imp.line,
          rule: 'feature-api-pure',
          message: `features/*/api/* dilarang mengimpor ${imp.specifier}`
        })
      }
    }
  }

  if (layer === 'hooks') {
    for (const imp of facts.imports) {
      if (imp.specifier.startsWith('@base-ui/') || imp.specifier.includes('/components')) {
        violations.push({
          file: facts.file,
          line: imp.line,
          rule: 'feature-hooks-layer',
          message: `features/*/hooks/* dilarang mengimpor ${imp.specifier}`
        })
      }
    }
  }

  if (layer === 'components') {
    for (const imp of facts.imports) {
      if (
        imp.specifier === 'axios' ||
        imp.specifier === '@/lib/axios' ||
        imp.specifier.startsWith('../api') ||
        imp.specifier.includes('/api/')
      ) {
        violations.push({
          file: facts.file,
          line: imp.line,
          rule: 'feature-components-layer',
          message: `features/*/components/* dilarang mengimpor ${imp.specifier}`
        })
      }
    }
    for (const call of facts.calls) {
      if (call.callee === 'fetch' || call.callee === 'apiClient') {
        violations.push({
          file: facts.file,
          line: call.line,
          rule: 'feature-components-no-fetch',
          message: 'Komponen UI dilarang memanggil fetch() atau apiClient langsung'
        })
      }
    }
  }

  return violations
}

export function checkFrontendRules(facts: FileAstFacts): RuleViolation[] {
  return [...checkAppRouterRsc(facts), ...checkForbiddenUiLibs(facts), ...checkFeatureLayer(facts)]
}
