# BLOKORIA LAB na Androidzie

Pierwszy pakiet testowy ma identyfikator `pl.blokoria.lab`. Działa od Androida 8 z aktualnym Android System WebView i obsługą WebGL. Ikona i świat 3D są dołączone do aplikacji. Po aktualizacji klienta gry trzeba zbudować i zainstalować kolejną wersję APK. Serwer online działa na Render.

## Pierwsze uruchomienie

1. Otwórz otrzymany plik APK na telefonie i wybierz **Zainstaluj**. Korzystaj wyłącznie z zaufanego pliku. Ewentualną zgodę na instalacje z tego źródła możesz potem wyłączyć. Nie wyłączaj Play Protect.
2. Bez internetu wybierz **Rozpocznij przygodę**. Przycisk Wstecz otwiera menu, a z menu głównego przenosi grę do tła. Przed przerwą online wróć do obozu i zapisz kod pokoju. Świat działa dalej podczas Twojej nieobecności.
3. **Masz już postać online?** Zanim po raz pierwszy utworzysz pokój lub wejdziesz do niego w aplikacji, w przeglądarce wejdź do swojego pokoju i wybierz **Przenieś postać na inne urządzenie**. W aplikacji wejdź w **Graj online**, przewiń do sekcji **Masz kod ze starego telefonu?**, wpisz jednorazowy kod i połącz urządzenie. Wyjdź z pokoju w przeglądarce. Teraz możesz wejść w aplikacji kodem pokoju. [Instrukcja przenoszenia](../ACCOUNT-BACKUP-2.0.md).
4. Przeglądarka i aplikacja mają osobne zapisy solo. Użyj **Pobierz zapis** i **Wczytaj zapis**, żeby przenieść plik. Przed odinstalowaniem zabezpiecz zapis solo, klucz ratunkowy postaci online i kod pokoju.

## Budowanie wersji testowej

Na Linuksie potrzebujesz JDK 21, Pythona 3, narzędzia zip oraz Android SDK z platformą 36 i Build Tools 36.0.0. Ustaw ANDROID_HOME na katalog SDK. W katalogu głównym repozytorium wykonaj `bash android-lab/build.sh`. Wynik znajduje się w `android-lab/out/BLOKORIA-2.0-LAB.apk`. Skrypt weryfikuje podpis i wyrównanie pakietu.

Do aktualizacji na telefonie zachowaj prywatny katalog klucza testowego (domyślnie `~/.blokoria-android-lab`, można ustawić BLOKORIA_TEST_KEYS poza repozytorium). Nigdy nie publikuj jego zawartości. GitHub buduje własne pakiety jednorazowym kluczem runnera. Tylko emulator instaluje dodatkowy pakiet testowy. Pliki APK i klucze nie trafiają do repozytorium.

Automatyzacja w [GitHub Actions](../.github/workflows/android-lab.yml) uruchamia Androida 15, instaluje grę, wyłącza transmisję danych i Wi-Fi, otwiera świat 3D, sprawdza zapis, ponownie uruchamia aplikację, łączy się z pokojem kontrolnym LAB i sprawdza wznowienie sesji. Korzysta wyłącznie z profilu technicznego testu publicznego. Próby na fizycznych urządzeniach, podpis wydania, AAB i konfiguracja zamkniętego testu Google Play pozostają osobnymi etapami.
