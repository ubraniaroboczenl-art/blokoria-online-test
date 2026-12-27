# BLOKORIA LAB 49 · pakiet do oceny przed publikacją

[Gra w przeglądarce](https://blokoria-2-0-lab.onrender.com/) · [Dane i prywatność](https://blokoria-2-0-lab.onrender.com/prywatnosc.html) · [Usunięcie postaci](https://blokoria-2-0-lab.onrender.com/usun-postac.html)

Wersja testowa 2.0-lab.49 · Android 8 lub nowszy z aktualnym WebView · interfejs polski. Wdrożenie LAB może się zmieniać wraz z kolejnymi testami.

## Co wypróbować

1. W menu wybierz grę solo. Odejdź poza obóz. Dotknij namiotu u góry ekranu lub naciśnij **R**. Sprawdź liczbę serc, monety i ekwipunek. Powrót online potwierdza serwer. Między teleportacjami trzeba odczekać 5 sekund.
2. Przytrzymaj joystick. Dotknij go drugim palcem i obróć telefon. Po obrocie postać powinna się zatrzymać.
3. W menu solo wybierz **Tryb rodzinny · dla opiekuna**. Po włączeniu i ponownym otwarciu nie powinno być wejścia online, skrótu pokoju ani poleceń zastępowania świata. Pobranie zapisu działa. Przed wyłączeniem rozwiąż zadanie.
4. Wykrzyknik przy namiocie oznacza ostrzeżenie o zapisie. W menu sprawdź komunikat i pobierz świat do pliku. Zaktualizuj aplikację, jeśli zapis lub kopia pochodzą z nowszej wersji. Nie usuwaj danych aplikacji.
5. Na telefonie sprawdź eksport i import na osobnym profilu testowym. W pokoju sprawdź przełączanie Wi-Fi i sieci komórkowej. Test emulatora nie obejmuje różnych modeli telefonów.

## Paczki Androida

[Pobierz archiwum LAB 49](https://github.com/ubraniaroboczenl-art/blokoria-online-test/actions/runs/52172418611/artifacts/18001480145) · [Weryfikacja i emulator](https://github.com/ubraniaroboczenl-art/blokoria-online-test/actions/runs/52172418611)

Archiwum zawiera APK na urządzenie testowe, AAB i sumę SHA-256 AAB. GitHub wymaga zalogowania do pobrania. Pliki z Actions są przechowywane przez 14 dni. Każdy przebieg używa nowych kluczy testowych. Android może odrzucić instalację na starszej kopii LAB. W takiej sytuacji zachowaj dane i użyj osobnego urządzenia lub profilu testowego.

Pakiet ma identyfikator `pl.blokoria.lab`, versionCode 49, minSdk 26 i targetSdk 36. Przed pierwszym wydaniem ustal docelowy identyfikator aplikacji, serwer, sposób aktualizacji i stały klucz przesyłania. Zachowaj jego zaszyfrowaną kopię poza repozytorium i potwierdź odtworzenie. Zbuduj nową paczkę z ostatecznym identyfikatorem i sprawdź certyfikat w Play App Signing. [Instrukcja budowania wersji LAB](../android-lab/README.md).

## Materiały do karty gry

![Grafika promocyjna BLOKORIA](feature-1024x500.png)

[Ikona sklepu 512 × 512](icon-512.png) · [Grafika 1024 × 500](feature-1024x500.png) · [Cztery zrzuty 1920 × 1080](https://github.com/ubraniaroboczenl-art/blokoria-online-test/actions/runs/52172564028/artifacts/18001680466)

Pliki graficzne są w formacie PNG RGB. Ikona jest propozycją do sklepu. W aplikacji pozostała dotychczasowa ikona uruchamiania. Zrzuty przedstawiają obóz, warsztat, mapę i Wyspę Iskry w testowym Chrome z symulacją ekranu telefonu. Na urządzeniu docelowym sprawdź kadrowanie oraz zgodność z wersją wydawaną. [Skrypt odtwarzający kadry](screenshots.py) korzysta z miejscowych plików gry i pustego profilu. Uruchom go z głównego katalogu repozytorium z Playwright i zmienną CHROMIUM wskazującą Chrome.

| Język opisu | Tytuł | Krótki opis | Pełny opis |
| --- | --- | --- | --- |
| Polski | [25 znaków](listings/pl-PL/title.txt) | [70](listings/pl-PL/short-description.txt) | [952](listings/pl-PL/full-description.txt) |
| Angielski | [26 znaków](listings/en-US/title.txt) | [77](listings/en-US/short-description.txt) | [939](listings/en-US/full-description.txt) |
| Niderlandzki | [26 znaków](listings/nl-NL/title.txt) | [76](listings/nl-NL/short-description.txt) | [1053](listings/nl-NL/full-description.txt) |

## Decyzje przed pierwszą dystrybucją

- Sprawdź wynik weryfikacji organizacji, tożsamości i witryny w Play Console oraz potwierdź wymagane numery, gdy konsola je odblokuje. Powiązanie Search Console i status przedsiębiorcy są oddzielne od zatwierdzenia konta.
- [Dzieci, moderacja i bezpieczeństwo danych](families.md) obejmują otwarte kwestie prawne i techniczne. Potwierdź je na ostatecznej wersji.
- [Plan zakupów i reklam](economy.md) zachowuje na start rozgrywkę bez płatności i reklam.
- Sprawdź kategorię wiekową IARC, zasady treści graczy, wymagania dla grupy docelowej i formularz bezpieczeństwa danych. Dodaj instrukcję dla recenzenta, jak uruchomić solo i utworzyć pusty pokój bez danych prywatnych. Użyj dedykowanego środowiska do testów. Wysyłka do Google Play wymaga osobnej decyzji.
