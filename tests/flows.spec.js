import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
test.beforeEach(async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.errors = errors
})
test.afterEach(async ({ page }) => {
  expect(page.errors).toEqual([])
})
for (const width of [360, 768, 1440]) {
  test('responsive creation and management ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const fit = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Make every')
    await page.evaluate(() => document.fonts.ready)
    await fit()
    await page.screenshot({ path: 'test-results/home-' + width + '.png', fullPage: true })
    await page.getByLabel('Long URL').fill('https://example.org/products/full-catalogue?campaign=launch')
    await page.getByRole('button', { name: 'Shorten link' }).click()
    await expect(page.getByLabel('Copy link').first()).toBeVisible()
    await page.getByRole('link', { name: 'Get started', exact: true }).click()
    await page.getByLabel('Full name').fill('Test User')
    await page.getByLabel('Email address').fill('test' + width + '@example.org')
    await page.getByLabel('Password', { exact: true }).fill('lynvo-test-user-password')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await page.getByRole('link', { name: 'New link' }).click()
    await page
      .getByLabel('Destination URL')
      .fill('https://example.org/products/full-catalogue?campaign=launch')
    await page.getByLabel(/Custom alias/).fill('test' + width)
    await page.getByRole('button', { name: 'Shorten link' }).click()
    await expect(page.getByText('Link created')).toBeVisible()
    await page.getByText('Create QR code').click()
    await expect(page.getByAltText('Generated QR code')).toBeVisible()
    await fit()
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Download PNG').click(),
    ])
    expect(file.suggestedFilename()).toBe('lynvo-qr.png')
    const png = PNG.sync.read(await readFile(await file.path()))
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height).data).toBe(
      'http://127.0.0.1:3419/r/test' + width,
    )
    const redirect = await page.request.get('/r/test' + width, { maxRedirects: 0 })
    expect(redirect.status()).toBe(302)
    expect(redirect.headers().location).toBe(
      'https://example.org/products/full-catalogue?campaign=launch',
    )
    await page.goto('/links')
    await page.getByLabel('Pause', { exact: true }).click()
    await expect(page.locator('.status')).toHaveText('paused')
    await fit()
    await page.getByLabel('Dark theme', { exact: true }).click()
    await page.goto('/dashboard')
    await expect(page.locator('.chart')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await fit()
    await page.screenshot({ path: 'test-results/dashboard-' + width + '.png', fullPage: true })
  })
}
test('navigation, alias sign-in, analytics, editing, deletion and empty states', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Main menu' }).click()
  await page.locator('header').getByText('How it works').click()
  await expect(page).toHaveURL(/#how/)
  await page.locator('.direct').click()
  await page.getByLabel('Long URL').fill('example.org/hello/long-path?session=launch-2026')
  await page.getByRole('button', { name: /Custom alias/ }).click()
  await page.locator('input[aria-label="Custom alias"]').fill('custom-demo')
  await page.getByText('Log in to customize').click()
  await page.getByText('Sign up', { exact: true }).click()
  await page.getByLabel('Full name').fill('Demo user')
  await page.getByLabel('Email address').fill('demo@example.org')
  await page.getByLabel('Password', { exact: true }).fill('another-test-password')
  await page.getByLabel('Show password').click()
  await expect(page.locator('#password')).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.locator('input[aria-label="Custom alias"]')).toHaveValue('custom-demo')
  await page.getByRole('button', { name: 'Shorten link' }).click()
  await expect(page.locator('.latest')).toContainText('0 clicks')
  await page.request.get('/r/custom-demo', { maxRedirects: 0 })
  await page.getByLabel('Refresh clicks').click()
  await expect(page.locator('.latest')).toContainText('1 click')
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto('/dashboard')
  await page.getByLabel('Collapse sidebar').click()
  await page.getByLabel('Expand sidebar').click()
  await page.getByRole('link', { name: 'My links', exact: true }).click()
  await page.getByLabel('Edit link').click()
  await page.getByLabel('Destination URL').fill('https://example.org/new')
  await page.getByText('Save changes').click()
  await expect(page.locator('.record')).toContainText('example.org/new')
  await page.getByLabel('Link analytics').click()
  await expect(page.locator('.chart')).toContainText('1 click')
  await page.goto('/links')
  await page.getByLabel('Delete', { exact: true }).click()
  await page.getByRole('button', { name: 'Delete link' }).click()
  await expect(page.getByText('No links yet')).toBeVisible()
  await page.goto('/r/custom-demo')
  await expect(page).toHaveURL(/\/invalid$/)
  for (const path of [
    'privacy',
    'terms',
    'expired',
    'not-found',
    'settings',
    'qr',
    'analytics',
    'admin',
  ]) {
    await page.goto('/' + path)
    await expect(page.locator('h1').first()).toBeVisible()
  }
})
