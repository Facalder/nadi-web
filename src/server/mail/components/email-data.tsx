import { Section, Text } from 'react-email'
import { EMAIL_COLORS, EMAIL_FONTS, EMAIL_RADII } from '../../../shared/email-theme'

export type KeyValueItem = {
  label: string
  value: string
  mono?: boolean
}

export function EmailKeyValuePanel({ items }: { items: readonly KeyValueItem[] }) {
  return (
    <Section
      className="nadi-subtle"
      style={{
        margin: '18px 0',
        padding: '14px 18px',
        backgroundColor: EMAIL_COLORS.light.subtle,
        border: `1px solid ${EMAIL_COLORS.light.border}`,
        borderRadius: EMAIL_RADII.xl
      }}
    >
      <table role="presentation" cellPadding={0} cellSpacing={0} style={{ width: '100%' }}>
        <tbody>
          {items.map((item, index) => {
            const isLast = index === items.length - 1
            return (
              <tr key={`${item.label}-${index}`}>
                <td
                  className="nadi-muted nadi-divider"
                  style={{
                    padding: isLast ? '8px 12px 2px 0' : '8px 12px 8px 0',
                    borderBottom: isLast ? 'none' : `1px solid ${EMAIL_COLORS.light.border}`,
                    fontFamily: EMAIL_FONTS.sans,
                    fontSize: '13px',
                    lineHeight: '20px',
                    color: EMAIL_COLORS.light.muted,
                    verticalAlign: 'top',
                    width: '40%'
                  }}
                >
                  {item.label}
                </td>
                <td
                  align="right"
                  className="nadi-text nadi-divider"
                  style={{
                    padding: isLast ? '8px 0 2px 12px' : '8px 0 8px 12px',
                    borderBottom: isLast ? 'none' : `1px solid ${EMAIL_COLORS.light.border}`,
                    fontFamily: item.mono ? EMAIL_FONTS.mono : EMAIL_FONTS.sans,
                    fontSize: item.mono ? '13px' : '14px',
                    lineHeight: '20px',
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums lining-nums',
                    color: EMAIL_COLORS.light.foreground,
                    verticalAlign: 'top',
                    wordBreak: 'break-word'
                  }}
                >
                  {item.value}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Section>
  )
}

export type MetricItem = {
  label: string
  value: string
  note?: string
}

export function EmailMetricRow({ items }: { items: readonly MetricItem[] }) {
  const widthPct = items.length > 0 ? `${Math.floor(100 / items.length)}%` : '100%'

  return (
    <Section style={{ margin: '18px 0' }}>
      <table role="presentation" cellPadding={0} cellSpacing={0} style={{ width: '100%' }}>
        <tbody>
          <tr>
            {items.map((item, index) => (
              <td
                key={`${item.label}-${index}`}
                className="nadi-metric-cell"
                style={{
                  width: widthPct,
                  verticalAlign: 'top',
                  paddingRight: index === items.length - 1 ? 0 : '10px'
                }}
              >
                <div
                  className="nadi-subtle"
                  style={{
                    backgroundColor: EMAIL_COLORS.light.subtle,
                    border: `1px solid ${EMAIL_COLORS.light.border}`,
                    borderRadius: EMAIL_RADII.xl,
                    padding: '14px 14px'
                  }}
                >
                  <Text
                    className="nadi-muted"
                    style={{
                      margin: '0 0 4px 0',
                      fontFamily: EMAIL_FONTS.sans,
                      fontSize: '13px',
                      lineHeight: '18px',
                      color: EMAIL_COLORS.light.muted
                    }}
                  >
                    {item.label}
                  </Text>
                  <Text
                    className="nadi-text"
                    style={{
                      margin: 0,
                      fontFamily: EMAIL_FONTS.mono,
                      fontSize: '18px',
                      lineHeight: '24px',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums lining-nums',
                      color: EMAIL_COLORS.light.foreground
                    }}
                  >
                    {item.value}
                  </Text>
                  {item.note ? (
                    <Text
                      className="nadi-muted"
                      style={{
                        margin: '4px 0 0 0',
                        fontFamily: EMAIL_FONTS.sans,
                        fontSize: '13px',
                        lineHeight: '18px',
                        color: EMAIL_COLORS.light.muted
                      }}
                    >
                      {item.note}
                    </Text>
                  ) : null}
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </Section>
  )
}

export type DataTableColumn = {
  header: string
  align?: 'left' | 'right'
  mono?: boolean
}

export function EmailDataTable({
  caption,
  columns,
  rows
}: {
  caption: string
  columns: readonly DataTableColumn[]
  rows: ReadonlyArray<readonly string[]>
}) {
  return (
    <Section style={{ margin: '18px 0' }}>
      <div
        className="nadi-divider"
        style={{
          border: `1px solid ${EMAIL_COLORS.light.border}`,
          borderRadius: EMAIL_RADII.xl,
          overflow: 'hidden'
        }}
      >
        <table
          className="nadi-table"
          cellPadding={0}
          cellSpacing={0}
          style={{ width: '100%', borderCollapse: 'collapse' }}
        >
          <caption
            style={{
              position: 'absolute',
              width: '1px',
              height: '1px',
              overflow: 'hidden',
              clipPath: 'inset(50%)'
            }}
          >
            {caption}
          </caption>
          <thead>
            <tr>
              {columns.map((column, colIndex) => (
                <th
                  key={`${column.header}-${colIndex}`}
                  scope="col"
                  align={column.align ?? 'left'}
                  style={{
                    padding: '10px 12px',
                    backgroundColor: EMAIL_COLORS.light.subtle,
                    borderBottom: `1px solid ${EMAIL_COLORS.light.border}`,
                    fontFamily: EMAIL_FONTS.sans,
                    fontSize: '13px',
                    lineHeight: '18px',
                    fontWeight: 600,
                    color: EMAIL_COLORS.light.muted,
                    whiteSpace: column.align === 'right' ? 'nowrap' : 'normal'
                  }}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rowIndex) => (
              <tr key={`row-${rowIndex}`}>
                {cells.map((cell, cellIndex) => {
                  const col = columns[cellIndex]
                  return (
                    <td
                      key={`cell-${rowIndex}-${cellIndex}`}
                      align={col?.align ?? 'left'}
                      style={{
                        padding: '10px 12px',
                        borderBottom:
                          rowIndex === rows.length - 1
                            ? 'none'
                            : `1px solid ${EMAIL_COLORS.light.border}`,
                        fontFamily: col?.mono ? EMAIL_FONTS.mono : EMAIL_FONTS.sans,
                        fontSize: '13px',
                        lineHeight: '19px',
                        fontVariantNumeric: 'tabular-nums lining-nums',
                        color: EMAIL_COLORS.light.foreground,
                        whiteSpace: col?.mono ? 'nowrap' : 'normal',
                        wordBreak: col?.mono ? 'normal' : 'break-word'
                      }}
                    >
                      {cell}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}
