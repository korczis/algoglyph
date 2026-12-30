---
schema: algoglyph.i18n/v1
id: foucault-pendulum
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:0b043a2765bfc336"
  summary: "sha256:3646496de7f7ae62"
  explanation: "sha256:1a1b2cb2aa1bf29f"
  complexity: "sha256:bcac5d8280536a57"
  exercise.one-derivative: "sha256:d6f2dc04fb0ae5b2"
  exercise.half-the-coriolis-force: "sha256:3fbbc880146836ff"
  exercise.floor-angular-momentum: "sha256:febd1661a6aa3f57"
  exercise.one-state-late: "sha256:bc621e1798dd3916"
  exercise.check-lies: "sha256:d9debc246cb94b36"
  precondition.swing-in-range: "sha256:d9309078b5b94edc"
  property.states-follow-the-clock: "sha256:5e462144533196ce"
  property.steps-are-runge-kutta: "sha256:24e284fbf150ae2a"
  property.energy-and-j-recompute: "sha256:3ffaf4f39fe2344b"
  property.turning-points-are-farthest: "sha256:331f35d01f4e98ec"
  formal.scope: "sha256:cf3edfaca7730dc6"
  param.h: "sha256:b85df7da3d766be9"
  param.omega0: "sha256:5dbd31301949ade4"
  param.omega_z: "sha256:c35141ce0eb1feeb"
  param.start: "sha256:ab822805573aad75"
  param.steps: "sha256:0f3ccf4f4c1edd2b"
  motivation: "sha256:f8ad737cdee94a98"
  steps: "sha256:93e3d8fd3db5079b"
  complexity-interpretation: "sha256:e41cd86b66612dbd"
  experiment: "sha256:9122e58c50f6fb7d"
  teaching: "sha256:f1105bac63be71de"
  accessibility: "sha256:f0acb37d4288a424"
  objective.plane-turns: "sha256:8b64fec4446d4a99"
  objective.half-swing-shortened: "sha256:dc192c96438fa785"
  objective.two-kept-quantities: "sha256:77d6936ea8abae3f"
  misconception.a-force-in-space: "sha256:60c0fecce8e95bf0"
  misconception.full-rate-everywhere: "sha256:1cc61870740c35b2"
  misconception.coriolis-gives-energy: "sha256:11dc8ff35d9bc410"
  property.energy-and-j-keep-the-law: "sha256:4f5ecc1ae8316a79"
---

## title

Foucaultova rozeta

## summary

Malý kyv na otáčející se Zemi, popsaný v soustavě podlahy a počítaný klasickou Rungeovou–Kuttovou metodou čtvrtého řádu; odpověď obsahuje každý spočítaný stav.

## explanation

Osa x míří na východ a y na sever, ω₀ je úhlová rychlost kyvu a Ωz svislá složka otáčení Země. Závaží
se řídí rovnicemi x″ = −ω₀²x + 2Ωz y′ a y″ = −ω₀²y − 2Ωz x′. `start` je [x, y, x′, y′] a každý krok délky
`h` spotřebuje čtyři derivace. `states` obsahuje začátek a stav po každém kroku, vždy s časem,
s energií ½(x′² + y′²) + ½ω₀²(x² + y²) a s veličinou J = xy′ − yx′ + Ωz(x² + y²); tyto dvě veličiny rovnice
zachovávají. `turning_points` jmenuje stavy, které jsou od středu dál než stav předchozí i následující.
Počítá se jen se součty, rozdíly a součiny a s jediným dělením, a to šesti, v pevně zapsaném pořadí.
Každá operace se zaokrouhluje podle IEEE 754, takže každý počítač dostane tytéž číslice.

## complexity

RK4, konstantní cena kroku

## exercise.one-derivative

Udělej celý krok jen podle první derivace (Eulerova metoda). Spusť to a čti sloupec s energií, která by růst neměla.

## exercise.half-the-coriolis-force

Vynech dvojku u Coriolisovy síly, a to jen v rovnici pro východní směr. Síla pak má složku ve směru rychlosti a koná práci; přečti si, o kolik se energie během jednoho kyvu změní.

## exercise.floor-angular-momentum

Vypisuj moment hybnosti v soustavě podlahy, bez členu Ωz(x² + y²). Spusť to a podívej se, jak kolísá se závažím, místo aby stál na místě.

## exercise.one-state-late

