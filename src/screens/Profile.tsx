import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../app/icons'
import { Link } from '../app/Link'
import { paths } from '../app/router'
import { refreshStatus, useStatus } from '../app/store'
import { Avatar, Dialog, ErrorText, Loading, MeterBar, PageHeader } from '../app/ui'
import { t, tp } from '../i18n'
import * as api from '../lib/api'
import { formatNumber } from '../lib/format'
import { levelFor, levelProgress } from '../lib/levels'
import { emptyProfileFields, parseBirthYear, ProfileFields, type ProfileFieldsValue } from './ProfileFields'

/** Level, balance and stats (ProfileScreen.kt). Ad pauses for points exist only in the Android app. */
export function Profile() {
  const status = useStatus()
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    void refreshStatus().catch(() => undefined)
  }, [])

  if (!status) return <Loading />
  const level = levelFor(status.lifetime_earned)
  const left = level.nextThreshold === null ? 0 : level.nextThreshold - status.lifetime_earned

  return (
    <>
      <PageHeader
        title={t('tab_profile')}
        actions={
          <button type="button" className="icon-btn" onClick={() => setEditing(true)} aria-label={t('profile_edit')} title={t('profile_edit')}>
            <Icon name="edit" />
          </button>
        }
      />
      <div className="profile-head">
        <Avatar name={status.display_name} url={status.avatar_url} size={64} />
        <div>
          <h2>{status.display_name}</h2>
          <span className="muted">{t('profile_level', level.number)}</span>
        </div>
      </div>

      <section className="card card-pad stack">
        <span className="small muted">{t('profile_balance')}</span>
        <div className="balance">
          <Icon name="coin" size={32} />
          {formatNumber(status.balance)}
        </div>
        <MeterBar value={levelProgress(level, status.lifetime_earned)} label={t('profile_level', level.number)} />
        <span className="small muted">{level.nextThreshold === null ? t('profile_level_max') : tp('level_next', left, level.number + 1)}</span>
        <div>
          <Link to={paths.points()} className="btn outlined">
            {t('profile_points_history')}
          </Link>
        </div>
      </section>

      <div className="stat-grid" style={{ marginTop: 16 }}>
        <Stat label={t('profile_stat_ratings')} value={formatNumber(status.ratings_total)} />
        <Stat label={t('profile_stat_today')} value={`${status.rated_today} / ${status.daily_cap}`} />
        <Stat label={t('profile_stat_lifetime')} value={tp('points', status.lifetime_earned)} />
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>{t('profile_points_note')}</p>

      <ProfileEditor open={editing} status={status} onClose={() => setEditing(false)} />
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="value">{value}</div>
      <div className="label">{label}</div>
    </div>
  )
}

function ProfileEditor({ open, status, onClose }: { open: boolean; status: api.MyStatus; onClose: () => void }) {
  const [name, setName] = useState(status.display_name)
  const [fields, setFields] = useState<ProfileFieldsValue>(emptyProfileFields)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    if (!open) return
    setName(status.display_name)
    setError(null)
    setLoaded(false)
    let alive = true
    api.profileDetails(status.user_id).then(
      (d) => {
        if (!alive) return
        setFields({ birthYear: d.birth_year?.toString() ?? '', gender: d.gender, city: d.city ?? '' })
        setLoaded(true)
      },
      (err: unknown) => alive && setError(err),
    )
    return () => {
      alive = false
    }
  }, [open, status.display_name, status.user_id])

  const save = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.updateProfile({ displayName: name, birthYear: parseBirthYear(fields.birthYear), gender: fields.gender, city: fields.city })
      await refreshStatus()
      onClose()
    } catch (err) {
      setError(err)
    }
    setBusy(false)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('profile_edit')}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            {t('action_cancel')}
          </button>
          <button type="button" className="btn filled" disabled={busy || !loaded || name.trim().length < 2} onClick={() => void save()}>
            {t('action_save')}
          </button>
        </>
      }
    >
      <form onSubmit={save}>
        <label className="field">
          <span>{t('profile_nickname')}</span>
          <input value={name} maxLength={30} onChange={(e) => setName(e.target.value.slice(0, 30))} />
          <span className="hint">{t('profile_nickname_hint')}</span>
        </label>
        <h3 className="section-title">{t('profile_optional_title')}</h3>
        <p className="small muted">{t('profile_optional_text')}</p>
        {loaded ? <ProfileFields value={fields} onChange={setFields} /> : !error && <Loading />}
        <ErrorText error={error} />
      </form>
    </Dialog>
  )
}
