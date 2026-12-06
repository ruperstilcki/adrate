import { expect, test, type Page } from '@playwright/test'
import { cspProblems, fakeSupabase, newServer, OTHER, signedIn, SUPABASE, VIDEO_MS } from './fake'

test('signed out: only the sign-in screen, and Google goes through PKCE', async ({ page }) => {
  const problems = cspProblems(page)
  let authorize: URL | null = null
  await page.route(`${SUPABASE}/auth/v1/authorize**`, (route) => {
    authorize = new URL(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', body: 'ok' })
  })

  await page.goto('/history')
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sign in with Google' }).click()

  await expect.poll(() => authorize?.searchParams.get('provider')).toBe('google')
  expect(authorize!.searchParams.get('code_challenge')).toBeTruthy()
  expect(authorize!.searchParams.get('redirect_to')).toBe('http://localhost:4173/')
  expect(problems).toEqual([])
})

test('a failed Google redirect shows an error on the sign-in screen', async ({ page }) => {
  await page.goto('/?error=access_denied&error_description=Denied')
  await expect(page.getByText('Sign-in failed. Please try again.')).toBeVisible()
  await expect(page).toHaveURL('http://localhost:4173/')
})

test('a new user accepts the terms before the app opens', async ({ page }) => {
  const server = await fakeSupabase(page, newServer({ terms_ok: false, display_name: 'User' }))
  await signedIn(page)
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Welcome to AdRate' })).toBeVisible()
  const go = page.getByRole('button', { name: 'Continue' })
  await page.getByLabel('Nickname').fill('Ana')
  await expect(go).toBeDisabled()
  await page.getByText('I am 18 or older').click()
  await page.getByText('I accept the Terms of use and the Privacy policy').click()
  await page.getByLabel('Year of birth').fill('1991')
  await page.getByRole('button', { name: 'Female' }).click()
  await go.click()

  await expect(page.getByRole('heading', { name: 'Ads' })).toBeVisible()
  const call = server.calls.find(([name]) => name === 'complete_onboarding')![1]
  expect(call).toMatchObject({ p_display_name: 'Ana', p_is_adult: true, p_terms_version: 1, p_birth_year: 1991, p_gender: 'female' })
  expect(call).not.toHaveProperty('p_city')
})

test('a suspended account sees only the notice', async ({ page }) => {
  await fakeSupabase(page, newServer({ banned: true }))
  await signedIn(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Account suspended' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

/** Plays the ad on the watch screen to its end; the video cannot be skipped, so this takes its real length. */
async function watchToEnd(page: Page) {
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0)
  await expect(page).toHaveURL(/\/rate\//, { timeout: VIDEO_MS + 10_000 })
}

test('watch to the end, rate, then the discussion thanks with the points', async ({ page }) => {
  const problems = cspProblems(page)
  const server = await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/')

  await expect(page.getByText('Rewarded ratings today: 2 / 30')).toBeVisible()
  await page.getByRole('link', { name: /Sunny Juice/ }).click()
  await expect(page).toHaveURL(/\/watch\/ad-1$/)
  expect(server.calls.filter(([n]) => n === 'start_view')).toHaveLength(1)

  // Seeking is undone: the position goes back to where playback really was.
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
  const jumped = await video.evaluate(async (v: HTMLVideoElement) => {
    v.currentTime = 5.5
    await new Promise((r) => setTimeout(r, 300))
    return v.currentTime
  })
  expect(jumped).toBeLessThan(3)
  await video.evaluate((v: HTMLVideoElement) => (v.playbackRate = 4))
  expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1)

  await watchToEnd(page)
  await expect(page.getByRole('heading', { name: 'Sunny Juice' })).toBeVisible()

  const submit = page.getByRole('button', { name: 'Submit rating' })
  await expect(submit).toBeDisabled()
  await page.getByRole('radio', { name: '4 stars' }).click()
  await page.getByRole('button', { name: 'Like', exact: true }).click()
  await page.getByRole('button', { name: 'Funny' }).click()
  await page.getByLabel('Why? (optional)').fill('Catchy and short')
  await submit.click()

  await expect(page).toHaveURL(/\/ad\/ad-1\/comments$/)
  await expect(page.getByText('Thanks! You earned 10 points.')).toBeVisible()
  await expect(page.getByText('Catchy and short')).toBeVisible()
  await expect(page.locator('.topbar .points-badge')).toHaveText('130 points')
  const rating = server.calls.find(([n]) => n === 'submit_rating')![1]
  expect(rating).toMatchObject({ p_stars: 4, p_liked: true, p_tags: ['funny'], p_reason: 'Catchy and short', p_post_publicly: true })

  // Back from the discussion goes to the feed, not to the finished watch or rate screens.
  await page.goBack()
  await expect(page).toHaveURL('http://localhost:4173/')
  await expect(page.getByRole('link', { name: /Sunny Juice/ })).toHaveCount(0)
  expect(problems).toEqual([])
})

test('the server decides when an ad is finished: the app waits and asks again', async ({ page }) => {
  const server = await fakeSupabase(page)
  // The server wants 1 s more than the video lasts.
  server.completeSlackMs = -1_000
  await signedIn(page)
  await page.goto('/watch/ad-1')
  await watchToEnd(page)
  expect(server.calls.filter(([n]) => n === 'complete_view').length).toBeGreaterThan(1)
})

test('leaving mid-ad asks first, and staying keeps the ad', async ({ page }) => {
  await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/')
  await page.getByRole('link', { name: /Echo Phone/ }).click()
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: 'Stop watching?' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page).toHaveURL(/\/watch\/ad-2$/)

  page.once('dialog', (d) => void d.dismiss())
  await page.goBack()
  await expect(page).toHaveURL(/\/watch\/ad-2$/)

  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Leave' }).click()
  await expect(page).toHaveURL('http://localhost:4173/')
})

test('the whole clip fits on a short screen, with the controls below it', async ({ page }) => {
  // The test clip is 320×180: at 640 px wide it would need 360 px of height, and the screen leaves it far less.
  // Real ads are often portrait (720×1280), where the old layout showed only the top of the picture.
  await page.setViewportSize({ width: 640, height: 300 })
  await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/watch/ad-2')
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.videoHeight)).toBeGreaterThan(0)
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!
  const [video, stage, controls] = [await box('video'), await box('.watch-stage'), await box('.watch-controls')]
  expect(video.y + video.height).toBeLessThanOrEqual(stage.y + stage.height + 0.5)
  expect(video.y + video.height).toBeLessThanOrEqual(controls.y + 0.5)
  expect(controls.y + controls.height).toBeLessThanOrEqual(300)
})

