import { chromium } from 'playwright'

const baseUrl = process.env.QA_URL || 'http://127.0.0.1:5173/'

const results = []
const issues = []

function record(name, status, detail = '') {
  results.push({ name, status, detail })
}

async function clickRole(page, role, name, opts = {}) {
  const locator = page.getByRole(role, { name, exact: opts.exact ?? false }).first()
  await locator.click({ timeout: opts.timeout ?? 4000 })
}

async function auditViewport(browser, viewport, label) {
  const context = await browser.newContext({
    viewport,
    permissions: [],
    colorScheme: 'light',
  })
  const page = await context.newPage()
  const consoleErrors = []
  const pageErrors = []
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) {
      consoleErrors.push(`${msg.type()}: ${msg.text()}`)
    }
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))

  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 })
  await page.screenshot({ path: `scripts/qa-${label}-home.png`, fullPage: true })
  await page.getByText('Daily Dhikr Journey').waitFor({ timeout: 10000 })
  const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
  if (homeOverflow) throw new Error(`${label}: horizontal overflow on Home`)
  record(`${label}: home loads`, 'pass')

  await clickRole(page, 'button', 'Counter')
  await page.screenshot({ path: `scripts/qa-${label}-counter.png`, fullPage: true })
  await page.getByText('Session').first().waitFor({ timeout: 5000 })
  record(`${label}: counter tab opens`, 'pass')

  await page.getByRole('button', { name: 'Increment' }).click()
  await page.getByRole('button', { name: 'Tap to count' }).getByText('1', { exact: true }).waitFor({ timeout: 5000 })
  record(`${label}: counter increments`, 'pass')

  await clickRole(page, 'button', 'Library', { exact: true })
  await page.getByRole('button', { name: 'Library', exact: true }).getAttribute('aria-current').then((value) => {
    if (value !== 'page') throw new Error('Library navigation did not become active')
  })
  await page.screenshot({ path: `scripts/qa-${label}-library.png`, fullPage: true })
  await page.getByText('Search').first().waitFor({ timeout: 7000 }).catch(() => {})
  record(`${label}: library tab opens`, 'pass')

  const searchBox = page.getByPlaceholder(/search/i).first()
  if (await searchBox.count()) {
    await searchBox.fill('Allah')
    await page.waitForTimeout(300)
    record(`${label}: library search accepts input`, 'pass')
    await searchBox.fill('')
  } else {
    record(`${label}: library search visible`, 'warn', 'No accessible placeholder found')
  }

  await page.getByRole('button', { name: 'Continue' }).click()
  await page.locator('.reader-overlay').getByRole('heading', { name: 'Morning Adhkar Set' }).waitFor()
  await page.waitForTimeout(350)
  await page.screenshot({ path: `scripts/qa-${label}-morning-reader.png`, fullPage: true })
  await page.getByRole('button', { name: 'Complete & next' }).click()
  await page.locator('.reader-overlay').getByRole('heading', { name: 'Sayyidul Istighfar (Morning)' }).waitFor()
  const footerVisible = await page.getByRole('button', { name: 'Complete & next' }).isVisible()
  if (!footerVisible) throw new Error(`${label}: reader next action is hidden`)
  record(`${label}: morning routine advances to next zikr`, 'pass')
  await page.getByRole('button', { name: 'Complete & next' }).click()
  await page.locator('.reader-overlay').getByRole('heading', { name: 'Ayat al-Kursi (Morning)' }).waitFor()
  await page.getByRole('button', { name: 'Complete & next' }).click()
  await page.getByRole('button', { name: 'Next morning zikr' }).first().waitFor()
  await page.waitForTimeout(300)
  const counterScroll = await page.locator('.san-shell').evaluate((element) => element.scrollTop)
  if (counterScroll > 2) throw new Error(`${label}: counter retained previous tab scroll position (${counterScroll})`)
  await page.screenshot({ path: `scripts/qa-${label}-morning-counter.png`, fullPage: true })
  record(`${label}: morning routine reaches counter zikr`, 'pass')
  await clickRole(page, 'button', 'Library', { exact: true })

  await clickRole(page, 'button', 'History', { exact: true })
  if (await page.getByRole('button', { name: 'History', exact: true }).getAttribute('aria-current') !== 'page') {
    throw new Error('History navigation did not become active')
  }
  await page.screenshot({ path: `scripts/qa-${label}-history.png`, fullPage: true })
  record(`${label}: history tab opens`, 'pass')

  await clickRole(page, 'button', 'Settings', { exact: true })
  if (await page.getByRole('button', { name: 'Settings', exact: true }).getAttribute('aria-current') !== 'page') {
    throw new Error('Settings navigation did not become active')
  }
  await page.screenshot({ path: `scripts/qa-${label}-settings.png`, fullPage: true })
  record(`${label}: settings tab opens`, 'pass')

  for (const theme of ['Dark', 'Emerald', 'Gold', 'Light']) {
    const themeButton = page.getByRole('button', { name: new RegExp(theme, 'i') }).first()
    if (await themeButton.count()) {
      await themeButton.click()
      await page.waitForTimeout(150)
      record(`${label}: ${theme} theme button`, 'pass')
    }
  }

  await page.getByRole('button', { name: 'Open Awqat and Qibla' }).click()
  await page.getByRole('heading', { name: /location/i }).waitFor({ timeout: 5000 })
  await page.screenshot({ path: `scripts/qa-${label}-qibla.png`, fullPage: true })
  const qiblaOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
  if (qiblaOverflow) throw new Error(`${label}: horizontal overflow on Qibla`)
  record(`${label}: qibla opens without horizontal overflow`, 'pass')

  if (pageErrors.length) issues.push({ label, type: 'pageerror', items: pageErrors })
  const meaningfulConsole = consoleErrors.filter((line) => !line.includes('favicon'))
  if (meaningfulConsole.length) issues.push({ label, type: 'console', items: meaningfulConsole })

  await context.close()
}

const browser = await chromium.launch({ headless: true })
await auditViewport(browser, { width: 390, height: 844 }, 'mobile')
await auditViewport(browser, { width: 1280, height: 900 }, 'desktop')
await browser.close()

console.log(JSON.stringify({ results, issues }, null, 2))
