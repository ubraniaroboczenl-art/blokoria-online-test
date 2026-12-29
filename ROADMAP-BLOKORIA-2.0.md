# BLOKORIA – plan rozwoju po testach 2.0 LAB
Data: 27.12.2026
Repozytorium: ubraniaroboczenl-art/blokoria-online-test
Gałąź rozwojowa: feature/blokoria-2.0-lab
Stabilna wersja: main / backup/blokoria-1.5-stable – BEZ ZMIAN.

## Potwierdzony stan
- 2.0 LAB na Render działa w przeglądarce telefonu i komputera.
- Użytkownik przetestował 3 prawdziwych graczy jednocześnie.
- Automatyczne testy sprawdziły 4 wirtualnych graczy, limit pokoju, drużyny, wspólne zabijanie potworów, nagrody i PvP.
- Ochrona sojuszników przed kilofem działa w testach użytkownika.
- Automatyczne testy obejmują składnię JavaScript wewnątrz strony HTML.

## Warunki projektu
- Platformy docelowe: Android i iOS, gra multiplayer online, wspólne budowanie, PvE i PvP.
- Budżet uzgodniony: ~100 EUR startowo i do ~50 EUR miesięcznie.
- Przed wydaniem: 1.5 pozostaje stabilna, nie scalać zmian LAB bez testów.
- Darmowy start i ograniczona dzienna pula nagród. W LAB doładowania wyłącznie za monety zdobyte w grze. Docelowo rozważamy płatne punkty i dobrowolne reklamy z nagrodami, bez przewagi w PvP.

## Etap 1 – TRWAŁY ZAPIS ŚWIATA (najwyższy priorytet)

**Postęp 26.12.2026 — przenoszenie postaci między urządzeniami:** wdrożono `device-links.js` i bezpieczny serwerowy mechanizm parowania przez jednorazowe kody ważne 10 minut (80 bitów losowości; kod przechowywany tylko jako SHA-256). Nowe powiązania urządzeń przechowuje PostgreSQL, a każde wejście do pokoju rozpoznaje kanoniczną tożsamość — dotychczasowe budowle, działki, monety/XP i zasoby odzyskuje się na nowym urządzeniu po wejściu do tego samego pokoju. CI potwierdził zakaz ponownego użycia kodu, blokadę dwóch sesji w jednym pokoju i zachowanie powiązania po restarcie. Parowanie wymaga dostępu do działającego urządzenia. Po utracie telefonu można użyć opisanego poniżej klucza ratunkowego.

**Klucz ratunkowy w LAB.** Gracz, który wcześniej zapisał i aktywował jednorazowy klucz, może przywrócić postać bez pierwszego urządzenia. Stare sesje i kody parowania tracą ważność. Instrukcja i ograniczenia są w [opisie odzyskiwania](ACCOUNT-BACKUP-2.0.md).

