# Bilans wyprawy · BLOKORIA LAB 16

Po wejściu do pokoju wybierz **Sklep → Bilans**. Suwak rozdziela 40 energii między zwykłe kopanie i nagrodzone walki. Obliczenia nie zmieniają postaci i nie wysyłają zamówień. W LAB używa się tylko monet z gry.

## Co daje pakiet za 80 monet

| Zwykłe bloki | Nagrodzone walki ze zwykłymi potworami | Monety z akcji | Zmiana po odjęciu ceny |
|---:|---:|---:|---:|
| 40 | 0 | 40 | −40 |
| 15 | 5 | 75 | −5 |
| 10 | 6 | 82 | +2 |
| 0 | 8 | 96 | +16 |

Zwykły blok daje 1 monetę za 1 energii. Nagroda za zwykłego potwora to 12 monet za 5 energii. Dla tej kombinacji działań pakiet zwraca się od sześciu nagrodzonych walk. Dwa serca w obozie kosztują razem 16 monet i mogą pochłonąć całą nadwyżkę z ośmiu walk. Przy samym kopaniu warto poczekać na darmowe odnowienie.

To scenariusze przy wykorzystaniu całego pakietu. Uwzględniamy wyłącznie akcje, za które serwer przyznał nagrodę. Pomijamy misje, inne wydatki, przegrane, kryształy, bossów i limit salda. Potrzeba także nowych miejsc do kopania lub odrodzenia potworów. Kalkulator nie przewiduje czasu gry.

## Dzień postaci online

Codziennie o 00:00 UTC energia wraca do 100. Pozostałe punkty z doładowań wygasają. Sklep pokazuje lokalną godzinę według strefy urządzenia. Przy 10 lub mniej punktach można dokupić 40 za 80 monet, najwyżej dwa razy dziennie. Daje to łącznie 180 energii za 160 monet z gry wraz z darmową pulą. Zmiana pokoju nie odnawia limitu. Bez energii nadal można budować, zbierać zwykłe materiały, walczyć i wykonywać misje.

| Przykład bez misji, innych wydatków i porażek | Energia | Monety po koszcie pakietów | XP |
|---|---:|---:|---:|
| 100 zwykłych bloków | 100 | +100 | 400 |
| 20 nagrodzonych walk ze zwykłymi potworami | 100 | +240 | 180 |
| 36 takich walk z dwoma doładowaniami | 180 | +272 | 324 |

Zmiany liczymy względem początkowego salda. Nowa postać zaczyna z 25 monetami. Siedem misji osobistych może dodać jednorazowo po 30 monet i 20 XP, a misja Strażników 40 monet i 25 XP raz na postać. Energię zużywają też skrzynie i akcje rzemieślnicze. Dzienne limity energii nie są limitem wszystkich nagród.

## Porażka z potworem

Jeżeli pokona Cię potwór trafiony przez Ciebie w ostatnich 20 sekundach, tracisz 20% niewydanych monet z dzisiejszych polowań, w dół do pełnej monety, maksymalnie 20 za jedną porażkę. Każda kolejna porażka uwzględnia pozostały łup. Atak na biernego gracza i porażka w PvP nie odbierają monet. XP i materiały pozostają bezpieczne.

Przy saldzie 200 monet i łupie 96 ryzyko wynosi 19 monet. Doładowanie zużywa najpierw 80 monet z łupu. Zostaje 120 monet, w tym 16 z polowań. Ryzyko spada do 3 monet. Jest to stan zaraz po wymianie, przed kolejnymi nagrodami. Anulowanie nie pobiera monet.

## Kontrola przed wydaniem

Uruchom `node expedition-energy-test.mjs` i `python3 economy-browser-test.py`. Druga próba wymaga Playwright dla Pythona i Chromium. Zmienna CHROMIUM wskazuje alternatywną ścieżkę przeglądarki. Używamy tymczasowego zapisu lokalnego. Na urządzeniach fizycznych pozostaje sprawdzić wygodę suwaka, lokalną godzinę odnowienia i czytelność potwierdzenia na małym ekranie.
