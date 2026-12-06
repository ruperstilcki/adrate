# AdRate Web: specifikacija

Web verzija aplikacije AdRate. Korisnici gledaju kratke video reklame do kraja, ocenjuju ih, komentarišu i skupljaju poene, isto kao na telefonu. Admin postavlja reklame i moderira komentare.

Web koristi **istu Supabase bazu i iste serverske funkcije** kao Android aplikacija (`../SPEC.md`, `../supabase/migrations/`). Ista pravila zato važe na oba mesta: dnevni limit, „gledaj do kraja“, poeni, komentari i ban. Isti Google nalog je isti korisnik na telefonu i na webu.

## 1. Tehnologija i hosting

| Šta | Izbor | Zašto |
|---|---|---|
| Jezik i framework | TypeScript, React 19, Vite 8 | Isto kao Saldo web; statičan sajt bez sopstvenog servera |
| Server | Postojeći Supabase projekat `adrate` (`supabase-js`) | Ista baza, Auth i Storage kao Android |
| Lokalna baza | Nema | Bez interneta nema ni videa, pa offline rad nema smisla |
| Testovi | Vitest za logiku, Playwright za glavne tokove protiv lažnog servera | Testovi nikad ne koriste pravi Supabase |
| **Hosting** | **Cloudflare Pages, besplatan plan** (`adrate.pages.dev`) | Kao Saldo i FamilyTreeAtlas |
| Kod | Javni repo `ruperstilcki/adrate`, samo folder `web/` | Android kod ostaje u `adrate-android` |

Ciljani trošak je 0. Ne uvodi ništa što traži karticu ili plaćeni plan.

**Podržani pregledači:** Chrome, Edge i Firefox na računaru, Chrome na Android-u. Safari treba da radi, ali se ne testira posebno.

**Bez SSR-a.** SPA sa `public/_redirects` (`/* /index.html 200`).

### Konfiguracija

`.env.local` (van git-a) po uzoru na `.env.example`:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_KEY=
```

Vrednosti su iste kao `supabase.url` i `supabase.key` u `../local.properties`. Ključ je `sb_publishable_…`: sme da bude u klijentu, a podatke štite RLS i `SECURITY DEFINER` funkcije. **`service_role` i `sb_secret_` ključevi nikad ne ulaze u web aplikaciju.**

Build bez ovih vrednosti ne pada, nego aplikacija prikazuje „Server nije podešen“, kao Android.

## 2. Prijava

- Samo Google: `supabase.auth.signInWithOAuth({ provider: 'google' })`, PKCE tok, povratak na `<origin>/`.
- Android koristi Google ID token, a web OAuth preusmeravanje. Za web zato Supabase Google provider mora da ima **Client Secret** web klijenta, a Google web klijent mora da ima Supabase callback kao „Authorized redirect URI“ (§8).
- Google Auth Platform ostaje u **Testing** režimu: aplikacija traži samo `openid`, `email` i `profile`, pa korisnici ne moraju da budu na listi testera (izuzetak za osnovne opsege).
- **Odjava odjavljuje samo web:** `signOut({ scope: 'local' })`. Podrazumevani `global` bi odjavio i telefon.
- Tok posle prijave je isti kao `AuthGate` na Android-u: `my_status` i `app_config` → ban ekran → onboarding (novi korisnik ili nova verzija uslova) → aplikacija. `min_app_version` važi samo za Android.

## 3. Šta web ima

| Deo | Web | Napomena |
|---|---|---|
| Feed, dnevni napredak, „Oceni sada“ | ✔ | `get_feed`, `my_status` |
| Gledanje bez premotavanja | ✔ | §4 |
| Ocena (zvezdice, like, oznake, „zašto“, javni komentar) | ✔ | `submit_rating` |
| Komentari, odgovori, lajk, prijava, blokiranje, brisanje svog | ✔ | `get_comments`, `post_comment`… |
| Moje ocene | ✔ | `get_my_ratings` |
| Sajt oglašivača posle gledanja (ocena, diskusija, Moje ocene) | ✔ | nova kartica, `noopener noreferrer`; `record_site_visit` (Android SPEC §7.6) |
| Profil, nivo, istorija poena, izmena profila | ✔ | `points_ledger`, `update_my_profile` |
| Podešavanja: jezik, blokirani, pravne stranice, odjava, brisanje naloga | ✔ | `delete_my_account` |
| Admin: reklame, postavljanje i izmena, pregled, statistika, prijave, podešavanja | ✔ | §5 |
| Google reklame (AdMob interstitial) i pauza reklama za poene | ✘ | AdMob postoji samo u aplikacijama |
| Google reklame na webu (AdSense) | kasnije | Traži sopstveni domen i odobrenje sajta |

## 4. Gledanje bez premotavanja na webu

Server je merodavan (`start_view` pokreće serverski sat, `complete_view` prihvata kraj tek posle `trajanje − 1,5 s`). Klijent samo ne nudi prečice:

1. `start_view` pa tek onda puštanje. Video je običan `<video>` **bez ugrađenih kontrola**: samo pusti/pauza i zvuk.
2. Premotavanje se poništava: na `seeking` se video vraća na najdalje odgledano mesto. Brzina se drži na 1× (`ratechange`). Bez picture-in-picture i bez preuzimanja.
3. Broji se samo stvarno odgledano vreme (≥ 90 % trajanja), kao `WatchTracker` na Android-u.
4. Kad tab ode u pozadinu, video se pauzira. Pri izlasku dok video traje stiže upozorenje da se napredak gubi.
5. Na kraju `complete_view`. Ako server kaže da je prerano, klijent sačeka `remaining_ms` i pokuša ponovo.

## 5. Admin

Vidi ga samo nalog sa `role = 'admin'`; server proverava ulogu na svakom pozivu.

- **Lista reklama** (`admin_ad_stats`) sa uključivanjem i isključivanjem.
- **Nova reklama:** MP4, 5–120 s, najviše 50 MB (upozorenje iznad 20 MB), isto kao `VideoMetadata` na Android-u. Trajanje i dimenzije čita `<video>`, a sličicu pravi `<canvas>` iz kadra na 1 s (JPEG). Video se šalje sa prikazom napretka. Reklama se snima **neaktivna**; admin je pogleda i uključi.
- **Izmena, pregled i statistika** (`admin_ad_details`). Sajt oglašivača se upisuje uz reklamu (`example.com` → `https://example.com`, `src/lib/website.ts`), a statistika pokazuje koliko je korisnika otvorilo sajt.
- **Prijavljeni komentari:** sakrij/prikaži, odbaci prijave, suspenduj/vrati autora.
- **Podešavanja aplikacije:** dnevni limit, verzija uslova i ostale kolone `app_config` koje admin sme da menja, plus `admin_settings`.

