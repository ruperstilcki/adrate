import { describe, expect, it } from 'vitest'
import { levelFor, levelProgress } from './levels'

describe('levels (same as Levels.kt)', () => {
  it('starts at level 1', () => {
    expect(levelFor(0)).toEqual({ number: 1, currentFloor: 0, nextThreshold: 100 })
    expect(levelFor(-5).number).toBe(1)
  })
  it('moves up exactly at a threshold', () => {
    expect(levelFor(99).number).toBe(1)
    expect(levelFor(100).number).toBe(2)
    expect(levelFor(50_000)).toEqual({ number: 10, currentFloor: 50_000, nextThreshold: null })
  })
  it('measures progress inside the level', () => {
    expect(levelProgress(levelFor(200), 200)).toBe(0.5)
    expect(levelProgress(levelFor(60_000), 60_000)).toBe(1)
  })
})
