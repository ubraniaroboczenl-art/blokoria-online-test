# LAB 32 · Kopanie i budowanie

Po rozbiciu bloku widać odłamki w kolorze materiału. Gdy surowiec trafia do ekwipunku, nad miejscem wydobycia pojawiają się złote i turkusowe iskry. Podczas budowania świetlna linia przesuwa się od podstawy do górnej krawędzi bloku.

W pokoju gra czeka na potwierdzenie własnego ruchu przez serwer. Odrzucona zmiana lub ruch innego gracza nie uruchamia efektu. Wydobycie bez nagrody, np. po osiągnięciu limitu, pokazuje tylko odłamki. Sygnał odbioru surowca i błysk mają wspólne opóźnienie 130 ms od wydobycia. Wyciszenie dźwięków pozostawia animacje.

## Próba na telefonie

1. Wejdź do świata solo. Wyceluj w trawę i dotknij **KOP**. Sprawdź zmianę liczby sztuk ziemi i nazwę kolejnego bloku pod celownikiem.
2. Szybko dotknij **BUDUJ**. Zobacz, czy linia na nowym bloku zastąpiła odłamki i czy można od razu znowu kopać.
3. W menu „Ekran, płynność i napisy” wybierz **Płynność**. Powtórz próbę po obróceniu telefonu. Sprawdź, czy łatwo utrzymać cel i obracać kamerę.
4. Włącz ograniczenie ruchu w systemie, jeśli przeglądarka lub WebView obsługuje tę opcję. Blok powinien zmieniać się bez dodatkowych animacji.
5. W pokoju sprawdź zachowanie na swojej i cudzej chronionej działce. Po odrzuceniu zmiany materiał powinien pozostać w ekwipunku.

## Kontrola automatyczna

Standard wyświetla do 11 odłamków i 7 iskier na akcję, a Płynność do 5 i 3. Jednocześnie mogą trwać odpowiednio 4 lub 2 animacje. Efekt stawiania trwa 460 ms, a odłamki znikają po 680 ms. Geometria efektów powstaje po ustaleniu celu. Nie wchodzi do zapisu świata.

[Test geometrii](block-fx-test.mjs) sprawdza czas, limity, brak nagrody i zastępowanie animacji. [Próba WebGL](block-fx-browser-test.py) sprawdza celowanie, szybkie akcje, wyciszenie i ograniczenie ruchu w dwóch orientacjach. Płynność na fizycznych telefonach wymaga osobnego sprawdzenia.
