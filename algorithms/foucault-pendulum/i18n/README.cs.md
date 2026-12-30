---
# Derived by `node scripts/i18n.mjs --write` from algorithms/foucault-pendulum (i18n/*.md, algorithm.rhai, contract.json), algorithms/foucault-pendulum/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: foucault-pendulum
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Foucaultova rozeta

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/foucault-pendulum?file=algorithms%2Ffoucault-pendulum%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Malý kyv na otáčející se Zemi, popsaný v soustavě podlahy a počítaný klasickou Rungeovou–Kuttovou metodou čtvrtého řádu; odpověď obsahuje každý spočítaný stav.

## Proč na tom záleží

Kyv, který se stáčí se Zemí, je nejjednodušší pohyb, na kterém se otáčející se soustava prozradí.
Stejné rovnice popisují vibrační gyroskop v telefonu i nabitou částici zavřenou v pasti s magnetickým polem. Počítají se
klasickou Rungeovou–Kuttovou metodou, jednou z nejpoužívanějších. Simulace má jen takovou cenu jako její
kroky, a proto se tu dá každý krok ověřit: odpověď obsahuje všechny stavy, a kdo o některém pochybuje,
může ho přepočítat ze stavu před ním.

## Jak to funguje

Osa x míří na východ a y na sever, ω₀ je úhlová rychlost kyvu a Ωz svislá složka otáčení Země. Závaží
se řídí rovnicemi x″ = −ω₀²x + 2Ωz y′ a y″ = −ω₀²y − 2Ωz x′. `start` je [x, y, x′, y′] a každý krok délky
`h` spotřebuje čtyři derivace. `states` obsahuje začátek a stav po každém kroku, vždy s časem,
s energií ½(x′² + y′²) + ½ω₀²(x² + y²) a s veličinou J = xy′ − yx′ + Ωz(x² + y²); tyto dvě veličiny rovnice
zachovávají. `turning_points` jmenuje stavy, které jsou od středu dál než stav předchozí i následující.
Počítá se jen se součty, rozdíly a součiny a s jediným dělením, a to šesti, v pevně zapsaném pořadí.
Každá operace se zaokrouhluje podle IEEE 754, takže každý počítač dostane tytéž číslice.

### Krok za krokem

1. Vezmi polohu a rychlost závaží na podlaze, [x, y, x′, y′], kde x míří na východ a y na sever.
2. Spočítej derivaci [x′, y′, −ω₀²x + 2Ωz·y′, −ω₀²y − 2Ωz·x′]: tah zpět do středu a Coriolisovu sílu.
3. Vezmi ji čtyřikrát: v daném stavu, dvakrát o půl kroku dál, vždy podle předchozí derivace, a jednou o celý krok dál.
4. Přičti h/6 krát součet první, dvojnásobku druhé, dvojnásobku třetí a čtvrté derivace. To je další stav.
5. Ke každému stavu zapiš čas, energii a J a jmenuj stavy, které jsou od středu dál než oba sousední.

## Předpoklady

- start je [x, y, x′, y′], kde x a y mají velikost nejvýš 1 a x′ a y′ nejvýš 10, omega0 je od 0,1 do 10, omega_z od -10 do 10, h od 0,0001 do 0,1 a steps je celé číslo od 1 do 400.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `h` | číslo | `0.1` | od 0.0001, do 0.1 | délka jednoho kroku v sekundách |
| `omega0` | číslo | `2.6` | od 0.1, do 10 | ω₀, úhlová rychlost kyvu v těchto rovnicích, když je Ωz nula, v radiánech za sekundu |
| `omega_z` | číslo | `0.165` | od -10, do 10 | Ωz = Ω·sin(zeměpisné šířky), otáčení Země kolem místní svislice, v radiánech za sekundu |
| `start` | seznam čísel | `[0.2, 0, 0, 0]` | nejvýše 4 položky | poloha a rychlost závaží [x, y, x′, y′] na podlaze, x a y nejvýš 1 délka závěsu, x′ a y′ nejvýš 10 za sekundu |
| `steps` | celé číslo | `40` | od 1, do 400 | kolik kroků se udělá |

