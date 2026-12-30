# BLOKORIA · przygotowanie Microsoft Store (Windows 10/11)

## Stan

Źródłem aplikacji jest działająca PWA: https://blokoria-2-0-lab.onrender.com/.
Manifest zawiera nazwę **BLOKORIA – Odkrywcy Krain**, ikonę, kategorię Games i tryb standalone.
Test lokalny przed pakowaniem: `node release/windows/check-pwa.cjs`.

**Na tym etapie nie istnieje jeszcze końcowy plik MSIX podpisany dla Microsoft Store.**
Nie można go poprawnie wygenerować bez rzeczywistych danych konkretnej
rezerwacji produktu w Microsoft Partner Center. Nie należy zgadywać Publisher ID.

## Generowanie docelowego MSIX

1. Zarejestruj konto Windows Developer i utwórz **New product → MSIX or PWA app**,
   zarezerwuj nazwę BLOKORIA: https://partner.microsoft.com/dashboard.
2. W zakładce **Product identity** odczytaj **Package ID**, **Publisher ID**
   i **Publisher display name**. Te dane nie są tajnymi kluczami, lecz muszą
   być identyczne z wartościami z konta.
3. Na https://www.pwabuilder.com/ wpisz **produkcyjny** adres HTTPS aplikacji
   (nie testowy adres LAB, jeśli docelowy hosting będzie inny).
4. Przejdź do **Package for Stores → Windows → Generate Package**.
   Wpisz dokładnie trzy parametry z Partner Center. Pobierz ZIP.
5. Otwórz ZIP, sprawdź nazwę i Publisher w manifeście MSIX.
   Prześlij wygenerowany `.msixbundle` (oraz `.classic.appxbundle`, jeśli
   został utworzony) do karty produktu w Partner Center i uruchom certyfikację.
6. Microsoft Store ponownie podpisuje pakiet MSIX po certyfikacji.
   **Nie kupuj certyfikatu do samej publikacji w Microsoft Store.**
   Samodzielne udostępnianie MSIX poza sklepem to odrębna ścieżka,
   która może wymagać zaufanego certyfikatu wydawcy.

Przed zgłoszeniem sprawdź zachowanie PWA offline, logowanie i
wznowienie pokojów, prywatność, klasyfikację wiekową oraz stabilny adres
strony. Nie publikuj jako gotowej aplikacji wersji testowej oznaczonej LAB.

Źródła Microsoft:
- https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/microsoft-store
- https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements
