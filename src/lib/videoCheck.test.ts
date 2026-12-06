import { describe, expect, it } from 'vitest'
import { checkVideo, MAX_BYTES, WARN_BYTES } from './videoCheck'

describe('checkVideo (same rules as UploadValidator)', () => {
  it('accepts a normal clip', () => {
    expect(checkVideo('video/mp4', true, 30_000, 5_000_000)).toEqual({ problems: [], largeFileWarning: false })
  })
  it('lists every problem', () => {
    expect(checkVideo('video/webm', false, 4_999, MAX_BYTES + 1).problems).toEqual(['not_mp4', 'no_video', 'too_short', 'too_big'])
    expect(checkVideo('video/mp4', true, 120_001, 1).problems).toEqual(['too_long'])
  })
  it('only warns about a large file', () => {
    expect(checkVideo('video/mp4', true, 30_000, WARN_BYTES + 1)).toEqual({ problems: [], largeFileWarning: true })
  })
  it('trusts the content when the browser gives no type', () => {
    expect(checkVideo(null, true, 30_000, 1).problems).toEqual([])
  })
})
