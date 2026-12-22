import { ThemeToggle } from '@/components/layout/theme-toggle'
import { HealthStatusCard } from '@/features/health'

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="type-display">Nadi Web</h1>
          <p className="type-body prose-measure text-muted-foreground">
            Fondasi aplikasi Next.js dan Hono di atas Cloudflare Workers, D1, KV, dan Vercel AI SDK.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <section aria-label="Status infrastruktur">
        <HealthStatusCard />
      </section>
    </main>
  )
}
