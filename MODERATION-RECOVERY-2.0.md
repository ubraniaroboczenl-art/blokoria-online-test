# BLOKORIA LAB 19.3 · Odzyskiwanie zgłoszeń i odwołań

**Próba na danych testowych.** Nie uruchomiono zewnętrznego rejestru dla graczy na Render. Plik świata sam nie wystarczy do odzyskania spraw.

| Sytuacja | Skąd wracają decyzje |
|---|---|
| v3, dostępna oryginalna baza | Z aktualnej tabeli zgłoszeń w tej bazie. Po utracie oryginału ten wariant nie zadziała. |
| v4, utrata oryginału | Z aktualnego, osobno zaszyfrowanego zapisu w niezależnej bazie rejestru. Musi być przygotowany przed awarią. |
| Brak wiarygodnego źródła, niespójny zapis lub błędny klucz | Import zostaje przerwany. Nie inicjalizuj zastępczego rejestru po utracie oryginału. |

## Zasady przywracania

- Archiwa map v3 i v4 nadal nie zawierają treści spraw. Po eksporcie mogły pojawić się odwołania, uchylenia kar lub usunięcia. Obowiązuje aktualny stan, również przy starszym pliku świata.
- Wracają wyłącznie sprawy, których zgłaszający i wskazana postać zachowali tę samą tożsamość w obu źródłach. Dla miejsca bez znanego autora wystarczy zgłaszający. Nowa postać na tym samym telefonie nie dziedziczy starej sprawy. Brak jednej ze stron w odtwarzanym świecie oznacza też pominięcie powiązanego ograniczenia. Przed przełączeniem oceń liczbę pominiętych spraw i wybierz możliwie świeże archiwum.
- Zachowane są pierwotny termin kary, numer decyzji, powód odwołania i wynik. Po 30 dniach sprawa wygasa, o ile nie trwa ograniczenie. Serwer usuwa przeterminowane wpisy przy starcie i co godzinę. Po zatrzymaniu usługi zapisy mogą pozostać do następnego czyszczenia. Import ponownie sprawdza termin.
- Zmiana zgłoszenia, odwołania, decyzji lub wyniku operacji po imporcie unieważnia przygotowaną bazę. Wykonaj ponowny import do nowej pustej bazy. Nie omijaj kontroli wersji danych.

## Kontrola budowli w kwarantannie

1. Przeprowadź import i weryfikację według instrukcji v3 lub v4. Zapisz liczbę odtworzonych i pominiętych spraw. Nie otwieraj gry dla graczy.
2. Ustaw prywatnie `BLOKORIA_DATABASE_URL` na odizolowaną bazę docelową. Uruchom `node moderate.mjs audit`. Polecenie działa tylko w kwarantannie, wyłącznie w trybie odczytu. Zwraca po jednym wierszu na sprawę budowlaną. Ogranicz dostęp do wyniku, bo zawiera numer sprawy, pokój i współrzędne.
3. Dla `missing-room` brak mapy. Przy `inspect-map` obejrzyj miejsce na odizolowanej kopii. Wynik `removal-matches` potwierdza puste pola i zgodne znaczniki usunięcia we wszystkich wybranych komórkach. Nie ocenia reszty budowli. Pusty raport nie wyklucza dawnych treści, których zgłoszenia usunięto.
4. Starszy świat może zawierać usunięte wcześniej bloki. Oczekujące usunięcie wraca do oceny jako `open`, bez zaznaczenia i kodu podglądu. Oczekujące cofnięcie wraca do `removed`, z zachowanym odwołaniem. Żadne z tych zleceń nie zmienia mapy automatycznie.
5. Próbę zakończ na weryfikacji. Przy rzeczywistym przełączeniu sprawdź wyniki przed aktywacją. Rozbieżności pozostaw do decyzji moderatora przy wyłączonym dostępie publicznym. Po aktywacji ponownie sprawdź sprawę przed wydaniem polecenia. Nie usuwaj nowszych budowli na podstawie starego zgłoszenia.

## LAB 19.2 · Odczyt wskazanych bloków

Po imporcie, w odizolowanej bazie w kwarantannie, użyj numeru sprawy budowlanej z `audit`. W obu poleceniach zastąp `ID` tym numerem. Pracuj w prywatnym katalogu poza serwerem WWW i repozytorium.

