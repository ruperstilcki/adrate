import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** False in a build without server settings: the app then shows "Server not configured" (SPEC §1). */
export const configured = Boolean(url && key)

export const VIDEO_BUCKET = 'ad-videos'
export const THUMB_BUCKET = 'ad-thumbnails'

export const supabase: SupabaseClient = createClient(url || 'http://localhost', key || 'missing', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export const supabaseUrl = () => url ?? ''
export const supabaseKey = () => key ?? ''

export const videoUrl = (path: string) => supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl
export const thumbnailUrl = (path: string) => supabase.storage.from(THUMB_BUCKET).getPublicUrl(path).data.publicUrl
