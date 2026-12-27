# Dźwięki gry w BLOKORII LAB 31

Otwórz **☰ → Dźwięki gry**. Ustaw głośność suwakiem i dotknij kafelka, aby posłuchać efektu. Wybierz **Wróć do gry**. Pierwsze uruchomienie ustawia głośność na 55%. Przycisk **Wycisz** zapamiętuje poprzedni poziom. Gdy suwak jest na zerze, **Włącz dźwięk** przywraca 55%.

| Efekt | Kiedy go usłyszysz |
| --- | --- |
| Kopanie | Po usunięciu bloku |
| Budowanie | Po postawieniu bloku |
| Surowiec | Po zebraniu materiału lub skarbu |
| Serce BLOKORII | Przy otwarciu Serca w pokoju online i po zakończeniu treningu na Wyspie Iskry |

Dźwięki działają w grze solo bez połączenia z internetem po załadowaniu plików. W pokoju online własne kopanie i budowanie słychać po potwierdzeniu przez serwer. Działania innych graczy oraz odrzucone zmiany bloków są ciche. Przy pełnym ekwipunku sygnał zdobycia surowca nie zabrzmi, jeśli liczba przedmiotów nie wzrosła.

Gra zapisuje ustawienia na urządzeniu osobno w przeglądarce i aplikacji. Po przejściu w tło zatrzymuje odtwarzanie. Jeśli po powrocie urządzenie blokuje dźwięk, dotknij przycisku w grze. W razie problemu sprawdź głośność multimediów na telefonie.

## Kontrola przed wydaniem

Cztery oryginalne efekty wygenerowano narzędziem Sound, przycięto i wyrównano poziomy. Plik sound-bank.js zawiera próbki mono PCM16 24 kHz. Gra korzysta z Web Audio i nie wymaga mikrofonu.

[Test w Chromium](sound-browser-test.py) sprawdza próbki w grze, wyciszenie, powrót z tła, trening, budowanie i sygnały z lokalnego serwera. Na telefonach porównaj słyszalność kopania i Serca przy tej samej głośności. Sprawdź głośnik, słuchawki i przerwanie efektu przy zablokowaniu ekranu.
