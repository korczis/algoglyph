---
# Derived by `node scripts/i18n.mjs --write` from algorithms/linear-congruential (i18n/*.md, algorithm.rhai, contract.json), algorithms/linear-congruential/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: linear-congruential
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Lineární kongruenční generátor

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/linear-congruential?file=algorithms%2Flinear-congruential%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

x ← (a·x + c) mod m ze semínka spolu s měřeními, která ukazuje tabule: periodou podle Brentovy detekce
cyklu, spektrálním testem dvojic a trojic a rovnoměrností proudu.

## Proč na tom záleží

Simulace, hry a testy potřebují čísla, která vypadají náhodně a dají se ze stejného semínka získat
znovu. Stačí na to jedno násobení, jedno sčítání a jeden zbytek, a proto byl tento generátor po
desetiletí součástí jazyků a knihoven. Zároveň je na něm nejlépe vidět, jak špatná konstanta zkazí
dobrý nápad: RANDU se používal roky, než se někdo podíval na jeho trojice.

## Jak to funguje

Začátkem je semínko modulo m, které se u multiplikativního generátoru (c = 0) stejně jako na tabuli
upraví na liché; a musí být nesoudělné s m, takže zobrazení je permutace a každé semínko leží na
cyklu. `values` je dalších `count` čísel. `period` je délka tohoto cyklu, nebo `()`, když Brentovo
hledání překročí 2^20 kroků. Spektrální test pracuje s duální mřížkou po sobě jdoucích n-tic:
`nu2_squared` je druhá mocnina délky nejkratšího nenulového (u1, u2), pro které u1 + a·u2 ≡ 0
(mod m′), nalezeného Gaussovou redukcí, a `nu3_squared` totéž pro nejkratší (u1, u2, u3), pro které
u1 + a·u2 + a²·u3 ≡ 0 (mod m′), hledané v mezích |ui| ≤ 40 (za nimi `()`); `normal` je jeho vektor. m′
je m, u multiplikativního generátoru s modulem rovným mocnině dvou m/4 (Knuth). Přímky dvojic jsou od
sebe vzdáleny 1/ν₂ a roviny trojic 1/ν₃. `chi_square` je Pearsonovo χ² čísel převedených do [0, 1) v
16 stejných přihrádkách a `serial_correlation` jejich korelace se sousedem ve dvojité přesnosti, nebo
`()` u čísel, která se nemění. `steps` ukazuje prvních 24 kroků: předchozí číslo, kolikrát se od
a·x + c odečetlo m, a číslo, které zbylo.

### Krok za krokem

1. Vezměte semínko modulo m; není-li přírůstek, upravte ho na liché.
2. Číslo vynásobte a a přičtěte c.
3. Vezměte zbytek po dělení m; to je další číslo.
4. Od kroku 2 opakujte, dokud nemáte požadovaný počet čísel.
5. Proud změřte: periodu, nejkratší vektory spektrálního testu, χ² a korelaci sousedů.

Protože je a nesoudělné s m, nevedou dvě různá čísla nikdy ke stejnému dalšímu, takže každý začátek
leží na cyklu.

```math
x_{n+1} = (a\,x_n + c) \bmod m
```

Další číslo je a krát poslední plus přírůstek c, po odečtení všech celých m.

## Předpoklady

- m je celé číslo od 2 do 2^31, a celé číslo od 1 do m − 1 nesoudělné s m, c celé číslo od 0 do m − 1, seed od 0 do 2^31 − 1 a count od 2 do 65 536.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | celé číslo | `1365` | od 1, do 2147483647 | násobitel nesoudělný s m |
| `c` | celé číslo | `1` | od 0, do 2147483647 | přírůstek menší než m |
| `count` | celé číslo | `4096` | od 2, do 65536 | kolik čísel se má vydat |
| `m` | celé číslo | `65536` | od 2, do 2147483648 | modul, nejvýše 2^31 |
| `seed` | celé číslo | `4242` | od 0, do 2147483647 |  |

## Výstup

| Pole | Typ |
|---|---|
| `chi_square` | číslo |
| `normal` | seznam celých čísel |
| `nu2_squared` | celé číslo |
| `nu3_squared` | celé číslo |
| `pair_vector` | seznam celých čísel |
| `period` | celé číslo |
| `serial_correlation` | číslo |
| `start` | celé číslo |
| `steps` | seznam záznamů (before, taken_off, value) |
| `test_modulus` | celé číslo |
| `values` | seznam celých čísel |

## Složitost

**O(1) na číslo; perioda nejvýše m**

