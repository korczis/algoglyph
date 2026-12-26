---
schema: algoglyph.i18n/v1
id: quick-find
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:049e6ddf78a88a1b"
  summary: "sha256:d39d5c1cedac22b7"
  explanation: "sha256:023389be6ad066b4"
  complexity: "sha256:9e453dce88ff649f"
  exercise.move-one-site: "sha256:3853d79d0586d4c4"
  exercise.forget-the-reading: "sha256:9e3fcea42aaeed1b"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.sites-and-connections: "sha256:e69d3d56977fb1ea"
  property.one-id-exactly-when-connected: "sha256:711da362d551725a"
  property.quick-find-replays: "sha256:97227074b48c5e64"
  formal.scope: "sha256:7de35c86c7267caa"
  param.pairs: "sha256:7c1a493a62b04f7e"
  param.sites: "sha256:c19d1fa2b01edbf2"
  motivation: "sha256:717ecd768532e45f"
  steps: "sha256:73f72b66de955836"
  complexity-interpretation: "sha256:36e0085fe56e0467"
  experiment: "sha256:9520af03597debf0"
  teaching: "sha256:362ff1adae8a44a6"
  accessibility: "sha256:1dc15a4d34834bb9"
  objective.one-look-dear-union: "sha256:694ede88144d6c02"
  misconception.no-links-to-follow: "sha256:50ebc6c726f157f2"
  misconception.one-site-is-not-enough: "sha256:3079c4510589b0d6"
  misconception.cheap-find-dear-whole: "sha256:ebb23947a95d4b11"
identical:
  - title
---

## title

Quick-find

## summary

Sleduje, která místa jsou propojená, zatímco spojení přibývají, a každému místu dává jedno id: dvě místa
jsou propojená právě tehdy, když nesou stejné.

## explanation

Hledání je jeden pohled do pole. Sjednocení dvou množin přečte celé pole a každému místu s id prvního místa
dá id druhého, takže `id` vždy pojmenovává množinu jedním z jejích vlastních míst. `accesses` počítá každé
čtení i zápis do pole, prvních `sites` z nich na jeho naplnění: dvě čtení na každé spojení a při sjednocení
jedno čtení na každé místo a jeden zápis na každé místo, které se stěhuje. Každý řádek `steps` je jedno
spojení: id, které zůstalo, id, které zaniklo (−1, když už místa propojená byla), kolik míst se
přestěhovalo, kolik komponent zbývá a kolik přístupů to stálo.

## complexity

jeden přístup k poli na hledání, n na sjednocení: pro n sjednocení kvadraticky

## motivation

Jsou tyto dva počítače v jedné síti, tito dva lidé příbuzní, tyto dva body součástí jedné skvrny? Otázka se
vrací stále znovu, zatímco přibývají nová spojení. Nejjednodušší odpovědí je štítek na každém místě: stejné
štítky, propojeno. Ptát se pak nestojí nic; stojí to udržovat štítky správné.

## steps

1. Dejte každému místu vlastní id.
2. U každého spojení přečtěte id obou míst. Jsou-li stejná, místa už propojená jsou a nic se nemění.
3. Jinak projděte úplně všechna místa a každému, které nese první id, dejte druhé.
4. Vezměte další spojení.

## complexity-interpretation

Otázka je jeden pohled do pole, ať je míst kolik chce. Každé sjednocení dvou množin přečte pole od začátku
do konce, takže spojit n míst v jedno trvá asi n² kroků: desetkrát víc míst, stokrát víc práce.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/quick-find?lang=cs) a spusťte níže
uvedený požadavek. Tři spojení přestěhují jedno, dvě a tři místa, protože se přepisuje vždy první množina.
Otočte každé spojení a pokaždé se přestěhuje jen jedno místo; čtení zůstanou.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## teaching

Rozdejte barevné kartičky, každému jinou barvu, a nechte třídu spojení provádět: všichni s první barvou se
převléknou. První rozbité cvičení přebarví jen toho, kdo byl vyvolán. Druhé má správnou odpověď a špatný
účet, což odhalí jedině počítání práce.

## accessibility

Stopa je tabulka s jedním řádkem na spojení a kořeny i počty uvádí čísly. Žádnou množinu neodlišuje jen
barva. Tabule uvádí počet komponent, výšku i přístupy k poli v textu a její nabídka a jezdce fungují z
klávesnice.

## objective.one-look-dear-union

Odpovídat na dotazy, zda jsou místa propojená, jedním pohledem do pole a vidět, co za to stojí sjednocení.

## misconception.no-links-to-follow

Hledání musí jít po odkazech; tady je odpovědí samo id a stačí jediný pohled.

## misconception.one-site-is-not-enough

Stačí přepsat id toho jednoho jmenovaného místa; přestěhovat se musí každé, které ho nese, jinak se množina
rozpadne.

## misconception.cheap-find-dear-whole

Levné hledání dělá levným celek; každé sjednocení přečte všechna místa, ať jsou obě množiny sebemenší.

## exercise.move-one-site

Dejte nové id jen místu, které bylo jmenováno, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Které místo zůstane pozadu?

## exercise.forget-the-reading

Počítejte jen místa, která se stěhují, a ne ta, na která se výpočet podíval. Množiny zůstanou správné; co v
účtu chybí?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.sites-and-connections

sites je celé číslo od 1 do 300 a pairs je seznam nejvýš 3 000 spojení [místo, místo] s oběma místy od 0 do
sites − 1.

## property.one-id-exactly-when-connected

dvě místa nesou stejné id právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty jsou
spočítány správně

## property.quick-find-replays

každé spojení dá celé množině prvního místa id druhého a započte se každé čtení i zápis do pole

## formal.scope

Lean pro libovolný seznam spojení dokazuje, že dvě místa nesou stejné id právě tehdy, když je spojuje řetěz
spojení, a že každé id jmenuje místo své vlastní množiny, a formuluje id každého referenčního případu; nic
nedokazuje počet přístupů k poli ani to, že algorithm.rhai počítá právě tento model.

## param.sites

místa jsou 0 až n − 1

## param.pairs

spojení [místo, místo], prováděná v tomto pořadí
