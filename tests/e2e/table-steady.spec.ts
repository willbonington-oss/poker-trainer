import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

test('the table stays the same size and shape through a hand', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Play/ }).click()
  await page.getByRole('button', { name: /sit down/i }).click()
  const fold = page.getByRole('button', { name: 'Fold' })
  const next = page.getByRole('button', { name: 'Next hand' })
  for (let k = 0; k < 10 && !(await fold.isVisible()); k++) {
    await expect(fold.or(next)).toBeVisible({ timeout: 30000 })
    if (await next.isVisible()) await next.click()
  }
  const size = () => page.locator('.felt-wrap').evaluate((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` })

  const start = await size()
  await page.locator('.tray-chip').last().click() // the biggest chip: too big, so the coach adds advice
  await expect(page.getByTestId('chip-tray')).toHaveAttribute('data-verdict', /big/)
  expect(await size()).toBe(start)
  await fold.click() // now just watching
  expect(await size()).toBe(start)
  await page.getByRole('button', { name: /skip/i }).click().catch(() => {})
  await expect(next).toBeVisible({ timeout: 30000 }) // hand review is showing
  expect(await size()).toBe(start)
})
