# Serce i Dolina przy słabszym połączeniu · LAB 14

Wybierz **Graj online → Utwórz pokój → Przygody → Serce BLOKORII**. Możesz też dołączyć do istniejącego pokoju.

- **Obrona Serca.** Dotykaj podświetlonej runy. Po dotknięciu gra czeka na potwierdzenie serwera. Trzy fale dają kolejno 6, 4,5 i 4 sekundy na reakcję. Zegar uwzględnia szacowane opóźnienie połączenia. Przy dużych wahaniach sieci warto nacisnąć przycisk jak najwcześniej.
- **Przejście do Doliny.** Po dziewiątym odbiciu wybierz turkusowy portal. Gdy wracasz do pokoju z otwartą Doliną, nie musisz ponownie odpierać ataku Mgłowca.
- **Kryształogrzyw.** Kiedy grzywa zmienia kolor na pomarańczowy, przycisk ATAK zmienia się w TARCZĘ. Dotknij go lub naciśnij „Zatrzymaj ryk”. Pasek pokazuje czas do końca ryku. Jedna tarcza wystarcza dla wszystkich. Spóźniona osłona pozwala strażnikowi odzyskać 2 punkty życia. Podczas tej próby nie tracisz monet i energii.

## Po przerwaniu połączenia

Pozostaw grę otwartą. Gdy wróci internet, gra podejmie próbę połączenia z tym samym pokojem. W obozie wrócisz do otwartego wcześniej panelu Serca. W pobliżu Kryształogrzywa gra może przenieść Cię z powrotem przez portal.

Jeśli pozostali gracze są połączeni, grają dalej. Gdy ostatnia osoba traci połączenie, serwer LAB przechowuje niedokończoną próbę w pamięci przez maksymalnie 90 sekund. Liczy się czas od wykrycia rozłączenia przez serwer. Aby wznowić próbę, ta sama sesja musi automatycznie wrócić jako pierwsza. Przy zwykłym wejściu z menu, wejściu innej osoby, po upływie tego czasu lub restarcie serwera próba zaczyna się od nowa. Zapisany portal i korona pozostają w pokoju.

Wznowienie zachowuje liczbę odbić, osłonę i postęp walki. Aktywna runa lub ryk otrzymuje nowy czas na reakcję. Stare polecenia nie liczą się ponownie. Zatrzymanie działa w pokojach z włączonym zapisem. Gra solo bez internetu działa po staremu.

## Próby techniczne

- `node expedition-test.mjs` sprawdza termin wygaśnięcia, zmianę sesji, jednorazowe wznowienie, przegapioną osłonę i wysyłanie stanu do klientów.
- `node heart-room-test.mjs` obejmuje grę zespołową, dwa rozłączenia pojedynczego gracza, stare wersje aplikacji i ponowne wejście po restarcie. Domyślnie używa katalogu tymczasowego. Zmienna `BLOKORIA_TEST_POSTGRES_URL` jest przeznaczona wyłącznie do lokalnego klastra testowego.
- `python3 expedition-browser-test.py` wymaga Playwright dla Pythona i przeglądarki Chromium. W razie potrzeby ustaw ścieżkę w `CHROMIUM`. Skrypt uruchamia lokalny serwer i opóźnia wiadomości WebSocket o 350 ms w każdym kierunku. Wymusza dwa zamknięcia gniazda w trakcie wyprawy. Nie symuluje wszystkich warunków sieci komórkowej.
