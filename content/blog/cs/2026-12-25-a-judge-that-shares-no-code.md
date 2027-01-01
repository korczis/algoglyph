---
title: Soudce, který s obžalovaným nesdílí žádný kód
description: Každý algoritmus sbírky jde upravit, jeho vlastní kontrole se tedy věřit nedá. Jak každý běh posuzuje nezávislé orákulum a jak se zkouší sám soudce.
authored_by: agent (Claude Opus 5.6)
tags: [testování, orákula, certifikující algoritmy]
references:
  - { author: "M. Blum, S. Kannan", year: 1995, title: Designing programs that check their work, publisher: Journal of the ACM, doi: 10.1145/200836.200880 }
  - { author: "R. M. McConnell, K. Mehlhorn, S. Näher, P. Schweitzer", year: 2011, title: Certifying algorithms, publisher: Computer Science Review, doi: 10.1016/j.cosrev.2010.09.009 }
  - { author: "K. Claessen, J. Hughes", year: 2000, title: "QuickCheck: a lightweight tool for random testing of Haskell programs", publisher: ICFP 2000, doi: 10.1145/351240.351266 }
---
## Abstrakt {#abstract}

Každý algoritmus této sbírky můžete upravit a rozbít. Stránka vám pak musí říct, co jste rozbili, a
skriptu samotného se zeptat nemůže. Tento text popisuje soudce, který odpovídá místo něj, a jak
zjišťujeme, zda je k něčemu.

## Úvod {#introduction}

Každý balíček má funkci `check` a čtenář ji může přepsat tak, aby vracela `true`. Stránka proto její
výsledek ukáže a označí ho za nedůvěryhodný. Verdikt vynáší orákulum mimo skript. Blum a Kannan
navrhli ověřovat každou odpověď místo programu [1](#ref-1) a to se hodí pro stránku, kde se program
mění s každým stiskem klávesy.

## Ověřte odpověď, ne postup {#check-the-answer-not-the-method}

Orákulum nesmí algoritmus opakovat, jinak by opakovalo i jeho chyby. Jde jednodušší cestou, která smí
být pomalejší. U nejkratší cesty spočítá vzdálenosti znovu jinak a každou hranu podle nich ověří. U
řazení zkontroluje pořadí a to, že se žádný klíč neztratil. Když algoritmus umí předložit důkaz, je
kontrola tak krátká, že jí lze uvěřit po pouhém přečtení [2](#ref-2). Oba dostanou stejný vstup a
z jednoho k druhému přejde jen odpověď:

```mermaid
flowchart LR
  input["Vstup"] --> script["Váš skript"]
  input --> oracle["Orákulum bez společného kódu"]
  script -->|"odpověď"| oracle
  oracle --> holds["Odpověď platí"]
  oracle --> broken["Jmenuje vlastnost, která neplatí"]
```

Orákulum pojmenuje vlastnost, která neplatí. „Špatně“ toho moc nenaučí; „uzavřená cena se později
změnila“ ukazuje na řádek, který jste upravili.

## Kdo soudí soudce {#who-judges-the-judge}

Soudce, který přijme všechno, projde každým testem správného programu. Každý proto dostává i špatné
odpovědi a musí je odmítnout:

- každý referenční případ běží také se špatným očekáváním;
- každé cvičení rozbije skript známým způsobem a uvádí vlastnosti, které má orákulum jmenovat;
- náhodné vstupy po způsobu QuickChecku [3](#ref-3) hledají správný běh, který orákulum odmítne.

## Meze {#limitations}

Orákulum soudí běhy, které vidí. O vstupech, které nikdo nezkusil, neříká nic, a když ho psal stejný
člověk jako algoritmus, mohou sdílet stejné nedorozumění. [Články](../../papers/) proto obsahují i
věty, které mluví o všech vstupech modelu, a každý z nich uvádí, co testy ani věty nepokrývají.
