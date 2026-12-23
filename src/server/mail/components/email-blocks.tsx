import type { ReactNode } from 'react'
import { Button, Heading, Link, Section, Text } from 'react-email'
import {
  EMAIL_COLORS,
  EMAIL_FONTS,
  EMAIL_RADII,
  EMAIL_TONE_STYLES,
  sanitizeEmailUrl,
  type EmailTone
} from '../../../shared/email-theme'

export type { KeyValueItem } from './email-data'
export { EmailKeyValuePanel } from './email-data'

export function EmailHeading({ children }: { children: ReactNode }) {
  return (
    <Heading
      as="h1"
      className="nadi-text"
      style={{
        margin: '0 0 12px 0',
        fontFamily: EMAIL_FONTS.heading,
        fontSize: '24px',
        lineHeight: '30px',
        fontWeight: 800,
        letterSpacing: '0em',
        color: EMAIL_COLORS.light.foreground
      }}
    >
      {children}
    </Heading>
  )
}

export function EmailSectionTitle({ children }: { children: ReactNode }) {
  return (
    <Heading
      as="h2"
      className="nadi-text"
      style={{
        margin: '24px 0 10px 0',
        fontFamily: EMAIL_FONTS.heading,
        fontSize: '16px',
        lineHeight: '22px',
        fontWeight: 700,
        letterSpacing: '0em',
        color: EMAIL_COLORS.light.foreground
      }}
    >
      {children}
    </Heading>
  )
}

export function EmailParagraph({
  children,
  muted = false,
  last = false
}: {
  children: ReactNode
  muted?: boolean
  last?: boolean
}) {
  return (
    <Text
      className={muted ? 'nadi-muted' : 'nadi-text'}
      style={{
        margin: last ? '0' : '0 0 14px 0',
        fontFamily: EMAIL_FONTS.sans,
        fontSize: muted ? '14px' : '15px',
        lineHeight: muted ? '22px' : '24px',
        fontWeight: 400,
        color: muted ? EMAIL_COLORS.light.muted : EMAIL_COLORS.light.foreground
      }}
    >
      {children}
    </Text>
  )
}

export function EmailButton({
  href,
  children,
  variant = 'primary'
}: {
  href: string
  children: ReactNode
  variant?: 'primary' | 'outline'
}) {
  const safeHref = sanitizeEmailUrl(href)
  const isPrimary = variant === 'primary'

  return (
    <Section style={{ margin: '22px 0 16px 0' }}>
      <Button
        href={safeHref}
        className={isPrimary ? undefined : 'nadi-btn-outline'}
        style={{
          display: 'inline-block',
          padding: '13px 22px',
          borderRadius: EMAIL_RADII.lg,
          backgroundColor: isPrimary ? EMAIL_COLORS.light.primary : EMAIL_COLORS.light.surface,
          border: isPrimary ? 'none' : `1px solid ${EMAIL_COLORS.light.controlBorder}`,
          color: isPrimary ? EMAIL_COLORS.light.primaryForeground : EMAIL_COLORS.light.foreground,
          fontFamily: EMAIL_FONTS.sans,
          fontSize: '15px',
          lineHeight: '20px',
          fontWeight: 600,
          textDecoration: 'none',
          textAlign: 'center'
        }}
      >
        {children}
      </Button>
    </Section>
  )
}

