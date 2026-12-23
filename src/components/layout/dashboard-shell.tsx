'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import {
  CashRegisterIcon,
  HouseIcon,
  ListChecksIcon,
  SignOutIcon,
  SquaresFourIcon
} from '@phosphor-icons/react'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Button } from '@/components/ui/button'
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
import { useAuthMeQuery, useSignOutMutation } from '@/features/auth/hooks/use-auth'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const PRIMARY_NAV = [
  { href: ROUTES.DASHBOARD, label: 'Ringkasan', icon: SquaresFourIcon },
  { href: ROUTES.POS, label: 'Kasir (Full)', icon: CashRegisterIcon }
] as const

const FLOW_NAV = [
  { href: ROUTES.ONBOARDING, label: 'Tambah toko', icon: ListChecksIcon },
  { href: ROUTES.HOME, label: 'Beranda', icon: HouseIcon }
] as const

function NavGroup({
  label,
  items,
  pathname
}: {
  label: string
  items: typeof PRIMARY_NAV | typeof FLOW_NAV
  pathname: string
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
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
  )
}

function DashboardSidebarFooter({
  userName,
  workspaceName,
  signingOut,
  onSignOut
}: {
  userName?: string
  workspaceName?: string | null
  signingOut: boolean
  onSignOut: () => void
}) {
  return (
    <SidebarFooter className="p-2 group-data-[collapsible=icon]:items-center">
      {userName && (
        <div className="px-2 pb-1 text-xs group-data-[collapsible=icon]:hidden">
          <p className="truncate font-semibold text-sidebar-foreground">{userName}</p>
          {workspaceName && <p className="truncate text-muted-foreground">{workspaceName}</p>}
        </div>
      )}
      <div className="group-data-[collapsible=icon]:hidden">
        <ThemeToggle />
      </div>
      <div className="hidden group-data-[collapsible=icon]:block">
        <ThemeToggle compact />
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={signingOut}
        onClick={onSignOut}
        className="w-full justify-start group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        aria-label="Keluar dari akun"
      >
        <SignOutIcon data-icon="inline-start" aria-hidden="true" />
        <span className="group-data-[collapsible=icon]:sr-only">
          {signingOut ? 'Keluar…' : 'Keluar'}
        </span>
      </Button>
    </SidebarFooter>
  )
}

export function DashboardShell({
  defaultOpen = true,
  children
}: {
  defaultOpen?: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const meQuery = useAuthMeQuery(true)
  const signOutMutation = useSignOutMutation()
  const isFullWorkspace = pathname.startsWith(ROUTES.POS)
  const pageTitle = isFullWorkspace ? 'Kasir & Workspace Penuh' : 'Ringkasan Operasional'
  const workspaceName = meQuery.data?.activeWorkspace?.workspaceName ?? null

  async function handleSignOut() {
    try {
      await signOutMutation.mutateAsync()
      router.replace(ROUTES.LOGIN)
      router.refresh()
    } catch {
      return
    }
  }

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-14 flex-row items-center justify-between px-3 py-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Link
            href={ROUTES.DASHBOARD}
            className="inline-flex min-h-10 items-center rounded-lg group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:justify-center"
          >
            <NadiLogo
              className="text-sidebar-foreground"
              wordmarkClassName="group-data-[collapsible=icon]:sr-only"
            />
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <NavGroup label="Navigasi" items={PRIMARY_NAV} pathname={pathname} />
          <NavGroup label="Akun & Toko" items={FLOW_NAV} pathname={pathname} />
        </SidebarContent>
        <DashboardSidebarFooter
          userName={meQuery.data?.user.name}
          workspaceName={workspaceName}
          signingOut={signOutMutation.isPending}
          onSignOut={() => void handleSignOut()}
        />
        <SidebarRail />
      </Sidebar>
      <SidebarInset className={cn(isFullWorkspace && 'h-dvh min-h-0 overflow-hidden')}>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger />
            <span className="truncate font-heading text-sm font-semibold text-foreground">
              {workspaceName ?? pageTitle}
            </span>
          </div>
          <Link
            href={ROUTES.ONBOARDING}
            className="shrink-0 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Tambah toko
          </Link>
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
