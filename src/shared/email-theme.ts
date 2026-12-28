export type EmailTone = 'neutral' | 'info' | 'success' | 'warning' | 'destructive'

export const EMAIL_COLORS = {
  light: {
    canvas: '#f7f7f8',
    surface: '#ffffff',
    subtle: '#f4f4f5',
    footer: '#fafafa',
    foreground: '#09090b',
    muted: '#52525b',
    border: '#e4e4e7',
    primary: '#0043fe',
    primaryForeground: '#ffffff',
    link: '#0043fe',
    controlBorder: '#d4d4d8'
  },
  dark: {
    canvas: '#000000',
    surface: '#0c0c0e',
    subtle: '#18181b',
    footer: '#09090b',
    foreground: '#ffffff',
    muted: '#a1a1aa',
    border: '#27272a',
    primary: '#0043fe',
    primaryForeground: '#ffffff',
    link: '#5c8aff',
    controlBorder: '#3f3f46'
  }
} as const

export const EMAIL_TONE_STYLES: Record<
  EmailTone,
  { className: string; bg: string; border: string; text: string }
> = {
  neutral: {
    className: 'nadi-tone-neutral',
    bg: '#f4f4f5',
    border: '#e4e4e7',
    text: '#09090b'
  },
  info: {
    className: 'nadi-tone-info',
    bg: '#eef2ff',
    border: '#c7d6ff',
    text: '#002db3'
  },
  success: {
    className: 'nadi-tone-success',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    text: '#006644'
  },
  warning: {
    className: 'nadi-tone-warning',
    bg: '#fffbeb',
    border: '#fde68a',
    text: '#78350f'
  },
  destructive: {
    className: 'nadi-tone-destructive',
    bg: '#fef2f2',
    border: '#fecaca',
    text: '#8f1520'
  }
}

export const EMAIL_FONTS = {
  heading: "'Host Grotesk', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
} as const

export const EMAIL_RADII = {
  md: '8px',
  lg: '12px',
  xl: '16px',
  card: '24px'
} as const

export const EMAIL_HEAD_CSS = `
:root {
  color-scheme: light dark;
  supported-color-schemes: light dark;
}
body {
  margin: 0;
  padding: 0;
  -webkit-text-size-adjust: 100%;
  -ms-text-size-adjust: 100%;
}
a {
  color: #0043fe;
}
.nadi-wrap {
  width: 100%;
  max-width: 560px;
}
.nadi-card-pad {
  padding: 32px 28px;
}
.nadi-header-pad {
  padding: 28px 28px 0 28px;
}
.nadi-footer-pad {
  padding: 20px 28px;
}
@media only screen and (max-width: 600px) {
  .nadi-outer,
  .nadi-outer > table > tbody > tr > td {
    padding: 16px 12px !important;
  }
  .nadi-card {
    border-radius: 20px !important;
  }
  .nadi-card-pad > tbody > tr > td {
    padding: 22px 18px 24px 18px !important;
  }
  .nadi-header-pad > tbody > tr > td {
    padding: 22px 18px 0 18px !important;
  }
  .nadi-footer-pad > tbody > tr > td {
    padding: 18px 18px !important;
  }
  .nadi-otp-code {
    font-size: 26px !important;
    letter-spacing: 6px !important;
    padding-left: 6px !important;
  }
  .nadi-table th,
  .nadi-table td {
    padding: 9px 8px !important;
  }
  .nadi-metric-cell {
    display: block !important;
    width: 100% !important;
    padding: 0 0 10px 0 !important;
  }
}
@media (prefers-color-scheme: dark) {
  html,
  body,
  .nadi-outer,
  .nadi-outer > table,
  .nadi-outer > table > tbody > tr > td {
    background-color: #000000 !important;
    color: #ffffff !important;
  }
  .nadi-card {
    background-color: #0c0c0e !important;
    border-color: #27272a !important;
  }
  .nadi-subtle {
    background-color: #18181b !important;
    border-color: #27272a !important;
  }
  .nadi-footer {
    background-color: #09090b !important;
    border-top-color: #27272a !important;
  }
  .nadi-text {
    color: #ffffff !important;
  }
  .nadi-muted {
    color: #a1a1aa !important;
  }
  .nadi-divider {
    border-color: #27272a !important;
  }
  .nadi-link {
    color: #5c8aff !important;
  }
  .nadi-btn-outline {
    background-color: #18181b !important;
    border-color: #3f3f46 !important;
    color: #ffffff !important;
  }
  .nadi-tone-neutral {
    background-color: #18181b !important;
    border-color: #27272a !important;
    color: #ffffff !important;
  }
  .nadi-tone-info {
    background-color: #0a1433 !important;
    border-color: #1b3480 !important;
    color: #9bb8ff !important;
  }
  .nadi-tone-success {
    background-color: #05261b !important;
    border-color: #0d5940 !important;
    color: #6ee7b7 !important;
  }
  .nadi-tone-warning {
    background-color: #291f09 !important;
    border-color: #5a4212 !important;
    color: #fde68a !important;
  }
  .nadi-tone-destructive {
    background-color: #2d1114 !important;
    border-color: #612229 !important;
    color: #ffa3aa !important;
  }
  .nadi-table th {
    background-color: #18181b !important;
    color: #a1a1aa !important;
    border-bottom-color: #27272a !important;
  }
  .nadi-table td {
    color: #ffffff !important;
    border-bottom-color: #18181b !important;
  }
}
`

export function sanitizeEmailUrl(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.startsWith('/')) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    ) {
      return parsed.toString()
    }
    return '#'
  } catch {
    return '#'
  }
}

export function formatEmailDateTime(isoOrText: string): string {
  const date = new Date(isoOrText)
  if (Number.isNaN(date.getTime())) {
    return isoOrText
  }
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta'
  }).format(date)
}
