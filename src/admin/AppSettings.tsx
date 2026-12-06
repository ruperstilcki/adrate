import { useState, type ReactNode } from 'react'
import { paths } from '../app/router'
import { refreshConfig } from '../app/store'
import { LoadContent, PageHeader, Switch, toast, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'
import { formatNumber } from '../lib/format'
import { MIN_EVERY_N, minimumPricePoints, type PauseInputs } from '../lib/pausePricing'

/** Text fields of the form; parsed and range-checked like MonetizationForm and the database CHECKs. */
interface Form {
  admobEnabled: boolean
  everyN: string
  minIntervalS: string
  pauseEnabled: boolean
  price1h: string
  price24h: string
  pauseMaxHours: string
  dailyCap: string
  termsVersion: string
  minAppVersion: string
  ecpm: string
  pointValue: string
  poolPercent: string
  ratingsPerHour: string
  margin: string
}

const int = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : null)
const decimal = (s: string) => {
  const v = s.replace(',', '.').trim()
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null
}
const inRange = (v: number | null, min: number, max = Number.MAX_SAFE_INTEGER) => v !== null && v >= min && v <= max

export function toConfig(f: Form): Omit<api.AppConfig, never> | null {
  const c = {
    terms_version: int(f.termsVersion),
    daily_rating_cap: int(f.dailyCap),
    admob_enabled: f.admobEnabled,
    interstitial_every_n: int(f.everyN),
    interstitial_min_interval_s: int(f.minIntervalS),
    pause_enabled: f.pauseEnabled,
    pause_price_1h: int(f.price1h),
    pause_price_24h: int(f.price24h),
    pause_max_hours: int(f.pauseMaxHours),
    min_app_version: int(f.minAppVersion),
  }
  if (
    !inRange(c.terms_version, 1) ||
    !inRange(c.daily_rating_cap, 1, 1000) ||
    !inRange(c.interstitial_every_n, MIN_EVERY_N, 50) ||
    !inRange(c.interstitial_min_interval_s, 30, 3600) ||
    !inRange(c.pause_price_1h, 1) ||
    !inRange(c.pause_price_24h, 1) ||
    !inRange(c.pause_max_hours, 1, 720) ||
    !inRange(c.min_app_version, 0)
  ) {
    return null
  }
  return c as api.AppConfig
}

export function toSettings(f: Form): api.AdminSettings | null {
  const s = {
    ecpm_estimate_usd: decimal(f.ecpm),
    point_value_usd: decimal(f.pointValue),
    payout_pool_percent: decimal(f.poolPercent),
    assumed_ratings_per_hour: decimal(f.ratingsPerHour),
    pause_margin: decimal(f.margin),
  }
  if (
    !inRange(s.ecpm_estimate_usd, 0) ||
    s.point_value_usd === null || s.point_value_usd <= 0 ||
    !inRange(s.payout_pool_percent, 0, 90) ||
    s.assumed_ratings_per_hour === null || s.assumed_ratings_per_hour <= 0 ||
    !inRange(s.pause_margin, 1)
  ) {
    return null
  }
  return s as api.AdminSettings
}

function fromServer(c: api.AppConfig, s: api.AdminSettings): Form {
  return {
    admobEnabled: c.admob_enabled,
    everyN: String(c.interstitial_every_n),
    minIntervalS: String(c.interstitial_min_interval_s),
    pauseEnabled: c.pause_enabled,
    price1h: String(c.pause_price_1h),
    price24h: String(c.pause_price_24h),
    pauseMaxHours: String(c.pause_max_hours),
    dailyCap: String(c.daily_rating_cap),
    termsVersion: String(c.terms_version),
    minAppVersion: String(c.min_app_version),
    ecpm: String(s.ecpm_estimate_usd),
    pointValue: String(s.point_value_usd),
    poolPercent: String(s.payout_pool_percent),
    ratingsPerHour: String(s.assumed_ratings_per_hour),
    margin: String(s.pause_margin),
  }
}

