# LAB 34 · Od Wyspy Iskry do pierwszego zwycięstwa

Po treningu możesz wybrać **Pierwsza wyprawa online**, **Obrona Serca online** lub **Zagraj solo**. Obie drogi online prowadzą najpierw do wyboru pokoju. Po wejściu do pokoju przewodnik pokazuje aktualny etap Twojej postaci. Przejście treningu nie jest wymagane. W dowolnej chwili w pokoju możesz otworzyć **☰ → Pierwsza wyprawa**.

## Pierwsze kroki

1. **Wybierz cel.** W obozie dotknij **Wskaż mi blok**. Złota ramka wyróżni nazwę surowca i przycisk **KOP**. Sprawdź, czy pod celownikiem jest właściwy blok.
2. **Zbierz osiem surowców.** Dopiero **KOP** wydobywa blok. Żeby znaleźć następny, dotknij **Wskaż** obok licznika. Możesz też celować samodzielnie. Podpowiedź nie rezerwuje miejsca. Jeśli inna osoba zdąży je wykopać, wybierz nowy cel.
3. **Odwiedź warsztat.** Dotknij **Pierwsze ulepszenie** i sprawdź materiały oraz koszt. Zakup wymaga potwierdzenia. Możesz go anulować.
4. **Znajdź potwora.** Wybierz **Pierwsza walka** i włącz kompas, jeśli jest dostępny. Idź za strzałką. Z bliska dotknij **Namierz**, a potem **ATAK**. Jeśli drużyna zakończyła już polowanie, przewodnik pokaże przejście do mapy.
5. **Wróć albo zostań.** Po pierwszym zwycięstwie na tym etapie dotknij **Wróć do obozu** lub zamknij podpowiedź krzyżykiem. Później powrót nadal znajdziesz pod kodem pokoju. Powrót nie przyznaje ponownie nagrody.

## Sprawdzenie przed testami z graczami

[Test podpowiedzi](camp-guide-test.mjs) sprawdza m.in. odpowiedzi po obrocie kamery, zmianie celu, anulowaniu i przekroczeniu czasu. [Próba w przeglądarce](first-trip-browser-test.py) z opcją `--lag` przechodzi od treningu po powrót do obozu i ponowne wejście do pokoju po restarcie lokalnego serwera. Korzysta z oddzielnego zapisu. [Test Wyspy](island-browser-test.py) obejmuje też wznowienie treningu i drogę do Serca.

W scenariuszu testowym nowa postać zaczyna z 25 monetami. Po ośmiu zwykłych blokach i premii ma 63 monety, 52 XP oraz 92 energii. Kupno kamiennego miecza kosztuje 40 monet, 3 kamienie i 2 sztuki drewna. Po pokonaniu goblina ma 35 monet, 61 XP i 87 energii. Inne materiały lub dodatkowe akcje mogą zmienić wynik.

Na fizycznym telefonie sprawdź, czy bez pomocy rozpoznajesz przycisk szukania celu i drogę powrotną. Obróć telefon przy otwartym zadaniu oraz w czasie celowania. Sprawdź również zachowanie podpowiedzi przy słabym zasięgu.
