---
schema: algoglyph.i18n/v1
id: critical-path
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:bfbcf6ab87bc0dc6"
  summary: "sha256:0249aff7ec987010"
  explanation: "sha256:e6479ca3bb30e853"
  complexity: "sha256:2f838c97687d0598"
  exercise.trust-the-last-predecessor: "sha256:07ddf3a57c528857"
  exercise.finish-with-the-last-successor: "sha256:a706bdc7830f5944"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.tasks-that-wait-without-a-cycle: "sha256:778dceb9385ca424"
  property.starts-are-longest-waits: "sha256:edaaf91cdddb06aa"
  property.slack-is-what-does-no-harm: "sha256:58b158dbbc67240c"
  property.a-path-explains-the-length: "sha256:b374992f7b4d1740"
  property.two-passes-replay: "sha256:3304ed26ebad9c77"
  formal.scope: "sha256:75a3c271413828f9"
  param.durations: "sha256:4b6bb831661ea156"
  param.edges: "sha256:11b5b79e0b588a3e"
  motivation: "sha256:031653a0e1aefd2b"
  steps: "sha256:362ab4213a8ca372"
  complexity-interpretation: "sha256:0dc056a2ce5fcaf8"
  experiment: "sha256:57bdca09d572bf2c"
  teaching: "sha256:a17a1e8becff5280"
  accessibility: "sha256:7af0d81573655682"
  objective.two-passes: "sha256:c3abb7738ca9ee9d"
  objective.find-the-critical: "sha256:a8656db87a1a7340"
  objective.why-a-delay-spreads: "sha256:410932c1fe8e9b23"
  misconception.most-tasks: "sha256:bab5b4d96421c11a"
  misconception.any-critical-task: "sha256:d7a2c409d5710cb8"
  misconception.slack-of-its-own: "sha256:92abb8ecdcc99214"
identical:
  - complexity
---

## title

Kritická cesta

## summary

Naplánuje úlohy, které na sebe čekají: dopředný průchod dá každé nejdřívější začátek, zpětný nejpozdější,
který nic nezdrží, a jak dlouho projekt trvá, rozhodují úlohy, u nichž se oba shodují.

## explanation

Hrana [a, b] říká, že úloha b začne až po skončení úlohy a. Dopředný průchod bere úlohy v topologickém
pořadí a každou začne, když skončí její poslední předchůdce; `length` je nejpozdější konec. Zpětný průchod
jde opačně a dovolí každé úloze skončit, až když musí začít první z jejích následovníků. `slack` je čas mezi
oběma začátky, `critical` uvádí úlohy, které žádný nemají, a `path` je jeden jejich řetěz, který na sebe
navazuje od začátku projektu do konce. Každý řádek `steps` je jedna úloha v jednom z průchodů se začátkem
a koncem, které jí průchod dává.

## complexity

O(V + E)

## motivation

Dům nedostane střechu dřív než zdi, zahrada však počká. Na konci padesátých let takto plánovala společnost
DuPont odstávky svých závodů: které ze stovek prací rozhodují o termínu a které se mohou opozdit, aniž si
toho někdo všimne? Morgan Walker a James Kelley odpověděli dvěma průchody plánem.

## steps

1. Zapište úlohy do řady tak, aby každá stála za všemi, na které čeká.
2. Jděte zleva doprava. Úloha začne, když skončí poslední z úloh, na které čeká, nebo v čase 0, když nečeká na žádnou.
3. Nejpozdější konec je délka projektu.
4. Jděte zprava doleva. Úloha smí skončit nejpozději tehdy, kdy musí začít první z úloh, které na ni čekají, nebo na konci projektu, když nečeká žádná.
5. Odečtěte oba začátky. Kritické jsou úlohy, u kterých mezi nimi nic nezbývá.

```math
s_v = \max_{u \to v} (s_u + t_u), \qquad l_v = \min_{v \to w} l_w - t_v, \qquad r_v = l_v - s_v
```

Nejdřívější začátek s úlohy je nejpozdější konec úloh, na které čeká, každé s jejím trváním t.
Nejpozdější začátek l je první nejpozdější začátek úloh, které čekají na ni, minus její trvání. Rezerva
r je to, co leží mezi nimi.

## complexity-interpretation

