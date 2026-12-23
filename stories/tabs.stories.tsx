import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export const TabNavigasi = () => {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 rounded-3xl border border-border bg-card p-4">
      <Tabs defaultValue="ringkasan">
        <TabsList>
          <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat Stok</TabsTrigger>
          <TabsTrigger value="pengaturan">Batas Aman</TabsTrigger>
        </TabsList>
        <TabsContent value="ringkasan" className="pt-3">
          <p className="type-body-sm text-muted-foreground">
            Menampilkan total stok aktif pada seluruh gudang cabang.
          </p>
        </TabsContent>
        <TabsContent value="riwayat" className="pt-3">
          <p className="type-body-sm text-muted-foreground">
            Catatan mutasi masuk dan keluar selama 7 hari terakhir.
          </p>
        </TabsContent>
        <TabsContent value="pengaturan" className="pt-3">
          <p className="type-body-sm text-muted-foreground">
            Ambang minimum pemesanan otomatis untuk setiap SKU.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  )
}
