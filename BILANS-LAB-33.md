# LAB 33 · Ile monet zostanie po wyprawie?

W pokoju online wybierz **Sklep → Bilans**. Suwakiem ustaw liczbę nagrodzonych walk. Wybierz 0, 1 lub 2 porażki na koniec. Sprawdź zmianę salda i przewidywaną liczbę monet. Zmiana ustawień kalkulatora nie wysyła zamówienia.

## Przykład

Masz 200 monet, w tym 96 z dzisiejszych polowań. Doładowanie kosztuje 80 monet i daje 40 energii. Po zakupie w dzisiejszym łupie pozostaje 16 monet. Osiem zwycięstw nad zwykłymi potworami dodaje 96 monet, więc łup wynosi 112.

| Po ośmiu nagrodzonych walkach | Strata w ostatniej walce | Saldo | Zmiana od początku |
|---|---:|---:|---:|
| Bez porażki | 0 | 216 | +16 |
| Po pierwszej porażce | 20 | 196 | −4 |
| Po drugiej porażce | 18 | 178 | −22 |

Pierwsze potrącenie ogranicza limit 20 monet. Przy następnej porażce zostają 92 monety łupu. Gra liczy 20% z 92 i zaokrągla w dół do 18. Dotyczy to aktywnej walki z potworem trafionym w ostatnich 20 sekundach. Porażka w PvP, atak na bierną postać, wcześniejsze oszczędności, XP i materiały są wyłączone z tej straty.

Kalkulator zakłada zużycie całego pakietu tego samego dnia. Najpierw liczy zwykłe bloki, potem nagrody za zwykłe potwory, na końcu porażki. Uwzględnia bieżący łup i limit salda. Pomija pozostałą energię sprzed doładowania, misje, leczenie, kryształy, bossów i skrzynie. Dostępność oferty sprawdź w zakładce Energia. Zakup jest możliwy przy najwyżej 10 energii, do dwóch razy dziennie.

## Próba 14 kolejnych dni w modelu serwera

W tabeli podano **przyrost monet**, bez początkowych 25 monet. Codziennie postać wykorzystuje 100 darmowej energii i wybraną liczbę pakietów. Każdy zwykły blok daje 1 monetę za 1 energii, a nagrodzona walka 12 monet za 5 energii. Badamy tylko powtarzalne nagrody. Zakładamy dostęp do nowych bloków i odrodzonych potworów.

| Styl gry | Pakiety dziennie | Bloki i wygrane dziennie | Dziennie | 14 dni |
|---|---:|---|---:|---:|
| Kopanie | 0 | 100 i 0 | +100 | +1400 |
| Kopanie | 1 | 140 i 0 | +60 | +840 |
| Kopanie | 2 | 180 i 0 | +20 | +280 |
| Połowa energii na walkę | 0 | 50 i 10 | +170 | +2380 |
| Połowa energii na walkę | 1 | 70 i 14 | +158 | +2212 |
| Połowa energii na walkę | 2 | 90 i 18 | +146 | +2044 |
| Polowanie | 0 | 0 i 20 | +240 | +3360 |
| Polowanie | 1 | 0 i 28 | +256 | +3584 |
| Polowanie | 2 | 0 i 36 | +272 | +3808 |
| Polowanie i 1 porażka na koniec | 1 | 0 i 28 | +236 | +3304 |
| Polowanie i 2 porażki na koniec | 1 | 0 i 28 | +216 | +3024 |
| Polowanie i leczenie 2 serc | 1 | 0 i 28 | +240 | +3360 |

Jedno doładowanie pokrywa koszt w monetach od 6 nagrodzonych walk i 10 zwykłych bloków, jeśli gracz nie ponosi innych kosztów i jest poniżej limitu salda. Dwa serca za 16 monet pochłaniają całą nadwyżkę z 8 zwycięstw. Przy samym kopaniu pakiet daje więcej materiałów i XP, lecz saldo rośnie wolniej. Bez energii nadal można budować, walczyć i zbierać zwykłe materiały. O 00:00 UTC energia wraca do 100.

## Jak powtórzyć próbę

- Uruchom `node balance-test.mjs`. [Test serwera](balance-test.mjs) porównuje 7 stanów portfela, 9 podziałów pakietu i 3 liczby porażek. Osobno odtwarza 12 scenariuszy po 14 dni, uwzględniając odnowienie energii i ponowny odczyt zapisu.
- Uruchom `python3 economy-browser-test.py`. [Test sklepu](economy-browser-test.py) używa Playwright, Chromium i lokalnej postaci. Sprawdza trzy rozmiary ekranu, prognozę przed i po doładowaniu, anulowanie, pojedynczy wydatek i trwały zapis.

Symulacja nie mierzy czasu potrzebnego na pokonanie potwora ani częstotliwości porażek prawdziwych osób. Podczas testów na telefonach warto odnotować czas do wyczerpania energii, liczbę porażek, czytelność kalkulatora i to, czy gracz po przegranej chce wrócić do gry. W LAB używa się tylko monet z gry.
