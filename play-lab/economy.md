# Sklep i reklamy · propozycja dla BLOKORII

**LAB 80 pozostaje bez reklam, zakupów za pieniądze i zewnętrznych bibliotek reklamowych.** Monety otrzymuje się za grę. Warsztat, walka, energia i dostęp do świata pozostają niezależne od płatności.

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

## Zatwierdzone zasady reklam · 30.12.2026

**W LAB 92 nadal nie wyświetlamy żadnych płatnych reklam.** Nie ma podłączonego AdMob, SDK reklam, identyfikatorów reklam ani funkcji, która za odtworzenie filmu przyznaje nagrodę. Ten dokument i moduł `rewarded-ad-policy.js` definiują zasady przyszłej integracji, nie uruchamiają reklam.

### Dozwolony format

- Jedynie **reklamy z nagrodą (rewarded)**, osobno i świadomie uruchamiane przez gracza po wyświetleniu dokładnej nagrody. Bez reklam pełnoekranowych automatycznych, banerów, autoplayera i reklam podczas ruchu, walki lub budowania.
- **Brak własnego, sztywnego limitu pięciu reklam dziennie** lub jakiegokolwiek innego sztywnego dziennego maksimum. Po każdej reklamie gracz może *sam* rozpocząć następną, jeśli sieć ma dostępną reklamę i spełniono wymagania bezpieczeństwa. Dostawca reklam może ograniczyć liczbę wyświetleń, a brak reklamy nie może prowadzić do pętli ponawiania próśb.
- Pominięcie, zamknięcie, brak dostępnej reklamy, błąd lub cofnięcie zgody **nie powodują kary**: gracz zachowuje dostęp do świata i dotychczasowe zasoby. Bez reklam nie wolno blokować misji, przygód ani podstawowych funkcji.
- Nagrody wyłącznie kosmetyczne: wygląd postaci, dekoracja obozu i efekty wizualne. **Zakazane** nagradzanie XP, monetami, energią, zdrowiem, lepszą bronią, zbroją, łupem, szybkością, siłą, zasobami zbywalnymi i jakąkolwiek przewagą w PvP. Kosmetyki nie mogą być użyte do pozyskiwania przewagi poza walką (np. przez sprzedaż za walutę).
- Jedna potwierdzona emisja = maksymalnie jedna jasno określona nagroda. Dla wdrożenia online wymagana **weryfikacja po stronie serwera**, identyfikator transakcji i odporne na duplikaty zapisy; nie wolno ufać komunikatowi z JavaScriptu „reklama obejrzana”. Nie przyznawać nagrody, gdy emisja została przerwana lub niesprawdzona.

### Dzieci i prywatność

- Przy pierwszym pilotażu wyświetlanie reklam **tylko dla zweryfikowanych dorosłych**, po spełnieniu wymagań prywatności i dostępności sieci. Wiek nieustalony, dziecko oraz tryb rodzinny: reklamy wyłączone. Lokalny PIN trybu rodzinnego **nie jest weryfikacją wieku**.
- Przed integracją dla dowolnej mieszanej grupy wiekowej przeprowadź ocenę odbiorców i spełnij wymagania Google Play Families, w tym odpowiedni neutralny ekran wieku, samocertyfikowane SDK reklam przeznaczone dla dzieci (jeśli w ogóle ads mają być dostarczane dzieciom), oraz zakaz reklam behawioralnych dla dzieci. Nie uruchamiać sieci reklamowej przed spełnieniem tych wymagań.
- Dla EOG, Wielkiej Brytanii i Szwajcarii zapewnij odpowiednią informację i zgody (np. UMP/CMP, gdy wymagane) **przed żądaniem reklam**. Możliwość zmiany decyzji, aktualna polityka prywatności, deklaracja Data Safety i oznaczenie „Contains ads” po faktycznym wdrożeniu.
- Najpierw test wyłącznie na identyfikatorach reklam testowych, bez realnych emisji i bez prób generowania przychodów testami. Nie używać autoklikania, reklam w tle ani nakłaniania do klikania sponsorowanych odnośników.

### Techniczny stan projektu

`rewarded-ad-policy.js`: `status: 'not-integrated'`, `dailyLimit: null`, reklamy domyślnie odrzucone. Testy: `node rewarded-ad-policy-test.cjs`. Objaśnienie zasad dostępne w menu startowym BLOKORII i obu wariantach sklepu; **nie ma przycisku uruchamiającego reklamę**.

Nie włączaj reklam samą zmianą flagi w module. Integracja wymaga osobnego adaptera dla każdej platformy, zatwierdzonej konfiguracji sieci reklamowej, kontroli wieku i zgody, potwierdzania nagród przez zaufany serwer oraz testów ochrony przed nadużyciami.

Oficjalne źródła:
- [Google AdMob · nagrody](https://support.google.com/admob/answer/7313578)
- [Google Play · zasady reklam](https://support.google.com/googleplay/android-developer/answer/9857753)
- [Google Play · Families](https://support.google.com/googleplay/android-developer/answer/9893335)
- [Google AdMob · zgody EOG](https://developers.google.com/admob/android/privacy)
- [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
