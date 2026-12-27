# BLOKORIA LAB 25 na małym ekranie

## Gdzie jest misja?

Po wejściu do pokoju dotknij **•••** obok menu i wybierz **Misja**. W poziomie na niskim ekranie gra domyślnie zwija narzędzia. Pokaż je, jeśli wolisz mieć zawsze pod ręką warsztat, sklep, mapę, przygody i misję. Gra pamięta dwa ustawienia do zamknięcia lub odświeżenia strony. Jedno dotyczy niskiego ekranu w poziomie, drugie pozostałych układów.

W menu otwórz **Ekran i wielkość napisów → Duże → Wróć do gry**. Ustawienie rozmiaru gra przechowuje na urządzeniu, jeśli przeglądarka pozwala na lokalny zapis.

Na małym ekranie z rozwiniętymi narzędziami wynik wspólnej walki i premia za misję pojawiają się w miejscu wskazówki zadania.

## Obrót ekranu i przerwy

- Gdy obrócisz telefon podczas marszu, joystick wróci do środka. Dotknij go ponownie, żeby iść dalej. Obrót przerywa też przeciąganie kamery.
- Przy szerokości od 540 pikseli CSS na niskim ekranie w poziomie okno „Strażnicy obozu” pokazuje cele i informacje o premii w dwóch kolumnach. Przyciski **Wróć do gry** i **Portal do lasu** zostają na dole okna. Jeśli treść jest dłuższa, przewiń ją.
- Po krótkiej przerwie gra sprawdza połączenie z pokojem. Jeśli sesja nadal działa, możesz kontynuować z otwartym oknem misji. Utrata połączenia może wymagać ponownego wejścia. Świat online działa podczas Twojej nieobecności.
- Przed dłuższą przerwą wróć do bezpiecznego obozu. Android może zamknąć aplikację działającą w tle. Zachowaj kod pokoju i klucz ratunkowy postaci w prywatnym miejscu.

## Jak odtworzyć próbę

1. Uruchom `python -u rotation-browser-test.py` z katalogu gry. Potrzebne są Node.js z zależnościami gry, Playwright i Chromium. Zmienna CHROMIUM może wskazać program przeglądarki. Do testu używany jest tymczasowy lokalny pokój.
2. Skrypt wybiera duże napisy i obraca widok z przytrzymanym joystickiem. Sprawdza wyśrodkowanie celownika, dostępność przycisków, zapamiętanie układu, otwartą misję i dwa powroty do tej samej sesji. Zdarzenia uśpienia symuluje w Chromium. Potwierdzenia pochodzą z lokalnego serwera.
3. W teście emulatora Androida aplikacja ma obrócić ekran z otwartą misją, przejść przez wstrzymanie i wznowienie aktywności, po czym wrócić do pionu i do gry.
4. Na fizycznym telefonie powtórz próbę z rzeczywistym połączeniem telefonicznym. Obejrzyj też oba układy po zmianie sieci i przy włączonym systemowym powiększeniu tekstu.