```sh
umask 077
node moderate.mjs inspect ID
node moderate.mjs inspect ID html > kontrola.html
```

Pierwsze polecenie daje szczegóły w JSON. Drugie tworzy interaktywny raport do otwarcia lokalnie w przeglądarce. Otwórz go tylko po pomyślnym zakończeniu polecenia. Plik działa bez sieci. Wybierz poziom i numer pola lub przechodź strzałkami. Numeracja zaczyna się od wskazanego bloku. Pozostałe numery dotyczą tylko zaznaczenia w tej decyzji. Nie używaj ich w poleceniu usuwania. Przy braku zaznaczenia widać wyłącznie punkt zgłoszenia. Obrys przerywany oznacza brak oceny danego miejsca. Raport HTML pomija kod pokoju i numer sprawy, ale zawiera współrzędne i stan decyzji. Chroń go i usuń po kontroli.

| Wynik pola | Znaczenie dla moderatora |
|---|---|
| `original` | Zgadza się materiał, autor i znacznik postawienia. Przy decyzji o usunięciu starsza mapa może znów zawierać zgłoszony blok. |
| `different-placement` | Zgadza się materiał i autor, ale znacznik jest inny. Pozostaw blok na miejscu. Sam znacznik nie określa daty budowy. |
| `different-block`, `different-owner` | Materiał lub właściciel są inni. Zachowaj istniejący blok. |
| `unknown-stamp`, `unknown-owner` | Brak wiarygodnej identyfikacji. Pozostaw bez zmian. |
| `removal-matches` | Puste pole ma zapis usunięcia i ten sam znacznik co decyzja. |
| `empty-unverified` | Samo puste miejsce nie potwierdza usunięcia. Nie odtwarzaj bloku na tej podstawie. |
| `missing-room` | Brak mapy. Sprawdź wybór archiwum. |

`otherPlot` wskazuje działkę innej postaci niż autor ze zgłoszenia. Każde takie pole wymaga oceny, nawet jeśli usunięcie jest potwierdzone. Wynik zbiorczy `removal-matches` wymaga potwierdzenia wszystkich wybranych pól bez konfliktu działki. Przy `inspect-map` pozostaw mapę w kwarantannie do czasu oceny. Przy cofnięciu decyzji odbudowane bloki dostają nowe znaczniki. Sam materiał nie potwierdza odbudowy.

Oba odczyty wymagają kwarantanny i używają transakcji tylko do odczytu. Każde wywołanie ocenia stan z chwili rozpoczęcia własnego odczytu. Po zmianie danych powtórz kontrolę i weryfikację aktualności importu. Podgląd nie zmienia mapy ani decyzji.


## LAB 19.3 · Blokada otwarcia świata

Przywrócone światy pozostają w kwarantannie do osobnego polecenia `activate`. Kontrola działa dla v3 i v4. Do przywrócenia oraz aktywacji używaj tej samej aktualnej wersji narzędzi. Bazy zaimportowane przed 19.3 nie mają wykazu spraw wymaganego przez blokadę. Powtórz import do nowej pustej bazy przed przełączeniem. Nie używaj starszego programu do obejścia kontroli.

Po `verify` sprawdź pole `clearance` w wyniku `node moderate.mjs audit`. Pracuj wyłącznie na docelowej bazie w kwarantannie. Zwykła próba kopii kończy się przed aktywacją.

| Stan | Co zrobić |
|---|---|
| `matched` | Wszystkie wybrane pola potwierdzają usunięcie bez konfliktu działki. Ta sprawa nie wymaga dodatkowego zatwierdzenia. |
| `pending` | Obejrzyj pola i decyzję. Pozostaw świat zamknięty do czasu oceny. |
| `kept` | Moderator zatwierdził zachowanie konkretnej wersji mapy w tej sprawie. |
| `missing-room` | Brak mapy blokuje aktywację. Poszukaj właściwego archiwum. Zatwierdzenie bez mapy jest niedostępne. |

