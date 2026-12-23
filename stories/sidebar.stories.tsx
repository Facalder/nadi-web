import { ChartBarIcon, PackageIcon, ReceiptIcon } from '@phosphor-icons/react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger
} from '@/components/ui/sidebar'

export const NavigasiSamping = () => {
  return (
    <div className="h-96 overflow-hidden rounded-2xl border border-border bg-background">
      <SidebarProvider className="h-full min-h-0">
        <Sidebar collapsible="none" className="border-r border-sidebar-border">
          <SidebarHeader>
            <div className="px-2 py-1">
              <span className="font-heading text-base font-semibold">Nadi POS</span>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Operasional</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive>
                      <ReceiptIcon aria-hidden="true" />
                      <span>Kasir</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton>
                      <PackageIcon aria-hidden="true" />
                      <span>Stok Gudang</span>
                      <SidebarMenuBadge>4</SidebarMenuBadge>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton>
                      <ChartBarIcon aria-hidden="true" />
                      <span>Laporan</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <span className="type-caption px-2 text-muted-foreground">Cabang Bandung</span>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className="p-6">
          <div className="flex items-center gap-3">
            <SidebarTrigger />
            <span className="type-title">Area Kerja Kasir</span>
          </div>
          <p className="type-body-sm mt-3 text-muted-foreground">
            Sidebar memakai permukaan neutral bawaan shadcn (#FAFAFA) pada mode terang dan #141414
            di mode gelap.
          </p>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}
