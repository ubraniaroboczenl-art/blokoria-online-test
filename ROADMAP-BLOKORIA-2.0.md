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
**Postęp – Render Postgres (26.12.2026):** za zgodą właściciela utworzona płatna baza `blokoria-2-0-lab-db` (PostgreSQL 18, region Frankfurt, `basic_256mb`, 1 GB dysku), ID `dpg-dcnfsvss728c73e7jvgg-a`. Status Render: `available`. Dostęp zewnętrzny ma pustą listę dozwolonych IP (nie otwierać jej tylko dla diagnostyki). **Brakuje jeszcze podłączenia** w ustawieniach usługi `blokoria-2-0-lab`: ustawić tajną zmienną `BLOKORIA_DATABASE_URL` na *Internal Database URL* skopiowany w Render Database → Connect. Nie wpisywać adresu zawierającego hasło do GitHub, czatu ani logów. Po zapisaniu zmiennej sprawdzić wdrożenie i odtworzenie pokoju. Działa tylko przy uruchomieniu aktualnej gałęzi `feature/blokoria-2.0-lab`. Koszt planu plus dysk naliczany zgodnie z Render.

**Postęp – PostgreSQL (26.12.2026):** nowy adapter `postgres-room-storage.js` zapisuje pokoje, bloki i serwerowy profil gościa do PostgreSQL, pozwala odzyskać pokój po restarcie i chroni przed nadpisaniem pokoju podczas konfliktu kodów. Uruchamia się wyłącznie po ustawieniu tajnej zmiennej `BLOKORIA_DATABASE_URL`. Dodano niezależny automatyczny test `postgres-persistence-test.mjs`, który korzysta z jednorazowej bazy PostgreSQL w GitHub Actions. Test restartu, odtwarzania świata i rozdzielenia profili zakończył się sukcesem. **Na publicznym Renderze zmienna nie została ustawiona: trwały zapis w chmurze NIE jest jeszcze aktywny.** Nie utworzono ani nie opłacono żadnej bazy produkcyjnej.

**Postęp 26.12.2026:** wdrożony pierwszy, opcjonalny adapter zapisu na dysk do testów lokalnych. `room-storage.js` zapisuje atomowo świat i serwerowy profil gościa (drużyna, pupil, zdrowie, statystyki i gwiazdki); `persistence-test.mjs` automatycznie sprawdza odzyskanie pokoju i profilu po restarcie procesu. Działa tylko przy `BLOKORIA_DATA_DIR=/ścieżka/do/katalogu`. W publicznym Render Free jest **wyłączony**, ponieważ jego lokalny dysk jest nietrwały. Nie jest to jeszcze docelowy trwały zapis w chmurze. Dane ekwipunku i waluty pozostają w obecnej logice klienta, więc **nie są jeszcze trwale zapisywane online**.

- [ ] Projekt identyfikacji gracza (konto / bezpieczny identyfikator gościa), zarządzanie sesją, odtworzenie po rozłączeniu.
- [x] Kod adaptera i automatyczny test z prawdziwym PostgreSQL (tymczasowa baza CI).
- [x] Utworzenie płatnej utrzymywanej bazy Render PostgreSQL w regionie Frankfurt.
- [ ] Podłączenie tej bazy jako `BLOKORIA_DATABASE_URL`, test publicznej gry po deployu i ustalenie zasad kopii zapasowych.
- [ ] Trwałe pokoje i budowle z kontrolą uprawnień; identyfikacja właściciela, dostęp za kodem.
- [ ] Trwały zapis: świat, inwentarz, waluta, poziom, progres misji i statystyki. Rozstrzygnąć politykę zdrowia i jednorazowych nagród.
- [ ] Walidacja danych wejściowych, uprawnienia, ograniczanie wielkości zapisu i ochrona przed duplikacją nagród.
- [ ] Test restartu i ponownego połączenia: świat oraz stan gracza nie znikają.
- [ ] Plan odzyskiwania danych i kopii zapasowych.
- Uwaga: darmowy Render Web Service ma nietrwały dysk, a darmowy Render Postgres wygasa po 30 dniach i nie posiada kopii zapasowych. NIE WOLNO przechowywać tam jedynej wersji zapisów graczy.
- Działanie organizacyjne: odczyt Render z 26.12.2026 wskazuje brak bazy Postgres. Nie tworzyć płatnych zasobów bez akceptacji kosztów.

## Etap 2 – GRA I OCHRONA PRZED NADUŻYCIAMI
- [ ] Serwerowa walidacja trafień i odległości, w tym przeszkód pomiędzy graczem i potworem.
- [ ] Bezpieczne budowanie: ochrona terenów, uprawnienia do edycji, zapobieganie niszczeniu cudzych budowli.
- [ ] Wspólne misje, potwory, boss, uczciwy podział nagród.
- [ ] Eliminacja nadużyć waluty i punktów, testy odporności na spam.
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
Sprawdzić dostępne hostowane bazy PostgreSQL w budżecie i politykę kopii zapasowych. Następnie uzgodnić z użytkownikiem dostawcę i ewentualny koszt, podłączyć bazę do testowego Render, wykonać test restartu/deployu, dodać przechowywanie ekwipunku, monet i poziomów oraz uprawnienia właściciela świata. Nie uruchamiać nowych płatnych zasobów bez zgody.
