# Wyspa Iskry · BLOKORIA LAB 15

W menu głównym wybierz **Wyspa Iskry**. Trening jest opcjonalny. Możesz go przejść bez internetu. Zwykła rozgrywka solo i gra online są dostępne od razu.

## Pięć zadań

1. **Zbierz drewno.** Dotknij pnia pod strzałką lub przycisku KOP. Zbierz oba kawałki drewna.
2. **Wytwórz deski.** Otwórz warsztat. Dwa kawałki drewna wystarczą na cztery deski.
3. **Postaw podpory.** Wybierz deski. Dotykaj kolejnych oznaczonych pól albo używaj BUDUJ.
4. **Zbuduj dach.** Wybierz liście z zapasu Iskry i ułóż dziewięć bloków. Na gotowym schronieniu pojawi się kryształ.
5. **Obroń kryształ.** Dopasuj trzy runy do znaków na wyspie. Nie ma limitu czasu ani kary za pomyłkę.

Po ukończeniu możesz zagrać solo, powtórzyć ćwiczenia lub wybrać jedną z dwóch dróg online. **Pierwsza wyprawa online** otwiera przewodnik po wejściu do pokoju. **Obrona Serca online** prowadzi do panelu [Serca BLOKORII](SERCE-BLOKORII.md). Rozpoczęcie obrony wymaga osobnego dotknięcia.

## Wróć, kiedy chcesz

**Przerwij** wraca do menu, a **Pomiń i graj solo** przenosi do świata solo. Wybranie Wyspy Iskry w menu pozwala wrócić do ostatniej czynności. Na komputerze możesz użyć klawisza Escape. W aplikacji na Androida działa przycisk Wstecz.

Trening odbywa się na osobnej, ilustrowanej wyspie. W głównej grze przesuwaj palcem po prawej stronie ekranu, żeby wycelować. Na wyspie Iskra wskazuje kolejne pola. Schronienie i materiały treningowe pozostają na wyspie. Trening nie wydaje monet, nie przyznaje XP i nie zmienia misji.

Na urządzeniu zapisuje się numer kroku pod kluczem `blokoria_island_v1`. Zapis jest oddzielny od świata solo i postaci online. Nie przechodzi do innej przeglądarki ani do pliku świata. Przy wyłączonym zapisie można ćwiczyć do zamknięcia lub odświeżenia gry.

## Sprawdzenie przed wydaniem

Uruchom `python3 island-browser-test.py` w katalogu gry z zainstalowanymi zależnościami Node.js, Playwright dla Pythona i Chromium. Ścieżkę przeglądarki można określić w `CHROMIUM`. Próba używa serwera lokalnego i tymczasowego katalogu. Obejmuje grę offline, niewłaściwy materiał i runę, wznowienie po odświeżeniu, brak miejsca na zapis, zgodność świata solo oraz przejście do pokoju po decyzji gracza.
