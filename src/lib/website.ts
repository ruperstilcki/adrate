// The advertiser's website (SPEC §5), the same rules as Website.kt and the SQL check on ads.website_url.

export const MAX_WEBSITE = 500

/** The SQL check: https, a host with a dot, no "user@" part (https://bank.com@evil.example opens evil.example). */
const VALID = /^https:\/\/[^\s/?#@:]+\.[^\s/?#@:]+(:\d{1,5})?([/?#]\S*)?$/

/**
 * What the admin typed, as it is saved: "Example.com/offer" becomes "https://example.com/offer" and http becomes
 * https. Blank means no website (null); anything else that is not a public https address is undefined.
 */
export function normalizeWebsite(input: string): string | null | undefined {
  const text = input.trim()
  if (!text) return null
  let rest: string
  const scheme = /^([a-z][a-z\d+.-]*):\/\//i.exec(text)
  if (scheme) {
    if (!/^https?$/i.test(scheme[1]!)) return undefined
    rest = text.slice(scheme[0].length)
  } else {
    rest = text
  }
  const end = rest.search(/[/?#]/)
  const host = end < 0 ? rest : rest.slice(0, end)
  const url = `https://${host.toLowerCase()}${end < 0 ? '' : rest.slice(end)}`
  return url.length <= MAX_WEBSITE && VALID.test(url) ? url : undefined
}

/** For the button: "https://www.example.com/offer" → "example.com". */
export function websiteHost(url: string): string {
  const host = url.replace(/^https?:\/\//i, '').split(/[/?#:]/)[0] ?? url
  return host.replace(/^www\./i, '')
}
