import { expect, test } from '@playwright/test'
import { fakeSupabase, newServer, OTHER, signedIn } from './fake'

// Ad blockers hide elements by their names on every site (EasyList: "##.ad-card", "##.ads-box", "div[aria-label=Ads]"…).
// AdRate is all about ads, so a careless class name makes the feed vanish for those users. The requests are covered
// by e2e/fake.ts, which blocks "/ads?id=" as EasyList does.
const AD_NAME = /^ads?([-_]|$)/i

test('nothing on the pages is named like an ad, so ad blockers leave them alone', async ({ page }) => {
  const server = newServer({ role: 'admin' })
  server.comments.push({ id: 'c-1', ad_id: 'ad-1', parent_id: null, user_id: OTHER, display_name: 'Ana', body: 'Nice', stars: 4, liked: true, likes: new Set(), hidden: false, created_at: new Date().toISOString() })
  server.reports.push({ comment_id: 'c-1', reason: 'spam', resolved: false })
  await fakeSupabase(page, server)
  await signedIn(page)
  const pages = ['/', '/history', '/ad/ad-1/comments', '/profile', '/profile/points', '/settings', '/admin', '/admin/ads/new', '/admin/ads/ad-1/edit', '/admin/ads/ad-1/stats', '/admin/reports', '/admin/settings']
  for (const path of pages) {
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('[class], [id], [aria-label]')].flatMap((e) => [...e.classList, e.id, e.getAttribute('aria-label') ?? '']),
    )
    expect(names.filter((n) => AD_NAME.test(n)), path).toEqual([])
  }
})
