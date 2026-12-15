import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
const cached =
  process.env.HOME +
  '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell'
const b = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined })
try {
  const page = await b.newPage({ viewport: { width: 1366, height: 900 } })
  page.on('pageerror', (e) => console.log('page error', e.message.slice(0, 180)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 190))
  })
  const url = process.argv[2] || 'http://127.0.0.1:3000'
  await page.addInitScript(() => {
    window.vitals = { lcp: null, shifts: 0 }
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.vitals.lcp = e.startTime
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.vitals.shifts += e.value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
  console.log((await page.locator('body').innerText()).slice(0, 240))
  console.log('One load', await page.evaluate(() => window.vitals))
  for (const w of [1366, 390, 320]) {
    await page.setViewportSize({ width: w, height: 900 })
    await page.screenshot({ path: 'build/screen-' + w + '.png' })
    console.log(w, await page.evaluate(() => document.body.scrollWidth))
  }
  await page.getByRole('button', { name: 'Choose for me', exact: true }).click()
  await page.getByRole('heading', { name: 'Your quick pick' }).waitFor({ timeout: 12000 })
  console.log((await page.locator('main').innerText()).slice(0, 300))
  await page.getByRole('button', { name: 'Choose this option' }).click()
  await page.getByRole('heading', { name: 'Meal chosen!' }).waitFor({ timeout: 12000 })
  await page.getByRole('button', { name: 'Reserve a table' }).click()
  if (!process.argv[2]) process.exitCode = 0
  else await page.getByLabel('Email', { exact: true }).waitFor({ timeout: 5000 })
  if (process.argv[2] && (await page.getByText('Local demonstration accounts').count()))
    throw Error('Unexpected test authentication')
  console.log('Confirmed hosted sign-in gate')
} finally {
  await b.close()
}
