/** Same as InterstitialPolicy.MIN_EVERY_N: AdMob allows at most one interstitial per two user actions. */
export const MIN_EVERY_N = 2

/**
 * Recommended price of an ad pause in points (PausePricing.kt, SPEC §9.2): the points a user pays must be worth at
 * least [margin] times the ad revenue the pause costs. The admin sets the real price; this only advises.
 */
export interface PauseInputs {
  hours: number
  /** Ratings per hour of a heavy user (who buys pauses), not the average. */
  ratingsPerHour: number
  /** The daily cap of rewarded ratings also caps how many ads a pause can skip. */
  maxRatingsPerDay: number
  everyN: number
  ecpmUsd: number
  /** Nominal value of one point. */
  pointValueUsd: number
  margin: number
}

export function expectedSkippedAds(i: PauseInputs): number {
  const ratings = Math.min(i.ratingsPerHour * i.hours, i.maxRatingsPerDay * Math.ceil(i.hours / 24))
  return ratings / Math.max(MIN_EVERY_N, i.everyN)
}

export function minimumPricePoints(i: PauseInputs): number {
  const forgoneUsd = (expectedSkippedAds(i) * i.ecpmUsd) / 1000
  const points = (i.margin * forgoneUsd) / i.pointValueUsd
  // Round up; tiny epsilon so 60.000000001 from floating point is still 60.
  return Math.max(1, Math.ceil(points - 1e-9))
}
