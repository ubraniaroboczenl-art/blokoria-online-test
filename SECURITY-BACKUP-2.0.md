# BLOKORIA 2.0 LAB — zabezpieczenia budowli i odzyskiwanie danych

Stan: 26.12.2026. **Wyłącznie gałąź testowa** `feature/blokoria-2.0-lab`; stabilna 1.5 bez zmian.

## Tworzenie świata online

Wiadomość `create` wymaga tylko wyboru operacji. Klient gry przekazuje też pseudonim i identyfikator gościa. Serwer ignoruje pola `world` i `seed`, również ze starszych wersji gry. Wysyła aktualną mapę w `welcome`. Zmiany bloków przechodzą przez istniejące kontrole uprawnień, materiałów i odległości.

Wcześniejsze zapisy zachowują swój teren i budowle. Ta zmiana nie sprawdza wstecz pochodzenia zasobów w starszych pokojach.

## Ochrona budowli (pierwszy etap)

- Serwer znakuje **nowe bloki postawione po wdrożeniu tej funkcji** skrótem bezpiecznego identyfikatora przeglądarki budowniczego, przechowywanym w bazie PostgreSQL.
- Inny uczestnik pokoju może budować własne rzeczy, ale nie może niszczyć tak oznaczonych bloków. Właściciel pokoju może usunąć blok dowolnego uczestnika.
- Odmowy są wysyłane jako `block_reject` i komunikat. Stan jest zapisywany i odtwarzany po restarcie.
- Stare bloki sprzed tej aktualizacji nie mają zapisanych właścicieli, nie można ich bezpiecznie przypisać wstecz.
- Kody pokoju są zaproszeniem, nie pełnym systemem kont. Uprawnienia do działek opisuje `PLOTS-2.0-INSTRUCTIONS.md`.
- Użytkownicy bez trwałego identyfikatora gościa nie mają trwałej własności bloków; typowy klient w przeglądarce sam tworzy identyfikator.

## Zapobieganie farmieniu monet i XP

- Serwer liczy nagrody, nie ufa kwotom wysyłanym przez gracza.
- Rozbieranie bloku postawionego przez gracza **nie jest wydobywaniem surowca**: nie daje nagród ani XP.
- Budowniczy odzyskuje jeden materiał po rozebraniu swojego bloku. Usunięcie go przez administratora pokoju nie daje mu cudzego surowca.
- Zapisujemy znacznik pozycji również po rozbiórce. Ponowne stawianie bloku w tym samym miejscu nie daje nagród za pierwszy raz ani postępu zadań.
- Serwer zapisuje dzienne nagrody za wydobycie i budowanie w oddzielnych zbiorach pól wspólnego profilu. Skrzynia zajmuje pole wydobycia. Odrzucone żądania nie zużywają nagrody. Serwer sprawdza też, czy postać jest w zasięgu 3 bloków od skrzyni i czy ma do niej dostęp bez przeszkód.
- Pole `rewards` w `blokoria_player_progress.progress` zawiera numer dnia UTC, dwie mapy bitowe i terminy kolejnych nagród za walkę. Nie jest wysyłane klientowi. Zmiana dnia czyści mapy przy kolejnej aktywności, a rozpoczęte przerwy w walce biegną dalej.
- Szyfrowana kopia wspólnego profilu obejmuje limity. Starszy zapis bez tego pola rozpoczyna naliczanie przy kolejnej akcji. Po odtworzeniu kopii obowiązuje stan z chwili eksportu. Nagrody odebrane po eksporcie mogłyby ponownie stać się dostępne.
- Weryfikacja wspólnych nagród zakłada jeden aktywny proces gry. Kilka niezależnych serwerów wymagałoby synchronizacji przed zatwierdzeniem akcji. Ochrona dotyczy jednej rozpoznanej postaci. Osobne profile mają osobne limity.

## Walka w LAB

Serwer i przeglądarka używają `combat-geometry.js`. Serwer sam sprawdza teren pokoju. Dla ciosu przyjmuje wysokość tułowia nad ziemią i sprawdza przecięcie odcinka z bryłami bloków. Pnie i ściany stanowią przeszkodę, liście są przepuszczalne tak jak przy chodzeniu. Zasięg wynosi 3,25 bloku w PvP, 3,45 przy atakowaniu potwora i 1,55 przy jego kontrataku. Maksymalna różnica wysokości punktów trafienia to 1,5 bloku.

