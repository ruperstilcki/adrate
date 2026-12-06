/**
 * Levels from lifetime earned points (SPEC §9.4), the same thresholds as Levels.kt. Lifetime points only grow,
 * so spending points never lowers the level.
 */
export const LEVEL_THRESHOLDS = [0, 100, 300, 700, 1_500, 3_000, 6_000, 12_000, 25_000, 50_000] as const

export interface Level {
  number: number
  currentFloor: number
  nextThreshold: number | null
}

export function levelFor(lifetimePoints: number): Level {
  const points = Math.max(0, lifetimePoints)
  let index = 0
  LEVEL_THRESHOLDS.forEach((threshold, i) => {
    if (points >= threshold) index = i
  })
  return { number: index + 1, currentFloor: LEVEL_THRESHOLDS[index]!, nextThreshold: LEVEL_THRESHOLDS[index + 1] ?? null }
}

/** Progress towards the next level, 0..1 (1 at the top level). */
export function levelProgress(level: Level, points: number): number {
  if (level.nextThreshold === null) return 1
  const span = Math.max(1, level.nextThreshold - level.currentFloor)
  return Math.min(1, Math.max(0, (points - level.currentFloor) / span))
}
