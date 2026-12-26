# BLOKORIA – plan rozwoju po testach 2.0 LAB
Data: 26.12.2026
Repozytorium: ubraniaroboczenl-art/blokoria-online-test
Gałąź rozwojowa: feature/blokoria-2.0-lab
Stabilna wersja: main / backup/blokoria-1.5-stable – BEZ ZMIAN.

## Potwierdzony stan
- 2.0 LAB na Render działa w przeglądarce telefonu i komputera.
- Użytkownik przetestował 3 prawdziwych graczy jednocześnie.
- Automatyczne testy sprawdziły 4 wirtualnych graczy, limit pokoju, drużyny, wspólne zabijanie potworów, nagrody i PvP.
- Ochrona sojuszników przed kilofem działa w testach użytkownika.
- Automatyczne testy obejmują składnię JavaScript wewnątrz strony HTML.

## Warunki projektu
- Platformy docelowe: Android i iOS, gra multiplayer online, wspólne budowanie, PvE i PvP.
- Budżet uzgodniony: ~100 EUR startowo i do ~50 EUR miesięcznie.
- Przed wydaniem: 1.5 pozostaje stabilna, nie scalać zmian LAB bez testów.
- Monetyzacja docelowa: dobrowolne reklamy z nagrodami; 5 pierwszych dziennie jako podstawowy próg, następne tylko po świadomym włączeniu możliwości ich oglądania przez gracza; każda reklama odpalana osobno, bez przerywania rozgrywki, bez przewagi w PvP. Polityki reklam dla dzieci uwzględnić przed aktywacją. Żadnych realnych reklam w LAB.

## Etap 1 – TRWAŁY ZAPIS ŚWIATA (najwyższy priorytet)

**Postęp – serwerowo kontrolowane postępy (26.12.2026):** dodano `online-economy.js`, który na serwerze nalicza monety, XP, poziomy oraz surowce za faktycznie zaakceptowane kopanie, budowanie i walki z potworami; sprawdza dostępność składników przed budowaniem i wytwarzaniem przedmiotów. Stan `progress` jest zapisywany wraz z prywatnym profilem gościa w PostgreSQL. Klient online otrzymuje `adv_progress` i nie nalicza już samodzielnie nagród za bloki lub potwory; codzienne nagrody i płatne skórki są na razie zablokowane online, dopóki serwer nie kontroluje tych transakcji. Solo nadal używa dotychczasowego osobnego zapisu.

Test CI z jednorazową bazą PostgreSQL potwierdził odzyskanie monet, XP i ekwipunku po restarcie, kontrolę receptur, odmowę budowania bez materiałów oraz brak możliwości dopisania monet przez fałszywą wiadomość protokołu. Publiczny test pamięci świata po wdrożeniu nadal przeszedł pomyślnie. To **pierwszy etap**, nie ostateczny system kont i anty-cheat.

**Potwierdzone 26.12.2026:** Płatna baza Render PostgreSQL `blokoria-2-0-lab-db` (Frankfurt, Basic 256 MB, 1 GB) została uruchomiona i podłączona przez tajną zmienną `BLOKORIA_DATABASE_URL` do testowego serwera. Logi Render potwierdzają pomyślne połączenie z PostgreSQL, a automatyczny test przez publiczny WebSocket utworzył testowy pokój, zmienił blok i profil, po czym odzyskał świat i profil po **rzeczywistym ponownym wdrożeniu serwera**. Sprawdzenie zewnętrzne: `live-persistence-test.mjs verify 72DE0A` (testowy kod, bez danych prawdziwych graczy). Kontrola składni, testy 4 graczy, PvE/PvP i testy restartu działają w GitHub Actions.

Działa trwały zapis **świata (bloków) i serwerowego profilu** (m.in. drużyna, pupil, zdrowie i statystyki). **Nie ma jeszcze** trwałego serwerowego zapisu ekwipunku, monet ani poziomów — część tych danych pozostaje po stronie przeglądarki. Użytkownik nie powinien uznawać tej wersji za produkt gotowy dla klientów.

