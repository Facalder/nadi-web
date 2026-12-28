import 'server-only'
import { formatIdr, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import type { ChatStoreContext } from './chat-context'
import { buildForecastReply, isForecastQuestion } from './chat-forecast'

function findMentionedProducts(lower: string, products: ChatStoreContext['products']) {
  return products
    .filter((item) => {
      const name = item.name.toLowerCase().trim()
      if (name.length >= 3 && lower.includes(name)) return true
      const words = name.split(/\s+/).filter((w) => w.length >= 4)
      return words.length > 0 && words.every((w) => lower.includes(w))
    })
    .slice(0, 5)
}

function buildStoreSummaryReply(
  ctx: ChatStoreContext,
  lowStock: ChatStoreContext['products']
): { matched: boolean; reply: string; followups: string[] } {
  const lines = [
    `Halo, ini ringkasan singkat kondisi ${ctx.workspaceName} (${ctx.businessLabel}) saat ini:`,
    ctx.revenueTodayIdr !== null
      ? `- Omzet hari ini: ${formatIdr(ctx.revenueTodayIdr)} (7 hari terakhir: ${formatIdr(ctx.revenue7dIdr ?? 0)}).`
      : '',
    `- Katalog aktif: ${ctx.products.length} menu dan bahan (${lowStock.length > 0 ? `${lowStock.length} stok hampir habis` : 'semua stok masih aman'}).`,
    ctx.hasOpenShift !== null
      ? `- Shift kasir: ${ctx.hasOpenShift ? 'sedang buka dan siap menerima pesanan.' : 'belum dibuka. Jangan lupa buka shift di halaman Kasir sebelum mulai jualan.'}`
      : '',
    '',
    ctx.revenueTodayIdr === 0 && ctx.products.length > 0
      ? 'Saran cepat: Karena hari ini belum ada transaksi tercatat, kamu bisa mulai membuka shift kasir atau menyiapkan promo ringan untuk menarik pembeli pertama.'
      : lowStock.length > 0
        ? `Saran cepat: Segera periksa stok ${lowStock
            .slice(0, 3)
            .map((p) => p.name)
            .join(', ')} agar tidak kehabisan saat jam ramai.`
        : 'Saran cepat: Kondisi dasar toko terlihat rapi. Kamu bisa mengaktifkan pengingat cek stok otomatis setiap pagi supaya toko selalu terpantau.'
  ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))

  return {
    matched: true,
    reply: lines.join('\n'),
    followups:
      ctx.products.length === 0
        ? ['Bantu isi menu & bahan awal', 'Buat pengingat otomatis']
        : ['Cek stok yang hampir habis', 'Buatkan ide promo minggu ini', 'Buat pengingat otomatis']
  }
}

function buildSupplierSearchFallbackReply(ctx: ChatStoreContext) {
  const existingList =
    ctx.supplierNames.length > 0
      ? `Pemasok yang sudah tercatat di ${ctx.workspaceName}: ${ctx.supplierNames.slice(0, 5).join(', ')}. `
      : `Belum ada pemasok tercatat di ${ctx.workspaceName}. `
  return {
    matched: false,
    reply: `${existingList}Saat ini pencarian pemasok di web sedang sibuk sehingga saya belum bisa mencarikan rekomendasi pemasok baru secara langsung. Coba kirim ulang sebentar lagi agar saya bisa mencari dan menyiapkan daftar pemasok untuk disimpan ke tokomu.`,
    followups: ['Coba cari pemasok lagi', 'Bantu isi menu & bahan awal', 'Ringkas toko hari ini']
  }
}

function buildStockFallbackReply(ctx: ChatStoreContext, lowStock: ChatStoreContext['products']) {
  if (ctx.products.length === 0) {
    return {
      matched: true,
      reply: `Data menu dan bahan di ${ctx.workspaceName} masih kosong. Saya bisa langsung menyiapkan rekomendasi paket awal untuk ${ctx.businessLabel} agar bisa kamu tambahkan dengan satu klik.`,
      followups: ['Bantu isi menu & bahan awal', 'Buat pengingat cek stok setiap pagi']
    }
  }
  if (lowStock.length === 0) {
    return {
      matched: true,
      reply: `Semua ${ctx.products.length} menu dan bahan di ${ctx.workspaceName} masih aman di atas batas minimum.`,
      followups: ['Ringkas toko hari ini', 'Buatkan ide promo minggu ini']
    }
  }
  const list = lowStock
    .slice(0, 5)
    .map(
      (item) =>
        `${item.name} (sisa ${formatNumberId(item.stockQty)} ${PRODUCT_UNIT_LABELS[item.unit]})`
    )
    .join(', ')
  return {
    matched: true,
    reply: `Ada ${lowStock.length} menu/bahan yang stoknya sudah tipis: ${list}.`,
    followups: ['Buat pengingat cek stok setiap pagi', 'Ringkas toko hari ini']
  }
}