**Szyfrowana kopia v3.** [Instrukcja eksportu i odtworzenia](ACCOUNT-BACKUP-2.0.md#kopie-zapasowe) opisuje weryfikację postaci i dostępu telefonów w aktualnej bazie głównej. Import wymaga nowej pustej bazy. GitHub Actions sprawdza również odmowę nadpisania i błędne hasło. Nie ma jeszcze automatycznej niezależnej kopii poza Render.


**Postęp – serwerowo kontrolowane postępy (26.12.2026):** dodano `online-economy.js`, który na serwerze nalicza monety, XP, poziomy oraz surowce za faktycznie zaakceptowane kopanie, budowanie i walki z potworami; sprawdza dostępność składników przed budowaniem i wytwarzaniem przedmiotów. Stan `progress` jest zapisywany wraz z prywatnym profilem gościa w PostgreSQL. Klient online otrzymuje `adv_progress` i nie nalicza już samodzielnie nagród za bloki lub potwory; codzienne nagrody i płatne skórki są na razie zablokowane online, dopóki serwer nie kontroluje tych transakcji. Solo nadal używa dotychczasowego osobnego zapisu.

Test CI z jednorazową bazą PostgreSQL potwierdził odzyskanie monet, XP i ekwipunku po restarcie, kontrolę receptur, odmowę budowania bez materiałów oraz brak możliwości dopisania monet przez fałszywą wiadomość protokołu. Publiczny test pamięci świata po wdrożeniu nadal przeszedł pomyślnie. To **pierwszy etap**, nie ostateczny system kont i anty-cheat.

**Potwierdzone 26.12.2026:** Płatna baza Render PostgreSQL `blokoria-2-0-lab-db` (Frankfurt, Basic 256 MB, 1 GB) została uruchomiona i podłączona przez tajną zmienną `BLOKORIA_DATABASE_URL` do testowego serwera. Logi Render potwierdzają pomyślne połączenie z PostgreSQL, a automatyczny test przez publiczny WebSocket utworzył testowy pokój, zmienił blok i profil, po czym odzyskał świat i profil po **rzeczywistym ponownym wdrożeniu serwera**. Sprawdzenie zewnętrzne: `live-persistence-test.mjs verify 72DE0A` (testowy kod, bez danych prawdziwych graczy). Kontrola składni, testy 4 graczy, PvE/PvP i testy restartu działają w GitHub Actions.

**Wspólny profil online.** W menu gry online można zmienić pokój. Monety, XP, poziom, ekwipunek i misje osobiste są wspólne dla tej samej postaci na powiązanych urządzeniach. Budowle, prawa do działek i stan walki są lokalne dla pokoju. [Zasady importu i kopii zapasowych](ACCOUNT-BACKUP-2.0.md) opisują jednorazowe połączenie wcześniejszych sald i archiwum ich pierwotnych wartości. Nagrody dzienne i płatne skórki nadal wymagają osobnej walidacji.

- [x] Stworzenie opcjonalnego lokalnego adaptera zapisu `room-storage.js` do testów i narzędzia automatycznego restartu.
- [x] Bezpieczny losowy identyfikator gościa w przeglądarce (pierwszy etap, bez pełnego systemu kont).
- [x] Serwerowy adapter `postgres-room-storage.js` i test PostgreSQL w jednorazowej bazie CI.
- [x] Utworzenie i podłączenie prawdziwej bazy Render PostgreSQL w regionie Frankfurt.
- [x] Automatyczny test publicznej gry po ponownym wdrożeniu: budowle i profil gościa wracają.
- [x] Identyfikator gościa, pierwsze powiązanie dwóch urządzeń jednorazowym kodem, dziedziczenie uprawnień do działek w ramach pokoi.
- [x] Odzyskanie postaci jednorazowym kluczem bez starego telefonu. Automatyczny test PostgreSQL sprawdza odzyskanie praw, zmianę klucza, odrzucenie ponownego użycia i wylogowanie wcześniejszych urządzeń.
- [ ] Pełne konta (np. passkeys lub logowanie platformowe).
- [x] Centralny profil i zasoby niezależne od pokoju. Testy obejmują równoczesne wydanie ostatniego przedmiotu, synchronizację dwóch urządzeń, restart i odtworzenie wspólnego salda z zaszyfrowanej kopii.
- [x] Serwerowy zapis ekwipunku (materiałów), monet, XP, poziomu i statystyk misji postaci; kontrolowane nagrody PvE, kopanie, budowanie i podstawowe receptury.
- [x] [Energia i ryzyko w LAB](ACCOUNT-BACKUP-2.0.md#energia-i-ryzyko-w-lab). Serwer rozlicza 100 energii dziennie, do dwóch doładowań po 40 za 80 monet każde oraz stratę 20% niewydanego dzisiejszego łupu z potworów do 20 monet za porażkę.
- [x] [Miecz i zbroja](ACCOUNT-BACKUP-2.0.md#miecz-i-zbroja) w warsztacie online. Dwa poziomy ulepszeń za monety i materiały, wspólny zapis postaci i brak premii w PvP.
- [ ] Podczas testów sprawdzić, kiedy gracze zdobywają pierwszy przedmiot, czy ulepszenia zmieniają szanse na asystę i jak często gracze wracają do warsztatu.
- [x] [Mikstura leczenia w obozie](ACCOUNT-BACKUP-2.0.md#mikstura-leczenia-w-obozie). Do dwóch serc za 8 monet każde, tylko po obrażeniach od potworów. Saldo jest wspólne, zdrowie pozostaje przypisane do pokoju.
- [ ] Podczas testów ustalić, na jak długo wystarcza darmowa energia przy różnych stylach gry. Zebrać opinie o stratach, wymianie monet i możliwości powrotu do gry.
- [ ] Rozbudować misje, codzienne nagrody i sklep online. Ochrona przed farmieniem przez stawianie i kopanie tych samych bloków jest już wdrożona.
- [x] Potwierdzono w dokumentacji Render automatyczne kopie PITR dla płatnej bazy (Hobby 3 dni, Pro 7 dni; zależnie od planu workspace).
- [x] Test zaszyfrowanego eksportu logicznego i odtworzenia do **oddzielnej pustej bazy CI**.
- [ ] Wykonać oddzielny eksport rzeczywistej bazy Render, zaplanować przechowywanie poza Render i okresowo potwierdzać odtwarzanie.
- [x] [LAB 19.1 · prywatny pomiar rozmiaru bazy](POJEMNOSC-LAB-19.md), progi ostrzeżeń i testy przyrostu dla 12 i 80 postaci.
- [x] [LAB 19.2 · kontrola budowli w kwarantannie](MODERATION-RECOVERY-2.0.md). Prywatny podgląd zgłoszonych bloków po imporcie, rozpoznanie ponownej budowy i konfliktu działki. Testy na danych syntetycznych w obu wariantach odzyskiwania.
- [x] [LAB 19.3 · blokada otwarcia odzyskanego świata](MODERATION-RECOVERY-2.0.md). Nierozstrzygnięte sprawy i brak zgłoszonego pokoju zatrzymują aktywację przed przełączeniem rejestru. Decyzja o zachowaniu mapy dotyczy konkretnej wersji i jednej sprawy.
- [x] [LAB 43–48 · przygotowanie Androida](LAB-43-48.md). Krótkie śledzenie celu, mniej obliczeń poza ekranem, sześć symulacji ekonomii, narzędzie do drugiej kopii i ukrywanie prywatnych kodów.
- [x] [LAB 37–42 · wspólne wydanie](LAB-37-42.md). Potwierdzenia ciosów, lżejszy teren, pełny plecak, kontrola danych po odtworzeniu, testy i przygotowanie Androida do testu zamkniętego.
- [x] [LAB 36 · celowanie z bliska](CELOWANIE-LAB-36.md). Pasek zdrowia z boku, śledzenie jednego potwora po przytrzymaniu kompasu oraz osobny atak drugim palcem.
- [x] [LAB 35 · walka wśród liści](LAS-LAB-35.md). Widoczność w walce, zachowanie zasłony z drewna i kamienia oraz test wydobycia liści w obu trybach grafiki.
- [x] [LAB 34 · od Wyspy Iskry do obozu](START-LAB-34.md). Wybór wyprawy po treningu, skrót do namierzania bloku, podświetlenie KOP i powrót po pierwszym zwycięstwie.
- [x] [LAB 33 · bilans po porażkach](BILANS-LAB-33.md). Symulacja utraty łupu przy doładowaniu, porównanie wyniku z serwerem i 12 scenariuszy ekonomii na 14 dni.
- [x] [LAB 32 · efekty bloków](EFEKTY-LAB-32.md). Odłamki materiału, błysk przy zdobyciu surowca i animacja budowania. Mniej cząsteczek w trybie Płynność i obsługa ograniczenia ruchu.
- [x] [LAB 31 · dźwięki gry](DZWIEKI-LAB-31.md). Kopanie, budowanie, surowce i Serce BLOKORII. Lokalny odsłuch, głośność, wyciszenie i zatrzymanie po przejściu w tło.
- [x] [LAB 30 · tryb Płynność](PLYNNOSC-LAB-30.md). Zmniejszenie rozdzielczości świata 3D bez skalowania menu, celownika i sterowania. Zmiana trybu bez restartu i lokalny zapis wyboru.
- [x] [LAB 29 · opis problemu technicznego](OPIS-PROBLEMU-LAB-29.md). Lokalny podgląd i kopiowanie bez kodu pokoju, danych postaci i automatycznej wysyłki.
- [x] [LAB 28 · zapraszanie znajomych](ZAPROSZENIA-LAB-28.md). Kopiowanie kodu, wolne miejsca na żywo, poprawianie kodu i ponowna próba po zwolnieniu miejsca.
- [x] [LAB 27 · skrót do pokoju](SKROT-POKOJU-LAB-27.md). Dobrowolny zapis jednego skrótu, powrót do obozu lub misji po zamknięciu gry i sprawdzenie zgodności postaci.
- [x] [LAB 26 · powrót do misji](POWROT-MISJI-LAB-26.md). Po przerwie w połączeniu gra odtwarza otwarte okno misji i pokazuje postęp drużyny oraz potwierdzoną premię.
- [x] [LAB 25 · telefon i obrót ekranu](TELEFON-LAB-25.md). Reset joysticka, dwa układy narzędzi, dostępne przyciski misji oraz test powrotu do pokoju.
- [x] [LAB 24 · Strażnicy obozu](STRAZNICY-LAB-24.md). Osobne rozliczenie walki i premii w podsumowaniu po powrocie, sprawdzone także z drugim urządzeniem.
- [x] [LAB 23 · wspólne polowanie](POLOWANIE-LAB-23.md). Asysta i ostatni cios, osobne salda oraz odtworzenie wyniku po rozłączeniu.
- [x] [LAB 22 · rozliczenie po porażce](PIERWSZA-WYPRAWA-LAB-19.md). Jedno potrącenie z zagrożonego łupu i prawidłowe podsumowanie także po utracie salda lub komunikatu w transmisji.
- [x] [LAB 21 · powrót po walce](PIERWSZA-WYPRAWA-LAB-19.md). Odzyskanie pominiętego wyniku po zatwierdzeniu ciosu przez serwer. Dwie próby rozłączenia i sprawdzenie nagrody po restarcie.
- [x] [LAB 20 · namierzanie z kompasu](PIERWSZA-WYPRAWA-LAB-19.md). Jednorazowe ustawienie kamery na potworze, leśny goblin i próba pierwszej walki w mobilnym Chromium z opóźnieniem połączenia, restartem i kontrolą nagrody.
- [ ] Zweryfikować wykorzystanie całego dysku u dostawcy, miesięczne rozliczenia i dostarczanie prywatnych powiadomień. Ograniczyć nadużycia i wzrost zapisów.

## Etap 2 – GRA I OCHRONA PRZED NADUŻYCIAMI

- [x] Serwer generuje mapę nowych pokojów online. Każdy pokój dostaje własną kopię terenu z `world-generator.js`. Dotychczasowy układ 40 × 19 × 40, skarby i ruiny pozostają bez zmian. Przy dołączaniu serwer wczytuje zapis pokoju. Tryb solo nadal działa lokalnie.
- Testy obejmują zgodność całej mapy z wcześniejszym wzorcem, ignorowanie mapy przesłanej przez starszego klienta, odrębność pokojów i porównanie wszystkich pól po restarcie serwera korzystającego z PostgreSQL.


**Postęp 26.12.2026 — działki i współbudowniczowie:** moduł `plot-claims.js` wdraża działki 8×8 w obrębie 40×40, maksymalnie 2 działki na gracza, 3 współbudowniczych na działkę, ochronę wspólnego obozu i areny, odmowę przejmowania terenów ze stojącymi cudzymi budowlami. Właściciel może zapraszać współbudowniczych z tego samego pokoju oraz odbierać im prawa. Prawa i działki zapisują się w PostgreSQL; testy przydzielania i cofania praw, restartu, 4 graczy i publicznego Render przeszły. Na telefonie/PC dodano menu "🏡 Działki i budowanie". Instrukcja: `PLOTS-2.0-INSTRUCTIONS.md`. **Ograniczenia:** brak pełnych kont, zabezpieczenie dotyczy tylko rozpoznanych nowych budowli i zadeklarowanych działek.

**Poprzedni postęp 26.12.2026:** wdrożono `block-protection.js`, oznaczanie nowych budowli identyfikatorem budowniczego, kontrolę niszczenia obcych bloków oraz trwałe znaczniki zapobiegające wielokrotnemu naliczaniu nagród za ten sam blok. Testy `block-protection-test.mjs` i PostgreSQL restart recovery zakończyły się sukcesem, w tym test ochrony po ponownym uruchomieniu serwera. Opis ograniczeń i procedura przywracania bazy: `SECURITY-BACKUP-2.0.md`.

- [x] Serwer sprawdza odległość w trzech wymiarach, wysokość terenu i przeszkody przy pojedynkach, atakach na potwory, ciosach potworów i otwieraniu skrzyń. Test mapy obejmuje wszystkie początkowe skarby i potwory.
- [x] [Limity nagród wspólnej postaci](ACCOUNT-BACKUP-2.0.md#nagrody-po-zmianie-pokoju) dla wydobycia, skarbów, budowania i walk. Zmiana pokoju lub urządzenia nie odnawia nagrody. Wygrane PvP nie zaliczają misji pokonania potworów.
- [x] [Wspólna walka](ACCOUNT-BACKUP-2.0.md#wspólna-walka-z-potworami) daje pełne nagrody za trafienie w ostatnich 20 sekundach i pozostanie w pobliżu. Obserwatorzy nie dostają nagród. Gra pokazuje stan zdrowia celu i potwierdza własne trafienia.
- [x] Potwory szukają przejścia wokół przeszkód, wybierają osiągalny cel i wracają w okolice miejsca odrodzenia. Droga uwzględnia zmiany dokonane przez graczy.
- [x] Serwer ogranicza prędkość, uwzględnia krótkie opóźnienia, sprawdza teren pomiędzy kolejnymi pozycjami i wysyła poprawkę tylko graczowi, którego pozycję odrzucił. Przetestowano sprint, kroki, ściany, skumulowane wiadomości i portale.
- [x] LAB 10. Klient i serwer stosują te same granice kierunku ciosu w poziomie. Serwer sprawdza ostatni przyjęty obrót, zasięg i przeszkody. Obrót podany w samym żądaniu ataku nie wpływa na wynik. Przy kilku dostępnych celach gra preferuje mniejszy kąt odchylenia od celownika.
- [ ] Sprawdzić sterowanie na fizycznych telefonach przy większych opóźnieniach, celowanie przy dwóch przeciwnikach oraz przejście między Wi-Fi a siecią komórkową.
- [x] Ochrona **nowo postawionych bloków** przed niszczeniem przez obcych graczy; nadzór właściciela pokoju i zapis praw po restarcie.
- [x] Ochrona nowych działek i prawa współbudowniczych, z możliwością cofnięcia dostępu i zapisem praw w bazie.
- [ ] Migracja/obsługa starszych niezidentyfikowanych budowli, panel uprawnień użytkowników offline i pełny model kont między pokojami.
- [x] [Strażnicy obozu](ACCOUNT-BACKUP-2.0.md#strażnicy-obozu) to pierwsza misja drużynowa. Wspólny postęp w pokoju, trzy cele i co najmniej dwie aktywne postacie. Premia za udział wynosi 40 monet i 25 XP raz na postać. Serwer przyznaje ją również po powrocie uczestnika, który rozłączył się przed finałem.
- [x] [Serce BLOKORII · LAB 12](SERCE-BLOKORII.md). Wspólna obrona obozu przed Mgłowcem, trzy runy, osłona odnawiana dzięki współpracy i zapisywany w pokoju portal do Kryształowej Doliny.
- [x] [Kryształogrzyw · LAB 13](KRYSZTALOGRZYW.md). Próba w Dolinie, wspólne zatrzymanie ryku i korona strażnika zapisana w pokoju.
- [x] [Wyprawa przy słabszym połączeniu · LAB 14](WYPRAWA-LAB-14.md). Czas na automatyczny powrót, zegary uwzględniające opóźnienie oraz tarcza w miejscu ataku.
- [x] [Pierwsza wyprawa · LAB 19](PIERWSZA-WYPRAWA-LAB-19.md). Podpowiedź w obozie, koszt wyposażenia i kompas do pierwszej walki.
- [x] [Celownik i ustawienia ekranu · LAB 18](CELOWNIK-LAB-18.md). Nazwy obiektów 3D, panel Serca i zwijane przyciski.
- [x] [Podsumowanie wyprawy · LAB 17](PODSUMOWANIE-LAB-17.md). Czas aktywnej gry, XP, wydatki, straty i energia w bieżącym pokoju.
- [x] [Bilans wyprawy · LAB 16](BILANS-LAB-16.md). Kalkulator doładowania, podział salda na oszczędności i łup oraz koszt porażki przed wymianą i po niej.
- [x] [Wyspa Iskry · LAB 15](WYSPA-ISKRY.md). Pięć opcjonalnych ćwiczeń offline z osobnym zapisem oraz przejście do obrony Serca po wyborze pokoju.
- [ ] Sprawdzić rytm trzech fal na telefonach i przy większych opóźnieniach. Rozwijać własne krainy, postacie i stworzenia. Przed premierą sprawdzić nazwę oraz pochodzenie i licencje zasobów.
- [x] [Kompas wyprawy](ACCOUNT-BACKUP-2.0.md#kompas-wyprawy) prowadzi od portalu w lesie lub z aktualnego miejsca do potwora. Uwzględnia widoczność celu, wysokość terenu i zasięg ciosu. Po zaliczeniu walki przez drużynę wskazówka znika. Obrót kamerą za pomocą myszy nie rozpoczyna już kopania.
- [ ] Ocenić trudność wyprawy z dwiema i czterema osobami na telefonach oraz sprawdzić, czy początkujący trafiają z portalu w lesie do goblina.
- [x] Brak nagród za wielokrotne stawianie i kopanie w tej samej komórce; materiał wraca tylko do budowniczego bez nowych monet i XP.
- [ ] Pełne zabezpieczenia przed fałszowaniem świata przy tworzeniu pokoju, automatycznym farmieniem i spamem.
- [ ] Rozgrywka ma być przyjemna, nie pay-to-win.

## Etap 3 – NIEZAWODNOŚĆ I MOBILE
- [ ] Automatyczne testy interfejsu w prawdziwej przeglądarce (menu, przyciski, 3D, połączenie).
- [x] [Powrót do pokoju po utracie internetu](ACCOUNT-BACKUP-2.0.md#powrót-do-pokoju-po-utracie-internetu). Test lokalny w Chromium obejmuje przerwaną odpowiedź po zakupie, brak sieci, restart serwera i świadome wyjście. Uruchom `python3 reconnect-browser-test.py` z zainstalowanymi Playwright dla Pythona i Chromium. Zmienna `CHROMIUM` pozwala wskazać plik przeglądarki.
- [x] [Powrót z tła i zmiana sieci](ACCOUNT-BACKUP-2.0.md#powrót-po-rozmowie-telefonicznej-lub-zmianie-sieci). Symulacja w Chrome sprawdza zwolnienie sterowania, aktywny warsztat, brak odpowiedzi mimo otwartego połączenia, odrzucenie starej odpowiedzi i wznowienie prób dopiero po powrocie do karty. Test korzysta z lokalnego serwera gry i symulowanych zdarzeń przeglądarki.
- [ ] Sprawdzić wybudzenie usługi Render po dłuższej bezczynności oraz przełączanie Wi-Fi i sieci komórkowej na fizycznych telefonach.
- [ ] Testy wydajności i sterowania na Androidzie, iPhonie oraz słabszych urządzeniach.
- [x] Mniejszy ruch sieciowy. Przeglądarka pomija powtarzające się pozycje, a serwer wysyła krótkie aktualizacje ruchu i zegara. Nowy klient rozpoznaje też pełne wiadomości. W tym samym pokoju nadal mogą grać osoby ze starszą otwartą kartą. Od LAB 10 odstęp między aktualizacjami i przebyta odległość wyznaczają czas animacji postaci poza areną od 80 do 240 ms. Gra nie przewiduje ruchu poza ostatnią potwierdzoną pozycję. Teleportacja i ruch na arenie są natychmiastowe. Test `node combat-motion-test.mjs` porównuje przerwy w animacji z poprzednim czasem 110 ms w symulacji na płaskim terenie. Serwer nadal sprawdza prędkość, teren oraz zasięg ciosów.
- [x] Lokalny test 10 pokoi po 4 graczy z opóźnionymi seriami ruchów w obozie. Polecenie `node network-load-test.mjs` uruchamia serwer w pamięci, sprawdza końcowe pozycje, aktualizacje drużyny i niezależność pokoi. Test jest częścią `npm test`.
- [x] [Test obciążenia z PostgreSQL](postgres-load-test.mjs) obejmuje 20 pokoi i 80 symulowanych graczy. W czterech rundach gracze zmieniają role, budują i walczą. Test sprawdza 7680 zmian bloków, 960 zapisów własności, 80 pokonanych goblinów i 80 asyst. Każda postać otrzymuje premię drużynową tylko raz. Wielokrotne stawianie bloku na tym samym polu nie daje dodatkowych nagród.
  - Po drugiej rundzie test odczytuje zatwierdzony zapis z bazy i nagle zatrzymuje lokalny proces gry. Po czwartej uruchamia zwykłe zamknięcie tuż po wytworzeniu desek. Po obu restartach porównuje światy, monety, XP, ekwipunek, energię i misje. Próba nie określa przepustowości Render ani nie gwarantuje zachowania zmian oczekujących na zapis w chwili awarii.
  - Polecenie `npm run test:postgres-load` wymaga Node 22+, lokalnego serwera PostgreSQL przeznaczonego do testów i zmiennej `BLOKORIA_TEST_POSTGRES_URL` z adresem lokalnym oraz uprawnieniem do tworzenia baz. Skrypt tworzy oddzielną bazę o losowej nazwie i usuwa ją na koniec.
- [x] [Krótka przerwa w zapisie PostgreSQL](SECURITY-BACKUP-2.0.md#krótka-przerwa-w-zapisie-postgresql). Test sprawdza przerwanie bezczynnej sesji i aktywnej transakcji, wolną bazę, zagubioną odpowiedź na COMMIT, dwie sesje postaci, ochronę przed podwójnym wydatkiem oraz przywrócenie zapisu w trakcie zamykania serwera.
- [x] [Pierwsze wejście przy wolnym starcie serwera](wake-browser-test.py). Po wcześniejszym pobraniu gry przeglądarka może po 3 sekundach otworzyć zapisane menu. Podczas wejścia gra sprawdza gotowość serwera przez maksymalnie 90 sekund. Po wysłaniu prośby o pokój czeka do 25 sekund na odpowiedź i nie ponawia prośby automatycznie. Anulowanie przywraca nazwę i kod. Błąd pokoju pojawia się od razu.
  - Test w Chrome na GitHubie zatrzymuje lokalny proces Node i wznawia go po przekroczeniu dawnego limitu 15 sekund. Sprawdza też brak internetu, anulowanie, błędny kod, tymczasowy błąd HTTP, stronę startową z kodem 200, upływ limitu i utratę odpowiedzi po utworzeniu pokoju. Uruchomienie lokalne na Linuksie wymaga Node, Chromium i biblioteki Playwright dla Pythona. Polecenie `python3 wake-browser-test.py`. Test nie usypia publicznej gry na Render.
- [x] [Stan gry i kontrola PostgreSQL w LAB 11.2](MONITORING-2.0.md). Panel mobilny, wykrywanie opóźnienia zapisu, ponowienie kontroli po błędzie, historia prób i niezależny odczyt HTTPS.
- [ ] Kontrola limitów użycia serwera i budżetu.

## Etap 4 – PRZYGOTOWANIE DO SKLEPÓW
- [x] [Pierwszy instalacyjny APK dla Androida](android-lab/README.md) z lokalnym światem solo i pokojami LAB.
- [x] [Pakiet Android App Bundle](android-lab/README.md#pakiet-aab) dla LAB. Walidacja, kontrola podpisu przesyłania, uprawnień, plików gry i instalacja z zestawu APK na emulatorze.
- [ ] Przed wysłaniem do Google Play potwierdzić docelowy identyfikator aplikacji, bezpieczną kopię klucza przesyłania, konfigurację Play App Signing i wymagania konta. Przygotować zamknięty test.
- [ ] Wersja iOS, zgodność z App Store.
- [x] Informacje „Prywatność i zapisy” w menu oraz przed wejściem online. Android 2.0-lab.3 i wersja przeglądarkowa. Pomijanie pustych wywołań rysowania postaci.
- [x] [Usuwanie postaci online](ACCOUNT-BACKUP-2.0.md#usuwanie-postaci-online-w-lab) z aktywnej bazy w menu pokoju i z osobnej strony. Android 2.0-lab.5 i przeglądarka. Weryfikacja aktywnej sesji lub klucza ratunkowego, potwierdzenie jednorazowe, wylogowanie urządzeń, utrzymanie świata i praw innych graczy.
- [x] [Test ochrony po usunięciu postaci](restore-after-erasure-test.mjs) obejmuje starsze archiwum v3, ponowne użycie telefonu, utratę dostępu dawnych urządzeń, równoczesne usuwanie i blokadę startu do końcowej weryfikacji.
- [x] [Opcjonalny szyfrowany rejestr i archiwa v4](DISASTER-RECOVERY-2.0.md). Próba na syntetycznych danych obejmuje utratę oryginalnej bazy, przerwane transakcje, stare telefony i aktywację jednej bazy zastępczej.
- [x] [Automatyczny eksport, alarmy i próby odtworzenia](AUTOMATIC-BACKUP-2.0.md) dla syntetycznych danych v3 i v4.
- [ ] Wybrać odrębny magazyn i niezależną bazę rejestru przed włączeniem ochrony v4 w Render. Ustalić retencję kopii i logów oraz kontakt po utracie urządzenia i klucza.
- [x] [Plan testu zamkniętego i lista kontroli](PLAY-TEST-2.0.md). Wersja Android 6 wyświetla informacje o danych bez sieci. [Strona LAB](prywatnosc.html) i formularz usuwania mają wzajemne odnośniki.
- [ ] Pełna polityka prywatności z kontaktem, retencją i zasadami obsługi wniosków, deklaracje w Play Console i bezpieczeństwo dzieci.
- [x] [Ochrona graczy w LAB 7](SAFETY-2.0.md). Zasady przed wejściem, filtr nazw, zgłoszenia graczy i miejsc, blokady między postaciami i prywatna kolejka moderatora w PostgreSQL.
- [x] [LAB 8](SAFETY-2.0.md). Podgląd, selektywne usuwanie i przywracanie wskazanych bloków, ochrona nowszych budowli, odwołania od decyzji oraz odtwarzanie blokad postaci w testach v3 i v4.
- [x] [LAB 9](android-lab/README.md). Lokalna kopia świata solo, ochrona przy błędach odczytu i zapisu oraz test aktualizacji z LAB 8, gry offline i powrotu do pokoju po rozłączeniu na emulatorze.
- [x] [LAB 11](SAFETY-2.0.md). Opcjonalna blokada wraz ze zgłoszeniem, odświeżanie decyzji w pokoju, filtrowanie uczestników walki i próby po ponownym połączeniu.
- [x] [Serwer LAB 11.1](MODERATION-RECOVERY-2.0.md). Odzyskanie aktualnych odwołań i sankcji w v3 i v4, ręczna kontrola budowli bez powtórzenia zleceń. Próby na sztucznych danych. Ochrona v4 pozostaje wyłączona dla publicznej gry.
- [ ] Wyznaczyć opiekuna kolejki i kanał pomocy. Sprawdzić akceptację zasad przez starszych klientów, ręczne rozpatrywanie rozbieżności po awarii i zachowanie przy braku możliwości przywrócenia budowli. Zweryfikować odwołania na fizycznych telefonach.
- [ ] Google Play: nowe osobiste konta deweloperskie założone po 13.11.2023 co do zasady wymagają minimum 12 uczestników zamkniętego testu przez kolejnych 14 dni.
- [ ] Grafiki, opis, zgody, harmonogram wdrożenia.

## Etap 5 – MONETYZACJA PO SPEŁNIENIU WYMAGAŃ
- [ ] Przed sprzedażą punktów ustalić ceny i zasady wykorzystania zakupów. Oddzielić kupione punkty od wygasającej energii dziennej. Sprawdzić wymagania dotyczące wieku, prywatności i ochrony dzieci.
- [ ] W wersji Android przygotować testowe zakupy Google Play Billing z weryfikacją po stronie serwera, ochroną przed podwójnym przyznaniem punktów i obsługą zwrotów.
- [ ] Opcjonalne reklamy z nagrodami dobrowolnie uruchamiane przez użytkownika.
- [ ] Domyślny próg 5 reklam dziennie; później osobne świadome odblokowanie kolejnych i każdorazowe uruchomienie.
- [ ] Nagrody kosmetyczne / niezwiększające szans PvP; brak nagłego wyświetlania reklam.
- [ ] Zasady dla użytkowników niepełnoletnich i wymagania reklamowe, możliwości wyłączenia.

## Bramka bezpieczeństwa
Każdą funkcję wdrażać wyłącznie na LAB i testować przed scaleniem do produkcji. Nie obciążać użytkownika testowaniem zmian sprawdzalnych automatycznie.

## Pierwsze najbliższe zadanie programistyczne
Ustalić bezpieczną trasę eksportu rzeczywistej bazy Render do osobnego, zaszyfrowanego magazynu, bez ujawniania poświadczeń i bez nowych płatnych usług bez zgody właściciela. Niezależnie od wyboru magazynu można sprawdzić możliwość wielokrotnego zbierania nagród przez zakładanie nowych pokojów, zweryfikować trafienia przez przeszkody i rozbudować odzyskiwanie tożsamości (passkeys lub konta platformowe). Przed produkcyjnym udostępnieniem przetestować na fizycznych urządzeniach.
