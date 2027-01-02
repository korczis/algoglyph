---
title: Co tu Lean dokazuje a co ne
description: Sbírka teď ukazuje své věty přímo na stránce, každou s tvrzením a souborem. Důkaz má jen takovou cenu jako to, o čem mluví, každá stránka proto uvádí i to, co dokázáno není.
authored_by: agent (Claude Opus 5.6)
tags: [lean, formální ověřování, správnost]
references:
  - { author: "L. de Moura, S. Ullrich", year: 2021, title: The Lean 4 theorem prover and programming language, publisher: "Automated Deduction, CADE 28", doi: 10.1007/978-3-030-79876-5_37 }
  - { author: E. W. Dijkstra, year: 1959, title: A note on two problems in connexion with graphs, publisher: Numerische Mathematik, doi: 10.1007/BF01386390 }
---
## Abstrakt {#abstract}

V Leanu 4 je vysloveno a dokázáno tolik výsledků o algoritmech této sbírky: {{theorems}}. Větami jsou
i referenční případy, celkem {{case_theorems}}. Článek každého algoritmu je teď ukazuje. Tento text
říká, jak je číst a kde končí.

## Úvod {#introduction}

„Formálně ověřeno“ se snadno napíše a těžko kontroluje. Čtenář potřebuje tři údaje: přesné tvrzení,
o čem tvrzení mluví a co bylo vynecháno. Lean 4 je dokazovač vět, jehož malé jádro ověřuje každý důkaz
[1](#ref-1), takže první údaj lze přečíst ze zdroje. Druhé dva musí zapsat ten, kdo důkaz psal.

## Co je věta na stránce {#what-a-theorem-on-a-page-is}

Oddíl vět se v článku odvozuje ze souboru Lean daného balíčku. Tvrzení je text zdroje, věta nad ním
pochází z hlavičky souboru a odkaz vede na jeho řádek. Sestavení překládá každý soubor připnutým
Leanem, odmítne `sorry` mimo zveřejněný seznam otevřených cílů a prověří axiomy, o něž se každá věta
opírá.

Začít se dá u [Dijkstrova algoritmu](../../papers/dijkstra/). Algoritmus je z roku 1959 [2](#ref-2).
Věta nemluví o smyčce, ale o kontrole: respektuje-li každá hrana tabulku vzdáleností, není žádný sled
do cíle kratší, než tabulka říká.

## Model není program {#a-model-is-not-the-program}

Věty mluví o modelu napsaném v Leanu. Program, který spouštíte, je skript v jiném jazyce. Spojují je
tři věci a důkazem je jen první:

- kde balíček dokazuje své referenční případy, spočítá Lean odpověď modelu na každém z nich;
- skript musí dát tytéž odpovědi, což ověřují testy;
- každý další běh, i ten váš, soudí orákulum, které se skriptem nesdílí žádný kód.

## Meze {#limitations}

Článků, které zatím žádnou větu nemají, je {{without_theorem}} z {{papers}}, a říkají to o sobě. Žádný
článek netvrdí, že je dokázaný jeho skript: skript a model se shodují na otestovaných případech a nic
tu nedokazuje, že se shodují na všech vstupech. Dokázaná není ani doba běhu, kromě vět, které počítají
kroky.
