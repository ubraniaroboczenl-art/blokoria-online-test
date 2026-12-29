# Wspólne polowanie w BLOKORII 2.0 LAB 23

## Jak zagrać we dwoje

1. Wejdźcie dwiema różnymi postaciami do tego samego pokoju online. Otwórzcie misję i przejdźcie do Szmaragdowego Lasu. Portal wybiera osobne miejsca, jeśli teren na to pozwala.
2. Namierzcie tego samego goblina. Niech pierwsza osoba trafi go raz, a druga dokończy walkę.
3. Po zwycięstwie każda osoba zobaczy własny wynik. W menu otwórzcie podsumowanie wyprawy i sprawdźcie asysty, ostatnie ciosy, zdobyte monety, XP i zużytą energię.

## Kto dostaje nagrodę

Serwer zalicza trafienie z ostatnich 20 sekund. W chwili zwycięstwa trzeba nadal być w pokoju w odległości poniżej 10 metrów od przeciwnika. Sama obecność w pobliżu nie wystarcza. Za tego samego przeciwnika postać może odebrać nagrodę tylko raz do jego odrodzenia.

Za goblina każda uprawniona postać z przynajmniej 5 energii wydaje 5 energii i zyskuje 12 monet oraz 9 XP. Gdy zabraknie energii, gra pokazuje udział bez wypłaty. Misja pokoju liczy jednego pokonanego przeciwnika. Powiązane urządzenia jednej postaci dzielą saldo.

## Co się dzieje po utracie połączenia

Jeśli serwer rozliczył walkę przed rozłączeniem, gra może ponownie pokazać ostatni niepotwierdzony wynik przy automatycznym powrocie z tego urządzenia do pokoju. Powtórzenie komunikatu nie zmienia salda. Serwer przechowuje komunikat w pamięci do 5 minut, do nadejścia kolejnego wyniku lub wcześniejszego usunięcia przy pełnym buforze. Restart serwera usuwa oczekujące komunikaty. Przerwanie połączenia przed decydującym ciosem może pozbawić gracza asysty.

## Próby techniczne

- `python -u duo-browser-test.py` uruchamia lokalny serwer i dwa dotykowe widoki Chromium. Test gubi saldo i komunikat o asyście, następnie pierwsze potwierdzenie odbioru. Po dwóch powrotach sprawdza ekran, licznik misji i zapisane profile obu osób. Wymaga Playwright i Chromium. Zmienna CHROMIUM wskazuje program przeglądarki.
- `node combat-rewards-test.mjs` sprawdza m.in. brak energii, osobne potwierdzenia oraz porażkę jednej osoby podczas kolejnego starcia.
- `node journey-test.mjs` sprawdza bilans wyprawy przy powtórzeniu informacji o walce, dodatkowej nagrodzie i zmianach na drugim urządzeniu.

Przed testami zamkniętymi powtórz próbę na dwóch fizycznych telefonach. Sprawdź widoczność obu komunikatów w pionie i poziomie oraz zachowanie po przełączeniu Wi-Fi na sieć komórkową.
