const EXIT_MS = 150

export async function leaveThen(element: Element | null, action: () => void): Promise<void> {
  if (element && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const exit = element.animate([{ opacity: 0, translate: '16px 0' }], {
      duration: EXIT_MS,
      easing: 'ease-in'
    })
    await Promise.race([
      exit.finished.catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, EXIT_MS * 2))
    ])
  }
  action()
}
