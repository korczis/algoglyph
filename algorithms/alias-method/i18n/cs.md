---
schema: algoglyph.i18n/v1
id: alias-method
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:69da8e988122daba"
  summary: "sha256:a751cd3e0b92e812"
  explanation: "sha256:c088acf241f33847"
  complexity: "sha256:f30b410d859a3f14"
  exercise.debt-forgotten: "sha256:24e7787375f56142"
  exercise.check-lies: "sha256:e7446c79a7a67cb9"
  precondition.weights-of-a-die: "sha256:67360e9e65b76188"
  precondition.uniforms-below-one: "sha256:0b0add65493e575b"
  property.shares-of-the-weights: "sha256:0fc48be7911a7f0b"
  property.every-column-once: "sha256:e878a0af4269d8e7"
  property.draws-by-the-table: "sha256:03887c09b31ebcee"
  formal.scope: "sha256:e48a63832c7c9434"
  param.uniforms: "sha256:78c9632438327777"
  param.weights: "sha256:a1c32ea1403a65e4"
  motivation: "sha256:51119da19574c0c7"
  steps: "sha256:25feb6679a388976"
  complexity-interpretation: "sha256:03e0bb65f1cfbc88"
  experiment: "sha256:b931447e2ad4ab15"
  teaching: "sha256:b1bc45b42cc1bfb2"
  accessibility: "sha256:c537616c3cb1201f"
  objective.two-are-enough: "sha256:4444157f5d19dbd0"
  objective.table-by-hand: "sha256:e937e98100294471"
  objective.when-it-pays: "sha256:d016647a578a52a3"
  misconception.approximation: "sha256:a4a5d592391a65cd"
  misconception.one-table: "sha256:770feba80e6422d2"
  misconception.two-numbers-needed: "sha256:1b405a94126710e6"
---

## title

Aliasová metoda

## summary

Falešná kostka o libovolném počtu stran hozená jedním krokem, podle tabulky sloupců po dvou položkách.

## explanation

Váhy se přepočítají tak, aby měly průměr 1. Položka pod 1 je chudá, ostatní jsou bohaté. Dokud je nějaká chudá, dostane sloupec pro sebe: vyplní část, kterou má, zbytek vyplní bohatá a o tolik má méně, čímž může sama zchudnout. Na konci je každý sloupec plný a drží nejvýš dvě položky: svou vlastní do výšky `keep` a nad ní `alias`. Při losování vybere jedno číslo od 0 do 1, vynásobené počtem sloupců, svou celou částí sloupec a zbytkem rozhodne mezi oběma. `steps` drží sloupce v pořadí, v jakém se plnily, a `drawn` položku pro každé z `uniforms`.

## complexity

O(n) na stavbu tabulky pro n položek, O(1) na každé losování

## exercise.debt-forgotten

Nech bohatou položku za doplněný sloupec nic nezaplatit, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Bohatá položka se pak losuje příliš často.

## exercise.check-lies

Obrať porovnání při losování a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.weights-of-a-die

weights je 1 až 1024 čísel od 0 do 1e9 a nejsou všechna 0.

## precondition.uniforms-below-one

uniforms je nejvýš 4096 čísel od 0 těsně pod 1.

## property.shares-of-the-weights

tabulka losuje každou položku z tak velké části úsečky, jaký díl všech vah má

## property.every-column-once

kroky naplní každý sloupec jednou, tak jak ho tabulka má, a položka, která platí, se nepřečerpá

## property.draws-by-the-table

každé losování je položka, na kterou jeho číslo padne

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, který plní sloupce ze dvou zásobníků a losuje stejně jako skript, a pro libovolné váhy od 0 výš, které nejsou všechny 0: že krok smyčky žádnou váhu nevytvoří ani neztratí, že se smyčka nikdy nezasekne a skončí nejvýš po tolika krocích, kolik je položek, že hotová tabulka má pro každou položku právě jeden sloupec s vlastní částí od 0 do 1 a s některou položkou seznamu nad ní a že dává každé položce přesně její přepočtenou váhu; že číslo od 0 do 1 padne do jednoho sloupce a v jeho první části dá vlastní položku a ve zbytku tu druhou; že délky úseků, které dávají jednu položku, se sečtou na její podíl na vahách, takže položka bez váhy nikdy nepadne; a že v každém referenčním případu má každá položka z tabulky přesně svůj díl. Tabulky případů vznikly odděleně a mohou položky párovat jinak. Nic nedokazuje cokoli o zaokrouhlování, že jsou zadaná čísla rovnoměrná a nezávislá, ani to, že skript v Rhai počítá tento model.

## param.weights

váha každé položky, 1 až 1024 čísel od 0 do 1e9, ne všechna 0; součet nemusí být 1

## param.uniforms

jedno číslo od 0 těsně pod 1 pro každé losování, nejvýš 4096

## motivation

Slovo losované podle toho, jak je časté, stránka podle svého pořadí, zrno podle velikosti: programy vybírají
z nestejných šancí pořád a často z týchž. Čas na přípravu pak proti času jedné volby nic neznamená.

## steps

1. Přepočítej váhy na průměr 1 a rozděl položky na chudé, pod 1, a bohaté.
2. Vezmi chudou. Její sloupec drží, co má, a bohatá ho doplní a zaplatí za to.
3. Má-li teď bohatá méně než 1, zařaď ji mezi chudé. Pokračuj, dokud nějaká chudá zbývá.
4. Co zbude, po 1 na každou, dostane vlastní sloupec.
5. Při losování ať jedno číslo vybere sloupec a jeho zbytek jednu ze dvou položek v něm.

```math
s_i = \frac{n\,w_i}{\sum_j w_j}
```

Po přepočtu má položka svou váhu w krát počet položek n lomeno součet všech vah, takže průměr je 1.

## complexity-interpretation

Každé kolo stavby dokončí jeden sloupec, takže skončí po tolika kolech, kolik je položek. Losování na jejich
počtu vůbec nezávisí: jeden součin, jeden pohled, jedno porovnání.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/alias-method) a spusť požadavek níže,
čtyři položky s vahami 1 až 4. První naplněný sloupec patří položce 1, která si z něj nechá 0,8; zbytek je
položka 3, počítáno od 0. Číslo 0,2 padne do prvního sloupce, do 0,8 jeho výšky, nad těch 0,4, které si
nechává jeho vlastní položka, a vylosuje položku 3.

```json input
{"weights":[1,2,3,4],"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95]}
```

## teaching

Dejte každé skupině proužky papíru dlouhé jako váhy a sloupce jedné délky. Ať proužky rozstříhá tak, aby
každý sloupec byl plný a měl nejvýš dva kusy. Metodu najdou sami a uvidí, že tabulek je víc než jedna.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na sloupec s jeho vlastním dílem, aliasem a tím, co aliasu
zbývá, a obrázek díly čísluje, takže nic nezávisí na barvě. Posuvník kroků prochází sloupce šipkami.

## objective.two-are-enough

Vysvětlit, proč vždy stačí sloupce po dvou položkách.

## objective.table-by-hand

Postavit tabulku pro několik vah ručně.

## objective.when-it-pays

Říct, kdy se stavba tabulky vyplatí a kdy hledání v součtech.

## misconception.approximation

Tabulka není přiblížení; až na zaokrouhlení má každá položka přesně svůj díl.

## misconception.one-table

Tabulka není jediná; jiné pořadí párování dá jiné sloupce a stejné díly.

## misconception.two-numbers-needed

Na losování stačí jedno číslo; jeho celá část vybere sloupec a zbytek rozhodne v něm.
