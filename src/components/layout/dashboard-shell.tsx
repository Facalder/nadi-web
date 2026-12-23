'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import {
  CashRegisterIcon,
  HouseIcon,
  ListChecksIcon,
  SignInIcon,
  SquaresFourIcon
} from '@phosphor-icons/react'
import { ThemeToggle } from '@/components/layout/theme-toggle'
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
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger
} from '@/components/ui/sidebar'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const PRIMARY_NAV = [
  { href: ROUTES.DASHBOARD, label: 'Ringkasan', icon: SquaresFourIcon },
  { href: ROUTES.POS, label: 'Kasir (Full)', icon: CashRegisterIcon }
] as const

const FLOW_NAV = [
  { href: ROUTES.ONBOARDING, label: 'Penyiapan', icon: ListChecksIcon },
  { href: ROUTES.LOGIN, label: 'Masuk', icon: SignInIcon },
  { href: ROUTES.HOME, label: 'Beranda', icon: HouseIcon }
] as const

export function DashboardShell({
  defaultOpen = true,
  children
}: {
  defaultOpen?: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const isFullWorkspace = pathname.startsWith(ROUTES.POS)
  const pageTitle = isFullWorkspace ? 'Kasir & Workspace Penuh' : 'Ringkasan Operasional'

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar collapsible="icon">
        <SidebarHeader className="flex-row items-center justify-between px-3 py-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Link
            href={ROUTES.DASHBOARD}
            className="font-heading text-base font-bold tracking-normal text-sidebar-foreground group-data-[collapsible=icon]:hidden"
          >
            Nadi Web
          </Link>
          <span className="hidden font-heading text-sm font-bold text-sidebar-foreground group-data-[collapsible=icon]:inline">
            N
          </span>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navigasi</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {PRIMARY_NAV.map((item) => {
                  const Icon = item.icon
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={pathname === item.href}
                        tooltip={item.label}
                        render={<Link href={item.href} />}
                      >
                        <Icon weight="duotone" aria-hidden="true" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Contoh Alur</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {FLOW_NAV.map((item) => {
                  const Icon = item.icon
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={pathname === item.href}
                        tooltip={item.label}
                        render={<Link href={item.href} />}
                      >
                        <Icon weight="duotone" aria-hidden="true" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="p-2 group-data-[collapsible=icon]:items-center">
          <div className="group-data-[collapsible=icon]:hidden">
            <ThemeToggle />
          </div>
          <div className="hidden group-data-[collapsible=icon]:block">
            <ThemeToggle compact />
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className={cn(isFullWorkspace && 'h-dvh min-h-0 overflow-hidden')}>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger />
            <span className="truncate font-heading text-sm font-semibold text-foreground">
              {pageTitle}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={ROUTES.ONBOARDING}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Penyiapan
            </Link>
          </div>
        </header>

        {isFullWorkspace ? (
          <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
        ) : (
          <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}
