# BLOKORIA · przygotowanie App Store (iPhone / iPad)

## Stan

`ios-store/Sources/BLOKORIAApp.swift` to **kandydat aplikacji natywnej**
z ekranem startowym, bezpiecznym WebKit, natywnym udostępnianiem zaproszenia,
polityką prywatności i linkiem do usunięcia postaci.
`ios-store/project.yml` i `ios-store/prepare.sh` tworzą projekt Xcode,
a workflow `ios-store-prep.yml` buduje **niepodpisaną aplikację dla symulatora**.
Nie jest to plik `.ipa` do App Store.

**Na razie aplikacja otwiera host BLOKORIA LAB przez HTTPS.**
Wydanie publiczne wymaga przetestowania na iPhone, zatwierdzenia docelowego
hostingu i niezależnej kontroli wymogów App Review (szczególnie 4.2:
wystarczająca funkcjonalność aplikacji wobec strony internetowej).
Nie zakładaj, że sam kontener WKWebView gwarantuje akceptację.

## Dokończenie podpisu i eksportu IPA (wyłącznie na zaufanym Macu)

1. Zarejestruj członkostwo Apple Developer i utwórz identyfikator aplikacji
   dla potwierdzonego bundle ID. W repozytorium jest robocze
   `com.blokoriagames.blokoria`. Przed pierwszym wydaniem należy
   potwierdzić, czy to właściwa tożsamość w App Store Connect.
2. Zainstaluj Xcode i XcodeGen, z głównego katalogu repozytorium wykonaj:
   `bash ios-store/prepare.sh`.
3. Otwórz `ios-store/BLOKORIA.xcodeproj`. W **Signing & Capabilities** wybierz
   **Apple Developer Team** i **Automatically manage signing**. Zmień
   Bundle Identifier na dokładnie zarejestrowany w App Store Connect.
4. Przetestuj grę na fizycznym iPhone, w tym WebGL, dźwięk, obracanie
   ekranu, zapisy solo i multiplayer, uprawnienia oraz ponowne połączenie.
5. Z Xcode wybierz **Product → Archive → Distribute App → App Store Connect**.
   Xcode wytworzy podpisaną paczkę z własnym certyfikatem Apple Distribution
   i profilem provisioning, a potem przekaże ją do App Store Connect.
   **Żadnego certyfikatu, klucza .p12 ani hasła nie zapisuj w repozytorium.**
6. Wypełnij prywatność App Store, klasyfikację wiekową, informacje o grach
   online i dane kontaktowe. Dopiero po zatwierdzeniu recenzji
   rozpocznij publikację.

Źródła Apple:
- https://developer.apple.com/app-store/review/guidelines/
- https://developer.apple.com/help/account/provisioning-profiles/create-an-app-store-provisioning-profile/