## Výstup

| Pole | Typ |
|---|---|
| `derivatives` | celé číslo |
| `states` | seznam záznamů (energy, j, k, t, vx, vy, x, y) |
| `turning_points` | seznam celých čísel |

## Složitost

**RK4, konstantní cena kroku**

Krok stojí čtyři derivace v jakémkoli stavu, takže běh stojí čtyři derivace na krok a jeden řádek
výstupu. Poloviční krok tuto cenu zdvojnásobí. Ztrátu energie za stejnou dobu ale zmenší asi 32krát,
protože podíl ztracený v jednom kroku klesá se šestou mocninou jeho délky a kroků je dvakrát tolik.

## Cíle učení

- Změřit, jak rychle se rovina kyvu stáčí, a porovnat to s Ω sin φ v několika zeměpisných šířkách.
- Vidět, jak v těchto rovnicích samotná Coriolisova síla zkracuje dobu kyvu z π/ω₀ na π/√(ω₀² + Ωz²), tedy o hodnotu stejného řádu, o jakou by ji změnila odstředivá síla, kterou vynechávají.
- Najít dvě veličiny, které rovnice v otáčející se soustavě zachovávají, energii a J = xy′ − yx′ + Ωz r², a sledovat, že se nemění.

## Časté omyly

- Rovinu kyvu žádná síla neotáčí. Na pólu zůstává rovina v prostoru na místě a otáčí se podlaha; v soustavě podlahy se totéž stáčení připisuje Coriolisově síle.
- Rovina se nestáčí všude plnou rychlostí Země; stáčí ji jen svislá složka Ω sin φ, takže na rovníku se nestáčí vůbec.
- Coriolisova síla energii závaží nemění, protože je stále kolmá k jeho rychlosti.

## Cvičení

- **one-derivative** · Udělej celý krok jen podle první derivace (Eulerova metoda). Spusť to a čti sloupec s energií, která by růst neměla.
- **half-the-coriolis-force** · Vynech dvojku u Coriolisovy síly, a to jen v rovnici pro východní směr. Síla pak má složku ve směru rychlosti a koná práci; přečti si, o kolik se energie během jednoho kyvu změní.
- **floor-angular-momentum** · Vypisuj moment hybnosti v soustavě podlahy, bez členu Ωz(x² + y²). Spusť to a podívej se, jak kolísá se závažím, místo aby stál na místě.
- **one-state-late** · Jmenuj stav, ve kterém je poprvé vidět, že se závaží vrací, a ne ten nejvzdálenější. Spusť to a porovnej vzdálenosti kolem každého jmenovaného stavu.
- **check-lies** · Znovu Eulerův krok, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční zadání. Body obratu jsou stavy 12, 24 a 36, v časech 1,2, 2,4 a 3,6 s. Přečti si v nich x a y: směr se pokaždé stočil po směru hodinových ručiček asi o 11,4°.
2. Porovnej energii prvního a posledního stavu. Klesla o 0,018 %. Zmenši `h` na polovinu a zdvojnásob `steps`: ztráta je asi 32krát menší.
3. Spusť `pushed-off-sideways`. J je na začátku 0 a kyv teď prochází středem, který referenční běh míjí o 0,0127 délky závěsu. Nejbližší vypsaný stav leží přesto 0,0015 daleko, protože stavy jsou od sebe 0,05 s.
4. Spusť `southern-hemisphere` a porovnej jeho konec s koncem referenčního běhu: znaménko změní jen y a y′.
5. Spusť `fastest-and-coarsest`. Dvanáct kroků, které jsou na tento pohyb příliš dlouhé, ztratí polovinu energie, a přece je každý z nich správný Rungeův–Kuttův krok. Soudce běh přijme, protože posuzuje kroky, a ne to, jak dobře sledují kyvadlo.
6. Spusť rozbité varianty a přečti si, co o každém stavu říká nezávislý soudce.

## Co kontroluje nezávislé orákulum

