# Automatyczne kopie BLOKORII 2.0 LAB

**Stan wdrożenia.** Program i harmonogramy przygotowano dla osobnego komputera z Linuxem i systemd. Testy używają wyłącznie danych próbnych. Samo wdrożenie gry na Render nie instaluje zegarów, nie eksportuje danych graczy i nie wysyła powiadomień. Do uruchomienia potrzebne są trwały magazyn poza Render, zaufany komputer, bezpieczne połączenia i uzgodniony sposób powiadamiania.

Opcjonalna [druga kopia na odrębnym nośniku](LAB-46.md) ma własną usługę i harmonogram. Przed jej uruchomieniem przygotuj oba magazyny.

## Jak działa cykl

- Zegar eksportu wywołuje `node backup-cycle.mjs run` o każdej pełnej godzinie UTC. Pierwsze udane wywołanie danego dnia publikuje jeden plik `blokoria-RRRR-MM-DD.enc`. Późniejsze sprawdzają istniejący plik. Jeśli eksport się nie udał i pliku brak, nastąpi kolejna próba za godzinę. Po restarcie zegar nadrabia opuszczone wywołanie. Nie odtwarza brakujących historycznych stanów świata.
- Niezależny zegar uruchamia `node backup-cycle.mjs check` w minutach 05, 20, 35 i 50. Sprawdza najnowszy plik bez połączenia z bazą. Używa hasła kopii. Weryfikuje uwierzytelnione szyfrowanie, zgodność z bazą i formatem, zawartość, datę wewnętrzną oraz nazwę. Zmiana daty modyfikacji pliku nie odmładza kopii.
- Brak jakiejkolwiek kopii wywołuje alarm od razu przy kontroli. Jeżeli jest wczorajsza kopia, dzisiejsza powinna pojawić się do 02:00 UTC. Pierwsza planowa kontrola po tym terminie przypada o 02:05 UTC. Maksymalny wiek to 26 godzin. Pomiar liczony jest od początku pobierania danych.
- Program zapisuje zaszyfrowany plik roboczy, odczytuje go, synchronizuje i publikuje pod właściwą nazwą przez dowiązanie twarde bez zastępowania istniejącego pliku. Zwykła próba nie usuwa wcześniejszych kopii. Po przerwaniu procesu plik `.partial` może pozostać. Nie jest liczony jako kopia.

## Przygotowanie środowiska

1. Na oddzielnym komputerze przygotuj sprawdzony kod LAB i zależności Node.js 22 w `/opt/blokoria`, czytelne dla użytkownika usługi `blokoria-backup`. Kod i pliki zegarów powinny być zabezpieczone przed zapisem przez to konto.
2. Użyj dedykowanego, trwałego systemu plików POSIX z obsługą dowiązań twardych i synchronizacji katalogu. Ścieżka `/srv/blokoria-vault` musi być rzeczywistym katalogiem użytkownika usługi z uprawnieniami 0700. Nie zapisuj kopii w katalogu strony, repozytorium lub na tymczasowym dysku serwera. Dostęp do bazy spoza Render wymaga bezpiecznej, działającej trasy z weryfikacją TLS.
3. Na właściwej bazie głównej odczytaj `SELECT origin,registry_id IS NOT NULL AS registered FROM blokoria_restore_guard WHERE singleton AND released`. Ustal zgodność bazy w panelu operatora. W katalogu właściwego magazynu umieść plik `.blokoria-origin` zawierający tylko otrzymany UUID. Nie twórz znacznika pod odłączonym punktem montowania. Program sprawdza jego zgodność przy każdym uruchomieniu.
4. Przekaż zmienne przez bezpieczne pliki systemd w `/etc/blokoria` dostępne wyłącznie dla administratora (0600). Zachowaj kopię sekretów w oddzielnym, chronionym miejscu. Nie publikuj plików konfiguracyjnych ani archiwów.

