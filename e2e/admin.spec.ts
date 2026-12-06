import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { cspProblems, fakeSupabase, newServer, OTHER, signedIn } from './fake'

const admin = () => newServer({ role: 'admin' })

test('admin: list, stats, switch off, edit and preview', async ({ page }) => {
  const problems = cspProblems(page)
  const server = await fakeSupabase(page, admin())
  await signedIn(page)
  await page.goto('/settings')
  await page.getByRole('link', { name: 'Ads (admin)' }).click()
  await expect(page.getByRole('link', { name: /Sunny Juice/ })).toBeVisible()

  await page.getByRole('link', { name: /Sunny Juice/ }).click()
  await expect(page.getByText('Catchy music')).toBeVisible()
  await expect(page.getByText('Started 0 · completed 0 · abandoned 0 · completion 0%')).toBeVisible()
  await page.getByRole('switch', { name: 'Active' }).click()
  await expect.poll(() => server.ads.find((a) => a.id === 'ad-1')!.is_active).toBe(false)

  await page.getByRole('link', { name: 'Edit ad' }).click()
  await expect(page.getByLabel('Title')).toHaveValue('Sunny Juice')
  await page.getByLabel('Title').fill('Sunny Juice 2')
  await page.getByLabel('Rewarded ratings limit').fill('500')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Sunny Juice 2' })).toBeVisible()
  expect(server.ads.find((a) => a.id === 'ad-1')).toMatchObject({ title: 'Sunny Juice 2', max_rewarded_ratings: 500, description: null, is_active: false })

  await page.getByRole('link', { name: 'Preview' }).click()
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0)
  expect(problems).toEqual([])
})

test('admin: the website is checked, completed with https and saved; the stats count visitors', async ({ page }) => {
  const server = await fakeSupabase(page, admin())
  await signedIn(page)
  await page.goto('/admin/ads/ad-2/edit')
  const website = page.getByLabel('Website (optional)')
  const save = page.getByRole('button', { name: 'Save' })
  await expect(website).toHaveValue('')

  for (const bad of ['javascript:alert(1)', 'https://bank.example@evil.example', 'localhost']) {
    await website.fill(bad)
    await expect(page.getByText('Enter a web address such as example.com')).toBeVisible()
    await expect(save).toBeDisabled()
  }
  await website.fill('Echolite.example/Phones')
  await website.blur()
  await expect(website).toHaveValue('https://echolite.example/Phones')
  await save.click()
  await expect(page.getByText('Saved')).toBeVisible()
  expect(server.ads.find((a) => a.id === 'ad-2')!.website_url).toBe('https://echolite.example/Phones')

  await expect(page.getByText('Opened the website: 3')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Visit echolite.example' })).toBeVisible()

  // Clearing the field removes the website.
  await page.goto('/admin/ads/ad-2/edit')
  await website.fill('')
  await save.click()
  await expect(page.getByText('Saved')).toBeVisible()
  expect(server.ads.find((a) => a.id === 'ad-2')!.website_url).toBeNull()
})

test('admin: upload a new ad, saved inactive', async ({ page }) => {
  const problems = cspProblems(page)
  const server = await fakeSupabase(page, admin())
  await signedIn(page)
  await page.goto('/admin/ads/new')

  const upload = page.getByRole('button', { name: 'Upload' })
  await page.locator('input[type=file]').setInputFiles({ name: 'spot.mp4', mimeType: 'video/mp4', buffer: readFileSync('e2e/fixtures/ad.webm') })
  await expect(page.getByText(/spot\.mp4 · 0\.1 MB · 6\.0 s · 320×180/)).toBeVisible()
  await page.getByLabel('Title').fill('Fresh Bread')
  await page.getByLabel('Brand').fill('Bakery')
  await page.getByLabel('Category').selectOption('food')
  await page.getByLabel('Website (optional)').fill('bakery.example')
  await expect(upload).toBeEnabled()
  await upload.click()

  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByText('Upload finished. The ad is inactive until you switch it on.')).toBeVisible()
  await expect(page.getByRole('link', { name: /Fresh Bread/ })).toBeVisible()
  const created = server.ads[0]!
  expect(created).toMatchObject({ title: 'Fresh Bread', brand: 'Bakery', category: 'food', website_url: 'https://bakery.example', is_active: false, duration_ms: 6000, width: 320, height: 180, points_reward: 10 })
  expect(server.uploads.map((u) => [u.path, u.type])).toEqual([
    [`ad-thumbnails/${created.id}/thumb.jpg`, 'image/jpeg'],
    [`ad-videos/${created.id}/video.mp4`, 'video/mp4'],
  ])
  expect(server.uploads[1]!.bytes).toBeGreaterThan(50_000)
  expect(problems).toEqual([])
})

test('admin: a clip that breaks the rules cannot be uploaded', async ({ page }) => {
  await fakeSupabase(page, admin())
  await signedIn(page)
  await page.goto('/admin/ads/new')
  await page.locator('input[type=file]').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: readFileSync('e2e/fixtures/ad.webm') })
  await expect(page.getByText('MP4')).toBeVisible()
  await page.getByLabel('Title').fill('X')
  await page.getByLabel('Brand').fill('Y')
  await expect(page.getByRole('button', { name: 'Upload' })).toBeDisabled()

  await page.locator('input[type=file]').setInputFiles({ name: 'notes.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') })
  await expect(page.getByText('The file could not be read as a video.')).toBeVisible()
})

test('admin: reported comments', async ({ page }) => {
  const server = admin()
  server.comments.push({ id: 'c-bad', ad_id: 'ad-1', parent_id: null, user_id: OTHER, display_name: 'Troll', body: 'Spam spam', stars: null, liked: null, likes: new Set(), hidden: false, created_at: new Date().toISOString() })
  server.reports.push({ comment_id: 'c-bad', reason: 'spam', resolved: false }, { comment_id: 'c-bad', reason: 'abuse', resolved: false })
  await fakeSupabase(page, server)
  await signedIn(page)
  await page.goto('/admin/reports')

  await expect(page.getByText(/2 reports · Spam or advertising, Harassment or insults/)).toBeVisible()
  await page.getByRole('button', { name: 'Hide' }).click()
  await expect(page.getByText('Hidden from users')).toBeVisible()
  await page.getByRole('button', { name: 'Suspend author' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Suspend author' }).click()
  await expect.poll(() => server.calls.find(([n]) => n === 'admin_set_banned')?.[1]).toEqual({ p_user_id: OTHER, p_banned: true })
  await page.getByRole('button', { name: 'Dismiss reports' }).click()
  await expect(page.getByText('No open reports.')).toBeVisible()
})

test('admin: app settings are checked and saved', async ({ page }) => {
  const server = await fakeSupabase(page, admin())
  await signedIn(page)
  await page.goto('/admin/settings')

  const save = page.getByRole('button', { name: 'Save' })
  await expect(page.getByText('Minimum price for 1 h')).toBeVisible()
  await page.getByLabel('Ad after every N ratings').fill('1')
  await expect(save).toBeDisabled()
  await page.getByLabel('Ad after every N ratings').fill('3')
  await page.getByLabel('Daily rewarded ratings').fill('40')
  await page.getByLabel('Point value (USD)').fill('0,002')
  await save.click()
  await expect(page.getByText('Saved')).toBeVisible()
  expect(server.config).toMatchObject({ interstitial_every_n: 3, daily_rating_cap: 40 })
  expect(server.adminSettings).toMatchObject({ point_value_usd: 0.002 })
})