## 6. Bezbednost i privatnost

- Build pravi `dist/_headers` sa CSP-om: skripte samo sa sajta, mreža samo ka Supabase-u, slike i video sa Supabase-a i Google avatara.
- Nema analitike, kolačića za praćenje ni reklamnih skripti.
- Politika privatnosti i uslovi ostaju na `https://ruperstilcki.github.io/adrate-android/play/site/` i dobijaju odeljak o web verziji.

## 7. Jezici

Engleski i srpski (latinica), isti tekstovi kao Android. `scripts/import-android-strings.mjs` ih prevodi iz `../app/src/main/res` u `src/i18n/`. Izbor: sistemski, English ili Srpski, pamti se u pregledaču.

## 8. Ručni koraci (daju se korak po korak kad dođu na red)

1. ✅ GitHub repo `ruperstilcki/adrate` (javan).
2. ✅ Cloudflare → Workers & Pages → Create application → link za **Pages** na dnu (ne Workers forma sa „Deploy command“) → poveži repo: build `npm run build`, izlaz `dist`, env `VITE_SUPABASE_URL` i `VITE_SUPABASE_KEY`.
   GitHub aplikacija **Cloudflare Workers and Pages** mora da ima `adrate` u **Repository access** (github.com/settings/installations), inače Cloudflare piše „This project is disconnected from your Git account“ i push ne pravi novu verziju. Aplikaciju ne deinstalirati: to bi prekinulo i Saldo.
3. ✅ Google Cloud → OAuth klijent **AdRate web**: Authorized JavaScript origins `https://adrate.pages.dev` (i `http://localhost:5173` tek ako zatreba prijava pri lokalnom razvoju); Authorized redirect URI `https://grxvpbnugbnsrtioonfq.supabase.co/auth/v1/callback`.
4. ✅ Supabase → Authentication → Sign In / Providers → Google: **Client Secret** web klijenta (Client IDs ostaju). Google ceo secret prikazuje samo kad se napravi, pa se pravi novi (**Add Secret**); stari se posle isključuje i briše.
5. ✅ Supabase → Authentication → URL Configuration: Site URL `https://adrate.pages.dev`; Redirect URLs `https://adrate.pages.dev/**` i `http://localhost:5173/**`.

## 9. Faze

| Faza | Sadržaj | Status |
|---|---|---|
| W1 | Projekat, konfiguracija, prijava, onboarding, ban, raspored sa karticama, podešavanja (jezik, odjava) | ✅ kod i deploy (adrate.pages.dev), Google prijava radi |
| W2 | Feed, gledanje, ocena, komentari, moje ocene, profil i poeni, blokirani, brisanje naloga | ✅ |
| W3 | Admin | ✅ |
| W4 | E2E testovi, uputstvo za ručnu proveru (`docs/PROVERA.md`), politika privatnosti za web | ✅ (politika privatnosti ima deo o web verziji i sajtovima oglašivača) |

## 10. Dnevnik odluka

| Datum | Odluka |
|---|---|
| 6. 12. 2026 | Web ima korisnički deo i admin. Google reklame na webu (AdSense) tek uz sopstveni domen. Hosting Cloudflare Pages, kao Saldo. |
| 6. 12. 2026 | Imena klasa i adrese zahteva ne smeju da liče na reklame (`ad-card`, `/ads?id=`): blokatori (EasyList) ih kriju ili blokiraju. Čuva ih `e2e/adblock.spec.ts` i lažni server. |
| 6. 12. 2026 | Sajt oglašivača tek posle gledanja, broji se jednom po korisniku, bez poena (kao Android). |
