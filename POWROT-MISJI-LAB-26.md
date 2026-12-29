# LAB 26 · Powrót do misji „Strażnicy obozu”

Jeśli internet zniknie przy otwartym oknie misji, zostaw grę otwartą. Po powrocie sieci i wyświetleniu gry na ekranie klient próbuje wrócić do pokoju. Po wyczerpaniu prób możesz nacisnąć „Połącz teraz”.

Po potwierdzeniu pokoju i postaci gra czeka na aktualny stan profilu i misji. Następnie pokazuje, co zmieniło się od rozłączenia. Jeśli drużyna ukończyła misję podczas przerwy, uczestnik zobaczy kwotę nowej premii potwierdzoną przez serwer. Nadal obowiązuje jedna premia na postać. „Wróć do gry” zamyka okno. Przejście do lasu wymaga osobnego dotknięcia.

Gra pamięta otwarte okno i wcześniejsze liczniki tylko w pamięci bieżącej strony. Zamknięcie aplikacji przez system, odświeżenie strony i powrót do menu kończą tę funkcję. Zachowaj kod pokoju, żeby móc ponownie wejść do świata i otworzyć misję ręcznie.

## Jak odtworzyć próbę

[Automatyczny test](mission-return-browser-test.py) uruchamia lokalny serwer z tymczasowym zapisem i trzema postaciami. Wymaga Node.js, zależności projektu, Python Playwright i Chromium. Aby wydłużyć przerwę w tle, uruchom w katalogu projektu polecenie `MISSION_PAUSE=65 python3 mission-return-browser-test.py`. Zmienna `CHROMIUM` pozwala wskazać ścieżkę przeglądarki.

1. Przy 6 z 8 surowców odłącz jednego uczestnika. Drugi wydobywa siódmy surowiec. Po połączeniu pierwsza postać widzi zmianę z 6 do 7.
2. Przenieś grę w tło i odłącz sieć. Drużyna kończy misję. Przywróć sieć w tle. Gra powinna czekać na powrót na ekran.
3. Przerwij ponowne połączenie między odebraniem nagrody a odebraniem stanu misji. Po kolejnej próbie sprawdź komunikat i saldo. Przy 25 monetach na starcie oczekiwane saldo wynosi 65 monet, a zysk to 40 monet i 25 XP.
4. Odłącz i połącz grę ponownie. Sprawdź brak kolejnej premii. Zamknij okno i sprawdź, czy kolejna przerwa pozostawi je zamknięte.
5. Zasymuluj odpowiedź z innym kodem pokoju. Gra powinna zatrzymać powrót bez pokazania danych misji.

Na fizycznym telefonie warto jeszcze sprawdzić przejście między Wi-Fi a siecią komórkową przy zablokowanym ekranie i po odebraniu połączenia.
