# Tryb Płynność w BLOKORII LAB 30

Jeśli obraz przycina się podczas obracania kamery, otwórz menu **☰ → Ekran, płynność i napisy → Płynność → Wróć do gry**. Zmiana działa od razu, także w pokoju online. Aby przywrócić wyraźniejsze szczegóły, wybierz **Standard**.

Tryb grafiki i wielkość napisów wybierasz niezależnie. Ustawienie grafiki pozostaje na tym urządzeniu, osobno w aplikacji i przeglądarce. Jeżeli urządzenie odmówi zapisu ustawienia, gra pokaże ostrzeżenie i zastosuje wybór do zamknięcia gry.

## Co się zmienia

Liczby przy „Świat 3D” pokazują rozdzielczość obrazu gry. W trybie Standard gra używa dotychczasowej gęstości pikseli z limitem 1,7. Płynność zmniejsza szerokość i wysokość obrazu 3D do 70% wartości standardowych z zaokrągleniem w dół. To około 51% mniej pikseli w każdej klatce. Krawędzie obiektów mogą być bardziej miękkie.

Menu, celownik, etykiety, joystick i przyciski pozostają w tej samej skali. Kamera zachowuje pole widzenia. Mniejsza liczba pikseli może pomóc, gdy telefon jest obciążony rysowaniem obrazu. Nie skraca czasu oczekiwania na odpowiedź serwera. Zmiana liczby klatek na sekundę zależy od konkretnego urządzenia.

## Próby

- [Test rozdzielczości i układu](graphics-browser-test.py) sprawdza bufor WebGL, wyświetlaną rozdzielczość, rozmiary i pozycje elementów sterowania, odtworzenie ustawień, błędną wartość oraz odmowę zapisu.
- [Test obrotu telefonu](rotation-browser-test.py) sprawdza pokój online w trybie Płynność z dużymi napisami, w tym zwolnienie joysticka przy obrocie i powrót do misji.
- Na fizycznym telefonie przejdź tę samą trasę w obu trybach. Obróć kamerę w stronę drzew, potem obróć telefon i sprawdź celownik. Odnotuj, czy ruch jest płynniejszy i czy odległe obiekty pozostają czytelne.
