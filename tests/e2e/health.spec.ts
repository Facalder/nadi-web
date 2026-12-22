import { expect, test } from '@playwright/test'

const VIEWPORTS = [320, 390, 768, 1024, 1440]

test('beranda dan status kesehatan tampil tanpa horizontal overflow', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Nadi Web' })).toBeVisible()

  for (const width of VIEWPORTS) {
    await page.setViewportSize({ width, height: 800 })
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    )
    expect(hasOverflow).toBe(false)
  }
})
