# Ochrona graczy w BLOKORII LAB

Wydanie 11 na Androida i aktualna strona WWW z serwerem PostgreSQL. Wydania 1–6 nie mają panelu, wydanie 7 nie ma odwołań. W wydaniach 8–10 wynik można sprawdzić, otwierając panel ponownie. Starsze klienty dostają ogólną informację o decyzji. Zaktualizuj aplikację, aby korzystać z pełnego panelu. Blokady i ograniczenia między postaciami egzekwuje serwer we wszystkich wersjach. Tryb solo nie wysyła zgłoszeń.

## Dla gracza

1. Przed wejściem przeczytaj „Zasady gry online”. Wybierz pseudonim bez danych osobowych. Serwer zastępuje niektóre wulgarne nazwy, dane kontaktowe i nazwy sugerujące funkcję moderatora słowem „Odkrywca”. Filtr może się pomylić.
2. W pokoju otwórz menu, przycisk z kodem pokoju, a potem „Bezpieczeństwo i zgłoszenia”. Jeśli czujesz się zagrożony, możesz od razu opuścić pokój i wrócić do gry solo. Powiedz o tym zaufanej osobie dorosłej.
3. Przy widocznej postaci wybierz „Zgłoś”, wskaż powód i potwierdź. Nie dołączasz prywatnych wiadomości, zdjęć ani danych kontaktowych. Zgłoszenie nie nakłada kary. W LAB 11 możesz zaznaczyć „Zablokuj też gracza” i wybrać „Zgłoś i zablokuj”. Pole jest domyślnie puste. Obie zmiany są zapisywane razem. W razie duplikatu lub przekroczenia limitu blokadę możesz dodać osobno. Przy braku potwierdzenia najpierw sprawdź listę „Moje blokady”. Jeśli masz starszą wersję z panelem, najpierw zgłoś osobę, potem ją zablokuj.
4. Przy budowli wyceluj w konkretny blok z bliska, otwórz panel i wybierz „Zgłoś budowlę”. Zgłaszasz miejsce. Serwer sprawdza adres bloku, materiał i odległość. Autor pojedynczego bloku nie musi odpowiadać za całą budowlę. Wskazanie naturalnego bloku pozwala zgłosić miejsce, także po usunięciu konta budowniczego.
5. „Zablokuj” ukrywa obie postacie przed sobą, również na radarze i mapie. Zatrzymuje wzajemne pojedynki, prezenty, teleportację i dodawanie uprawnień do działek. Dotychczasowe uprawnienia są zawieszone między tymi postaciami. Możesz je cofnąć osobno. Blokada nie usuwa nikogo z pokoju. Teren, zmiany świata, misja, liczba uczestników i limit czterech osób pozostają wspólne.
6. Blokada działa między tymi samymi postaciami we wszystkich pokojach i na połączonych urządzeniach. Nowa postać to inna tożsamość. W „Moje blokady” możesz odblokować osobę nawet po jej wyjściu. Cudza blokada pozostaje w mocy.

### Próba zgodności wersji

Przy użyciu dwóch postaci próbnych otwórz mapę na jednym urządzeniu, a na drugim zablokuj tę postać. W LAB 11 otwarta mapa odświeży się automatycznie. W starszej wersji zamknij ją i otwórz ponownie. Sprawdź widoczność w obu kierunkach po ponownym wejściu. Po zdjęciu blokady widoczność wraca, jeżeli druga postać nie ma własnej blokady. Trzecia postać nadal widzi obie osoby.

Test `node safety-test.mjs` wymaga zmiennej BLOKORIA_TEST_POSTGRES_URL z adresem lokalnej, testowej instancji PostgreSQL. Tworzy własną tymczasową bazę, sprawdza m.in. wycofanie obu zmian po błędzie, filtrowanie identyfikatorów walczących postaci oraz prywatność wyniku odwołania. Testy zgłoszeń i decyzji wykonuj wyłącznie na danych próbnych.

## Jak poprosić o ponowne rozpatrzenie

W menu pokoju wejdź w „Bezpieczeństwo i zgłoszenia”. „Moje decyzje” pojawią się, gdy serwer przypisze decyzję do Twojej postaci. W LAB 11 serwer odświeża decyzje co około pięć sekund. Obok przycisku ochrony zobaczysz informację o ograniczeniu lub liczbę decyzji. Otwarty panel sam pokaże wynik. Powiadomienie nie przerywa wypełniania formularza. W razie przerwy w sieci wróć do pokoju i otwórz panel ponownie. Wybierz „Odwołaj się”, zaznacz powód i wyślij albo anuluj. Nie potrzebujesz adresu e-mail. Odwołanie nie wstrzymuje decyzji.

Można wysłać jedno odwołanie od każdej aktywnej 24-godzinnej sankcji oraz od usunięcia bloków do wygaśnięcia sprawy. Dane spraw przechowujemy do 30 dni od zgłoszenia z wyjątkiem trwającego ograniczenia. Potwierdzenie przyjęcia nie oznacza jeszcze rozpatrzenia. Odwołań nie stosuje się do prywatnych blokad założonych przez innych graczy.

## Dla operatora LAB

Do czasu wyznaczenia osoby nadzorującej kolejkę zgłoszenia mogą czekać bez odpowiedzi. Nie ma wysyłki do zewnętrznych usług. Przed zaproszeniem testerów wyznacz dyżury, procedurę pilnych interwencji i kontakt do odwołań. Identyfikator sprawy, kod pokoju i wyniki poleceń traktuj jako prywatne. Nie publikuj ich na GitHubie.

W zaufanym środowisku operatora z dostępem do właściwej bazy LAB przez zmienną BLOKORIA_DATABASE_URL i zainstalowaną zależnością pg użyj poleceń z katalogu gry. Sprawdź najpierw listę. Zastąp ID identyfikatorem jednej sprawy.

