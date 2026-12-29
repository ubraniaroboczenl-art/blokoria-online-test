# LAB 46 · Druga zaszyfrowana kopia świata

Narzędzie kopiuje najnowsze prawidłowe archiwum dzienne v3 lub v4 na inny system plików w Linuxie. Sprawdza jego wiek, pochodzenie i zawartość, porównuje bajty i ponownie odczytuje kopię po zapisaniu. Nie zastępuje istniejącego pliku, nie usuwa wcześniejszych archiwów i nie łączy się z bazą gry. Na dysku zapisuje wyłącznie zaszyfrowane dane.

## Przygotowanie przez administratora

1. Skonfiguruj [pierwszy magazyn i kontrolę](AUTOMATIC-BACKUP-2.0.md). Na drugim trwałym nośniku przygotuj katalog `/srv/blokoria-replica` z uprawnieniami 0700 dla użytkownika usługi. Oba magazyny muszą obsługiwać synchronizację katalogów i dowiązania twarde wewnątrz danego systemu plików.
2. Po potwierdzeniu montowania zapisz w drugim katalogu plik `.blokoria-origin` z tym samym UUID bazy. Nigdy nie twórz go pod odłączonym nośnikiem. Zapewnij odrębne przechowywanie hasła i ochronę archiwów przed kasowaniem.
3. Użyj zmiennych z `monitor.env` oraz `BLOKORIA_REPLICA_DIR=/srv/blokoria-replica`. Pomiń adresy baz i klucze rejestru. Uruchom `node backup-cycle.mjs replicate`. Powtórz polecenie. Oczekuj `replicated` przy nowym pliku i `existing` przy identycznym. Sprawdź datę kopii w polu `snapshot`.
4. Wykonaj próbę odtworzenia z drugiego nośnika do pustej bazy zgodnie z [LAB 40](LAB-40.md). Zakończ na kontroli bez aktywacji. Wariant v3 wymaga dostępnej bazy źródłowej. Przy utracie całej bazy wariant v4 wymaga także niezależnego rejestru i jego kluczy.
5. Po udanej próbie można zainstalować [usługę](ops/backup/blokoria-replicate.service) i [zegar](ops/backup/blokoria-replicate.timer) w systemd. Zegar wywołuje kontrolę i kopiowanie co godzinę w 10. minucie UTC. Monitoruj błędy usługi i brak kolejnych odczytów.

## Kiedy zatrzymać procedurę

- `SAME_FILESYSTEM` oznacza, że oba katalogi leżą na tym samym systemie plików. Sprawdź montowanie. Różne systemy plików mogą korzystać z jednego fizycznego urządzenia. Niezależność nośników i lokalizacji potwierdza administrator.
- `REPLICA_FAILED` wymaga sprawdzenia miejsca, dostępu i zgodności plików. Zachowaj obie wersje do wyjaśnienia. Przy braku znacznika lub błędnym UUID sprawdź podłączony nośnik.
- Program przenosi najnowszą kopię. Po dłuższej przerwie oddzielnie sprawdź brakujące dni, zasady retencji i wolne miejsce.

Testy `restore-after-erasure-test.mjs` w obu wariantach używają wyłącznie fikcyjnych danych. W Linuxie w CI tymczasowy system plików służy do próby między dwoma nośnikami. Po usunięciu pierwszego pliku test odtwarza światy i profile z repliki. Wdrożenie serwera gry nie uruchamia zegara ani przechowywania rzeczywistych danych.
