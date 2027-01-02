# Czech glossary

One Czech word for each recurring English one, so that a control, the note that quotes it and the
readout beside it agree (rule `project.bilingual-site`). The texts are in `catalogue/i18n/cs/texts/`.
A text that quotes a control, an input or a readout uses the Czech name given to it there, in the form
it stands in on the control. A name does not inflect: "on Random permutation" is "na vstupu Náhodná
permutace" and "on Already sorted" is "na vstupu Už seřazeno".

| English | Czech | Note |
| --- | --- | --- |
| plate | tabule | |
| readout | údaj | |
| slider, menu, select, toggle | posuvník, nabídka, výběr, přepínač | |
| seed | semínko | "at both seeds listed": u obou uvedených semínek |
| run | běh | |
| trace | záznam, stopa | |
| kernel | jádro | |
| oracle | orákulum | |
| lab | laboratoř | |
| claim | tvrzení | |
| hard bound, hard range | tvrdá mez, tvrdý rozsah | |
| exactly, with no tolerance | přesně, bez tolerance | |
| vertex, edge | vrchol, hrana | |
| source | zdroj | |
| settled | uzavřený | |
| frontier | fronta otevřených | |
| to relax an edge | relaxovat hranu | |
| breadth-first, depth-first search | prohledávání do šířky, do hloubky | |
| directed graph, digraph | orientovaný graf | |
| strong component | silná komponenta | |
| articulation point, cut vertex | artikulace | |
| Kahn's peeling | Kahnovo odebírání | |
| matching, vertex cover | párování, vrcholové pokrytí | |
| key (sorting) | klíč | |
| comparison, exchange, shift | porovnání, výměna, posun | |
| pass, sweep | průchod, tah | |
| in place, stable | na místě, stabilní | |
| rank (union-find) | hodnost | |
| rank (selection) | pořadí | |
| site (union-find) | prvek | |
| hash, digest | otisk | |
| bin, item | koš, věc | next fit and first fit stay as they are |
| cross product, orientation test | vektorový součin, test orientace | |
| convex hull | konvexní obal | |
| bounding volume hierarchy | hierarchie obálek | BVH stays |
| warp, band (time warping) | borcení, pás | |
| correct digits | správné číslice | |

## Numbers

- A decimal comma and a no-break space between thousands: 1,770 is 1 770 and 0.5 % is 0,5 %.
- A space stands before % (na úrovni 99 %); without it the figure is an adjective (90% kvantil).
- Every number, sign, unit and name from the code stands in the Czech text; `scripts/lib/kept-figures.mjs`
  compares them and the static gate refuses a text that lost one. A small number may be a word.
- Names of algorithms' authors take Czech endings; titles of works, names of tools and code do not.
- The reader is addressed as "vy" in notes, controls and data, and as "ty" in goals and exercises.
