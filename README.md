# AdRate Web

Web verzija aplikacije AdRate. Korisnik gleda kratke video reklame do kraja, ocenjuje ih zvezdicama i lajkom, piše zašto, komentariše i skuplja poene. Admin postavlja reklame i moderira komentare. Sve je isto kao u Android aplikaciji, sa istim nalogom i istim poenima.

Sajt: https://adrate.pages.dev (kad se poveže Cloudflare Pages, vidi [SPEC.md §8](SPEC.md))

## Pregled

| Deo | Šta je korišćeno | Gde je |
|---|---|---|
| **Frontend** | TypeScript, React 19, Vite 8 | Statičan sajt na Cloudflare Pages |
| **Backend** | Nema sopstvenog servera. Aplikacija koristi iste Supabase funkcije kao Android (`start_view`, `submit_rating`…), a podatke štite RLS pravila | Supabase projekat `adrate` |
| **Prijava** | Supabase Auth, samo Google nalog (OAuth preusmeravanje, PKCE) | Supabase i Google Cloud |
| **Video i sličice** | Javni Storage bucket-i `ad-videos` i `ad-thumbnails` | Supabase |
| **Kod** | Javni repo `ruperstilcki/adrate`, samo web aplikacija | GitHub |
| **Android aplikacija** | Kotlin, Compose | Repo `ruperstilcki/adrate-android` |

Sve radi na besplatnom planu. Ne uvodi ništa što traži karticu ili plaćeni plan.

```
Android  ⇄  Supabase (Postgres, Auth, Storage)  ⇄  Web
```

Web nema lokalnu bazu: bez interneta nema ni videa. Šta web ima, a šta ne (Google reklame i pauza reklama su samo u Android aplikaciji), piše u [SPEC.md](SPEC.md).

## Pokretanje u lokalu

Potrebni su Node 22 (`.nvmrc`) i npm.

1. Instaliraj pakete:
   ```sh
   npm install
   ```
2. Napravi `.env.local` po uzoru na `.env.example`. Vrednosti su iste kao `supabase.url` i `supabase.key` u `../local.properties`, a ključ počinje sa `sb_publishable_`:
   ```
   VITE_SUPABASE_URL=
   VITE_SUPABASE_KEY=
   ```
3. Pokreni aplikaciju:
   ```sh
   npm run dev
   ```
4. Otvori http://localhost:5173. Za prijavu `http://localhost:5173/**` mora da postoji u Supabase → Authentication → URL Configuration → Redirect URLs.

> **Pažnja:** lokalna verzija koristi **istu, pravu bazu** kao sajt i telefon. Ocena u lokalu je prava ocena, sa pravim poenima.

`service_role` i `sb_secret_` ključevi nikad ne ulaze u web aplikaciju.

## Testovi

| Komanda | Šta proverava | Šta traži |
|---|---|---|
| `npm test` | Logiku sa istim pravilima kao Android (nivoi, brojanje gledanja, provera videa, cena pauze, ruter) | Ništa |
| `npm run e2e` | Ceo tok u Chromium-u protiv lažnog servera: prijava, onboarding, gledanje bez premotavanja, ocena, komentari, profil, podešavanja, admin sa slanjem videa | Jednom `npx playwright install chromium` |
| `npm run build` | Tipove i produkcioni build, u `dist/` | `.env.local` (bez njega aplikacija prikazuje „Server not configured“) |

Testovi nikad ne koriste pravi Supabase. Lažni server je u `e2e/fake.ts`, a probni video (WebM, jer Playwright-ov Chromium ne pušta H.264) pravi `node e2e/make-fixtures.mjs`. Ono što testovi ne mogu da pokriju proverava se ručno, po listi u [docs/PROVERA.md](docs/PROVERA.md).

Snimci svih ekrana, za proveru izgleda: `SCREENS=1 npx playwright test e2e/screens.spec.ts` (u `test-results/screens/`).

## Deploy

`git push` na `main` pokreće build na Cloudflare Pages i za minut-dva objavljuje novu verziju.

Podešavanja na Cloudflare-u:

- build komanda `npm run build`, izlaz `dist`, root prazan;
- env promenljive `VITE_SUPABASE_URL` i `VITE_SUPABASE_KEY`.

Build pravi `dist/_headers` sa CSP-om (skripte samo sa sajta, mreža, video i slike samo sa Supabase-a i Google avatara). `public/_redirects` šalje sve adrese na `index.html`.

## Baza

- **Šema i funkcije:** `../supabase/migrations/` u Android repo-u. Web ne menja šemu.
- **Sve odluke** (poeni, dnevni limit, „gledaj do kraja“, ban, admin) donosi server. Web samo ne nudi prečice.

## Tekstovi

Tekstovi su isti kao u Android aplikaciji. `npm run strings` ih prepisuje iz `../app/src/main/res/values*/strings.xml` u `src/i18n/en.ts` i `sr.ts`. Ono što postoji samo na webu je u `src/i18n/web.ts`.

## Struktura

```
src/
  app/      AuthGate, okvir sa karticama, ruter, deljene komponente, stilovi
  screens/  Feed, gledanje, ocena, komentari, moje ocene, profil, podešavanja
  admin/    Admin ekrani i slanje videa (učitava se samo za admina)
  lib/      Supabase klijent, API pozivi, greške, nivoi, provera videa, cena pauze
  i18n/     Tekstovi (en, sr)
e2e/        Testovi u pregledaču i lažni Supabase
```
