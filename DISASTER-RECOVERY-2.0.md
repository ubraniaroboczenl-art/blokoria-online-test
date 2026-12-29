# BLOKORIA 2.0 LAB — odzyskanie gry po utracie głównej bazy

**Stan prac.** Mechanizm v4 sprawdzono na sztucznych danych. Rejestr jest opcjonalny. Nie skonfigurowano niezależnego rejestru ani automatycznego eksportu rzeczywistych danych LAB. Bez rejestru działa [dotychczasowa procedura v3](ACCOUNT-BACKUP-2.0.md#kopie-zapasowe), która wymaga dostępnej bazy głównej.

| Co musi przetrwać awarię | Do czego służy |
|---|---|
| Zaszyfrowane archiwum v4 i osobne hasło | Mapy, działki, postępy i wyposażenie z chwili eksportu |
| Aktualny, niezależny rejestr PostgreSQL | Sprawdzenie tożsamości postaci i dostępu telefonów po eksporcie |
| Klucz szyfrowania rejestru | Odczyt i uwierzytelnienie wpisu AES-256-GCM |
| Aktualny zapis spraw i osobny klucz moderacji | [Odwołania, decyzje i kontrola budowli](MODERATION-RECOVERY-2.0.md) |

Wpis tożsamości zawiera identyfikatory baz, licznik zmian, skróty identyfikatorów postaci i urządzeń, identyfikatory sesji postaci oraz powiązania telefonów z datami. Od LAB 8 zawiera też identyfikatory blokad i obu stron każdej blokady. Założenie albo zdjęcie blokady zmienia generację. Przed poleganiem na tej ochronie wykonaj nowy eksport i próbę odtworzenia. To dane pseudonimowe. Wpis tożsamości nie przechowuje monet, świata, nazw, kluczy ratunkowych ani kodów parowania. Usunięcie postaci zastępuje bieżący wpis. Historyczne kopie, dzienniki i zapis fizyczny PostgreSQL wymagają osobnej polityki retencji.

**Ograniczenia.** Nowe postacie i postępy po eksporcie nie wracają. Wcześniejsze salda, limity nagród i prawa do działek mogą być nieaktualne. Po odtworzeniu trzeba ponownie aktywować klucze ratunkowe. Awaria obu baz, brak sekretów lub niepotwierdzona zmiana w rejestrze uniemożliwiają automatyczne odzyskanie. Szyfrowanie nie wykrywa podstawienia starszej, poprawnej kopii całego rejestru. Administrator musi potwierdzić jego ciągłość. Nie używaj klonu ani PITR w roli aktualnego rejestru.

## Przygotowanie przed awarią

1. Zaplanuj niezależne miejsce na archiwa i oddzielny, trwały PostgreSQL poza zakresem awarii serwera gry. Druga baza w tym samym klastrze wystarcza do prób. Nie zapewnia ochrony przy utracie klastra. Przed uruchomieniem ustal odpowiedzialność, retencję, monitorowanie, budżet i sprawdź odzyskiwanie sekretów.
2. Użyj bezpośrednich połączeń z weryfikacją TLS poza lokalnym testem. Nie stosuj puli zmieniającej sesję między transakcjami. Przez magazyn sekretów ustaw `BLOKORIA_REGISTRY_URL` na pustą bazę rejestru oraz `BLOKORIA_REGISTRY_KEY` na 32 losowe bajty zapisane jako 64 małe znaki szesnastkowe. Dodaj odrębny losowy klucz `BLOKORIA_MODERATION_KEY` w tym samym formacie dla spraw, które mogą zawierać pseudonimy. Zabezpiecz każdy klucz oddzielnie. Nie umieszczaj go w bazie, repozytorium ani czacie.
3. Zatrzymaj wszystkie procesy gry po zapisaniu stanu. Upewnij się, że aktualna baza działała już z nowym schematem, a `BLOKORIA_DATABASE_URL` wskazuje oryginał. Tylko dla polecenia administracyjnego ustaw `BLOKORIA_REGISTRY_CONFIRM=OFFLINE_ORIGINAL_PRIMARY` i wykonaj `node identity-registry.mjs init`. Nie uruchamiaj starszego kodu po rejestracji. Nie usuwaj powiązania ręcznie.
4. Od tej chwili serwer, narzędzie moderatora i narzędzie kopii wymagają adresu rejestru i obu kluczy. Pozostaw `BLOKORIA_CURRENT_DATABASE_URL` nieustawione. Wyłącz dostęp do tworzenia tabel w rejestrze po inicjalizacji. Serwer potrzebuje odczytu i aktualizacji obu tabel oraz zapisu INSERT do tabeli spraw. Nie przekazuj mu hasła do kopii świata.
5. Ustaw `BLOKORIA_BACKUP_DATABASE_URL` na bieżącą bazę gry oraz `BLOKORIA_BACKUP_PASSPHRASE` na osobną losową frazę co najmniej 24 znaków. Wykonaj `node encrypted-backup.mjs export /secure/lab-v4.enc` pod nową nazwą. Zabezpiecz archiwum niezależnie od obu baz. Zweryfikuj próbny import przed uruchomieniem jednego serwera. Starsze archiwa v3 nie kwalifikują się do odtwarzania z rejestrem.

## Odtwarzanie i kontrola

1. Odizoluj dawną bazę i zatrzymaj poprzedni serwer. Potwierdź, że rejestr działa na aktualnej instancji, i sprawdź pochodzenie archiwum. Nie twórz nowego rejestru po utracie głównej bazy.
2. Zachowaj sekrety rejestru oraz hasło archiwum. Ustaw `BLOKORIA_BACKUP_DATABASE_URL` na nową, pustą, odizolowaną bazę gry i `BLOKORIA_RESTORE_CONFIRM=RESTORE_TO_EMPTY_DATABASE`. Wykonaj `node encrypted-backup.mjs restore /secure/lab-v4.enc` i `node encrypted-backup.mjs verify`. Sprawdź mapy, salda, wykluczone profile i uprawnienia. Wykonaj [kontrolę zgłoszeń budowli](MODERATION-RECOVERY-2.0.md). Jeśli zmieniła się generacja, powtórz import do nowej pustej bazy.
3. **Próbę zakończ na weryfikacji.** Bezpiecznie usuń dane próbne. Do testów aktywacji używaj wyłącznie odrębnego zestawu syntetycznego.
4. Tylko przy rzeczywistym przełączeniu, po ocenie utraty nowszych danych, ustaw dla jednego polecenia `BLOKORIA_REGISTRY_CONFIRM=REPLACE_OFFLINE_PRIMARY`. Uruchom `node encrypted-backup.mjs activate`. Od LAB 19.3 brak mapy zgłoszonej budowli lub nierozstrzygnięta sprawa blokuje zmianę rejestru. Po przejściu kontroli rejestr przypisuje się do jednej nowej bazy, po czym narzędzie zwalnia blokadę startu. Jeśli proces przerwie się między tymi krokami, ponów aktywację tej samej bazy. Nie uruchamiaj drugiego celu ani starej bazy.
5. Skonfiguruj jeden serwer z nowym `BLOKORIA_DATABASE_URL` i istniejącymi sekretami rejestru. Sprawdź logowanie i trwałość zapisu w pokoju technicznym. Zrób nowy eksport v4. Archiwa poprzedniej bazy zostaną odrzucone.

## Przerwany zapis

Każda zmiana dostępu lub sprawy zapisuje w rejestrze oczekującą wersję przed zatwierdzeniem w bazie gry. Po potwierdzeniu transakcji serwer oznacza wersję jako gotową. Błąd na tym etapie blokuje odzyskanie, nowe zmiany dostępu i kolejny start. Zwykła rozgrywka może nadal trwać. Przy wpisie oczekującym zatrzymaj zapisy, zweryfikuj oryginalną bazę i jej licznik, po czym z ustawieniami z kroku 3 przygotowania uruchom `node identity-registry.mjs repair`. Naprawa obsługuje zatwierdzenie i wycofanie pojedynczej transakcji. Przy utracie oryginału nie próbuj naprawy z kopii.

Wersja LAB przepisuje cały zaszyfrowany rejestr przy zmianach dostępu, spraw i eksporcie. Eksport uwzględnia również nowe postacie. Przed skalowaniem zmierz koszt tych operacji przy docelowej liczbie kont i opóźnieniu między dostawcami.

## Próba automatyczna

[Automatyczne eksporty i alarmy](AUTOMATIC-BACKUP-2.0.md) obejmują test odtworzenia pliku v4 za pomocą niezależnego rejestru.

`node restore-after-erasure-test.mjs --registry` wymaga lokalnego `BLOKORIA_TEST_POSTGRES_URL`. Opcjonalne `BLOKORIA_TEST_REGISTRY_URL` wskazuje drugi lokalny klaster. Test tworzy wyłącznie własne losowe bazy, usuwa testowy oryginał, odtwarza trzy pokoje i sprawdza przerwanie aktywacji oraz blokadę drugiego celu. GitHub Actions używa osobnych baz jednego tymczasowego klastra.
