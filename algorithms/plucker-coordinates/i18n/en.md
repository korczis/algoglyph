---
schema: algoglyph.i18n/v1
id: plucker-coordinates
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A ray hits a triangle when it passes all three edges on the same side. A camera's rays, a robot's
joint axes and the edges of a scene are all lines in space, and the question asked of them millions
of times is on which side one passes another. Computing the nearest points first needs a division
that fails for parallel lines and rounds for nearly parallel ones. Six numbers for each line answer
the question with one sum of products.

## steps

1. Take a line through the points a and b, directed from a to b. Write down its direction u = b − a and its moment a × b.
2. For two lines multiply the direction of each by the moment of the other, coordinate by coordinate, and add the six products. This is the side product.
3. A positive sum means that the second line passes counterclockwise around the first, seen with the first pointing at you; a negative one means clockwise.
4. When the sum is zero, the lines share a plane. Compare the directions: if they are not proportional, the lines meet in one point.
5. If the directions are proportional, compare the moments by the same factor: if they agree, both are one line, otherwise the lines are parallel.

## complexity-interpretation

Reducing a line costs six multiplications and is done once. After that every pair costs six
multiplications and five additions, and only pairs in one plane cost a few more. The number of pairs
grows with the square of the number of lines, so a scene does not compare everything with
everything; a tree of boxes decides first which edges a ray can come near. The side product has
about three times the digits of a coordinate, which is why coordinates are bounded by 50 000 here:
up to that size every number is an integer that a double holds exactly.

## experiment

1. Run the reference request and find line 0, the axis. Predict for each other line on which side it passes, then read the first five pairs.
2. Run `unit-turn`, `turned-around` and `both-reversed`. Say what reversing one line does to the sign, and what reversing both does.
3. Run `longer-pieces`: the lines are those of `unit-turn`, given by points 3 and 5 apart. Where does the factor 15 come from?
4. Run `meet-off-the-grid`. The lines meet at (1/2, 1/2, 1/2); no step of the script computes that point. How does it know?
5. Run `miss-by-one-at-the-bound` and `meet-at-the-bound`, which differ by one unit in one coordinate of 50 000, and compare the two side products.
6. Run the broken variants and read what the independent oracle says about each pair.

## teaching

Hold one pencil upright and point it at your eye: it becomes a dot. Move a second pencil past it and
say whether it goes around the dot with the clock or against it. Turn the first pencil around and ask
again, then turn the second as well. The sign changes with every turn, and exchanging the two pencils
does not change it. Only then write the six numbers down. Leave zero for last, and let the class find
all three ways in which two pencils can lie in one plane.

## accessibility

The result is a list of pairs with a number and a word for each, so it can be read without the
picture. Every step has a caption that names the two lines, says how they lie and gives the side
product. The second line of the pair is dashed as well as coloured, and a parallel line is a ring
where a passing one is an arrow, so nothing is said by colour alone. The Step slider moves with the
arrow keys.

## objective.six-numbers

Write a line in space as six numbers, the direction from its first point to its second and the moment, and say why the moment is the same at every point of the line.

## objective.sign-is-a-side

Read from the sign of one sum of six products on which side a second line passes the first, and connect that number with the volume of the tetrahedron of the four points.

## objective.three-zeros

Tell apart the three ways the sum can be zero, lines that meet, parallel lines and one line given twice, from the same six numbers.

## misconception.lines-usually-meet

Two lines in space usually meet somewhere; in space they usually pass each other, and meeting is the special case in which the side product is exactly zero.

## misconception.zero-means-meet

A side product of zero means that the lines meet; it means that they share a plane, and parallel lines do so without a common point.

## misconception.numbers-of-the-points

The six numbers belong to the two points; other points of the same line multiply all six by one factor, and with it the side product, so the sign stays unless the direction is turned around.
