import { describe, expect, it } from 'vitest'
import { AppError, errorCode } from './errors'

describe('errorCode', () => {
  it('reads the code the SQL function raised', () => {
    expect(errorCode({ message: 'already_rated', code: 'P0001' })).toBe('already_rated')
    expect(errorCode(new AppError('not_watched'))).toBe('not_watched')
  })
  it('treats fetch failures as network errors', () => {
    expect(errorCode(new TypeError('Failed to fetch'))).toBe('network')
    expect(errorCode({ message: 'TypeError: NetworkError when attempting to fetch resource.' })).toBe('network')
  })
  it('does not leak free text', () => {
    expect(errorCode({ message: 'duplicate key value violates unique constraint' })).toBe('unknown')
    expect(errorCode(null)).toBe('unknown')
  })
})