/**
 * The Android app's ads switch, interstitial frequency and pause prices, the daily limit, the terms version, and the
 * numbers behind them (MonetizationScreen.kt, SPEC §9, §10). Google ads appear only in the Android app.
 */
export function AppSettings() {
  const { value, reload, update } = useLoad(async () => {
    const [config, settings] = await Promise.all([refreshConfig(), api.adminSettings()])
    return fromServer(config, settings)
  }, [])
  const [saving, setSaving] = useState(false)

  const save = async (f: Form) => {
    const config = toConfig(f)
    const settings = toSettings(f)
    if (!config || !settings || saving) return
    setSaving(true)
    try {
      await api.saveAdminSettings(settings)
      await api.saveAppConfig(config)
      await refreshConfig()
      toast(t('monetization_saved'))
    } catch (error) {
      toast(errorMessage(error))
    }
    setSaving(false)
  }

  return (
    <>
      <PageHeader title={t('admin_monetization')} back={paths.admin()} />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(f) => {
          const set = (patch: Partial<Form>) => update((old) => ({ ...old, ...patch }))
          const valid = toConfig(f) !== null && toSettings(f) !== null
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void save(f)
              }}
            >
              <h2 className="section-title">{t('monetization_ads')}</h2>
              <SwitchRow title={t('monetization_admob')} hint={t('monetization_admob_hint')} checked={f.admobEnabled} onChange={(v) => set({ admobEnabled: v })} />
              <div className="grid-2">
                <NumberField label={t('monetization_every_n')} value={f.everyN} valid={inRange(int(f.everyN), MIN_EVERY_N, 50)} onChange={(v) => set({ everyN: v })} />
                <NumberField label={t('monetization_min_interval')} value={f.minIntervalS} valid={inRange(int(f.minIntervalS), 30, 3600)} onChange={(v) => set({ minIntervalS: v })} />
              </div>
              <p className="small muted">{t('monetization_frequency_hint')}</p>

              <h2 className="section-title">{t('monetization_pause')}</h2>
              <SwitchRow title={t('monetization_pause_enabled')} hint={t('monetization_pause_hint')} checked={f.pauseEnabled} onChange={(v) => set({ pauseEnabled: v })} />
              <div className="grid-2">
                <NumberField label={t('monetization_price_1h')} value={f.price1h} valid={inRange(int(f.price1h), 1)} onChange={(v) => set({ price1h: v })} />
                <NumberField label={t('monetization_price_24h')} value={f.price24h} valid={inRange(int(f.price24h), 1)} onChange={(v) => set({ price24h: v })} />
                <NumberField label={t('monetization_pause_max')} value={f.pauseMaxHours} valid={inRange(int(f.pauseMaxHours), 1, 720)} onChange={(v) => set({ pauseMaxHours: v })} />
              </div>

              <h2 className="section-title">{t('monetization_economy')}</h2>
              <div className="grid-2">
                <DecimalField label={t('monetization_ecpm')} value={f.ecpm} onChange={(v) => set({ ecpm: v })} />
                <DecimalField label={t('monetization_point_value')} value={f.pointValue} onChange={(v) => set({ pointValue: v })} />
                <DecimalField label={t('monetization_pool')} value={f.poolPercent} onChange={(v) => set({ poolPercent: v })} />
                <DecimalField label={t('monetization_ratings_per_hour')} value={f.ratingsPerHour} onChange={(v) => set({ ratingsPerHour: v })} />
                <DecimalField label={t('monetization_margin')} value={f.margin} onChange={(v) => set({ margin: v })} />
                <NumberField label={t('monetization_daily_cap')} value={f.dailyCap} valid={inRange(int(f.dailyCap), 1, 1000)} onChange={(v) => set({ dailyCap: v })} />
              </div>
              <Calculator form={f} />

              <h2 className="section-title">{t('monetization_advanced')}</h2>
              <div className="grid-2">
                <NumberField label={t('monetization_terms_version')} value={f.termsVersion} valid={inRange(int(f.termsVersion), 1)} onChange={(v) => set({ termsVersion: v })} />
                <NumberField label={t('monetization_min_version')} value={f.minAppVersion} valid={int(f.minAppVersion) !== null} onChange={(v) => set({ minAppVersion: v })} />
              </div>
              <p className="small muted">{t('monetization_advanced_hint')}</p>

              <button type="submit" className="btn filled big" disabled={!valid || saving} style={{ marginTop: 20 }}>
                {saving ? <span className="spinner small" aria-hidden="true" /> : t('action_save')}
              </button>
              {!valid && <p className="error-text">{t('monetization_invalid')}</p>}
            </form>
          )
        }}
      </LoadContent>
    </>
  )
}

