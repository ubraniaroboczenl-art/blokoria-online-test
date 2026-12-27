# LAB 39 · Pełny plecak i rozliczenie ostatniego ciosu

W warsztacie online zlecenie daje komplet 4 desek albo 1 świetlny blok. Limit każdego materiału wynosi 10 000 sztuk. Przy 9998 deskach warsztat wcześniej pobierał 2 drewna, wydawał tylko 2 deski i naliczał postęp za 4. Teraz poprosi o zwolnienie miejsca. Zachowasz materiały i energię, a postęp misji, monety i XP pozostaną bez zmian. Przy 9996 deskach cały komplet się zmieści.

## Gdy jeden cios kończy dwie misje

Przykładowa postać ma 200 monet, w tym 108 z polowań. Pokonanie zwykłego potwora kończy jednocześnie zadanie osobiste i misję Strażników. Pierwsze daje 30 monet i 20 XP, druga 40 monet i 25 XP. Obie nagrody są jednorazowe i chronione przed stratą za porażkę.

| Energia przed ciosem | Przyrost XP | Saldo po wygranej i misjach | Łup narażony na stratę | Dwie aktywne porażki | Po zakupie 40 energii za 80 monet |
|---|---:|---:|---:|---:|---:|
| 0 lub 4 | 45 | 270 | 108 | −20 i −17 | 153 |
| 5 | 54 | 282 | 120 | −20 i −20 | 162 |

Zwykła walka daje dodatkowe 12 monet i 9 XP przy co najmniej 5 energii. Każda porażka z potworem trafionym w ostatnich 20 sekundach kosztuje 20% niewydanego łupu z dzisiejszych polowań, w dół do pełnej monety, najwyżej 20. Zakup zużywa najpierw łup. Ceny i zasady nagród pozostają takie same. Gra LAB korzysta wyłącznie z monet zdobywanych w grze.

## Powtórzenie próby

Uruchom `node economy-audit-test.mjs` w katalogu gry. [Test](economy-audit-test.mjs) wywołuje logikę serwera lokalnie. Sprawdza zamówienia z dwóch pokoi współdzielących postać, pojemność plecaka, nagrody obu graczy, odczyt zapisu JSON, dwie porażki, powtórzenie zakupu i odnowienie energii o północy UTC. [Symulacja 14 dni](BILANS-LAB-33.md) uzupełnia te scenariusze. Ocena tempa zabawy i odczuwalnej trudności wymaga udziału graczy.
