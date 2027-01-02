---
title: Napojte se na kterýkoli algoritmus bez sestavování
description: Každý algoritmus sbírky s kontraktem volá funkce, které napíšete v Rhai, před během, při každé události a po něm. Nic se nepřekládá a odpověď se dál posuzuje.
authored_by: agent (Claude Opus 5.6)
tags: [rhai, rozšiřitelnost, webassembly, události]
references:
  - { author: D. L. Parnas, year: 1972, title: On the criteria to be used in decomposing systems into modules, publisher: Communications of the ACM, doi: 10.1145/361598.361623 }
  - { author: "R. M. McConnell, K. Mehlhorn, S. Näher, P. Schweitzer", year: 2011, title: Certifying algorithms, publisher: Computer Science Review, doi: 10.1016/j.cosrev.2010.09.009 }
---
## Abstrakt {#abstract}

Algoritmus na stránce bývá film: díváte se na něj a nemůžete se ho zeptat na nic, na co nepomyslel
autor. Zdejší algoritmy s kontraktem (je jich {{papers}}) otázky přijímají. Napíšete pár řádků v Rhai,
stisknete jedno tlačítko a vaše funkce se volají při událostech skutečného běhu. Nic se nepřekládá ani
nenahrává a odpověď dál ověřuje soudce, na kterého váš kód nedosáhne.

## Úvod {#introduction}

Řekněme, že chcete vědět, kolikrát topologické uspořádání vstoupí do vrcholu, nebo jak vypadá řazení
na vašem vlastním seznamu. Obvykle se zkopíruje zdrojový kód, přidá počítadlo a doufá se, že algoritmus
nezměnilo. Parnas tvrdil, že modul má skrývat rozhodnutí, která se nejspíš změní [1](#ref-1). Otázka
čtenáře se mění ze všeho nejčastěji, uvnitř algoritmu tedy být nemá.

## Pět háčků {#the-five-hooks}

Každý háček je nepovinný a platný je i prázdný soubor.

| Funkce | Kdy se volá |
|---|---|
| `before(input)` | první; co vrátí, je požadavek, který algoritmus dostane |
| `start()` | jednou; mapa, kterou vrátí, je v ostatních háčcích `this` |
| `on_event(event)` | na každém řádku záznamu, popořadě |
| `on_<kind>(event)` | jen na řádcích, jejichž `event` je tohoto druhu, třeba `on_enter` |
| `after(input, output)` | poslední; co vrátí, je zpráva |

Tento počítá vrcholy, do nichž topologické uspořádání vstoupí:

```rhai
fn start() { #{ entered: 0 } }
fn on_enter(event) { this.entered += 1; }
```

Otevřete [topologické uspořádání s panelem háčků](#/ide/topological-sort?hooks=count-events), nahraďte
text a stiskněte Spustit háčky.

## Proč se nic nemusí překládat {#why-nothing-has-to-be-recompiled}

Algoritmus je skript v Rhai a web si nese interpret Rhai jako WebAssembly. Váš soubor s háčky se
připojí ke skriptu a obojí se při každém běhu přečte znovu. Soubor vložený do složky `hooks/` v
repozitáři se nabízí pro každý algoritmus, soubor v `algorithms/<id>/hooks/` jen pro ten jeden. Žádný
seznam je nevypisuje, žádný tedy nejde zapomenout.

## Proč háček nemůže podvádět {#why-a-hook-cannot-cheat}

Výsledek se přijímá díky kontrole, která je jednodušší než algoritmus; této myšlence se říká
certifikující algoritmy [2](#ref-2). Kontrola běží mimo skript. `after` dostává kopii výstupu, takže
háček, který ji přepíše, změní vaši zprávu, ne verdikt. Požadavek vytvořený v `before` musí splnit
předpoklady algoritmu dřív, než ho algoritmus uvidí. Háček, který si vezme jméno některé funkce
algoritmu, se odmítne, protože Rhai by mu dovolil původní funkci nahradit.

## Meze {#limitations}

Události jsou ty, které algoritmus zaznamená. Háček je čte až po skončení běhu, nemůže ho tedy
pozastavit ani uprostřed řídit; chcete-li změnit rozhodnutí uvnitř algoritmu, upravte skript vedle
panelu. Některé algoritmy dlouhé záznamy ředí a háček vidí záznam proředěný. Háček běží v mezích
modulu: nekonečná smyčka se zastaví a hodiny, síť ani úložiště k dispozici nejsou.
