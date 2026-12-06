/** What the editor learns from a picked file (VideoMetadata.kt): duration, size and a JPEG frame for the thumbnail. */
export interface VideoMetadata {
  durationMs: number
  width: number | null
  height: number | null
  hasVideo: boolean
  thumbnail: Blob | null
}

const THUMB_MAX = 720

export async function readVideoMetadata(file: File): Promise<VideoMetadata | null> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.preload = 'auto'
  video.playsInline = true
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('unreadable'))
      video.src = url
    })
    const durationMs = Math.round(video.duration * 1000)
    if (!Number.isFinite(durationMs)) return null
    const width = video.videoWidth || null
    const height = video.videoHeight || null
    let thumbnail: Blob | null = null
    if (width && height) {
      // 1 s in, or the middle of a very short clip.
      const at = Math.min(1, video.duration / 2)
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve()
        video.currentTime = at
      })
      const scale = Math.min(1, THUMB_MAX / Math.max(width, height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
      thumbnail = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    }
    return { durationMs, width, height, hasVideo: Boolean(width && height), thumbnail }
  } catch {
    return null
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
