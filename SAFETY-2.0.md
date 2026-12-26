# Ochrona graczy w BLOKORII LAB

Wydanie 7 na Androida i aktualna strona WWW z serwerem PostgreSQL. Starsze klienty nie mają panelu. Tryb solo nie wysyła zgłoszeń.

## Dla gracza

1. Przed wejściem przeczytaj „Zasady gry online”. Wybierz pseudonim bez danych osobowych. Serwer zastępuje niektóre wulgarne nazwy, dane kontaktowe i nazwy sugerujące funkcję moderatora słowem „Odkrywca”. Filtr może się pomylić.
2. W pokoju otwórz menu, przycisk z kodem pokoju, a potem „Bezpieczeństwo i zgłoszenia”. Jeśli czujesz się zagrożony, możesz od razu opuścić pokój i wrócić do gry solo. Powiedz o tym zaufanej osobie dorosłej.
3. Przy widocznej postaci wybierz „Zgłoś”, wskaż powód i potwierdź. Nie dołączasz prywatnych wiadomości, zdjęć ani danych kontaktowych. Zgłoszenie nie nakłada kary. Aby zgłosić i zablokować osobę, najpierw ją zgłoś.
4. Przy budowli wyceluj w konkretny blok z bliska, otwórz panel i wybierz „Zgłoś budowlę”. Zgłaszasz miejsce. Serwer sprawdza adres bloku, materiał i odległość. Autor pojedynczego bloku nie musi odpowiadać za całą budowlę. Wskazanie naturalnego bloku pozwala zgłosić miejsce, także po usunięciu konta budowniczego.
5. „Zablokuj” ukrywa obie postacie przed sobą, również na radarze i mapie. Zatrzymuje wzajemne pojedynki, prezenty, teleportację i dodawanie uprawnień do działek. Dotychczasowe uprawnienia są zawieszone między tymi postaciami. Możesz je cofnąć osobno. Blokada nie usuwa nikogo z pokoju. Teren, zmiany świata, misja, liczba uczestników i limit czterech osób pozostają wspólne.
6. Blokada działa między tymi samymi postaciami we wszystkich pokojach i na połączonych urządzeniach. Nowa postać to inna tożsamość. W „Moje blokady” możesz odblokować osobę nawet po jej wyjściu. Cudza blokada pozostaje w mocy.

## Dla operatora LAB

Do czasu wyznaczenia osoby nadzorującej kolejkę zgłoszenia mogą czekać bez odpowiedzi. Nie ma wysyłki do zewnętrznych usług. Przed zaproszeniem testerów wyznacz dyżury, procedurę pilnych interwencji i kontakt do odwołań. Identyfikator sprawy, kod pokoju i wyniki poleceń traktuj jako prywatne. Nie publikuj ich na GitHubie.

W zaufanym środowisku operatora z dostępem do właściwej bazy LAB przez zmienną BLOKORIA_DATABASE_URL i zainstalowaną zależnością pg użyj poleceń z katalogu gry. Sprawdź najpierw listę. Zastąp ID identyfikatorem jednej sprawy.

| Polecenie | Działanie |
|---|---|
| `node moderate.mjs list` | Pokazuje otwarte zgłoszenia i aktywne ograniczenia bez kluczy postaci |
| `node moderate.mjs dismiss ID` | Zamyka otwartą sprawę bez sankcji |
| `node moderate.mjs restrict ID` | Po weryfikacji zgłoszenia gracza ogranicza edycję, zajmowanie i udostępnianie działek, PvP i wysyłanie gwiazdek na 24 godziny. Wymusza neutralny pseudonim |
| `node moderate.mjs lift ID` | Cofa dane ograniczenie. Oddzielne decyzje nadal obowiązują. Nazwę można ponownie wybrać przy wejściu |

Serwer odczytuje decyzje przy starcie i co 30 sekund. Ograniczony gracz może nadal usunąć postać i korzystać z panelu. Sama liczba zgłoszeń nie dowodzi winy. Nie ograniczaj gracza bez potwierdzenia zdarzenia. W sprawie budowli sprawdź wskazane miejsce w pokoju i uzgodnij usunięcie naruszenia z właścicielem pokoju. Polecenie restrict odmawia nałożenia sankcji za samo zgłoszenie miejsca. Brak automatycznej rozbiórki i zdalnego narzędzia usuwającego budowlę.

## Dane i ograniczenia

- Maksymalnie 100 aktywnych blokad i 10 zgłoszeń w ruchomym oknie 24 godzin na postać. Takie samo zgłoszenie w tym samym pokoju nie jest w tym czasie ponownie przyjmowane.
- Tabele blokoria_blocks i blokoria_reports są osobne od zapisu świata. Serwer przechowuje identyfikatory postaci, pseudonim przy blokadzie, a przy zgłoszeniu pokój, czas, kategorię, pseudonim lub współrzędne i materiał oraz stan decyzji. Przy starcie i co godzinę usuwa zgłoszenia starsze niż 30 dni bez aktywnego ograniczenia. Usunięcie powiązanej postaci usuwa też wpisy w tej samej transakcji. Limity i retencja to ustawienia próbne LAB.
- Przyjęto jeden aktywny serwer. Archiwa gry v3 i v4 nie zawierają tych tabel. Po odtworzeniu z takiego archiwum blokady i sprawy nie wrócą. Przed udostępnieniem gry po awarii trzeba zweryfikować stan ochrony i poinformować graczy o utraconych blokadach.
- Przed wydaniem sklepowym trzeba zweryfikować zasady i akceptację także dla starych klientów, obsługę nadużyć i odwołań, wiek odbiorców, wymogi ochrony dzieci i opis danych. To narzędzia LAB, bez gwarancji wykrycia każdej niedozwolonej treści.
- Test `node safety-test.mjs` wymaga BLOKORIA_TEST_POSTGRES_URL do lokalnego klastra z prawem utworzenia osobnej bazy testowej. Nie podawaj połączenia z bazą publicznej gry.
