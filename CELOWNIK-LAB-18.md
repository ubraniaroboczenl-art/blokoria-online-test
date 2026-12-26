# Celownik i ustawienia ekranu · LAB 18

## Jak rozpoznać obiekt

W pokoju online skieruj środek krzyżyka na unoszący się kryształ w obozie. Pod celownikiem pojawi się **Serce BLOKORII**. Dotknij **SERCE**, żeby zobaczyć stan obrony. Na komputerze możesz też kliknąć lewym przyciskiem myszy. Dopiero przycisk w panelu uruchamia obronę. Po odblokowaniu portalu zobaczysz go w tym samym panelu.

- **OPIS** podaje wskazówkę o zwierzęciu, pupilu, krysztale ozdobnym, graczu lub obiekcie poza zasięgiem akcji.
- **KOP** dotyczy dostępnego bloku. Nazwy materiałów zobaczysz też po dotknięciu pola na pasku ekwipunku.
- **OTWÓRZ** pojawia się przy dostępnej skrzyni. Jeśli krzyżyk wskazuje pustą przestrzeń, gra może podpowiedzieć skrzynię w pobliżu.
- W walce pozostaje wspomaganie celowania. **ATAK** i **TARCZA** zależą od przeciwnika i etapu walki.

Gra porównuje odległość do powierzchni modeli z odległością do pierwszego bloku na linii wzroku. Zasięg rozpoznawania wynosi do 18 metrów. Kopanie nadal wymaga odległości do 6 metrów. Przy rozpoznawaniu postaci gra uwzględnia też ruch drugiego gracza, aby ograniczyć przypadkowe kopanie.

## Miejsce na ekranie

- Dotknij kodu pokoju, żeby rozwinąć listę znajomych. Wybierz osobę, wróć do obozu lub dotknij poza listą, aby ją zwinąć.
- Przycisk **•••** pokazuje i chowa narzędzia. W niskim widoku poziomym narzędzia są początkowo schowane.
- Wybierz **☰ → Ekran i wielkość napisów**. Rozmiar mały, średni lub duży jest zapisywany lokalnie. Pełny ekran zależy od obsługi przez przeglądarkę.

## Kontrola przed wydaniem

Test `node aim-test.mjs` sprawdza widoczność i zasięg. Test `python3 hud-browser-test.py` używa Playwright, Chromium i lokalnego serwera. Opcjonalna zmienna `HUD_SHOTS` wskazuje katalog na zrzuty. Na fizycznych urządzeniach sprawdź jeszcze czytelność w obu orientacjach, wygodę dotyku i obszar przy wycięciu aparatu.