Serwer zapisuje czas ostatniego uznanego trafienia dla każdej pary gracz–potwór w danym pokoju. Identyfikator sesji w pokoju jest publiczny. Stały identyfikator postaci pozostaje na serwerze. Trafienie wygasa po 20 sekundach, przy wyjściu z pokoju lub śmierci potwora. Po pokonaniu celu nagrodę dostają aktywni uczestnicy w odległości mniejszej niż 10 bloków w poziomie, z uwzględnieniem indywidualnych przerw między nagrodami. Lista trafień istnieje tylko w pamięci, tak jak bieżąca walka. Wygrana na arenie w trakcie przerwy nadal powoduje odrodzenie przeciwnika.

Moduł `monster-path.js` szuka pozycji, z której potwór może trafić gracza. Sprawdza sąsiednie pola w czterech kierunkach, do 12 kroków i w promieniu 9 bloków od miejsca odrodzenia. Omija obóz i arenę. Różnica wysokości między polami wynosi najwyżej jeden blok. Jeżeli nie ma osiągalnego celu, potwór próbuje wrócić do miejsca odrodzenia. Zabudowanie wszystkich wyjść może zatrzymać potwora do czasu otwarcia przejścia.

## Energia i straty w walce

Wspólny profil zawiera pole `expedition` z numerem dnia UTC, stanem energii, liczbą doładowań i pozostałą kwotą dzisiejszego łupu z potworów. Kopia wspólnego profilu obejmuje te dane. Starsze zapisy bez tego pola rozpoczynają z pełną pulą i zerowym ryzykiem. Zmiana dnia zeruje ryzyko i licznik doładowań.

Serwer oblicza stratę po śmiertelnym ciosie potwora na podstawie ostatniego uznanego trafienia tego samego przeciwnika. Po odrodzeniu gracza usuwa to trafienie. Naliczanie ryzyka uwzględnia wyłącznie faktyczny przyrost salda z walk z potworami. Premie za misje i PvP pozostają poza tą kwotą.

Serwer porównuje dzień, liczbę doładowań, cenę, ilość energii i oba salda z potwierdzoną ofertą. Zmienia saldo w pamięci jednego procesu gry i planuje zapis. Test PostgreSQL obejmuje równoczesne próby z dwóch sesji, zmienioną cenę, zachowanie skrzyni i ponowne użycie oferty po restarcie. To mechanizm na monety z gry. Prawdziwe płatności wymagają osobnego trwałego rejestru transakcji.

## Wyposażenie i warsztat

Wspólny profil zapisuje w polu `gear` poziomy miecza i zbroi oraz liczbę ciosów od ostatniego bloku. Starsze zapisy zaczynają z podstawowym mieczem i bez zbroi. W profilu widocznym dla pozostałych graczy dostępne są tylko poziomy przedmiotów. Licznik bloku, zapasy, saldo i oferty pozostają prywatne.

Serwer oblicza cenę i materiały według bieżącego poziomu. Ponownie porównuje je z potwierdzeniem oraz sprawdza aktualny zapas wymaganych surowców i saldo. Poziom może tylko wzrosnąć o jeden, dlatego ponowne potwierdzenie tej samej oferty nie pobierze zasobów. Obowiązuje założenie o jednym aktywnym procesie gry. Zapis PostgreSQL obejmuje przedmioty i saldo w tym samym profilu. Tak jak przy innych akcjach ostatnie zmiany mogą się cofnąć po awarii przed zapisem.

Serwer uwzględnia miecz wyłącznie po skutecznym trafieniu potwora. Zbroja zlicza tylko ciosy potworów. Po ulepszeniu zbroi zachowuje postęp do kolejnego bloku, w tym gotowość do obrony przy następnym ciosie. Zablokowany atak nie powoduje rany ani utraty monet. Testy obejmują równoczesne potwierdzenia, zmianę stanu materiałów, restart, odtworzenie zaszyfrowanej kopii i niezależne reguły obrażeń na arenie.

## Leczenie w obozie

Licznik `mobWounds` w profilu pokoju rośnie po ciosie potwora. Serwer ogranicza go do liczby brakujących serc. Leczenie zmniejsza licznik, a odrodzenie zeruje go przy obu rodzajach porażki. Brak licznika w starszych zapisach oznacza zero. Kopia pokoju zawiera niewyleczone obrażenia.

Po otwarciu zakładki serwer sprawdza pozycję w obozie, zdrowie, rodzaj obrażeń i wspólne saldo postaci. Oferta ma losowy identyfikator ważny w jednym połączeniu. Kolejna oferta zastępuje poprzednią. Potwierdzenie zużywa identyfikator i powtarza kontrolę warunków oraz ceny. Nie przechowujemy ofert w bazie. Test na oddzielnym PostgreSQL sprawdza równoczesne potwierdzenia w dwóch pokojach, stan zdrowia po restarcie i odrzucenie ponownego użycia oferty.

