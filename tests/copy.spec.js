import { test, expect } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

const original = 'https://example.org/spring/collection?source=newsletter&campaign=weekly'
const paste = async (page) => {
  const field = page.locator('#paste-target')
  await field.fill('')
  await field.press('Control+v')
  return field.inputValue()
}

test('Copy link replaces the pasted destination and matches the QR code', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const field = document.createElement('input')
    field.id = 'paste-target'
    document.body.appendChild(field)
  })
  const field = page.locator('#paste-target')
  await field.fill(original)
  await field.selectText()
  await field.press('Control+c')
  await page.getByLabel('Long URL').press('Control+v')
  await expect(page.getByLabel('Long URL')).toHaveValue(original)
  await page.getByRole('button', { name: 'Shorten link' }).click()
  const result = page.locator('.created')
  const link = await result.getByRole('link', { name: /^http/ }).getAttribute('href')
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:3419\/[0-9][a-z0-9]{5}$/)
  expect(link.length).toBeLessThan(original.length)
  await expect(result.locator('.length-result')).toContainText(original.length + ' → ' + link.length)
  await result.getByRole('button', { name: 'Copy link' }).click()
  await expect(result.getByText('Copied', { exact: true })).toBeVisible()
  expect(await paste(page)).toBe(link)
  const image = await result.getByAltText('QR code preview').getAttribute('src')
  const png = PNG.sync.read(Buffer.from(image.split(',')[1], 'base64'))
  expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height).data).toBe(link)
  const response = await page.request.get(link, { maxRedirects: 0 })
  expect(response.status()).toBe(302)
  expect(response.headers().location).toBe(original)
})

test('embedded preview with clipboard permission disabled never silently keeps the original URL', async ({
  page,
}) => {
  await page.goto('/')
  await page.setContent(
    `<input id="paste-target"><iframe width="390" height="920" src="/" sandbox="allow-forms allow-same-origin allow-scripts" allow="clipboard-write 'none'; clipboard-read 'none'"></iframe>`,
  )
  const field = page.locator('#paste-target')
  await field.fill(original)
  await field.selectText()
  await field.press('Control+c')
  const frame = page.frameLocator('iframe')
  await frame.getByLabel('Long URL').press('Control+v')
  await frame.getByRole('button', { name: 'Shorten link' }).click()
  const result = frame.locator('.created')
  const link = await result.getByRole('link', { name: /^http/ }).getAttribute('href')
  expect(link.length).toBeLessThan(original.length)
  await expect(result.locator('.length-result')).toContainText(original.length + ' → ' + link.length)
  await result.getByRole('button', { name: 'Copy link' }).click()
  await expect(result.getByText('Copied', { exact: true }).or(frame.getByRole('dialog'))).toBeVisible({
    timeout: 3500,
  })
  if (await frame.getByRole('dialog').isVisible()) {
    await expect(frame.getByRole('textbox', { name: 'Short link' })).toHaveValue(link)
    await page.keyboard.press('Control+c')
  }
  expect(await paste(page)).toBe(link)
})

test('manual copy selects the entire short link when both browser copy methods are unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    Object.defineProperty(document, 'execCommand', { value: undefined })
  })
  await page.setViewportSize({ width: 360, height: 840 })
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Manual copy')
  await page.getByLabel('Email address').fill('manual-copy@example.org')
  await page.getByLabel('Password', { exact: true }).fill('test-manual-copy-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('link', { name: 'New link' }).click()
  await page.getByLabel('Destination URL').fill(original)
  const alias = 'manual-copy-check'
  await page.getByLabel(/Custom alias/).fill(alias)
  await page.getByRole('button', { name: 'Shorten link' }).click()
  const link = new URL('/r/' + alias, page.url()).href
  await page.getByRole('button', { name: 'Copy link' }).click()
  const modal = page.getByRole('dialog')
  const selected = modal.getByRole('textbox', { name: 'Short link' })
  await expect(selected).toHaveValue(link)
  await expect(selected).toBeFocused()
  expect(await selected.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(link)
  await page.keyboard.press('Control+c')
  await modal.getByRole('button', { name: 'Done' }).click()
  await page.goto('/links')
  await page.getByLabel('Search links').press('Control+v')
  await expect(page.getByLabel('Search links')).toHaveValue(link)
})
