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

Każda pobliska postać ma własny czas oczekiwania na nagrodę za danego potwora. Zwycięstwo na arenie podczas przerwy nadal powoduje odrodzenie przeciwnika. Nadal brakuje pełnej serwerowej symulacji ruchu, sprawdzania kierunku celowania i oceny udziału każdego gracza w pokonaniu potwora.

## Kopie zapasowe i odtwarzanie

Baza BLOKORIA: `blokoria-2-0-lab-db`, Render, Frankfurt, płatny Postgres.
W panelu: https://dashboard.render.com/d/dpg-dcnfsvss728c73e7jvgg-a

Według dokumentacji Render płatny PostgreSQL obejmuje **PITR** — możliwość odtworzenia stanu sprzed zmian. Długość okna zależy od *planu workspace*, nie od nazwy planu procesora bazy: Hobby 3 dni, Pro lub wyższy 7 dni. Eksporty logiczne na żądanie przechowywane są przez Render przez 7 dni. Nie tworzono jeszcze osobnych kopii poza Render.

### Odtwarzanie w razie awarii (procedura)
1. Otwórz bazę w Render, zakładka **Recovery**.
2. Wybierz **Restore database** i punkt w czasie sprzed awarii, uwzględniając ograniczenia okna odzyskania. Przywracanie tworzy NOWĄ instancję — może powodować dodatkowe opłaty. Nie uruchamiać bez zgody właściciela.
3. Potwierdź, że odzyskane pokoje, bloki i profile są właściwe, zanim podłączysz nową bazę do gry.
4. W usłudze gry zmień **tylko** wartość sekretnej zmiennej `BLOKORIA_DATABASE_URL` na nowy **Internal Database URL** (nigdy nie wklejaj tego URL do repozytorium lub czatu).
5. Sprawdź wdrożenie i testy multiplayer. Dopiero po weryfikacji rozważ wyłączenie starszej bazy.

### Przed większą migracją
- W panelu bazy -> Recovery -> **Create export**. Zapisz kopię logiczną w bezpiecznym miejscu poza repozytorium.
- Upewnij się, że nie ma aktywnego innego eksportu. Nie pobieraj ani nie umieszczaj pliku kopii w publicznym GitHub.
- Kopie w jednym regionie nie są równoważne niezależnemu backupowi poza dostawcą; na przyszłość przygotować kontrolowany eksport poza Render i test odtworzenia.

Źródła Render:
- https://render.com/docs/postgresql-backups
- https://render.com/articles/how-to-backup-and-restore-postgresql-databases

## Weryfikacja jakości
- `npm test` sprawdza m.in. przeszkody, wysokość, dostępność skarbów i potworów, zmianę dnia UTC oraz nagrody za walkę.
- Test PostgreSQL obejmuje również równoczesne otwieranie skarbu w dwóch pokojach, przeniesienie limitów po restarcie i drugie urządzenie. Test kopii porównuje profile wraz z limitami po odtworzeniu.
- `node block-protection-test.mjs`: reguły własności i trwałe znaczniki.
- `node postgres-persistence-test.mjs` w GitHub Actions: odtworzenie pokoju po restarcie oraz odmowa niszczenia obcych bloków i ponownego naliczania nagród.
- `node live-persistence-test.mjs verify 72DE0A`: kontrola publicznego Render i wcześniejszego testowego świata.

Nie włączać dodatkowych płatnych zasobów ani operacji odtwarzania kopii bez zgody użytkownika.
