# LAB 44 · Mniej pracy przy obracaniu kamery

Gra sprawdza, które modele mogą pojawić się na ekranie, zanim obliczy kształt każdej postaci, potwora i kryształu. Zostawia zapas na ruch, broń i pupila przy krawędzi ekranu. Przy dotknięciu przycisku akcji dokładnie sprawdza modele na linii celownika. Zasady walki na serwerze pozostają bez zmian.

## Pomiar

[Test widoczności](scene-visibility-test.mjs) porównuje tę samą scenę z optymalizacją i bez niej w 12 kierunkach kamery. Na planszy są m.in. Kryształogrzyw, gobliny, drugi gracz ze smokiem i Serce. Wyniki pokazują łączną liczbę wierzchołków modeli przygotowanych w tych 12 widokach.

| Ekran testowy | Bez optymalizacji | Z optymalizacją | Spadek |
|---|---:|---:|---:|
| 390 × 844 | 199 440 | 47 640 | 76% |
| 748 × 285 | 199 440 | 85 704 | 57% |

To wyniki przykładowej sceny. Pomiar pomija teren i interfejs. Zysk podczas gry zależy od liczby obiektów poza kadrem i konkretnego telefonu.

## Weryfikacja

- `node scene-visibility-test.mjs` porównuje widoczne wierzchołki i cel wskazany na ekranie oraz po dotknięciu przycisku. Obejmuje obrót kamery, przeszkody i widok z bliska.
- `node aim-test.mjs` sprawdza ręczne celowanie i kompas. `python forest-browser-test.py` sprawdza obie opcje grafiki w Chromium.
- Na starszym telefonie obróć się w obozie, obejrzyj krawędzie obrazu i namierz Serce. Powtórz po obróceniu ekranu. Sprawdź reakcję na dotyk w lesie przy przeciwniku.
