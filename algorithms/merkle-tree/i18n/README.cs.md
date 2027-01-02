---
# Derived by `node scripts/i18n.mjs --write` from algorithms/merkle-tree (i18n/*.md, algorithm.rhai, contract.json), algorithms/merkle-tree/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: merkle-tree
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Merkleův strom a řetěz otisků

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/merkle-tree?file=algorithms%2Fmerkle-tree%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zahašuje n bloků po dvojicích až k jedinému kořeni, takže replika najde odlišné bloky sestupem jen tam,
kde se otisky liší, a krátký seznam sourozenců dokáže jeden blok vůči kořeni; a zapečetí záznam jako
řetěz otisků, takže auditor najde položku, se kterou někdo manipuloval.

## Proč na tom záleží

Dvě datová centra drží tentýž milion souborů a jednomu uniklo několik změn. Poslat všechno znovu nejde a
ptát se na každý soubor také ne. Merkleův strom z roku 1979 odpoví několika otisky; stojí na něm Git,
zálohovací nástroje, replikované databáze i záznamy certifikátů. Řetěz otisků vedle něj odpovídá na jinou
otázku: sáhl někdo na záznam od chvíle, kdy jsem se díval naposled?

## Jak to funguje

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

### Krok za krokem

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

## Předpoklady

- blocks a copy obsahují stejný počet bloků, mocninu dvou do 64, každý o šesti 32bitových slovech; log obsahuje 1 až 64 položek o čtyřech 32bitových slovech; tamper je edit, rewrite nebo none; a entry je číslo jedné z položek od 0.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `blocks` | [array] | `[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774], [1115355685,1724097787,1478131505,2524250870,3140510815,3240356459], [2609655636,4269880394,1447969846,3226386556,3693093960,861206457], [2758302108,459627985,803512410,959747220,529953577,903422367], … 8 položek]` | nejvýše 64 položek | bloky repliky A, mocnina dvou, každý o šesti 32bitových slovech |
| `copy` | [array] | `[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774], [1115355685,1724097787,1478131505,2524250870,3140510815,3240356459], [2609655636,3733009482,1447969846,3226386556,3693093960,861206457], [2758302108,459627985,803512410,959747220,528905001,903422367], … 8 položek]` | nejvýše 64 položek | bloky repliky B, tolik jako u A |
| `entry` | celé číslo | `4` | od 0, do 63 | položka, se kterou se manipuluje, počítáno od 0 |
| `log` | [array] | `[[3445088502, 3707544242, 3237646333, 3043470786], [1810792879, 2836046431, 1795144964, 706558498], [4288709211, 1175100250, 2356516611, 3815050972], [2743126649, 1365648352, 3217269042, 38992753], [3703915610, 2970505568, 2274613792, 170670536], [3272980113, 3573433349, 3725542622, 4113217390]]` | nejvýše 64 položek | položky záznamu, každá o čtyřech 32bitových slovech |
| `tamper` | text | `"rewrite"` |  | upravit jednu položku, nebo přepočítat i všechny další články |

## Výstup

| Pole | Typ |
|---|---|
| `all_digests` | celé číslo |
| `compared` | celé číslo |
| `copy_root` | text |
| `depth` | celé číslo |
| `found` | celé číslo |
| `found_alone` | celé číslo |
| `heads` | seznam textů |
| `proofs` | [array] |
| `repaired_root` | text |
| `root` | text |
| `steps` | seznam záznamů (a, b, found, level, node) |
| `transferred` | seznam celých čísel |

## Složitost

**O(d log n) otisků na nalezení d odlišných bloků z n; O(n) na audit řetězu o n článcích**

Postavit strom nad n bloky stojí jednou 2n − 1 hašů. Oprava pak porovná kořen a dva otisky na každý uzel
nad rozdílem, takže d rozptýlených rozdílů stojí asi 2d na úroveň: jeden změněný blok z milionu se najde
asi čtyřiceti otisky. Důkaz je ještě kratší, jeden otisk na úroveň.

## Cíle učení

- Opravit repliku sestupem dvěma Merkleovými stromy shora, nikdy do shodného podstromu, takže porovnaných otisků přibývá s počtem rozdílů krát hloubka, ne s počtem bloků.
- Říct, co stojí hašování prvních 128 bitů každého potomka: odolnost vůči kolizím asi 2^64 práce místo 2^128.
- Rozlišit položku upravenou na místě, kterou prozradí přepočet řetězu, od položky upravené s přepočtem všech dalších článků, kterou najdou jen otisky dříve uschované auditorem.

## Časté omyly