- `states-follow-the-clock`: první stav je zadaný začátek, číslici po číslici, na každý krok připadá jeden další stav, jeho čas je k·h zaokrouhlené jednou a krok spotřebuje čtyři derivace
- `steps-are-runge-kutta`: každý stav je jeden přesný Rungeův–Kuttův krok ze stavu před ním, s odchylkou nejvýš takovou, jakou na členech toho kroku způsobí 19 zaokrouhlení o 2⁻⁵³
- `energy-and-j-keep-the-law`: od začátku do každého stavu se energie a J změnily podle přesného zákona, v každém kroku o −h⁶/72 hodnoty pro třetí derivaci plus h⁸/576 hodnoty pro čtvrtou, s odchylkou nejvýš takovou, jakou dají dohromady zaokrouhlení všech dosavadních kroků
- `energy-and-j-recompute`: energie ½(x′² + y′²) + ½ω₀²(x² + y²) a J = xy′ − yx′ + Ωz(x² + y²) každého stavu plynou z jeho polohy a rychlosti, s přesností na zaokrouhlení v těch součtech
- `turning-points-are-farthest`: turning_points jmenuje po řadě každý stav, který je dál než stav předchozí i následující, posuzováno podle přesného x² + y²; stavy, jejichž vzdálenosti se liší jen o zaokrouhlení, jmenované být mohou i nemusí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje o kroku počítaném v přesných zlomcích: jeho čtyři derivace dají dohromady Taylorův polynom čtvrtého stupně; krok změní energii přesně o −h⁶/72 krát energie třetí derivace plus h⁸/576 krát energie čtvrté a J o tytéž dva členy pro J; u žádného přijatého zadání krok energii nepřidá; když se každý stav odchýlí od přesného kroku ze stavu před ním nejvýš o danou hodnotu, odchýlí se poslední stav od přesného běhu nejvýš o jejich součet, měřeno odmocninou z energie; širší kyv se stáčí stejně, jižní polokoule je zrcadlem severní a bez otáčení kolem svislice zůstane kyv na své přímce. Není dokázáno, že tyto kroky počítá algorithm.rhai, který zaokrouhluje (každý krok posuzuje soudce), kolik může v kroku způsobit zaokrouhlení (to počítá test), ani jak blízko jsou kroky pohybu ve spojitém čase, ani body obratu.

## Poznámky pro výuku

Nech třídu nejdřív hádat, kterým směrem se rovina stáčí v Praze, v Nairobi a v Sydney. Pak se zeptej,
co se zachovává. Většina řekne, že moment hybnosti, a varianta, která ho vypisuje v soustavě podlahy,
ukáže, že kolísá se závažím. Pátý pokus si nech na konec, protože odděluje dvě otázky, které
se snadno pletou: zda počítač udělal, co říká metoda, a zda metoda říká, co dělá příroda. Na první
odpovídá balíček. Na druhou odpovídá tabule, kde naměřená rychlost stáčení stojí vedle Ω·sin φ.

## Přístupnost

Výsledkem je tabulka s jedním řádkem na stav, takže se pohyb dá číst v číslech i bez obrázku. Každý
krok má popisek s číslem stavu, časem, polohou, energií a J. Závaží je plný kotouč na konci úsečky
vedené ze středu, takže jeho poloha nezávisí na barvě. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"h":0.1,"omega0":2.6,"omega_z":0.165,"start":[0.2,0,0,0],"steps":40}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.foucault-pendulum) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/foucault-pendulum) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/foucault-pendulum?file=algorithms%2Ffoucault-pendulum%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"h":0.1,"omega0":2.6,"omega_z":0.165,"start":[0.2,0,0,0],"steps":40}' \| just capabilities invoke algoglyph.foucault-pendulum -` |
| HTTP | `POST /capabilities/algoglyph.foucault-pendulum/invoke` (`just capabilities http`) |
| MCP | `algoglyph_foucault-pendulum` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:3c8216ae88add376e82110a38c61e6ba37438ab7d0d8ddf3a4e6b698ec77ee32` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/foucault-pendulum/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:9a66670b00194fe39a42fb1c491a6f74df2a2c1fca5ca6933dc4ab7be7982c7b` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
