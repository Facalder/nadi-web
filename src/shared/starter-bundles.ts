import type { BusinessType, ProductItemType, ProductUnit } from './enums'
import type {
  StarterSeedProduct,
  StarterSeedRecipe,
  StarterSeedSupplier
} from './starter-seed-schemas'

export type StarterBundle = {
  products: readonly StarterSeedProduct[]
  recipes: readonly StarterSeedRecipe[]
  suppliers: readonly StarterSeedSupplier[]
}

const raw = (
  sku: string,
  name: string,
  category: string,
  unit: ProductUnit,
  costPriceIdr: number,
  stockQty: number,
  minStockThreshold: number
): StarterSeedProduct => ({
  sku,
  name,
  category,
  itemType: 'raw_material' as ProductItemType,
  unit,
  requiresKitchen: false,
  sellPriceIdr: 0,
  costPriceIdr,
  stockQty,
  minStockThreshold
})

const menu = (
  sku: string,
  name: string,
  category: string,
  unit: ProductUnit,
  requiresKitchen: boolean,
  sellPriceIdr: number,
  costPriceIdr: number,
  stockQty: number,
  minStockThreshold: number
): StarterSeedProduct => ({
  sku,
  name,
  category,
  itemType: 'finished_good' as ProductItemType,
  unit,
  requiresKitchen,
  sellPriceIdr,
  costPriceIdr,
  stockQty,
  minStockThreshold
})

const rec = (
  productSku: string,
  ingredientSku: string,
  qtyRequired: number
): StarterSeedRecipe => ({
  productSku,
  ingredientSku,
  qtyRequired
})

const sup = (name: string, leadTimeDays: number, notes: string): StarterSeedSupplier => ({
  name,
  leadTimeDays,
  notes
})

