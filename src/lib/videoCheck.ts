/** Rules for an uploaded ad video, the same as UploadValidator on Android (SPEC §11.2). */
export const MIN_DURATION_MS = 5_000
export const MAX_DURATION_MS = 120_000
export const MAX_BYTES = 50 * 1024 * 1024
export const WARN_BYTES = 20 * 1024 * 1024

export type VideoProblem = 'not_mp4' | 'no_video' | 'too_short' | 'too_long' | 'too_big'

export interface VideoCheck {
  problems: VideoProblem[]
  largeFileWarning: boolean
}

export function checkVideo(mimeType: string | null, hasVideo: boolean, durationMs: number, sizeBytes: number): VideoCheck {
  const problems: VideoProblem[] = []
  if (mimeType && mimeType !== 'video/mp4') problems.push('not_mp4')
  if (!hasVideo) problems.push('no_video')
  if (durationMs < MIN_DURATION_MS) problems.push('too_short')
  if (durationMs > MAX_DURATION_MS) problems.push('too_long')
  if (sizeBytes > MAX_BYTES) problems.push('too_big')
  return { problems, largeFileWarning: sizeBytes > WARN_BYTES && sizeBytes <= MAX_BYTES }
}