Jmenuj stav, ve kterém je poprvé vidět, že se závaží vrací, a ne ten nejvzdálenější. Spusť to a porovnej vzdálenosti kolem každého jmenovaného stavu.

## exercise.check-lies

Znovu Eulerův krok, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## precondition.swing-in-range

start je [x, y, x′, y′], kde x a y mají velikost nejvýš 1 a x′ a y′ nejvýš 10, omega0 je od 0,1 do 10, omega_z od -10 do 10, h od 0,0001 do 0,1 a steps je celé číslo od 1 do 400.

## property.states-follow-the-clock

první stav je zadaný začátek, číslici po číslici, na každý krok připadá jeden další stav, jeho čas je k·h zaokrouhlené jednou a krok spotřebuje čtyři derivace

## property.steps-are-runge-kutta

každý stav je jeden přesný Rungeův–Kuttův krok ze stavu před ním, s odchylkou nejvýš takovou, jakou na členech toho kroku způsobí 19 zaokrouhlení o 2⁻⁵³

## property.energy-and-j-keep-the-law

od začátku do každého stavu se energie a J změnily podle přesného zákona, v každém kroku o −h⁶/72 hodnoty pro třetí derivaci plus h⁸/576 hodnoty pro čtvrtou, s odchylkou nejvýš takovou, jakou dají dohromady zaokrouhlení všech dosavadních kroků

## property.energy-and-j-recompute

energie ½(x′² + y′²) + ½ω₀²(x² + y²) a J = xy′ − yx′ + Ωz(x² + y²) každého stavu plynou z jeho polohy a rychlosti, s přesností na zaokrouhlení v těch součtech

## property.turning-points-are-farthest

turning_points jmenuje po řadě každý stav, který je dál než stav předchozí i následující, posuzováno podle přesného x² + y²; stavy, jejichž vzdálenosti se liší jen o zaokrouhlení, jmenované být mohou i nemusí

## formal.scope

Lean dokazuje o kroku počítaném v přesných zlomcích: jeho čtyři derivace dají dohromady Taylorův polynom čtvrtého stupně; krok změní energii přesně o −h⁶/72 krát energie třetí derivace plus h⁸/576 krát energie čtvrté a J o tytéž dva členy pro J; u žádného přijatého zadání krok energii nepřidá; když se každý stav odchýlí od přesného kroku ze stavu před ním nejvýš o danou hodnotu, odchýlí se poslední stav od přesného běhu nejvýš o jejich součet, měřeno odmocninou z energie; širší kyv se stáčí stejně, jižní polokoule je zrcadlem severní a bez otáčení kolem svislice zůstane kyv na své přímce. Není dokázáno, že tyto kroky počítá algorithm.rhai, který zaokrouhluje (každý krok posuzuje soudce), kolik může v kroku způsobit zaokrouhlení (to počítá test), ani jak blízko jsou kroky pohybu ve spojitém čase, ani body obratu.

## param.start

poloha a rychlost závaží [x, y, x′, y′] na podlaze, x a y nejvýš 1 délka závěsu, x′ a y′ nejvýš 10 za sekundu

## param.omega0

ω₀, úhlová rychlost kyvu v těchto rovnicích, když je Ωz nula, v radiánech za sekundu

## param.omega_z

Ωz = Ω·sin(zeměpisné šířky), otáčení Země kolem místní svislice, v radiánech za sekundu

## param.h

délka jednoho kroku v sekundách

## param.steps

kolik kroků se udělá

## motivation

Kyv, který se stáčí se Zemí, je nejjednodušší pohyb, na kterém se otáčející se soustava prozradí.
Stejné rovnice popisují vibrační gyroskop v telefonu i nabitou částici zavřenou v pasti s magnetickým polem. Počítají se
klasickou Rungeovou–Kuttovou metodou, jednou z nejpoužívanějších. Simulace má jen takovou cenu jako její
kroky, a proto se tu dá každý krok ověřit: odpověď obsahuje všechny stavy, a kdo o některém pochybuje,
může ho přepočítat ze stavu před ním.

## steps

