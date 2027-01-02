---
schema: algoglyph.i18n/v1
id: merkle-tree
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:6e371168d4c50f6f"
  summary: "sha256:6b301179aafac0ee"
  explanation: "sha256:86ce77a760488006"
  complexity: "sha256:0498ef0ea24943a2"
  exercise.ask-the-left-child-twice: "sha256:8b8b70a368fa58e2"
  exercise.audit-without-anchors: "sha256:3c3bf17762e0596e"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.replicas-and-a-log: "sha256:2ded233f145a8f0f"
  property.roots-rehashed: "sha256:cd014db0224e2018"
  property.repair-finds-the-differences: "sha256:038bf240ed191b2b"
  property.proofs-climb-to-the-root: "sha256:912658970105cf0a"
  property.audit-finds-the-tampering: "sha256:e9f07a331c4fe3df"
  property.descent-trace-replays: "sha256:2b39b732784f5413"
  formal.scope: "sha256:29c15be5fb25017b"
  param.blocks: "sha256:0cc9f31f18594c62"
  param.copy: "sha256:d696c4702f2efc51"
  param.entry: "sha256:913868a7be732141"
  param.log: "sha256:3e1b35bbb8b577da"
  param.tamper: "sha256:1690877c1a1ac8e0"
  motivation: "sha256:1814586aa04067fa"
  steps: "sha256:2c92e30cef3f279a"
  complexity-interpretation: "sha256:375e7637e0da3bfe"
  experiment: "sha256:ea9ee318c96537ae"
  teaching: "sha256:0ee0785129608ca3"
  accessibility: "sha256:6babd9e4696f1c8d"
  objective.repair-top-down: "sha256:b7d586b40b2898e5"
  objective.cost-of-half-a-digest: "sha256:3e7905b46419985f"
  objective.edit-or-rewrite: "sha256:a0cada0d807a5458"
  misconception.compare-every-block: "sha256:472c2efb10480291"
  misconception.chain-alone-is-proof: "sha256:5fafc5e95c3f2ed7"
  misconception.equal-digests-equal-blocks: "sha256:01775e532d0c68f1"
---

## title

Merkleův strom a řetěz otisků

## summary

Zahašuje n bloků po dvojicích až k jedinému kořeni, takže replika najde odlišné bloky sestupem jen tam,
kde se otisky liší, a krátký seznam sourozenců dokáže jeden blok vůči kořeni; a zapečetí záznam jako
řetěz otisků, takže auditor najde položku, se kterou někdo manipuloval.

## explanation

Každý otisk je SHA-256 jednoho záznamu o 32 bajtech, osmi 32bitových slovech, big-endian. List hašuje
slovo 0x6c656166 („leaf“), index bloku a jeho šest slov. Rodič hašuje prvních 128 bitů otisku levého
potomka a potom pravého, takže strom drží pohromadě 128bitový otisk: najít kolizi stojí asi 2^64 práce,
ne 2^128. Článek řetězu hašuje prvních 128 bitů předchozího článku (před položkou 0 nuly) se čtyřmi
slovy položky.

`blocks` jsou data repliky A a `copy` repliky B, u obou stejná mocnina dvou bloků. B porovná kořen a pod
každým odlišným otiskem oba potomky: `compared` tyto otisky počítá, `all_digests` je počet otisků celého
stromu. `transferred` uvádí bloky, ke kterým sestup dojde, a `repaired_root` je kořen B po jejich
nahrazení bloky z A. `proofs[i]` uvádí otisky sourozenců bloku i od jeho listu ke kořeni. `steps` má
jeden řádek na porovnaný otisk: úroveň nad listy, uzel, prvních osm číslic obou otisků a zjištění.

`heads` jsou otisky řetězu tak, jak si je auditor uložil, než se převrátil jeden bit prvního slova
položky `entry`. `tamper` "edit" nechá uložené otisky být, "rewrite" je od této položky všechny
přepočítá a "none" nezmění nic. `found_alone` je první položka, jejíž uložený otisk nesouhlasí
s přepočtem, `found` první, která nesouhlasí s přepočtem nebo s uschovaným otiskem, a −1 znamená žádnou:
přepsání najdou jen uschované otisky.

## complexity

O(d log n) otisků na nalezení d odlišných bloků z n; O(n) na audit řetězu o n článcích

## motivation

Dvě datová centra drží tentýž milion souborů a jednomu uniklo několik změn. Poslat všechno znovu nejde a
ptát se na každý soubor také ne. Merkleův strom z roku 1979 odpoví několika otisky; stojí na něm Git,
zálohovací nástroje, replikované databáze i záznamy certifikátů. Řetěz otisků vedle něj odpovídá na jinou
otázku: sáhl někdo na záznam od chvíle, kdy jsem se díval naposled?

## steps

1. Zahašujte každý blok s jeho číslem; tyto otisky jsou listy.
2. Hašujte otisky po dvojicích, úroveň po úrovni, dokud nezbude jediný, kořen.
3. Při opravě kopie porovnejte kořeny. Jsou-li stejné, skončete.
4. Kde se dva otisky liší, porovnejte otisky obou potomků, až k listům.
5. Přeneste bloky odlišných listů.
6. U záznamu zahašujte každou položku spolu s předchozím otiskem a otisky nechte uschovat auditora.
7. Při auditu každý článek přepočítejte a porovnejte s uloženým i s uschovaným.

```math
h_i = H(i, b_i), \qquad h = H(h_l, h_r), \qquad c_i = H(c_{i-1}, e_i)
```

