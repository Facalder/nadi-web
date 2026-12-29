import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import { BadRequestError } from '@/server/api/errors'
import { parseIdempotencyKeyHeader } from '@/server/api/module-helpers'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getPublicEnv, mbToBytes } from '@/shared/env'
import { IMPORT_STATUSES, IMPORT_TYPES } from '@/shared/enums'
import { commitWorkspaceImport } from './imports-commit.service'
import { IMPORT_SAMPLE_TEMPLATES } from './imports-file-parser'
import {
  deleteWorkspaceImport,
  downloadWorkspaceImportFile,
  getWorkspaceImport,
  listWorkspaceImports,
  uploadWorkspaceImport
} from './imports.service'

const importIdParam = z.object({ importId: z.string().uuid('importId harus UUID valid') })

const listImportsQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  importType: z.enum(IMPORT_TYPES).optional(),
  status: z.enum(IMPORT_STATUSES).optional()
})

const templateQuery = z.object({ importType: z.enum(IMPORT_TYPES) })

const uploadMetaSchema = z.object({
  importType: z.enum(IMPORT_TYPES),
  isSynthetic: z.enum(['true', 'false']).optional().default('false')
})

function sanitizeAttachmentName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_') || 'import-data.csv'
}

function mountImportReadRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/template',
    requireWorkspacePermission('imports:manage'),
    zValidator('query', templateQuery, zodValidationHook),
    async (c) => {
      const { importType } = c.req.valid('query')
      return c.body(IMPORT_SAMPLE_TEMPLATES[importType], 200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="contoh-impor-${importType}.csv"`,
        'X-Content-Type-Options': 'nosniff'
      })
    }
  )
  router.get(
    '/',
    requireWorkspacePermission('imports:manage'),
    zValidator('query', listImportsQuery, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceImports(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.get(
    '/:importId',
    requireWorkspacePermission('imports:manage'),
    zValidator('param', importIdParam, zodValidationHook),
    async (c) => {
      const { importId } = c.req.valid('param')
      return jsonOk(c, await getWorkspaceImport(getActorOrThrow(c), importId, getBindings(c)))
    }
  )
  router.get(
    '/:importId/download',
    requireWorkspacePermission('imports:manage'),
    zValidator('param', importIdParam, zodValidationHook),
    async (c) => {
      const { importId } = c.req.valid('param')
      const file = await downloadWorkspaceImportFile(getActorOrThrow(c), importId, getBindings(c))
      return c.body(file.bytes, 200, {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${sanitizeAttachmentName(file.filename)}"`,
        'X-Content-Type-Options': 'nosniff'
      })
    }
  )
}

export function createImportsController() {
  const router = new Hono<AppEnv>()
  mountImportReadRoutes(router)

  router.post(
    '/upload',
    requireWorkspacePermission('imports:manage'),
    async (c, next) => {
      const maxImportMb = getPublicEnv().NEXT_PUBLIC_MAX_IMPORT_FILE_MB
      return bodyLimit({
        maxSize: mbToBytes(maxImportMb),
        onError: () => {
          throw new BadRequestError(
            `Ukuran berkas impor melebihi batas ${maxImportMb} MB`,
            'PAYLOAD_TOO_LARGE'
          )
        }
      })(c, next)
    },
    async (c) => {
      const body = await c.req.parseBody()
      const file = body['file']
      if (!(file instanceof File)) {
        throw new BadRequestError('Field file wajib berupa berkas yang diunggah', 'FILE_REQUIRED')
      }
      const meta = uploadMetaSchema.safeParse({
        importType: body['importType'],
        isSynthetic: body['isSynthetic'] ?? 'false'
      })
      if (!meta.success) {
        throw new BadRequestError('Tipe impor tidak valid', 'INVALID_IMPORT_TYPE')
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      return jsonCreated(
        c,
        await uploadWorkspaceImport(
          getActorOrThrow(c),
          {
            filename: file.name,
            claimedMime: file.type,
            bytes,
            importType: meta.data.importType,
            isSynthetic: meta.data.isSynthetic === 'true',
            idempotencyKey: parseIdempotencyKeyHeader(c.req.header('idempotency-key'))
          },
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )

  router.post(
    '/:importId/commit',
    requireWorkspacePermission('imports:manage'),
    zValidator('param', importIdParam, zodValidationHook),
    async (c) => {
      const { importId } = c.req.valid('param')
      return jsonOk(
        c,
        await commitWorkspaceImport(
          getActorOrThrow(c),
          importId,
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )

  router.delete(
    '/:importId',
    requireWorkspacePermission('imports:manage'),
    zValidator('param', importIdParam, zodValidationHook),
    async (c) => {
      const { importId } = c.req.valid('param')
      return jsonOk(
        c,
        await deleteWorkspaceImport(
          getActorOrThrow(c),
          importId,
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )

  return router
}
