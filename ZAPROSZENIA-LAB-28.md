# LAB 28 · Zapraszanie znajomych

## Nowe zaproszenia przez link (LAB 94+)

1. Już w menu startowym wybierz **„👥 Zaproś znajomego · gra online”**. Jeśli grasz solo, najpierw wybierz pseudonim i utwórz **oddzielny pokój online**; Twojego świata solo nie da się udostępnić jako pokoju.
2. Po wejściu do pokoju otwórz **☰ → „👥 Zaproś znajomych do pokoju”**. Przycisk **„🔗 Zaproś znajomych · wyślij link”** otwiera systemowe udostępnianie telefonu albo kopiuje link `https://blokoria-2-0-lab.onrender.com/?room=ABC123` (przykładowy kod).
3. Zaproszona osoba wybiera **„Dołącz do pokoju”**. Gra wpisuje sześci znakowy kod z linku, a gracz podaje pseudonim i sam potwierdza dołączenie. Nie ma automatycznego wejścia bez zgody ani przekazywania sekretów postaci.
4. Pokój mieści maksymalnie **4 graczy**. Link i kod udostępniaj zaufanym osobom. Nie wstawiaj publicznie linku do prywatnego pokoju: nieznajomi mogą wykorzystać jego miejsca.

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
