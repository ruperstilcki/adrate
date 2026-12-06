// Screenshots for a visual check, not a test: SCREENS=1 npx playwright test e2e/screens.spec.ts
import { test } from '@playwright/test'
import { fakeSupabase, newServer, OTHER, signedIn } from './fake'

const out = process.env.SCREENS_DIR ?? 'test-results/screens'
test.skip(!process.env.SCREENS, 'only on request')

for (const [name, viewport, scheme] of [
  ['desktop-light', { width: 1280, height: 800 }, 'light'],
  ['phone-dark', { width: 390, height: 844 }, 'dark'],
] as const) {
  test(`screens ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ colorScheme: scheme })
    const server = newServer({ role: 'admin' })
    server.ratings.push({ id: 'r1', ad_id: 'ad-1', stars: 4, liked: true, tags: ['funny', 'creative'], reason: 'Catchy and short', points: 10, created_at: new Date().toISOString() })
    server.comments.push(
      { id: 'c1', ad_id: 'ad-1', parent_id: null, user_id: OTHER, display_name: 'Marko', body: 'Too loud for me, but the song stays in your head.', stars: 3, liked: false, likes: new Set([OTHER]), hidden: false, created_at: new Date(Date.now() - 3_600_000).toISOString() },
      { id: 'c2', ad_id: 'ad-1', parent_id: 'c1', user_id: '33333333-3333-4333-8333-333333333333', display_name: 'Jelena', body: 'Agreed!', stars: 5, liked: true, likes: new Set(), hidden: false, created_at: new Date().toISOString() },
    )
    await fakeSupabase(page, server)
    await page.goto('/')
    await page.screenshot({ path: `${out}/${name}-0-signin.png` })
    await signedIn(page)
    for (const [i, path] of ['/', '/rate/ad-2?view=x', '/ad/ad-1/comments', '/history', '/profile', '/settings', '/admin', '/admin/ads/ad-1/stats', '/admin/settings'].entries()) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${out}/${name}-${i + 1}${path.replace(/[/?=]+/g, '_')}.png`, fullPage: true })
    }
    await page.goto('/watch/ad-2')
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${out}/${name}-99-watch.png` })
  })
}
