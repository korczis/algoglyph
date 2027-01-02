---
# Derived by `node scripts/i18n.mjs --write` from algorithms/euclid-gcd (i18n/*.md, algorithm.rhai, contract.json), algorithms/euclid-gcd/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: euclid-gcd
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Euklidův algoritmus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/euclid-gcd?file=algorithms%2Feuclid-gcd%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Největší společný dělitel dvou kladných celých čísel opakovaným zbytkem: dvojici (a, b) nahrazuje dvojicí (b, a mod b), dokud zbytek není nula; poslední dělitel je výsledek.

## Proč na tom záleží

Největší společný dělitel krátí zlomky, hledá společnou periodu dvou opakujících se dějů a skrývá
se v modulárních inverzích, takže ho potřebuje každá číselná soustava, která dělí. Vypsat dělitele
dvou dvanáctimístných čísel je beznadějné; Euklidův krok se zbytkem najde výsledek nejvýše za
šedesát dělení. Je to také nejstarší algoritmus v běžném používání a jeho doba běhu je první místo,
kde se jako nejhorší případ objevují Fibonacciho čísla.

## Jak to funguje

Každý řádek `steps` je jedno dělení a = q·b + r. Počet dělení roste s počtem cifer, ne s velikostí čísel: nejpomalejší jsou po sobě jdoucí Fibonacciho čísla (Lamé).

### Krok za krokem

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

## Předpoklady

- a a b jsou celá čísla od 1 do 10^12, tedy deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | celé číslo | `1071` | od 1, do 1000000000000 |  |
| `b` | celé číslo | `462` | od 1, do 1000000000000 |  |

## Výstup

| Pole | Typ |
|---|---|
| `divisions` | celé číslo |
| `gcd` | celé číslo |
| `steps` | seznam záznamů (a, b, q, r) |

## Složitost

**O(log min(a, b)) dělení; nejvýše pět na každou desítkovou cifru menšího vstupu (Lamé)**

Mez počítá dělení, ne vteřiny. Zbytek se každé dva kroky aspoň zpolovinuje, takže počet roste s počtem
cifer, nikdy s velikostí čísel: nejvýše pět dělení na desítkovou cifru menšího vstupu (Lamé).
Nejpomalejší dvojice jsou po sobě jdoucí Fibonacciho čísla, protože každý podíl je 1: F59 a F58,
dvanáct cifer, stojí 57 dělení.

## Cíle učení

- Nahrazuj (a, b) dvojicí (b, a mod b), dokud zbytek není nula, a poslední dělitel čti jako gcd.
- Čti každý řádek jako a = q*b + r s 0 <= r < b a pochop, proč společný dělitel a a b dělí r.
- Vědz, že počet dělení roste s ciframi, ne s velikostí (Lamé), nejpomaleji u dvojic Fibonacciho čísel.

## Časté omyly

- Větší číslo musí být první; je-li a < b, první dělení má q = 0 a jen čísla prohodí.
- Na podílech záleží; rozhodují jen zbytky, podíly jsou řetězový zlomek.
- Méně cifer vždy znamená méně dělení; po sobě jdoucí Fibonacciho čísla jsou nejhorší případ pro svou velikost.

## Cvičení

- **wrong-quotient** · Pokaz podíl tak, aby řádek už nesplňoval a = q*b + r, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Největší společný dělitel zůstává správný.
- **check-lies** · Stejný pokažený podíl, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/euclid-gcd), zvol **Krok** a spusť
referenční požadavek níže: tři dělení. Pak čísla prohoď a uvidíš, jak první řádek prohodí zpět
(podíl 0). Nakonec zkus Fibonacciho dvojici 956722026041 a 591286729879 a spočítej 57 řádků.

```json input
{"a":1071,"b":462}
```

## Co kontroluje nezávislé orákulum

- `gcd-matches-binary-gcd`: výsledek je tentýž dělitel, který spočítá Steinův binární algoritmus
- `gcd-divides-both`: výsledek dělí obě čísla
- `division-rows-replay`: každý řádek je a = q*b + r s 0 <= r < b a řádky na sebe navazují: (a, b) přechází v (b, r) od vstupu
- `divisions-match-rows`: divisions je počet řádků a největší společný dělitel je poslední dělitel
- `lame-bound`: nejvýše pět dělení na desítkovou cifru menšího vstupu, plus jedno, které prohodí a < b

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje ukončení, euclid = gcd, Bézoutovu rovnost a správnost certifikátu kontroly pro svůj vlastní model a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## Poznámky pro výuku

Nech žáky odhadnout počet dělení před každým během a zdůvodnit, proč prohození operandů stojí
právě jedno dělení navíc. První pokažené cvičení mění podíl tak, že řádek už nesplňuje
a = q·b + r, zatímco výsledek zůstává správný: nezávislé orákulum jmenuje vlastnost řádků, což ukazuje,
že správná odpověď nedokazuje správnou stopu. Lean dokazuje model algoritmu a vyslovuje osm
referenčních případů; samotný skript kontrolují testy a orákulum a ten rozdíl stojí za to říct nahlas.

## Přístupnost

Obrázek vypisuje jeden řádek na dělení jako text, a = q × b + r, a sloupec pro zbytek proti děliteli,
zelený, když je zbytek nula. Nic není řečeno jen barvou: každý řádek je řádek čísel a popisek pod obrázkem
jmenuje dělení, na kterém je posuvník. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka
obrazovky může algoritmus sledovat dělení po dělení. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":1071,"b":462}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euclid-gcd) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/euclid-gcd) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/euclid-gcd?file=algorithms%2Feuclid-gcd%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":1071,"b":462}' \| just capabilities invoke algoglyph.euclid-gcd -` |
| HTTP | `POST /capabilities/algoglyph.euclid-gcd/invoke` (`just capabilities http`) |
| MCP | `algoglyph_euclid-gcd` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:6c68bace64bbcefa22cdb30069d2a605607040e7041634beb0afe36deddc99f1` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/euclid-gcd/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:70df22cb6d5ec33feaa95c6924ad07a5ecb25df8e44d476c0956d2bc4bc695e5` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
