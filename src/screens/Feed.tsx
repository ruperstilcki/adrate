import { useEffect } from 'react'
import { Icon } from '../app/icons'
import { navigate, paths } from '../app/router'
import { refreshStatus, useStatus } from '../app/store'
import { labels, LoadContent, MessageBox, MeterBar, PageHeader, PointsBadge, Thumbnail, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { formatDuration } from '../lib/format'

/** Ads still to rate, newest first (FeedScreen.kt). */
export function Feed() {
  const status = useStatus()
  const { value, reload } = useLoad(async () => {
    const [ads] = await Promise.all([api.feed(), refreshStatus().catch(() => undefined)])
    return ads
  }, [])

  // Like Android's resume: coming back to the tab shows what changed on the phone meanwhile.
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'visible') void reload(true).catch(() => undefined)
    }
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [reload])

  const capReached = status ? status.rated_today >= status.daily_cap : false

  return (
    <>
      <PageHeader
        title={t('tab_ads')}
        actions={
          <button type="button" className="icon-btn" onClick={() => void reload()} aria-label={t('action_refresh')} title={t('action_refresh')}>
            <Icon name="refresh" />
          </button>
        }
      />
      {status && <DailyProgress status={status} />}
      <LoadContent load={value} onRetry={() => void reload()}>
        {(ads) =>
          ads.length === 0 ? (
            <MessageBox text={t('feed_empty')} action={t('action_refresh')} onAction={() => void reload()} />
          ) : (
            <div className="feed">
              {ads.map((ad) => (
                <AdCard key={ad.id} ad={ad} capReached={capReached} />
              ))}
            </div>
          )
        }
      </LoadContent>
    </>
  )
}

function DailyProgress({ status }: { status: api.MyStatus }) {
  const cap = Math.max(1, status.daily_cap)
  return (
    <div className="daily">
      <p>{t('feed_today', status.rated_today, cap)}</p>
      <MeterBar value={status.rated_today / cap} label={t('feed_today', status.rated_today, cap)} />
      {status.rated_today >= cap && <p className="small muted" style={{ marginTop: 6, fontWeight: 400 }}>{t('feed_cap_reached')}</p>}
    </div>
  )
}

function AdCard({ ad, capReached }: { ad: api.FeedAd; capReached: boolean }) {
  const pending = ad.pending_view_id
  const target = pending ? paths.rate(ad.id, pending) : paths.watch(ad.id)
  return (
    <a
      href={target}
      className="card feed-card"
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        navigate(target)
      }}
    >
      <div style={{ position: 'relative' }}>
        <Thumbnail path={ad.thumbnail_path} />
        <span className="play" aria-hidden="true">
          <Icon name={pending ? 'star' : 'play'} size={32} />
        </span>
        <span className="duration">{formatDuration(ad.duration_ms)}</span>
      </div>
      <div className="body">
        <h2>{ad.title}</h2>
        <span className="muted small">{ad.brand}</span>
        <div className="meta">
          <span className="chip">{labels.category(ad.category)}</span>
          <span className="spacer" />
          {ad.points_reward > 0 && !capReached && <PointsBadge points={ad.points_reward} />}
        </div>
        {pending && <span className="rate-now">{t('feed_rate_now')}</span>}
      </div>
    </a>
  )
}
