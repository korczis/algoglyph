---
schema: algoglyph.i18n/v1
id: crc-division
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  property.crc-matches-table-method: "sha256:26d4351339181f71"
  property.crc-quotient-multiplies-back: "sha256:c6a9f8608922e67c"
  property.crc-check-from-remainder: "sha256:db7160f80e56b4a1"
  property.crc-work-counted: "sha256:00b1e673a2fca7c1"
  param.final_xor: "sha256:596dd7a743056dcb"
  param.init: "sha256:2df7eda47352111f"
  param.message: "sha256:24da32f199ed39a7"
  param.poly: "sha256:5dda2dfcf56eaf96"
  param.reflect: "sha256:b378f0247c88e7bf"
  title: "sha256:0d3faa6cd12aacb5"
  summary: "sha256:63aa7084ef4fc0fc"
  explanation: "sha256:f16a8607135d4944"
  complexity: "sha256:fa02f109ba6a0c12"
  exercise.forget-the-start: "sha256:b3689a949fa38c1d"
  exercise.check-lies: "sha256:891970284d8b28ba"
  precondition.crc-message-bytes: "sha256:b00dadf92d2ac731"
  precondition.crc-model-fits-width: "sha256:cd7dd3477047b147"
  formal.scope: "sha256:d51eb829ef9ea613"
  motivation: "sha256:c7cee8f4fa187bab"
  steps: "sha256:62a2b540e8b30dfd"
  complexity-interpretation: "sha256:9f4f2e439670e087"
  experiment: "sha256:4f5d988c6d5b3d9c"
  teaching: "sha256:f72935e0029b0388"
  accessibility: "sha256:9c615088344bb03d"
  objective.divide: "sha256:b3f7194810cc952a"
  objective.leading-bit: "sha256:2654bd1895f9ec0e"
  objective.published-values: "sha256:4c8269454ea67f2e"
  misconception.tampering: "sha256:d4314f9eba4c59a9"
  misconception.intact: "sha256:d5b3b90188e76897"
---

## title

CRC jako dělení polynomů

## summary

Zprávu čti jako polynom nad GF(2), připoj w nulových bitů a děl generátorem x^w + `poly`: kde je vedoucí bit 1, přičte se generátor operací XOR, kde je 0, dělení jde dál. Zbylých w bitů je zbytek a z něj vzniká kontrolní hodnota.

## explanation

`quotient` je vedoucí bit každého kroku, jeden na bit zprávy, a `remainder` je to, co po dělení zbude. Počáteční stav registru `init` se operací XOR přičte k prvním w bitům dělence. Model se zrcadlením bere každý bajt od nejméně významného bitu a zbytek obrátí; pak se přičte `final_xor` a vznikne `check`. `xors` počítá jednotlivé bity, w + 1 na každý krok s vedoucím bitem 1.

## complexity

O(n w) bitových operací pro n bitů zprávy a w-bitový generátor

## exercise.forget-the-start

Vynech z dělence počáteční stav registru, pak to spusť a přečti, které vlastnosti nezávislé orákulum jmenuje. S nulovým počátkem by si toho nikdo nevšiml.

## exercise.check-lies

Totéž vynechání, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.crc-message-bytes

message je seznam nejvýše 256 bajtů, každý je celé číslo od 0 do 255.

## precondition.crc-model-fits-width

width je celé číslo od 3 do 32 a poly, init a final_xor jsou celá čísla menší než 2^width, přičemž poly je aspoň 1.

## property.crc-matches-table-method

kontrolní hodnota je ta, kterou dá tabulka 256 zbytků po celých bajtech

## property.crc-quotient-multiplies-back

podíl krát generátor plus zbytek je dělenec a zbytek je menší než 2^w

## property.crc-check-from-remainder

kontrolní hodnota je zbytek, obrácený, pokud model zrcadlí, a sečtený s final_xor operací XOR

## property.crc-work-counted

jeden krok na bit zprávy a w + 1 bitových operací XOR na každý bit podílu, který je 1

## formal.scope

