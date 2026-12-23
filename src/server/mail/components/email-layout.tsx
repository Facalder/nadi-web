import type { ReactNode } from 'react'
import { Body, Container, Head, Html, Img, Link, Preview, Section, Text } from 'react-email'
import {
  EMAIL_COLORS,
  EMAIL_FONTS,
  EMAIL_HEAD_CSS,
  EMAIL_RADII,
  sanitizeEmailUrl
} from '../../../shared/email-theme'

export type EmailLayoutProps = {
  preview: string
  logoUrl?: string
  appUrl?: string
  workspaceName?: string
  footerNote?: string
  preferencesUrl?: string
  children: ReactNode
}

function resolveSafeLogoUrl(raw?: string): string | null {
  if (!raw) {
    return null
  }
  const trimmed = raw.trim()
  if (trimmed.startsWith('/')) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

function BrandWordmark({ logoUrl }: { logoUrl: string | null }) {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0}>
      <tbody>
        <tr>
          {logoUrl ? (
            <td style={{ verticalAlign: 'middle', paddingRight: '8px' }}>
              <Img
                src={logoUrl}
                alt=""
                width={20}
                height={20}
                style={{ display: 'block', width: '20px', height: '20px', border: 0 }}
              />
            </td>
          ) : null}
          <td
            className="nadi-text"
            style={{
              verticalAlign: 'middle',
              fontFamily: EMAIL_FONTS.heading,
              fontSize: '21px',
              lineHeight: '21px',
              fontWeight: 800,
              letterSpacing: '0em',
              color: EMAIL_COLORS.light.foreground
            }}
          >
            nadi
          </td>
        </tr>
      </tbody>
    </table>
  )
}

function EmailHeader({
  safeLogoUrl,
  workspaceName
}: {
  safeLogoUrl: string | null
  workspaceName?: string
}) {
  return (
    <Section className="nadi-header-pad" style={{ padding: '28px 28px 0 28px' }}>
      <table role="presentation" cellPadding={0} cellSpacing={0} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ verticalAlign: 'middle' }}>
              <BrandWordmark logoUrl={safeLogoUrl} />
            </td>
            {workspaceName ? (
              <td
                align="right"
                className="nadi-muted"
                style={{
                  verticalAlign: 'middle',
                  fontSize: '13px',
                  lineHeight: '18px',
                  fontWeight: 500,
                  color: EMAIL_COLORS.light.muted,
                  fontFamily: EMAIL_FONTS.sans
                }}
              >
                {workspaceName}
              </td>
            ) : null}
          </tr>
        </tbody>
      </table>
    </Section>
  )
}

function EmailFooter({
  footerNote,
  safeAppUrl,
  safePrefsUrl
}: {
  footerNote?: string
  safeAppUrl: string | null
  safePrefsUrl: string | null
}) {
  return (
    <Section
      className="nadi-footer nadi-footer-pad"
      style={{
        backgroundColor: EMAIL_COLORS.light.footer,
        borderTop: `1px solid ${EMAIL_COLORS.light.border}`,
        padding: '20px 28px'
      }}
    >
      {footerNote ? (
        <Text
          className="nadi-muted"
          style={{
            margin: '0 0 8px 0',
            fontSize: '13px',
            lineHeight: '20px',
            color: EMAIL_COLORS.light.muted,
            fontFamily: EMAIL_FONTS.sans
          }}
        >
          {footerNote}
        </Text>
      ) : null}
      <Text
        className="nadi-muted"
        style={{
          margin: 0,
          fontSize: '13px',
          lineHeight: '20px',
          color: EMAIL_COLORS.light.muted,
          fontFamily: EMAIL_FONTS.sans
        }}
      >
        Satu akun untuk Kasir, Katalog, Inventaris, dan Prakiraan ·{' '}
        {safeAppUrl ? (
          <Link
            href={safeAppUrl}
            className="nadi-link"
            style={{ color: EMAIL_COLORS.light.link, textDecoration: 'underline' }}
          >
            Nadi Web
          </Link>
        ) : (
          'Nadi Web'
        )}
        {safePrefsUrl ? (
          <>
            {' · '}
            <Link
              href={safePrefsUrl}
              className="nadi-link"
              style={{ color: EMAIL_COLORS.light.link, textDecoration: 'underline' }}
            >
              Atur preferensi email
            </Link>
          </>
        ) : null}
      </Text>
    </Section>
  )
}

export function EmailLayout({
  preview,
  logoUrl,
  appUrl,
  workspaceName,
  footerNote,
  preferencesUrl,
  children
}: EmailLayoutProps) {
  const safeLogoUrl = resolveSafeLogoUrl(logoUrl)
  const safeAppUrl = appUrl ? sanitizeEmailUrl(appUrl) : null
  const safePrefsUrl = preferencesUrl ? sanitizeEmailUrl(preferencesUrl) : null

  return (
    <Html lang="id" dir="ltr">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>{EMAIL_HEAD_CSS}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body
        className="nadi-outer"
        style={{
          margin: 0,
          padding: '32px 16px',
          backgroundColor: EMAIL_COLORS.light.canvas,
          color: EMAIL_COLORS.light.foreground,
          fontFamily: EMAIL_FONTS.sans,
          WebkitFontSmoothing: 'antialiased'
        }}
      >
        <Container
          className="nadi-wrap nadi-card"
          style={{
            width: '100%',
            maxWidth: '560px',
            margin: '0 auto',
            backgroundColor: EMAIL_COLORS.light.surface,
            border: `1px solid ${EMAIL_COLORS.light.border}`,
            borderRadius: EMAIL_RADII.card,
            overflow: 'hidden'
          }}
        >
          <EmailHeader safeLogoUrl={safeLogoUrl} workspaceName={workspaceName} />
          <Section className="nadi-card-pad" style={{ padding: '28px 28px 32px 28px' }}>
            {children}
          </Section>
          <EmailFooter
            footerNote={footerNote}
            safeAppUrl={safeAppUrl}
            safePrefsUrl={safePrefsUrl}
          />
        </Container>
      </Body>
    </Html>
  )
}
