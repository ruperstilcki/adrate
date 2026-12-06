import { describe, expect, it } from 'vitest'
import { systemLang } from './index'

describe('systemLang', () => {
  it('picks Serbian for sr and neighbouring languages', () => {
    expect(systemLang(['sr-Latn-RS', 'en'])).toBe('sr')
    expect(systemLang(['hr-HR'])).toBe('sr')
    expect(systemLang(['de-DE', 'sr'])).toBe('sr')
  })
  it('falls back to English', () => {
    expect(systemLang(['en-US'])).toBe('en')
    expect(systemLang([])).toBe('en')
  })
})
