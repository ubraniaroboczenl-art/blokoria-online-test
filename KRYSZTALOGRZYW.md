# Kryształogrzyw · BLOKORIA 2.0 LAB 13

W pokoju online wybierz **Przygody → Serce BLOKORII**. Po [obronie obozu](SERCE-BLOKORII.md) skorzystaj z portalu do Kryształowej Doliny. Portal pozostaje otwarty dla całego pokoju.

## Jak zdobyć koronę

1. Spójrz na turkusową grzywę. Kryształogrzyw czeka, aż zdecydujesz się rozpocząć próbę. Podejdź do niego i użyj **ATAK**. Ulepszony miecz skraca walkę.
2. Po trzech trafieniach grzywa zmienia kolor na pomarańczowy. Zamiast dalej atakować, dotknij **Zatrzymaj ryk**. Masz pięć sekund. Wystarczy jedna osoba w zasięgu, zwrócona w kierunku Kryształogrzywa.
3. Przegapiony ryk przywraca mu dwa z dziewięciu punktów życia. Gracze mogą od razu spróbować ponownie. Gdy życie spadnie do zera, złota korona oznacza, że Kryształogrzyw zostaje strażnikiem pokoju.

Próba nie zużywa energii i nie zabiera monet. Nie daje monet, XP ani zaliczenia polowania. Od LAB 14 możliwy jest [automatyczny powrót do próby](WYPRAWA-LAB-14.md) w ciągu 90 sekund od rozłączenia ostatniej osoby. Korona zostaje w danym pokoju po zapisie. W starszej aplikacji można nadal korzystać z wcześniej dostępnych funkcji. Do zobaczenia strażnika potrzebna jest wersja 13 lub nowsza.

## Sprawdzenie na serwerze testowym

- `node mane-test.mjs` sprawdza m.in. cztery miejsca przybycia, ścianę na drodze, spóźnioną osłonę i jednokrotne leczenie.
- `node heart-room-test.mjs` tworzy osobne pokoje. Dwie osoby otwierają portal, walczą i używają tarczy. Po restarcie sprawdzane są korona i dostęp starszej wersji. Domyślnie test zapisuje pliki tymczasowe. Opcjonalna zmienna `BLOKORIA_TEST_POSTGRES_URL` służy wyłącznie do lokalnego klastra testowego.
- Przy próbie na telefonach sprawdzić, czy przycisk tarczy jest widoczny i reaguje na dotknięcie w pionie i poziomie. Sprawdzić również ponowne wejście po utracie sieci.

Serwer sprawdza trafienie, przeszkody, zasięg, kierunek i czas ryku. Do zapisu pokoju trafia informacja o zdobyciu korony. Czas ryku, lista walczących i częściowe obrażenia pozostają tylko w pamięci gry.