export function buildDeterministicChatReply(
  message: string,
  ctx: ChatStoreContext,
  options?: { llmUnavailable?: boolean; hasAction?: boolean; attachmentNames?: string[] }
) {
  if (options?.attachmentNames && options.attachmentNames.length > 0 && options.llmUnavailable) {
    return {
      matched: false,
      reply: `Lampiran (${options.attachmentNames.join(', ')}) sudah diterima, tetapi layanan AI sedang sibuk sehingga saya belum bisa memproses isi berkasnya sekarang. Coba kirim ulang sebentar lagi.`,
      followups: ['Ringkas toko hari ini', 'Cek stok yang hampir habis']
    }
  }
  const lower = message.toLowerCase()
  const lowStock = ctx.products.filter((item) => item.stockQty <= item.minStockThreshold)
  const wantsSupplierSearch =
    lower.includes('pemasok') ||
    lower.includes('supplier') ||
    lower.includes('distributor') ||
    lower.includes('grosir') ||
    lower.includes('vendor')
  const wantsSummary =
    lower.includes('ringkas') ||
    lower.includes('omzet') ||
    lower.includes('kondisi toko') ||
    lower.includes('penjualan') ||
    lower.includes('laporan')
  const mentioned = findMentionedProducts(lower, ctx.products)

  if (wantsSupplierSearch) {
    return buildSupplierSearchFallbackReply(ctx)
  }

  if (!wantsSummary && mentioned.length > 0) {
    const details = mentioned
      .map(
        (item) =>
          `- ${item.name}: harga ${formatIdr(item.sellPriceIdr)}, sisa stok ${formatNumberId(item.stockQty)} ${PRODUCT_UNIT_LABELS[item.unit]}`
      )
      .join('\n')
    return {
      matched: true,
      reply: `Ini info menu/bahan yang kamu tanyakan di ${ctx.workspaceName}:\n${details}`,
      followups: ['Cek stok yang hampir habis', 'Ringkas toko hari ini']
    }
  }

  if (ctx.outlook && !options?.hasAction && isForecastQuestion(lower)) {
    return buildForecastReply(ctx.outlook, ctx.workspaceName)
  }

  if (
    !wantsSummary &&
    (lower.includes('stok') || lower.includes('habis') || lower.includes('bahan'))
  ) {
    return buildStockFallbackReply(ctx, lowStock)
  }

  if (lower.includes('promo') || lower.includes('diskon')) {
    const active =
      ctx.activePromos.length > 0
        ? `Promo aktif saat ini: ${ctx.activePromos.map((p) => p.name).join(', ')}.`
        : 'Belum ada promo aktif hari ini.'
    return {
      matched: true,
      reply: active,
      followups: ['Buatkan ide promo minggu ini', 'Ringkas toko hari ini']
    }
  }

  if (lower.includes('shift')) {
    const status =
      ctx.hasOpenShift === null
        ? 'Jabatanmu tidak menampilkan status shift kasir.'
        : ctx.hasOpenShift
          ? 'Shift kasir sedang terbuka dan siap melayani transaksi.'
          : 'Shift kasir belum dibuka. Buka shift dulu di halaman Kasir sebelum mulai jualan.'
    return {
      matched: true,
      reply: status,
      followups: ['Cek stok yang hampir habis', 'Lihat promo aktif hari ini']
    }
  }

  if (!wantsSummary && !options?.hasAction && options?.llmUnavailable) {
    return {
      matched: false,
      reply:
        'Maaf, layanan asisten pintar sedang sibuk sehingga saya belum bisa menjawab pertanyaan spesifikmu sekarang. Coba kirim ulang sebentar lagi, atau pilih salah satu pertanyaan cepat di bawah yang langsung membaca data tokomu.',
      followups: [
        'Ringkas toko hari ini',
        'Cek stok yang hampir habis',
        'Lihat promo aktif hari ini'
      ]
    }
  }

  if (!wantsSummary && options?.hasAction) {
    return {
      matched: true,
      reply: `Baik, permintaanmu untuk ${ctx.workspaceName} sudah saya siapkan di bawah.`,
      followups: ['Ringkas toko hari ini', 'Cek stok yang hampir habis']
    }
  }

  return buildStoreSummaryReply(ctx, lowStock)
}
