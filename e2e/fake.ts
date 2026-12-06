// A pretend Supabase for the browser tests: it keeps state like the real SQL functions (much simplified) and records
// what the app sends. The tests never reach a real server.

import type { Page, Request, Route } from '@playwright/test'
import { readFileSync } from 'node:fs'

export const SUPABASE = 'https://fake-project.supabase.co'
const STORAGE_KEY = 'sb-fake-project-auth-token'
export const UID = '11111111-1111-4111-8111-111111111111'
export const OTHER = '22222222-2222-4222-8222-222222222222'

const VIDEO = readFileSync('e2e/fixtures/ad.webm')
const THUMB = readFileSync('e2e/fixtures/thumb.jpg')
/** The real length of e2e/fixtures/ad.webm. */
export const VIDEO_MS = 6_000

export interface FakeAd {
  id: string
  title: string
  brand: string
  description: string | null
  category: string
  video_path: string
  thumbnail_path: string
  duration_ms: number
  width: number | null
  height: number | null
  points_reward: number
  max_rewarded_ratings: number | null
  is_active: boolean
  created_at: string
  website_url: string | null
}

interface View {
  id: string
  ad_id: string
  started: number
  completed: boolean
  abandoned: boolean
}

interface FakeComment {
  id: string
  ad_id: string
  parent_id: string | null
  user_id: string
  display_name: string
  body: string
  stars: number | null
  liked: boolean | null
  likes: Set<string>
  hidden: boolean
  created_at: string
}

export interface Server {
  status: {
    user_id: string
    display_name: string
    avatar_url: string | null
    role: 'user' | 'admin'
    banned: boolean
    terms_ok: boolean
    terms_version: number
    balance: number
    lifetime_earned: number
    rated_today: number
    daily_cap: number
    ratings_total: number
    pause_ends_at: string | null
    min_app_version: number
  }
  config: Record<string, unknown>
  adminSettings: Record<string, unknown>
  details: { birth_year: number | null; gender: string | null; city: string | null }
  ads: FakeAd[]
  views: View[]
  ratings: { id: string; ad_id: string; stars: number; liked: boolean; tags: string[]; reason: string | null; points: number; created_at: string }[]
  comments: FakeComment[]
  blocked: Set<string>
  reports: { comment_id: string; reason: string; resolved: boolean }[]
  ledger: { id: number; delta: number; reason: string; note: string | null; created_at: string }[]
  /** Every RPC call, in order: [name, body]. */
  calls: [string, Record<string, unknown>][]
  uploads: { path: string; type: string | null; bytes: number }[]
  /** record_site_visit: one per ad, as the table's primary key (ad, user). */
  siteVisits: Set<string>
  logouts: string[]
  deletedAccount: boolean
  /** Make complete_view refuse until this many ms after start (like the server's duration − 1.5 s check). */
  completeSlackMs: number
}

const iso = (msAgo = 0) => new Date(Date.now() - msAgo).toISOString()
let counter = 0
const id = (prefix: string) => `${prefix}-${++counter}-0000-4000-8000-000000000000`.slice(0, 36)

export function demoAd(patch: Partial<FakeAd> = {}): FakeAd {
  const adId = patch.id ?? id('ad')
  return {
    id: adId,
    title: 'Sunny Juice',
    brand: 'Sunwave',
    description: null,
    category: 'drinks',
    video_path: `${adId}/video.mp4`,
    thumbnail_path: `${adId}/thumb.jpg`,
    duration_ms: VIDEO_MS,
    width: 320,
    height: 180,
    points_reward: 10,
    max_rewarded_ratings: null,
    is_active: true,
    created_at: iso(60_000),
    website_url: null,
    ...patch,
  }
}

