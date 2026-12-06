import { useState, type FormEvent } from 'react'
import { PRIVACY_URL, TERMS_URL } from '../app/legal'
import { refreshStatus } from '../app/store'
import { CheckRow, ErrorText } from '../app/ui'
import { signOut } from '../app/useAccount'
import { t } from '../i18n'
import * as api from '../lib/api'
import { emptyProfileFields, parseBirthYear, ProfileFields, type ProfileFieldsValue } from './ProfileFields'

/** First visit and new terms (SPEC §6.1): nickname, 18+, terms; demographics are optional. */
export function Onboarding({ initialName, termsVersion }: { initialName: string; termsVersion: number }) {
  const [name, setName] = useState(initialName === 'User' ? '' : initialName)
  const [adult, setAdult] = useState(false)
  const [terms, setTerms] = useState(false)
  const [details, setDetails] = useState<ProfileFieldsValue>(emptyProfileFields)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const canContinue = !busy && adult && terms && name.trim().length >= 2

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canContinue) return
    setBusy(true)
    setError(null)
    try {
      await api.completeOnboarding({
        displayName: name,
        isAdult: adult,
        termsVersion,
        birthYear: parseBirthYear(details.birthYear),
        gender: details.gender,
        city: details.city,
      })
      await refreshStatus()
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <main className="onboarding">
      <form onSubmit={submit}>
        <h1>{t('onboarding_title')}</h1>
        <p className="muted">{t('onboarding_text')}</p>
        <label className="field">
          <span>{t('profile_nickname')}</span>
          <input value={name} maxLength={30} autoComplete="nickname" required onChange={(e) => setName(e.target.value.slice(0, 30))} />
          <span className="hint">{t('profile_nickname_hint')}</span>
        </label>
        <h2 className="section-title">{t('profile_optional_title')}</h2>
        <p className="small muted">{t('profile_optional_text')}</p>
        <ProfileFields value={details} onChange={setDetails} />
        <CheckRow checked={adult} onChange={setAdult}>
          {t('onboarding_adult')}
        </CheckRow>
        <CheckRow checked={terms} onChange={setTerms}>
          {t('onboarding_terms')}
        </CheckRow>
        <div className="legal-links">
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">
            {t('legal_terms')}
          </a>
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
            {t('legal_privacy')}
          </a>
        </div>
        <p className="small muted">{t('onboarding_points_note')}</p>
        <ErrorText error={error} />
        <div className="stack" style={{ marginTop: 20 }}>
          <button type="submit" className="btn filled big" disabled={!canContinue}>
            {busy ? <span className="spinner small" aria-hidden="true" /> : t('onboarding_continue')}
          </button>
          <button type="button" className="btn text" onClick={() => void signOut()}>
            {t('settings_sign_out')}
          </button>
        </div>
      </form>
    </main>
  )
}
