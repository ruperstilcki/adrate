import { Icon } from '../app/icons'
import { Link } from '../app/Link'
import { paths } from '../app/router'
import { labels, LoadContent, MessageBox, PageHeader, PointsBadge, SiteLink, StarsDisplay, Thumbnail, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { formatDate } from '../lib/format'

/** Every ad the user rated, newest first (HistoryScreen.kt). */
export function History() {
  const { value, reload } = useLoad(() => api.myRatings(), [])
  return (
    <>
      <PageHeader title={t('tab_history')} />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(ratings) =>
          ratings.length === 0 ? (
            <MessageBox icon="history" text={t('history_empty')} />
          ) : (
            <div>
              {ratings.map((r) => (
                <div key={r.rating_id} className="rating-item">
                <Link to={paths.comments(r.ad_id)} className="rating-row">
                  <Thumbnail path={r.thumbnail_path} />
                  <div className="grow">
                    <div className="title">{r.title}</div>
                    <div className="small muted">{r.brand}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0' }}>
                      <StarsDisplay value={r.stars} />
                      <span style={{ color: r.liked ? 'var(--like)' : 'var(--dislike)' }}>
                        <Icon name={r.liked ? 'thumbUp' : 'thumbDown'} size={16} />
                        <span className="visually-hidden">{r.liked ? t('rate_like') : t('rate_dislike')}</span>
                      </span>
                      {r.points_awarded > 0 && <PointsBadge points={r.points_awarded} />}
                    </div>
                    {r.tags.length > 0 && <div className="small muted">{r.tags.map(labels.tag).join(' · ')}</div>}
                    {r.reason && <p className="small reason">“{r.reason}”</p>}
                    <div className="small muted">{formatDate(r.created_at)}</div>
                  </div>
                </Link>
                {r.website_url && (
                  <div className="rating-site">
                    <SiteLink adId={r.ad_id} url={r.website_url} compact />
                  </div>
                )}
                </div>
              ))}
            </div>
          )
        }
      </LoadContent>
    </>
  )
}