export function newServer(patch: Partial<Server['status']> = {}): Server {
  return {
    status: {
      user_id: UID,
      display_name: 'Tester',
      avatar_url: null,
      role: 'user',
      banned: false,
      terms_ok: true,
      terms_version: 1,
      balance: 120,
      lifetime_earned: 150,
      rated_today: 2,
      daily_cap: 30,
      ratings_total: 7,
      pause_ends_at: null,
      min_app_version: 0,
      ...patch,
    },
    config: {
      id: 1, terms_version: 1, daily_rating_cap: 30, admob_enabled: false, interstitial_every_n: 2, interstitial_min_interval_s: 90,
      pause_enabled: false, pause_price_1h: 100, pause_price_24h: 1000, pause_max_hours: 48, min_app_version: 0,
    },
    adminSettings: { id: 1, ecpm_estimate_usd: 2, point_value_usd: 0.001, payout_pool_percent: 40, assumed_ratings_per_hour: 20, pause_margin: 2 },
    details: { birth_year: 1990, gender: null, city: 'Novi Sad' },
    ads: [demoAd({ id: 'ad-1', title: 'Sunny Juice', brand: 'Sunwave', website_url: 'https://www.sunwave.example/juice?ref=adrate' }), demoAd({ id: 'ad-2', title: 'Echo Phone', brand: 'Echolite', category: 'tech', created_at: iso(120_000) })],
    views: [],
    ratings: [],
    comments: [],
    blocked: new Set(),
    reports: [],
    ledger: [{ id: 1, delta: 150, reason: 'rating', note: null, created_at: iso(86_400_000) }, { id: 2, delta: -30, reason: 'admin_adjust', note: 'Test', created_at: iso(3_600_000) }],
    calls: [],
    uploads: [],
    siteVisits: new Set(),
    logouts: [],
    deletedAccount: false,
    completeSlackMs: 1_500,
  }
}

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) })
const raise = (route: Route, code: string) => json(route, { code: 'P0001', message: code, details: null, hint: null }, 400)

function commentRow(s: Server, c: FakeComment) {
  return {
    id: c.id, parent_id: c.parent_id, user_id: c.user_id, display_name: c.display_name, avatar_url: null, stars: c.stars, liked: c.liked,
    body: c.body, like_count: c.likes.size, reply_count: s.comments.filter((r) => r.parent_id === c.id).length, liked_by_me: c.likes.has(UID),
    is_mine: c.user_id === UID, created_at: c.created_at,
  }
}

function summary(s: Server, adId: string) {
  const list = s.ratings.filter((r) => r.ad_id === adId)
  const histogram = [0, 0, 0, 0, 0]
  list.forEach((r) => histogram[r.stars - 1]!++)
  return {
    ratings: list.length,
    avg_stars: list.length ? list.reduce((a, r) => a + r.stars, 0) / list.length : 0,
    like_ratio: list.length ? list.filter((r) => r.liked).length / list.length : 0,
    histogram,
    website_url: s.ads.find((a) => a.id === adId)?.website_url ?? null,
  }
}

