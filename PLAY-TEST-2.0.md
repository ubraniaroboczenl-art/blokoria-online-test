# BLOKORIA LAB • przygotowanie zamkniętego testu Androida

Wersja 2.0-lab.11, pakiet `pl.blokoria.lab`. Materiał roboczy. Nie wysłano wydania do Google Play. Status konta w Play Console nie został ustalony.

## Przed zaproszeniem testerów

| Obszar | Co działa w LAB | Co trzeba sprawdzić przed wysłaniem |
|---|---|---|
| Informacje o danych | [Strona LAB](https://blokoria-2-0-lab.onrender.com/prywatnosc.html) i ten sam tekst w aplikacji bez internetu | Uzupełnić dane administratora i kanał kontaktu, podstawy i odbiorców przetwarzania, terminy i wyjątki. Zweryfikować pełną politykę i udostępnić ją w aplikacji oraz pod publicznym adresem HTTPS bez logowania, ograniczeń regionalnych i możliwości edycji. Nie podawać tymczasowego opisu jako gotowej polityki. |
| Usuwanie | Menu pokoju i [formularz z kluczem](https://blokoria-2-0-lab.onrender.com/usun-postac.html). Formularz działa bez instalowania gry. | Sprawdzić przejście do przeglądarki na telefonie, obsługę utraty klucza i dostępu, wnioski do dostawców, logi oraz retencję kopii. Nie żądać sekretów przez e-mail. |
| Bezpieczeństwo danych | Gra solo jest lokalna. Postać online ma trwały identyfikator, łączy urządzenia i przechowuje postępy. | Uwzględnić funkcje konta i usuwania mimo braku klasycznej rejestracji. Sprawdzić formularz dla wszystkich aktywnych wersji. Obejmuje on także test zamknięty. |
| Treści graczy | Pseudonimy i budowle w pokojach dla maksymalnie czterech osób | Sprawdzić zasady, blokadę w obie strony i zgłoszenia z menu „Bezpieczeństwo i zgłoszenia”. Wyznaczyć opiekuna kolejki. Na postaciach testowych w izolowanej bazie sprawdzić „Zgłoś i zablokuj”, powrót ze starszego klienta i automatyczne odświeżanie wyniku odwołania. W publicznym pokoju próbne zgłoszenie anulować przed wysyłką. Na osobnej bazie sprawdzić odwołania, cofnięcie decyzji oraz ochronę nowych bloków przy próbie odtworzenia. Uwzględnić zgłoszenia, blokady i retencję w deklaracjach. Zweryfikować wymagania dla tego modelu rozgrywki. Brak czatu nie eliminuje tych ryzyk. |
| Wiek, treść, dostęp | Wirtualna walka, własne budowle, brak reklam i płatności za pieniądze | Określić grupę docelową zgodnie z rzeczywistym projektem. Wypełnić ocenę treści, deklaracje reklam, odbiorców i dostępu dla recenzenta. Gdy grupa obejmuje dzieci, uwzględnić zasady Families i ochronę danych dzieci. |
| Wydanie | APK do prób lokalnych, osobno podpisany AAB do Play Console | Potwierdzić identyfikator, uprawnienia konta, certyfikat przesyłania, kopię klucza i Play App Signing. Sprawdzić urządzenia fizyczne oraz przejście z instalacji LAB. Nie zakładać zgodności podpisu instalacji ze sklepu z APK. |
| Ciągłość gry | Przetestowano automatyczne kopie na danych próbnych | Wybrać bezpieczny magazyn, monitorowanie i zasady retencji. Odtworzenie starszego świata cofa postępy. Rejestr v4 i harmonogramy nie działają na publicznych danych. |

## Zasada 12 osób i 14 dni

Dla osobistych kont deweloperskich utworzonych po 13 listopada 2023 r. Google wymaga co najmniej 12 testerów uczestniczących bez przerwy przez co najmniej 14 dni w teście zamkniętym. Potwierdź wymóg w Play Console. Właściciel może zaprosić kilka dodatkowych osób na wypadek rezygnacji. Osoba, która opuści test i ponownie dołączy, liczy ciągłość od nowa. Pobranie APK, test wewnętrzny i testy automatyczne nie rozpoczynają tego okresu. Nie trzeba grać przez całą dobę.

Przed testem zamkniętym sprawdź na telefonie i tablecie aktualizację LAB 10 do LAB 11 z tego samego źródła. Użyj świata testowego. Wytwórz deski, pobierz zapis i zapisz stan monet oraz XP. Zainstaluj aktualizację bez odinstalowywania. W trybie samolotowym porównaj świat i ekwipunek. Sprawdź „Zapisy solo i kopia”, przywrócenie, powrót do poprzedniego stanu i import z pliku. Online zmień sieć w pokoju i sprawdź postać po powrocie. Przerwij próbę w razie konfliktu podpisów.

Po przygotowaniu aplikacji i kanału pomocy udostępnij test w Play Console. Dzień 1 licz od osiągnięcia wymaganego składu uczestników. Miarodajny jest status w konsoli. Po spełnieniu wymagań można złożyć wniosek o dostęp do produkcji. Przygotuj rzeczywiste informacje o rekrutacji, aktywności, odbiorcach, korzyściach dla graczy, opiniach, wprowadzonych poprawkach i ryzykach. Publikacja nie następuje automatycznie.

## Propozycja scenariuszy

| Dni | Zadania | Co zanotować |
|---|---|---|
| 1–2 | Instalacja z testu zamkniętego, uruchomienie solo w trybie samolotowym, sprawdzenie sekcji o danych | Model telefonu, wersja systemu, czytelność, czas startu |
| 3–4 | Budowa i zapis, zamknięcie aplikacji, powrót, eksport i wczytanie kopii własnego świata próbnego | Czy wróciły budowle, przedmioty i stan gry |
| 5–6 | Zaufana grupa 2–4 osób, działka, prawa współpracownika i ich cofnięcie | Czy gracz bez zgody może zmieniać budowle |
| 7–8 | Wyprawa, celowanie między dwoma potworami, pojedynek z drugą osobą, ulepszenie broni | Czy cel i zasięg są czytelne, ciosy zgodne z kierunkiem patrzenia, a koszty energii i monet zrozumiałe |
| 9–10 | Zmiana sieci, powrót z tła, obrót ekranu, słabszy telefon | Czy druga postać porusza się płynnie poza areną i zatrzymuje się po utracie sieci. Czas oczekiwania, stan profilu, nieudane lub powtórzone akcje |
| 11–12 | Przeniesienie własnej testowej postaci. Otwórz formularz usuwania i wróć bez potwierdzania | Łatwość odnalezienia obu dróg, brak utraty danych i wycieku sekretów |
| 13–14 | Sprawdzenie poprawek i podsumowanie doświadczeń | Co warto zachować, co utrudniało grę, co blokuje wydanie |

Usuwanie do końca sprawdza opiekun wyłącznie na przeznaczonej do tego postaci próbnej. Nie sprawdzaj usuwania na głównym profilu. Do zgłoszenia wystarczą wersja gry i systemu, opis kroków, spodziewany i rzeczywisty wynik oraz możliwość powtórzenia. Wytnij z obrazów dane osobowe, pseudonimy i kody. Nie dołączaj kluczy, tokenów ani plików zapisu.

## Źródła Google Play

- [Warunki testów nowych kont osobistych](https://support.google.com/googleplay/android-developer/answer/14151465?hl=pl)
- [Dane użytkownika i polityka prywatności](https://support.google.com/googleplay/android-developer/answer/10144311?hl=pl)
- [Bezpieczeństwo danych](https://support.google.com/googleplay/android-developer/answer/10787469?hl=pl)
- [Usuwanie kont](https://support.google.com/googleplay/android-developer/answer/13327111?hl=pl)
- [Treści tworzone przez użytkowników](https://support.google.com/googleplay/android-developer/answer/9876937?hl=pl)
- [Zasady dla rodzin](https://support.google.com/googleplay/android-developer/answer/9893335?hl=pl)
- [Dostęp do aplikacji podczas przeglądu](https://support.google.com/googleplay/android-developer/answer/9859455?hl=pl)