| Plik | Zmienne |
|---|---|
| `monitor.env` | `BLOKORIA_BACKUP_DIR=/srv/blokoria-vault`, `BLOKORIA_BACKUP_ORIGIN` z UUID, `BLOKORIA_BACKUP_FORMAT` ustawione na `v3` lub `v4`, `BLOKORIA_BACKUP_PASSPHRASE` z losową frazą o długości przynajmniej 24 znaków |
| `export.env` | `BLOKORIA_BACKUP_DATABASE_URL` z bezpośrednim adresem aktualnej bazy. Tylko dla zarejestrowanej bazy v4 dodatkowo `BLOKORIA_REGISTRY_URL`, `BLOKORIA_REGISTRY_KEY` i osobny `BLOKORIA_MODERATION_KEY` |

Nie ustawiaj zmiennych odtwarzania ani aktywacji. V4 wymaga wcześniej zainicjowanego niezależnego rejestru. Wyłącznie dla v4 eksport aktualizuje też rejestr. Po przełączeniu na nową bazę przygotuj osobny katalog, nowy znacznik i konfigurację dla nowego UUID. Zachowaj poprzednie kopie zgodnie z polityką retencji.

## Uruchomienie przez administratora

Po próbie w izolacji zweryfikuj cztery podstawowe [pliki systemd](ops/backup) dla usług `export` i `check`, umieść je w `/etc/systemd/system` i przeładuj konfigurację. Wykonaj pierwsze uruchomienia oraz sprawdź wyniki przed włączeniem zegarów.

```sh
systemd-analyze verify /etc/systemd/system/blokoria-{export,check}.{service,timer}
systemctl daemon-reload
systemctl start blokoria-export.service
systemctl start blokoria-check.service
journalctl -u blokoria-export.service -u blokoria-check.service -n 20
systemctl enable --now blokoria-export.timer blokoria-check.timer
systemctl list-timers 'blokoria-*'
```

## Reakcja na alarmy

Status `OK` zawiera czas zapisu i wiek kopii. Status `ALERT` trafia na standardowe wyjście błędów, a proces kończy się kodem 2. Monitoruj też błędy startu jednostek i brak kolejnych odczytów. Sam dziennik lokalny nie powiadomi właściciela o awarii całego komputera. Przed użyciem dla graczy podłącz niezależny monitoring i ustal odbiorcę alarmów.

| Alarm | Działanie |
|---|---|
| MISSING, STALE | Sprawdź zegary, ostatni eksport i wolne miejsce. Ponów eksport i kontrolę. |
| EXPORT_FAILED | Sprawdź dostęp do źródła, zgodność UUID, limit czasu 5 minut i stan rejestru. Zachowaj poprzednią kopię. |
| CONFIG, STORAGE, WRONG_VOLUME, UNSAFE_DIRECTORY | Sprawdź zmienne, montowanie, miejsce i uprawnienia. Nie twórz zastępczego magazynu lokalnego. |
| WRONG_SOURCE, UNREADABLE_ARCHIVE, EMPTY_SNAPSHOT | Sprawdź źródło, hasło, integralność i prawa dostępu. Zabezpiecz wadliwy plik oddzielnie przed ponownym eksportem. |
| BAD_TIMESTAMP, DATE_MISMATCH, FUTURE | Zweryfikuj zegar UTC i pochodzenie pliku. Tolerancja daty w przyszłości wynosi pięć minut. |

Kontrola nie sprawdza działania bazy ani rejestru w czasie awarii. Ustal retencję i kontroluj pojemność magazynu. Limit pliku wynosi 120 MiB. Regularnie wykonuj próbę importu do nowej pustej bazy i zakończ na `verify` zgodnie z instrukcją [v3](ACCOUNT-BACKUP-2.0.md#kopie-zapasowe) lub [v4](DISASTER-RECOVERY-2.0.md). Aktywacja v4 przełącza rejestr. Nie wykonuj jej podczas prób na prawdziwych danych.

## Próby automatyczne

W lokalnym klastrze testowym z `BLOKORIA_TEST_POSTGRES_URL` uruchom `node restore-after-erasure-test.mjs` oraz `node restore-after-erasure-test.mjs --registry`. Dla drugiego klastra możesz ustawić `BLOKORIA_TEST_REGISTRY_URL`. Testy uruchamiają program eksportu i kontroli bez czekania na zegary. Weryfikują alarmy i odtworzenie wygenerowanych archiwów, w tym po usunięciu testowej bazy v4. GitHub Actions nie otrzymuje sekretów LAB.
