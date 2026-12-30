---
schema: algoglyph.i18n/v1
id: euclid-gcd
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:fe73dca4c4539d55"
  summary: "sha256:09e622da6c681711"
  explanation: "sha256:91740da68b4bd416"
  complexity: "sha256:8d0ba4285df9c185"
  exercise.wrong-quotient: "sha256:2dcfc6c7dcec002e"
  exercise.check-lies: "sha256:5fa0846e84c1da86"
  precondition.operands-in-range: "sha256:f38c4fdd2c1fd952"
  property.gcd-matches-binary-gcd: "sha256:d166b5b91d5293c1"
  property.gcd-divides-both: "sha256:6c81f5a5a6c7531f"
  property.division-rows-replay: "sha256:92322a275791767d"
  property.divisions-match-rows: "sha256:d48ab492ac90b5de"
  property.lame-bound: "sha256:c1d47ef246de86f6"
  formal.scope: "sha256:6a4a727c4265a241"
  motivation: "sha256:62660b1b2da657fa"
  steps: "sha256:8c4bd5e5e13d24dc"
  complexity-interpretation: "sha256:1f2983c249e1efe9"
  experiment: "sha256:fe63702e632dda3c"
  teaching: "sha256:ec0365747cf91fa2"
  accessibility: "sha256:0f31b60106a4ad31"
  objective.replace-pair: "sha256:0b88c6816e2fc646"
  objective.row-identity: "sha256:f6e4c19bb86a730d"
  objective.lame: "sha256:f521b3adc00abc85"
  misconception.larger-first: "sha256:03e3345c7a9d7d34"
  misconception.quotients-matter: "sha256:1625d46a775aeed6"
  misconception.fewer-digits: "sha256:6155f73aacd91945"
---

## title

Euklidův algoritmus

## summary

Největší společný dělitel dvou kladných celých čísel opakovaným zbytkem: dvojici (a, b) nahrazuje dvojicí (b, a mod b), dokud zbytek není nula; poslední dělitel je výsledek.

## explanation

Každý řádek `steps` je jedno dělení a = q·b + r. Počet dělení roste s počtem cifer, ne s velikostí čísel: nejpomalejší jsou po sobě jdoucí Fibonacciho čísla (Lamé).

## complexity

O(log min(a, b)) dělení; nejvýše pět na každou desítkovou cifru menšího vstupu (Lamé)

## exercise.wrong-quotient

Pokaz podíl tak, aby řádek už nesplňoval a = q*b + r, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Největší společný dělitel zůstává správný.

## exercise.check-lies

Stejný pokažený podíl, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.operands-in-range

a a b jsou celá čísla od 1 do 10^12, tedy deklarované meze balíčku.

## property.gcd-matches-binary-gcd

výsledek je tentýž dělitel, který spočítá Steinův binární algoritmus

## property.gcd-divides-both

výsledek dělí obě čísla

## property.division-rows-replay

každý řádek je a = q*b + r s 0 <= r < b a řádky na sebe navazují: (a, b) přechází v (b, r) od vstupu

## property.divisions-match-rows

divisions je počet řádků a největší společný dělitel je poslední dělitel

## property.lame-bound

nejvýše pět dělení na desítkovou cifru menšího vstupu, plus jedno, které prohodí a < b

## formal.scope

Lean dokazuje ukončení, euclid = gcd, Bézoutovu rovnost a správnost certifikátu kontroly pro svůj vlastní model a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## motivation

Největší společný dělitel krátí zlomky, hledá společnou periodu dvou opakujících se dějů a skrývá
se v modulárních inverzích, takže ho potřebuje každá číselná soustava, která dělí. Vypsat dělitele
dvou dvanáctimístných čísel je beznadějné; Euklidův krok se zbytkem najde výsledek nejvýše za
šedesát dělení. Je to také nejstarší algoritmus v běžném používání a jeho doba běhu je první místo,
kde se jako nejhorší případ objevují Fibonacciho čísla.

## steps

1. Začni dvojicí `(a, b)`. Je-li `a < b`, první dělení má podíl 0 a jen čísla prohodí.
2. Dokud `b` není nula, děl jím `a`, s podílem `q` a zbytkem `r`.
3. Dvojici nahraď dvojicí `(b, r)`: společný dělitel `a` a `b` dělí `r`, takže dvojice má stejné dělitele.
4. Když je zbytek nula, poslední dělitel `a` je největší společný dělitel.

Každé dělení druhé číslo přísně zmenší, takže cyklus skončí.

```math
a = q\,b + r, \quad 0 \le r < b, \qquad \gcd(a, b) = \gcd(b, r)
```

Dělení rozloží a na q celých b a zbytek r menší než b. Dvojice b a r má stejného největšího společného
dělitele jako a a b.

## complexity-interpretation

Mez počítá dělení, ne vteřiny. Zbytek se každé dva kroky aspoň zpolovinuje, takže počet roste s počtem
cifer, nikdy s velikostí čísel: nejvýše pět dělení na desítkovou cifru menšího vstupu (Lamé).
Nejpomalejší dvojice jsou po sobě jdoucí Fibonacciho čísla, protože každý podíl je 1: F59 a F58,
dvanáct cifer, stojí 57 dělení.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/euclid-gcd), zvol **Step** a spusť
referenční požadavek níže: tři dělení. Pak čísla prohoď a uvidíš, jak první řádek prohodí zpět
(podíl 0). Nakonec zkus Fibonacciho dvojici 956722026041 a 591286729879 a spočítej 57 řádků.

```json input
{"a":1071,"b":462}
```

## teaching

Nech žáky odhadnout počet dělení před každým během a zdůvodnit, proč prohození operandů stojí
právě jedno dělení navíc. První pokažené cvičení mění podíl tak, že řádek už nesplňuje
a = q·b + r, zatímco výsledek zůstává správný: nezávislé orákulum jmenuje vlastnost řádků, což ukazuje,
že správná odpověď nedokazuje správnou stopu. Lean dokazuje model algoritmu a vyslovuje osm
referenčních případů; samotný skript kontrolují testy a orákulum a ten rozdíl stojí za to říct nahlas.

## accessibility

Obrázek vypisuje jeden řádek na dělení jako text, a = q × b + r, a sloupec pro zbytek proti děliteli,
zelený, když je zbytek nula. Nic není řečeno jen barvou: každý řádek je řádek čísel a popisek pod obrázkem
jmenuje dělení, na kterém je posuvník. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka
obrazovky může algoritmus sledovat dělení po dělení. Posuvník Step se ovládá šipkami.

## objective.replace-pair

Nahrazuj (a, b) dvojicí (b, a mod b), dokud zbytek není nula, a poslední dělitel čti jako gcd.

## objective.row-identity

Čti každý řádek jako a = q*b + r s 0 <= r < b a pochop, proč společný dělitel a a b dělí r.

## objective.lame

Vědz, že počet dělení roste s ciframi, ne s velikostí (Lamé), nejpomaleji u dvojic Fibonacciho čísel.

## misconception.larger-first

Větší číslo musí být první; je-li a < b, první dělení má q = 0 a jen čísla prohodí.

## misconception.quotients-matter

Na podílech záleží; rozhodují jen zbytky, podíly jsou řetězový zlomek.

## misconception.fewer-digits

Méně cifer vždy znamená méně dělení; po sobě jdoucí Fibonacciho čísla jsou nejhorší případ pro svou velikost.
