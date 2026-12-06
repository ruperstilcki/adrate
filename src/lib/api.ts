// Typed calls to the same Supabase functions and tables as the Android repositories (data/*Repository.kt).
// Undefined parameters are left out of the JSON, so the SQL defaults apply, as on Android.

import { supabase } from './supabase'

export interface MyStatus {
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

export interface AppConfig {
  terms_version: number
  daily_rating_cap: number
  admob_enabled: boolean
  interstitial_every_n: number
  interstitial_min_interval_s: number
  pause_enabled: boolean
  pause_price_1h: number
  pause_price_24h: number
  pause_max_hours: number
  min_app_version: number
}

export interface AdminSettings {
  ecpm_estimate_usd: number
  point_value_usd: number
  payout_pool_percent: number
  assumed_ratings_per_hour: number
  pause_margin: number
}

export interface FeedAd {
  id: string
  title: string
  brand: string
  category: string
  description: string | null
  thumbnail_path: string
  video_path: string
  duration_ms: number
  points_reward: number
  pending_view_id: string | null
  created_at: string
}

export interface Ad {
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
  /** The advertiser's site, https (SPEC §5). */
  website_url: string | null
}

export interface StartViewResult {
  view_id: string
  ad_id: string
  duration_ms: number
  video_path: string
  title: string
  brand: string
  points_reward: number
}

export interface CompleteViewResult {
  completed: boolean
  remaining_ms: number
}

export interface SubmitRatingResult {
  rating_id: string
  points_awarded: number
  balance: number
  cap_reached: boolean
}

export interface MyRating {
  rating_id: string
  ad_id: string
  title: string
  brand: string
  thumbnail_path: string
  stars: number
  liked: boolean
  tags: string[]
  reason: string | null
  points_awarded: number
  created_at: string
  website_url: string | null
}

export interface Comment {
  id: string
  parent_id: string | null
  user_id: string
  display_name: string
  avatar_url: string | null
  stars: number | null
  liked: boolean | null
  body: string
  like_count: number
  reply_count: number
  liked_by_me: boolean
  is_mine: boolean
  created_at: string
}

export interface AdSummary {
  ratings: number
  avg_stars: number
  like_ratio: number
  histogram: number[]
  website_url?: string | null
}

export interface BlockedUser {
  user_id: string
  display_name: string
  avatar_url: string | null
  created_at: string
}

export interface LedgerEntry {
  id: number
  delta: number
  reason: string
  note: string | null
  created_at: string
}

export interface ProfileDetails {
  birth_year: number | null
  gender: string | null
  city: string | null
}

export interface AdStatsRow {
  id: string
  title: string
  brand: string
  category: string
  is_active: boolean
  thumbnail_path: string
  duration_ms: number
  points_reward: number
  created_at: string
  views_started: number
  views_completed: number
  ratings: number
  avg_stars: number
  like_ratio: number
  points_paid: number
}

export interface SegmentStats {
  ratings: number
  avg_stars: number
}

export interface AdDetails {
  summary: AdSummary
  views: { started: number; completed: number; abandoned: number }
  /** How many users opened the website. */
  site_visits?: number
  tags: Record<string, number>
  age_bands: Record<string, SegmentStats>
  genders: Record<string, SegmentStats>
  reasons: { stars: number; liked: boolean; reason: string; created_at: string }[]
}

export interface ReportRow {
  comment_id: string
  ad_id: string
  ad_title: string
  body: string
  author_id: string
  author_name: string
  author_banned: boolean
  hidden: boolean
  open_reports: number
  reasons: string[]
  last_reported_at: string
}

/** Fixed lists shared with the database CHECK constraints (Catalog in Models.kt). */
export const CATEGORIES = [
  'food', 'drinks', 'tech', 'fashion', 'beauty', 'auto', 'finance', 'telecom', 'retail', 'travel', 'entertainment', 'other',
] as const
export const TAGS = ['funny', 'informative', 'creative', 'memorable', 'annoying', 'too_long', 'boring', 'confusing'] as const
export const REPORT_REASONS = ['spam', 'abuse', 'hate', 'sexual', 'other'] as const
export const GENDERS = ['female', 'male', 'other'] as const
export const MAX_TAGS = 5
export const MAX_TEXT = 1000

async function rpc<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params)
  if (error) throw error
  return data as T
}

/** Drops empty text, like `takeIf { it.isNotBlank() }` on Android. */
const text = (value: string | null | undefined) => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

// ---- status and profile ----

export const myStatus = () => rpc<MyStatus>('my_status')

export async function appConfig(): Promise<AppConfig> {
  const { data, error } = await supabase.from('app_config').select().single()
  if (error) throw error
  return data as AppConfig
}

export const completeOnboarding = (p: {
  displayName: string
  isAdult: boolean
  termsVersion: number
  birthYear?: number | null
  gender?: string | null
  city?: string | null
}) =>
  rpc<void>('complete_onboarding', {
    p_display_name: p.displayName.trim(),
    p_is_adult: p.isAdult,
    p_terms_version: p.termsVersion,
    p_birth_year: p.birthYear ?? undefined,
    p_gender: p.gender ?? undefined,
    p_city: text(p.city),
  })

export async function profileDetails(userId: string): Promise<ProfileDetails> {
  const { data, error } = await supabase.from('profile_details').select('birth_year, gender, city').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return (data as ProfileDetails | null) ?? { birth_year: null, gender: null, city: null }
}

