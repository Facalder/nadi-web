import { describe, expect, it } from 'vitest'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import { serializeJsonLd } from '@/components/layout/json-ld'
import { ROUTES } from '@/shared/routes'
import {
  buildAbsoluteSiteUrl,
  buildPageSocialMetadata,
  DEFAULT_OG_IMAGE,
  DISALLOWED_CRAWL_PATHS,
  getSiteOrigin
} from '@/shared/site-metadata'

describe('metadata situs, robots, sitemap, dan JSON-LD', () => {
  it('membangun URL absolut berbasis origin tanpa garis miring ganda', () => {
    const origin = getSiteOrigin()
    expect(origin.endsWith('/')).toBe(false)
    expect(buildAbsoluteSiteUrl(ROUTES.HOME)).toBe(`${origin}/`)
    expect(buildAbsoluteSiteUrl('/sitemap.xml')).toBe(`${origin}/sitemap.xml`)
    expect(buildAbsoluteSiteUrl(ROUTES.PRIVACY)).toBe(`${origin}${ROUTES.PRIVACY}`)
  })

  it('menyusun robots.txt yang memblokir rute privat dan API', () => {
    const config = robots()
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules
    expect(rules.userAgent).toBe('*')
    expect(rules.allow).toBe('/')
    expect(rules.disallow).toEqual([...DISALLOWED_CRAWL_PATHS])
    expect(config.sitemap).toBe(buildAbsoluteSiteUrl('/sitemap.xml'))
  })

  it('menyusun sitemap tanpa URL duplikat dan tanpa rute privat', () => {
    const entries = sitemap()
    const urls = entries.map((entry) => entry.url)
    expect(new Set(urls).size).toBe(urls.length)
    expect(urls).toContain(buildAbsoluteSiteUrl(ROUTES.HOME))
    expect(urls).toContain(buildAbsoluteSiteUrl(ROUTES.PRIVACY))
    expect(urls).toContain(buildAbsoluteSiteUrl(ROUTES.TERMS))
    for (const url of urls) {
      expect(url).not.toContain('/dasbor')
      expect(url).not.toContain('/persiapan')
      expect(url).not.toContain('/api/')
      expect(url).not.toContain('/atur-ulang-kata-sandi')
    }
  })

  it('mengamankan serialisasi JSON-LD dari karakter penutup tag script', () => {
    const raw = serializeJsonLd({ name: '</script><script>alert(1)</script>' })
    expect(raw).not.toContain('<')
    expect(raw).not.toContain('>')
    expect(raw).toContain('\\u003c/script\\u003e')
    expect(JSON.parse(raw)).toEqual({ name: '</script><script>alert(1)</script>' })
  })

  it('menjaga kelengkapan openGraph dan twitter saat metadata halaman diperbarui', () => {
    const social = buildPageSocialMetadata({
      title: 'Kebijakan Privasi | Nadi Web',
      description: 'Penjelasan pengelolaan data.',
      url: ROUTES.PRIVACY
    })
    expect(social.openGraph?.images).toEqual([DEFAULT_OG_IMAGE])
    expect(social.openGraph?.locale).toBe('id_ID')
    expect(social.openGraph?.siteName).toBe('Nadi Web')
    expect(social.openGraph?.url).toBe(ROUTES.PRIVACY)
    expect(social.twitter?.images).toEqual([DEFAULT_OG_IMAGE])
    expect(social.twitter?.title).toBe('Kebijakan Privasi | Nadi Web')
  })
})
