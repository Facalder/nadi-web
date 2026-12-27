import { afterEach, describe, expect, it, vi } from 'vitest'
import { leaveThen } from '@/lib/motion'

const reducedMotion = (matches: boolean) =>
  vi.stubGlobal('window', { matchMedia: () => ({ matches }) })

const fakeElement = () => {
  const animate = vi.fn(() => ({ finished: Promise.resolve() }))
  return { element: { animate } as unknown as Element, animate }
}

afterEach(() => vi.unstubAllGlobals())

describe('leaveThen', () => {
  it('menganimasikan keluar sebelum menjalankan aksi', async () => {
    reducedMotion(false)
    const { element, animate } = fakeElement()
    const action = vi.fn()

    await leaveThen(element, action)

    expect(animate).toHaveBeenCalledOnce()
    expect(action).toHaveBeenCalledOnce()
  })

  it('tetap menjalankan aksi saat animasi tidak pernah selesai', async () => {
    reducedMotion(false)
    const element = { animate: () => ({ finished: new Promise(() => {}) }) } as unknown as Element
    const action = vi.fn()

    await leaveThen(element, action)

    expect(action).toHaveBeenCalledOnce()
  })

  it('langsung menjalankan aksi saat gerak dikurangi', async () => {
    reducedMotion(true)
    const { element, animate } = fakeElement()
    const action = vi.fn()

    await leaveThen(element, action)

    expect(animate).not.toHaveBeenCalled()
    expect(action).toHaveBeenCalledOnce()
  })
})
