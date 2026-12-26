# BLOKORIA 2.0 LAB — Przenoszenie postaci i kopie bezpieczeństwa
Data: 26.12.2026 • Wyłącznie gałąź testowa \`feature/blokoria-2.0-lab\`.

## Przenoszenie postaci między telefonem i komputerem

To **pierwszy etap tożsamości gracza**, bez gromadzenia adresu e-mail i haseł. Powiązanie pozwala nowej przeglądarce używać **tej samej tożsamości w dowolnym pokoju**, ale zapisy waluty i ekwipunku pozostają na razie **osobne dla każdego pokoju**.

1. Na dotychczasowym urządzeniu wejdź do swojego pokoju online.
2. Otwórz **🌐 Graj online → 🔗 Przenieś postać na inne urządzenie**.
3. Zobaczysz jednorazowy kod (20 znaków szesnastkowych, podzielone na grupy). Kod **wygasa po 10 minutach**.
4. Na nowym urządzeniu otwórz tę samą BLOKORIĘ 2.0 LAB → **Graj online**, ale jeszcze **nie dołączaj do pokoju**.
5. W polu **Masz kod ze starego telefonu?** wpisz kod i kliknij **POŁĄCZ URZĄDZENIE**.
6. Jeśli zobaczysz potwierdzenie, **opuść ten pokój na starym urządzeniu**. Na nowym dołącz z tym samym sześciocyfrowym kodem pokoju.
7. Powinny wrócić dotychczasowe budowle, monety, XP, materiały i prawa do działek w tym pokoju. Tożsamość działa również w innych istniejących pokojach.

### Ochrona konta w tym etapie

- Kod jest losowy (80 bitów), jednorazowy, z wygasaniem po 10 minutach. Baza przechowuje tylko skrót kodu SHA-256, nie sam kod.
- Gracz może jednocześnie używać tej samej tożsamości w **jednym pokoju tylko na jednym urządzeniu**.
- Nie udostępniaj kodu obcym — umożliwia przejęcie postaci. Nie wklejaj go do publicznego czatu.
- Nowe urządzenie musi być **nowe dla BLOKORII**: jeśli utworzyło już własne pokoje i postępy, połączenie jest odrzucane, aby nie połączyć dwóch różnych postaci przypadkowo.
- Powiązanie i odzyskiwanie identyfikatora zależą od danych przeglądarki. Jeśli zgubisz wszystkie powiązane urządzenia, nie ma jeszcze automatycznego odzyskania konta przez e-mail lub passkey.
- Współdzielone urządzenia pozostają ryzykiem: każdy, kto ma dostęp do odblokowanej przeglądarki, może grać jako właściciel jej profilu.
- Bez podłączania kont Google/Apple i bez pobierania danych osobowych na tym etapie.

### Testy
\`postgres-persistence-test.mjs\` w GitHub Actions:
- Nieprawidłowy kod odrzucony, użyty kod nie działa drugi raz.
- Druga sesja tej samej postaci w tym samym pokoju jest blokowana.
- Powiązanie daje dostęp do dotychczasowych monet, XP, materiałów i praw do działek.
- Tożsamość nowego urządzenia działa również po restartcie serwera PostgreSQL.

## Kopie zapasowe

### Co już jest
- Płatny Render PostgreSQL oferuje dostępne dla planu mechanizmy **PITR** (przywracanie danych do punktu w czasie). To NIE jest niezależny backup poza dostawcą.
- Narzędzie \`encrypted-backup.mjs\` potrafi:
  - **export**: pobrać spójny widok pokojów, ich światów, profili, praw do działek i powiązań urządzeń; zapisać szyfrowane archiwum z **AES-256-GCM**, kluczem wyprowadzanym przez \`scrypt\` z długiego hasła;
  - **restore**: po wyraźnym potwierdzeniu przywrócić archiwum do **pustej** bazy PostgreSQL. Odmówi nadpisania istniejących pokoi i kont.
- Jednorazowe kody łączenia urządzeń **nie są eksportowane**, żeby przywrócona baza nie aktywowała przeterminowanych zezwoleń.
- W GitHub Actions na **wyłącznie tymczasowej bazie** wykonywany jest test pełnego szyfrowanego eksportu, odszyfrowania i przywrócenia oraz test odmowy błędnego hasła/nadpisania.

### Czego jeszcze nie ma
- Nie wykonano niezależnego archiwum **rzeczywistej** bazy BLOKORII poza Render.
- Nie ustawiono automatycznego harmonogramu, retencji, bezpiecznego zewnętrznego magazynu ani testów odtworzenia *produkcyjnego* archiwum.
- **Nie przekazuj nikomu** ani nie wklejaj do GitHub/czatu prawdziwego Internal Database URL ani hasła szyfrowania.

### Uruchomienie przez administratora (przygotowane pod bezpieczną maszynę z dostępem do bazy)
Zmienne: \`BLOKORIA_BACKUP_DATABASE_URL\` z połączeniem do bazy i \`BLOKORIA_BACKUP_PASSPHRASE\` z losową frazą co najmniej 24 znaków. Muszą zostać ustawione jako sekrety w środowisku wykonawczym, nie wpisane do kodu.
- \`node encrypted-backup.mjs export /bezpieczne/miejsce/blokoria-YYYYMMDD.enc\`
- Przeniesienie pliku do niezależnego, zaszyfrowanego magazynu, bez publicznych uprawnień.
- Weryfikacja: nowa pusta instancja PostgreSQL (może wymagać płatnego zasobu); ustawić adres **tej nowej bazy** oraz \`BLOKORIA_RESTORE_CONFIRM=RESTORE_TO_EMPTY_DATABASE\`, a następnie \`node encrypted-backup.mjs restore /bezpieczne/miejsce/blokoria-YYYYMMDD.enc\`.

**Uwaga:** prywatny adres *Internal Database URL* Render działa wyłącznie w odpowiedniej sieci Render. Narzędzie nie jest jeszcze uruchamiane automatycznie na Render. Przed włączeniem regularnych kopii trzeba ustalić bezpieczną trasę eksportu poza usługę i retencję danych oraz uzyskać akceptację ewentualnych kosztów.

## Następny etap
- Odzyskiwanie kont przez mechanizm niezależny od pierwotnego telefonu (np. passkeys/platformowe logowanie).
- Wspólny globalny profil postaci i waluta między pokojami przy zachowaniu niezależnych światów.
- Kontrole bezpieczeństwa sesji, audyt, niezależny magazyn kopii oraz test odtworzenia danych.
