import openNextWorker from './.open-next/worker.js'
import { buildWorkerFallbackResponse } from './src/worker/fallback-response'
import { createScheduledHandler } from './src/worker/scheduled'

export * from './.open-next/worker.js'

async function safeFetch(request, env, context) {
  try {
    return await openNextWorker.fetch(request, env, context)
  } catch {
    const referenceId = request.headers.get('cf-ray') || crypto.randomUUID().slice(0, 12)
    return buildWorkerFallbackResponse(request, referenceId)
  }
}

const worker = {
  fetch: safeFetch,
  scheduled: createScheduledHandler(safeFetch)
}

export default worker
