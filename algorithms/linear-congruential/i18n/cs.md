---
schema: algoglyph.i18n/v1
id: linear-congruential
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:88d025a433132a16"
  summary: "sha256:a5bc75f6540d6a5d"
  explanation: "sha256:ccc234c8f7338bf1"
  complexity: "sha256:2b845b51506e5c2b"
  exercise.forget-the-increment: "sha256:1becfb6150c47138"
  exercise.correlation-of-a-constant: "sha256:00f45ee4ab049cf2"
  exercise.check-lies: "sha256:3807637de05bde4c"
  precondition.congruential-request-in-range: "sha256:631ad88e32c59d1f"
  property.numbers-follow-the-recurrence: "sha256:185306ffb3e451ac"
  property.period-is-the-first-return: "sha256:84376290ebdfaa83"
  property.pair-vector-is-shortest: "sha256:3772369c4ce6a1f9"
  property.triple-vector-is-shortest: "sha256:67e68bb95bbfcaea"
  property.congruential-statistics: "sha256:3f1f2de2b89a43d5"
  property.draw-trace-replays: "sha256:b207f2349d8a4c7b"
  formal.scope: "sha256:72b885ccbe8ce6bb"
  param.a: "sha256:da3a9f611de328a3"
  param.c: "sha256:71ae30e6bf172677"
  param.count: "sha256:6d710f9569453c8f"
  param.m: "sha256:258b3369fbe23029"
  motivation: "sha256:2f668ff812d07880"
  steps: "sha256:6e9a4036eeac1a28"
  complexity-interpretation: "sha256:72219709c5fd934d"
  experiment: "sha256:af584ad81d09ac36"
  teaching: "sha256:0083dd155e506493"
  accessibility: "sha256:99dd40198aba6092"
  objective.one-draw: "sha256:cec6442420ec0d5f"
  objective.full-period: "sha256:9c0d65e2969506ca"
  objective.spectral-test: "sha256:66b9ddbc60722607"
  misconception.large-modulus: "sha256:1097809387835487"
  misconception.full-period-is-enough: "sha256:77158c86847ca6a1"
  misconception.constant-correlates: "sha256:20fcf99963149ea1"
---

## title

Lineární kongruenční generátor

## summary

x ← (a·x + c) mod m ze semínka spolu s měřeními, která ukazuje tabule: periodou podle Brentovy detekce
cyklu, spektrálním testem dvojic a trojic a rovnoměrností proudu.

## explanation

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

## complexity

O(1) na číslo; perioda nejvýše m

## motivation

Simulace, hry a testy potřebují čísla, která vypadají náhodně a dají se ze stejného semínka získat
znovu. Stačí na to jedno násobení, jedno sčítání a jeden zbytek, a proto byl tento generátor po
desetiletí součástí jazyků a knihoven. Zároveň je na něm nejlépe vidět, jak špatná konstanta zkazí
dobrý nápad: RANDU se používal roky, než se někdo podíval na jeho trojice.

## steps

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

## complexity-interpretation

Číslo stojí vždy stejně bez ohledu na to, kolik jich předcházelo, a stavem je jediné slovo. Perioda je
nejvýše m, protože víc zbytků neexistuje: u referenčního požadavku 65 536. Měření stojí víc než čísla
sama; hledání periody skončí asi po milionu kroků a delší cyklus se ohlásí jako nenalezený.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/linear-congruential?lang=cs) a
spusťte níže uvedený požadavek: modulo 16 se objeví všech 16 zbytků, než se první zopakuje, takže
`period` je 16. Změňte `a` na 7 a spusťte výpočet znovu. Teď a − 1 není dělitelné čtyřmi, perioda
klesne a některé zbytky se neobjeví nikdy.

```json input
{"a":5,"c":3,"m":16,"seed":7,"count":16}
```

## teaching

Nechte studenty nakreslit cyklus modulo 16 na papír dřív, než uvidí podmínku pro plnou periodu. Potom
ukažte RANDU: jednotlivá čísla projdou, ale trojice leží v rovinách. Druhé rozbité cvičení je chyba,
kterou tento balíček opravdu měl: zaokrouhlení vyrobilo korelaci 1 pro proud, který se nemění. Vlastní
kontrola balíčku ji přehlédla, přesné součty nezávislého orákula ne.

## accessibility

Stopa je tabulka s jedním řádkem pro každý krok: předchozí číslo, kolikrát se odečetl modul, a číslo,
které zbylo. Nic se nesděluje jen barvou. Tabule zobrazuje dvojice a trojice jako body a periodu,
vzdálenosti spektrálního testu, χ² i korelaci uvádí textem. Jezdcem kroků lze pohybovat šipkami.

## objective.one-draw

Získat další číslo jedním násobením, jedním sčítáním a jedním zbytkem a v každém řádku přečíst,
kolikrát se odečetl modul.

## objective.full-period

Poznat z násobitele, přírůstku a modulu, zda se objeví všechny zbytky, než se první zopakuje.

## objective.spectral-test

Číst spektrální test jako vzdálenost přímek a rovin, na kterých leží všechny dvojice a trojice.

## misconception.large-modulus

Velký modul zaručuje dlouhou periodu; násobitel malého řádu se ale opakuje po 331 číslech i modulo
2^31 − 1.

## misconception.full-period-is-enough

Plná perioda znamená dobrá čísla; trojice generátoru RANDU však leží v několika rovinách, i když každé
číslo samo vypadá rovnoměrně.

## misconception.constant-correlates

Proud, který se nemění, je dokonale korelovaný; bez jakéhokoli kolísání ale korelace
není definovaná.

## exercise.forget-the-increment

Vynechte z kroku přírůstek, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.

## exercise.correlation-of-a-constant

Odstraňte ošetření proudu, který se nemění. Zaokrouhlení pak vyrobí korelaci 1 tam, kde žádná není;
která vlastnost ji odmítne?

## exercise.check-lies

Znovu vynechaný přírůstek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.congruential-request-in-range

m je celé číslo od 2 do 2^31, a celé číslo od 1 do m − 1 nesoudělné s m, c celé číslo od 0 do m − 1,
seed od 0 do 2^31 − 1 a count od 2 do 65 536.

## property.numbers-follow-the-recurrence

začátkem je semínko modulo m a každé číslo je (a·x + c) mod m z předchozího

## property.period-is-the-first-return

perioda je počet kroků, po kterých se začátek vrátí, nebo žádná, nevrátí-li se do 2^19

## property.pair-vector-is-shortest

vektor dvojic splňuje svou kongruenci a žádný není kratší

## property.triple-vector-is-shortest

vektor trojic splňuje svou kongruenci a žádný není kratší, nebo žádný nemá délku nejvýše 40

## property.congruential-statistics

χ² i korelace se sousedem odpovídají vydaným číslům podle přesných součtů; čísla, která se nemění,
korelaci nemají

## property.draw-trace-replays

první řádky ukazují předchozí číslo, kolikrát se odečetl modul, a číslo, které zbylo

## formal.scope

Lean pro vlastní krok nad přirozenými čísly dokazuje, že každé číslo je menší než modul, že malý
ukázkový generátor má plnou periodu 256 a že trojice generátoru RANDU leží v rovinách, a čísla každého
referenčního případu formuluje jako větu; periody, spektrální délky ani statistiky případů v jeho
větách nejsou a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.a

násobitel nesoudělný s m

## param.c

přírůstek menší než m

## param.m

modul, nejvýše 2^31

## param.count

kolik čísel se má vydat
