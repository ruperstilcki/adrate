import { useSyncExternalStore } from 'react'
import { en } from './en'
import { sr } from './sr'
import type { PluralForms, Texts } from './types'
import { webEn, webSr, type WebKey } from './web'

export type Lang = 'en' | 'sr'
export type LangSetting = 'system' | Lang

type TextKey = { [K in keyof Texts]: Texts[K] extends string ? K : never }[keyof Texts] | WebKey
type PluralKey = { [K in keyof Texts]: Texts[K] extends string ? never : K }[keyof Texts]

const STORAGE_KEY = 'adrate.lang'
const listeners = new Set<() => void>()

export function readLangSetting(): LangSetting {
  const value = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY)
  return value === 'en' || value === 'sr' ? value : 'system'
}

/** Serbian for sr, sr-Latn, sr-RS… (and the closest neighbours), English otherwise. */
export function systemLang(languages: readonly string[]): Lang {
  return languages.some((l) => /^(sr|hr|bs|cnr)\b/i.test(l)) ? 'sr' : 'en'
}

let current: Lang = resolve(readLangSetting())

function resolve(setting: LangSetting): Lang {
  if (setting !== 'system') return setting
  return typeof navigator === 'undefined' ? 'en' : systemLang(navigator.languages ?? [navigator.language])
}

export function setLangSetting(setting: LangSetting) {
  if (setting === 'system') localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, setting)
  current = resolve(setting)
  document.documentElement.lang = current === 'sr' ? 'sr-Latn' : 'en'
  listeners.forEach((l) => l())
}

export const lang = () => current
export const locale = () => (current === 'sr' ? 'sr-Latn-RS' : 'en-US')

/** Re-renders the caller when the language changes. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

const fill = (text: string, args: readonly (string | number)[]) =>
  text.replace(/\{(\d+)\}/g, (match, n: string) => {
    const value = args[Number(n) - 1]
    return value === undefined ? match : typeof value === 'number' ? value.toLocaleString(locale()) : value
  })

/** A text in the current language, with {1}, {2}… filled in. */
export function t(key: TextKey, ...args: (string | number)[]): string {
  const web = key as WebKey
  const android = key as keyof Texts
  const text =
    current === 'sr'
      ? (webSr[web] ?? (web in webEn ? undefined : (sr[android] as string | undefined)) ?? webEn[web] ?? (en[android] as string))
      : (webEn[web] ?? (en[android] as string))
  return fill(text, args)
}

/** A plural text: the form is chosen by count, which is also {1}. */
export function tp(key: PluralKey, count: number, ...more: (string | number)[]): string {
  const forms = ((current === 'sr' ? sr[key] : undefined) ?? en[key]) as PluralForms
  const category = new Intl.PluralRules(current === 'sr' ? 'sr-Latn' : 'en').select(count) as keyof PluralForms
  return fill(forms[category] ?? forms.other, [count, ...more])
}
