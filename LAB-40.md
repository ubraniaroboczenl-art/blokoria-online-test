# LAB 40 · Ochrona postaci podczas odzyskiwania świata

Po imporcie baza pozostaje zamknięta dla gry. Narzędzie zapisuje jeden skrót SHA-256 danych przyjętych po wykluczeniu usuniętych postaci i wycofanych uprawnień. Obejmuje on mapy, działki, profile, salda, powiązania telefonów, blokady, zgłoszenia i stan odtworzenia. Tabele kodów parowania i kluczy odzyskiwania mają pozostać puste.

Polecenia `verify` i `activate` niezależnie porównują dane z wynikiem importu pod blokadą zapisu. Równoczesny zapis lub różnica zatrzymują procedurę. Moderator wciąż może ocenić zgłoszenie budowli w osobnym wykazie. Aktywacja sprawdza jego zgody, a po udanym przełączeniu usuwa tymczasowy skrót.

## Próba odzyskania

1. Korzystaj z tej samej wersji narzędzi przy imporcie i kontroli według [instrukcji v3](ACCOUNT-BACKUP-2.0.md) albo [instrukcji v4](DISASTER-RECOVERY-2.0.md). Dla bazy pozostającej w kwarantannie sprzed LAB 40 powtórz import do nowej pustej bazy.
2. Uruchom `node encrypted-backup.mjs verify` i [sprawdź zgłoszenia](MODERATION-RECOVERY-2.0.md). Przy zwykłej próbie zakończ przed aktywacją. Przy konflikcie blokady zatrzymaj zapisy i ponów kontrolę. Przy zmianie danych wyjaśnij przyczynę i powtórz import.
3. Jeżeli rejestr v4 zdążył się przełączyć przed przerwaniem aktywacji, ponów ją wyłącznie dla tej samej, niezmienionej bazy. W razie niezgodności po przełączeniu pozostaw grę wyłączoną do czasu wyjaśnienia incydentu.

Testy PostgreSQL w `restore-after-erasure-test.mjs` i wariancie `--registry` używają fikcyjnych danych. Sprawdzają między innymi zmianę salda o jedną monetę, skasowanie blokady, dopisanie telefonu i pojawienie się kodów.

Kontrola wykrywa przypadkowe zmiany podczas kwarantanny. Administrator z pełnym dostępem do bazy może zmienić także sam skrót. Nadal potrzebne są ograniczone uprawnienia, niezależne przechowywanie [zaszyfrowanych kopii](AUTOMATIC-BACKUP-2.0.md) oraz regularne próby odtworzenia. Samo wdrożenie gry nie włącza takiego magazynu.
