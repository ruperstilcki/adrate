import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../app/icons'
import { goBack, navigate, paths } from '../app/router'
import { ErrorText, labels, Loading, PageHeader, Switch, toast, ErrorBox } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { MAX_WEBSITE, normalizeWebsite } from '../lib/website'
import { checkVideo, MAX_BYTES, MAX_DURATION_MS, MIN_DURATION_MS, type VideoCheck, type VideoProblem } from '../lib/videoCheck'
import { startUpload, uploadRunning } from './uploader'
import { readVideoMetadata, type VideoMetadata } from './videoMetadata'

interface Form {
  title: string
  brand: string
  description: string
  category: string
  pointsReward: string
  maxRewarded: string
  website: string
  isActive: boolean
}

const emptyForm: Form = { title: '', brand: '', description: '', category: 'other', pointsReward: '10', maxRewarded: '', website: '', isActive: false }

/** Parsed and range-checked like EditorForm on Android and the database CHECKs. */
export function parseForm(f: Form) {
  const points = /^\d+$/.test(f.pointsReward) ? Number(f.pointsReward) : null
  const pointsOk = points !== null && points >= 0 && points <= 1000
  const maxValue = /^\d+$/.test(f.maxRewarded) && Number(f.maxRewarded) > 0 ? Number(f.maxRewarded) : null
  const maxOk = f.maxRewarded.trim() === '' || maxValue !== null
  const title = f.title.trim()
  const brand = f.brand.trim()
  const website = normalizeWebsite(f.website)
  const websiteOk = website !== undefined
  const valid = title !== '' && title.length <= 100 && brand !== '' && brand.length <= 60 && pointsOk && maxOk && websiteOk
  return { valid, points: points ?? 0, maxRewarded: maxValue, website: website ?? null, websiteOk }
}

interface Picked {
  file: File
  metadata: VideoMetadata
  check: VideoCheck
  previewUrl: string
}

const PROBLEM_TEXT: Record<VideoProblem, Parameters<typeof t>[0]> = {
  not_mp4: 'editor_problem_not_mp4',
  no_video: 'editor_problem_no_video',
  too_short: 'editor_problem_too_short',
  too_long: 'editor_problem_too_long',
  too_big: 'editor_problem_too_big',
}

