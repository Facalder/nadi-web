export type MessageBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'table'; header: string[]; rows: string[][] }

const BULLET = /^[-•]\s+(.+)$/
const NUMBERED = /^\d{1,2}[.)]\s+(.+)$/
const TABLE_LINE = /^\s*\|.*\|\s*$/
const DIVIDER_CELL = /^:?-{2,}:?$/

const splitCells = (line: string) =>
  line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim())

function readTable(lines: readonly string[]): MessageBlock | null {
  const [header, divider, ...rest] = lines.map(splitCells)
  if (!header || !divider || !divider.every((cell) => DIVIDER_CELL.test(cell))) return null
  return { kind: 'table', header, rows: rest }
}

function appendListItem(blocks: MessageBlock[], ordered: boolean, item: string): void {
  const last = blocks.at(-1)
  if (last?.kind === 'list' && last.ordered === ordered) last.items.push(item)
  else blocks.push({ kind: 'list', ordered, items: [item] })
}

export function parseMessageBlocks(text: string): MessageBlock[] {
  const lines = text.split('\n')
  const blocks: MessageBlock[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]!
    if (TABLE_LINE.test(line)) {
      let end = index
      while (end < lines.length && TABLE_LINE.test(lines[end]!)) end += 1
      const table = readTable(lines.slice(index, end))
      if (table) {
        blocks.push(table)
        index = end
        continue
      }
    }
    const trimmed = line.trimStart()
    const bullet = BULLET.exec(trimmed)
    const numbered = bullet ? null : NUMBERED.exec(trimmed)
    if (bullet) appendListItem(blocks, false, bullet[1]!)
    else if (numbered) appendListItem(blocks, true, numbered[1]!)
    else if (trimmed.trim()) blocks.push({ kind: 'paragraph', text: line })
    index += 1
  }
  return blocks
}
