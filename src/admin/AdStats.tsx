import { Icon } from '../app/icons'
import { Link } from '../app/Link'
import { paths } from '../app/router'
import { labels, LoadContent, MeterBar, PageHeader, SiteLink, StarsDisplay, Switch, Thumbnail, toast, useLoad } from '../app/ui'
import { t, tp } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'
import { formatDateTime, formatDuration, formatNumber, formatPercent } from '../lib/format'

/** One ad's numbers: summary, views, tags, age, gender and written reasons (AdStatsScreen.kt). */
export function AdStats({ adId }: { adId: string }) {
  const { value, reload, update } = useLoad(async () => {
    const [ad, details] = await Promise.all([api.ad(adId), api.adminAdDetails(adId)])
    return { ad, details }
  }, [adId])

  const setActive = async (active: boolean) => {
    try {
      await api.setAdActive(adId, active)
      update((d) => ({ ...d, ad: { ...d.ad, is_active: active } }))
    } catch (error) {
      toast(errorMessage(error))
    }
  }

  return (
    <LoadContent load={value} onRetry={() => void reload()}>
      {({ ad, details: d }) => {
        const s = d.summary
        const v = d.views
        const completion = v.started > 0 ? Math.round((v.completed * 100) / v.started) : 0
        const maxHist = Math.max(1, ...s.histogram)
        const tags = Object.entries(d.tags).sort((a, b) => b[1] - a[1])
        const maxTag = Math.max(1, ...tags.map(([, n]) => n))
        return (
          <>
            <PageHeader
              title={ad.title}
              back={paths.admin()}
              actions={
                <>
                  <Link to={paths.adPreview(adId)} className="icon-btn" aria-label={t('admin_preview')} title={t('admin_preview')}>
                    <Icon name="play" />
                  </Link>
                  <Link to={paths.adEdit(adId)} className="icon-btn" aria-label={t('editor_edit_title')} title={t('editor_edit_title')}>
                    <Icon name="edit" />
                  </Link>
                </>
              }
            />
            <section className="card admin-ad">
              <Thumbnail path={ad.thumbnail_path} />
              <div className="grow stack" style={{ gap: 6 }}>
                <div className="small muted">
                  {ad.brand} · {formatDuration(ad.duration_ms)} · {tp('points', ad.points_reward)} · {labels.category(ad.category)}
                </div>
                <div className="row-between">
                  <span>{ad.is_active ? t('admin_active') : t('admin_inactive')}</span>
                  <Switch checked={ad.is_active} onChange={(on) => void setActive(on)} label={t('editor_active')} />
                </div>
              </div>
            </section>

            <section className="card card-pad" style={{ marginTop: 12 }}>
              <div className="summary">
                <div>
                  <div className="big">{formatNumber(s.avg_stars, 2)}</div>
                  <StarsDisplay value={s.avg_stars} size={20} />
                  <div className="small muted">{tp('ratings', s.ratings)}</div>
                </div>
                <div className="histogram">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const n = s.histogram[star - 1] ?? 0
                    return (
                      <div key={star} className="row">
                        <span>{star}</span>
                        <MeterBar value={n / maxHist} label={tp('stars', star)} />
                        <span className="muted">{n}</span>
                      </div>
                    )
                  })}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--like)' }}>{formatPercent(s.like_ratio)}</div>
                  <div className="small muted">{t('summary_like_ratio')}</div>
                </div>
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>{t('stats_views', v.started, v.completed, v.abandoned, completion)}</p>
              {ad.website_url && (
                <div className="row-between" style={{ marginTop: 8, flexWrap: 'wrap', gap: 8 }}>
                  <span className="small muted">{t('stats_site_visits', d.site_visits ?? 0)}</span>
                  {/* The admin's own clicks are not counted. */}
                  <SiteLink adId={adId} url={ad.website_url} record={false} compact />
                </div>
              )}
            </section>

            <h2 className="section-title">{t('stats_tags')}</h2>
            {tags.length === 0 ? (
              <p className="small muted">{t('stats_no_tags')}</p>
            ) : (
              <div className="bars">
                {tags.map(([tag, n]) => (
                  <div key={tag} className="row">
                    <span>{labels.tag(tag)}</span>
                    <MeterBar value={n / maxTag} label={labels.tag(tag)} />
                    <span className="num">{n}</span>
                  </div>
                ))}
              </div>
            )}

            <Segments title={t('stats_age')} segments={d.age_bands} label={(k) => (k === 'unknown' ? t('gender_unknown') : k)} />
            <Segments title={t('stats_gender')} segments={d.genders} label={(k) => labels.gender(k === 'unknown' ? null : k)} />

            <h2 className="section-title">{t('stats_reasons', d.reasons.length)}</h2>
            {d.reasons.length === 0 ? (
              <p className="small muted">{t('stats_no_reasons')}</p>
            ) : (
              <div>
                {d.reasons.map((r, i) => (
                  <div key={i} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                    <div className="grow">
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <StarsDisplay value={r.stars} size={14} />
                        <span style={{ color: r.liked ? 'var(--like)' : 'var(--dislike)' }}>
                          <Icon name={r.liked ? 'thumbUp' : 'thumbDown'} size={14} />
                        </span>
                        <span className="small muted">{formatDateTime(r.created_at)}</span>
                      </div>
                      <p style={{ overflowWrap: 'anywhere' }}>{r.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )
      }}
    </LoadContent>
  )
}

function Segments({ title, segments, label }: { title: string; segments: Record<string, api.SegmentStats>; label: (key: string) => string }) {
  const entries = Object.entries(segments)
  if (entries.length === 0) return null
  const max = Math.max(1, ...entries.map(([, s]) => s.ratings))
  return (
    <>
      <h2 className="section-title">{title}</h2>
      <div className="bars">
        {entries.map(([key, s]) => (
          <div key={key} className="row">
            <span>{label(key)}</span>
            <MeterBar value={s.ratings / max} label={label(key)} />
            <span className="num">
              {formatNumber(s.avg_stars, 1)} ({s.ratings})
            </span>
          </div>
        ))}
      </div>
    </>
  )
}