Každý průchod se podívá na každou úlohu a každé čekání jednou, takže dvakrát větší plán trvá dvakrát déle.
Proto se dá plán po každé drobné změně spočítat znovu a nemusí se udržovat ručně.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/critical-path?lang=cs) a spusťte níže
uvedený požadavek. Obě cesty z úlohy 0 do úlohy 3 trvají stejně dlouho, kritické jsou tedy všechny čtyři.
Zkraťte úlohu 1 a délka zůstane; získáte jen její rezervu. Zkraťte i úlohu 2 a konec se posune.

```json input
{"durations":[1,3,3,1],"edges":[[0,1],[0,2],[1,3],[2,3]]}
```

## teaching

Naplánujte snídani: čaj, vejce, toast, stůl. Studenti najdou kritický řetěz citem a potom ho ověří oběma
průchody. První rozbité cvičení nechá úlohu začít dřív, než skončí jeden z jejích předchůdců. Druhé ponechá
začátky správně a vymyslí si rezervu tam, kde žádná není, což je dražší chyba.

## accessibility

Stopa je tabulka s jedním řádkem na úlohu a průchod: její začátek a konec. Kritické úlohy jsou vypsané čísly
a mají rezervu 0, nikdy jen jinou barvu. Tabule uvádí délku projektu a počet kritických úloh v textu a její
jezdce fungují z klávesnice.

## objective.two-passes

Provést dopředný průchod, který určí každé úloze nejdřívější začátek, a zpětný, který jí dá rezervu.

## objective.find-the-critical

Poznat kritické úlohy, tedy ty bez rezervy, a těsné závislosti mezi nimi.

## objective.why-a-delay-spreads

Vysvětlit, proč zdržení kritické úlohy zdrží o stejný čas celý projekt, zatímco každá jiná se může opozdit
o svou rezervu.

## misconception.most-tasks

Kritická cesta je ta s nejvíce úlohami; je to však ta, která trvá nejdéle, a jediná dlouhá úloha převáží
mnoho krátkých.

## misconception.any-critical-task

Zkrácením kterékoli kritické úlohy se zkrátí projekt; když je však jiný řetěz stejně dlouhý, drží konec na
místě dál.

## misconception.slack-of-its-own

Rezerva patří jen své úloze; úlohy na jednom řetězu ji však sdílejí, a co spotřebuje první, to už dalším
nezbude.

## exercise.trust-the-last-predecessor

Nechte úlohu začít, když skončí předchůdce, na kterého se výpočet podíval naposled, ať ostatní říkají
cokoli, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Které čekání je tu
porušené?

## exercise.finish-with-the-last-successor

Ve zpětném průchodu nechte o nejpozdějším konci rozhodnout následovníka, na kterého se výpočet podíval
naposled. Která úloha si teď myslí, že se může opozdit?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.tasks-that-wait-without-a-cycle

durations je seznam 1 až 300 celých čísel od 0 do 1 000 000 a edges je seznam nejvýš 3 000 dvojic [dřív,
později] úloh číslovaných od 0, bez cyklu.

## property.starts-are-longest-waits

každá úloha začne, jakmile skončí nejdelší řetěz úloh, na které čeká

## property.slack-is-what-does-no-harm

každá úloha smí skončit tak pozdě, jak dovolí nejdelší řetěz po ní, její rezerva je čas mezi tím a kritické
jsou úlohy, které žádnou nemají

## property.a-path-explains-the-length

délka je nejdelší řetěz úloh a cesta je takový řetěz, v němž každá úloha čeká na předchozí

## property.two-passes-replay

kroky jsou dopředný průchod v popsaném pořadí a zpětný v opačném, v každém jeden řádek na úlohu

## formal.scope

Lean dokazuje, že řetěz čekajících úloh omezuje délku každého rozvrhu zdola, takže rozvrh stejně dlouhý jako
takový řetěz je nejkratší a úlohy řetězu se v něm nemohou opozdit, a ověřuje toto osvědčení u každého
referenčního případu; nic nedokazuje, že takový řetěz vždy existuje, ani že algorithm.rhai počítá právě
tento model.

## param.durations

jak dlouho každá úloha trvá, 0 až 1 000 000; úlohy jsou číslované od 0

## param.edges

[a, b]: úloha b čeká na úlohu a; bez cyklu