## Strażnicy obozu

Moduł `team-mission.js` otrzymuje wyłącznie akcje spełniające serwerowe warunki misji, również po wyczerpaniu energii. Przy pokonaniu potwora serwer przekazuje wszystkich nagrodzonych graczy razem, aby asysty liczyły się także przy ostatnim celu. Każde zwycięstwo zwiększa licznik tylko raz. Pierwsze dwie różne postacie muszą zaliczyć wkład. Udział wymaga przynajmniej dwóch rozpoznanych postaci w pokoju w chwili akcji.

W polu `room_security.guardians` są trzy liczniki i prywatna lista identyfikatorów uczestników. Klient dostaje liczbę uczestników i potwierdzenie własnego udziału. Wspólny profil zapisuje `guardiansClaimed` razem z saldem. Uczestnik, który wróci po ukończeniu misji, otrzyma premię przy wejściu, jeśli jeszcze jej nie dostał. Brak pól w starszych zapisach oznacza pusty postęp tej wyprawy i brak wypłaty.

Zapis pokoju i obecnych postaci korzysta ze wspólnej transakcji PostgreSQL. Nadal zakładamy jeden aktywny serwer. Nagłe przerwanie procesu przed zapisem może cofnąć ostatnie akcje. Powiązane urządzenia reprezentują jedną postać, ale gra nie ustala, czy jedna osoba korzysta z wielu osobnych profili.

## Krótka przerwa w zapisie PostgreSQL

Jeśli zapis trwa ponad 2 sekundy lub kończy się błędem, gracze widzą komunikat „Zapis opóźniony”. Po udanej transakcji ostrzeżenie znika. Nie powtarzaj zakupu. Po przywróceniu zapisu sprawdź saldo i wyposażenie w warsztacie.

- Serwer przechowuje oczekujące zmiany w pamięci. Przy próbie ponownego zapisu pobiera aktualny stan pokojów i postaci. Nie odtwarza listy akcji graczy. Po błędzie wznawia próby po 1,5 sekundy. W trakcie przerwy wejście do pokoju albo zmiana urządzenia może się nie udać.
- Jeśli zaginie odpowiedź na COMMIT, następna transakcja sprawdza poprzednie wersje profili pod blokadą wierszy. Uznaje zatwierdzenie tylko wtedy, gdy wszystkie zmienione profile mają oczekiwaną kolejną wersję i dokładnie odpowiadają wysłanym danym. Przy konflikcie wstrzymuje zapis. W przypadku utrzymującego się ostrzeżenia sprawdź dostępność bazy i czy działa tylko jeden serwer gry. Nie wymuszaj nadpisania profili.
- Przy zwykłym zamykaniu serwer zatrzymuje symulację i ponawia zapis przez kilka sekund. Jeśli nadal nie może zapisać zmian, kończy pracę z kodem błędu. Nagła utrata procesu lub zbyt długa awaria podczas wyłączania mogą spowodować utratę niezapisanych zmian. Ta kolejka nie zastępuje niezależnej kopii zapasowej.
- Test `npm run test:postgres-outage` wymaga lokalnej instancji testowej z uprawnieniami do tworzenia baz i zmiennej `BLOKORIA_TEST_POSTGRES_URL` z adresem localhost lub 127.0.0.1. Tworzy oddzielną bazę o losowej nazwie. Przerywa tylko sesje tej bazy, sprawdza odtworzenie i usuwa ją po teście. Utratę odpowiedzi po zatwierdzeniu symuluje w procesie testowym po rzeczywistym COMMIT.

## Ruch online

Serwer sprawdza kolejne pozycje w `movement.js`. Sprint klienta wynosi 6 bloków na sekundę. Serwer pozwala na 6,35 bloku na sekundę z niewielkim zapasem na opóźnienia. Gracz ma początkowo 1,6 bloku zapasu, najwyżej 3,75 po dłuższym postoju. Portal i odrodzenie ustawiają pozycję według terenu i przywracają początkowy zapas. Premia do biegu z trybu solo pozostaje lokalna.

Serwer sprawdza wszystkie kolumny na odcinku między kolejnymi pozycjami. W trybie online pojedynczy krok w górę może mieć najwyżej jeden blok. Liście są przepuszczalne. Po odrzuceniu ruchu klient otrzymuje `position_fix` i wraca do ostatniej prawidłowej pozycji. Serwer ogranicza zgłaszaną wysokość skoku, ale nie odtwarza całej fizyki. Przy znacznym opóźnieniu lub szybkim zakręcie gracz może odczuć korektę. Kierunek celowania wciąż wybiera klient.

