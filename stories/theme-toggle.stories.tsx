import { ThemeProvider } from 'next-themes'
import { ThemeToggle } from '@/components/layout/theme-toggle'

export const PengalihTema = () => {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <div className="mx-auto flex max-w-sm items-center justify-between rounded-2xl border border-border bg-card p-4">
        <span className="type-label">Mode Tampilan</span>
        <ThemeToggle />
      </div>
    </ThemeProvider>
  )
}
