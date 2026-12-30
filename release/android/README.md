# BLOKORIA · przygotowanie podpisanego AAB do Google Play

## Co jest przygotowane

Skrypt `release/android/build-play-candidate.sh` korzysta z istniejącego
`android-lab/bundle.sh`, sprawdza **SHA-256 certyfikatu uploadu** i
produkuje `release/out/BLOKORIA-Play-upload.aab` oraz sumę SHA-256.
`google-play-release.yml` uruchamia ten proces ręcznie na GitHub Actions.

**Klucz wydawcy nie jest generowany automatycznie w CI.** Jednorazowe klucze
z workflow Android LAB pozostają wyłącznie do testów i nie nadają się jako
trwały klucz aktualizacji.

## Podpis ostateczny

1. W Konsoli Play potwierdź dokładny **Package name** (może różnić się od
   obecnego `pl.blokoria.lab`), najwyższy versionCode i certyfikat przesyłania.
   Po pierwszej publikacji nie zmieniaj identyfikatora aplikacji.
2. Jeżeli klucz uploadu już istnieje, **wykorzystaj ten sam**. Nie zastępuj go.
   Jeśli klucz nigdy nie istniał, można utworzyć go *raz* na własnym zaufanym
   komputerze skryptem `android-lab/init-upload.sh`; zachowaj zaszyfrowaną
   kopię prywatnego `upload.p12` i hasła poza GitHubem i poza czatem.
3. W repozytorium GitHub → **Settings → Secrets and variables → Actions**
   dodaj zabezpieczone sekrety:
   - `BLOKORIA_ANDROID_UPLOAD_KEYSTORE_B64`: treść istniejącego P12 jako base64,
   - `BLOKORIA_ANDROID_UPLOAD_PASSWORD`: hasło P12,
   - `BLOKORIA_ANDROID_UPLOAD_CERT_SHA256`: oczekiwany skrót certyfikatu z Play Console.
   Nigdy nie pokazuj publicznie pierwszych dwóch danych.
4. W GitHub Actions uruchom ręcznie workflow **BLOKORIA Google Play signed candidate**.
   Wprowadź prawdziwy identyfikator pakietu, nowy versionCode i versionName.
   Wpisz tekst potwierdzenia `CONFIRMED_PLAY_ID_AND_CERTIFICATE`.
5. Pobierz *wyłącznie* wynik `BLOKORIA-Play-signed-candidate`: podpisany AAB,
   sumę kontrolną i **publiczny** certyfikat. Prywatne klucze nie są dołączane.
6. Dopiero po weryfikacji konta Google, deklaracjach treści i zgodnych
   testach zamkniętych prześlij AAB do Play Console. **Workflow nie publikuje**.

Uwaga: obecna rozgrywka łączy się z serwerem LAB. Przed produkcyjnym
udostępnieniem trzeba ustalić trwały serwer, gotową moderację, prywatność
i zgodność grup wiekowych. Nie wolno nazywać prototypu wersją produkcyjną
wyłącznie dlatego, że udało się go podpisać.

Źródło: https://developer.android.com/studio/publish/app-signing
