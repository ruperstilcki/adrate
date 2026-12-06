import { useEffect, useState } from 'react'
import { t, useLang } from '../i18n'
import { configured } from '../lib/supabase'
import { Onboarding } from '../screens/Onboarding'
import { SignIn } from '../screens/SignIn'
import { Shell } from './Shell'
import { refreshAll, useConfig, useStatus } from './store'
import { ErrorBox, InfoScreen, Loading, ToastHost } from './ui'
import { signOut, useAccount } from './useAccount'

/**
 * What the user sees before the app proper (AuthGate.kt): not configured, sign-in, banned, onboarding
 * (new user or new terms), or the app.
 */
export function App() {
  useLang()
  return (
    <>
      <Gate />
      <ToastHost />
    </>
  )
}

function Gate() {
  const account = useAccount()
  if (!configured) return <InfoScreen icon="block" title={t('not_configured_title')} text={t('not_configured_text')} />
  if (account.status === 'loading') return <Loading />
  if (account.status === 'signedOut') return <SignIn redirectError={account.error} />
  return <SignedIn key={account.userId} />
}

function SignedIn() {
  const [load, setLoad] = useState<{ state: 'loading' } | { state: 'error'; error: unknown } | { state: 'ready' }>({ state: 'loading' })
  const status = useStatus()
  const config = useConfig()

  const reload = () => {
    setLoad({ state: 'loading' })
    refreshAll().then(
      () => setLoad({ state: 'ready' }),
      (error: unknown) => setLoad({ state: 'error', error }),
    )
  }
  useEffect(reload, [])

  if (load.state === 'loading' || (load.state === 'ready' && (!status || !config))) return <Loading />
  if (load.state === 'error') return <ErrorBox error={load.error} onRetry={reload} />
  if (!status || !config) return <Loading />
  if (status.banned) {
    return <InfoScreen icon="block" title={t('banned_title')} text={t('banned_text')} action={t('settings_sign_out')} onAction={() => void signOut()} />
  }
  if (!status.terms_ok) return <Onboarding initialName={status.display_name} termsVersion={config.terms_version} />
  return <Shell />
}
