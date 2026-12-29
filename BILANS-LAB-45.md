# LAB 45 · Ile daje doładowanie przez 14 dni?

W tej symulacji dwa doładowania dziennie zwiększyły końcowe saldo łowcy o **462 monety**. Odkrywcy zostało o **128 monet mniej**, a budowniczemu o **1120 mniej**. W każdym wariancie doładowanie dało więcej XP. Po wyczerpaniu energii postać kontynuowała te same czynności, więc w obu próbach kończyła z takim samym zapasem materiałów.

Każda postać zaczynała z 25 monetami. Przez 14 dni powtarzała ten sam plan z darmową energią albo dokupowała dwa pakiety po 40 energii za 80 monet z gry. W drugim wariancie na pakiety wydała łącznie 2240 monet. W tabeli przychód obejmuje nagrody z misji. Wydatki na leczenie i miecz podano osobno.

| Styl gry | Pakiety dziennie | Przychód | Straty w walce | Leczenie i miecz | Saldo końcowe | XP |
|---|---:|---:|---:|---:|---:|---:|
| Budowniczy | 0 | 1460 | 0 | 0 | 1485 | 4940 |
| Budowniczy | 2 | 2580 | 0 | 0 | 365 | 8860 |
| Odkrywca | 0 | 2788 | 455 | 384 | 1974 | 4076 |
| Odkrywca | 2 | 4692 | 247 | 384 | 1846 | 7100 |
| Łowca | 0 | 3360 | 2254 | 224 | 907 | 2520 |
| Łowca | 2 | 6048 | 2240 | 224 | 1369 | 4536 |

## Na jak długo wystarcza 100 energii?

**Czasy wynikają z założonego tempa.** Podczas testów warto zmierzyć czas do pierwszego wyczerpania energii na telefonach, zwłaszcza u budujących. Symulacja pomija nawigację, szukanie materiałów, obsługę sklepu i przerwy.

- **Budowniczy, 7 min 30 s.** Codziennie wydobywa 90 bloków i stawia 90. Przyjęto 4 s na wykopanie zwykłego bloku i 5 s na postawienie.
- **Odkrywca, od 11 min 17 s do 12 min 12 s.** Łączy zwykłe bloki, kryształy po 20 s, skrzynie po 45 s i warsztat po 8 s na zlecenie. Dziennie wygrywa 18 walk i przegrywa 2. Ulepsza miecz dwukrotnie pierwszego dnia. Zdobywa nagrody za wszystkie siedem misji osobistych.
- **Łowca, 16 min 15 s.** Dziennie wygrywa 36 walk i przegrywa 9. Oba walczące profile leczą po dwa serca dziennie. Zwycięstwo zajmuje 40 s, aktywna porażka 35 s. Bez pakietów łowca otrzymuje nagrodę za 280 z 504 zwycięstw, z pakietami za wszystkie 504.

## Jak odtworzyć wynik

Uruchom `node campaign-balance-test.mjs`. [Test](campaign-balance-test.mjs) rozlicza 84 dni postaci za pomocą modułów serwera. Korzysta z ograniczonego zasobu pól jednej mapy na postać i symuluje ponowne odczyty zapisu JSON. Sprawdza odmowę podwójnych nagród za to samo pole i tę samą walkę, ponowionych zakupów i trzeciego pakietu. Ceny i zasady rozgrywki pozostają bez zmian.
