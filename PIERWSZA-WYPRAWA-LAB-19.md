# Pierwsza wyprawa · LAB 19

W pokoju online dotknij **Jak zacząć?** pod kodem pokoju albo wybierz **☰ → Pierwsza wyprawa**. Przewodnik jest opcjonalny. Możesz zamknąć okno i grać po swojemu. Postęp bierze się z istniejących statystyk i wyposażenia postaci. Powrót do okna nie przyznaje dodatkowych nagród.

## W obozie

Naciśnij **Wskaż mi blok**. Gra obróci kamerę w stronę widocznego naturalnego bloku. Naciśnij **KOP**, by go wydobyć. Możesz wybrać następny samodzielnie lub ponownie otworzyć zadanie. Od LAB 34 w obozie działa też przycisk **Wskaż** obok licznika. Potrzebujesz ośmiu różnych miejsc. Rozbieranie budowli nie zwiększa licznika. Dzienny limit za dane miejsce obejmuje wszystkie pokoje.

Podpowiedź omija punkt startu, okolice Serca, skrzynie, budowle, zajęte działki i miejsca pod widocznymi graczami. Pozycja może się zmienić, gdy ktoś inny kopie lub przechodzi przed Tobą. Jeśli nie ma bloku do wskazania, przejdź kilka kroków. Własny wybór celu działa również poza obozem.

## W warsztacie

Na karcie **Pierwsze ulepszenie** zobaczysz, ile monet i materiałów pozostanie po zakupie kamiennego miecza. Jeśli czegoś brakuje, zobaczysz ilość i podpowiedź. W warsztacie możesz też wybrać zbroję. **Sprawdź ulepszenie** wyświetla ofertę. Dopiero potwierdzenie wydaje monety z gry i materiały. Wyposażenie wymaga zapisu postaci.

## Pierwsza walka · od LAB 20

Przycisk **Włącz kompas do potwora** pojawia się, kiedy można polować w ramach misji pokoju. Idź za strzałką. Po wyjściu z obozu podejdź do potwora. Kiedy na kompasie pojawi się **🎯 Namierz**, dotknij go, żeby obrócić kamerę w stronę wskazanego potwora. Krótkie dotknięcie ustawia kamerę raz. Od LAB 36 możesz też przytrzymać kompas, aby [śledzić tego samego potwora](CELOWANIE-LAB-36.md), i dotknąć ATAK drugim palcem.

Naciśnij **ATAK**, aby zadać cios. Samo namierzenie nie wydaje energii ani nie rozpoczyna walki. Na serwerze nadal liczą się kierunek, odległość, przeszkody i czas od poprzedniego uderzenia. Namierzanie jest dostępne tylko z aktywnym kompasem, podczas polowania w misji pokoju. Nie działa na innych graczy ani na arenie. Gdy kompas nie jest dostępny, możesz otworzyć mapę. Przy niskiej energii sprawdź, czy zwycięstwo da nagrodę. Po ukończeniu kroków na ekran wraca zwykłe zadanie.

### Przykład dla nowej postaci

| Etap | Monety | XP | Energia |
|---|---:|---:|---:|
| Wejście do pokoju | 25 | 0 | 100 |
| 8 zwykłych bloków i nagroda za zadanie | 63 | 52 | 92 |
| Kamienny miecz za 40 monet, 3 kamienie i 2 drewna | 23 | 52 | 92 |
| Pokonanie goblina w dwóch trafieniach | 35 | 61 | 87 |

Przykład dotyczy świeżego pokoju, bez wcześniejszego odbioru nagród i dodatkowych premii. Inne surowce, potwory, zakupy i nagrody grupowe zmieniają wynik.

### Testy

- `node first-trip-test.mjs` sprawdza wybór miejsc, dzienny limit, cenę, powtórne zatwierdzenie, trasę i walkę z goblinem w logice gry.
- `python3 first-trip-browser-test.py` używa lokalnego serwera, Playwright i Chromium. Przechodzi od utworzenia pokoju do kompasu, sprawdza także anulowanie zakupu oraz układ ekranu. Zmienna `TRIP_SHOTS` może wskazywać katalog na zrzuty.
- `python3 first-trip-browser-test.py --lag` dodaje lokalny przekaźnik z opóźnieniem od 150 do 215 ms w każdym kierunku. Wbudowana kolejka zachowuje kolejność danych. Test używa przycisków, ekranowego joysticka i gestów kamery w Chromium. Sprawdza namierzanie, dwa ciosy, pojedynczą nagrodę, zatrzymanie i ponowne uruchomienie lokalnego serwera z zapisem na dysku oraz powrót do tego samego pokoju. Nie symuluje zaniku zasięgu ani utraty pakietów.
- `node aim-test.mjs` sprawdza trafienie celownika w model goblina z pięciu pozycji. Obejmuje też anulowanie gestu, zmianę przeciwnika, przeszkodę, blokadę połączenia i zniknięcie celu.

