import { GENDERS } from '../lib/api'
import { labels } from '../app/ui'
import { t } from '../i18n'

/** Optional demographics, shared by onboarding and the profile editor (ProfileFieldsEditor on Android). */
export interface ProfileFieldsValue {
  birthYear: string
  gender: string | null
  city: string
}

export const emptyProfileFields: ProfileFieldsValue = { birthYear: '', gender: null, city: '' }

export const parseBirthYear = (text: string) => (/^\d{4}$/.test(text) ? Number(text) : null)

export function ProfileFields({ value, onChange }: { value: ProfileFieldsValue; onChange: (value: ProfileFieldsValue) => void }) {
  const options: (string | null)[] = [null, ...GENDERS]
  return (
    <>
      <label className="field">
        <span>{t('profile_birth_year')}</span>
        <input
          inputMode="numeric"
          autoComplete="bday-year"
          maxLength={4}
          value={value.birthYear}
          onChange={(e) => onChange({ ...value, birthYear: e.target.value.replace(/\D/g, '').slice(0, 4) })}
        />
      </label>
      <div className="field" role="group" aria-labelledby="gender-label">
        <span id="gender-label">{t('profile_gender')}</span>
        <div className="segmented">
          {options.map((key) => (
            <button key={key ?? 'none'} type="button" aria-pressed={value.gender === key} onClick={() => onChange({ ...value, gender: key })}>
              {labels.gender(key)}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>{t('profile_city')}</span>
        <input autoComplete="address-level2" maxLength={60} value={value.city} onChange={(e) => onChange({ ...value, city: e.target.value.slice(0, 60) })} />
      </label>
    </>
  )
}
