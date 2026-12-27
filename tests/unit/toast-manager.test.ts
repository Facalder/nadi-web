import { beforeEach, describe, expect, it, vi } from 'vitest'

const { addMock, updateMock, closeMock } = vi.hoisted(() => ({
  addMock: vi.fn(),
  updateMock: vi.fn(),
  closeMock: vi.fn()
}))

vi.mock('@/components/ui/toast', () => ({
  toast: {
    add: addMock,
    update: updateMock,
    close: closeMock
  }
}))

import { resetToastGroupsForTest, toast } from '@/lib/toast'

describe('Grouped toast manager', () => {
  beforeEach(() => {
    resetToastGroupsForTest()
    addMock.mockReset()
    updateMock.mockReset()
    closeMock.mockReset()
    let seq = 0
    addMock.mockImplementation(() => {
      seq += 1
      return `toast-${seq}`
    })
  })

  it('menggabungkan beberapa toast dengan kategori yang sama menjadi satu kelompok', () => {
    const id1 = toast.info('Pesanan #001', {
      description: '2 item menunggu',
      category: 'notif:pos_kitchen',
      categoryLabel: 'Notifikasi Dapur'
    })
    const id2 = toast.warning('Pesanan #002', {
      description: '3 item menunggu',
      category: 'notif:pos_kitchen',
      categoryLabel: 'Notifikasi Dapur'
    })

    expect(id1).toBe('toast-1')
    expect(id2).toBe('toast-1')
    expect(addMock).toHaveBeenCalledTimes(1)
    expect(updateMock).toHaveBeenCalledTimes(1)
    expect(updateMock).toHaveBeenCalledWith(
      'toast-1',
      expect.objectContaining({
        type: 'warning',
        title: 'Notifikasi Dapur (2)'
      })
    )

    const id3 = toast.info('Stok tipis', {
      category: 'notif:stock_alert',
      categoryLabel: 'Peringatan Stok'
    })
    expect(id3).toBe('toast-2')
    expect(addMock).toHaveBeenCalledTimes(2)
  })

  it('membuat toast baru setelah kelompok kategori ditutup', () => {
    const firstId = toast.info('Pesanan #001', {
      category: 'notif:pos_kitchen',
      categoryLabel: 'Notifikasi Dapur'
    })
    toast.dismissCategory('notif:pos_kitchen')
    expect(closeMock).toHaveBeenCalledWith(firstId)

    const nextId = toast.info('Pesanan #002', {
      category: 'notif:pos_kitchen',
      categoryLabel: 'Notifikasi Dapur'
    })
    expect(nextId).toBe('toast-2')
    expect(addMock).toHaveBeenCalledTimes(2)
  })
})
