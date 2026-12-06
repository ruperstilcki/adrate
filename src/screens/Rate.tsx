import { useState, type FormEvent } from 'react'
import { Icon } from '../app/icons'
import { navigate, paths } from '../app/router'
import { applyRatingResult } from '../app/store'
import { CheckRow, ErrorText, labels, PageHeader, SiteLink, StarInput, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'

/** Stars, like, tags and "why" after a confirmed view (RateScreen.kt). */
export function Rate({ adId, viewId }: { adId: string; viewId: string }) {
  // Only for the title; the rating itself needs just the view id.
  const { value: ad } = useLoad(() => api.ad(adId), [adId])
  const [stars, setStars] = useState(0)
  const [liked, setLiked] = useState<boolean | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [postPublicly, setPostPublicly] = useState(true)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const canSubmit = stars >= 1 && stars <= 5 && liked !== null && !sending && !done

  const toggleTag = (tag: string) =>
    setTags((old) => (old.includes(tag) ? old.filter((x) => x !== tag) : old.length < api.MAX_TAGS ? [...old, tag] : old))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setSending(true)
    setError(null)
    try {
      const result = await api.submitRating({ viewId, stars, liked: liked === true, tags, reason, postPublicly })
      applyRatingResult(result.balance, result.points_awarded)
      setDone(true)
      navigate(paths.comments(adId, result.points_awarded), { replace: true })
    } catch (err) {
      setError(err)
      setSending(false)
    }
  }

  const title = ad.state === 'ready' ? ad.data.title : ''
  const brand = ad.state === 'ready' ? ad.data.brand : ''

  return (
    <>
      <PageHeader title={t('rate_title')} back={paths.feed()} />
      <form className="rate-form" onSubmit={submit}>
        <div>
          <h2 style={{ fontSize: '1.375rem' }}>{title || ' '}</h2>
          <p className="muted">{brand}</p>
          {ad.state === 'ready' && ad.data.website_url && (
            <div style={{ marginTop: 8 }}>
              <SiteLink adId={adId} url={ad.data.website_url} />
            </div>
          )}
        </div>

        <h3>{t('rate_stars_question')}</h3>
        <StarInput value={stars} onChange={setStars} />

        <h3>{t('rate_like_question')}</h3>
        <div className="two-buttons">
          <button type="button" className={`btn outlined like${liked === true ? ' selected' : ''}`} aria-pressed={liked === true} onClick={() => setLiked(true)}>
            <Icon name="thumbUp" />
            {t('rate_like')}
          </button>
          <button type="button" className={`btn outlined dislike${liked === false ? ' selected' : ''}`} aria-pressed={liked === false} onClick={() => setLiked(false)}>
            <Icon name="thumbDown" />
            {t('rate_dislike')}
          </button>
        </div>

        <h3>{t('rate_tags_question')}</h3>
        <div className="chips">
          {api.TAGS.map((tag) => (
            <button key={tag} type="button" className="chip" aria-pressed={tags.includes(tag)} onClick={() => toggleTag(tag)}>
              {tags.includes(tag) && <Icon name="check" size={18} />}
              {labels.tag(tag)}
            </button>
          ))}
        </div>

        <label className="field">
          <span>{t('rate_reason')}</span>
          <textarea rows={3} maxLength={api.MAX_TEXT} placeholder={t('rate_reason_hint')} value={reason} onChange={(e) => setReason(e.target.value.slice(0, api.MAX_TEXT))} />
          <span className="counter">
            {reason.length}/{api.MAX_TEXT}
          </span>
        </label>
        <CheckRow checked={postPublicly} onChange={setPostPublicly}>
          {t('rate_post_publicly')}
        </CheckRow>

        <ErrorText error={error} />
        <button type="submit" className="btn filled big" disabled={!canSubmit}>
          {sending || done ? <span className="spinner small" aria-hidden="true" /> : t('rate_submit')}
        </button>
        {(stars === 0 || liked === null) && <p className="small muted">{t('rate_required_hint')}</p>}
      </form>
    </>
  )
}