test('the advertiser website opens in a new tab after watching, and the visit is counted', async ({ page }) => {
  const problems = cspProblems(page)
  const server = await fakeSupabase(page)
  server.views.push({ id: 'view-done', ad_id: 'ad-1', started: Date.now() - 60_000, completed: true, abandoned: false })
  await page.context().route('https://www.sunwave.example/**', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Sunwave shop</h1>' }))
  await signedIn(page)
  await page.goto('/')
  await page.getByRole('link', { name: /Sunny Juice/ }).click()
  await expect(page).toHaveURL(/\/rate\/ad-1\?view=view-done$/)

  const site = page.getByRole('link', { name: 'Visit sunwave.example' })
  await expect(site).toHaveAttribute('href', 'https://www.sunwave.example/juice?ref=adrate')
  await expect(site).toHaveAttribute('rel', 'noopener noreferrer')
  const [shop] = await Promise.all([page.waitForEvent('popup'), site.click()])
  await expect(shop.getByRole('heading', { name: 'Sunwave shop' })).toBeVisible()
  await expect.poll(() => server.siteVisits.has('ad-1')).toBe(true)
  // The rating is still there to finish.
  await page.getByRole('radio', { name: '5 stars' }).click()
  await page.getByRole('button', { name: 'Like', exact: true }).click()
  await page.getByRole('button', { name: 'Submit rating' }).click()

  await expect(page).toHaveURL(/\/ad\/ad-1\/comments$/)
  await expect(page.getByRole('link', { name: 'Visit sunwave.example' })).toBeVisible()
  await page.goto('/history')
  await expect(page.getByRole('link', { name: 'Visit sunwave.example' })).toHaveCount(1)
  expect(problems).toEqual([])
})

test('ads without a website show no link', async ({ page }) => {
  const server = await fakeSupabase(page)
  server.views.push({ id: 'view-2', ad_id: 'ad-2', started: Date.now() - 60_000, completed: true, abandoned: false })
  await signedIn(page)
  await page.goto('/rate/ad-2?view=view-2')
  await expect(page.getByRole('heading', { name: 'Echo Phone' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Visit / })).toHaveCount(0)
})

test('a watched but unrated ad opens the rating directly', async ({ page }) => {
  const server = await fakeSupabase(page)
  server.views.push({ id: 'view-done', ad_id: 'ad-2', started: Date.now() - 60_000, completed: true, abandoned: false })
  await signedIn(page)
  await page.goto('/')
  await expect(page.getByText('Watched. Rate it now')).toBeVisible()
  await page.getByRole('link', { name: /Echo Phone/ }).click()
  await expect(page).toHaveURL(/\/rate\/ad-2\?view=view-done$/)
})

test('comments: reply, like, report, block and delete', async ({ page }) => {
  const server = newServer()
  server.ratings.push({ id: 'r1', ad_id: 'ad-1', stars: 5, liked: true, tags: [], reason: null, points: 10, created_at: new Date().toISOString() })
  server.comments.push({ id: 'c-other', ad_id: 'ad-1', parent_id: null, user_id: OTHER, display_name: 'Marko', body: 'Too loud', stars: 2, liked: false, likes: new Set(), hidden: false, created_at: new Date(Date.now() - 5000).toISOString() })
  await fakeSupabase(page, server)
  await signedIn(page)
  await page.goto('/history')
  await page.getByRole('link', { name: /Sunny Juice/ }).click()
  await expect(page.getByText('Too loud')).toBeVisible()

  await page.getByRole('button', { name: 'Like (0)' }).click()
  await expect(page.getByRole('button', { name: 'Like (1)' })).toBeVisible()

  await page.getByRole('button', { name: 'Reply' }).click()
  await expect(page.getByText('Replying to Marko')).toBeVisible()
  await page.getByLabel('Write a comment…').fill('I liked it')
  await page.keyboard.press('Enter')
  await expect(page.locator('.replies').getByText('I liked it')).toBeVisible()
  expect(server.comments.at(-1)).toMatchObject({ parent_id: 'c-other', body: 'I liked it' })

  await page.getByRole('button', { name: 'More' }).first().click()
  await page.getByRole('menuitem', { name: 'Report' }).click()
  await page.getByLabel('Hate speech').check()
  await page.getByRole('dialog').getByRole('button', { name: 'Report' }).click()
  await expect(page.getByText('Thanks, we will review it.')).toBeVisible()
  expect(server.reports).toEqual([{ comment_id: 'c-other', reason: 'hate', resolved: false }])

  await page.locator('.replies').getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('I liked it')).toHaveCount(0)

  await page.getByRole('button', { name: 'More' }).first().click()
  await page.getByRole('menuitem', { name: 'Block' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Block' }).click()
  await expect(page.getByText('Too loud')).toHaveCount(0)
  await expect(page.getByText('No comments yet. Be the first!')).toBeVisible()

  await page.goto('/settings/blocked')
  await page.getByRole('button', { name: 'Unblock' }).click()
  await expect(page.getByText('You have not blocked anyone.')).toBeVisible()
})

test('profile: level, points history and editing', async ({ page }) => {
  const server = await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/profile')
  await expect(page.getByText('Level 2')).toBeVisible()
  await expect(page.getByText('150 more points to level 3')).toBeVisible()

  await page.getByRole('button', { name: 'Edit profile' }).click()
  await expect(page.getByLabel('City')).toHaveValue('Novi Sad')
  await page.getByLabel('Nickname').fill('Tester Two')
  await page.getByLabel('City').fill('')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Tester Two' })).toBeVisible()
  expect(server.calls.find(([n]) => n === 'update_my_profile')![1]).toEqual({ p_display_name: 'Tester Two', p_birth_year: 1990 })

  await page.getByRole('link', { name: 'Points history' }).click()
  await expect(page.getByText('Correction')).toBeVisible()
  await expect(page.getByText('−30')).toBeVisible()
})

test('settings: Serbian, then sign out only this browser', async ({ page }) => {
  const server = await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: /Language/ }).click()
  await page.getByLabel('Srpski (latinica)').click()
  await expect(page.getByRole('heading', { name: 'Podešavanja' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sr-Latn')

  await page.getByRole('button', { name: /Odjavi se/ }).click()
  await expect(page.getByRole('button', { name: 'Prijavi se Google nalogom' })).toBeVisible()
  await expect.poll(() => server.logouts).toEqual(['local'])
})

test('settings: deleting the account signs out', async ({ page }) => {
  const server = await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: /Delete account/ }).click()
  await page.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible()
  expect(server.deletedAccount).toBe(true)
})

test('a user cannot open the admin pages', async ({ page }) => {
  await fakeSupabase(page)
  await signedIn(page)
  await page.goto('/admin')
  await expect(page.getByText('This page does not exist.')).toBeVisible()
  await page.goto('/settings')
  await expect(page.getByText('Administration')).toHaveCount(0)
})