List je haš H bloku b s jeho číslem, uzel je haš levého a pravého potomka a článek c záznamu je haš
předchozího článku a položky e.

## complexity-interpretation

Postavit strom nad n bloky stojí jednou 2n − 1 hašů. Oprava pak porovná kořen a dva otisky na každý uzel
nad rozdílem, takže d rozptýlených rozdílů stojí asi 2d na úroveň: jeden změněný blok z milionu se najde
asi čtyřiceti otisky. Důkaz je ještě kratší, jeden otisk na úroveň.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/merkle-tree?lang=cs) a spusťte níže
uvedený požadavek. Porovnají se tři otisky a přenese se blok 1. Záznam je od položky 1 přepsaný:
`found_alone` je −1, protože řetěz sedí sám na sebe, a položku pojmenuje jen `found`. Změňte `tamper` na
"edit" a najdou ji oba audity.

```json input
{"blocks":[[1,2,3,4,5,6],[7,8,9,10,11,12]],"copy":[[1,2,3,4,5,6],[7,8,9,10,11,0]],"log":[[1,0,0,0],[2,0,0,0],[3,0,0,0]],"tamper":"rewrite","entry":1}
```

## teaching

Zahrajte si to se dvěma studenty, kteří mají téměř stejný seznam a smějí se ptát jen „jaký máš otisk
téhle poloviny?“. První rozbité cvičení se na pravou polovinu nikdy nezeptá a nechá bloky neopravené, což
ukáže závěrečné porovnání kořenů. Druhé odebere uschované otisky a pečlivě přepsaný záznam potom projde:
soudržnost není pravost.

## accessibility

Stopa je tabulka s jedním řádkem na porovnání: úroveň, uzel, první číslice obou otisků a slovo equal nebo
differs. Nic se nesděluje jen barvou. Tabule každý uzel popisuje otiskem v textu. Hloubka i počet
odlišných bloků jsou jezdce ovladatelné šipkami a způsob manipulace se volí v seznamu.

## objective.repair-top-down

Opravit repliku sestupem dvěma Merkleovými stromy shora, nikdy do shodného podstromu, takže porovnaných
otisků přibývá s počtem rozdílů krát hloubka, ne s počtem bloků.

## objective.cost-of-half-a-digest

Říct, co stojí hašování prvních 128 bitů každého potomka: odolnost vůči kolizím asi 2^64 práce místo
2^128.

## objective.edit-or-rewrite

Rozlišit položku upravenou na místě, kterou prozradí přepočet řetězu, od položky upravené s přepočtem
všech dalších článků, kterou najdou jen otisky dříve uschované auditorem.

## misconception.compare-every-block

Dvě repliky se musí porovnat blok po bloku; stejné kořeny to však rozhodnou jediným otiskem a rozdíl se
najde dotazy jen pod otisky, které se liší.

## misconception.chain-alone-is-proof

Řetěz otisků sám dokazuje, že se záznamem nikdo nemanipuloval; kdo ale může upravit položku, může
přepočítat i všechny další články a ukáže to jen otisk uschovaný jinde.

## misconception.equal-digests-equal-blocks

Stejné otisky dokazují stejné bloky; ve skutečnosti jen dělají vytvoření různých bloků neproveditelným,
protože kolize existují a neví se, jak nějakou najít.

## exercise.ask-the-left-child-twice

Ptejte se dvakrát na levého potomka místo na oba, výpočet spusťte a přečtěte si, které vlastnosti
nezávislé orákulum označí. Které bloky se nikdy neopraví?

## exercise.audit-without-anchors

Nechte auditora ignorovat dříve uschované otisky. Tento záznam je od položky 1 přepsaný; co audit řekne?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.replicas-and-a-log

blocks a copy obsahují stejný počet bloků, mocninu dvou do 64, každý o šesti 32bitových slovech; log
obsahuje 1 až 64 položek o čtyřech 32bitových slovech; tamper je edit, rewrite nebo none; a entry je
číslo jedné z položek od 0.

## property.roots-rehashed

kořeny odpovídají znovu zahašovaným blokům a opravená kopie má kořen originálu

## property.repair-finds-the-differences

přenesou se právě odlišné bloky a porovnané otisky jsou kořen a dva pod každým odlišným uzlem

## property.proofs-climb-to-the-root

každý blok má otisky svých sourozenců od listu nahoru a hašování podél nich dá kořen

## property.audit-finds-the-tampering

otisky řetězu patří záznamu před manipulací a oba audity skončí tam, kde skončí skutečný audit

## property.descent-trace-replays

řádky jsou otisky v pořadí, v jakém se porovnávají, a potomci následují jen po otisku, který se liší

## formal.scope

Lean pro párování bez kolizí dokazuje, že sestup dojde právě k odlišným listům, že platný důkaz určuje
list a že uschované otisky odhalí přepsaný záznam, a opravu každého referenčního případu formuluje
s otisky, které drží celé bloky; SHA-256 tento předpoklad splňuje jen výpočetně a nic nedokazuje, že
algorithm.rhai počítá právě tento model.

## param.blocks

bloky repliky A, mocnina dvou, každý o šesti 32bitových slovech

## param.copy

bloky repliky B, tolik jako u A

## param.log

položky záznamu, každá o čtyřech 32bitových slovech

## param.tamper

upravit jednu položku, nebo přepočítat i všechny další články

## param.entry

položka, se kterou se manipuluje, počítáno od 0