/** What the numbers mean: revenue per rating, the sustainable reward and the minimum pause prices. */
function Calculator({ form }: { form: Form }) {
  const c = toConfig(form)
  const s = toSettings(form)
  let body: ReactNode
  if (!c || !s) {
    body = <p className="small">{t('monetization_invalid')}</p>
  } else {
    const revenuePerRating = s.ecpm_estimate_usd / 1000 / c.interstitial_every_n
    const poolPerRating = (revenuePerRating * s.payout_pool_percent) / 100
    const sustainablePoints = poolPerRating / s.point_value_usd
    const inputs = (hours: number): PauseInputs => ({
      hours,
      ratingsPerHour: s.assumed_ratings_per_hour,
      maxRatingsPerDay: c.daily_rating_cap,
      everyN: c.interstitial_every_n,
      ecpmUsd: s.ecpm_estimate_usd,
      pointValueUsd: s.point_value_usd,
      margin: s.pause_margin,
    })
    const min1h = minimumPricePoints(inputs(1))
    const min24h = minimumPricePoints(inputs(24))
    const usd = (v: number) => `$${v.toFixed(5)}`
    body = (
      <>
        <CalcLine label={t('calc_revenue_per_rating')} value={usd(revenuePerRating)} />
        <CalcLine label={t('calc_pool_per_rating')} value={usd(poolPerRating)} />
        <CalcLine label={t('calc_sustainable_points')} value={formatNumber(sustainablePoints, 2)} />
        <CalcLine label={t('calc_min_1h')} value={String(min1h)} warn={c.pause_price_1h < min1h} />
        <CalcLine label={t('calc_min_24h')} value={String(min24h)} warn={c.pause_price_24h < min24h} />
        <p className="small">{t('calc_note')}</p>
        {(c.pause_price_1h < min1h || c.pause_price_24h < min24h) && <p className="small error-text">{t('calc_price_too_low')}</p>}
      </>
    )
  }
  return (
    <section className="card card-pad calc" style={{ background: 'var(--secondary-container)', color: 'var(--on-secondary-container)', marginTop: 12 }}>
      <h3 style={{ fontSize: '0.9375rem' }}>{t('calc_title')}</h3>
      {body}
    </section>
  )
}

function CalcLine({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="row">
      <span>{label}</span>
      <span className="num" style={warn ? { color: 'var(--error)' } : undefined}>
        {value}
      </span>
    </div>
  )
}

function SwitchRow({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="row-between" style={{ margin: '8px 0' }}>
      <div>
        <div>{title}</div>
        <div className="small muted">{hint}</div>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  )
}

function NumberField({ label, value, valid, onChange }: { label: string; value: string; valid: boolean; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input inputMode="numeric" value={value} aria-invalid={!valid} style={valid ? undefined : { borderColor: 'var(--error)' }} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))} />
    </label>
  )
}

function DecimalField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const valid = decimal(value) !== null
  return (
    <label className="field">
      <span>{label}</span>
      <input inputMode="decimal" value={value} aria-invalid={!valid} style={valid ? undefined : { borderColor: 'var(--error)' }} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, '').slice(0, 12))} />
    </label>
  )
}