function rpc(s: Server, name: string, p: Record<string, unknown>, route: Route) {
  const ad = (adId: unknown) => s.ads.find((a) => a.id === adId)
  switch (name) {
    case 'my_status':
      return json(route, s.status)
    case 'complete_onboarding':
      if (!p.p_is_adult) return raise(route, 'underage')
      s.status.terms_ok = true
      s.status.display_name = String(p.p_display_name)
      return json(route, null)
    case 'update_my_profile':
      s.status.display_name = String(p.p_display_name)
      s.details = { birth_year: (p.p_birth_year as number) ?? null, gender: (p.p_gender as string) ?? null, city: (p.p_city as string) ?? null }
      return json(route, null)
    case 'delete_my_account':
      s.deletedAccount = true
      return json(route, null)
    case 'get_feed': {
      const rated = new Set(s.ratings.map((r) => r.ad_id))
      const list = s.ads
        .filter((a) => a.is_active && !rated.has(a.id))
        .map((a) => ({ ...a, pending_view_id: s.views.find((v) => v.ad_id === a.id && v.completed && !v.abandoned)?.id ?? null }))
      return json(route, list.slice(0, Number(p.p_limit ?? 50)))
    }
    case 'start_view': {
      const a = ad(p.p_ad_id)
      if (!a || !a.is_active) return raise(route, 'ad_unavailable')
      if (s.ratings.some((r) => r.ad_id === a.id)) return raise(route, 'already_rated')
      s.views.forEach((v) => {
        if (!v.completed) v.abandoned = true
      })
      const view: View = { id: id('view'), ad_id: a.id, started: Date.now(), completed: false, abandoned: false }
      s.views.push(view)
      return json(route, { view_id: view.id, ad_id: a.id, duration_ms: a.duration_ms, video_path: a.video_path, title: a.title, brand: a.brand, points_reward: a.points_reward })
    }
    case 'complete_view': {
      const v = s.views.find((x) => x.id === p.p_view_id)
      if (!v) return raise(route, 'view_not_found')
      if (v.abandoned) return raise(route, 'view_abandoned')
      const remaining = ad(v.ad_id)!.duration_ms - s.completeSlackMs - (Date.now() - v.started)
      if (remaining > 0) return json(route, { completed: false, remaining_ms: remaining })
      v.completed = true
      return json(route, { completed: true, remaining_ms: 0 })
    }
    case 'submit_rating': {
      const v = s.views.find((x) => x.id === p.p_view_id)
      if (!v || !v.completed) return raise(route, 'not_watched')
      if (s.ratings.some((r) => r.ad_id === v.ad_id)) return raise(route, 'already_rated')
      const a = ad(v.ad_id)!
      const points = s.status.rated_today < s.status.daily_cap ? a.points_reward : 0
      const reason = (p.p_reason as string | undefined) ?? null
      s.ratings.push({ id: id('rating'), ad_id: a.id, stars: Number(p.p_stars), liked: Boolean(p.p_liked), tags: (p.p_tags as string[]) ?? [], reason, points, created_at: iso() })
      if (p.p_post_publicly && reason) {
        s.comments.push({ id: id('comment'), ad_id: a.id, parent_id: null, user_id: UID, display_name: s.status.display_name, body: reason, stars: Number(p.p_stars), liked: Boolean(p.p_liked), likes: new Set(), hidden: false, created_at: iso() })
      }
      s.status.balance += points
      s.status.lifetime_earned += points
      s.status.rated_today += points > 0 ? 1 : 0
      s.status.ratings_total += 1
      if (points > 0) s.ledger.unshift({ id: s.ledger.length + 1, delta: points, reason: 'rating', note: null, created_at: iso() })
      return json(route, { rating_id: id('rating'), points_awarded: points, balance: s.status.balance, cap_reached: s.status.rated_today >= s.status.daily_cap })
    }
    case 'get_my_ratings':
      return json(
        route,
        s.ratings.map((r) => {
          const a = ad(r.ad_id)!
          return { rating_id: r.id, ad_id: a.id, title: a.title, brand: a.brand, thumbnail_path: a.thumbnail_path, stars: r.stars, liked: r.liked, tags: r.tags, reason: r.reason, points_awarded: r.points, created_at: r.created_at, website_url: a.website_url }
        }),
      )
    case 'ad_summary':
      return json(route, summary(s, String(p.p_ad_id)))
    case 'record_site_visit':
      if (!s.views.some((v) => v.ad_id === p.p_ad_id && v.completed)) return raise(route, 'not_watched')
      s.siteVisits.add(String(p.p_ad_id))
      return json(route, null)
    case 'get_comments':
      if (!s.ratings.some((r) => r.ad_id === p.p_ad_id)) return raise(route, 'rate_first')
      return json(route, s.comments.filter((c) => c.ad_id === p.p_ad_id && !c.hidden && !s.blocked.has(c.user_id)).map((c) => commentRow(s, c)))
    case 'post_comment': {
      const c: FakeComment = { id: id('comment'), ad_id: String(p.p_ad_id), parent_id: (p.p_parent_id as string) ?? null, user_id: UID, display_name: s.status.display_name, body: String(p.p_body), stars: null, liked: null, likes: new Set(), hidden: false, created_at: iso() }
      s.comments.push(c)
      return json(route, c.id)
    }
    case 'delete_my_comment':
      s.comments = s.comments.filter((c) => c.id !== p.p_comment_id && c.parent_id !== p.p_comment_id)
      return json(route, null)
    case 'set_comment_like': {
      const c = s.comments.find((x) => x.id === p.p_comment_id)
      if (!c) return raise(route, 'comment_not_found')
      if (p.p_liked) c.likes.add(UID)
      else c.likes.delete(UID)
      return json(route, c.likes.size)
    }
    case 'report_comment':
      s.reports.push({ comment_id: String(p.p_comment_id), reason: String(p.p_reason), resolved: false })
      return json(route, null)
    case 'set_user_blocked':
      if (p.p_blocked) s.blocked.add(String(p.p_user_id))
      else s.blocked.delete(String(p.p_user_id))
      return json(route, null)
    case 'get_blocked_users':
      return json(route, [...s.blocked].map((u) => ({ user_id: u, display_name: s.comments.find((c) => c.user_id === u)?.display_name ?? 'Someone', avatar_url: null, created_at: iso() })))
    // ---- admin ----
    case 'admin_ad_stats':
      if (s.status.role !== 'admin') return raise(route, 'forbidden')
      return json(
        route,
        s.ads.map((a) => {
          const sum = summary(s, a.id)
          const views = s.views.filter((v) => v.ad_id === a.id)
          return { id: a.id, title: a.title, brand: a.brand, category: a.category, is_active: a.is_active, thumbnail_path: a.thumbnail_path, duration_ms: a.duration_ms, points_reward: a.points_reward, created_at: a.created_at, views_started: views.length, views_completed: views.filter((v) => v.completed).length, ratings: sum.ratings, avg_stars: sum.avg_stars, like_ratio: sum.like_ratio, points_paid: 0 }
        }),
      )
    case 'admin_ad_details': {
      if (s.status.role !== 'admin') return raise(route, 'forbidden')
      const views = s.views.filter((v) => v.ad_id === p.p_ad_id)
      return json(route, {
        summary: summary(s, String(p.p_ad_id)),
        views: { started: views.length, completed: views.filter((v) => v.completed).length, abandoned: views.filter((v) => v.abandoned).length },
        site_visits: s.siteVisits.has(String(p.p_ad_id)) ? 4 : 3,
        tags: { funny: 3, informative: 1 },
        age_bands: { '25-34': { ratings: 2, avg_stars: 4.5 }, unknown: { ratings: 1, avg_stars: 3 } },
        genders: { female: { ratings: 1, avg_stars: 5 }, unknown: { ratings: 2, avg_stars: 3.5 } },
        reasons: [{ stars: 4, liked: true, reason: 'Catchy music', created_at: iso() }],
      })
    }
    case 'admin_list_reports': {
      if (s.status.role !== 'admin') return raise(route, 'forbidden')
      const open = s.reports.filter((r) => !r.resolved)
      const ids = [...new Set(open.map((r) => r.comment_id))]
      return json(
        route,
        ids.map((cid) => {
          const c = s.comments.find((x) => x.id === cid)!
          return { comment_id: cid, ad_id: c.ad_id, ad_title: ad(c.ad_id)?.title ?? '', body: c.body, author_id: c.user_id, author_name: c.display_name, author_banned: false, hidden: c.hidden, open_reports: open.filter((r) => r.comment_id === cid).length, reasons: [...new Set(open.filter((r) => r.comment_id === cid).map((r) => r.reason))], last_reported_at: iso() }
        }),
      )
    }
    case 'admin_set_comment_hidden': {
      const c = s.comments.find((x) => x.id === p.p_comment_id)
      if (c) c.hidden = Boolean(p.p_hidden)
      return json(route, null)
    }
    case 'admin_resolve_reports':
      s.reports.forEach((r) => {
        if (r.comment_id === p.p_comment_id) r.resolved = true
      })
      return json(route, null)
    case 'admin_set_banned':
      return json(route, null)
    default:
      return json(route, { code: 'PGRST202', message: `unknown function ${name}` }, 404)
  }
}

