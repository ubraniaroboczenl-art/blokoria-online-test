# Pierwsza wyprawa · LAB 19

W pokoju online dotknij **Jak zacząć?** pod kodem pokoju albo wybierz **☰ → Pierwsza wyprawa**. Przewodnik jest opcjonalny. Możesz zamknąć okno i grać po swojemu. Postęp bierze się z istniejących statystyk i wyposażenia postaci. Powrót do okna nie przyznaje dodatkowych nagród.

## W obozie

Naciśnij **Wskaż mi blok**. Gra obróci kamerę w stronę widocznego naturalnego bloku. Naciśnij **KOP**, by go wydobyć. Możesz wybrać następny samodzielnie lub ponownie otworzyć zadanie. Potrzebujesz ośmiu różnych miejsc. Rozbieranie budowli nie zwiększa licznika. Dzienny limit za dane miejsce obejmuje wszystkie pokoje.

Podpowiedź omija punkt startu, okolice Serca, skrzynie, budowle, zajęte działki i miejsca pod widocznymi graczami. Pozycja może się zmienić, gdy ktoś inny kopie lub przechodzi przed Tobą. Jeśli nie ma bloku do wskazania, przejdź kilka kroków. Własny wybór celu działa również poza obozem.

## W warsztacie

Na karcie **Pierwsze ulepszenie** zobaczysz, ile monet i materiałów pozostanie po zakupie kamiennego miecza. Jeśli czegoś brakuje, zobaczysz ilość i podpowiedź. W warsztacie możesz też wybrać zbroję. **Sprawdź ulepszenie** wyświetla ofertę. Dopiero potwierdzenie wydaje monety z gry i materiały. Wyposażenie wymaga zapisu postaci.

## Pierwsza walka

Przycisk **Włącz kompas do potwora** pojawia się, kiedy można polować w ramach misji pokoju. Idź za strzałką i obróć się w stronę przeciwnika. Poza obozem użyj **ATAK**. Gdy kompas nie jest dostępny, możesz otworzyć mapę. Przy niskiej energii sprawdź, czy zwycięstwo da nagrodę. Po ukończeniu kroków na ekran wraca zwykłe zadanie.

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