export const updateProfile = (p: { displayName: string; birthYear?: number | null; gender?: string | null; city?: string | null }) =>
  rpc<void>('update_my_profile', {
    p_display_name: p.displayName.trim(),
    p_birth_year: p.birthYear ?? undefined,
    p_gender: p.gender ?? undefined,
    p_city: text(p.city),
  })

export const deleteMyAccount = () => rpc<void>('delete_my_account')

export async function pointsHistory(limit = 200): Promise<LedgerEntry[]> {
  const { data, error } = await supabase.from('points_ledger').select('id, delta, reason, note, created_at').order('id', { ascending: false }).limit(limit)
  if (error) throw error
  return data as LedgerEntry[]
}

// ---- watching and rating ----

export const feed = (limit = 50) => rpc<FeedAd[]>('get_feed', { p_limit: limit })

export async function ad(id: string): Promise<Ad> {
  const { data, error } = await supabase.from('ads').select().eq('id', id).single()
  if (error) throw error
  return data as Ad
}

export const startView = (adId: string) => rpc<StartViewResult>('start_view', { p_ad_id: adId })
export const completeView = (viewId: string) => rpc<CompleteViewResult>('complete_view', { p_view_id: viewId })

export const submitRating = (p: { viewId: string; stars: number; liked: boolean; tags: string[]; reason?: string; postPublicly: boolean }) =>
  rpc<SubmitRatingResult>('submit_rating', {
    p_view_id: p.viewId,
    p_stars: p.stars,
    p_liked: p.liked,
    p_tags: p.tags,
    p_reason: text(p.reason),
    p_post_publicly: p.postPublicly,
  })

export const myRatings = (limit = 100) => rpc<MyRating[]>('get_my_ratings', { p_limit: limit })
export const adSummary = (adId: string) => rpc<AdSummary>('ad_summary', { p_ad_id: adId })
/** Counts the user once per ad for the admin's statistics; no points. Only after the ad was watched. */
export const recordSiteVisit = (adId: string) => rpc<void>('record_site_visit', { p_ad_id: adId })

// ---- comments ----

export const comments = (adId: string) => rpc<Comment[]>('get_comments', { p_ad_id: adId })
export const postComment = (adId: string, body: string, parentId?: string | null) =>
  rpc<string>('post_comment', { p_ad_id: adId, p_body: body.trim(), p_parent_id: parentId ?? undefined })
export const deleteMyComment = (commentId: string) => rpc<void>('delete_my_comment', { p_comment_id: commentId })
export const setCommentLiked = (commentId: string, liked: boolean) => rpc<number>('set_comment_like', { p_comment_id: commentId, p_liked: liked })
export const reportComment = (commentId: string, reason: string, note?: string) =>
  rpc<void>('report_comment', { p_comment_id: commentId, p_reason: reason, p_note: text(note) })
export const setUserBlocked = (userId: string, blocked: boolean) => rpc<void>('set_user_blocked', { p_user_id: userId, p_blocked: blocked })
export const blockedUsers = () => rpc<BlockedUser[]>('get_blocked_users')

// ---- admin (the server checks the role on every call) ----

export const adminAdStats = () => rpc<AdStatsRow[]>('admin_ad_stats')
export const adminAdDetails = (adId: string) => rpc<AdDetails>('admin_ad_details', { p_ad_id: adId })
export const adminReports = () => rpc<ReportRow[]>('admin_list_reports')
export const adminSetCommentHidden = (commentId: string, hidden: boolean) =>
  rpc<void>('admin_set_comment_hidden', { p_comment_id: commentId, p_hidden: hidden })
export const adminResolveReports = (commentId: string) => rpc<void>('admin_resolve_reports', { p_comment_id: commentId })
export const adminSetBanned = (userId: string, banned: boolean) => rpc<void>('admin_set_banned', { p_user_id: userId, p_banned: banned })

export interface AdFields {
  title: string
  brand: string
  description: string | null
  category: string
  points_reward: number
  max_rewarded_ratings: number | null
  is_active: boolean
  website_url: string | null
}

/**
 * Changes one ad. select() comes before the filter on purpose, so the URL starts with "ads?select=": ad blockers
 * (EasyList) stop every request to "/ads?id=", and an admin with one would not be able to save.
 */
async function updateAdRow(id: string, values: Partial<AdFields> & { is_active?: boolean }): Promise<void> {
  const { error } = await supabase.from('ads').update(values).select('id').eq('id', id)
  if (error) throw error
}

/** Nulls are sent on purpose: here a null clears the column. */
export const updateAd = (id: string, fields: AdFields) => updateAdRow(id, fields)

export const setAdActive = (id: string, active: boolean) => updateAdRow(id, { is_active: active })

export async function insertAd(row: AdFields & { id: string; video_path: string; thumbnail_path: string; duration_ms: number; width: number | null; height: number | null }) {
  const { error } = await supabase.from('ads').insert(row)
  if (error) throw error
}

export async function saveAppConfig(config: Partial<AppConfig>): Promise<void> {
  const { error } = await supabase.from('app_config').update(config).eq('id', 1)
  if (error) throw error
}

export async function adminSettings(): Promise<AdminSettings> {
  const { data, error } = await supabase.from('admin_settings').select().single()
  if (error) throw error
  return data as AdminSettings
}

export async function saveAdminSettings(settings: AdminSettings): Promise<void> {
  const { error } = await supabase.from('admin_settings').update(settings).eq('id', 1)
  if (error) throw error
}