| Polecenie | Działanie |
|---|---|
| `node moderate.mjs list` | Pokazuje otwarte zgłoszenia i aktywne ograniczenia bez kluczy postaci |
| `node moderate.mjs dismiss ID` | Zamyka otwartą sprawę bez sankcji |
| `node moderate.mjs restrict ID` | Po weryfikacji zgłoszenia gracza ogranicza edycję, zajmowanie i udostępnianie działek, PvP i wysyłanie gwiazdek na 24 godziny. Wymusza neutralny pseudonim |
| `node moderate.mjs show ID` | Wynik konkretnej sprawy bez kluczy i identyfikatora odwołania |
| `node moderate.mjs uphold ID` | Utrzymuje decyzję po rozpatrzeniu odwołania. Nie wydłuża kary |
| `node moderate.mjs lift ID` | Cofa dane ograniczenie. Oddzielne decyzje nadal obowiązują. Nazwę można ponownie wybrać przy wejściu |

Serwer odczytuje decyzje przy starcie i co 5 sekund. Ograniczony gracz może nadal usunąć postać i korzystać z panelu. Sama liczba zgłoszeń nie dowodzi winy. Nie ograniczaj gracza bez potwierdzenia zdarzenia. W polu appeal wartość mistake oznacza pomyłkę, context brak kontekstu, a review prośbę o ponowną ocenę. Sprawdź sytuację przed decyzją. Odwołania oczekujące nie mają jeszcze wyniku w polu outcome.

## Budowle krok po kroku

1. Zweryfikuj miejsce w pokoju i potwierdź naruszenie. Zgłoszenie obejmuje blok i zapis pozycji oraz materiałów bloków tej samej postaci w promieniu dwóch pól na każdej osi. Inne osoby, teren naturalny, obiekty bez potwierdzonego właściciela i dawne zgłoszenia bez zapisu nie kwalifikują się do usunięcia.
2. Użyj `node moderate.mjs preview ID`. Prywatny podgląd pokazuje numer i, położenie oraz materiał. Numer 0 wskazuje zgłoszony blok. Nowy podgląd unieważnia poprzedni kod. Sprawdź każdy numer w grze. Nie zakładaj, że wszystkie pobliskie bloki należą do zgłoszonej budowli.
3. Po sprawdzeniu wpisz `node moderate.mjs remove ID KOD 0` dla jednego bloku. Możesz podać do 25 sprawdzonych numerów oddzielonych przecinkiem, bez spacji, zawsze z numerem 0. Użyj kodu z podglądu w ciągu 10 minut. Zaakceptowane polecenie trafia do kolejki tylko raz. Zgłoszenie miejsca nie pozwala ukarać gracza.
4. Sprawdź `node moderate.mjs show ID`. Status queued oznacza kolejkę, removed potwierdzone usunięcie, a stale nieaktualny wybór. W ostatnim przypadku nie usunięto żadnego bloku. Serwer sprawdza właściciela, materiał i oznaczenie każdego postawienia. Nie przyznaje zwrotów ani nagród. Działa również po wyjściu graczy. Stan sprawy i mapa trafiają do bazy razem.
5. Przy pomyłce lub uznaniu odwołania użyj `node moderate.mjs restore ID POTWIERDZ`. Przed wykonaniem sprawdź, czy podgląd sprawy dotyczy właściwego miejsca. Status restoring oznacza kolejkę, restored potwierdza przywrócenie. Przy konflikcie (conflict) zaplanowane przywrócenie zostaje wstrzymane bez zmian. Mogła pojawić się nowsza budowla, zmienić się właściciel działki albo gracz stoi w miejscu przywracania. Taka sprawa wymaga indywidualnej oceny operatora. Nie edytuj danych działającego pokoju bezpośrednio w bazie.

## Dane i ograniczenia

- Maksymalnie 100 aktywnych blokad i 10 zgłoszeń w ruchomym oknie 24 godzin na postać. Takie samo zgłoszenie w tym samym pokoju nie jest w tym czasie ponownie przyjmowane.
- Tabele blokoria_blocks i blokoria_reports są osobne od zapisu świata. Serwer przechowuje identyfikatory postaci, pseudonim przy blokadzie, a przy zgłoszeniu pokój, czas, kategorię, pseudonim lub dane wskazanych bloków, decyzję, powód odwołania i wynik. Przy starcie i co godzinę usuwa zgłoszenia starsze niż 30 dni bez aktywnego ograniczenia. Usunięcie powiązanej postaci usuwa też wpisy w tej samej transakcji. Limity i retencja to ustawienia próbne LAB.
- Przyjęto jeden aktywny serwer. Nowe szyfrowane eksporty v3 i v4 zawierają blokady. Pozycje są uzgadniane z aktualną bazą lub niezależnym rejestrem. Aktualne sprawy, sankcje i odwołania są odzyskiwane oddzielnie. Przed aktywacją wykonaj [kontrolę budowli w kwarantannie](MODERATION-RECOVERY-2.0.md). Po awarii starsza mapa może ponownie zawierać usunięte budowle. Sprawdź ją przed udostępnieniem.
- Przed wydaniem sklepowym trzeba zweryfikować zasady i akceptację także dla starych klientów, obsługę nadużyć i odwołań, wiek odbiorców, wymogi ochrony dzieci i opis danych. To narzędzia LAB, bez gwarancji wykrycia każdej niedozwolonej treści.
- Test `node safety-test.mjs` wymaga BLOKORIA_TEST_POSTGRES_URL do lokalnego klastra z prawem utworzenia osobnej bazy testowej. Nie podawaj połączenia z bazą publicznej gry.