/** PostgREST tables the app reads and writes directly. */
function table(s: Server, name: string, request: Request, url: URL, route: Route) {
  const single = (request.headers()['accept'] ?? '').includes('vnd.pgrst.object')
  const eq = (key: string) => url.searchParams.get(key)?.replace(/^eq\./, '')
  const reply = (rows: unknown[]) => (single ? (rows.length === 1 ? json(route, rows[0]) : json(route, { code: 'PGRST116', message: 'no rows' }, 406)) : json(route, rows))
  const method = request.method()
  if (name === 'ads') {
    if (method === 'GET') return reply(s.ads.filter((a) => a.id === eq('id') && (a.is_active || s.status.role === 'admin')))
    if (method === 'POST') {
      s.ads.unshift({ ...(request.postDataJSON() as FakeAd), created_at: iso() })
      return route.fulfill({ status: 201, headers: cors })
    }
    if (method === 'PATCH') {
      const a = s.ads.find((x) => x.id === eq('id'))
      if (a) Object.assign(a, request.postDataJSON())
      return url.searchParams.has('select') ? json(route, a ? [{ id: a.id }] : []) : route.fulfill({ status: 204, headers: cors })
    }
  }
  if (name === 'app_config') {
    if (method === 'PATCH') Object.assign(s.config, request.postDataJSON())
    return method === 'GET' ? reply([s.config]) : route.fulfill({ status: 204, headers: cors })
  }
  if (name === 'admin_settings') {
    if (method === 'PATCH') Object.assign(s.adminSettings, request.postDataJSON())
    return method === 'GET' ? reply([s.adminSettings]) : route.fulfill({ status: 204, headers: cors })
  }
  if (name === 'profile_details') return reply([s.details])
  if (name === 'points_ledger') return reply(s.ledger)
  return json(route, { message: `unknown table ${name}` }, 404)
}

