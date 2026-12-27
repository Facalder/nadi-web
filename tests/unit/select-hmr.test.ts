import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

function StaleSelectItem({ children }: { value: string; children?: React.ReactNode }) {
  return React.createElement(React.Fragment, null, children)
}

StaleSelectItem.displayName = 'SelectItem'

describe('Select item detection across HMR', () => {
  it('resolves SelectValue label from a standard SelectItem', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        Select,
        { value: 'coffee_shop' },
        React.createElement(
          SelectTrigger,
          { 'aria-label': 'Jenis usaha' },
          React.createElement(SelectValue)
        ),
        React.createElement(
          SelectContent,
          null,
          React.createElement(
            SelectGroup,
            null,
            React.createElement(SelectItem, { value: 'coffee_shop' }, 'Kedai Kopi')
          )
        )
      )
    )
    expect(html).toContain('Kedai Kopi')
    expect(html).not.toContain('>coffee_shop<')
  })

  it('resolves SelectValue label when SelectItem reference changes during HMR', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        Select,
        { value: 'coffee_shop' },
        React.createElement(
          SelectTrigger,
          { 'aria-label': 'Jenis usaha' },
          React.createElement(SelectValue)
        ),
        React.createElement(
          SelectContent,
          null,
          React.createElement(
            SelectGroup,
            null,
            React.createElement(StaleSelectItem, { value: 'coffee_shop' }, 'Kedai Kopi')
          )
        )
      )
    )
    expect(html).toContain('Kedai Kopi')
    expect(html).not.toContain('>coffee_shop<')
  })

  it('resolves SelectValue label when explicit items array is passed', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        Select,
        {
          value: 'coffee_shop',
          items: [{ value: 'coffee_shop', label: 'Kedai Kopi' }]
        },
        React.createElement(
          SelectTrigger,
          { 'aria-label': 'Jenis usaha' },
          React.createElement(SelectValue)
        )
      )
    )
    expect(html).toContain('Kedai Kopi')
    expect(html).not.toContain('>coffee_shop<')
  })
})
