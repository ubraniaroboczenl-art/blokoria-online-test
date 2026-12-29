# LAB 28 · Zapraszanie znajomych

## Jak zaprosić znajomego

1. Wejdź do pokoju online. Otwórz menu gry i wybierz przycisk z kodem pokoju.
2. Sprawdź liczbę wolnych miejsc. W pokoju mieszczą się cztery osoby łącznie z Tobą. Wskaźnik pokazuje zajęte miejsca, także gdy blokada ukrywa gracza na liście.
3. Dotknij **Kopiuj kod** i przekaż go zaufanej osobie. Gra zapisuje w schowku tylko sześć znaków. Nie odczytuje zawartości schowka ani nie wysyła zaproszeń.
4. Jeśli urządzenie odmówi kopiowania, przytrzymaj zaznaczony kod i wybierz **Kopiuj** lub przepisz go.

Kod pokoju służy wyłącznie do wspólnej gry. Nie udostępniaj klucza ratunkowego ani kodu przenoszenia postaci.

## Jak dołączyć

Wybierz **Graj online**, podaj pseudonim, wklej kod pokoju i wybierz **Dołącz do pokoju**. Gra przyjmuje też małe litery, odstępy i myślniki. Kod ma sześć znaków z zakresu 0–9 i A–F.

| Co widzisz | Co zrobić |
| --- | --- |
| Nieprawidłowa długość lub znak | Sprawdź wpis. Gra nie wysyła niepoprawnego kodu. |
| Sprawdź kod pokoju | Wybierz **Popraw kod**. Pseudonim i kod zostaną w formularzu. |
| Pokój jest pełny | Zaczekaj, aż ktoś wyjdzie, i dotknij **Spróbuj ponownie**. Gra nie rezerwuje miejsc. |
| Brak internetu przed wysłaniem prośby | Włącz sieć. Gra czeka do 90 sekund od rozpoczęcia próby. Przycisk **Anuluj** zatrzymuje oczekiwanie. |

## Kontrola wydania

[Test w Chromium](invite-browser-test.py) korzysta z lokalnego serwera, testowego pokoju, dwóch okien gry i trzech dodatkowych połączeń. Test zastępuje schowek symulacją i sprawdza jego zawartość, odmowę kopiowania, zmianę liczby miejsc oraz powrót po poprawieniu kodu lub zwolnieniu miejsca. Polecenie w katalogu projektu to `python3 invite-browser-test.py`. Potrzebne są Node.js, zależności projektu, Python Playwright oraz Chromium.

Próba na emulatorze Androida sprawdza potwierdzenie kopiowania lub zaznaczenie kodu. Na fizycznych telefonach pozostaje sprawdzić wklejenie kodu do innej aplikacji i zachowanie menu systemowego po dłuższym przytrzymaniu.
