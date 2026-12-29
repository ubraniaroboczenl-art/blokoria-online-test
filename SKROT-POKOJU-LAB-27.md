# LAB 27 · Powrót po zamknięciu gry

1. Wejdź do pokoju online. Otwórz menu i wybierz przycisk z kodem pokoju.
2. Na własnym urządzeniu wybierz **Zapamiętaj pokój**. Gra może zachować jeden skrót. W innym pokoju możesz zdecydować, czy go zastąpić.
3. Po zamknięciu i ponownym uruchomieniu gry zobaczysz skrót w menu startowym. Wybierz **Graj**, aby wejść do obozu, lub **Misja**, aby zobaczyć bieżące cele Strażników obozu. **Graj solo** otwiera osobny świat lokalny.

Samo otwarcie gry nie dołącza do pokoju. Skrót wymaga internetu i wolnego miejsca w pokoju. Rozpoczynasz nową wyprawę z aktualnym stanem postaci i świata. Gra nie odtwarza poprzedniej pozycji ani trwającej walki.

## Prywatność

Kod i pseudonim są widoczne na ekranie startowym. Unikaj tej opcji na wspólnym urządzeniu. Wybierz **Zapomnij**, aby usunąć skrót bez usuwania świata lub profilu. W aplikacji i przeglądarce wyboru dokonujesz oddzielnie. Zachowaj też kod pokoju i klucz ratunkowy poza urządzeniem. Wyczyszczenie danych aplikacji usuwa skrót.

Dane skrótu to kod, pseudonim i znacznik zgodności pokoju z urządzeniem i postacią. Serwer sprawdza aktualny profil przed wejściem. Jeśli znacznik się nie zgadza, gra odrzuca powrót i usuwa nieaktualny skrót. Użyj wtedy „Graj online” i sprawdź, czy trzeba odzyskać postać.

## Testy

[Test przeglądarkowy](pinned-room-browser-test.py) uruchamia lokalny serwer i dwa razy otwiera Chromium z tym samym tymczasowym profilem. Weryfikuje zapis za zgodą, anulowanie bez sieci, otwarcie misji i obozu, odrzucenie innej postaci, usuwanie skrótu i oddzielenie świata solo. Polecenie w katalogu projektu to `python3 pinned-room-browser-test.py`. Potrzebne są Node.js, zależności projektu, Python Playwright oraz Chromium.

Test Androida wymusza zatrzymanie procesu po zapisaniu skrótu, uruchamia aplikację, wraca do misji i usuwa skrót. Korzysta wyłącznie z profilu testowego LAB. Na fizycznym telefonie warto sprawdzić również ponowne uruchomienie całego urządzenia i przełączenie z Wi-Fi na sieć komórkową.
