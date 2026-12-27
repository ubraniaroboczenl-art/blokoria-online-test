# Problem techniczny w BLOKORII LAB 29

1. Otwórz menu gry i wybierz **Problem techniczny**. Ta opcja jest też dostępna przy błędnym kodzie pokoju i po utracie sieci podczas gry online.
2. Wybierz, co się stało i jak często. Jeżeli nie masz pewności, zostaw **Nie wiem**.
3. Przeczytaj opis. Jeśli chcesz przekazać go opiekunowi testów, wybierz **Kopiuj opis** i wklej go w wiadomości. W razie odmowy dostępu do schowka przytrzymaj zaznaczony tekst i wybierz **Kopiuj**. Na komputerze możesz użyć Ctrl+C.

Gra nie wysyła zgłoszenia i nie prowadzi historii opisów. Po skopiowaniu tekst może pozostać w schowku urządzenia. Nie dołączaj klucza ratunkowego, kodu przenoszenia postaci ani kodu pokoju.

## Jak odczytać podgląd

- Wersja i oznaczenie Android lub WWW wskazują, gdzie wystąpił problem. WWW obejmuje również przeglądarkę telefonu.
- Tryb, orientacja ekranu i połączenie pokazują bieżący stan. „Poza pokojem” oznacza brak aktywnego połączenia z pokojem. „Brak sieci” oznacza, że urządzenie zgłasza pracę offline.
- Jeżeli gra wyświetla ostrzeżenie o opóźnieniu zapisu online lub problemie z zapisem solo, w podglądzie pojawia się dodatkowy wiersz. Sam wybór „Problem z zapisem” nie potwierdza awarii.
- Po zmianie orientacji lub stanu połączenia sprawdź podgląd ponownie. Zawartość schowka zmienia się dopiero po naciśnięciu przycisku. Automatyczny powrót do pokoju po odzyskaniu sieci zamyka formularz.

## Sprawdzenie przed testami

[Test w Chromium](tech-report-browser-test.py) używa tymczasowego serwera i symulowanego schowka. Sprawdza treść całego opisu, obrót ekranu, odmowę kopiowania, nieudaną próbę wejścia, ostrzeżenie o zapisie i powrót po utracie sieci. Na fizycznym telefonie warto sprawdzić wklejenie do pustej notatki oraz powrót do gry bez wysyłania wiadomości.
