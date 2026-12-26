self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

function resolveSafeUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.startsWith('/') || rawUrl.startsWith('//')) {
    return '/dashboard'
  }
  try {
    const parsed = new URL(rawUrl, self.location.origin)
    if (parsed.origin !== self.location.origin) return '/dashboard'
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return '/dashboard'
  }
}

self.addEventListener('push', (event) => {
  if (!event.data) return
  let payload = {}
  try {
    payload = event.data.json()
  } catch {
    payload = { title: 'Nadi Web', body: event.data.text() }
  }
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Nadi Web'
  const body = typeof payload.body === 'string' ? payload.body : ''
  const actionUrl = resolveSafeUrl(payload.actionUrl)
  const tag = typeof payload.tag === 'string' ? payload.tag : undefined

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/nadipos-logo-mark.png',
      badge: '/nadipos-logo-mark.png',
      tag,
      data: { actionUrl }
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = resolveSafeUrl(event.notification.data?.actionUrl)
  const absoluteTarget = new URL(targetUrl, self.location.origin).toString()

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          if ('navigate' in client) {
            return client.navigate(absoluteTarget).then(() => client.focus())
          }
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(absoluteTarget)
      }
      return undefined
    })
  )
})
