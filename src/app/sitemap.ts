import type { MetadataRoute } from 'next'
import { ROUTES } from '@/shared/routes'
import { buildAbsoluteSiteUrl, SITE_METADATA } from '@/shared/site-metadata'

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = SITE_METADATA.lastPolicyUpdate

  return [
    {
      url: buildAbsoluteSiteUrl(ROUTES.HOME),
      lastModified,
      changeFrequency: 'weekly',
      priority: 1
    },
    {
      url: buildAbsoluteSiteUrl(ROUTES.LOGIN),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.6
    },
    {
      url: buildAbsoluteSiteUrl(ROUTES.REGISTER),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.7
    },
    {
      url: buildAbsoluteSiteUrl(ROUTES.PRIVACY),
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.3
    },
    {
      url: buildAbsoluteSiteUrl(ROUTES.TERMS),
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.3
    }
  ]
}