- Dvě repliky se musí porovnat blok po bloku; stejné kořeny to však rozhodnou jediným otiskem a rozdíl se najde dotazy jen pod otisky, které se liší.
- Řetěz otisků sám dokazuje, že se záznamem nikdo nemanipuloval; kdo ale může upravit položku, může přepočítat i všechny další články a ukáže to jen otisk uschovaný jinde.
- Stejné otisky dokazují stejné bloky; ve skutečnosti jen dělají vytvoření různých bloků neproveditelným, protože kolize existují a neví se, jak nějakou najít.

## Cvičení

- **ask-the-left-child-twice** · Ptejte se dvakrát na levého potomka místo na oba, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Které bloky se nikdy neopraví?
- **audit-without-anchors** · Nechte auditora ignorovat dříve uschované otisky. Tento záznam je od položky 1 přepsaný; co audit řekne?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/merkle-tree?lang=cs) a spusťte níže
uvedený požadavek. Porovnají se tři otisky a přenese se blok 1. Záznam je od položky 1 přepsaný:
`found_alone` je −1, protože řetěz sedí sám na sebe, a položku pojmenuje jen `found`. Změňte `tamper` na
"edit" a najdou ji oba audity.

```json input
{"blocks":[[1,2,3,4,5,6],[7,8,9,10,11,12]],"copy":[[1,2,3,4,5,6],[7,8,9,10,11,0]],"log":[[1,0,0,0],[2,0,0,0],[3,0,0,0]],"tamper":"rewrite","entry":1}
```

## Co kontroluje nezávislé orákulum

- `roots-rehashed`: kořeny odpovídají znovu zahašovaným blokům a opravená kopie má kořen originálu
- `repair-finds-the-differences`: přenesou se právě odlišné bloky a porovnané otisky jsou kořen a dva pod každým odlišným uzlem
- `proofs-climb-to-the-root`: každý blok má otisky svých sourozenců od listu nahoru a hašování podél nich dá kořen
- `audit-finds-the-tampering`: otisky řetězu patří záznamu před manipulací a oba audity skončí tam, kde skončí skutečný audit
- `descent-trace-replays`: řádky jsou otisky v pořadí, v jakém se porovnávají, a potomci následují jen po otisku, který se liší

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro párování bez kolizí dokazuje, že sestup dojde právě k odlišným listům, že platný důkaz určuje
list a že uschované otisky odhalí přepsaný záznam, a opravu každého referenčního případu formuluje
s otisky, které drží celé bloky; SHA-256 tento předpoklad splňuje jen výpočetně a nic nedokazuje, že
algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Zahrajte si to se dvěma studenty, kteří mají téměř stejný seznam a smějí se ptát jen „jaký máš otisk
téhle poloviny?“. První rozbité cvičení se na pravou polovinu nikdy nezeptá a nechá bloky neopravené, což
ukáže závěrečné porovnání kořenů. Druhé odebere uschované otisky a pečlivě přepsaný záznam potom projde:
soudržnost není pravost.

## Přístupnost

Stopa je tabulka s jedním řádkem na porovnání: úroveň, uzel, první číslice obou otisků a slovo equal nebo
differs. Nic se nesděluje jen barvou. Tabule každý uzel popisuje otiskem v textu. Hloubka i počet
odlišných bloků jsou jezdce ovladatelné šipkami a způsob manipulace se volí v seznamu.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"blocks":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,4269880394,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,529953577,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"copy":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,3733009482,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,528905001,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"entry":4,"log":[[3445088502,3707544242,3237646333,3043470786],[1810792879,2836046431,1795144964,706558498],[4288709211,1175100250,2356516611,3815050972],[2743126649,1365648352,3217269042,38992753],[3703915610,2970505568,2274613792,170670536],[3272980113,3573433349,3725542622,4113217390]],"tamper":"rewrite"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.merkle-tree) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/merkle-tree) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/merkle-tree?file=algorithms%2Fmerkle-tree%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"blocks":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,4269880394,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,529953577,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"copy":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,3733009482,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,528905001,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"entry":4,"log":[[3445088502,3707544242,3237646333,3043470786],[1810792879,2836046431,1795144964,706558498],[4288709211,1175100250,2356516611,3815050972],[2743126649,1365648352,3217269042,38992753],[3703915610,2970505568,2274613792,170670536],[3272980113,3573433349,3725542622,4113217390]],"tamper":"rewrite"}' \| just capabilities invoke algoglyph.merkle-tree -` |
| HTTP | `POST /capabilities/algoglyph.merkle-tree/invoke` (`just capabilities http`) |
| MCP | `algoglyph_merkle-tree` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:9af273ecb77a39a7b09d8d342ef972b85a75b84c6219e230b878100b85a594e3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/merkle-tree/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:d830fd905c74bd08a0570f839a1862eec3681f4046a25cf0a56df6153c6324d9` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
