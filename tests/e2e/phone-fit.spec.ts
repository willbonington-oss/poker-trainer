import { expect, test } from '@playwright/test'

// iPhone 13 in Safari with the toolbars showing: 390 x 664 of visible page.
test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

test('the table and your controls fit on a phone without scrolling', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Play/ }).click()
  await expect(page.getByRole('button', { name: 'Fold' })).toBeVisible({ timeout: 30000 })

  const fit = await page.evaluate(() => {
    const bottomOf = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().bottom
    return {
      scroll: document.documentElement.scrollHeight - window.innerHeight,
      actions: bottomOf('.action-row'),
      felt: bottomOf('.felt-wrap'),
      height: window.innerHeight,
    }
  })
  expect(fit.scroll).toBeLessThanOrEqual(1)
  expect(fit.actions).toBeLessThanOrEqual(fit.height)
  expect(fit.felt).toBeLessThan(fit.height)
  // and the table grows to use the space, so nothing is left empty at the bottom
  expect(fit.actions).toBeGreaterThan(fit.height - 70)
})
