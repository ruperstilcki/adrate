// Server errors are stable snake_case codes (`raise exception 'already_rated'`), as in RpcError.kt.

import { t } from '../i18n'

export class AppError extends Error {
  constructor(readonly code: string, message?: string) {
    super(message ?? code)
  }
}

const CODE = /^[a-z_]{3,40}$/

/** The stable code of anything a request threw. */
export function errorCode(error: unknown): string {
  if (error instanceof AppError) return error.code
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return 'network'
  const message = typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message).trim() : ''
  if (CODE.test(message)) return message
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return 'network'
  return 'unknown'
}

export function errorMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'network': return t('error_network')
    case 'not_authenticated': return t('error_not_authenticated')
    case 'banned': return t('error_banned')
    case 'terms_required':
    case 'terms_outdated': return t('error_terms_required')
    case 'underage': return t('error_underage')
    case 'invalid_name': return t('error_invalid_name')
    case 'invalid_birth_year': return t('error_invalid_birth_year')
    case 'ad_unavailable': return t('error_ad_unavailable')
    case 'already_rated': return t('error_already_rated')
    case 'rate_limited': return t('error_rate_limited')
    case 'view_not_found':
    case 'view_abandoned':
    case 'view_expired': return t('error_view_expired')
    case 'not_watched': return t('error_not_watched')
    case 'rate_first': return t('error_rate_first')
    case 'comment_not_found': return t('error_comment_not_found')
    case 'forbidden': return t('error_forbidden')
    case 'admin_cannot_self_delete': return t('error_admin_cannot_self_delete')
    default: return t('error_generic')
  }
}
