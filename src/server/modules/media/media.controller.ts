import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { BadRequestError } from '@/server/api/errors'
import {
  getActorOrThrow,
  getBindings,
  requireVerifiedEmail,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  listMediaQuerySchema,
  mediaCategorySchema,
  mediaIdParamSchema
} from '@/shared/media-notification-schemas'
import {
  deleteWorkspaceMedia,
  getWorkspaceMediaFile,
  listWorkspaceMedia,
  uploadWorkspaceMedia
} from './media.service'

export function createMediaController() {
  const router = new Hono<AppEnv>()

  router.get(
    '/',
    requireWorkspacePermission('media:read'),
    zValidator('query', listMediaQuerySchema, zodValidationHook),
    async (c) => {
      const data = await listWorkspaceMedia(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.post(
    '/upload',
    requireVerifiedEmail(),
    requireWorkspacePermission('media:manage'),
    async (c) => {
      const form = await c.req.formData()
      const file = form.get('file')
      if (!(file instanceof File)) {
        throw new BadRequestError('Berkas wajib diunggah pada field file')
      }
      const rawCategory = form.get('category')
      const parsedCategory = mediaCategorySchema.safeParse(
        typeof rawCategory === 'string' && rawCategory.length > 0 ? rawCategory : 'product'
      )
      if (!parsedCategory.success) {
        throw new BadRequestError('Kategori berkas tidak valid')
      }
      const data = await uploadWorkspaceMedia(
        getActorOrThrow(c),
        file,
        parsedCategory.data,
        getBindings(c)
      )
      return jsonOk(c, data, 201)
    }
  )

  router.get(
    '/:id/file',
    requireWorkspacePermission('media:read'),
    zValidator('param', mediaIdParamSchema, zodValidationHook),
    async (c) => {
      const stream = await getWorkspaceMediaFile(
        getActorOrThrow(c),
        c.req.valid('param').id,
        getBindings(c)
      )
      const headers: Record<string, string> = {
        'Content-Type': stream.contentType,
        'Cache-Control': 'private, max-age=86400',
        'X-Content-Type-Options': 'nosniff'
      }
      if (stream.isAttachment) {
        const safeName = stream.filename.replaceAll('"', '')
        headers['Content-Disposition'] = `attachment; filename="${safeName}"`
      }
      return new Response(stream.body, { headers })
    }
  )

  router.delete(
    '/:id',
    requireVerifiedEmail(),
    requireWorkspacePermission('media:manage'),
    zValidator('param', mediaIdParamSchema, zodValidationHook),
    async (c) => {
      const data = await deleteWorkspaceMedia(
        getActorOrThrow(c),
        c.req.valid('param').id,
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  return router
}
