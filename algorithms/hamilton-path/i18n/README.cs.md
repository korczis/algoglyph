---
# Derived by `node scripts/i18n.mjs --write` from algorithms/hamilton-path (i18n/*.md, algorithm.rhai, contract.json), algorithms/hamilton-path/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: hamilton-path
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Hamiltonovská cesta prohledáváním s návratem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/hamilton-path?file=algorithms%2Fhamilton-path%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde cestu, která projde každým vrcholem neorientovaného grafu právě jednou, prohledáváním s návratem:
prodlužuje cestu o souseda, který na ní neleží, při uváznutí krok vrátí a postupně zkouší každý výchozí
vrchol, dokud cesta nepokryje všechny vrcholy nebo se nevyčerpají všechny možnosti.

## Proč na tom záleží

Vrtačka navštíví každý otvor desky plošných spojů, návštěvník každý sál muzea a ani jeden nechce projít
stejným místem dvakrát. Zda taková trasa existuje, se snadno ověří, když ji někdo ukáže, a těžko
zjišťuje: není známa žádná metoda, která by v nejhorším případě nemusela zkoušet tolik cest, že jejich
počet s velikostí grafu exploduje.

## Jak to funguje

Sousedé se zkoušejí od toho, který má nejméně dalších voleb (při shodě podle indexu hrany). Se zapnutým
`prune` dvě ořezání odstraní jen větve, které uspět nemohou, takže hledání zůstává úplné: cesta, z jejíhož
konce už nejsou dosažitelné všechny vrcholy mimo ni, se opustí, a pokud existuje vrchol stupně jedna
(musí být koncem), zkoušejí se jako výchozí jen takové vrcholy; tři a více z nich nebo vrchol bez hrany
znamenají, že cesta není. Problém je NP-úplný, proto je hledání omezené: `status` je `found`, `none`,
když se vyzkoušely všechny větve, nebo `stopped`, když dřív došlo `max_steps` prodloužení a návratů.
`steps` je počítá, `path` uvádí vrcholy a `edges` indexy hran mezi nimi. `moves` popisuje prvních 500
tahů hledání: začátek, prodloužení nebo návrat, vrchol, kterého se týká, a délku cesty po něm.

### Krok za krokem

1. Začněte cestu v jednom vrcholu.
2. Prodlužte ji k sousedovi, který na ní ještě neleží, nejdřív k tomu s nejméně volnými sousedy.
3. Leží-li na cestě všechny vrcholy, je nalezena.
4. Nemá-li konec žádného volného souseda, vraťte se: poslední vrchol odeberte a zkuste další volbu.
5. Když je výchozí vrchol vyčerpaný, začněte v dalším. Když jsou vyčerpané všechny, cesta neexistuje.

Se zapnutým ořezáváním se cesta opustí i tehdy, když z jejího konce nejsou dosažitelné všechny chybějící
vrcholy, a vrchol s jedinou hranou, který může být jen koncem, je jediným druhem zkoušeného začátku.

## Předpoklady

