import { lazy, Suspense } from 'react'
import { t } from '../i18n'
import { Blocked } from '../screens/Blocked'
import { Comments } from '../screens/Comments'
import { Feed } from '../screens/Feed'
import { History } from '../screens/History'
import { PointsHistory } from '../screens/PointsHistory'
import { Profile } from '../screens/Profile'
import { Rate } from '../screens/Rate'
import { Settings } from '../screens/Settings'
import { Watch } from '../screens/Watch'
import { Icon, type IconName } from './icons'
import { Link } from './Link'
import { navigate, parseRoute, paths, useUrl, type Route } from './router'
import { useStatus } from './store'
import { Loading, MessageBox, PointsBadge } from './ui'

// Admin code is only downloaded by the admin.
const Admin = lazy(() => import('../admin/Admin'))

type Tab = 'feed' | 'history' | 'profile' | 'settings'

const TABS: { tab: Tab; path: string; icon: IconName; label: () => string }[] = [
  { tab: 'feed', path: paths.feed(), icon: 'ads', label: () => t('tab_ads') },
  { tab: 'history', path: paths.history(), icon: 'history', label: () => t('tab_history') },
  { tab: 'profile', path: paths.profile(), icon: 'person', label: () => t('tab_profile') },
  { tab: 'settings', path: paths.settings(), icon: 'settings', label: () => t('tab_settings') },
]

function tabOf(route: Route): Tab | null {
  switch (route.page) {
    case 'feed':
    case 'watch':
    case 'rate':
    case 'comments':
      return 'feed'
    case 'history':
      return 'history'
    case 'profile':
    case 'points':
      return 'profile'
    case 'settings':
    case 'blocked':
    case 'admin':
    case 'adNew':
    case 'adEdit':
    case 'adStats':
    case 'adPreview':
    case 'reports':
    case 'appSettings':
      return 'settings'
    default:
      return null
  }
}

function Tabs({ current }: { current: Tab | null }) {
  return (
    <>
      {TABS.map(({ tab, path, icon, label }) => (
        <Link key={tab} to={path} className="tab" aria-current={current === tab ? 'page' : undefined}>
          <Icon name={icon} />
          <span>{label()}</span>
        </Link>
      ))}
    </>
  )
}

export function Shell() {
  const url = useUrl()
  const route = parseRoute(url)
  const status = useStatus()
  const current = tabOf(route)

  return (
    <div className="shell">
      <header className="topbar">
        <Link to={paths.feed()} className="brand">
          <img src="/icons/icon.svg" alt="" />
          AdRate
        </Link>
        <nav className="tabs" aria-label="AdRate">
          <Tabs current={current} />
        </nav>
        <span className="spacer" />
        {status && <PointsBadge points={status.balance} label={t('profile_balance')} />}
      </header>
      <main className="content">
        <Page route={route} isAdmin={status?.role === 'admin'} />
      </main>
      <nav className="bottom-nav" aria-label="AdRate">
        <Tabs current={current} />
      </nav>
    </div>
  )
}

function Page({ route, isAdmin }: { route: Route; isAdmin: boolean }) {
  switch (route.page) {
    case 'feed':
      return <Feed />
    case 'history':
      return <History />
    case 'profile':
      return <Profile />
    case 'points':
      return <PointsHistory />
    case 'settings':
      return <Settings />
    case 'blocked':
      return <Blocked />
    case 'watch':
      return <Watch key={route.adId} adId={route.adId} />
    case 'rate':
      return <Rate key={route.viewId} adId={route.adId} viewId={route.viewId} />
    case 'comments':
      return <Comments key={route.adId} adId={route.adId} justRatedPoints={route.justRatedPoints} />
    case 'admin':
    case 'adNew':
    case 'adEdit':
    case 'adStats':
    case 'adPreview':
    case 'reports':
    case 'appSettings':
      if (!isAdmin) return <NotFound />
      return (
        <Suspense fallback={<Loading />}>
          <Admin route={route} />
        </Suspense>
      )
    case 'notFound':
      return <NotFound />
  }
}

function NotFound() {
  return <MessageBox icon="info" text={t('page_not_found')} action={t('go_home')} onAction={() => navigate(paths.feed())} />
}
