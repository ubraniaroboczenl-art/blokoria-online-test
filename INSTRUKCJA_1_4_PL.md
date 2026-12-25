# BLOKORIA 1.4 – test multiplayer dla Androida i iPhone'a

**Status:** przygotowany prototyp. Kod przeglądarkowy przeszedł kontrolę składni i test menu, a serwer kontrolę składni. Nie przeprowadzono jeszcze pełnego testu dwóch prawdziwych graczy na serwerze publicznym.

## Co działa po uruchomieniu serwera

- Zakładanie pokoju i zapraszanie kodem 6-znakowym.
- 2–4 osoby w pokoju; synchronizacja położenia postaci, kopania i budowania bloków przez WebSocket.
- Widoczne inne postacie jako kolorowe modele 3D.
- Zachowanie istniejącej BLOKORII 1.3: nasz test 1.4 znajduje się osobno.
- Bez tekstowego czatu i bez prawdziwych płatności.

## Ważne ograniczenia

- NIE MA jeszcze PvP, kont graczy, administracji, trwałego zapisu świata multiplayer ani pełnych zabezpieczeń anty-cheat.
- Serwer przechowuje pokoje w pamięci RAM. Po restarcie i po wyjściu wszystkich graczy wspólny świat może zniknąć.
- Po wejściu do pokoju jednoosobowy zapis zostaje zachowany lokalnie; postęp multiplayer nie jest jeszcze trwale zapisywany. Nie wyczyszczaj danych przeglądarki.
- Ta wersja to etap programistyczny do prywatnych prób, nie produkt dla dzieci ani do publikacji w sklepach.

## Instalacja na Render (bez serwera na własnym komputerze)

1. Na GitHub w repozytorium `blokoria` utwórz folder o nazwie `online`, następnie prześlij do niego zawartość tej paczki: `index.html`, `server.js`, `package.json`, `service-worker.js`, `manifest.webmanifest`, folder `icons` oraz instrukcję. Nie zastępuj głównego `index.html` wersji 1.3.
2. Otwórz `https://dashboard.render.com/` i utwórz konto.
3. Wybierz **New → Web Service**, połącz z istniejącym repozytorium GitHub `blokoria`.
4. Ustaw **Root Directory** na `online` (jeśli wgrałeś paczkę do `online`).
5. Runtime: **Node**. **Build Command:** `npm install`. **Start Command:** `npm start`.
6. Na początek wybierz bezpłatną usługę **Free** (jeśli jest dostępna na Twoim koncie). Nie wybieraj płatnego planu bez świadomej decyzji.
7. Po wdrożeniu otwórz `https://TWOJA-USLUGA.onrender.com/` w Chrome na Androidzie i Safari na iPhonie. W menu wybierz `GRAJ ONLINE`, utwórz pokój i podaj kod drugiej osobie.

**Test:** `https://TWOJA-USLUGA.onrender.com/health` powinien zwrócić `{"ok":true,"activeRooms":0,"version":"1.4"}` (liczba pokoi może być inna). Później sprawdź dwóch uczestników w tym samym pokoju.

GitHub Pages nadal udostępnia starą BLOKORIĘ 1.3. Backend Node.js **nie działa w GitHub Pages**, ponieważ jest to hosting statyczny; Render obsługuje ruch gry i WebSocket w jednym adresie.

Render Free usypia usługę po około 15 minutach bez ruchu. Ponowne połączenie może być opóźnione, a pamięć pokoi może zostać zresetowana. Wersja Free jest przeznaczona do testów, nie do pełnej premiery.

## Próba lokalna na komputerze (dla chętnych)

1. Zainstaluj Node.js LTS.
2. W terminalu PowerShell w folderze gry wpisz `npm install`, potem `npm start`.
3. Otwórz `http://localhost:10000/` na komputerze. Dwa okna przeglądarki mogą sprawdzić pokój; połączenie telefonów wymaga dostępnego adresu serwera.

## Bezpieczeństwo

Nie wprowadzaj haseł, danych osobowych ani kluczy API do publicznego repozytorium. Przed otwarciem gry dla dzieci konieczne są osobne prace związane z bezpieczeństwem, ochroną prywatności i kontrolą treści.
