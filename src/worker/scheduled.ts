type CronEnv = {
  CRON_SECRET?: string
  BETTER_AUTH_URL?: string
}

const CRON_PATH = '/api/v1/internal/cron'

export function createScheduledHandler<Env extends CronEnv, Context>(
  fetcher: (request: Request, env: Env, context: Context) => Response | Promise<Response>
) {
  return async (controller: { cron: string }, env: Env, context: Context): Promise<void> => {
    if (!env.CRON_SECRET) {
      throw new Error('CRON_SECRET belum diisi, jadwal otomatis tidak dijalankan')
    }
    const url = new URL(CRON_PATH, env.BETTER_AUTH_URL || 'http://localhost')
    const response = await fetcher(
      new Request(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${env.CRON_SECRET}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({ cron: controller.cron })
      }),
      env,
      context
    )
    if (!response.ok) {
      throw new Error(`Jadwal ${controller.cron} gagal (${response.status})`)
    }
  }
}
