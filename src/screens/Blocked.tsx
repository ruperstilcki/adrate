import { paths } from '../app/router'
import { Avatar, LoadContent, MessageBox, PageHeader, toast, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'

/** Users whose comments are hidden from me (BlockedUsersScreen.kt). */
export function Blocked() {
  const { value, reload, update } = useLoad(() => api.blockedUsers(), [])

  const unblock = async (user: api.BlockedUser) => {
    try {
      await api.setUserBlocked(user.user_id, false)
      update((list) => list.filter((u) => u.user_id !== user.user_id))
    } catch (error) {
      toast(errorMessage(error))
    }
  }

  return (
    <>
      <PageHeader title={t('settings_blocked_users')} back={paths.settings()} />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(users) =>
          users.length === 0 ? (
            <MessageBox icon="block" text={t('blocked_empty')} />
          ) : (
            <ul className="list card">
              {users.map((u) => (
                <li key={u.user_id} className="list-item" style={{ cursor: 'default' }}>
                  <Avatar name={u.display_name} url={u.avatar_url} />
                  <span className="grow">{u.display_name}</span>
                  <button type="button" className="btn text" onClick={() => void unblock(u)}>
                    {t('blocked_unblock')}
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </LoadContent>
    </>
  )
}
