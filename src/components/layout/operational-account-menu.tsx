'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { GearSixIcon, SignOutIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { THEME_OPTIONS } from '@/components/layout/theme-options'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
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
import { useSignOutMutation } from '@/features/auth'
import { getInitials } from '@/shared/format'
import { ROUTES } from '@/shared/routes'

const emptySubscribe = () => () => {}

export function OperationalAccountMenu({
  userName,
  userEmail,
  roleName
}: {
  userName: string
  userEmail: string
  roleName: string | null
}) {
  const router = useRouter()
  const routes = useDashboardRoutes()
  const { theme, setTheme } = useTheme()
  const signOutMutation = useSignOutMutation()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const activeTheme = mounted ? (theme ?? 'system') : 'light'
  const activeOpt = THEME_OPTIONS.find((o) => o.value === activeTheme) ?? THEME_OPTIONS[2]
  const ActiveThemeIcon = activeOpt.icon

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
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu akun operasional"
        render={
          <Button type="button" variant="outline" className="size-9 gap-2 p-0 md:w-auto md:px-2" />
        }
      >
        <Avatar className="size-6 shrink-0">
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {getInitials(userName)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate text-sm font-medium text-foreground md:inline">
          {userName}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="truncate text-sm font-semibold text-foreground">{userName}</span>
            <span className="truncate text-xs font-normal text-muted-foreground">
              {roleName ?? userEmail}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <ActiveThemeIcon weight="duotone" aria-hidden="true" />
              <span>Tampilan: {activeOpt.label}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-44">
              <DropdownMenuGroup>
                <DropdownMenuRadioGroup
                  value={activeTheme}
                  onValueChange={(next) => setTheme(String(next))}
                >
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon
                    return (
                      <DropdownMenuRadioItem key={option.value} value={option.value}>
                        <Icon weight="duotone" aria-hidden="true" />
                        <span>{option.label}</span>
                      </DropdownMenuRadioItem>
                    )
                  })}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem render={<Link href={routes.SETTINGS_ACCOUNT} />} className="min-h-9">
            <GearSixIcon weight="duotone" aria-hidden="true" />
            <span>Pengaturan akun</span>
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
            <SignOutIcon weight="duotone" aria-hidden="true" />
            <span>{signOutMutation.isPending ? 'Keluar…' : 'Keluar'}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