1. Vezmi polohu a rychlost závaží na podlaze, [x, y, x′, y′], kde x míří na východ a y na sever.
2. Spočítej derivaci [x′, y′, −ω₀²x + 2Ωz·y′, −ω₀²y − 2Ωz·x′]: tah zpět do středu a Coriolisovu sílu.
3. Vezmi ji čtyřikrát: v daném stavu, dvakrát o půl kroku dál, vždy podle předchozí derivace, a jednou o celý krok dál.
4. Přičti h/6 krát součet první, dvojnásobku druhé, dvojnásobku třetí a čtvrté derivace. To je další stav.
5. Ke každému stavu zapiš čas, energii a J a jmenuj stavy, které jsou od středu dál než oba sousední.

## complexity-interpretation

Krok stojí čtyři derivace v jakémkoli stavu, takže běh stojí čtyři derivace na krok a jeden řádek
výstupu. Poloviční krok tuto cenu zdvojnásobí. Ztrátu energie za stejnou dobu ale zmenší asi 32krát,
protože podíl ztracený v jednom kroku klesá se šestou mocninou jeho délky a kroků je dvakrát tolik.

## experiment

1. Spusť referenční zadání. Body obratu jsou stavy 12, 24 a 36, v časech 1,2, 2,4 a 3,6 s. Přečti si v nich x a y: směr se pokaždé stočil po směru hodinových ručiček asi o 11,4°.
2. Porovnej energii prvního a posledního stavu. Klesla o 0,018 %. Zmenši `h` na polovinu a zdvojnásob `steps`: ztráta je asi 32krát menší.
3. Spusť `pushed-off-sideways`. J je na začátku 0 a kyv teď prochází středem, který referenční běh míjí o 0,0127 délky závěsu. Nejbližší vypsaný stav leží přesto 0,0015 daleko, protože stavy jsou od sebe 0,05 s.
4. Spusť `southern-hemisphere` a porovnej jeho konec s koncem referenčního běhu: znaménko změní jen y a y′.
5. Spusť `fastest-and-coarsest`. Dvanáct kroků, které jsou na tento pohyb příliš dlouhé, ztratí polovinu energie, a přece je každý z nich správný Rungeův–Kuttův krok. Soudce běh přijme, protože posuzuje kroky, a ne to, jak dobře sledují kyvadlo.
6. Spusť rozbité varianty a přečti si, co o každém stavu říká nezávislý soudce.

## teaching

Nech třídu nejdřív hádat, kterým směrem se rovina stáčí v Praze, v Nairobi a v Sydney. Pak se zeptej,
co se zachovává. Většina řekne, že moment hybnosti, a varianta, která ho vypisuje v soustavě podlahy,
ukáže, že kolísá se závažím. Pátý pokus si nech na konec, protože odděluje dvě otázky, které
se snadno pletou: zda počítač udělal, co říká metoda, a zda metoda říká, co dělá příroda. Na první
odpovídá balíček. Na druhou odpovídá tabule, kde naměřená rychlost stáčení stojí vedle Ω·sin φ.

## accessibility

Výsledkem je tabulka s jedním řádkem na stav, takže se pohyb dá číst v číslech i bez obrázku. Každý
krok má popisek s číslem stavu, časem, polohou, energií a J. Závaží je plný kotouč na konci úsečky
vedené ze středu, takže jeho poloha nezávisí na barvě. Posuvník Krok se ovládá šipkami.

## objective.plane-turns

Změřit, jak rychle se rovina kyvu stáčí, a porovnat to s Ω sin φ v několika zeměpisných šířkách.

## objective.half-swing-shortened

Vidět, jak v těchto rovnicích samotná Coriolisova síla zkracuje dobu kyvu z π/ω₀ na π/√(ω₀² + Ωz²), tedy o hodnotu stejného řádu, o jakou by ji změnila odstředivá síla, kterou vynechávají.

## objective.two-kept-quantities

Najít dvě veličiny, které rovnice v otáčející se soustavě zachovávají, energii a J = xy′ − yx′ + Ωz r², a sledovat, že se nemění.

## misconception.a-force-in-space

Rovinu kyvu žádná síla neotáčí. Na pólu zůstává rovina v prostoru na místě a otáčí se podlaha; v soustavě podlahy se totéž stáčení připisuje Coriolisově síle.

## misconception.full-rate-everywhere

Rovina se nestáčí všude plnou rychlostí Země; stáčí ji jen svislá složka Ω sin φ, takže na rovníku se nestáčí vůbec.

## misconception.coriolis-gives-energy

Coriolisova síla energii závaží nemění, protože je stále kolmá k jeho rychlosti.