export function EmailButtonRow({
  primary,
  secondary
}: {
  primary: { href: string; label: string }
  secondary: { href: string; label: string }
}) {
  return (
    <Section style={{ margin: '22px 0 18px 0' }}>
      <Button
        href={sanitizeEmailUrl(primary.href)}
        style={{
          display: 'inline-block',
          margin: '0 10px 10px 0',
          padding: '13px 20px',
          borderRadius: EMAIL_RADII.lg,
          backgroundColor: EMAIL_COLORS.light.primary,
          color: EMAIL_COLORS.light.primaryForeground,
          fontFamily: EMAIL_FONTS.sans,
          fontSize: '15px',
          lineHeight: '20px',
          fontWeight: 600,
          textDecoration: 'none',
          textAlign: 'center'
        }}
      >
        {primary.label}
      </Button>
      <Button
        href={sanitizeEmailUrl(secondary.href)}
        className="nadi-btn-outline"
        style={{
          display: 'inline-block',
          margin: '0 0 10px 0',
          padding: '12px 20px',
          borderRadius: EMAIL_RADII.lg,
          backgroundColor: EMAIL_COLORS.light.surface,
          border: `1px solid ${EMAIL_COLORS.light.controlBorder}`,
          color: EMAIL_COLORS.light.foreground,
          fontFamily: EMAIL_FONTS.sans,
          fontSize: '15px',
          lineHeight: '20px',
          fontWeight: 600,
          textDecoration: 'none',
          textAlign: 'center'
        }}
      >
        {secondary.label}
      </Button>
    </Section>
  )
}

export function EmailLinkFallback({ url }: { url: string }) {
  const safeUrl = sanitizeEmailUrl(url)
  return (
    <Text
      className="nadi-muted"
      style={{
        margin: '0 0 18px 0',
        fontFamily: EMAIL_FONTS.sans,
        fontSize: '13px',
        lineHeight: '20px',
        color: EMAIL_COLORS.light.muted,
        wordBreak: 'break-all'
      }}
    >
      Jika tombol di atas tidak bisa ditekan, salin dan buka tautan ini di browser:
      <br />
      <Link
        href={safeUrl}
        className="nadi-link"
        style={{ color: EMAIL_COLORS.light.link, textDecoration: 'underline' }}
      >
        {safeUrl}
      </Link>
    </Text>
  )
}

export function EmailOtpBox({ code, expiryNote }: { code: string; expiryNote: string }) {
  return (
    <Section
      className="nadi-subtle"
      style={{
        margin: '20px 0 18px 0',
        padding: '22px 20px',
        backgroundColor: EMAIL_COLORS.light.subtle,
        border: `1px solid ${EMAIL_COLORS.light.border}`,
        borderRadius: EMAIL_RADII.xl,
        textAlign: 'center'
      }}
    >
      <Text
        className="nadi-text nadi-otp-code"
        style={{
          margin: '0 0 6px 0',
          fontFamily: EMAIL_FONTS.mono,
          fontSize: '32px',
          lineHeight: '38px',
          fontWeight: 600,
          letterSpacing: '8px',
          paddingLeft: '8px',
          fontVariantNumeric: 'tabular-nums lining-nums',
          color: EMAIL_COLORS.light.foreground
        }}
      >
        {code}
      </Text>
      <Text
        className="nadi-muted"
        style={{
          margin: 0,
          fontFamily: EMAIL_FONTS.sans,
          fontSize: '13px',
          lineHeight: '18px',
          color: EMAIL_COLORS.light.muted
        }}
      >
        {expiryNote}
      </Text>
    </Section>
  )
}

export function EmailCallout({
  tone = 'neutral',
  title,
  children
}: {
  tone?: EmailTone
  title: string
  children: ReactNode
}) {
  const style = EMAIL_TONE_STYLES[tone]
  return (
    <Section
      className={style.className}
      style={{
        margin: '18px 0',
        padding: '14px 16px',
        backgroundColor: style.bg,
        border: `1px solid ${style.border}`,
        borderRadius: EMAIL_RADII.xl,
        color: style.text
      }}
    >
      <Text
        style={{
          margin: '0 0 4px 0',
          fontFamily: EMAIL_FONTS.sans,
          fontSize: '13px',
          lineHeight: '18px',
          fontWeight: 700,
          color: 'inherit'
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          margin: 0,
          fontFamily: EMAIL_FONTS.sans,
          fontSize: '14px',
          lineHeight: '21px',
          color: 'inherit'
        }}
      >
        {children}
      </Text>
    </Section>
  )
}