export const STARTER_BUNDLES: Record<BusinessType, StarterBundle> = {
  coffee_shop: {
    products: [
      raw('BHN-BIJI-KOPI', 'Biji Kopi House Blend', 'Bahan Baku', 'gram', 220, 2000, 500),
      raw('BHN-SUSU-UHT', 'Susu UHT Full Cream', 'Bahan Baku', 'ml', 22, 5000, 1000),
      raw('BHN-GULA-AREN', 'Sirup Gula Aren', 'Bahan Baku', 'ml', 45, 1000, 250),
      raw('BHN-MATCHA', 'Bubuk Matcha', 'Bahan Baku', 'gram', 350, 500, 150),
      raw('BHN-CUP-16OZ', 'Gelas & Tutup 16oz', 'Kemasan', 'pcs', 800, 100, 25),
      menu('KOPI-SUSU', 'Es Kopi Susu Gula Aren', 'Minuman', 'pcs', true, 22000, 9000, 0, 10),
      menu('AMERICANO', 'Es Americano', 'Minuman', 'pcs', true, 18000, 6000, 0, 10),
      menu('MATCHA-LATTE', 'Matcha Latte', 'Minuman', 'pcs', true, 25000, 11000, 0, 8),
      menu('CROISSANT', 'Butter Croissant', 'Pastry', 'pcs', false, 20000, 10000, 15, 5)
    ],
    recipes: [
      rec('KOPI-SUSU', 'BHN-BIJI-KOPI', 18),
      rec('KOPI-SUSU', 'BHN-SUSU-UHT', 150),
      rec('KOPI-SUSU', 'BHN-GULA-AREN', 25),
      rec('KOPI-SUSU', 'BHN-CUP-16OZ', 1),
      rec('AMERICANO', 'BHN-BIJI-KOPI', 18),
      rec('AMERICANO', 'BHN-CUP-16OZ', 1),
      rec('MATCHA-LATTE', 'BHN-MATCHA', 10),
      rec('MATCHA-LATTE', 'BHN-SUSU-UHT', 160),
      rec('MATCHA-LATTE', 'BHN-CUP-16OZ', 1)
    ],
    suppliers: [
      sup('Roastery & Bahan Kopi', 2, 'Biji kopi, bubuk matcha, dan sirup'),
      sup('Distributor Susu & Kemasan', 2, 'Susu UHT dan gelas minuman')
    ]
  },
  culinary: {
    products: [
      raw('BHN-BERAS', 'Beras Pulen', 'Bahan Baku', 'gram', 16, 10000, 2500),
      raw('BHN-AYAM', 'Ayam Potong Segar', 'Bahan Baku', 'gram', 42, 5000, 1500),
      raw('BHN-TEH', 'Daun Teh & Gula', 'Bahan Baku', 'gram', 35, 1500, 400),
      menu('NASGOR-SP', 'Nasi Goreng Spesial', 'Makanan Berat', 'porsi', true, 28000, 14000, 0, 8),
      menu('AYAM-GEPREK', 'Paket Ayam Geprek', 'Makanan Berat', 'porsi', true, 25000, 13000, 0, 10),
      menu('ES-TEH', 'Es Teh Manis', 'Minuman', 'pcs', true, 6000, 1500, 0, 20)
    ],
    recipes: [
      rec('NASGOR-SP', 'BHN-BERAS', 150),
      rec('AYAM-GEPREK', 'BHN-BERAS', 150),
      rec('AYAM-GEPREK', 'BHN-AYAM', 140),
      rec('ES-TEH', 'BHN-TEH', 15)
    ],
    suppliers: [
      sup('Pemasok Sembako & Beras', 2, 'Beras, minyak, teh, dan bumbu kering'),
      sup('Pemasok Ayam & Bahan Segar', 1, 'Pengiriman bahan segar harian')
    ]
  },
  catering: {
    products: [
      raw('BHN-BERAS-CAT', 'Beras Katering', 'Bahan Baku', 'gram', 15, 20000, 5000),
      raw('BHN-LAUK', 'Ayam & Lauk Utama', 'Bahan Baku', 'gram', 45, 8000, 2000),
      raw('BHN-BOX', 'Kotak Nasi Katering', 'Kemasan', 'pcs', 1200, 150, 40),
      menu(
        'BOX-HEMAT',
        'Nasi Box Hemat Ayam Bakar',
        'Nasi Box',
        'porsi',
        true,
        25000,
        14000,
        0,
        15
      ),
      menu('SNACK-BOX', 'Snack Box 3 Kue + Air', 'Snack', 'pcs', true, 15000, 8000, 40, 15)
    ],
    recipes: [
      rec('BOX-HEMAT', 'BHN-BERAS-CAT', 160),
      rec('BOX-HEMAT', 'BHN-LAUK', 130),
      rec('BOX-HEMAT', 'BHN-BOX', 1)
    ],
    suppliers: [
      sup('Pemasok Bahan Dapur Katering', 2, 'Beras dan bahan lauk dalam jumlah besar'),
      sup('Pemasok Kemasan Box', 3, 'Kotak nasi dan perlengkapan saji')
    ]
  },
  bakery: {
    products: [
      raw('BHN-TERIGU', 'Tepung Terigu Protein Tinggi', 'Bahan Baku', 'gram', 16, 10000, 2500),
      raw('BHN-MENTEGA', 'Mentega & Margarin', 'Bahan Baku', 'gram', 65, 3000, 800),
      raw('BHN-COKELAT', 'Cokelat Isian', 'Bahan Baku', 'gram', 80, 2000, 500),
      menu('ROTI-COKLAT', 'Roti Cokelat', 'Roti', 'pcs', false, 9000, 4000, 0, 10),
      menu('CROISSANT-BK', 'Butter Croissant', 'Pastry', 'pcs', false, 20000, 10000, 0, 5),
      menu('KUE-SUS', 'Kue Sus Vla', 'Kue', 'pcs', false, 7000, 3000, 24, 8)
    ],
    recipes: [
      rec('ROTI-COKLAT', 'BHN-TERIGU', 60),
      rec('ROTI-COKLAT', 'BHN-COKELAT', 20),
      rec('CROISSANT-BK', 'BHN-TERIGU', 70),
      rec('CROISSANT-BK', 'BHN-MENTEGA', 35)
    ],
    suppliers: [sup('Distributor Bahan Kue', 2, 'Tepung, mentega, ragi, dan cokelat')]
  },
  beverage_snack: {
    products: [
      raw('BHN-TEH-GULA', 'Daun Teh & Gula', 'Bahan Baku', 'gram', 30, 2000, 500),
      raw('BHN-BUBUK-COK', 'Bubuk Minuman Cokelat', 'Bahan Baku', 'gram', 95, 1500, 400),
      raw('BHN-CUP-MIN', 'Gelas Minuman & Sedotan', 'Kemasan', 'pcs', 650, 120, 30),
      menu('ES-TEH-JUMBO', 'Es Teh Jumbo', 'Minuman', 'pcs', true, 8000, 2500, 0, 20),
      menu('ES-COKLAT', 'Es Cokelat', 'Minuman', 'pcs', true, 15000, 6000, 0, 10),
      menu('CIRENG', 'Cireng Isi', 'Jajanan', 'porsi', true, 12000, 5000, 25, 8)
    ],
    recipes: [
      rec('ES-TEH-JUMBO', 'BHN-TEH-GULA', 20),
      rec('ES-TEH-JUMBO', 'BHN-CUP-MIN', 1),
      rec('ES-COKLAT', 'BHN-BUBUK-COK', 25),
      rec('ES-COKLAT', 'BHN-CUP-MIN', 1)
    ],
    suppliers: [sup('Pemasok Bubuk Minuman & Kemasan', 2, 'Bubuk minuman, teh, gula, dan gelas')]
  },
  other_fnb: {
    products: [
      raw('BHN-UTAMA', 'Bahan Baku Utama', 'Bahan Baku', 'gram', 40, 5000, 1000),
      raw('BHN-KEMASAN', 'Kemasan Saji', 'Kemasan', 'pcs', 700, 100, 25),
      menu('MENU-ANDALAN', 'Menu Andalan', 'Makanan', 'porsi', true, 20000, 10000, 0, 8),
      menu('ES-TEH-FNB', 'Es Teh Manis', 'Minuman', 'pcs', true, 6000, 1500, 40, 15),
      menu('CAMILAN', 'Camilan Hari Ini', 'Camilan', 'porsi', true, 10000, 4000, 20, 5)
    ],
    recipes: [rec('MENU-ANDALAN', 'BHN-UTAMA', 120), rec('MENU-ANDALAN', 'BHN-KEMASAN', 1)],
    suppliers: [sup('Pemasok Bahan Utama', 2, 'Bahan baku utama dan kemasan saji')]
  }
}
