# LAB 35 · Walka wśród liści

W pokoju online podejdź do goblina w lesie. Obróć się w jego stronę lub dotknij **Namierz** na kompasie. Gdy pojawi się **ATAK**, pobliskie liście odsłonią widok. Nadal trzeba nacisnąć przycisk, żeby zadać cios. Zasady trafienia, nagrody i energia pozostają bez zmian.

- Pień lub kamienna ściana nadal zasłaniają przeciwnika i blokują uderzenie.
- Wewnątrz liści bez walki widać delikatny wzór. Gdy etykieta pokazuje **Liście** i przycisk **KOP**, możesz wydobyć wskazany blok. Poza koroną drzewa liście wyglądają jak wcześniej.
- Jeśli tuż po ataku cel zniknie, gra daje krótką chwilę na ponowne namierzenie. Przypadkowe dotknięcie w tym czasie nie rozpoczyna kopania.

## Jak sprawdzamy widok

[Test lasu](forest-browser-test.py) ustawia postać i goblina w tych samych miejscach w lokalnej scenie. Porównuje środek obrazu WebGL przy pustej linii wzroku i po dodaniu liści. Potem sprawdza widok i możliwość ataku przy pniu oraz kamiennej ścianie, powrót do kopania i zebranie tylko jednego bloku. Próby obejmują pion w trybie standardowym oraz poziom w trybie Płynność.

[Pełna wyprawa](first-trip-browser-test.py) z opcją `--lag` sprawdza rzeczywistą trasę od obozu przez las i z powrotem z opóźnieniem połączenia. Na fizycznych telefonach pozostaje sprawdzić płynność podczas obracania widoku w gęstym lesie oraz czy gracz odróżnia kopanie od ataku.