/** New ad (pick an MP4, fill in, upload) or edit an existing one (AdEditorScreen.kt, SPEC §11.2). */
export function AdEditor({ adId }: { adId: string | null }) {
  const isNew = adId === null
  const [form, setForm] = useState<Form>(emptyForm)
  const [load, setLoad] = useState<{ state: 'loading' } | { state: 'error'; error: unknown } | { state: 'ready' }>(isNew ? { state: 'ready' } : { state: 'loading' })
  const [picked, setPicked] = useState<Picked | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const loadAd = () => {
    if (!adId) return
    setLoad({ state: 'loading' })
    api.ad(adId).then(
      (ad) => {
        setForm({
          title: ad.title,
          brand: ad.brand,
          description: ad.description ?? '',
          category: ad.category,
          pointsReward: String(ad.points_reward),
          maxRewarded: ad.max_rewarded_ratings?.toString() ?? '',
          website: ad.website_url ?? '',
          isActive: ad.is_active,
        })
        setLoad({ state: 'ready' })
      },
      (err: unknown) => setLoad({ state: 'error', error: err }),
    )
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadAd, [adId])

  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.previewUrl)
  }, [picked])

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(null)
    const metadata = await readVideoMetadata(file)
    if (!metadata) {
      setPicked(null)
      setError(t('editor_video_unreadable'))
    } else {
      const check = checkVideo(file.type || null, metadata.hasVideo && metadata.thumbnail !== null, metadata.durationMs, file.size)
      setPicked({ file, metadata, check, previewUrl: URL.createObjectURL(file) })
    }
    setBusy(false)
  }

  const parsed = parseForm(form)
  const canSave = parsed.valid && !busy && (!isNew || (picked !== null && picked.check.problems.length === 0))
  const change = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }))

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    if (isNew) {
      if (!picked?.metadata.thumbnail) return
      if (uploadRunning()) {
        setError(t('editor_upload_running'))
        return
      }
      startUpload({
        file: picked.file,
        thumbnail: picked.metadata.thumbnail,
        durationMs: picked.metadata.durationMs,
        width: picked.metadata.width,
        height: picked.metadata.height,
        title: form.title,
        brand: form.brand,
        description: form.description,
        category: form.category,
        pointsReward: parsed.points,
        maxRewardedRatings: parsed.maxRewarded,
        websiteUrl: parsed.website,
      })
      navigate(paths.admin(), { replace: true })
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.updateAd(adId, {
        title: form.title.trim(),
        brand: form.brand.trim(),
        description: form.description.trim() || null,
        category: form.category,
        points_reward: parsed.points,
        max_rewarded_ratings: parsed.maxRewarded,
        website_url: parsed.website,
        is_active: form.isActive,
      })
      toast(t('monetization_saved'))
      goBack(paths.adStats(adId))
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  if (load.state === 'loading') return <Loading />
  if (load.state === 'error') return <ErrorBox error={load.error} onRetry={loadAd} />

  return (
    <>
      <PageHeader title={isNew ? t('admin_new_ad') : t('editor_edit_title')} back={adId ? paths.adStats(adId) : paths.admin()} />
      <form onSubmit={save}>
        {isNew && (
          <section className="card card-pad stack" style={{ marginBottom: 8 }}>
            <h2 className="section-title" style={{ margin: 0 }}>{t('editor_video')}</h2>
            <p className="small muted">{t('editor_video_rules', MIN_DURATION_MS / 1000, MAX_DURATION_MS / 1000, MAX_BYTES / 1024 / 1024)}</p>
            {picked && <video className="preview-video" src={picked.previewUrl} controls muted playsInline />}
            <label className="btn tonal" style={{ alignSelf: 'flex-start' }}>
              <Icon name="upload" size={20} />
              {picked ? t('editor_change_video') : t('editor_pick_video')}
              <input type="file" accept="video/mp4" className="visually-hidden" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
            </label>
            {picked && (
              <p className="small muted">
                {picked.file.name} · {(picked.file.size / 1024 / 1024).toFixed(1)} MB · {(picked.metadata.durationMs / 1000).toFixed(1)} s
                {picked.metadata.width && ` · ${picked.metadata.width}×${picked.metadata.height}`}
              </p>
            )}
            {picked?.check.problems.map((p) => (
              <p key={p} className="error-text" style={{ margin: 0 }}>
                {t(PROBLEM_TEXT[p])}
              </p>
            ))}
            {picked?.check.largeFileWarning && <p className="small" style={{ color: 'var(--star)' }}>{t('editor_large_file')}</p>}
          </section>
        )}

        <label className="field">
          <span>{t('editor_title')}</span>
          <input value={form.title} maxLength={100} required onChange={(e) => change({ title: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('editor_brand')}</span>
          <input value={form.brand} maxLength={60} required onChange={(e) => change({ brand: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('editor_category')}</span>
          <select value={form.category} onChange={(e) => change({ category: e.target.value })}>
            {api.CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {labels.category(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('editor_description')}</span>
          <textarea rows={3} maxLength={api.MAX_TEXT} value={form.description} onChange={(e) => change({ description: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('editor_website')}</span>
          <input
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="example.com"
            maxLength={MAX_WEBSITE}
            value={form.website}
            aria-invalid={!parsed.websiteOk}
            style={parsed.websiteOk ? undefined : { borderColor: 'var(--error)' }}
            onChange={(e) => change({ website: e.target.value })}
            onBlur={() => {
              // Shows what will be saved: https added, host in lower case.
              if (parsed.website) change({ website: parsed.website })
            }}
          />
          <span className={parsed.websiteOk ? 'hint' : 'hint error-text'}>{t(parsed.websiteOk ? 'editor_website_hint' : 'editor_website_invalid')}</span>
        </label>
        <div className="grid-2">
          <label className="field">
            <span>{t('editor_points')}</span>
            <input inputMode="numeric" value={form.pointsReward} onChange={(e) => change({ pointsReward: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
          </label>
          <label className="field">
            <span>{t('editor_budget')}</span>
            <input inputMode="numeric" placeholder={t('editor_budget_none')} value={form.maxRewarded} onChange={(e) => change({ maxRewarded: e.target.value.replace(/\D/g, '').slice(0, 7) })} />
          </label>
        </div>

        {isNew ? (
          <p className="small muted">{t('editor_new_inactive_note')}</p>
        ) : (
          <div className="row-between" style={{ margin: '12px 0' }}>
            <div>
              <div>{t('editor_active')}</div>
              <div className="small muted">{t('editor_active_hint')}</div>
            </div>
            <Switch checked={form.isActive} onChange={(v) => change({ isActive: v })} label={t('editor_active')} />
          </div>
        )}

        <ErrorText error={error} />
        <button type="submit" className="btn filled big" disabled={!canSave} style={{ marginTop: 12 }}>
          {busy ? <span className="spinner small" aria-hidden="true" /> : isNew ? t('editor_upload') : t('action_save')}
        </button>
      </form>
    </>
  )
}
