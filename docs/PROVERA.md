# AdRate Web: ručna provera

Ovo testovi ne mogu da pokriju, jer traži pravi Google nalog, pravi Supabase ili pravi telefon. Proveri posle prvog deploy-a i posle većih izmena.

## Prijava

1. [ ] **Google prijava** na sajtu radi i vraća na sajt prijavljenog.
2. [ ] **Isti nalog kao na telefonu:** poeni, nadimak i „Moje ocene“ su isti na webu i u aplikaciji.
3. [ ] **Odjava na webu** ne odjavljuje telefon.
4. [ ] **Lokalno:** prijava radi i na http://localhost:5173.

## Gledanje i ocena (na pravoj reklami)

5. [ ] Reklama se pušta, ima zvuk, a pauza i nastavak rade.
6. [ ] **Nema premotavanja:** strelice, klik na traku ni medijski tasteri ne pomeraju video napred.
7. [ ] **Drugi tab:** prelazak na drugi tab pauzira reklamu.
8. [ ] Posle kraja otvara se ocena. Poeni posle ocene su isti na webu i na telefonu.
9. [ ] **Telefon pa web:** reklama odgledana na telefonu, a neocenjena, na webu se nudi kao „Odgledano, oceni sada“.
10. [ ] **Chrome na Android-u:** gledanje radi i u uspravnom i u položenom položaju.

## Komentari

11. [ ] Javni komentar uz ocenu vidi se i u aplikaciji.
12. [ ] Prijava komentara sa weba stiže adminu (na webu i u aplikaciji).

## Admin

13. [ ] **Nova reklama** (pravi MP4, 5–120 s): sličica izgleda dobro, video se šalje sa napretkom, a reklama je snimljena kao neaktivna.
14. [ ] Pregled pušta novu reklamu. Posle uključivanja reklama se pojavljuje u feed-u na telefonu.
15. [ ] Izmena podešavanja (npr. dnevni limit) važi i u aplikaciji.

## Sajt

16. [ ] U DevTools → Console nema grešaka „Content Security Policy“ ni tokom gledanja ni na admin ekranima.
17. [ ] Ikona i naziv su dobri kod „Install app“ (Chrome).
