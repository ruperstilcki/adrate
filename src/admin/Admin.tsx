import type { Route } from '../app/router'
import { AdEditor } from './AdEditor'
import { AdminHome } from './AdminHome'
import { AdPreview } from './AdPreview'
import { AdStats } from './AdStats'
import { AppSettings } from './AppSettings'
import { Reports } from './Reports'

/** Admin screens (SPEC §11, web §5); loaded only for the admin. The server checks the role on every call. */
export default function Admin({ route }: { route: Route }) {
  switch (route.page) {
    case 'adNew':
      return <AdEditor adId={null} />
    case 'adEdit':
      return <AdEditor key={route.adId} adId={route.adId} />
    case 'adStats':
      return <AdStats key={route.adId} adId={route.adId} />
    case 'adPreview':
      return <AdPreview key={route.adId} adId={route.adId} />
    case 'reports':
      return <Reports />
    case 'appSettings':
      return <AppSettings />
    default:
      return <AdminHome />
  }
}
