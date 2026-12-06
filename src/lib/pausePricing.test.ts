import { describe, expect, it } from 'vitest'
import { minimumPricePoints, type PauseInputs } from './pausePricing'

const base: PauseInputs = { hours: 1, ratingsPerHour: 20, maxRatingsPerDay: 30, everyN: 2, ecpmUsd: 2, pointValueUsd: 0.001, margin: 2 }

describe('minimumPricePoints (same as PausePricing.kt)', () => {
  it('prices one hour from the ads it skips', () => {
    // 20 ratings / 2 = 10 ads × $0.002 = $0.02 × 2 = $0.04 = 40 points
    expect(minimumPricePoints(base)).toBe(40)
  })
  it('caps a long pause by the daily limit', () => {
    // min(480, 30) = 30 ratings / 2 = 15 ads × $0.002 × 2 / 0.001 = 60 points
    expect(minimumPricePoints({ ...base, hours: 24 })).toBe(60)
  })
  it('never goes below one point', () => {
    expect(minimumPricePoints({ ...base, ecpmUsd: 0 })).toBe(1)
  })
})
