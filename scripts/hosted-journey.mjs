import { chromium, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { existsSync } from 'node:fs'
const cached =
  process.env.HOME +
  '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined })
const url = process.argv[2]
const click = (page, name) =>
  page.getByRole('button', { name, exact: true }).first().click({ timeout: 7500 })
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url, { waitUntil: 'networkidle' })
  await click(page, 'Help me decide')
  await click(page, 'I don’t know')
  await click(page, '3,500')
  await click(page, 'Continue')
  await click(page, 'Vegetarian')
  await click(page, 'Find my meals')
  await expect(page.locator('.meal')).toHaveCount(3)
  const violations = (
    await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  ).violations
  console.log(
    'Live results axe',
    violations.map((v) => v.id)
  )
  expect(violations).toHaveLength(0)
  await click(page, 'Not for me')
  await click(page, 'I want something different')
  await click(page, 'Replace meal')
  await expect(page.locator('dialog')).toHaveCount(0)
  await click(page, 'Mark as chosen')
  await expect(page.getByRole('heading', { name: 'Meal chosen!' })).toBeVisible()
  console.log('Hosted guided choice and replacement passed')
  await click(page, 'Close')
  await click(page, 'Home')
  await click(page, 'Start a group')
  await click(page, 'Create group')
  const link = await page.getByLabel('Private invitation').inputValue({ timeout: 8500 })
  const friend = await browser.newPage()
  await friend.goto(link)
  await click(friend, 'Vegan')
  await click(friend, 'Submit preferences')
  await expect(friend.getByText(/Waiting for the rest/)).toBeVisible()
  await click(page, 'Submit preferences')
  await click(page, 'Vote')
  await expect(page.getByText(/1 votes/)).toBeVisible()
  page.on('dialog', (d) => d.accept())
  await click(page, 'Finalize choice')
  await expect(page.getByRole('heading', { name: 'Group choice' })).toBeVisible()
  await click(friend, 'Refresh group')
  await expect(friend.getByRole('heading', { name: 'Group choice' })).toBeVisible()
  expect(errors).toEqual([])
  console.log('Live two-browser group passed')
} finally {
  await browser.close()
}