- vertices je 1 až 36, edges obsahuje nejvýše 700 dvojic vrcholů od 0 do vertices − 1, prune je true nebo false a max_steps je 1 až 2 000 000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [0,4], [1,2], [1,5], … 24 položek]` | nejvýše 700 položek | neorientované hrany [from, to] |
| `max_steps` | celé číslo | `200000` | od 1, do 2000000 | kolik prodloužení a návratů se udělá, než se hledání zastaví |
| `prune` | ano, nebo ne | `true` |  | odříznout větve, které nemohou uspět |
| `vertices` | celé číslo | `16` | od 1, do 36 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `edges` | seznam celých čísel |
| `moves` | seznam záznamů (action, length, vertex) |
| `path` | seznam celých čísel |
| `status` | text |
| `steps` | celé číslo |

## Složitost

**v nejhorším případě exponenciální; problém je NP-úplný**

Každý přidaný vrchol může počet zkoušených cest znásobit, takže dvacet vrcholů může být hned hotových a
čtyřicet beznadějných. Ořezávání odstraní celé větve a na odpovědi nic nezmění, ale není známo žádné,
které by pomohlo na každém grafu. Proto má hledání rozpočet a může odpovědět `stopped`.

## Cíle učení

- Prohledávat úplně s návratem: prodlužovat cestu o souseda, který na ní neleží, při každém návratu poslední vrchol uvolnit a postupně zkusit každý výchozí vrchol.
- Zkoušet nejdřív sousedy s nejméně volnými sousedy a cestu opustit, jakmile z jejího konce nejsou dosažitelné všechny zbývající vrcholy.
- Využít stavbu vstupu: obdélníková mřížka má cestu vždy (řádek po řádku jako had) a tři vrcholy stupně jedna cestu hned vylučují.
- Vypnout ořezávání a sledovat, jak prosté hledání místo toho zkouší každý začátek a každou větev.

## Časté omyly

- Ořezávání nedělá hledání nepřesným; obě ořezání odstraňují jen větve, které uspět nemohou, takže s nimi i bez nich se cesta najde právě tehdy, když existuje.
- Graf, kde má každý vrchol hranu, takovou cestu má; hvězda se třemi paprsky ji však nemá, protože špička každého paprsku by musela být koncem.
- Stopped znamená, že cesta není; znamená však, že došly kroky, a delší hledání ji ještě může najít.

## Cvičení

- **stop-one-vertex-short** · Přijměte cestu o jeden vrchol dřív, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **forget-to-clear** · Nechte vrchol označený, i když se z něj hledání vrátí. Tento graf cestu má; proč se teď tvrdí, že ne?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/hamilton-path?lang=cs) a spusťte
níže uvedený požadavek: hvězda se třemi cípy cestu nemá a ořezané hledání to řekne za 0 kroků. Nastavte
`prune` na false a podívejte se, kolik `steps` potřebuje ke stejné jistotě. Potom přidejte hranu `[1,2]`
a cesta se objeví.

```json input
{"vertices":4,"prune":true,"max_steps":100,"edges":[[0,1],[0,2],[0,3]]}
```

## Co kontroluje nezávislé orákulum

- `path-visits-every-vertex`: nalezená cesta projde každým vrcholem jednou po hranách, které uvádí, a jiný verdikt žádnou neuvádí
- `verdict-by-counting`: none se řekne jen o grafu bez takové cesty, což se do 14 vrcholů ověří počítáním sledů, a stopped jen tehdy, když došly kroky
- `search-replayed`: verdikt, cesta, kroky i prvních 500 tahů jsou stejné jako u popsaného hledání

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že vrchol s jedním sousedem může být jen koncem takové cesty, a pro každý referenční
případ formuluje verdikt vlastního úplného hledání; že ořezání podle dosažitelnosti žádnou cestu
neztratí, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nakreslete malou mapu a nechte studenty hledat trasu tužkou a gumou: guma je návrat. Zeptejte se, jak
vědí, že žádná není; tam začíná zkoušení všeho. Druhé rozbité cvičení na gumu zapomene a popře cestu,
která existuje. Orákulum cesty počítá, aniž by nějakou sestavilo, přičítáním a odčítáním sledů.

## Přístupnost

Stopa je tabulka s jedním řádkem na tah: start, extend nebo retreat, vrchol a délka cesty. Nic se
nesděluje jen barvou. Tabule konce nalezené cesty pojmenuje textem. Počet vrcholů i kroky jsou jezdce
ovladatelné šipkami a ořezávání je přepínač.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[0,4],[1,2],[1,5],[2,3],[2,6],[3,7],[4,5],[4,8],[5,6],[5,9],[6,7],[6,10],[7,11],[8,9],[8,12],[9,10],[9,13],[10,11],[10,14],[11,15],[12,13],[13,14],[14,15]],"max_steps":200000,"prune":true,"vertices":16}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.hamilton-path) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/hamilton-path) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/hamilton-path?file=algorithms%2Fhamilton-path%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[0,4],[1,2],[1,5],[2,3],[2,6],[3,7],[4,5],[4,8],[5,6],[5,9],[6,7],[6,10],[7,11],[8,9],[8,12],[9,10],[9,13],[10,11],[10,14],[11,15],[12,13],[13,14],[14,15]],"max_steps":200000,"prune":true,"vertices":16}' \| just capabilities invoke algoglyph.hamilton-path -` |
| HTTP | `POST /capabilities/algoglyph.hamilton-path/invoke` (`just capabilities http`) |
| MCP | `algoglyph_hamilton-path` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:49f814e8fb11a21a9bdfba8a3602f8992baad0c85bed23fef2d872373d904ee0` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/hamilton-path/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:534d469d0bf971370794de8f95aacce11f9927ed7b4cfaecac05338ed9ec5472` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
