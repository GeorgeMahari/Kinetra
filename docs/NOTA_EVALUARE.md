# Kinetra: notă pentru evaluare (22 noiembrie 2026)

Ce s-a schimbat după feedback („prea tehnică”, „nu e atrăgătoare”, „prea multe teste”) și ce decizii
mai sunt de luat.

## Ce vede acum un utilizator nou

1. **Verificare de siguranță.** Câteva întrebări da/nu și cât de activ e. Răspunsurile decid ce teste
   sunt sigure pentru el. Siguranța e impusă de server, nu doar de aplicație.
2. **Testele, înainte de orice chestionar.** Cel mult 7 teste scurte acasă, cam 15 minute:
   - înălțime, greutate și talie;
   - puls în repaus;
   - step test de 3 minute;
   - flotări;
   - ridicări de pe scaun;
   - echilibru într-un picior;
   - flexibilitate.

   Cine are un simptom primește doar testele fără efort.
3. **Physical Score.** Un singur număr de la 0 la 100. Lângă el se văd cele 5 părți din care e format:
   inimă și plămâni, forță, corp, echilibru și flexibilitate.
4. **Profilul se construiește în jurul rezultatelor.** Ecranul principal arată:
   - scorul;
   - pasul de azi din plan;
   - părțile scorului;
   - următorii pași.

   Obiectivele și sporturile sunt opționale, pentru personalizare.

Am scos nivelurile, punctele, realizările, streak-urile și animațiile de „felicitare”.

## Cum se calculează scorul

- Fiecare test e comparat cu norme publicate pentru vârsta și sexul persoanei (FRIEND, NHANES, CSEP,
  YMCA, NICE, OMS și altele).
- Ponderile sunt: inimă și plămâni 30, forță 25, corp 20, echilibru 15, flexibilitate 10. Ele urmează
  cât de puternic e legată fiecare capacitate de sănătate în studii (de exemplu Kodama, JAMA 2009;
  Leong, Lancet 2015).
- Scorul nu se „ghicește”. Rămâne gol când testele nu sunt gata, sau când normele acoperă mai puțin de
  jumătate din ponderi, de exemplu la adolescenți de 14–15 ani.
- Detalii și surse: `docs/SCORE.md`.

**Pentru pagina web a arhitectului:** `GET /api/v1/score` întoarce scorul și toate părțile lui în
JSON. Contractul e în `docs/SCORE.md`.

## Ce s-a făcut în spate

- **Un singur backend**, cel din cloud (Supabase Edge Function), mereu online și gratuit. Backend-ul
  Python duplicat a fost șters.
- **Planul de antrenament.** Crește cu 5% pe săptămână (recomandarea ACSM), cu duminica zi de odihnă.
  Înainte creștea 1% pe zi, compus: +73% în 8 săptămâni, fără sursă.
- **Teste automate.** Rulează la fiecare commit:
  - 31 de teste de logică;
  - 176 de teste ale API-ului prin HTTP;
  - 214 teste ale aplicației.
- **Documentația** a scăzut de la 31 la 15 fișiere, toate actuale.

## Decizii pentru voi

| # | Întrebare | Propunerea de azi |
|---|---|---|
| 1 | Sunteți de acord cu formula și ponderile scorului? | 30/25/20/15/10, numai din norme publicate |
| 2 | Sunt bune cele 7 teste de start? | Cele din lista de mai sus |
| 3 | Cum se conectează pagina web la scor: autentificare pe site sau link partajat din aplicație? | Neales |
| 4 | Când se poate investi în: un domeniu (pentru email), Supabase Pro (backup, fără pauze), conturile de magazin? | Lista completă și costurile sunt în `docs/BEFORE_LAUNCH.md` |
| 5 | Cine verifică textele de siguranță: un medic sportiv sau un kinetoterapeut? Și partea legală (GDPR, minori)? | Obligatoriu înainte de lansare |

## Limite cunoscute

- **Adolescenții de 14–15 ani** nu se pot înregistra cât timp emailul e oprit, pentru că acordul
  părintelui se trimite pe email.
- **Pentru vârstele 14–17** normele publicate acoperă doar o parte din teste. Unii adolescenți nu vor
  avea încă un scor; vor vedea doar părțile evaluate.
- **Fără sexul pentru norme** (opțiunea „prefer să nu spun”) aproape nimic nu poate fi comparat.
  Aplicația explică asta când e aleasă opțiunea.
