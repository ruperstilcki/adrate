// Shared building blocks, the web counterparts of ui/common/Widgets.kt and Labels.kt.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { t, tp } from '../i18n'
import { errorMessage } from '../lib/errors'
import * as api from '../lib/api'
import { websiteHost } from '../lib/website'
import { thumbnailUrl } from '../lib/supabase'
import { goBack } from './router'
import { Icon, type IconName } from './icons'

// ---- loading ----

export type Load<T> = { state: 'loading' } | { state: 'error'; error: unknown } | { state: 'ready'; data: T }

/** Runs [load] on mount and whenever [deps] change; reload() runs it again (keeping old data visible if [quiet]). */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [value, setValue] = useState<Load<T>>({ state: 'loading' })
  const generation = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  const reload = useCallback(
    async (quiet = false) => {
      const mine = ++generation.current
      if (!quiet) setValue({ state: 'loading' })
      try {
        const data = await run()
        if (mine === generation.current) setValue({ state: 'ready', data })
      } catch (error) {
        if (mine === generation.current) setValue((old) => (quiet && old.state === 'ready' ? old : { state: 'error', error }))
        if (quiet) throw error
      }
    },
    [run],
  )

  useEffect(() => {
    void reload()
    return () => {
      generation.current++
    }
  }, [reload])

  const update = useCallback((change: (data: T) => T) => {
    setValue((old) => (old.state === 'ready' ? { state: 'ready', data: change(old.data) } : old))
  }, [])

  return { value, reload, update }
}

export function Loading() {
  return (
    <div className="center-box" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="visually-hidden">{t('loading')}</span>
    </div>
  )
}

export function MessageBox({ text, action, onAction, icon }: { text: string; action?: string; onAction?: () => void; icon?: IconName }) {
  return (
    <div className="center-box">
      {icon && <Icon name={icon} size={40} className="muted" />}
      <p className="message">{text}</p>
      {action && onAction && (
        <button type="button" className="btn filled" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return <MessageBox text={errorMessage(error)} action={t('action_retry')} onAction={onRetry} />
}

export function LoadContent<T>({ load, onRetry, children }: { load: Load<T>; onRetry: () => void; children: (data: T) => ReactNode }) {
  if (load.state === 'loading') return <Loading />
  if (load.state === 'error') return <ErrorBox error={load.error} onRetry={onRetry} />
  return <>{children(load.data)}</>
}

/** A whole-page notice (not configured, banned): no app chrome around it. */
export function InfoScreen({ icon, title, text, action, onAction }: { icon: IconName; title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <main className="info-screen">
      <Icon name={icon} size={56} className="muted" />
      <h1>{title}</h1>
      <p>{text}</p>
      {action && onAction && (
        <button type="button" className="btn outlined" onClick={onAction}>
          {action}
        </button>
      )}
    </main>
  )
}

// ---- page chrome ----

export function PageHeader({ title, back, actions }: { title: ReactNode; back?: string | (() => void); actions?: ReactNode }) {
  const onBack = typeof back === 'function' ? back : back !== undefined ? () => goBack(back) : undefined
  return (
    <header className="page-header">
      {onBack && (
        <button type="button" className="icon-btn" onClick={onBack} aria-label={t('action_back')} title={t('action_back')}>
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

// ---- small pieces ----

export function PointsBadge({ points, label }: { points: number; label?: string }) {
  return (
    <span className="points-badge" title={label ?? tp('points', points)}>
      <Icon name="coin" size={16} />
      {tp('points', points)}
    </span>
  )
}

export function MeterBar({ value, label, color }: { value: number; label?: string; color?: string }) {
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped * 100)}>
      <div className="meter-fill" style={{ width: `${clamped * 100}%`, ...(color ? { background: color } : {}) }} />
    </div>
  )
}

export function StarsDisplay({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={tp('stars', Math.round(value))}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.min(1, Math.max(0, value - (i - 1)))
        // Rounded to quarters, as the Android half-star thresholds.
        const shown = fill >= 0.75 ? 1 : fill >= 0.25 ? 0.5 : 0
        return (
          <span key={i} className="star-cell" style={{ width: size, height: size }}>
            {shown === 1 ? (
              <Icon name="star" size={size} />
            ) : (
              <>
                <Icon name="starOutline" size={size} />
                {shown > 0 && (
                  <span className="star-fill" style={{ width: `${shown * 100}%` }}>
                    <Icon name="star" size={size} />
                  </span>
                )}
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}

export function StarInput({ value, onChange }: { value: number; onChange: (stars: number) => void }) {
  return (
    <div className="star-input" role="radiogroup" aria-label={t('rate_stars_question')}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={tp('stars', i)}
          className={i <= value ? 'on' : ''}
          onClick={() => onChange(i)}
        >
          <Icon name={i <= value ? 'star' : 'starOutline'} size={44} />
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name, url, size = 36 }: { name: string; url: string | null; size?: number }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {(name.trim()[0] ?? '?').toUpperCase()}
      {url && !failed && <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} loading="lazy" />}
    </span>
  )
}

export function Thumbnail({ path, className }: { path: string; className?: string }) {
  return (
    <div className={className ? `thumb ${className}` : 'thumb'}>
      <img src={thumbnailUrl(path)} alt="" loading="lazy" />
    </div>
  )
}

/**
 * The advertiser's website, shown once the ad was watched (SPEC §5). It opens in a new tab; [record] counts the user
 * once for the admin's statistics (off for the admin's own pages).
 */
export function SiteLink({ adId, url, record = true, compact = false }: { adId: string; url: string; record?: boolean; compact?: boolean }) {
  const count = () => {
    if (record) void api.recordSiteVisit(adId).catch(() => undefined)
  }
  return (
    <a
      className={compact ? 'btn text site-link' : 'btn tonal site-link'}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={count}
      onAuxClick={(e) => {
        if (e.button === 1) count()
      }}
    >
      <Icon name="openInNew" size={18} />
      <span className="label">{t('visit_site', websiteHost(url))}</span>
    </a>
  )
}

export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="switch-track" aria-hidden="true" />
    </label>
  )
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p className="error-text" role="alert">
      {typeof error === 'string' ? error : errorMessage(error)}
    </p>
  )
}

/** A modal built on <dialog>: Esc and the backdrop close it, focus stays inside. */
export function Dialog({ open, onClose, title, children, actions }: { open: boolean; onClose: () => void; title: string; children?: ReactNode; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="dialog"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      aria-labelledby="dialog-title"
    >
      {open && (
        <div className="dialog-body">
          <h2 id="dialog-title">{title}</h2>
          {children}
          <div className="dialog-actions">{actions}</div>
        </div>
      )}
    </dialog>
  )
}

export function ConfirmDialog({
  open, title, text, confirm, danger, busy, onConfirm, onClose,
}: { open: boolean; title: string; text: string; confirm: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            {t('action_cancel')}
          </button>
          <button type="button" className={danger ? 'btn filled danger' : 'btn filled'} disabled={busy} onClick={onConfirm}>
            {confirm}
          </button>
        </>
      }
    >
      <p>{text}</p>
    </Dialog>
  )
}

/** A short message at the bottom of the screen (Android's snackbar). */
let showToast: (text: string) => void = () => undefined
export const toast = (text: string) => showToast(text)

export function ToastHost() {
  const [text, setText] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    showToast = (next) => {
      setText(next)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setText(null), 4000)
    }
    return () => {
      showToast = () => undefined
      clearTimeout(timer.current)
    }
  }, [])
  return (
    <div className="toast-host" aria-live="polite">
      {text && <div className="toast">{text}</div>}
    </div>
  )
}

