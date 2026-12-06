import { describe, expect, it } from 'vitest'
import { normalizeWebsite, websiteHost } from './website'

describe('normalizeWebsite', () => {
  it('adds https and lowercases the host only', () => {
    expect(normalizeWebsite('  Example.com/Summer?Ref=AdRate ')).toBe('https://example.com/Summer?Ref=AdRate')
    expect(normalizeWebsite('https://shop.example.co.uk:8443/a#b')).toBe('https://shop.example.co.uk:8443/a#b')
  })

  it('turns http into https', () => {
    expect(normalizeWebsite('http://example.com')).toBe('https://example.com')
  })

  it('treats blank as no website', () => {
    expect(normalizeWebsite('   ')).toBeNull()
  })

  it.each([
    'ftp://example.com', 'javascript:alert(1)', 'mailto:ana@example.com', 'localhost', 'https://localhost',
    'https://bank.com@evil.example', 'example .com', 'https://', '.com', `https://example.com/${'a'.repeat(500)}`,
  ])('refuses %s', (input) => {
    expect(normalizeWebsite(input)).toBeUndefined()
  })
})

describe('websiteHost', () => {
  it('shows the host without www', () => {
    expect(websiteHost('https://www.example.com/offer?x=1')).toBe('example.com')
    expect(websiteHost('https://shop.example.com:8443')).toBe('shop.example.com')
  })
})
