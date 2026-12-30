# BLOKORIA · wydania sklepowe — stan przygotowania 30.12.2026

**UWAGA: To projekt wydania, nie gotowa publikacja.** Gry i zapisów
użytkowników nie ruszaliśmy, a żadnego prywatnego certyfikatu
nie dodaliśmy do repozytorium.

| Platforma | Przygotowano | Brakuje do podpisanej paczki sklepowej |
| --- | --- | --- |
| Google Play | Generowanie i weryfikacja AAB, ręczny workflow `google-play-release.yml`, kontrola zgodności klucza | Potwierdzony Package ID, stały upload.p12, hasło, SHA-256 certyfikatu, ukończenie weryfikacji Play Console |
| Apple App Store | SwiftUI/WebKit iOS, XcodeGen, ikona i automatyczna kompilacja symulatorowa | Apple Developer Team, finalny Bundle ID, podpis Apple Distribution i provisioning, archiwum iOS/IPA, test na fizycznym iPhone |
| Microsoft Store | PWA, manifest, grafiki, test gotowości i proces PWABuilder | Rezerwacja produktu i jego Product/Publisher ID, wygenerowany pakiet MSIX oraz certyfikacja sklepu |

## Ważne pliki

- `release/android/README.md` oraz `release/android/build-play-candidate.sh`
- `ios-store/README.md`, `ios-store/Sources/BLOKORIAApp.swift`, `ios-store/project.yml`
- `release/windows/README.md`, `release/windows/check-pwa.cjs`
- `.github/workflows/google-play-release.yml`
- `.github/workflows/ios-store-prep.yml`

## Granica publikacji

- Nigdy nie zastępuj certyfikatu uploadu bez procedury Google Play.
- Nigdy nie publikuj prywatnego `.p12`, hasła, profilu Apple ani klucza API.
- Nie oznaczaj paczki z jednorazowym podpisem CI jako wydania produkcyjnego.
- Kontynuuj testy dzieci/UGC/multiplayer, polityki prywatności i ratingi
  przed wysłaniem do recenzji sklepów.
- Przed pierwszym sklepem określ ostateczny adres usługi (teraz LAB),
  docelowe identyfikatory aplikacji oraz sposób przenoszenia zapisów.
- Weryfikuj podpisane pakiety na prawdziwych urządzeniach przed publikacją.
