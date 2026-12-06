import { useEffect, useState } from 'react'
import { configured, supabase } from '../lib/supabase'
import { clearStore } from './store'

export type Account =
  | { status: 'loading' }
  | { status: 'signedOut'; error: string | null }
  | { status: 'signedIn'; userId: string; email: string | null }

/** Google's error after a refused or failed redirect, e.g. ?error=access_denied&error_description=… */
function redirectError(): string | null {
  const params = new URLSearchParams(location.search + '&' + location.hash.slice(1))
  return params.get('error_description') ?? params.get('error')
}

/** Follows the Supabase session (SPEC §2). The PKCE code in the URL is exchanged by supabase-js on start. */
export function useAccount(): Account {
  const [account, setAccount] = useState<Account>({ status: 'loading' })

  useEffect(() => {
    if (!configured) return
    const failed = redirectError()
    if (failed) history.replaceState(history.state, '', location.pathname)
    let alive = true
    const apply = (user: { id: string; email?: string | null } | null | undefined) => {
      if (!alive) return
      if (user) setAccount((a) => (a.status === 'signedIn' && a.userId === user.id ? a : { status: 'signedIn', userId: user.id, email: user.email ?? null }))
      else {
        clearStore()
        setAccount({ status: 'signedOut', error: failed })
      }
    }
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user))
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  return account
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    // With the trailing slash, so it matches the "<origin>/**" entries in Supabase's Redirect URLs.
    options: { redirectTo: `${location.origin}/`, queryParams: { prompt: 'select_account' } },
  })
  if (error) throw error
}

/**
 * Signs out only this browser; the phone stays signed in (SPEC §2). With scope "local" supabase-js removes the
 * session before it calls the server, so this works offline too.
 */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' })
  clearStore()
}
