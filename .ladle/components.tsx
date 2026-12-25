import { IconContext } from '@phosphor-icons/react'
import { useEffect, type ReactNode } from 'react'
import { Toaster } from '@/components/ui/sonner'
import '../src/app/css/globals.css'

type LadleGlobalProviderProps = {
  children: ReactNode
  globalState: {
    theme?: string
  }
}

export const Provider = ({ children, globalState }: LadleGlobalProviderProps) => {
  useEffect(() => {
    const root = document.documentElement
    if (globalState.theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [globalState.theme])

  return (
    <IconContext.Provider value={{ weight: 'duotone', size: 18 }}>
      <div className="min-h-screen bg-background p-6 font-sans text-foreground">{children}</div>
      <Toaster position="bottom-right" closeButton />
    </IconContext.Provider>
  )
}
