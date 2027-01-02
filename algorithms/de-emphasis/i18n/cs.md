---
schema: algoglyph.i18n/v1
id: de-emphasis
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:f5daccece4c343e6"
  summary: "sha256:1b287db43862b6b4"
  explanation: "sha256:81240bd74b0aa007"
  complexity: "sha256:0603bfe24b9d3a56"
  exercise.remembers-the-sample: "sha256:8d6e36f61805a2a1"
  exercise.check-lies: "sha256:b872303d9c98981c"
  precondition.samples-to-emphasise: "sha256:2a5d949f4f727e4b"
  precondition.rate-and-time-constant: "sha256:f820571ceb12e7b7"
  property.one-value-a-sample: "sha256:c33cdcab950c5d84"
  property.the-two-sides-undo-each-other: "sha256:f5ec2a7d4d863f77"
  property.share-and-corner: "sha256:1a474dc7b4dd5555"
  formal.scope: "sha256:2a3ea289abf82386"
  param.boost: "sha256:1599a02bddc838c0"
  param.sample_rate: "sha256:3ca3f2059349a9f4"
  param.samples: "sha256:640aec9c6ae7bd69"
  param.tau: "sha256:bbcb9580e0e414f2"
  motivation: "sha256:8cee4f3e98af7268"
  steps: "sha256:f6a7dede7b40d2b9"
  complexity-interpretation: "sha256:804ac7846d6d4296"
  experiment: "sha256:48d3096de6c1cde7"
  teaching: "sha256:b892f785bea99229"
  accessibility: "sha256:70a3e8e323485ab9"
  objective.solve-the-equation: "sha256:96d776142052ed16"
  objective.noise-not-music: "sha256:197d68cac614f1c6"
  objective.three-names-of-tau: "sha256:a1ee4099945047f5"
  misconception.dulls-the-music: "sha256:335004a4ca9b5238"
  misconception.matter-of-taste: "sha256:986ad7854c426f67"
  misconception.studio-noise: "sha256:c18a016050ef4412"
---

## title

De-emfáze

## summary

Výšky, které stanice před odesláním zesílila, se vrátí zpátky dolů a s nimi i šum, který přibyl cestou.

## explanation

FM stanice přičítá ke zvuku `tau` mikrosekund jeho sklonu, x = y + tau·y′, což zesílí všechno nad zlomem (`corner`) 1/(2π·tau). Přijímač řeší tutéž rovnici pro y. Mezi vzorky je sklon rozdíl: s d = `tau` · `sample_rate` je x = y + d·(y − předchozí y), takže každý výstup je (x + d · předchozí výstup) / (1 + d). Z předchozího výstupu si nechá podíl `keep` = d/(1 + d) a zbytek vezme ze vzorku. Kde je `boost` true, běží strana stanice. Jedna přesně ruší druhou, ale šum, který přišel mezi nimi, se jen zeslabí. `steps` drží pro každý vzorek, co se od předchozího výstupu změnilo, a hodnotu.

## complexity

O(1) na vzorek, dvě násobení a jedno sčítání, a jedno číslo uchované mezi vzorky

## exercise.remembers-the-sample

Pamatuj si místo posledního výstupu poslední vzorek, snadný přehmat u filtru s jednou pamětí, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Konstanta ho skryje.

## exercise.check-lies

Stejný přehmat a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-emphasise

samples drží 1 až 1024 čísel v mezích ±1e6 a boost je true nebo false.

## precondition.rate-and-time-constant

sample_rate je číslo od 1000 do 1e7 a tau od 1 do 1000.

## property.one-value-a-sample

na každý vzorek připadá jeden krok, v pořadí, a jeho změna je hodnota bez té předchozí

## property.the-two-sides-undo-each-other

hodnoty přijímače jsou vážený součet všech dosavadních vzorků a tentýž součet přes hodnoty stanice je to, co dostala

## property.share-and-corner

keep je podíl předchozího výstupu, který zůstává, corner frekvence 1/(2π·tau)

