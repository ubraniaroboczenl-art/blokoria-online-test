# Podsumowanie wyprawy · BLOKORIA LAB 17

W pokoju online wybierz **Menu → Podsumowanie wyprawy**. Ten sam ekran otworzysz z menu pokoju. **Wróć do gry** wznawia sterowanie, a **Wstecz** otwiera poprzednie menu. Obejrzyj wynik przed wyjściem z pokoju.

## Co pokazują liczby

- Czas aktywnej gry obejmuje poruszanie się, budowanie, walkę i obronę Serca. Zegar staje przy otwartym menu, w tle, po wykryciu przerwy w połączeniu lub po 60 sekundach bezczynności. Dotknięcie ekranu lub sterowanie wznawia pomiar. To przybliżony czas aktywności, który nie wpływa na nagrody.
- Zdobyte XP oraz monety pochodzą z potwierdzonych działań i nagród w pokoju. Pierwszy stan postaci wyznacza saldo początkowe.
- Bilans wyprawy to monety zdobyte po odjęciu wydatków na wyposażenie, leczenie i doładowania oraz faktycznych strat po porażkach. Samo otwarcie lub anulowanie oferty nic nie kosztuje.
- Zmiany wspólnego profilu z innego pokoju i nieprzypisane zmiany po utracie łączności aktualizują bieżące saldo. Różnicę w monetach pokazuje osobny wiersz **Synchronizacja**. Przy utraconym potwierdzeniu gra nie zgaduje, skąd pochodziła zmiana. Liczniki wyprawy mogą wtedy nie objąć wszystkich działań, również XP i energii.
- Zużycie energii, punkty z doładowań i pozostała energia są pokazane oddzielnie. Odnowienie o 00:00 UTC nie jest zakupem. Postać online pozostaje w świecie również podczas przeglądania menu.

Przykład z testu lokalnego. Na początku postać ma 200 monet. Wytworzenie desek daje 1 monetę i 4 XP. Doładowanie kosztuje 80 monet. Bilans wynosi −79, a saldo 121. Jeśli ta sama postać zarobi monetę w innym pokoju, saldo wzrośnie do 122. Bilans tej wyprawy pozostanie równy −79.

## Prywatność i powrót

Raport istnieje tylko w pamięci otwartej gry. Nie zawiera pseudonimu, kodu pokoju ani identyfikatora gracza. Gra nie wysyła czasu ani raportu na serwer. Serwer nadal rozlicza postać i przesyła stan profilu. Automatyczny powrót zachowuje podsumowanie. Wyjście, zmiana pokoju i przeładowanie strony zamykają je bez zapisywania historii.

## Sprawdzenie

1. Uruchom `node journey-test.mjs` dla zegara, łupu, strat, misji, zmiany dnia, zakupu i synchronizacji.
2. Uruchom `python3 journey-browser-test.py` z zainstalowanymi Playwright i Chromium. Zmienna CHROMIUM może wskazać inny plik przeglądarki. Próba korzysta z lokalnego serwera i tymczasowej postaci. Obejmuje warsztat, sklep, dwa pokoje, ponowne połączenie i nową wyprawę.
3. Na fizycznych urządzeniach sprawdź czas po wygaszeniu ekranu, działanie po powrocie z tła i czytelność wyniku przy obrocie telefonu.
