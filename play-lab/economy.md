# Sklep i reklamy · propozycja dla BLOKORII

**LAB 49 pozostaje bez reklam, zakupów za pieniądze i zewnętrznych bibliotek reklamowych.** Monety otrzymuje się za grę. Warsztat, walka, energia i dostęp do świata pozostają niezależne od płatności.

## Pierwszy test z graczami

Sprawdź na nowych profilach, czy gracz może własnymi siłami wykonać pierwszą misję, zbudować osadę i wrócić do obozu. Porównaj stan monet przed wyprawą i po niej, korzystając z istniejącego podsumowania. Zapisuj jedynie zbiorcze wyniki bez pseudonimów. Jeśli gracz utknie bez zasobów, popraw koszt lub samouczek przed rozważaniem sklepu.

## Pomysł na późniejszy zakup

| Element | Propozycja |
| --- | --- |
| Produkt | Jednorazowy zestaw wyglądu obozu „Zorza”. Identyfikator roboczy `camp_aurora`. |
| Zawartość | Wariant namiotu i wzór sztandaru bez zmian siły postaci. |
| Cena testowa | 1,99 EUR jako hipoteza do oceny. Wyświetlana kwota i waluta mają pochodzić z Google Play. |
| Ograniczenia | Bez kupowania energii, losowych nagród, odliczania do końca oferty i płatnego ratowania postaci. Brak oferty w profilu dziecka lub przy nieznanym wieku. |

Po zatwierdzeniu projektu użyj aktualnej biblioteki Play Billing dla dóbr cyfrowych. Potwierdź status zakupu po stronie serwera przez Google Play Developer API. Dla stanu PENDING nie przyznawaj produktu. Dla PURCHASED zapisz uprawnienie tylko raz, potwierdź obsłużenie zakupu i zapewnij odtworzenie po reinstalacji. Oddziel uprawnienia od lokalnego pliku świata. Obsłuż zwroty, anulowania, zmianę profilu i utratę sieci. Nie umieszczaj sekretów w kliencie.

Testy licencyjne powinny objąć dwukrotne doręczenie tej samej transakcji, przerwę między płatnością a przyznaniem, przywrócenie na drugim urządzeniu i cofnięcie po zwrocie. Przed uruchomieniem zaktualizuj zasady prywatności, formularz danych i opis sklepu.

## Reklamy

Na start rekomendujemy brak SDK reklamowego. Jeżeli później zapadnie decyzja o pilotażu, rozważ jedynie dobrowolny film dla dorosłych w osobnym menu po zakończeniu wyprawy. Nagroda wyłącznie kosmetyczna, dostępna też w grze. Zamknięcie lub brak reklamy pozostawia gracza w tym samym menu bez kary.

Przed testem zweryfikuj kwalifikację odbiorców, wersje SDK, zasady Families, zgodę w danym regionie i deklaracje danych. Przy nieznanym wieku, braku wymaganej zgody lub wejściu dziecka nie inicjalizuj modułu. Sprawdź to na poziomie ruchu sieciowego. Pierwsze testy wykonuj wyłącznie z identyfikatorami testowymi.

[Play Billing](https://developer.android.com/google/play/billing/integrate) · [Testy płatności](https://developer.android.com/google/play/billing/test) · [Zasady reklam](https://support.google.com/googleplay/android-developer/answer/9857753?hl=pl)
