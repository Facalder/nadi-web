import type { BusinessType, ProductItemType, ProductUnit } from '@/shared/enums'

export type StarterProductTemplate = {
  sku: string
  name: string
  category: string
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  sellPriceIdr: number
  costPriceIdr: number
  stockQty: number
  minStockThreshold: number
}

export const PRODUCTS_CSV_TEMPLATE =
  'sku,nama,kategori,harga_jual,hpp,stok,min_stok,satuan\nKOPI-01,Es Kopi Susu,Minuman,22000,9000,50,10,pcs\nKOPI-02,Iced Matcha Oat,Minuman,28000,12000,30,8,porsi\n'

export const STARTER_PRODUCT_TEMPLATES: Record<BusinessType, readonly StarterProductTemplate[]> = {
  coffee_shop: [
    {
      sku: 'KOPI-SUSU',
      name: 'Es Kopi Susu Gula Aren',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: true,
      sellPriceIdr: 22000,
      costPriceIdr: 9000,
      stockQty: 40,
      minStockThreshold: 10
    },
    {
      sku: 'AMERICANO',
      name: 'Es Americano',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: true,
      sellPriceIdr: 18000,
      costPriceIdr: 6000,
      stockQty: 40,
      minStockThreshold: 10
    },
    {
      sku: 'MATCHA-LATTE',
      name: 'Matcha Latte',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: true,
      sellPriceIdr: 25000,
      costPriceIdr: 11000,
      stockQty: 25,
      minStockThreshold: 8
    },
    {
      sku: 'CROISSANT',
      name: 'Butter Croissant',
      category: 'Pastry',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 20000,
      costPriceIdr: 10000,
      stockQty: 15,
      minStockThreshold: 5
    },
    {
      sku: 'BHN-BIJI',
      name: 'Biji Kopi House Blend',
      category: 'Bahan Baku',
      itemType: 'raw_material',
      unit: 'gram',
      requiresKitchen: false,
      sellPriceIdr: 0,
      costPriceIdr: 220,
      stockQty: 2000,
      minStockThreshold: 500
    }
  ],
  culinary: [
    {
      sku: 'NASGOR-SP',
      name: 'Nasi Goreng Spesial',
      category: 'Makanan Berat',
      itemType: 'finished_good',
      unit: 'porsi',
      requiresKitchen: true,
      sellPriceIdr: 28000,
      costPriceIdr: 14000,
      stockQty: 30,
      minStockThreshold: 8
    },
    {
      sku: 'AYAM-GEPREK',
      name: 'Paket Ayam Geprek',
      category: 'Makanan Berat',
      itemType: 'finished_good',
      unit: 'porsi',
      requiresKitchen: true,
      sellPriceIdr: 25000,
      costPriceIdr: 13000,
      stockQty: 35,
      minStockThreshold: 10
    },
    {
      sku: 'ES-TEH',
      name: 'Es Teh Manis',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: true,
      sellPriceIdr: 6000,
      costPriceIdr: 1500,
      stockQty: 80,
      minStockThreshold: 20
    },
    {
      sku: 'MIE-GORENG',
      name: 'Mie Goreng Jawa',
      category: 'Makanan Berat',
      itemType: 'finished_good',
      unit: 'porsi',
      requiresKitchen: true,
      sellPriceIdr: 24000,
      costPriceIdr: 12000,
      stockQty: 25,
      minStockThreshold: 8
    }
  ],
  catering: [
    {
      sku: 'BOX-HEMAT',
      name: 'Nasi Box Hemat Ayam Bakar',
      category: 'Nasi Box',
      itemType: 'finished_good',
      unit: 'porsi',
      requiresKitchen: true,
      sellPriceIdr: 25000,
      costPriceIdr: 14000,
      stockQty: 50,
      minStockThreshold: 15
    },
    {
      sku: 'BOX-PREMIUM',
      name: 'Nasi Box Rendang Komplit',
      category: 'Nasi Box',
      itemType: 'finished_good',
      unit: 'porsi',
      requiresKitchen: true,
      sellPriceIdr: 38000,
      costPriceIdr: 22000,
      stockQty: 30,
      minStockThreshold: 10
    },
    {
      sku: 'SNACK-BOX',
      name: 'Snack Box 3 Kue + Air',
      category: 'Snack',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: true,
      sellPriceIdr: 15000,
      costPriceIdr: 8000,
      stockQty: 60,
      minStockThreshold: 20
    }
  ],
  fashion: [
    {
      sku: 'KAOS-OVS',
      name: 'Kaos Cotton Combed 24s',
      category: 'Atasan',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 89000,
      costPriceIdr: 45000,
      stockQty: 30,
      minStockThreshold: 8
    },
    {
      sku: 'KEMEJA-LIN',
      name: 'Kemeja Linen Lengan Pendek',
      category: 'Atasan',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 149000,
      costPriceIdr: 78000,
      stockQty: 20,
      minStockThreshold: 5
    },
    {
      sku: 'CELANA-CHN',
      name: 'Celana Chino Slim',
      category: 'Bawahan',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 169000,
      costPriceIdr: 90000,
      stockQty: 18,
      minStockThreshold: 5
    }
  ],
  retail: [
    {
      sku: 'BERAS-5KG',
      name: 'Beras Premium 5 Kg',
      category: 'Sembako',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 75000,
      costPriceIdr: 65000,
      stockQty: 24,
      minStockThreshold: 6
    },
    {
      sku: 'MINYAK-1L',
      name: 'Minyak Goreng 1 Liter',
      category: 'Sembako',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 18500,
      costPriceIdr: 15500,
      stockQty: 40,
      minStockThreshold: 10
    },
    {
      sku: 'AIR-600ML',
      name: 'Air Mineral 600ml',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      requiresKitchen: false,
      sellPriceIdr: 4000,
      costPriceIdr: 2200,
      stockQty: 72,
      minStockThreshold: 24
    }
  ]
}
