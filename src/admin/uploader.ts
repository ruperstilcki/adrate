// Uploads a new ad (thumbnail, video, row) outside any screen, so leaving the editor does not stop it (AdUploader).
// The ad is saved inactive: the admin previews it and switches it on.

import { useSyncExternalStore } from 'react'
import * as api from '../lib/api'
import { supabase, supabaseKey, supabaseUrl, THUMB_BUCKET, VIDEO_BUCKET } from '../lib/supabase'

export type UploadState =
  | { kind: 'idle' }
  | { kind: 'uploading'; title: string; progress: number }
  | { kind: 'done'; adId: string; title: string }
  | { kind: 'failed'; error: unknown }

export interface NewAd {
  file: File
  thumbnail: Blob
  durationMs: number
  width: number | null
  height: number | null
  title: string
  brand: string
  description: string | null
  category: string
  pointsReward: number
  maxRewardedRatings: number | null
  websiteUrl: string | null
}

let state: UploadState = { kind: 'idle' }
const listeners = new Set<() => void>()
const set = (next: UploadState) => {
  state = next
  listeners.forEach((l) => l())
}

export const useUpload = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )

export const uploadRunning = () => state.kind === 'uploading'

export function acknowledgeUpload() {
  if (state.kind === 'done' || state.kind === 'failed') set({ kind: 'idle' })
}

const warnBeforeLeaving = (e: BeforeUnloadEvent) => e.preventDefault()

/** Storage upload through XHR, because fetch (and so supabase-js) reports no upload progress. */
async function uploadWithProgress(bucket: string, path: string, file: Blob, onProgress: (ratio: number) => void): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('not_authenticated')
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${supabaseUrl()}/storage/v1/object/${bucket}/${path}`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('apikey', supabaseKey())
    xhr.setRequestHeader('Content-Type', file.type || 'video/mp4')
    xhr.setRequestHeader('x-upsert', 'true')
    xhr.setRequestHeader('cache-control', 'max-age=3600')
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload_${xhr.status}`)))
    xhr.onerror = () => reject(new TypeError('Failed to fetch'))
    xhr.send(file)
  })
}

export function startUpload(ad: NewAd) {
  if (state.kind === 'uploading') return
  const id = crypto.randomUUID()
  const title = ad.title.trim()
  set({ kind: 'uploading', title, progress: 0 })
  window.addEventListener('beforeunload', warnBeforeLeaving)
  void (async () => {
    try {
      const thumbPath = `${id}/thumb.jpg`
      const thumb = await supabase.storage.from(THUMB_BUCKET).upload(thumbPath, ad.thumbnail, { contentType: 'image/jpeg', upsert: true })
      if (thumb.error) throw thumb.error
      await uploadWithProgress(VIDEO_BUCKET, `${id}/video.mp4`, ad.file, (progress) => set({ kind: 'uploading', title, progress }))
      await api.insertAd({
        id,
        title,
        brand: ad.brand.trim(),
        description: ad.description?.trim() || null,
        category: ad.category,
        video_path: `${id}/video.mp4`,
        thumbnail_path: thumbPath,
        duration_ms: ad.durationMs,
        width: ad.width,
        height: ad.height,
        points_reward: ad.pointsReward,
        max_rewarded_ratings: ad.maxRewardedRatings,
        website_url: ad.websiteUrl,
        is_active: false,
      })
      set({ kind: 'done', adId: id, title })
    } catch (error) {
      await supabase.storage.from(VIDEO_BUCKET).remove([`${id}/video.mp4`]).catch(() => undefined)
      await supabase.storage.from(THUMB_BUCKET).remove([`${id}/thumb.jpg`]).catch(() => undefined)
      set({ kind: 'failed', error })
    } finally {
      window.removeEventListener('beforeunload', warnBeforeLeaving)
    }
  })()
}
