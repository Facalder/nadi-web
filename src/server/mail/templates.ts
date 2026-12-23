import 'server-only'
import type { EmailMessage } from './resend'

export type OtpEmailPurpose = 'sign-in' | 'email-verification' | 'forget-password' | 'change-email'

type EmailShellOptions = {
  preheader: string
  title: string
  greeting: string
  intro: string
  cta?: {
    label: string
    url: string
  }
  otpCode?: string
  validityNote: string
  safetyNote: string
}

const OTP_TITLES: Record<OtpEmailPurpose, { subject: string; title: string; action: string }> = {
  'sign-in': {
    subject: 'Kode Masuk Akun Nadi Anda',
    title: 'Kode Masuk Akun',
    action: 'masuk ke akun Toko Nadi Anda'
  },
  'email-verification': {
    subject: 'Kode Aktivasi Email Nadi Anda',
    title: 'Aktifkan Email Akun',
    action: 'mengaktifkan alamat email akun Toko Nadi Anda'
  },
  'forget-password': {
    subject: 'Kode Atur Ulang Password Nadi Anda',
    title: 'Atur Ulang Password',
    action: 'membuat password baru akun Toko Nadi Anda'
  },
  'change-email': {
    subject: 'Kode Konfirmasi Ubah Email Nadi Anda',
    title: 'Konfirmasi Ubah Email',
    action: 'mengonfirmasi alamat email baru akun Toko Nadi Anda'
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderEmailShell(options: EmailShellOptions): string {
  const ctaBlock = options.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 16px;"><tr><td style="border-radius:10px;background-color:#2563eb;"><a href="${escapeHtml(options.cta.url)}" style="display:inline-block;padding:14px 24px;font-size:16px;font-weight:600;line-height:20px;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(options.cta.label)}</a></td></tr></table><p style="margin:0 0 16px;font-size:14px;line-height:22px;color:#475569;word-break:break-all;">Jika tombol di atas tidak bisa ditekan, salin dan buka tautan ini di browser:<br>${escapeHtml(options.cta.url)}</p>`
    : ''

  const otpBlock = options.otpCode
    ? `<div style="margin:24px 0;padding:18px 20px;border-radius:10px;background-color:#f1f5f9;border:1px solid #cbd5e1;text-align:center;"><span style="font-family:'IBM Plex Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#0f172a;font-variant-numeric:tabular-nums;">${escapeHtml(options.otpCode)}</span></div>`
    : ''

  return [
    '<!doctype html>',
    '<html lang="id">',
    "<body style=\"margin:0;padding:24px 16px;background-color:#f8fafc;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0f172a;\">",
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>`,
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
    '<tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px 24px;text-align:left;">',
    `<tr><td><p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#2563eb;">Nadi</p>`,
    `<h1 style="margin:0 0 16px;font-family:'Allo',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:22px;line-height:28px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">${escapeHtml(options.title)}</h1>`,
    `<p style="margin:0 0 12px;font-size:16px;line-height:26px;color:#0f172a;">${escapeHtml(options.greeting)}</p>`,
    `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#334155;">${escapeHtml(options.intro)}</p>`,
    ctaBlock,
    otpBlock,
    `<p style="margin:0 0 10px;font-size:14px;line-height:22px;color:#334155;font-weight:600;">${escapeHtml(options.validityNote)}</p>`,
    `<p style="margin:0;font-size:14px;line-height:22px;color:#64748b;">${escapeHtml(options.safetyNote)}</p>`,
    '</td></tr></table></td></tr></table></body></html>'
  ].join('')
}

export function buildVerificationEmail(params: {
  to: string
  name: string
  url: string
}): EmailMessage {
  const displayName = params.name || 'Pemilik Usaha'
  return {
    to: params.to,
    subject: 'Aktifkan Akun Toko Nadi Anda',
    html: renderEmailShell({
      preheader: 'Aktifkan akun Toko Nadi Anda (berlaku 24 jam).',
      title: 'Aktifkan Akun Anda',
      greeting: `Halo ${displayName},`,
      intro: 'Tekan tombol biru di bawah ini untuk mengaktifkan akun Toko Nadi Anda.',
      cta: { label: 'Aktifkan Akun Sekarang', url: params.url },
      validityNote: 'Tautan ini berlaku selama 24 jam.',
      safetyNote: 'Abaikan pesan ini jika Anda tidak merasa mendaftar di Nadi.'
    }),
    text: `Halo ${displayName}, buka tautan ini untuk mengaktifkan akun Toko Nadi Anda (berlaku 24 jam): ${params.url} . Jika tidak bisa diklik, salin seluruh tautan ke browser. Abaikan pesan ini jika Anda tidak merasa mendaftar.`
  }
}

export function buildResetPasswordEmail(params: {
  to: string
  name: string
  url: string
}): EmailMessage {
  const displayName = params.name || 'Pengguna Nadi'
  return {
    to: params.to,
    subject: 'Buat Password Baru Akun Nadi Anda',
    html: renderEmailShell({
      preheader: 'Tautan buat password baru Toko Nadi (berlaku 4 jam).',
      title: 'Buat Password Baru',
      greeting: `Halo ${displayName},`,
      intro: 'Kami menerima permintaan untuk mengganti password akun Toko Nadi Anda.',
      cta: { label: 'Buat Password Baru', url: params.url },
      validityNote: 'Tautan ini berlaku selama 4 jam.',
      safetyNote: 'Jika Anda tidak meminta penggantian password, abaikan pesan ini.'
    }),
    text: `Halo ${displayName}, buka tautan ini untuk membuat password baru Nadi (berlaku 4 jam): ${params.url} . Abaikan pesan ini jika Anda tidak meminta penggantian password.`
  }
}

export function buildOtpEmail(params: {
  to: string
  name: string
  otp: string
  type: OtpEmailPurpose
}): EmailMessage {
  const displayName = params.name || 'Pemilik Usaha'
  const copy = OTP_TITLES[params.type]
  return {
    to: params.to,
    subject: `${copy.subject}: ${params.otp}`,
    html: renderEmailShell({
      preheader: `Kode 6 angka Anda: ${params.otp} (berlaku 10 menit).`,
      title: copy.title,
      greeting: `Halo ${displayName},`,
      intro: `Masukkan kode 6 angka berikut untuk ${copy.action}:`,
      otpCode: params.otp,
      validityNote: 'Kode ini berlaku selama 10 menit.',
      safetyNote: 'Jangan berikan kode ini kepada siapa pun, termasuk pihak yang mengaku staf Nadi.'
    }),
    text: `Halo ${displayName}, masukkan kode 6 angka berikut untuk ${copy.action}: ${params.otp} (berlaku 10 menit). Jangan berikan kode ini kepada siapa pun.`
  }
}
