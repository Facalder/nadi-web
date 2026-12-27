import openNextWorker from './.open-next/worker.js'
import { createScheduledHandler } from './src/worker/scheduled'

export * from './.open-next/worker.js'

const worker = {
  fetch: openNextWorker.fetch,
  scheduled: createScheduledHandler(openNextWorker.fetch)
}

export default worker
