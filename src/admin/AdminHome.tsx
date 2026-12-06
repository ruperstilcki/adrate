import { useEffect } from 'react'
import { Icon } from '../app/icons'
import { Link } from '../app/Link'
import { navigate, paths } from '../app/router'
import { LoadContent, MessageBox, MeterBar, PageHeader, Thumbnail, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'
import { formatDuration, formatNumber } from '../lib/format'
import { acknowledgeUpload, useUpload } from './uploader'

/** Every ad with its numbers, the upload banner and the way to a new ad (AdminHomeScreen.kt). */
export function AdminHome() {
  const { value, reload } = useLoad(() => api.adminAdStats(), [])
  const upload = useUpload()

  // A finished upload shows up in the list without a manual refresh.
  useEffect(() => {
    if (upload.kind === 'done') void reload(true).catch(() => undefined)
  }, [upload.kind, reload])

  return (
    <>
      <PageHeader
        title={t('admin_title')}
        back={paths.settings()}
        actions={
          <>
            <Link to={paths.reports()} className="icon-btn" aria-label={t('admin_reports')} title={t('admin_reports')}>
              <Icon name="flag" />
            </Link>
            <Link to={paths.appSettings()} className="icon-btn" aria-label={t('admin_monetization')} title={t('admin_monetization')}>
              <Icon name="coin" />
            </Link>
            <Link to={paths.adNew()} className="btn filled" title={t('admin_new_ad')}>
              <Icon name="add" size={20} />
              <span className="label">{t('admin_new_ad')}</span>
            </Link>
          </>
        }
      />
      <UploadBanner />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(ads) =>
          ads.length === 0 ? (
            <MessageBox text={t('admin_no_ads')} />
          ) : (
            <div className="stack">
              {ads.map((ad) => (
                <Link key={ad.id} to={paths.adStats(ad.id)} className="card admin-ad" style={{ color: 'inherit', textDecoration: 'none' }}>
                  <Thumbnail path={ad.thumbnail_path} />
                  <div className="grow">
                    <div className="title">{ad.title}</div>
                    <div className="small muted">
                      {ad.brand} · {formatDuration(ad.duration_ms)}
                    </div>
                    <div className="small" style={{ margin: '4px 0' }}>
                      <span className={ad.is_active ? 'status-dot on' : 'status-dot'} />
                      {ad.is_active ? t('admin_active') : t('admin_inactive')}
                      {ad.ratings > 0 && ` · ★ ${formatNumber(ad.avg_stars, 1)}`}
                    </div>
                    <div className="small muted">{t('admin_row_numbers', ad.views_completed, ad.views_started, ad.ratings, ad.points_paid)}</div>
                  </div>
                </Link>
              ))}
            </div>
          )
        }
      </LoadContent>
    </>
  )
}

export function UploadBanner() {
  const upload = useUpload()
  if (upload.kind === 'idle') return null
  return (
    <div className="upload-banner" role="status">
      {upload.kind === 'uploading' && (
        <div className="grow stack" style={{ gap: 6 }}>
          <span>{t('upload_in_progress', upload.title)}</span>
          <MeterBar value={upload.progress} label={t('upload_in_progress', upload.title)} />
        </div>
      )}
      {upload.kind === 'done' && (
        <>
          <span className="grow">{t('upload_done')}</span>
          <button
            type="button"
            className="btn text"
            onClick={() => {
              acknowledgeUpload()
              navigate(paths.adPreview(upload.adId))
            }}
          >
            {t('action_open')}
          </button>
          <button type="button" className="btn text" onClick={acknowledgeUpload}>
            {t('action_ok')}
          </button>
        </>
      )}
      {upload.kind === 'failed' && (
        <>
          <span className="grow">{t('upload_failed', errorMessage(upload.error))}</span>
          <button type="button" className="btn text" onClick={acknowledgeUpload}>
            {t('action_ok')}
          </button>
        </>
      )}
    </div>
  )
}
