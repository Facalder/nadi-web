'use client'

import { Card } from '@/components/ui/card'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { EnvelopeSimpleIcon, GearSixIcon, SignOutIcon } from '@phosphor-icons/react'
import {
  useDashboardRoleSlug,
  useDashboardRoutes
} from '@/components/layout/dashboard-route-context'
import { THEME_OPTIONS } from '@/components/layout/theme-options'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SidebarFooter } from '@/components/ui/sidebar'
import { useSignOutMutation } from '@/features/auth'
import { getInitials } from '@/shared/format'
import { ROUTES } from '@/shared/routes'

const emptySubscribe = () => () => {}

function ThemeSubMenu({
  activeTheme,
  onSelect
}: {
  activeTheme: string
  onSelect: (theme: string) => void
}) {
  const active = THEME_OPTIONS.find((option) => option.value === activeTheme) ?? THEME_OPTIONS[2]
  const ActiveIcon = active.icon
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <ActiveIcon aria-hidden="true" />
        <span>Tampilan: {active.label}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuRadioGroup
            value={activeTheme}
            onValueChange={(next) => onSelect(String(next))}
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon
              return (
                <DropdownMenuRadioItem key={option.value} value={option.value}>
                  <Icon aria-hidden="true" />
                  <span>{option.label}</span>
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

function SupportContactDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hubungi bantuan</DialogTitle>
          <DialogDescription>
            Jika ada kendala di kasir, stok, atau akun karyawan, sampaikan nama tokomu dan waktu
            kejadiannya agar mudah ditelusuri.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Card className="block gap-0 p-4 text-sm leading-relaxed text-foreground">
            <p className="font-medium">Hal yang membantu saat melapor:</p>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
              <li>Nama toko dan nama pengguna yang sedang dipakai</li>
              <li>Nama halaman atau tombol yang mengalami masalah</li>
              <li>Pesan yang muncul di layar serta perkiraan waktu kejadian</li>
            </ul>
          </Card>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

export function SidebarAccountMenu({
  userName,
  userEmail,
  roleName
}: {
  userName: string
  userEmail: string
  roleName: string | null
}) {
  const router = useRouter()
  const roleSlug = useDashboardRoleSlug()
  const routes = useDashboardRoutes()
  const { theme, setTheme } = useTheme()
  const signOutMutation = useSignOutMutation()
  const [contactOpen, setContactOpen] = useState(false)
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const activeTheme = mounted ? (theme ?? 'system') : 'light'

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
    <>
      <SidebarFooter className="border-t border-sidebar-border p-2 group-data-[collapsible=icon]:items-center">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Menu akun dan tampilan"
            className="flex min-h-12 w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-150 ease-[var(--ease-spring)] hover:bg-sidebar-accent active:scale-[0.98] active:duration-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
          >
            <Avatar className="size-9 shrink-0">
              <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                {getInitials(userName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-semibold text-sidebar-foreground">{userName}</p>
              <p className="truncate text-xs text-muted-foreground">{roleName ?? userEmail}</p>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
                <span className="truncate text-sm font-semibold text-foreground">{userName}</span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {userEmail}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <ThemeSubMenu activeTheme={activeTheme} onSelect={setTheme} />
              {roleSlug && (
                <DropdownMenuItem
                  render={<Link href={routes.SETTINGS_ACCOUNT} />}
                  className="min-h-9"
                >
                  <GearSixIcon aria-hidden="true" />
                  <span>Pengaturan akun</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setContactOpen(true)}>
                <EnvelopeSimpleIcon aria-hidden="true" />
                <span>Hubungi bantuan</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                disabled={signOutMutation.isPending}
                onClick={() => void handleSignOut()}
                className="min-h-9"
              >
                <SignOutIcon aria-hidden="true" />
                <span>{signOutMutation.isPending ? 'Keluar…' : 'Keluar'}</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
      <SupportContactDialog open={contactOpen} onOpenChange={setContactOpen} />
    </>
  )
}