- [x] Stworzenie opcjonalnego lokalnego adaptera zapisu `room-storage.js` do testów i narzędzia automatycznego restartu.
- [x] Bezpieczny losowy identyfikator gościa w przeglądarce (pierwszy etap, bez pełnego systemu kont).
- [x] Serwerowy adapter `postgres-room-storage.js` i test PostgreSQL w jednorazowej bazie CI.
- [x] Utworzenie i podłączenie prawdziwej bazy Render PostgreSQL w regionie Frankfurt.
- [x] Automatyczny test publicznej gry po ponownym wdrożeniu: budowle i profil gościa wracają.
- [ ] Pełna identyfikacja właściciela świata, uprawnienia do edycji i bezpieczne ponowne łączenie sesji.
- [x] Serwerowy zapis ekwipunku (materiałów), monet, XP, poziomu i statystyk misji w obrębie pokoju; kontrolowane nagrody PvE, kopanie, budowanie i podstawowe receptury.
- [ ] Pełne misje, codzienne nagrody i sklep online z serwerową walidacją zakupów, a także ochrona przed farmieniem surowców przez wielokrotne stawianie i kopanie tych samych bloków.
- [x] Potwierdzono w dokumentacji Render automatyczne kopie PITR dla płatnej bazy (Hobby 3 dni, Pro 7 dni; zależnie od planu workspace).
- [ ] Wykonać oddzielny eksport logiczny, zaplanować przechowywanie poza Render i sprawdzić odtworzenie z kopii w odizolowanej bazie.
- [ ] Monitoring kosztów i pojemności bazy oraz limitowanie nadużyć i wzrostu zapisów.

## Etap 2 – GRA I OCHRONA PRZED NADUŻYCIAMI
**Postęp 26.12.2026:** wdrożono `block-protection.js`, oznaczanie nowych budowli identyfikatorem budowniczego, kontrolę niszczenia obcych bloków oraz trwałe znaczniki zapobiegające wielokrotnemu naliczaniu nagród za ten sam blok. Testy `block-protection-test.mjs` i PostgreSQL restart recovery zakończyły się sukcesem, w tym test ochrony po ponownym uruchomieniu serwera. Opis ograniczeń i procedura przywracania bazy: `SECURITY-BACKUP-2.0.md`.

- [ ] Serwerowa walidacja trafień i odległości, w tym przeszkód pomiędzy graczem i potworem.
- [x] Ochrona **nowo postawionych bloków** przed niszczeniem przez obcych graczy; nadzór właściciela pokoju i zapis praw po restarcie.
- [ ] Ochrona całych działek, prawa współbudowniczych i migracja/obsługa starszych niezidentyfikowanych budowli.
- [ ] Wspólne misje, potwory, boss, uczciwy podział nagród.
- [x] Brak nagród za wielokrotne stawianie i kopanie w tej samej komórce; materiał wraca tylko do budowniczego bez nowych monet i XP.
- [ ] Pełne zabezpieczenia przed fałszowaniem świata przy tworzeniu pokoju, automatycznym farmieniem i spamem.
- [ ] Rozgrywka ma być przyjemna, nie pay-to-win.

## Etap 3 – NIEZAWODNOŚĆ I MOBILE
- [ ] Automatyczne testy interfejsu w prawdziwej przeglądarce (menu, przyciski, 3D, połączenie).
- [ ] Testy ponownego wejścia po utracie Internetu i wybudzeniu serwera.
- [ ] Testy wydajności i sterowania na Androidzie, iPhonie oraz słabszych urządzeniach.
- [ ] Testy obciążeniowe wielu pokoi i czterech graczy w każdym.
- [ ] Kontrola limitów użycia serwera i budżetu.

## Etap 4 – PRZYGOTOWANIE DO SKLEPÓW
- [ ] Pakiet aplikacji Android, testy Google Play.
- [ ] Wersja iOS, zgodność z App Store.
- [ ] Polityka prywatności, bezpieczeństwo dzieci, zasady treści i zgodności z platformami.
- [ ] Google Play: nowe osobiste konta deweloperskie założone po 13.11.2023 co do zasady wymagają minimum 12 uczestników zamkniętego testu przez kolejnych 14 dni.
- [ ] Grafiki, opis, zgody, harmonogram wdrożenia.

## Etap 5 – MONETYZACJA PO SPEŁNIENIU WYMAGAŃ
- [ ] Wyłącznie reklamy z nagrodami dobrowolnie uruchamiane przez użytkownika.
- [ ] Domyślny próg 5 reklam dziennie; później osobne świadome odblokowanie kolejnych i każdorazowe uruchomienie.
- [ ] Nagrody kosmetyczne / niezwiększające szans PvP; brak nagłego wyświetlania reklam.
- [ ] Zasady dla użytkowników niepełnoletnich i wymagania reklamowe, możliwości wyłączenia.

## Bramka bezpieczeństwa
Każdą funkcję wdrażać wyłącznie na LAB i testować przed scaleniem do produkcji. Nie obciążać użytkownika testowaniem zmian sprawdzalnych automatycznie.

## Pierwsze najbliższe zadanie programistyczne
Rozszerzyć ochronę o **uprawnienia współbudowniczych i całych działek** bez psucia współpracy 2–4 graczy. Następnie zabezpieczyć tworzenie mapy po stronie serwera, wdrożyć konta/graczy niezależnych od jednego pokoju i potwierdzić możliwe do odtworzenia, oddzielne kopie bazy. Przed dodatkowymi kosztami uzyskać zgodę właściciela.
