import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T08:00:00Z'))
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Play binary choice' }).click()
})
test('quick game, undo across rounds, explicit vendor and meal details', async ({ page: p }) => {
  const click = (name: string) => p.getByRole('button', { name, exact: true }).click()
  await p.locator('.duel-modes button').first().click()
  await click('Start game')
  const cards = p.locator('.duel-card')
  const titles = cards.locator('strong')
  const a = await titles.first().innerText()
  await cards.first().press('Enter')
  const secondPair = await titles.allInnerTexts()
  await cards.first().click()
  await expect(titles).toHaveText([a, secondPair[0]])
  await click('Undo last choice')
  await expect(titles).toHaveText(secondPair)
  await cards.last().click()
  await expect(titles).toHaveText([a, secondPair[1]])
  await cards.first().click()
  await expect(p.locator('.duel-result h2')).toHaveText(a)
  const vendor = p.locator('.duel-result select')
  if (await vendor.count()) {
    await expect(vendor).toHaveValue('')
    await vendor.selectOption({ index: 1 })
  }
  await click('View meal details')
  await click('Back')
  await click('Choose this option')
  await expect(p.getByRole('heading', { name: 'Meal chosen!' })).toBeVisible()
})
test('reject and restore a pair, check phone width and accessibility, play every round', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 800 })
  const click = (name: string) => p.getByRole('button', { name, exact: true }).click()
  await click('Start game')
  const cards = p.locator('.duel-card')
  const pair = await cards.allInnerTexts()
  await click('Neither appeals to me')
  await expect(p.locator('.duel-stage')).toContainText('2 of 14')
  await click('Undo last choice')
  expect(await cards.allInnerTexts()).toEqual(pair)
  const issues = (
    await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  ).violations
  expect(issues.map((v) => [v.id, v.nodes[0].target])).toEqual([])
  for (let i = 1; i <= 15; i++) {
    await expect(p.locator('.duel-stage')).toContainText('Choice ' + i + ' of 15')
    expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(360)
    await cards.last().click()
  }
  await click('Play again')
  await expect(p.locator('.duel-stage')).toContainText('Choice 1 of 15')
  await click('Cancel')
  await expect(p.locator('.hero')).toBeVisible()
})
test('one and zero eligible meals, preferences persist', async ({ page: p }) => {
  const click = (name: string) => p.getByRole('button', { name, exact: true }).click()
  await click('Adjust preferences')
  await p
    .getByRole('group', { name: /Only show/ })
    .getByText('Soups')
    .click()
  await click('Vegetarian')
  await click('Apply preferences')
  await click('Review meal')
  await expect(p.locator('.duel-card')).toHaveCount(1)
  await click('Adjust preferences')
  await click('Custom')
  await p.getByLabel('Custom amount in AMD').fill('1')
  await click('Apply preferences')
  await expect(p.getByText(/No dishes match/)).toBeVisible()
  await expect(p.locator('.duel-card')).toHaveCount(0)
  await expect(p.locator('.summary')).toContainText('Vegetarian')
})
