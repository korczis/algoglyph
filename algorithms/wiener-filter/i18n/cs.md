---
schema: algoglyph.i18n/v1
id: wiener-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:4c776ffbe030963c"
  summary: "sha256:5a17c5cf0e96201e"
  explanation: "sha256:aea61a5913c815d9"
  complexity: "sha256:d7f4d1f180e81e47"
  exercise.no-look-at-the-neighbours: "sha256:81f9e61e57f5ac36"
  exercise.check-lies: "sha256:883149f7df246942"
  precondition.signal-and-wanted: "sha256:823721f175cb7b43"
  precondition.taps-to-weigh: "sha256:c1d6c218d6e27ebd"
  property.measured-in-common: "sha256:0acdc496ba417f01"
  property.error-has-nothing-in-common: "sha256:44d827262b819173"
  property.left-is-the-squared-error: "sha256:d3befdabedf210ab"
  formal.scope: "sha256:554eb84ce2300a1f"
  param.samples: "sha256:7be339dc9929c298"
  param.taps: "sha256:5c07a3a23b63429e"
  param.wanted: "sha256:c26f6b1390c4cd15"
  motivation: "sha256:c05f939ec71d49d7"
  steps: "sha256:577a8f37085f6c39"
  complexity-interpretation: "sha256:d2688c4d6da5c7dd"
  experiment: "sha256:b847efde2d52f77b"
  teaching: "sha256:5f94cfc0e787c0e0"
  accessibility: "sha256:34ab5d907dc25f7b"
  objective.nothing-in-common: "sha256:03bd5c7fe7e3dbb6"
  objective.two-equations: "sha256:4fcdc921df35968e"
  objective.waiting: "sha256:f22d6a27c05de6ce"
  misconception.passes-it-whole: "sha256:95cc4e7364ee7559"
  misconception.small-error: "sha256:ee4e6413cc42478a"
  misconception.best-for-ever: "sha256:7a8f3fdba774d09f"
---

## title

Wienerův filtr

## summary

Váhy, jejichž odpovědi jsou žádanému signálu nejblíž, spočítané naráz z toho, co mají oba signály společného.

## explanation

Filtr váží posledních `taps` vzorků a sčítá je. Ze všech vah bere ty s nejmenší kvadratickou chybou přes celou nahrávku, před níž a po níž je ticho. K jejich nalezení stačí dva krátké seznamy: `own`, jak se vzorky podobají samy sobě o tolik míst dřív, a `cross`, jak se žádaný signál podobá vzorkům o tolik míst dřív. U nejlepších vah nemá chyba nic společného s žádným vzorkem, který filtr drží; kdyby měla, dala by se ta část ještě odebrat. To dá na každou váhu jednu rovnici. Jejich tabulka má podél každé úhlopříčky totéž číslo, takže je Levinsonova rekurze řeší po jedné váze: z nejlepšího filtru s několika vahami udělá nejlepší s jednou navíc. Každý krok drží obě hodnoty, které do seznamů přidal, všechny dosavadní váhy `weights` a `left`, kvadratickou chybu, která zbývá; poslední váhy stojí ještě jednou ve `weights`. Vzorky na tolik vah příliš předvídatelné se odmítnou, protože rovnice se pak skoro neliší.

## complexity

O(n · t + t²) pro n vzorků a t vah

## exercise.no-look-at-the-neighbours

Spočítej každou novou váhu, jako by vzorky mezi sebou neměly nic společného, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. První váha je správně, druhá ne.

## exercise.check-lies

Přidej novou váhu, starší nech, jak byly, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.signal-and-wanted

samples a wanted jsou stejně dlouhé, 1 až 2048 čísel v rozsahu ±1000, a vzorky nejsou ticho.

## precondition.taps-to-weigh

taps je celé číslo od 1 do 32.

## property.measured-in-common

own a cross jsou to, co mají vzorky společného samy se sebou a s žádaným signálem

## property.error-has-nothing-in-common

v žádném kroku nemá chyba nic společného s žádným vzorkem, u kterého váhy stojí

## property.left-is-the-squared-error