## formal.scope

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, ve kterém mají oba dělitelé inverzi, že se filtr stanice a filtr přijímače při každém vzorku navzájem ruší, že šum přidaný mezi nimi vyjde odfiltrovaný vedle nezměněného signálu, kolik z konstanty ještě chybí po libovolném počtu vzorků, a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, jak daleko je rozdíl od analogového obvodu, kolik šumu ubude, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 hodnot v mezích ±1e6

## param.sample_rate

vzorků za sekundu, 1000 až 1e7

## param.tau

časová konstanta: 50 v Evropě, 75 v Americe

## param.boost

true pro to, co dělá stanice, false pro to, co dělá přijímač

## motivation

Nalaď slabou FM stanici a ruší tě sykot, ne brum: šum FM leží ve výškách. Ve třicátých letech proto stanice
začaly vysílat výšky hlasitěji, než jsou, aby je přijímač mohl zase ztlumit i se sykotem. Od té doby má ten
filtr každý FM přijímač, tehdy odpor a kondenzátor, dnes tři řádky kódu.

## steps

1. Spočítej d, časovou konstantu ve vzorcích: `tau` krát `sample_rate` děleno milionem.
2. Vezmi vzorek a d krát předchozí výstup a vyděl 1 + d; to je hodnota (`value`).
3. Zapamatuj si ji pro další vzorek.
4. Pro stranu stanice nastav `boost`: vzorek a d krát jeho rozdíl od posledního.
5. Přečti `keep`, kolik z minulosti pokaždé zůstane, a zlom (`corner`) v hertzech.

```math
d = \frac{\tau f_s}{10^6}, \qquad y_n = \frac{x_n + d\,y_{n-1}}{1 + d}
```

Časová konstanta τ v mikrosekundách se převede na d vzorků. Přijímač přičte ke vzorku d krát svůj
poslední výstup a vydělí to jedničkou plus d.

```math
y_n = x_n + d\,(x_n - x_{n-1})
```

Stanice dělá opak: ke vzorku přičte d krát jeho rozdíl od posledního.

## complexity-interpretation

Dvě násobení a jedno zapamatované číslo, levnější filtr není. Přesto běží na vysoké frekvenci
diskriminátoru, čtyřikrát až osmkrát nad zvukem, protože tam rozdíl dobře zastupuje sklon.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/de-emphasis) a spusť požadavek níže,
stranu stanice pro skok. Hrana vyletí na 4 a skok stojí na 1. Zkopíruj hodnoty do `samples`, nastav
`boost` na false a spusť znovu: skok je zpátky, na poslední číslici.

```json input
{"samples":[0,1,1,1,0,0],"sample_rate":60000,"tau":50,"boost":true}
```

## teaching

Začni oběma rovnicemi vedle sebe a nech studenty vyřešit druhou pro y; žádná transformace není potřeba. Pak
se zeptej, kde přišel šum, jestli před filtrem stanice, nebo za ním, a co z toho plyne. Rozbité cvičení si
pamatuje špatné číslo; zeptej se, proč by to dlouhý stálý tón neukázal. Řekni nahlas, že soubor v Leanu
dokazuje, že je dvojice přesná pro každý signál, a neříká nic o tom, kolik šumu tam je.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se změnou a hodnotou, takže přiblížení ke skoku se
čte jako změny, které se zmenšují stále stejným poměrem. `keep` a `corner` jsou jednotlivé hodnoty, které
čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## objective.solve-the-equation

Odvodit rekurzi přijímače z rovnice stanice.

## objective.noise-not-music

Vysvětlit, proč šum klesne a hudba se nezmění.

## objective.three-names-of-tau

Převést časovou konstantu na zlomovou frekvenci a na podíl ponechaný na vzorek.

## misconception.dulls-the-music

De-emfáze hudbu neotupí; bere zpátky, co stanice přidala.

## misconception.matter-of-taste

Konstanta není věc vkusu; v Evropě je 50 µs, v Americe 75 µs a ta špatná změní výšky.

## misconception.studio-noise

Proti šumu, který byl už ve studiu, nepomůže; ten prošel oběma filtry.
