import { describe, expect, it } from 'vitest'
import { diffRowIds } from '@/components/layout/changed-rows'

describe('diffRowIds', () => {
  it('tidak menandai apa pun saat data pertama datang', () => {
    expect(diffRowIds(new Map(), new Map([['a', '1']])).size).toBe(0)
  })

  it('menandai baris baru dan berubah saja', () => {
    const previous = new Map([
      ['a', '1'],
      ['b', '2']
    ])
    const next = new Map([
      ['a', '1'],
      ['b', '3'],
      ['c', '4']
    ])
    expect([...diffRowIds(previous, next)]).toEqual(['b', 'c'])
  })
})
