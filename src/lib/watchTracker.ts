/**
 * Counts the time an ad was actually playing (paused and buffering time excluded), as a client check before asking
 * the server to confirm the view (WatchTracker.kt, SPEC §7.2). [clock] is monotonic milliseconds.
 */
export class WatchTracker {
  private playingSince: number | null = null
  private accumulatedMs = 0

  constructor(private readonly clock: () => number = () => performance.now()) {}

  onPlayingChanged(isPlaying: boolean) {
    const now = this.clock()
    if (isPlaying && this.playingSince === null) {
      this.playingSince = now
    } else if (!isPlaying && this.playingSince !== null) {
      this.accumulatedMs += Math.max(0, now - this.playingSince)
      this.playingSince = null
    }
  }

  watchedMs(): number {
    return this.accumulatedMs + (this.playingSince === null ? 0 : Math.max(0, this.clock() - this.playingSince))
  }

  /** Some slack for the player's own timing; the server applies the strict check. */
  watchedEnough(durationMs: number, ratio = WatchTracker.REQUIRED_RATIO): boolean {
    return this.watchedMs() >= Math.floor(durationMs * ratio)
  }

  reset() {
    this.playingSince = null
    this.accumulatedMs = 0
  }

  static readonly REQUIRED_RATIO = 0.9
}
