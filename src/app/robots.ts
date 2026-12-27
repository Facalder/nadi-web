import type { MetadataRoute } from 'next'
import { buildAbsoluteSiteUrl, DISALLOWED_CRAWL_PATHS, getSiteOrigin } from '@/shared/site-metadata'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [...DISALLOWED_CRAWL_PATHS]
    },
    host: getSiteOrigin(),
    sitemap: buildAbsoluteSiteUrl('/sitemap.xml')
  }
}
