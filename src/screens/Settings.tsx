import { useState, type ReactNode } from 'react'
import { Icon, type IconName } from '../app/icons'
import { APP_VERSION, PLAY_URL, PRIVACY_URL, TERMS_URL } from '../app/legal'
import { navigate, paths } from '../app/router'
import { useStatus } from '../app/store'
import { ConfirmDialog, Dialog, PageHeader, toast } from '../app/ui'
import { signOut } from '../app/useAccount'
import { readLangSetting, setLangSetting, t, type LangSetting } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'

/** Language, community, admin, legal pages and the account (SettingsScreen.kt). */
export function Settings() {
  const status = useStatus()
  const [langOpen, setLangOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const langSetting = readLangSetting()
  const langLabel = langSetting === 'en' ? t('language_en') : langSetting === 'sr' ? t('language_sr_latn') : t('language_system')

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await api.deleteMyAccount()
      setDeleteOpen(false)
      // The server session is gone with the account; drop the local one.
      await signOut()
      navigate(paths.feed(), { replace: true, force: true })
    } catch (error) {
      toast(errorMessage(error))
      setDeleting(false)
    }
  }

  return (
    <>
      <PageHeader title={t('tab_settings')} />

      <Section title={t('settings_general')}>
        <Item icon="translate" text={t('settings_language')} supporting={langLabel} onClick={() => setLangOpen(true)} />
      </Section>

      <Section title={t('settings_community')}>
        <Item icon="block" text={t('settings_blocked_users')} to={paths.blocked()} />
      </Section>

      {status?.role === 'admin' && (
        <Section title={t('settings_admin')}>
          <Item icon="shield" text={t('admin_title')} to={paths.admin()} />
          <Item icon="flag" text={t('admin_reports')} to={paths.reports()} />
          <Item icon="coin" text={t('admin_monetization')} to={paths.appSettings()} />
        </Section>
      )}

      <Section title={t('settings_about')}>
        <Item icon="openInNew" text={t('legal_terms')} href={TERMS_URL} />
        <Item icon="openInNew" text={t('legal_privacy')} href={PRIVACY_URL} />
        <Item icon="phone" text={t('get_app')} href={PLAY_URL} />
        <Item icon="info" text={t('settings_version')} supporting={`${APP_VERSION} (web)`} />
      </Section>

      <Section title={t('settings_account')}>
        <Item icon="logout" text={t('settings_sign_out')} supporting={t('sign_out_web_hint')} onClick={() => void signOut()} />
        <Item icon="delete" text={t('settings_delete_account')} supporting={t('settings_delete_account_hint')} danger onClick={() => setDeleteOpen(true)} />
      </Section>

      <LanguageDialog open={langOpen} current={langSetting} onClose={() => setLangOpen(false)} />
      <ConfirmDialog
        open={deleteOpen}
        title={t('delete_title')}
        text={t('delete_text')}
        confirm={t('delete_confirm')}
        danger
        busy={deleting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void deleteAccount()}
      />
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <ul className="list card">{children}</ul>
    </section>
  )
}

function Item({
  icon, text, supporting, onClick, to, href, danger,
}: { icon: IconName; text: string; supporting?: string; onClick?: () => void; to?: string; href?: string; danger?: boolean }) {
  const inner = (
    <>
      <Icon name={icon} className={danger ? undefined : 'muted'} />
      <span className="grow">
        {text}
        {supporting && <span className="supporting">{supporting}</span>}
      </span>
      {to && <Icon name="chevron" className="muted" />}
    </>
  )
  const className = danger ? 'list-item danger' : 'list-item'
  return (
    <li>
      {href ? (
        <a className={className} href={href} target="_blank" rel="noopener noreferrer">
          {inner}
        </a>
      ) : to ? (
        <a
          className={className}
          href={to}
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
            e.preventDefault()
            navigate(to)
          }}
        >
          {inner}
        </a>
      ) : onClick ? (
        <button type="button" className={className} onClick={onClick}>
          {inner}
        </button>
      ) : (
        <div className={className} style={{ cursor: 'default' }}>
          {inner}
        </div>
      )}
    </li>
  )
}

function LanguageDialog({ open, current, onClose }: { open: boolean; current: LangSetting; onClose: () => void }) {
  const options: [LangSetting, string][] = [
    ['system', t('language_system')],
    ['en', t('language_en')],
    ['sr', t('language_sr_latn')],
  ]
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('settings_language')}
      actions={
        <button type="button" className="btn text" onClick={onClose}>
          {t('action_close')}
        </button>
      }
    >
      <div className="radio-list" role="radiogroup">
        {options.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="language"
              checked={current === value}
              onChange={() => {
                setLangSetting(value)
                onClose()
              }}
            />
            {label}
          </label>
        ))}
      </div>
    </Dialog>
  )
}
