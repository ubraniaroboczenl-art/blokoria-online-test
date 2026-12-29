# LAB 36 · Celowanie z bliska

W pokoju online włącz kompas w misji polowania. Podejdź do potwora poza bezpiecznym obozem. Gdy kompas pokaże **Namierz**, możesz użyć go na dwa sposoby.

- **Dotknij krótko**, żeby raz ustawić kamerę. Następnie możesz celować samodzielnie.
- **Przytrzymaj**, aż pokaże się **Śledzenie**. Kamera podąża za tym samym potworem. Trzymając kompas, dotknij i puść **ATAK** drugim palcem, żeby zadać cios. Na komputerze podczas przytrzymywania kompasu myszą można użyć klawisza F.

Puszczenie kompasu zatrzymuje śledzenie. Jeśli puścisz go przed drugim palcem, gra anuluje oczekujący cios. Obrót ekranu, otwarcie menu lub utrata celu też kończą śledzenie. Za pniem lub kamieniem trzeba ponownie podejść i namierzyć przeciwnika. Kamera nie wybiera kolejnego potwora po śmierci pierwszego. Śledzenie nie obejmuje innych graczy.

Pasek zdrowia potwora znajduje się z boku, również przy wyłączonym kompasie. W walce pozostaje miejsce na celownik. Samo celowanie nie zużywa energii. Serwer nadal sprawdza ciosy, odległość i przeszkody.

## Jak sprawdzić

[Test celowania](aim-test.mjs) obejmuje ruch, wolniejszą klatkę, puszczenie przycisku, przerwanie gestu i zmianę celu. [Test dotykowy w Chromium](focus-browser-test.py) używa lokalnej sceny, sprawdza odstępy na ekranie, przeszkodę, obrót i obie kolejności puszczenia przycisków. [Test wyprawy](first-trip-browser-test.py) z opcją `--lag` sprawdza pojedyncze namierzenie, walkę i powrót z opóźnionym połączeniem.

Na fizycznym telefonie warto sprawdzić wygodę dotyku dwoma kciukami oraz reakcję przy niskiej liczbie klatek i w sieci komórkowej. Krótkie dotknięcie i ręczne celowanie pozostają dostępne.
