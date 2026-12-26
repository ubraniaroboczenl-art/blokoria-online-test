# Strażnicy obozu w BLOKORII 2.0 LAB 24

## Jak zdobyć premię

Grajcie w jednym pokoju przynajmniej dwiema różnymi postaciami. Wybierzcie **Misja**. Wspólnie zbierzcie 8 surowców, postawcie 6 bloków i pokonajcie potwora. Każda osoba powinna wziąć udział w przynajmniej jednym zadaniu. Asysta przy walce też się liczy.

**40 monet i 25 XP** za udział można dostać raz na postać we wszystkich pokojach. Samo oglądanie walki nie wystarcza. Gra uwzględnia limit monet i XP. Jeśli postać osiąga limit, podsumowanie podaje faktyczny przyrost.

## Gdy walka kończy misję

Przy wystarczającej energii, bez innych premii i przed osiągnięciem limitu, każdy uprawniony uczestnik otrzymuje następujące nagrody.

| Źródło | Monety | XP | Zużyta energia |
| --- | ---: | ---: | ---: |
| Goblin | 12 | 9 | 5 |
| Strażnicy obozu | 40 | 25 | 0 |
| Razem | 52 | 34 | 5 |

Wybierz **Menu → Podsumowanie wyprawy**. Wiersz **W tym Strażnicy obozu** pokazuje część sumy. W oknie misji można też sprawdzić, czy postać odebrała już premię.

## Powrót do gry

- Serwer rozlicza misję i walkę osobno. Po automatycznym powrocie do tego samego pokoju na tym samym urządzeniu gra może odtworzyć brakujące powiadomienia. Kolejny odbiór wiadomości nie zwiększa salda.
- Informacja o niepotwierdzonej premii pozostaje w pamięci serwera do 5 minut. Restart, ręczne dołączenie lub pełny bufor mogą ją usunąć. Wtedy zmiana salda może pojawić się jako synchronizacja. Zapis przyznanej premii pozostaje w profilu.
- Jeśli wcześniej pomagałeś i straciłeś połączenie przed zakończeniem misji, wróć do pokoju po zwycięstwie drużyny. Gra sprawdzi prawo do premii. Za samo trafienie przed rozłączeniem nie przysługuje automatycznie nagroda za walkę.
- Drugie urządzenie połączone z postacią widzi wspólne saldo. W innym pokoju nie dopisuje sobie wyniku tej wyprawy.

## Sprawdzenie wydania

- `python -u duo-browser-test.py --guardians` uruchamia lokalny pokój testowy z dwoma wykonanymi zadaniami i dwie dotykowe sesje Chromium. Po walce pierwsza sesja traci odpowiedź, a po powrocie także oba potwierdzenia odbioru. Test porównuje podsumowania z zapisanymi profilami po drugim powrocie. Wymaga Playwright i Chromium.
- `node journey-test.mjs` i `node team-mission-test.mjs` sprawdzają m.in. częściowy odbiór, zmianę salda na innym urządzeniu, limity i spóźnione odebranie premii.
- `postgres-persistence-test.mjs` korzysta wyłącznie z jednorazowej bazy testowej. Sprawdza naliczenie po powrocie, powiązane urządzenie, obserwatora oraz ponowne wejście po restarcie.
- Na dwóch fizycznych telefonach pozostaje sprawdzić czytelność wyniku w pionie i poziomie oraz przełączenie Wi-Fi na sieć komórkową przy końcu misji.
