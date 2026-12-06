import { useState } from 'react'
import { paths } from '../app/router'
import { ConfirmDialog, labels, LoadContent, MessageBox, PageHeader, toast, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'
import { formatDateTime } from '../lib/format'

/** Reported comments: hide, dismiss the reports, suspend the author (ReportsScreen.kt). */
export function Reports() {
  const { value, reload } = useLoad(() => api.adminReports(), [])
  const [banTarget, setBanTarget] = useState<api.ReportRow | null>(null)

  const act = async (action: () => Promise<void>) => {
    try {
      await action()
      await reload(true)
    } catch (error) {
      toast(errorMessage(error))
    }
  }

  return (
    <>
      <PageHeader title={t('admin_reports')} back={paths.admin()} />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(reports) =>
          reports.length === 0 ? (
            <MessageBox icon="flag" text={t('reports_empty')} />
          ) : (
            <div className="stack">
              {reports.map((r) => (
                <article key={r.comment_id} className="card report">
                  <div className="small muted">{r.ad_title}</div>
                  <div style={{ fontWeight: 600 }}>
                    {r.author_name}
                    {r.author_banned && ` · ${t('reports_banned')}`}
                  </div>
                  <p className="body">{r.body}</p>
                  <div className="small muted">
                    {t('reports_meta', r.open_reports, r.reasons.map(labels.reportReason).join(', '), formatDateTime(r.last_reported_at))}
                  </div>
                  {r.hidden && <div className="small" style={{ color: 'var(--error)' }}>{t('reports_hidden')}</div>}
                  <div className="actions">
                    <button type="button" className="btn outlined" onClick={() => void act(() => api.adminSetCommentHidden(r.comment_id, !r.hidden))}>
                      {r.hidden ? t('reports_unhide') : t('reports_hide')}
                    </button>
                    <button type="button" className="btn outlined" onClick={() => void act(() => api.adminResolveReports(r.comment_id))}>
                      {t('reports_dismiss')}
                    </button>
                    <button
                      type="button"
                      className={r.author_banned ? 'btn outlined' : 'btn text danger'}
                      onClick={() => (r.author_banned ? void act(() => api.adminSetBanned(r.author_id, false)) : setBanTarget(r))}
                    >
                      {r.author_banned ? t('reports_unban') : t('reports_ban')}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        }
      </LoadContent>
      <ConfirmDialog
        open={banTarget !== null}
        title={t('reports_ban_title', banTarget?.author_name ?? '')}
        text={t('reports_ban_text')}
        confirm={t('reports_ban')}
        danger
        onClose={() => setBanTarget(null)}
        onConfirm={() => {
          const r = banTarget!
          setBanTarget(null)
          void act(() => api.adminSetBanned(r.author_id, true))
        }}
      />
    </>
  )
}
