# BLOKORIA LAB 11.2 · Jak sprawdzić, czy gra działa

Otwórz [stan gry](https://blokoria-2-0-lab.onrender.com/status.html). Panel pokazuje stan serwera, połączenie z bazą oraz sygnał o opóźnieniu zapisu. Nie musisz zakładać konta ani dołączać do pokoju.

| Komunikat | Co oznacza | Jak zareagować |
|---|---|---|
| Gra działa | Baza odpowiedziała i gra nie sygnalizuje opóźnienia. | Możesz grać. |
| Sprawdzamy zapis | Wystąpił błąd lub zapis trwa dłużej. | Poczekaj w pokoju na kolejną kontrolę. |
| Problem z zapisem | Dwie kolejne kontrole nie powiodły się. | Wstrzymaj ważne zmiany. Sprawdź komunikat w grze i zaczekaj na wznowienie zapisu. |
| Brak aktualnych danych | Telefon nie pobrał wyniku. Możliwa jest też przerwa w działaniu serwera. | Sprawdź internet i ponów odczyt. Pierwsze otwarcie po przerwie może trwać dłużej. |

Panel po załadowaniu odświeża się co 30 sekund, kiedy jest widoczny. Przycisk „Odśwież” pobiera ostatni wynik. Nie wykonuje dodatkowego zapytania do bazy. Przy całkowitej niedostępności serwera również sama strona może się nie otworzyć.

## Pojemność bazy

[Instrukcja prywatnych ostrzeżeń LAB 19.1](POJEMNOSC-LAB-19.md). Publiczna strona nie pokazuje rozmiaru bazy ani kosztów.

## Co sprawdza serwer

- Zaraz po starcie i po 5 minutach od każdej udanej próby serwer wykonuje krótki odczyt PostgreSQL. Sprawdza dopuszczenie bazy do pracy, tryb zapisu i wybrane uprawnienia do zapisu świata oraz profilu. Niczego nie wpisuje do świata.
- Sygnał opóźnienia z kolejki zapisów od razu zmienia stan i przyspiesza kontrolę. Po błędzie kolejna próba następuje po 15 sekundach. Dwa kolejne niepowodzenia powodują jeden wpis `[monitor] ALERT`, a pierwsza udana próba po incydencie daje `[monitor] RECOVERED`. Są to wpisy w dzienniku serwera.
- [Stan techniczny](https://blokoria-2-0-lab.onrender.com/status.json) ma kod HTTP 200 tylko przy świeżym pozytywnym wyniku. Pozostałe stany dają 503. Po 5 minutach i 30 sekundach bez wyniku poprzedni sukces traci ważność. Dotychczasowy adres `/health` nadal służy do sprawdzania, czy działa proces HTTP. Nie używaj awarii bazy jako polecenia restartu serwera z oczekującymi zapisami.
- W pamięci pozostają najwyżej 24 próby i ostatni potwierdzony incydent. Na pasku najnowsza próba jest po prawej. Odstępy między próbami mogą być różne. Po restarcie historia zaczyna się od nowa. Panel nie zawiera nazw graczy, kodów pokoi, adresów bazy ani surowych błędów.
- Kontrole działają tylko podczas pracy procesu. Nie potwierdzają trwałości konkretnej transakcji, dostępu do pokoju przez WebSocket, aktualności kopii zapasowej, kosztów ani działania na wszystkich telefonach.

## Niezależny odczyt

Polecenie `python3 check-lab.py` sprawdza publiczny adres przez HTTPS. Wykonuje maksymalnie trzy próby z przerwami po 20 sekund. Uwzględnia wybudzenie serwera, odrzuca nieprawidłowe i przeterminowane odpowiedzi. Wynik zawiera tylko podsumowanie, kod zakończenia 0 oznacza powodzenie. Pole `recoveredAtMs` może wskazać zakończenie ostatniego incydentu w ciągu poprzedniej godziny. Błąd sieci obserwatora nie przesądza o awarii gry.

Sam skrypt nie wysyła wiadomości. Wymaga zewnętrznego harmonogramu. Kontrola godzinowa może przeoczyć krótkie przerwy, zwłaszcza w razie restartu. W razie alarmu sprawdź panel i logi, bez publikowania sekretów. Nie resetuj bazy i nie odtwarzaj kopii automatycznie.

## Testy

- `node service-monitor-test.mjs` sprawdza przejścia stanów, opóźnienia, nieaktualny wynik, pojedynczy alarm, powrót i limit historii.
- `python3 check-lab-test.py` weryfikuje zachowanie zewnętrznej kontroli na przygotowanych odpowiedziach.
- `python3 status-browser-test.py` wymaga Playwright i Chromium. Możesz wskazać przeglądarkę przez `CHROMIUM`. Próba obejmuje cztery szerokości ekranu oraz utratę połączenia.
- `npm run test:postgres-outage` wymaga lokalnego testowego klastra wskazanego przez `BLOKORIA_TEST_POSTGRES_URL`. Przerywa dostęp tylko do własnej tymczasowej bazy i sprawdza odzyskanie zapisów w dwóch pokojach.
