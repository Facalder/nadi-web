import { describe, expect, it } from 'vitest'
import { parseMessageBlocks } from '@/features/chat/components/message-blocks'

describe('parseMessageBlocks', () => {
  it('reads a markdown table between paragraphs', () => {
    const blocks = parseMessageBlocks(
      'Bandingkan:\n| Menu | Harga |\n| --- | ---: |\n| Kopi | Rp10.000 |\nSelesai'
    )
    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'table', 'paragraph'])
    expect(blocks[1]).toEqual({
      kind: 'table',
      header: ['Menu', 'Harga'],
      rows: [['Kopi', 'Rp10.000']]
    })
  })

  it('keeps pipe lines without a divider as text and groups numbered items', () => {
    const blocks = parseMessageBlocks('| bukan tabel |\n1. Satu\n2. Dua')
    expect(blocks).toEqual([
      { kind: 'paragraph', text: '| bukan tabel |' },
      { kind: 'list', ordered: true, items: ['Satu', 'Dua'] }
    ])
  })
})