Číslo stojí vždy stejně bez ohledu na to, kolik jich předcházelo, a stavem je jediné slovo. Perioda je
nejvýše m, protože víc zbytků neexistuje: u referenčního požadavku 65 536. Měření stojí víc než čísla
sama; hledání periody skončí asi po milionu kroků a delší cyklus se ohlásí jako nenalezený.

## Cíle učení

- Získat další číslo jedním násobením, jedním sčítáním a jedním zbytkem a v každém řádku přečíst, kolikrát se odečetl modul.
- Poznat z násobitele, přírůstku a modulu, zda se objeví všechny zbytky, než se první zopakuje.
- Číst spektrální test jako vzdálenost přímek a rovin, na kterých leží všechny dvojice a trojice.

## Časté omyly

- Velký modul zaručuje dlouhou periodu; násobitel malého řádu se ale opakuje po 331 číslech i modulo 2^31 − 1.
- Plná perioda znamená dobrá čísla; trojice generátoru RANDU však leží v několika rovinách, i když každé číslo samo vypadá rovnoměrně.
- Proud, který se nemění, je dokonale korelovaný; bez jakéhokoli kolísání ale korelace není definovaná.

## Cvičení

- **forget-the-increment** · Vynechte z kroku přírůstek, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **correlation-of-a-constant** · Odstraňte ošetření proudu, který se nemění. Zaokrouhlení pak vyrobí korelaci 1 tam, kde žádná není; která vlastnost ji odmítne?
- **check-lies** · Znovu vynechaný přírůstek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/linear-congruential?lang=cs) a
spusťte níže uvedený požadavek: modulo 16 se objeví všech 16 zbytků, než se první zopakuje, takže
`period` je 16. Změňte `a` na 7 a spusťte výpočet znovu. Teď a − 1 není dělitelné čtyřmi, perioda
klesne a některé zbytky se neobjeví nikdy.

```json input
{"a":5,"c":3,"m":16,"seed":7,"count":16}
```

## Co kontroluje nezávislé orákulum

- `numbers-follow-the-recurrence`: začátkem je semínko modulo m a každé číslo je (a·x + c) mod m z předchozího
- `period-is-the-first-return`: perioda je počet kroků, po kterých se začátek vrátí, nebo žádná, nevrátí-li se do 2^19
- `pair-vector-is-shortest`: vektor dvojic splňuje svou kongruenci a žádný není kratší
- `triple-vector-is-shortest`: vektor trojic splňuje svou kongruenci a žádný není kratší, nebo žádný nemá délku nejvýše 40
- `congruential-statistics`: χ² i korelace se sousedem odpovídají vydaným číslům podle přesných součtů; čísla, která se nemění, korelaci nemají
- `draw-trace-replays`: první řádky ukazují předchozí číslo, kolikrát se odečetl modul, a číslo, které zbylo

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro vlastní krok nad přirozenými čísly dokazuje, že každé číslo je menší než modul, že malý
ukázkový generátor má plnou periodu 256 a že trojice generátoru RANDU leží v rovinách, a čísla každého
referenčního případu formuluje jako větu; periody, spektrální délky ani statistiky případů v jeho
větách nejsou a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nechte studenty nakreslit cyklus modulo 16 na papír dřív, než uvidí podmínku pro plnou periodu. Potom
ukažte RANDU: jednotlivá čísla projdou, ale trojice leží v rovinách. Druhé rozbité cvičení je chyba,
kterou tento balíček opravdu měl: zaokrouhlení vyrobilo korelaci 1 pro proud, který se nemění. Vlastní
kontrola balíčku ji přehlédla, přesné součty nezávislého orákula ne.

## Přístupnost

Stopa je tabulka s jedním řádkem pro každý krok: předchozí číslo, kolikrát se odečetl modul, a číslo,
které zbylo. Nic se nesděluje jen barvou. Tabule zobrazuje dvojice a trojice jako body a periodu,
vzdálenosti spektrálního testu, χ² i korelaci uvádí textem. Jezdcem kroků lze pohybovat šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":1365,"c":1,"count":4096,"m":65536,"seed":4242}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.linear-congruential) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/linear-congruential) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/linear-congruential?file=algorithms%2Flinear-congruential%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":1365,"c":1,"count":4096,"m":65536,"seed":4242}' \| just capabilities invoke algoglyph.linear-congruential -` |
| HTTP | `POST /capabilities/algoglyph.linear-congruential/invoke` (`just capabilities http`) |
| MCP | `algoglyph_linear-congruential` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:848257fca18d853427497938e00848c8e91bc6339ac49fce6904a8ad422312b2` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/linear-congruential/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:34df2d9d3aec40e848be379478cd66d44fabdce66e5a64b3e8c9ff759967b52a` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
