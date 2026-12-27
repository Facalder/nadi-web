'use client'

import { Fragment, type ReactNode } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { parseMessageBlocks, type MessageBlock } from './message-blocks'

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

function MessageTable({ header, rows }: { header: string[]; rows: string[][] }) {
  return (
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
        {rows.map((row, rowIndex) => (
          <TableRow key={rowIndex}>
            {header.map((_, cellIndex) => (
              <TableCell key={cellIndex} className="px-2.5 py-2 text-xs whitespace-normal">
                {renderInlineBold(row[cellIndex] ?? '')}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function renderBlock(block: MessageBlock, key: number): ReactNode {
  if (block.kind === 'table') {
    return <MessageTable key={key} header={block.header} rows={block.rows} />
  }
  if (block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul'
    return (
      <List key={key} className={`space-y-1 pl-4 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
        {block.items.map((item, idx) => (
          <li key={idx}>{renderInlineBold(item)}</li>
        ))}
      </List>
    )
  }
  return (
    <p key={key} className="leading-relaxed">
      {renderInlineBold(block.text)}
    </p>
  )
}

export function FluidMessageText({ text }: { text: string }) {
  return (
    <div className="min-w-0 space-y-1.5 break-words">
      {parseMessageBlocks(text).map((block, index) => renderBlock(block, index))}
    </div>
  )
}