Lean dokazuje, že podíl krát generátor plus zbytek je dělenec, že takový podíl a zbytek jsou jediné a že chyba zůstane neodhalená právě tehdy, když po ní nezbývá žádný zbytek, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## motivation

Šum na vedení převrací bity a příjemce potřebuje krátké číslo, které se skoro jistě změní, když se
změní zpráva. Prostý součet bajtů přehlédne dvě chyby, které se vyruší. Cyklický kontrolní součet
místo toho dělí: zbytek takového dělení nesou ethernetové rámce, soubory ZIP i obrázky PNG. Stojí
jeden posun a nejvýše jeden XOR na bit, a proto se nejdřív stavěl v hardwaru.

## steps

1. Zapiš zprávu jako bity a připoj w nul. Model se zrcadlením bere každý bajt od nejméně významného bitu.
2. K prvním w bitům přičti operací XOR počáteční stav registru.
3. Podívej se na vedoucí bit. Je-li 1, přičti pod něj generátor, čímž se ten bit vynuluje; je-li 0, nedělej nic.
4. Posuň se o bit dál a opakuj, jednou pro každý bit zprávy.
5. Posledních w bitů je zbytek. Pokud model zrcadlí, obrať je, a pak přičti závěrečnou konstantu.

Kroků je tolik, kolik má zpráva bitů, takže dělení vždy skončí.

## complexity-interpretation

Mez počítá jednotlivé bity: n kroků a w + 1 operací XOR v každém kroku s vedoucím bitem 1. Na náhodných
datech je takových kroků zhruba polovina, takže obvyklý počet je blízko polovině nejhoršího. Procesor
zvládne celý krok několika instrukcemi, protože se okno vejde do jednoho slova, a tabulková metoda,
kterou používá orákulum, bere rovnou celý bajt.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/crc-division), zvol **Step** a spusť
referenční požadavek níže: bajty textu 123456789 dají pod CRC-8 hodnotu 244, tedy 0xF4, což je
zveřejněná kontrolní hodnota. Pak změň jeden bajt a sleduj, jak se kontrolní hodnota změní.

```json input
{"message":[49,50,51,52,53,54,55,56,57],"width":8,"poly":7,"init":0,"reflect":false,"final_xor":0}
```

## teaching

Nejdřív vyděl ručně jediný bajt 1: sedm nul projde a poslední bit nechá generátor bez vedoucího členu,
tedy 7. Pak se zeptej, které chyby vidět nejsou. Lean pro svůj model dokazuje odpověď: právě ty, po
kterých samotných nezbývá žádný zbytek. První pokažené cvičení zapomene počáteční stav registru, tedy
omyl, který se u modelu s nulovým počátkem nikdy neprojeví.

## accessibility

Podíl je ve výsledku seznam bitů, jeden na krok, a vedle něj stojí počty kroků a operací XOR, takže
dělení lze sledovat i bez obrázku. Řádky obrázku jsou text: dělenec, generátor pod bitem, který nuluje,
a na konci zbytek. Posuvník Step se ovládá šipkami.

## objective.divide

Vyděl bity zprávy doplněné o w nulových bitů generátorem x^w plus polynom modelu nad GF(2).

## objective.leading-bit

Kde je vedoucí bit 1, přičti generátor operací XOR, a kde je 0, jdi dál.

## objective.published-values

Ověř zveřejněné kontrolní hodnoty CRC-8, CRC-16/CCITT-FALSE, CRC-24/OpenPGP a CRC-32 na textu 123456789.

## misconception.tampering

CRC chrání před úmyslnou změnou; je lineární, takže kdokoli může zprávu změnit a kontrolní hodnotu dopočítat.

## misconception.intact

Shodná kontrolní hodnota dokazuje, že zpráva dorazila neporušená; každá chyba dělitelná generátorem zůstane neodhalená.

## param.message

bajty zprávy, každý od 0 do 255

## param.poly

generátor bez vedoucího členu x^w, menší než 2^w

## param.init

počáteční stav registru, menší než 2^w

## param.reflect

ber každý bajt od nejméně významného bitu a zbytek obrať

## param.final_xor

konstanta, která se k výsledku přičte operací XOR, menší než 2^w
