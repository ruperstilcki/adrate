import { useSyncExternalStore } from 'react'

export type Route =
  | { page: 'feed' }
  | { page: 'history' }
  | { page: 'profile' }
  | { page: 'points' }
  | { page: 'settings' }
  | { page: 'blocked' }
  | { page: 'watch'; adId: string }
  | { page: 'rate'; adId: string; viewId: string }
  | { page: 'comments'; adId: string; justRatedPoints: number | null }
  | { page: 'admin' }
  | { page: 'adNew' }
  | { page: 'adEdit'; adId: string }
  | { page: 'adStats'; adId: string }
  | { page: 'adPreview'; adId: string }
  | { page: 'reports' }
  | { page: 'appSettings' }
  | { page: 'notFound' }

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** Asked before Back or a link leaves the page (the watch screen). Returning false keeps the user here. */
let guard: (() => boolean) | null = null
export const setNavigationGuard = (next: (() => boolean) | null) => {
  guard = next
}

const currentUrl = () => location.pathname + location.search
/** The URL on screen, so a refused Back can put it back. Set when the first screen subscribes. */
let shownPath = ''

const onPopState = () => {
  if (guard && !guard()) {
    history.pushState({ depth: depth() + 1 }, '', shownPath)
    return
  }
  shownPath = currentUrl()
  emit()
}

const subscribe = (listener: () => void) => {
  if (listeners.size === 0) {
    shownPath = currentUrl()
    window.addEventListener('popstate', onPopState)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('popstate', onPopState)
  }
}

/** How deep inside the app this history entry is: 0 for the page the visit started on. */
const depth = () => (typeof history.state?.depth === 'number' ? (history.state.depth as number) : 0)

export function navigate(path: string, { replace = false, force = false } = {}) {
  if (!force && guard && !guard()) return
  if (replace) history.replaceState({ depth: depth() }, '', path)
  else history.pushState({ depth: depth() + 1 }, '', path)
  shownPath = path
  window.scrollTo(0, 0)
  emit()
}

/** Back inside the app; on the first page of a visit (a shared link, a reload) to [fallback] instead. */
export function goBack(fallback = '/') {
  if (depth() > 0) history.back()
  else navigate(fallback, { replace: true })
}

export function useUrl(): string {
  return useSyncExternalStore(subscribe, currentUrl)
}

const part = encodeURIComponent
export const paths = {
  feed: () => '/',
  history: () => '/history',
  profile: () => '/profile',
  points: () => '/profile/points',
  settings: () => '/settings',
  blocked: () => '/settings/blocked',
  watch: (adId: string) => `/watch/${part(adId)}`,
  rate: (adId: string, viewId: string) => `/rate/${part(adId)}?view=${part(viewId)}`,
  comments: (adId: string, justRatedPoints?: number) =>
    `/ad/${part(adId)}/comments${justRatedPoints === undefined ? '' : `?points=${justRatedPoints}`}`,
  admin: () => '/admin',
  adNew: () => '/admin/ads/new',
  adEdit: (adId: string) => `/admin/ads/${part(adId)}/edit`,
  adStats: (adId: string) => `/admin/ads/${part(adId)}/stats`,
  adPreview: (adId: string) => `/admin/ads/${part(adId)}/preview`,
  reports: () => '/admin/reports',
  appSettings: () => '/admin/settings',
}

export function parseRoute(url: string): Route {
  const [rawPath = '/', search = ''] = url.split('?')
  const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath
  const query = new URLSearchParams(search)
  const fixed: Record<string, Route> = {
    '/': { page: 'feed' },
    '/history': { page: 'history' },
    '/profile': { page: 'profile' },
    '/profile/points': { page: 'points' },
    '/settings': { page: 'settings' },
    '/settings/blocked': { page: 'blocked' },
    '/admin': { page: 'admin' },
    '/admin/ads/new': { page: 'adNew' },
    '/admin/reports': { page: 'reports' },
    '/admin/settings': { page: 'appSettings' },
  }
  const found = fixed[pathname]
  if (found) return found
  let m = /^\/watch\/([^/]+)$/.exec(pathname)
  if (m) return { page: 'watch', adId: decodeURIComponent(m[1]!) }
  m = /^\/rate\/([^/]+)$/.exec(pathname)
  if (m && query.get('view')) return { page: 'rate', adId: decodeURIComponent(m[1]!), viewId: query.get('view')! }
  m = /^\/ad\/([^/]+)\/comments$/.exec(pathname)
  if (m) {
    const points = query.get('points')
    return { page: 'comments', adId: decodeURIComponent(m[1]!), justRatedPoints: points !== null && /^\d+$/.test(points) ? Number(points) : null }
  }
  m = /^\/admin\/ads\/([^/]+)\/(edit|stats|preview)$/.exec(pathname)
  if (m) {
    const adId = decodeURIComponent(m[1]!)
    return m[2] === 'edit' ? { page: 'adEdit', adId } : m[2] === 'stats' ? { page: 'adStats', adId } : { page: 'adPreview', adId }
  }
  return { page: 'notFound' }
}
