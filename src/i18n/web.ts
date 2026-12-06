// Texts that exist only on the web, or differ from the Android app's wording.

export const webEn = {
  not_configured_text: 'This build has no server address. Add VITE_SUPABASE_URL and VITE_SUPABASE_KEY to .env.local (or the Cloudflare build settings) and build again.',
  banned_text: 'Your account was suspended for breaking the community rules. If you think this is a mistake, write to ruperstilcki90@gmail.com.',
  signin_redirecting: 'Opening Google…',
  signin_web_note: 'Use the same Google account as in the Android app to see your points and ratings.',
  get_app: 'Get the Android app',
  loading: 'Loading…',
  page_not_found: 'This page does not exist.',
  go_home: 'Go to the ads',
  watch_leave_browser: 'Leave the ad? Watching starts over and the progress is lost.',
  sign_out_web_hint: 'Signs out only in this browser',
} as const

export type WebKey = keyof typeof webEn

export const webSr: Partial<Record<WebKey, string>> = {
  not_configured_text: 'Ovaj build nema adresu servera. Dodaj VITE_SUPABASE_URL i VITE_SUPABASE_KEY u .env.local (ili u Cloudflare podešavanja build-a) i ponovo napravi build.',
  banned_text: 'Tvoj nalog je suspendovan zbog kršenja pravila zajednice. Ako misliš da je u pitanju greška, piši na ruperstilcki90@gmail.com.',
  signin_redirecting: 'Otvaram Google…',
  signin_web_note: 'Koristi isti Google nalog kao u Android aplikaciji, pa ćeš videti svoje poene i ocene.',
  get_app: 'Preuzmi Android aplikaciju',
  loading: 'Učitavanje…',
  page_not_found: 'Ova stranica ne postoji.',
  go_home: 'Idi na reklame',
  watch_leave_browser: 'Napuštaš reklamu? Gledanje kreće ispočetka i napredak se gubi.',
  sign_out_web_hint: 'Odjavljuje samo u ovom pregledaču',
}
