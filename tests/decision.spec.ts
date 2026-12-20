import { test, expect } from '@playwright/test'
test('direct offer actions and ranked results preserve context', async ({ page: p }) => {
  await p.goto('/')
  await p.waitForLoadState('networkidle')
  const click = (name: string) => p.getByRole('button', { name, exact: true }).first().click()
  await click('Help me decide')
  await click('Lunch')
  await click('Continue')
  await click('Continue')
  await click('Find my meals')
  await expect(p.locator('.ranked .badge')).toHaveText(['#1 · Best match', '#2', '#3'])
  const top = p.locator('.ranked').first()
  await expect(top.getByRole('link', { name: 'Get directions' })).toHaveAttribute(
    'href',
    /travelmode=walking/
  )
  await top.getByRole('checkbox').check()
  await click('View details')
  await expect(p.getByRole('dialog')).toContainText('Ingredients')
  await p.keyboard.press('Escape')
  await expect(top.getByRole('checkbox')).toBeChecked()
  await click('Play binary choice')
  await click('Cancel')
  await expect(top.getByRole('checkbox')).toBeChecked()
  await click('Adjust preferences')
  await expect(p.getByRole('button', { name: 'Lunch', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
})
test('dessert quick pick, direct reservation and unranked Explore', async ({ page: p }) => {
  await p.goto('/')
  await p.waitForLoadState('networkidle')
  const click = (name: string) => p.getByRole('button', { name, exact: true }).first().click()
  await p.locator('.quick-filter summary').click()
  await click('Dessert')
  await click('Choose for me')
  await expect(p.locator('.meal img')).toHaveAttribute('src', /1[34]\.webp/)
  await click('Explore')
  await click('Dinner')
  await expect(p.locator('.meal').first()).toBeVisible()
  await expect(p.locator('.ranked')).toHaveCount(0)
  await click('Reserve a table')
  await expect(p.getByRole('heading', { name: 'Access your account' })).toBeVisible()
  await click('Customer')
  await expect(p.getByLabel('Guests')).toBeVisible()
})
