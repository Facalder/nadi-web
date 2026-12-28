'use client'

import { Fragment, type CSSProperties, type ReactNode } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { parseMessageBlocks, type MessageBlock } from './message-blocks'

function nextLineStyle(counter?: { value: number }): {
  className?: string
  style?: CSSProperties
} {
  if (!counter) return {}
  const delayMs = Math.min(counter.value * 75, 600)
  counter.value += 1
  return {
    className: 'chat-line-reveal',
    style: { animationDelay: `${delayMs}ms` }
  }
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <Fragment key={idx}>{part}</Fragment>
  })
}

function MessageTable({
  header,
  rows,
  counter
}: {
  header: string[]
  rows: string[][]
  counter?: { value: number }
}) {
  const tableAnim = nextLineStyle(counter)
  return (
    <div className={tableAnim.className} style={tableAnim.style}>
      <Table>
        <TableHeader>
          <TableRow>
            {header.map((cell, idx) => (
              <TableHead key={idx} resizable={false} className="h-9 px-2.5 text-xs">
                {renderInlineBold(cell)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => {
            const rowAnim = nextLineStyle(counter)
            return (
              <TableRow key={rowIndex} className={rowAnim.className} style={rowAnim.style}>
                {header.map((_, cellIndex) => (
                  <TableCell key={cellIndex} className="px-2.5 py-2 text-xs whitespace-normal">
                    {renderInlineBold(row[cellIndex] ?? '')}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function renderBlock(block: MessageBlock, key: number, counter?: { value: number }): ReactNode {
  if (block.kind === 'table') {
    return <MessageTable key={key} header={block.header} rows={block.rows} counter={counter} />
  }
  if (block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul'
    return (
      <List key={key} className={`space-y-1 pl-4 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
        {block.items.map((item, idx) => {
          const itemAnim = nextLineStyle(counter)
          return (
            <li key={idx} className={itemAnim.className} style={itemAnim.style}>
              {renderInlineBold(item)}
            </li>
          )
        })}
      </List>
    )
  }
  const lines = block.text.split('\n')
  if (lines.length === 1) {
    const lineAnim = nextLineStyle(counter)
    return (
      <p
        key={key}
        className={lineAnim.className ? `leading-relaxed ${lineAnim.className}` : 'leading-relaxed'}
        style={lineAnim.style}
      >
        {renderInlineBold(block.text)}
      </p>
    )
  }
  return (
    <div key={key} className="space-y-1">
      {lines.map((line, idx) => {
        const lineAnim = nextLineStyle(counter)
        return (
          <p
            key={idx}
            className={
              lineAnim.className ? `leading-relaxed ${lineAnim.className}` : 'leading-relaxed'
            }
            style={lineAnim.style}
          >
            {renderInlineBold(line)}
          </p>
        )
      })}
    </div>
  )
}

export function FluidMessageText({ text, animate = false }: { text: string; animate?: boolean }) {
  const counter = animate ? { value: 0 } : undefined
  return (
    <div className="min-w-0 space-y-1.5 break-words">
      {parseMessageBlocks(text).map((block, index) => renderBlock(block, index, counter))}
    </div>
  )
}
