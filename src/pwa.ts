/** How often to look for a new version while the app stays open. */
export const UPDATE_EVERY_MS = 60 * 60 * 1000

/**
 * iPhone keeps home screen apps paused rather than restarting them, so a check
 * on start-up alone can miss updates for days. Check again whenever the app comes
 * back to the screen, and every hour while it is open. Returns a function that stops checking.
 */
export function watchForUpdates(reg: ServiceWorkerRegistration): () => void {
  const check = () => {
    reg.update().catch(() => {
      // No internet: try again next time.
    })
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') check()
  }
  document.addEventListener('visibilitychange', onVisible)
  const timer = setInterval(check, UPDATE_EVERY_MS)
  return () => {
    document.removeEventListener('visibilitychange', onVisible)
    clearInterval(timer)
  }
}
