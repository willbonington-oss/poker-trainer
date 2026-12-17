import { expect, test } from '@playwright/test'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Play/ })).toBeVisible()
  // wait for the service worker to take control and finish caching the app
  await page.waitForFunction(
    async () => {
      const reg = await navigator.serviceWorker?.getRegistration()
      if (reg?.active?.state !== 'activated' || !navigator.serviceWorker.controller) return false
      const hit = await caches.match('index.html', { ignoreSearch: true })
      return !!hit
    },
    null,
    { timeout: 20000, polling: 250 },
  )
  // Give the new worker a moment to settle after taking control (Chromium timing).
  await page.waitForTimeout(3000)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Play/ })).toBeVisible()
  await page.getByRole('button', { name: /^Play/ }).click()
  await page.getByRole('button', { name: /sit down/i }).click()
  await expect(page.getByTestId('hero-cards')).toBeVisible()
})

test('has an install manifest', async ({ page }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const res = await page.request.get(href!)
  const m = await res.json()
  expect(m.name).toBe('Poker Trainer')
  expect(m.display).toBe('standalone')
})