// ---- labels for the fixed lists (Labels.kt) ----

const CATEGORY_KEYS = {
  food: 'category_food', drinks: 'category_drinks', tech: 'category_tech', fashion: 'category_fashion', beauty: 'category_beauty',
  auto: 'category_auto', finance: 'category_finance', telecom: 'category_telecom', retail: 'category_retail', travel: 'category_travel',
  entertainment: 'category_entertainment', other: 'category_other',
} as const
const TAG_KEYS = {
  funny: 'tag_funny', informative: 'tag_informative', creative: 'tag_creative', memorable: 'tag_memorable',
  annoying: 'tag_annoying', too_long: 'tag_too_long', boring: 'tag_boring', confusing: 'tag_confusing',
} as const
const REPORT_KEYS = { spam: 'report_spam', abuse: 'report_abuse', hate: 'report_hate', sexual: 'report_sexual', other: 'report_other' } as const
const GENDER_KEYS = { female: 'gender_female', male: 'gender_male', other: 'gender_other' } as const
const LEDGER_KEYS = { rating: 'ledger_rating', ad_pause: 'ledger_ad_pause', admin_adjust: 'ledger_admin_adjust' } as const

const pick = <K extends string, V>(map: Record<K, V>, key: string, fallback: V): V => (key in map ? map[key as K] : fallback)

export const labels = {
  category: (key: string) => t(pick(CATEGORY_KEYS, key, 'category_other')),
  tag: (key: string) => t(pick(TAG_KEYS, key, 'tag_confusing')),
  reportReason: (key: string) => t(pick(REPORT_KEYS, key, 'report_other')),
  gender: (key: string | null) => t(key ? pick(GENDER_KEYS, key, 'gender_unknown') : 'gender_unknown'),
  ledgerReason: (key: string) => t(pick(LEDGER_KEYS, key, 'ledger_payout')),
}
