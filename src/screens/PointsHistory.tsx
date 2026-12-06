import { paths } from '../app/router'
import { labels, LoadContent, MessageBox, PageHeader, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { formatDateTime, formatNumber } from '../lib/format'

/** Every change of the balance, newest first (PointsHistoryScreen.kt). */
export function PointsHistory() {
  const { value, reload } = useLoad(() => api.pointsHistory(), [])
  return (
    <>
      <PageHeader title={t('profile_points_history')} back={paths.profile()} />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(entries) =>
          entries.length === 0 ? (
            <MessageBox icon="coin" text={t('points_history_empty')} />
          ) : (
            <div>
              {entries.map((e) => (
                <div key={e.id} className="ledger-row">
                  <div className="grow">
                    <div>{labels.ledgerReason(e.reason)}</div>
                    {e.note && <div className="small muted">{e.note}</div>}
                    <div className="small muted">{formatDateTime(e.created_at)}</div>
                  </div>
                  <span className={`delta ${e.delta >= 0 ? 'plus' : 'minus'}`}>
                    {e.delta >= 0 ? '+' : '−'}
                    {formatNumber(Math.abs(e.delta))}
                  </span>
                </div>
              ))}
            </div>
          )
        }
      </LoadContent>
    </>
  )
}
