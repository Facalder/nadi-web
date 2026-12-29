const FALLBACK_HEADERS = {
  'cache-control': 'no-store, no-cache, must-revalidate, private',
  'retry-after': '30'
} as const

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildFallbackHtml(referenceId: string): string {
  const safeRef = escapeHtml(referenceId)
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>Gangguan Layanan | Nadi Web</title>
<style>
:root{color-scheme:light dark;--bg:#ffffff;--fg:#0f172a;--muted:#475569;--card:#f8fafc;--border:#e2e8f0;--accent:#0043fe;--accent-fg:#ffffff}
@media(prefers-color-scheme:dark){:root{--bg:#09090b;--fg:#f8fafc;--muted:#a1a1aa;--card:#18181b;--border:#27272a}}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--fg)}
main{width:100%;max-width:460px;padding:28px;border-radius:20px;border:1px solid var(--border);background:var(--card)}
.brand{font-weight:700;font-size:15px;letter-spacing:-0.01em;margin:0 0 20px}
h1{font-size:22px;line-height:1.25;margin:0 0 10px;letter-spacing:-0.02em}
p{font-size:14px;line-height:1.6;color:var(--muted);margin:0 0 12px}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0 0}
button{appearance:none;border:0;border-radius:10px;padding:11px 18px;font-size:14px;font-weight:600;background:var(--accent);color:var(--accent-fg);cursor:pointer}
.ref{margin-top:20px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--muted);font-family:ui-monospace,SFMono-Regular,monospace}
</style>
</head>
<body>
<main>
<p class="brand">Nadi Web</p>
<h1>Layanan sedang mengalami gangguan sementara</h1>
<p>Halaman belum bisa ditampilkan saat ini. Datamu tetap aman dan tidak berubah.</p>
<p>Tunggu sebentar lalu muat ulang halaman ini.</p>
<div class="actions">
<button type="button" onclick="window.location.reload()">Muat Ulang Halaman</button>
</div>
<p class="ref">Kode referensi: ${safeRef}</p>
</main>
</body>
</html>`
}

export function buildWorkerFallbackResponse(request: Request, referenceId: string): Response {
  const url = new URL(request.url)
  const isApi = url.pathname.startsWith('/api/')
  if (isApi) {
    return new Response(
      JSON.stringify({
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Layanan sedang mengalami gangguan sementara. Coba lagi sebentar.'
        },
        meta: {
          requestId: referenceId,
          timestamp: new Date().toISOString()
        }
      }),
      {
        status: 503,
        headers: {
          ...FALLBACK_HEADERS,
          'content-type': 'application/json; charset=utf-8'
        }
      }
    )
  }

  return new Response(buildFallbackHtml(referenceId), {
    status: 503,
    headers: {
      ...FALLBACK_HEADERS,
      'content-type': 'text/html; charset=utf-8'
    }
  })
}
