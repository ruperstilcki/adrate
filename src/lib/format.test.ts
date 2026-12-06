import { describe, expect, it } from 'vitest'
import { formatDuration } from './format'

describe('formatDuration', () => {
  it('rounds up to whole seconds, like Android', () => {
    expect(formatDuration(18_023)).toBe('0:19')
    expect(formatDuration(18_000)).toBe('0:18')
    expect(formatDuration(119_600)).toBe('2:00')
    expect(formatDuration(-1)).toBe('0:00')
  })
})