Dla każdej sprawy `pending` odczytaj `node moderate.mjs inspect ID` i w razie potrzeby wygeneruj prywatny podgląd HTML. Porównaj skrót wersji w raporcie z początkiem pola `version` w JSON. Jeśli są różne, powtórz ocenę. Jeżeli po sprawdzeniu decyzji, autorstwa, praw do działki i materiałów moderator świadomie zatwierdza pozostawienie tego fragmentu w obecnym stanie, może użyć poniższego polecenia. Podstaw identyfikator sprawy i pełną wartość `version` z ocenionego odczytu.

```sh
node moderate.mjs keep ID WERSJA ZACHOWAJ
node moderate.mjs audit
```

Nie zatwierdzaj zbiorczo. Jeśli mapa wymaga naprawy lub nie potrafisz rozstrzygnąć konfliktu, nie wydawaj zgody. Zachowanie mapy nie unieważnia decyzji, nie rozstrzyga odwołania, nie odbudowuje ani nie usuwa bloków. Dostęp do tego polecenia opiera się na prywatnych uprawnieniach do bazy. Identyfikator wersji nie służy do logowania.

Zgoda dotyczy jednej sprawy, importu, mapy pokoju i zapisanych zabezpieczeń. Ponowny zapis wiersza pokoju wymaga ponownej oceny, także przy identycznym materiale. Zmiana listy spraw, decyzji lub wygaśnięcie sprawy przed przełączeniem wymaga ponownego importu. W razie równoczesnego zapisu zatrzymaj zapisy i ponownie sprawdź stan. Raport HTML pokazuje stan z chwili wygenerowania.

`activate` powtarza kontrolę pod blokadą przed zwolnieniem kwarantanny i przed zmianą głównej bazy w rejestrze v4. Pomyślna aktywacja usuwa tymczasowy wykaz zgód. Jeżeli rejestr v4 już przełączył się na ten cel, a lokalna transakcja nie zakończyła się, ponów operację wyłącznie dla tej samej bazy. Narzędzie ponownie sprawdzi cały wykaz, również wcześniej zatwierdzone sprawy, które w międzyczasie wygasły. Nie zmieniaj danych w trakcie przełączenia.

Blokada obejmuje zgłoszenia budowli zachowane po imporcie. Nie wykrywa problemów nigdy niezgłoszonych ani pominiętych spraw. Nie zastępuje kontroli pozostałych danych, aktualności kopii i procedury przełączenia serwera.


## Wymagania v4

W niezależnej bazie osobna tabela `blokoria_moderation_snapshot` zawiera jedną bieżącą, zaszyfrowaną wersję spraw, w tym materiał zgłoszeń. Wpis tożsamości zawiera tylko losowe odwołanie do tej wersji. Obie tabele zmieniają się w jednej transakcji. Niepotwierdzony zapis blokuje odzyskanie. Naprawa wymaga sprawnej bazy oryginalnej.

Ustaw osobny losowy klucz `BLOKORIA_MODERATION_KEY` o długości 32 bajtów w postaci 64 małych znaków szesnastkowych. Nie używaj klucza rejestru ani hasła archiwum. Zabezpiecz obydwa klucze poza bazami. Serwer, prywatne narzędzie decyzji i program eksportu oraz odtwarzania wymagają dostępu do rejestru i obu kluczy. Monitor plików ich nie potrzebuje.

Jeżeli rejestr v4 powstał przed tą zmianą, zatrzymaj zapisy, rozlicz oczekujące operacje dotychczasowym narzędziem i wykonaj nowy eksport z oryginalnej bazy z uprawnieniami utworzenia tabeli. Sprawdź próbny import. Nie uruchamiaj starszego serwera po aktualizacji. Włączając v4 dla graczy, najpierw ustal zasady retencji kopii dostawcy, obsługi żądań usuwania i dostępu do kluczy, zaktualizuj informację o prywatności i zmierz koszt pełnego zapisu kolejki.

## Próby automatyczne

W lokalnym klastrze PostgreSQL dla testów ustaw `BLOKORIA_TEST_POSTGRES_URL`. Uruchom `node restore-after-erasure-test.mjs`, następnie `node restore-after-erasure-test.mjs --registry`. Test tworzy i usuwa własne bazy. Obejmuje również utratę oryginału po złożeniu odwołania, podmianę zaszyfrowanego zapisu, ponowne utworzenie postaci i blokadę nieaktualnej aktywacji.