left je kvadratická chyba vah, když projdou vzorky, a žádná váha navíc ji nezvětší

## formal.scope

Lean dokazuje pro vlastní model celého výpočtu nad zlomky, včetně Levinsonovy rekurze, že dokud žádný výkon není 0, splňují váhy po každém kole všechny dosavadní rovnice; že váhy, které je splňují, nechají chyby, které nemají nic společného s žádným drženým vzorkem; že žádné jiné váhy pak nemají menší čtverec chyby a žádné ani stejně malý; že vrácený čtverec chyby je přesně ten jejich; a že váhy uvedené referenčním případem jsou proto váhy modelu. Nic nedokazuje, kdy se výkon přiblíží k 0, jak si filtr povede na signálu, ze kterého nebyl spočítán, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, který se má filtrovat, 1 až 2048 hodnot v rozsahu ±1000

## param.wanted

co má vyjít, stejný počet hodnot, v rozsahu ±1000

## param.taps

kolik posledních vzorků se váží, 1 až 32

## motivation

Filtr nakreslený od ruky propustí pásmo a zbytek zastaví. Jak široké má být a kolik z pochybného kmitočtu nechat,
je pak věc vkusu. Tento filtr má míru, kvadratickou chybu, a nejlepší váhy pro ni se dají spočítat z ukázky toho,
co je slyšet a co se žádá.

## steps

1. Změř pro každý počet míst, jak se vzorky podobají samy sobě a jak se jim podobá žádaný signál.
2. První váha je to, co mají oba společného, děleno výkonem vzorků.
3. Pro další váhu najdi nejlepší způsob, jak z ostatních vzorků předpovědět nejstarší.
4. Zjisti, co má nové místo ještě společného s chybou, a oprav o to všechny váhy, podél toho způsobu.
5. Opakuj od bodu 3, dokud není vah dost.

```math
w_0 = \frac{\sum_n d_n x_n}{\sum_n x_n^2}
```

První váha je součet žádaného signálu d krát vzorky dělený součtem čtverců vzorků.

## complexity-interpretation

Skoro všechen čas zabere měření obou seznamů, dva součiny na každý vzorek a váhu. Rovnice pak stojí zhruba tolik
součinů, kolik je dvojnásobek čtverce počtu vah, a to při několika desítkách není nic.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/wiener-filter) a spusť požadavek níže.
S jednou váhou zbude z žádaného signálu 6,875, se dvěma jen 0,873. Každá žádaná hodnota je asi dvojnásobek vzorku
plus vzorek před ním a váhy jsou 2,02 a 0,87. Dej třetí žádanou hodnotu na 1 nebo 2 a sleduj, jak se pohnou
obě váhy, i když se změnila jediná hodnota.

```json input
{"samples":[1,2,-1,0,1,1],"wanted":[2,5,0,-1,2,3],"taps":2}
```

## teaching

Začněte jednou vahou. Nakreslete nad ní kvadratickou chybu: misku. Nejníž je tam, kde je sklon nulový, a sklon je
to, co má chyba společného se vzorky. Dvě váhy dají misku se dvěma směry a tutéž větu dvakrát.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na váhu s oběma změřenými hodnotami, všemi dosavadními vahami a
zbylou chybou, takže nic nezávisí na barvě. Posuvník kroků přidává váhy po jedné šipkami.

## objective.nothing-in-common

Vysvětlit, proč chyba nejlepších vah nemá nic společného s žádným vzorkem, který filtr drží.

## objective.two-equations

Napsat rovnice pro dvě váhy z korelací dvou krátkých signálů.

## objective.waiting

Říct, co přinese počkat na pár vzorků navíc a proč to samotné váhy nenahradí.

## misconception.passes-it-whole

Nejlepší filtr není ten, který žádaný signál propustí celý; kde je šum stejně silný jako signál, je nejlepší
polovina.

## misconception.small-error

Chyba, která nemá se vzorky nic společného, není malá chyba; je to chyba, kterou žádné váhy nezmenší.

## misconception.best-for-ever

Váhy jsou nejlepší pro signály podobné tomu, ze kterého byly spočítány; když se signál změní, už ne.