## LAB 21 · Utrata połączenia przy ostatnim ciosie

Jeżeli serwer rozliczył walkę z potworem, a połączenie urwało się przed odebraniem wyniku, zaczekaj na automatyczny powrót do pokoju. Gra odczyta aktualny stan postaci i pokaże brakujący wynik. Nie trzeba powtarzać ciosu. Gdy zabrakło energii, zobaczysz informację o wygranej bez monet i XP.

### Jak to działa

- Gra osobno potwierdza odebranie wyniku. Ponowne przesłanie tego samego wyniku po zgubieniu potwierdzenia nie przyznaje nagrody, nie zużywa energii i nie wyświetla kolejnego komunikatu.
- Serwer przechowuje tylko ostatni niepotwierdzony wynik danej postaci, urządzenia i pokoju w pamięci, do 5 minut. Limit wynosi 2048 wpisów dla całego procesu. Po przekroczeniu limitu wypada najstarszy wpis. Powrót musi nastąpić w tej samej sesji gry.
- Restart serwera lub ręczne wejście z menu może spowodować utratę komunikatu. Nagroda podlega zwykłym zasadom zapisu profilu. W przypadku utraty połączenia przed dotarciem ciosu do serwera klient nie dopisuje wygranej.

### Powtarzalne próby lokalne

Oba testy używają Chromium, prawdziwego lokalnego serwera gry i opóźnionego połączenia. Wymagają pakietu Playwright z Pythona i zależności Node. Ustaw zmienną CHROMIUM, jeśli przeglądarka znajduje się poza /usr/bin/chromium.

- `python3 first-trip-browser-test.py --drop-hit` zatrzymuje komunikaty od drugiego trafienia i zrywa połączenie po wykryciu nagrody. Telefon nie dostał jeszcze nowego salda.
- `python3 first-trip-browser-test.py --drop-reward` przepuszcza nowe saldo i zatrzymuje sam komunikat o nagrodzie. Przy pierwszym powrocie gubi także potwierdzenie odbioru.

W obu próbach następuje jeszcze jedno rozłączenie i automatyczny powrót. Ostatni krok obejmuje restart serwera, ręczne wejście z menu i kontrolę salda, ekwipunku, statystyk oraz energii. W pierwszej wyprawie po zakupie miecza oczekujemy przejścia z 23 monet, 52 XP i 92 energii do 35 monet, 61 XP i 87 energii. Jedno zwycięstwo i dwa wysłane ciosy.

## LAB 22 · Rozliczenie po porażce

Po powrocie do obozu zobaczysz, ile monet straciła postać i jakie było saldo po walce. W menu otwórz **Podsumowanie** i sprawdź wiersz **Straty po porażkach**. Gdy połączenie urwie się przy ostatnim ciosie potwora, zaczekaj na automatyczny powrót w tej samej sesji.

- Potrącenie dotyczy niewydanego łupu z dzisiejszych polowań, gdy to właśnie potwór trafiony przez gracza w ostatnich 20 sekundach zadał decydujący cios. Serwer liczy 20%, zaokrągla w dół i pobiera najwyżej 20 monet.
- Z 25 monet startowych i 12 z polowania postać zachowa 35. Łup zmaleje z 12 do 10. XP, energia i przedmioty pozostaną bez zmian.
- Przesłanie rozliczenia drugi raz nie ponawia potrącenia. Zmiany salda z innego pokoju pozostają oddzielne. Informację o porażce obowiązują te same ograniczenia czasowe i sesyjne co komunikat o zwycięstwie w LAB 21.

### Próby na tymczasowym serwerze

W obu próbach przeglądarka używa postaci testowej z jedną wcześniejszą nagrodą za polowanie. Gracz dochodzi do goblina, trafia go raz i czeka na porażkę. Przekaźnik testowy przerywa połączenie po rozliczeniu walki przez serwer.

- `python3 first-trip-browser-test.py --drop-defeat` zatrzymuje nowe saldo i wynik.
- `python3 first-trip-browser-test.py --drop-balance` dostarcza saldo i zatrzymuje komunikat o porażce.

Oba testy gubią też pierwsze potwierdzenie odbioru. Po drugim połączeniu sprawdzają podsumowanie, a po restarcie odczytują stan z dysku. Testy `node expedition-energy-test.mjs` i `node journey-test.mjs` obejmują m.in. ochronę biernego gracza, upływ 20 sekund, limit straty i zmiany w innym pokoju.
