export type EmailTone = 'neutral' | 'info' | 'success' | 'warning' | 'destructive'

export const EMAIL_COLORS = {
  light: {
    canvas: '#f5f5f5',
    surface: '#ffffff',
    subtle: '#f5f5f5',
    footer: '#f8f8f8',
    foreground: '#0a0a0a',
    muted: '#525252',
    border: '#ececec',
    primary: '#0055ff',
    primaryForeground: '#ffffff',
    link: '#0055ff',
    controlBorder: '#d4d4d4'
  },
  dark: {
    canvas: '#0a0a0a',
    surface: '#171717',
    subtle: '#1e1e1e',
    footer: '#141414',
    foreground: '#fafafa',
    muted: '#a3a3a3',
    border: '#2b2b2b',
    primary: '#0055ff',
    primaryForeground: '#ffffff',
    link: '#7daeff',
    controlBorder: '#404040'
  }
} as const

export const EMAIL_TONE_STYLES: Record<
  EmailTone,
  { className: string; bg: string; border: string; text: string }
> = {
  neutral: {
    className: 'nadi-tone-neutral',
    bg: '#f5f5f5',
    border: '#ececec',
    text: '#0a0a0a'
  },
  info: {
    className: 'nadi-tone-info',
    bg: '#f0f5ff',
    border: '#d1e0ff',
    text: '#063177'
  },
  success: {
    className: 'nadi-tone-success',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    text: '#14532d'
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
  heading: "'Allo', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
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
  color: #0055ff;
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
    background-color: #0a0a0a !important;
    color: #fafafa !important;
  }
  .nadi-card {
    background-color: #171717 !important;
    border-color: #2b2b2b !important;
  }
  .nadi-subtle {
    background-color: #1e1e1e !important;
    border-color: #333333 !important;
  }
  .nadi-footer {
    background-color: #141414 !important;
    border-top-color: #2b2b2b !important;
  }
  .nadi-text {
    color: #fafafa !important;
  }
  .nadi-muted {
    color: #a3a3a3 !important;
  }
  .nadi-divider {
    border-color: #2b2b2b !important;
  }
  .nadi-link {
    color: #7daeff !important;
  }
  .nadi-btn-outline {
    background-color: #1e1e1e !important;
    border-color: #404040 !important;
    color: #fafafa !important;
  }
  .nadi-tone-neutral {
    background-color: #1e1e1e !important;
    border-color: #333333 !important;
    color: #fafafa !important;
  }
  .nadi-tone-info {
    background-color: #0d1b38 !important;
    border-color: #1e3a73 !important;
    color: #aecbff !important;
  }
  .nadi-tone-success {
    background-color: #0c2418 !important;
    border-color: #174b30 !important;
    color: #86efac !important;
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
    background-color: #1e1e1e !important;
    color: #a3a3a3 !important;
    border-bottom-color: #2b2b2b !important;
  }
  .nadi-table td {
    color: #fafafa !important;
    border-bottom-color: #262626 !important;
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

export function formatEmailIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`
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
