import { describe, expect, it } from 'vitest'
import { WatchTracker } from './watchTracker'

describe('WatchTracker (same rules as WatchTracker.kt)', () => {
  it('counts only playing time', () => {
    let now = 0
    const tracker = new WatchTracker(() => now)
    tracker.onPlayingChanged(true)
    now = 4_000
    tracker.onPlayingChanged(false)
    now = 60_000 // paused for almost a minute
    tracker.onPlayingChanged(true)
    now = 65_000
    expect(tracker.watchedMs()).toBe(9_000)
  })
  it('ignores repeated events', () => {
    let now = 0
    const tracker = new WatchTracker(() => now)
    tracker.onPlayingChanged(true)
    now = 1_000
    tracker.onPlayingChanged(true)
    now = 2_000
    tracker.onPlayingChanged(false)
    tracker.onPlayingChanged(false)
    expect(tracker.watchedMs()).toBe(2_000)
  })
  it('needs 90 % of the duration', () => {
    let now = 0
    const tracker = new WatchTracker(() => now)
    tracker.onPlayingChanged(true)
    now = 17_999
    expect(tracker.watchedEnough(20_000)).toBe(false)
    now = 18_000
    expect(tracker.watchedEnough(20_000)).toBe(true)
    tracker.reset()
    expect(tracker.watchedMs()).toBe(0)
  })
})