## Kopie zapasowe i odtwarzanie

Baza BLOKORIA: `blokoria-2-0-lab-db`, Render, Frankfurt, płatny Postgres.
W panelu: https://dashboard.render.com/d/dpg-dcnfsvss728c73e7jvgg-a

Według dokumentacji Render płatny PostgreSQL obejmuje **PITR** — możliwość odtworzenia stanu sprzed zmian. Długość okna zależy od *planu workspace*, nie od nazwy planu procesora bazy: Hobby 3 dni, Pro lub wyższy 7 dni. Eksporty logiczne na żądanie przechowywane są przez Render przez 7 dni. Nie tworzono jeszcze osobnych kopii poza Render.

### Odtwarzanie w razie awarii (procedura)

Jeżeli baza została wcześniej powiązana z niezależnym rejestrem, stosuj wyłącznie [procedurę v4](DISASTER-RECOVERY-2.0.md). Nie eksportuj z klonu do czynnego rejestru. Poniższe kroki dotyczą baz bez rejestru.

1. Zabezpiecz dostęp do aktualnej bazy głównej i wstrzymaj zapisy. Ustal moment awarii i możliwy zakres utraty danych.
2. Kopię PostgreSQL odtworzoną w Render z wybranego punktu w czasie (PITR) trzymaj w izolacji. Utworzenie instancji może kosztować i wymaga zgody właściciela. **Nie podłączaj gry bezpośrednio do takiej kopii.** Może przywrócić usunięte konta i dostęp ze starych telefonów. Surowa kopia może zawierać także znacznik aktywnej bazy.
3. Użyj archiwum v3 lub wyeksportuj je z odizolowanego odtworzenia zawierającego już metadane v3 tej samej bazy. Wykonaj [import, weryfikację i aktywację](ACCOUNT-BACKUP-2.0.md#kopie-zapasowe) w nowej pustej bazie. Jako źródła aktualnych praw użyj wyłącznie rzeczywistej bieżącej bazy głównej. Jeśli jej zabrakło, wstrzymaj przywracanie. Nie zastępuj jej klonem.
4. Dopiero po aktywacji przełącz sekret `BLOKORIA_DATABASE_URL` serwera LAB na adres wewnętrzny nowej bazy. Sprawdź stan serwera i trwałość zapisu w pokoju technicznym. Ogranicz dostęp do starych kopii do czasu ich bezpiecznego usunięcia.

### Przed większą migracją
- W panelu bazy -> Recovery -> **Create export**. Zapisz kopię logiczną w bezpiecznym miejscu poza repozytorium.
- Upewnij się, że nie ma aktywnego innego eksportu. Nie pobieraj ani nie umieszczaj pliku kopii w publicznym GitHub.
- Kopie w jednym regionie nie są równoważne niezależnemu backupowi poza dostawcą; na przyszłość przygotować kontrolowany eksport poza Render i test odtworzenia.

Źródła Render:
- https://render.com/docs/postgresql-backups
- https://render.com/articles/how-to-backup-and-restore-postgresql-databases

## Weryfikacja jakości
- `node team-mission-test.mjs` sprawdza m.in. wymaganie dwóch postaci, wspólny finał, prywatność identyfikatorów i brak drugiej wypłaty w innym pokoju. Test PostgreSQL obejmuje trzy restarty podczas wyprawy, powrót po premię oraz obserwatora. Test kopii porównuje także zapis wyprawy i wypłacone premie po odtworzeniu.
- `node movement-team-test.mjs` sprawdza ruch, zachowanie potworów na mapie i reguły asyst. `node four-player-test.mjs` obejmuje dwie walczące postaci oraz bliskiego i dalekiego obserwatora.
- `npm test` sprawdza m.in. przeszkody, wysokość, dostępność skarbów i potworów, zmianę dnia UTC oraz nagrody za walkę.
- Test PostgreSQL obejmuje również równoczesne otwieranie skarbu w dwóch pokojach, przeniesienie limitów po restarcie i drugie urządzenie. Test kopii porównuje profile wraz z limitami po odtworzeniu.
- `node block-protection-test.mjs`: reguły własności i trwałe znaczniki.
- `node postgres-persistence-test.mjs` w GitHub Actions: odtworzenie pokoju po restarcie oraz odmowa niszczenia obcych bloków i ponownego naliczania nagród.
- `node live-persistence-test.mjs verify 72DE0A`: kontrola publicznego Render i wcześniejszego testowego świata.

Nie włączać dodatkowych płatnych zasobów ani operacji odtwarzania kopii bez zgody użytkownika.
