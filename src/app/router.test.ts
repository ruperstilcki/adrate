import { describe, expect, it } from 'vitest'
import { parseRoute, paths } from './router'

describe('parseRoute', () => {
  it('reads every path the app builds', () => {
    expect(parseRoute(paths.feed())).toEqual({ page: 'feed' })
    expect(parseRoute(paths.watch('a1'))).toEqual({ page: 'watch', adId: 'a1' })
    expect(parseRoute(paths.rate('a1', 'v1'))).toEqual({ page: 'rate', adId: 'a1', viewId: 'v1' })
    expect(parseRoute(paths.comments('a1', 5))).toEqual({ page: 'comments', adId: 'a1', justRatedPoints: 5 })
    expect(parseRoute(paths.comments('a1'))).toEqual({ page: 'comments', adId: 'a1', justRatedPoints: null })
    expect(parseRoute(paths.adEdit('a1'))).toEqual({ page: 'adEdit', adId: 'a1' })
    expect(parseRoute(paths.adStats('a1'))).toEqual({ page: 'adStats', adId: 'a1' })
    expect(parseRoute(paths.adPreview('a1'))).toEqual({ page: 'adPreview', adId: 'a1' })
    expect(parseRoute(paths.adNew())).toEqual({ page: 'adNew' })
    expect(parseRoute(paths.points())).toEqual({ page: 'points' })
  })
  it('ignores a trailing slash', () => {
    expect(parseRoute('/history/')).toEqual({ page: 'history' })
  })
  it('needs a view id to rate', () => {
    expect(parseRoute('/rate/a1')).toEqual({ page: 'notFound' })
  })
  it('keeps unknown paths apart', () => {
    expect(parseRoute('/nope')).toEqual({ page: 'notFound' })
  })
})
