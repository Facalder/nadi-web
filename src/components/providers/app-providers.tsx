'use client'

import { IconContext } from '@phosphor-icons/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { useState, type ReactNode } from 'react'
import { PlatformRuntimeGuard } from '@/components/layout/platform-runtime-banner'
import { Toaster } from '@/components/ui/toast'
import { TooltipProvider } from '@/components/ui/tooltip'
import { makeQueryClient } from '@/lib/query-client'

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => makeQueryClient())

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <IconContext.Provider value={{ weight: 'duotone', size: 16 }}>
        <QueryClientProvider client={queryClient}>
          <Toaster>
            <TooltipProvider>
              {children}
              <PlatformRuntimeGuard />
            </TooltipProvider>
          </Toaster>
        </QueryClientProvider>
      </IconContext.Provider>
    </ThemeProvider>
  )
}
