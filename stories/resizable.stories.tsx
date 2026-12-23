import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'

export const PanelBelah = () => {
  return (
    <div className="mx-auto h-56 max-w-2xl overflow-hidden rounded-2xl border border-border bg-card">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize={60} minSize={30}>
          <div className="flex h-full items-center justify-center p-4 text-sm">
            Daftar Produk Kasir
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={40} minSize={25}>
          <div className="flex h-full items-center justify-center p-4 text-sm text-muted-foreground">
            Ringkasan Keranjang Struk
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
