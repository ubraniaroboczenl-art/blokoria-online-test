# BLOKORIA 2.0 LAB — działki i współbudowniczowie

Data: 26.12.2026 • Wyłącznie wersja testowa 2.0 LAB, nie stabilna 1.5.

## Jak zająć działkę na komputerze lub telefonie

1. Wejdź do **GRAJ ONLINE** i utwórz pokój lub dołącz do pokoju po kodzie.
2. Przejdź do miejsca z dala od obozu startowego i areny PvP. Na początek najłatwiej użyć w menu **⚔️ Przygody 2.0 → 🌀 Las** albo **Pustynia**.
3. Otwórz **🏡 Działki i budowanie** z menu gry online (albo **⚔️ Przygody 2.0 → 🏡 Działki i współbudowniczowie**).
4. Wybierz **ZAJMIJ DZIAŁKĘ W TYM MIEJSCU**. Serwer wyznaczy działkę obejmującą miejsce, w którym stoisz.
5. Możesz teraz budować na swojej działce. Właściciel pokoju zachowuje uprawnienia porządkowe.

Działka ma rozmiar **8 × 8 bloków**. Na osobę przypadają najwyżej **2 działki w pokoju**. Obóz startowy i arena PvP pozostają wspólne. Jeśli widzisz odmowę, przejdź w inne miejsce: działka może być już zajęta, należeć do obszaru wspólnego albo zawierać cudze budowle.

## Jak zaprosić znajomego

1. Znajomy musi być jednocześnie online w **tym samym pokoju**.
2. Otwórz menu **🏡 Działki**.
3. Pod swoją działką wybierz **➕ nazwę znajomego**.
4. Od tej chwili znajomy ma prawo **stawiać i usuwać bloki w obrębie tej działki**, również bloki współbudowniczych.
5. Aby cofnąć dostęp, kliknij **Cofnij** obok nazwy współbudowniczego. Zmiana działa od razu.

Maksymalnie **3 współbudowniczych na działkę**. Do zarządzania współbudowniczymi używamy rozpoznanego przez serwer gracza z pokoju, a nie wpisywanego ręcznie hasła lub nazwy użytkownika.

## Jak zwolnić działkę

W menu swojej działki kliknij **Zwolnij działkę** i potwierdź. Po zwolnieniu obszar znów jest wspólny, ale **już postawione bloki nie tracą swojej wcześniejszej ochrony właścicielskiej**. Działkę z cudzymi, nadal stojącymi budowlami nie będzie można przejąć.

## Co się zapisuje

- Właściciel działki, jej położenie oraz lista współbudowniczych są zapisywane w PostgreSQL razem z pokojem.
- Po restarcie i ponownym wejściu do **tego samego pokoju** prawa są odtwarzane, jeśli gracz korzysta z tego samego identyfikatora przeglądarki.
- Kopanie, budowanie, monety, XP i materiały nadal są zatwierdzane przez serwer.
- Jeśli przeglądarka usunie lokalny identyfikator gościa, odzyskanie praw może być niemożliwe. To **jeszcze nie jest** pełen system kont.
- Wcześniejsze budowle bez przypisanego budowniczego nie mogą być uczciwie przypisane wstecz.
- W przyszłości: konta niezależne od urządzenia, pełna ochrona działek, rejestr działań, kontrola limitów i polityka kopii zapasowych.

## Testy

- `node plot-claims-test.mjs`: reguły terenów, zabezpieczenie obozu i areny, prawa właściciela, nadanie i odebranie uprawnień, brak ujawniania identyfikatorów.
- `node postgres-persistence-test.mjs` w GitHub Actions: próby przejęcia działek z cudzą budowlą, odmowa budowania bez uprawnień, wspólne budowanie, cofnięcie dostępu, odzyskanie praw po restarcie PostgreSQL.
- `node four-player-test.mjs`: zachowanie współpracy i PvP dla czterech graczy.
- `node live-persistence-test.mjs verify 72DE0A`: regresja publicznego Render i zapisu świata.

Działki działają wyłącznie w gałęzi `feature/blokoria-2.0-lab`. Stabilna `main` / `backup/blokoria-1.5-stable` pozostaje bez zmian.
