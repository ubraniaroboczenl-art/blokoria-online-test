# LAB 38 · Lżejsze rysowanie terenu

Przy kopaniu, budowaniu i zmianie pokoju gra odświeża model terenu. W obu trybach grafiki wykorzystuje teraz wspólne narożniki trójkątów i wielokrotnie używa pamięci roboczej. Działa to automatycznie, także w trybie solo.

## Wyniki pomiaru

[Test geometrii](terrain-mesh-test.mjs) mierzy rozmiar danych wierzchołków przekazywanych do WebGL przy pełnym odświeżeniu terenu. Każda widoczna ściana wymaga teraz 24 bajtów zamiast 144. Poniżej porównanie z wcześniejszym formatem dla tych samych ścian.

| Scena | Ściany | Poprzednio | Teraz |
|---|---:|---:|---:|
| Świat początkowy | 7 995 | 1 151 280 B | 191 880 B |
| Test dużej budowli | 90 400 | 13 017 600 B | 2 169 600 B |

Dodatkowo raz przy starcie powstaje wspólny bufor indeksów o rozmiarze 48 KiB. Oszczędność 83% dotyczy danych wierzchołków terenu przy odświeżeniu. Rzeczywista płynność zależy od telefonu. Liczba wywołań rysowania rośnie przy większych budowlach, bo każda partia mieści do 4096 ścian.

## Sprawdzenie

- `node terrain-mesh-test.mjs` sprawdza położenie narożników, kolory z zaokrągleniem do jednego bajtu na składową, kolejność trójkątów, duże budowle i opróżnienie buforów.
- [Próba w lesie](forest-browser-test.py) sprawdza widoczność przeciwnika, przeszkody i kopanie w obu trybach WebGL.
- Na słabszym telefonie sprawdź podczas kopania i budowania, czy obraz pozostaje płynny. Porównaj tę samą trasę przy ustawieniach **Standard** i **Płynność**.