/** Answers everything the app asks of Supabase. */
export async function fakeSupabase(page: Page, s: Server = newServer()): Promise<Server> {
  await page.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    // As a browser with an ad blocker: EasyList stops every request to "/ads?id=" (api.ts updateAdRow).
    if (request.url().includes('/ads?id=')) return route.abort('blockedbyclient')
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const path = url.pathname
    if (path === '/auth/v1/logout') {
      s.logouts.push(url.searchParams.get('scope') ?? '')
      return route.fulfill({ status: 204, headers: cors })
    }
    if (path === '/auth/v1/token') {
      return json(route, {
        access_token: 'fresh.fresh.fresh', refresh_token: 'fresh', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: UID, email: 'test@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
      })
    }
    if (path.startsWith('/storage/v1/object/public/')) {
      if (!path.includes('/ad-videos/')) return route.fulfill({ status: 200, headers: cors, contentType: 'image/jpeg', body: THUMB })
      // Byte ranges, as Supabase Storage serves them: the browser needs them to seek (and so to undo a seek).
      const range = /bytes=(\d+)-(\d*)/.exec(request.headers()['range'] ?? '')
      if (!range) return route.fulfill({ status: 200, headers: { ...cors, 'accept-ranges': 'bytes' }, contentType: 'video/webm', body: VIDEO })
      const start = Number(range[1])
      const end = range[2] ? Math.min(Number(range[2]), VIDEO.length - 1) : VIDEO.length - 1
      return route.fulfill({
        status: 206,
        headers: { ...cors, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${VIDEO.length}` },
        contentType: 'video/webm',
        body: VIDEO.subarray(start, end + 1),
      })
    }
    if (path.startsWith('/storage/v1/object/')) {
      if (request.method() === 'DELETE') return json(route, [])
      // supabase-js sends a Blob as multipart form data; the file's own type is inside, as Storage reads it.
      const body = request.postDataBuffer() ?? Buffer.alloc(0)
      const header = request.headers()['content-type'] ?? null
      const type = header?.startsWith('multipart/') ? (/Content-Type: ([^\r\n]+)/i.exec(body.toString('latin1'))?.[1] ?? null) : header
      s.uploads.push({ path: path.replace('/storage/v1/object/', ''), type, bytes: body.length })
      return json(route, { Key: path, Id: 'x' })
    }
    if (path.startsWith('/rest/v1/rpc/')) {
      const name = path.replace('/rest/v1/rpc/', '')
      const body = (request.postData() ? request.postDataJSON() : {}) as Record<string, unknown>
      s.calls.push([name, body])
      return rpc(s, name, body, route)
    }
    if (path.startsWith('/rest/v1/')) return table(s, path.replace('/rest/v1/', ''), request, url, route)
    return json(route, { message: 'not faked' }, 404)
  })
  return s
}

/** Opens the app as a signed-in user, without Google. */
export async function signedIn(page: Page) {
  await page.addInitScript(
    ({ key, uid }) => {
      if (sessionStorage.getItem('seeded')) return
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem(key, JSON.stringify({
        access_token: 'fake.fake.fake', refresh_token: 'fake', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email: 'test@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
      }))
    },
    { key: STORAGE_KEY, uid: UID },
  )
}

/** Collects Content-Security-Policy violations, which must stay empty. */
export function cspProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) problems.push(m.text())
  })
  return problems
}
