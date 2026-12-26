# Serce BLOKORII · Wyprawa 02

Od LAB 12 na Androidzie i w wersji internetowej. Mgłowiec próbuje zgasić kryształ w obozie. Każde udane odbicie zapala fragment paska światła. Po dziewiątym cały pokój zyskuje portal do Kryształowej Doliny.

## Jak rozpocząć

1. Wybierz **Graj online**. Utwórz pokój lub dołącz do niego. Obrona działa także z jedną osobą w pokoju. Tryb solo bez internetu pozostaje bez zmian.
2. Otwórz **Przygody → Serce BLOKORII**. Jeżeli jesteś poza bezpiecznym obozem, użyj przycisku powrotu. Po teleportacji kolejny portal będzie dostępny po pięciu sekundach.
3. Naciśnij **Rozpocznij obronę**. Pozostałe osoby w obozie mogą otworzyć to samo okno i dołączyć w trakcie.
4. Patrz na znak pod Mgłowcem. Dotknij jednej z trzech run, gdy pojawi się jej nazwa i podświetlenie. **Fala** jest niebieska, **Iskra** złota, a **Liść** zielony. Pasek nad przyciskami odmierza pozostały czas.
5. Przy starcie masz 3 z 4 punktów osłony. Niewłaściwa runa blokuje na chwilę tylko Twoje przyciski. Upływ czasu kosztuje drużynę jeden punkt osłony. Zmieniajcie się po każdym odbiciu, aby odzyskiwać po jednym punkcie do limitu 4. Po nieudanej próbie zacznijcie od nowa. Nie tracicie monet, energii ani materiałów.
6. Po trzech falach wybierz **Portal do Kryształowej Doliny**. Działa też przy kolejnych wizytach w tym samym pokoju. Własne postępy w innych pokojach pozostają oddzielne.

## Zasady świata

Kryształowa Dolina to okolica na południu istniejącej mapy, w pobliżu X 17 i Z 36. Można tam dojść także przed zwycięstwem. Wygrana otwiera bezpośrednią podróż i ożywia latające kryształy. Działki, teren i wcześniejsze budowle pozostają nienaruszone. Ozdobnych kryształów nie można wydobyć. Poza obozem nadal mogą pojawiać się potwory.

W jednym pokoju trwa jedna obrona. Serwer wyznacza runy i terminy. Trzy kolejne fale dają odpowiednio 6, 4,5 oraz 4 sekundy na odbicie w LAB 14. Po utracie połączenia [można wznowić próbę](WYPRAWA-LAB-14.md). Po zapisaniu zwycięstwa pozostaje w pokoju znacznik otwarcia Doliny. Nowa próba go nie kasuje. Gra nie wypłaca za tę obronę waluty ani XP. Starsze klienty mogą nadal dołączać do pokoju, ale nie mają tej wyprawy.

## Sprawdzenie

- `node heart-test.mjs` sprawdza m.in. porażkę, powtórzenie odbicia, próbę zagrania poza obozem, pomoc innego gracza oraz portal.
- `node heart-room-test.mjs` łączy dwie postacie, starszego klienta i gracza w drugim pokoju. Sprawdza też ponowne wejście po restarcie. Domyślnie używa katalogu tymczasowego. Z lokalnym `BLOKORIA_TEST_POSTGRES_URL` używa własnej bazy testowej i usuwa ją po próbie.
- Przed wydaniem sklepowym sprawdź czytelność run na fizycznych telefonach, w szczególności na wolnym łączu i po powrocie z tła.
