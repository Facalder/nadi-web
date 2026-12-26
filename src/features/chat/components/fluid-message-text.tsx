'use client'

import { Fragment, type ReactNode } from 'react'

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

export function FluidMessageText({ text }: { text: string }) {
  const lines = text.split('\n')
  const blocks: ReactNode[] = []
  let listItems: string[] = []

  const flushList = (key: string) => {
    if (listItems.length === 0) return
    blocks.push(
      <ul key={key} className="list-disc space-y-1 pl-4">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineBold(item)}</li>
        ))}
      </ul>
    )
    listItems = []
  }

  lines.forEach((line, idx) => {
    const bulletMatch = line.match(/^\s*[-•]\s+(.+)$/)
    if (bulletMatch) {
      listItems.push(bulletMatch[1])
      return
    }
    flushList(`list-${idx}`)
    if (line.trim().length === 0) {
      return
    }
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineBold(line)}
      </p>
    )
  })
  flushList('list-end')

  return <div className="space-y-1.5 break-words">{blocks}</div>
}
