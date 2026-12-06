import type { en } from './en'

/** Plural forms as Android and Intl.PluralRules name them. */
export type PluralForms = { readonly zero?: string; readonly one?: string; readonly two?: string; readonly few?: string; readonly many?: string; readonly other: string }

type Widen<T> = T extends string ? string : PluralForms

export type Texts = { readonly [K in keyof typeof en]: Widen<(typeof en)[K]> }
