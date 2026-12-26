# LAB 19.1 · Kontrola pojemności przed testami

## Jak odczytać wynik

W prywatnym dzienniku **serwera gry** wyszukaj `[lab-capacity]`. Wpis zawiera rozmiar bazy w bajtach (`bytes`) i próg odniesienia (`reference_bytes`). Podziel pierwszą liczbę przez drugą, aby uzyskać wykorzystaną część wartości odniesienia. Do przeliczenia na MB dzielimy bajty przez 1 000 000.

| Sygnał | Znaczenie i działanie |
|---|---|
| BELOW_THRESHOLD | Bieżący pomiar jest poniżej progów. Oddzielnie sprawdź dysk w panelu dostawcy. |
| TREND_14D | Przy utrzymaniu przyrostu z ostatniej doby baza osiągnęłaby 85% w ciągu 14 dni. Porównaj kolejne pomiary i metrykę dysku. |
| WARNING | Od 70%. Sprawdź dysk, tempo przyrostu i datę ostatniej sprawdzonej kopii. |
| CRITICAL | Od 85%. Przed zaproszeniem kolejnych grup sprawdź zapas miejsca i ustal działania z właścicielem. |
| INVALID_REFERENCE | Użyto wartości domyślnej. Sprawdź konfigurację. |
| MEASUREMENT_UNAVAILABLE | Dwa nieudane odczyty z rzędu. Sprawdź połączenie, uprawnienia i opóźnienie zapisu. Brak wyniku nie przesądza o braku miejsca. |
| MEASUREMENT_RESUMED | Odczyt znów działa. Obok znajduje się aktualny poziom. |

Progi to ostrożne ustawienia LAB. Punktem odniesienia jest 1 000 000 000 bajtów według pierwotnego założenia dla LAB. Po zmianie planu zweryfikuj tę wartość. Opcjonalna zmienna `BLOKORIA_DB_REFERENCE_BYTES` przyjmuje dodatnią liczbę całkowitą bajtów. Zmiana progu nie zmienia planu ani rozmiaru dysku. Przy spadku zajętości alarmy ustępują poniżej 83% i 68%, żeby drobne wahania nie powodowały ciągłych powiadomień.

## Zakres pomiaru

Serwer po pierwszej kontroli gotowości i następnie co 30 minut wykonuje `SELECT pg_database_size(current_database())` w istniejącej puli. Pomija pomiar podczas opóźnienia zapisu lub oczekiwania na dostępne połączenie. Po pierwszym błędzie ponawia próbę po minucie. Nie zapisuje danych w tabeli pomiarów. Rejestruje pierwszy wynik, zmiany poziomu i przypomnienie po dobie. Historia trendu obejmuje do 25 godzin w pamięci. Po restarcie, cofnięciu zegara lub przerwie powyżej dwóch godzin potrzeba nowej doby pomiarów. Prosta projekcja liniowa może przeszacować jednorazowe skoki i nie przewiduje nagłych zmian ruchu.

Pomiar dotyczy plików bieżącej bazy wraz z indeksami i miejscem do ponownego użycia. Nie uwzględnia między innymi WAL, innych baz i części plików technicznych. Zajętość całego dysku trzeba sprawdzać w metrykach dostawcy. Nie szacuj kosztu faktury na podstawie rozmiaru bazy. Przed testami sprawdź plan serwera i bazy, ustawienia skalowania, transfer, podatki oraz inne opłaty w panelu rozliczeń. Porównuj kwoty w tej samej walucie i za ten sam miesiąc.

Wyniki są prywatne dla osób mających dostęp do logów. Serwer nie wysyła powiadomień na telefon, nie usuwa zapisów i nie zmienia usług. Publiczne `/health` i `/status.json` pozostają niezależne. Nie umieszczaj danych rozliczeniowych w publicznych raportach.

## Jak odtworzyć test

1. Użyj odrębnego lokalnego klastra PostgreSQL z prawem do tworzenia pustych baz. Ustaw wyłącznie `BLOKORIA_TEST_POSTGRES_URL` z adresem lokalnym, bez parametrów. Usuń z otoczenia procesu adresy gry i rejestru.
2. Uruchom `npm run test:postgres-capacity`. Każdy wariant tworzy i usuwa tylko własną losowo nazwaną bazę testową. Wyniki wierszy `CAPACITY` obejmują punkt początkowy po inicjalizacji schematu oraz 14 zapisów. `growth` oznacza przyrost końcowy, a `peakGrowth` największy przyrost w chwili pomiaru.
3. Porównaj 12 i 80 syntetycznych postaci. W pokojach grają po cztery osoby. Każda w rundzie wydobywa 20 bloków i stawia 20. W jednym wariancie grupa używa tych samych pokojów, w drugim codziennie tworzy nowe. Test odtwarza zamknięcie sesji z wykorzystaniem adaptera PostgreSQL i odczytuje stan przy powrocie. Nie symuluje 14 dób ruchu, wszystkich zapisów pośrednich, archiwów ani pełnych cykli automatycznego sprzątania PostgreSQL.
4. `npm run test:postgres-load` sprawdza dodatkowo 80 równoległych klientów z zapisami w trakcie gry i restartami. Przyrost w tym teście obejmuje też schemat. Nie mnożymy go przez liczbę minut gry.
5. `node capacity-monitor-test.mjs` sprawdza progi, trend, błędy i powrót pomiarów. `npm run test:postgres-outage` wymusza ostrzeżenie w lokalnym procesie z małą wartością odniesienia i sprawdza, czy publiczny status nie został zmieniony.
