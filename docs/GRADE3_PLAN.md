# Grade 3 lesson testing plan

A complete third-grade testing track for the site, aligned to the Math in
Focus (Singapore Math) Grade 3 sequence. Every problem is **original**: the
tests follow each lesson's objective and difficulty, but no text, problem or
picture is copied from any book. Numbers, names and contexts are generated
fresh each time; pictures are drawn as SVG.

## Sources used for alignment

| Book | What it gave us |
|---|---|
| Student Edition **3A** (2020) — not available here | Its six chapters and several lesson titles, from the [EdReports review](https://edreports.org/reports/detail/math-in-focus-singapore-math-2021/third-grade/gateway-one) of the 2020/2021 edition: 1 Numbers to 10,000 (1.5 Rounding to the Nearest Hundred), 2 Addition Within 10,000 (2.1 Addition Patterns, 2.3 Adding Fluently Within 1,000), 3 Subtraction (3.2 Subtracting Fluently Within 1,000), 4 the tables of 6, 7, 8, 9, 11 and 12 (4.1 Multiplying by 6 … 4.8 Dividing Using Multiplication Facts), 5 Multiplication (5.2 Without / 5.3 With Regrouping), 6 Using Bar Models: The Four Operations (6.3 Real-World Problems: Four Operations). Chapter 3 and 4 titles and the rest of the lesson split are ours. |
| Student Edition **3B** (2020) | Chapters 7–12, their lessons and objectives (table of contents, chapter openers, reviews), and the level expected in each Chapter Review. Its definitions are followed where they matter (e.g. a trapezoid has *only one* pair of parallel sides; each special quadrilateral has one name). |
| Workbook **3B** (2018 edition) | The same strand in the older edition, plus topics 3B (2020) does not cover: money, metric length, two-step measurement problems, customary units, adding/subtracting hours and minutes, temperature, congruence and symmetry. |
| Enrichment **3A** (2015) | Book A's chapters 1–9 and the kinds of thinking its challenge problems ask for (digit clues, missing digits, patterns, working backward, multi-step bar models), used to set the level of each Book A chapter's **Challenge** lesson. |

## Structure on the site

Category **Grade 3** on the home page (listed first):

- **One test per chapter**: Book A chapters 1–6 of the 2020 edition (`/test/grade3-2020a-1` … `grade3-2020a-6`), Book B chapters 7–12 (`/test/grade3-ch7` … `grade3-ch12`), five extra topics (`grade3-money`, `grade3-length`, `grade3-customary`, `grade3-time-temp`, `grade3-shapes`), and Book A of the 2015/2018 editions, chapters 1–9 (`grade3-a1` … `grade3-a9`; it also has long division, which the 2020 edition leaves to grade 4). The 2020 Book A reuses the older Book A's question types, regrouped into its six chapters, plus addition and subtraction patterns and the 11 and 12 tables. Each offers:
  - **Chapter test**: every lesson mixed; each kind of question appears once before any repeats (`serveRandom` in lib/suite.ts).
  - **Lesson practice**: one lesson only.
- **Year Review** (`/test/grade3-review`): the whole year, Book A, Book B, the extra topics, or any single chapter.
- **Answer modes**: *As in the original* (typed where a typed answer is natural, otherwise multiple choice), *Multiple choice*, or *Typing the answer*.
- **Lengths**: 5–25 problems per chapter test, 10–40 for the review.

In numbers: 26 chapter tests, 117 lessons, 347 distinct question types.

## How a class or family can use it

1. **Teach a lesson, then practise it**: pick the lesson in the chapter test's "What kind of problems?" list, 10 problems, *As in the original*. Every wrong answer shows a worked solution; *Redo missed* lets you immediately retry the problems you missed.
2. **End of chapter**: the *Chapter test*, 20 problems. Aim for 80% before moving on; the Progress page keeps each attempt (in the browser only).
3. **Same test for everyone**: the test number in the link (`?seed=…&o=…&n=…`) gives every student the same problems, so a teacher can share one link for a quiz and go over it together.
4. **Every few chapters**: the Year Review on the chapters done so far; at the end of each book and of the year, the whole book / *The whole year*.
5. **Stronger students**: each Book A chapter ends with a **Challenge** lesson at enrichment level; Book B lessons end with a "think harder" question type.

## Quality gates (automated)

Every question type passes `tests/grade3-helpers.ts` `checkChapter`, run by `npm test` for every source × answer mode × 120 seeds:

- deterministic (same seed → same problem), no `undefined`/`NaN`;
- the right answer is graded right **and** a wrong answer is graded wrong;
- 3–5 distinct choices in multiple choice; distractors come from real misconceptions and the solution explains them;
- every formula parses in MathJax (no plain-text fractions or exponents);
- every picture is valid SVG; per-chapter tests also check that pictures match their data (shaded parts, bar heights, ruler marks, X counts, grid areas, right angles, parallel sides, quadrilateral types);
- enough variety (≥ 20 different questions per type in 120 seeds);
- puzzles with clues or missing digits have exactly one answer (checked by brute force).

The browser sweep (`scripts/browser-sweep.mjs`) runs every Grade 3 test like the rest of the site.

## Chapters, lessons and objectives

### Book A

#### Book A, Chapter 1: Numbers to 10,000 — `/test/grade3-2020a-1`

_How can you read, write, compare and round numbers to 10,000?_

| Lesson | Objective | Question types |
|---|---|---|
| 1.1 Counting | Count on and back by 1s, 10s, 100s and 1,000s, and read numbers shown with base-ten blocks. | 3 |
| 1.2 Place Value | Find the value of each digit, and move between standard form, expanded form and words. | 3 |
| 1.3 Comparing and Ordering Numbers | Compare and order 4-digit numbers using place value. | 4 |
| 1.4 Number Patterns | Find 1, 10, 100 or 1,000 more or less, complete patterns and name their rules. | 3 |
| 1.5 Rounding Numbers to the Nearest Ten and Hundred | Round numbers to the nearest ten and hundred using a number line and place value. | 3 |
| 1.C Challenge | Reason with clues, digit cards and changing patterns. | 5 |

#### Book A, Chapter 2: Addition Within 10,000 — `/test/grade3-2020a-2`

_How do you use patterns, mental math and place value to add?_

| Lesson | Objective | Question types |
|---|---|---|
| 2.1 Addition Patterns | Use basic facts and place value to add tens, hundreds and thousands. | 2 |
| 2.2 Mental Addition and Estimating Sums | Add mentally and estimate sums by rounding. | 7 |
| 2.3 Adding Fluently Within 1,000 | Add 3-digit numbers with and without regrouping. | 6 |
| 2.4 Adding Within 10,000 | Add 4-digit numbers with regrouping and find missing digits. | 5 |
| 2.5 Real-World Problems: Addition | Solve one- and two-step word problems by adding. | 2 |
| 2.C Challenge | Solve letter puzzles, place plus signs, choose digits for the greatest or least sum, and add cleverly. | 5 |

#### Book A, Chapter 3: Subtraction Within 10,000 — `/test/grade3-2020a-3`

_How do you use patterns, mental math and place value to subtract?_

| Lesson | Objective | Question types |
|---|---|---|
| 3.1 Subtraction Patterns | Use basic facts and place value to subtract tens, hundreds and thousands. | 2 |
| 3.2 Subtracting Fluently Within 1,000 | Subtract 3-digit numbers with and without regrouping. | 6 |
| 3.3 Mental Subtraction and Estimating Differences | Subtract mentally and estimate differences by rounding. | 7 |
| 3.4 Subtracting Within 10,000 | Subtract across zeros, check with addition, and find missing digits. | 6 |
| 3.5 Real-World Problems: Subtraction | Solve one- and two-step word problems by subtracting. | 2 |
| 3.C Challenge | Solve letter puzzles, place minus signs, choose digits for the greatest or least difference, and work backward. | 5 |

#### Book A, Chapter 4: Multiplication Tables of 6, 7, 8, 9, 11, and 12 — `/test/grade3-2020a-4`

_How can you use facts you know to find new multiplication and division facts?_

| Lesson | Objective | Question types |
|---|---|---|
| 4.1 Multiplying by 6 and 7 | Find facts of 6 and 7 by skip counting and by known facts (7 × 6 = 5 × 6 + 2 × 6), with arrays, groups and tens. | 6 |
| 4.2 Multiplying by 8 and 9 | Find facts of 8 and 9 by doubling, by 10 groups minus one, with arrays, groups, tens and word problems. | 6 |
| 4.3 Multiplying by 11 and 12 | Find facts of 11 and 12 by splitting into 10 and 1 or 10 and 2, and solve problems. | 2 |
| 4.4 Dividing Using Multiplication Facts | Use related multiplication facts, including 11s and 12s, to divide. | 5 |
| 4.C Challenge | Common multiples, clue puzzles about factor pairs, money made or lost over two batches, and counting arrays with a part missing. | 4 |

#### Book A, Chapter 5: Multiplication — `/test/grade3-2020a-5`

_How do you multiply a 2- or 3-digit number by a 1-digit number?_

| Lesson | Objective | Question types |
|---|---|---|
| 5.1 Multiplying Without Regrouping | Multiply 2- and 3-digit numbers by a 1-digit number in columns and by place value, without regrouping. | 4 |
| 5.2 Multiplying With Regrouping | Multiply with regrouping in the ones and tens. | 4 |
| 5.3 Multiplying 3-Digit Numbers | Multiply 3-digit numbers by a 1-digit number with regrouping, estimate products and check that answers are reasonable; one- and two-step word problems. | 4 |
| 5.C Challenge | Missing-digit multiplications, adding many numbers by pairing, heads-and-legs problems and choosing factors for a target product. | 5 |

#### Book A, Chapter 6: Using Bar Models: The Four Operations — `/test/grade3-2020a-6`

_How can bar models help you solve real-world problems?_

| Lesson | Objective | Question types |
|---|---|---|
| 6.1 Bar Models: Addition and Subtraction | Use part-whole and comparison bar models to add and subtract. | 8 |
| 6.2 Bar Models: Multiplication and Division | Use equal-unit and times-as-many bar models to multiply and divide. | 7 |
| 6.3 Real-World Problems: Four Operations | Solve two-step problems with any of the four operations. | 6 |
| 6.C Challenge | Reason with bar models about totals, differences, units and changes. | 8 |

### Book B

#### Book B, Chapter 7: Fractions — `/test/grade3-ch7`

_How can you find equivalent fractions?_

| Lesson | Objective | Question types |
|---|---|---|
| 7.1 Understanding Unit Fractions | Name equal parts of a whole with unit fractions and know what the numerator and denominator mean. | 5 |
| 7.2 Fractions as Part of a Whole | Name the shaded and unshaded parts of a whole, place fractions on a number line and write whole numbers as fractions. | 6 |
| 7.3 Fractions as Part of a Set | Name a fraction of a set of objects and find a fraction of a set with bar models. | 5 |
| 7.4 Understanding Equivalent Fractions | Find equivalent fractions with models and number lines, and find missing numerators and denominators. | 5 |
| 7.5 Comparing Fractions | Compare and order fractions with the same denominator or the same numerator, using models. | 5 |

#### Book B, Chapter 8: Measurement — `/test/grade3-ch8`

_How can you measure mass and volume?_

| Lesson | Objective | Question types |
|---|---|---|
| 8.1 Mass: Kilograms and Grams | Read scales and balances in kilograms and grams, convert, compare and estimate masses (1 kg = 1,000 g). | 5 |
| 8.2 Liquid Volume: Liters and Milliliters | Read measuring cups in liters and milliliters, convert (1 L = 1,000 mL), tell capacity from volume and estimate. | 6 |
| 8.3 Real-World Problems: One-Step Problems | Add, subtract, multiply and divide masses and volumes in word problems, using bar models. | 6 |

#### Book B, Chapter 9: Area and Perimeter — `/test/grade3-ch9`

_What is the relationship between area and perimeter?_

| Lesson | Objective | Question types |
|---|---|---|
| 9.1 Area | Find area by counting square units, including half squares, and compare areas. | 5 |
| 9.2 Square Units (cm² and in²) | Measure area in square centimeters and square inches on grids. | 4 |
| 9.3 Square Units (m² and ft²) | Measure area in square meters and square feet and choose a sensible unit. | 5 |
| 9.4 Perimeter and Area | Find perimeter and area of figures, multiply length × width, find a missing side and the area of L- and T-shapes. | 6 |
| 9.5 More Perimeter | Find perimeters of polygons, missing sides, real-world perimeters, and compare area with perimeter. | 6 |

#### Book B, Chapter 10: Time — `/test/grade3-ch10`

_How do you use a timeline to represent the start time, end time, and elapsed time of an activity?_

| Lesson | Objective | Question types |
|---|---|---|
| 10.1 Telling Time | Tell time to the nearest minute using past and to, write it as h:mm, and use a.m. and p.m. | 5 |
| 10.2 Converting Hours and Minutes | Convert between hours and minutes and compare lengths of time. | 4 |
| 10.3 Elapsed Time | Find elapsed time, end time and start time with a timeline, across the hour and across noon or midnight. | 4 |

#### Book B, Chapter 11: Graphs and Line Plots — `/test/grade3-ch11`

_How can you organize data?_

| Lesson | Objective | Question types |
|---|---|---|
| 11.1 Making Picture Graphs with Scales | Read and make picture graphs whose symbols stand for 2, 5 or 10, including half symbols. | 4 |
| 11.2 Making Bar Graphs with Scales | Make and read bar graphs with scales of 2, 5 or 10 from tables and picture graphs. | 4 |
| 11.3 Reading and Interpreting Bar Graphs | Answer one- and two-step questions from horizontal and vertical bar graphs. | 5 |
| 11.4 Line Plots and Estimation | Measure lengths to the nearest half or quarter inch and show and read the data on a line plot. | 5 |

#### Book B, Chapter 12: Angles, Lines, and Two-Dimensional Figures — `/test/grade3-ch12`

_How can you classify polygons?_

| Lesson | Objective | Question types |
|---|---|---|
| 12.1 Introducing Angles | Know points, lines and line segments, and tell right angles from angles less than or greater than a right angle. | 6 |
| 12.2 Introducing Perpendicular and Parallel Lines | Identify perpendicular and parallel lines and line segments in pictures, figures and letters. | 5 |
| 12.3 Polygons | Tell polygons from other figures and name polygons by their number of sides, vertices and angles. | 4 |
| 12.4 Quadrilaterals | Name and describe squares, rectangles, rhombuses, parallelograms and trapezoids by their sides and angles. | 5 |

### More topics

#### Money — `/test/grade3-money`

_How do you read, add and subtract amounts of money and make change?_

| Lesson | Objective | Question types |
|---|---|---|
| M.1 Dollars and Cents | Count bills and coins; write amounts as \$3.45 or 345¢ and compare them. | 3 |
| M.2 Adding Money | Add money with and without regrouping 100 cents as a dollar. | 3 |
| M.3 Subtracting Money | Subtract money with and without regrouping a dollar as 100 cents. | 3 |
| M.4 Making Change | Find the change from a bill by subtracting or counting up, and choose the coins and bills. | 3 |
| M.5 Real-World Problems: Money | Solve one- and two-step money word problems with bar models. | 3 |

#### Metric Length and Measurement Problems — `/test/grade3-length`

_How do you measure, convert and compare lengths in meters, centimeters and kilometers, and solve two-step measurement problems?_

| Lesson | Objective | Question types |
|---|---|---|
| L.1 Meters and Centimeters | Read lengths in meters and centimeters, convert (1 m = 100 cm), compare, add and subtract. | 5 |
| L.2 Kilometers and Meters | Convert between kilometers and meters (1 km = 1,000 m), compare distances and solve distance problems. | 4 |
| L.3 Choosing Units and Estimating | Choose cm, m or km to measure, estimate lengths and find how many parts make a length. | 3 |
| L.4 Two-Step Measurement Problems | Solve two-step word problems with length, mass and liquid volume. | 4 |

#### Customary Length, Weight and Capacity — `/test/grade3-customary`

_How do you measure and convert lengths, weights and capacities in inches, feet, yards, ounces, pounds, cups, pints, quarts and gallons?_

| Lesson | Objective | Question types |
|---|---|---|
| C.1 Measuring Length | Measure with an inch ruler, choose in., ft, yd or mi, convert (1 ft = 12 in., 1 yd = 3 ft) and solve length problems. | 4 |
| C.2 Measuring Weight | Choose ounces or pounds, estimate weights, convert (1 lb = 16 oz) and solve weight problems. | 3 |
| C.3 Measuring Capacity | Read a measuring cup, choose c, pt, qt or gal, convert (2 c = 1 pt, 2 pt = 1 qt, 4 qt = 1 gal) and solve capacity problems. | 4 |

#### Adding and Subtracting Time; Temperature — `/test/grade3-time-temp`

_How do you add and subtract hours and minutes, read a thermometer, and solve time and temperature problems?_

| Lesson | Objective | Question types |
|---|---|---|
| T.1 Adding Hours and Minutes | Add hours and minutes, regrouping 60 minutes as 1 hour. | 3 |
| T.2 Subtracting Hours and Minutes | Subtract hours and minutes, regrouping 1 hour as 60 minutes. | 3 |
| T.3 Measuring Temperature | Read thermometers in °F and °C, describe temperatures, and find temperature changes. | 4 |
| T.4 Real-World Problems: Time and Temperature | Solve problems with fast and slow clocks, elapsed time and temperature changes. | 3 |

#### Congruent Figures and Symmetry — `/test/grade3-shapes`

_How can you tell if two figures are congruent, and how do you find lines of symmetry?_

| Lesson | Objective | Question types |
|---|---|---|
| S.1 Congruent Figures | Recognize congruent figures (same shape and size) after a slide, flip or turn, and tell them from figures of a different shape or size. | 3 |
| S.2 Symmetry | Decide whether a line is a line of symmetry, count lines of symmetry, and complete a symmetric figure. | 3 |

### Book A, 2015/2018 edition

#### Book A (2015/2018 ed.), Chapter 1: Numbers to 10,000 — `/test/grade3-a1`

_How do you count, read, write, compare and order numbers to 10,000?_

| Lesson | Objective | Question types |
|---|---|---|
| A1.1 Counting | Count on and back by 1s, 10s, 100s and 1,000s, and read numbers shown with base-ten blocks. | 3 |
| A1.2 Place Value | Find the value of each digit, and move between standard form, expanded form and words. | 3 |
| A1.3 Comparing and Ordering Numbers | Compare and order 4-digit numbers using place value. | 4 |
| A1.4 Number Patterns | Find 1, 10, 100 or 1,000 more or less, complete patterns and name their rules. | 3 |
| A1.C Challenge | Reason with clues, digit cards and changing patterns. | 5 |

#### Book A (2015/2018 ed.), Chapter 2: Mental Math and Estimation — `/test/grade3-a2`

_How can you add and subtract in your head, and how do you estimate?_

| Lesson | Objective | Question types |
|---|---|---|
| A2.1 Mental Addition | Add mentally by adding tens then ones and by adding a round number and adjusting. | 4 |
| A2.2 Mental Subtraction | Subtract mentally by subtracting tens then ones and by subtracting a round number and adjusting. | 4 |
| A2.3 Rounding Numbers | Round numbers to the nearest ten and hundred using a number line and place value. | 3 |
| A2.4 Estimating Sums and Differences | Estimate by rounding and by front-end estimation, and use estimates to check answers. | 3 |
| A2.C Challenge | Chain mental steps, work backward from rounded values and find errors in estimates. | 5 |

#### Book A (2015/2018 ed.), Chapter 3: Addition up to 10,000 — `/test/grade3-a3`

_How do you add numbers up to 10,000, with and without regrouping?_

| Lesson | Objective | Question types |
|---|---|---|
| A3.1 Addition Without Regrouping | Add 3- and 4-digit numbers when no place makes ten. | 3 |
| A3.2 Regrouping Ones and Tens | Add with regrouping in the ones and tens. | 3 |
| A3.3 Regrouping Hundreds | Add with regrouping in the hundreds (and in several places), including sums past 1,000. | 3 |
| A3.4 Missing Digits | Use place value and regrouping to find missing digits in additions. | 2 |
| A3.5 Real-World Problems: Addition | Solve one- and two-step word problems by adding. | 2 |
| A3.C Challenge | Solve letter puzzles, place plus signs, choose digits for the greatest or least sum, and add cleverly. | 5 |

#### Book A (2015/2018 ed.), Chapter 4: Subtraction up to 10,000 — `/test/grade3-a4`

_How do you subtract numbers up to 10,000, and how do you check your answer?_

| Lesson | Objective | Question types |
|---|---|---|
| A4.1 Subtraction Without Regrouping | Subtract 3- and 4-digit numbers when no place needs regrouping. | 3 |
| A4.2 Subtraction With Regrouping | Subtract with regrouping in the ones, tens and hundreds. | 3 |
| A4.3 Subtracting Across Zeros | Regroup across zeros, e.g. 5,000 − 1,236. | 3 |
| A4.4 Checking and Missing Digits | Check subtraction with addition and find missing digits. | 3 |
| A4.5 Real-World Problems: Subtraction | Solve one- and two-step word problems by subtracting. | 2 |
| A4.C Challenge | Solve letter puzzles, place minus signs, choose digits for the greatest or least difference, and work backward. | 5 |

#### Book A (2015/2018 ed.), Chapter 5: Using Bar Models: Addition and Subtraction — `/test/grade3-a5`

_How can bar models help you solve addition and subtraction problems?_

| Lesson | Objective | Question types |
|---|---|---|
| A5.1 Part-Whole Bar Models | Use part-whole bar models to find a whole or a missing part. | 3 |
| A5.2 Comparison Bar Models | Use comparison bar models to find a difference or a larger or smaller amount. | 3 |
| A5.3 Two-Step Word Problems | Solve two-step problems with bar models. | 3 |
| A5.4 Reading Bar Models | Match stories, bar models and number sentences. | 2 |
| A5.C Challenge | Reason with sums and differences, making amounts equal, and chains of comparisons. | 3 |

#### Book A (2015/2018 ed.), Chapter 6: Multiplication Tables of 6, 7, 8, and 9 — `/test/grade3-a6`

_How can you use facts you know to multiply and divide by 6, 7, 8 and 9?_

| Lesson | Objective | Question types |
|---|---|---|
| A6.1 Multiplying by 6 and 7 | Find facts of 6 and 7 by skip counting and by known facts (7 × 6 = 5 × 6 + 2 × 6), with arrays, groups and tens. | 6 |
| A6.2 Multiplying by 8 and 9 | Find facts of 8 and 9 by doubling, by 10 groups minus one, with arrays, groups, tens and word problems. | 6 |
| A6.3 Division: Finding the Missing Number | Find missing factors and use related multiplication facts to divide by 6, 7, 8 and 9. | 4 |
| A6.4 Challenge | Common multiples, clue puzzles about factor pairs, money made or lost over two batches, and counting arrays with a part missing. | 4 |

#### Book A (2015/2018 ed.), Chapter 7: Multiplication — `/test/grade3-a7`

_How do you multiply a 2- or 3-digit number by a 1-digit number?_

| Lesson | Objective | Question types |
|---|---|---|
| A7.1 Multiplying Without Regrouping | Multiply 2- and 3-digit numbers by a 1-digit number in columns and by place value, without regrouping. | 4 |
| A7.2 Multiplying With Regrouping in Ones and Tens | Multiply 2-digit numbers by a 1-digit number, regrouping ones and tens; spot regrouping mistakes. | 4 |
| A7.3 Multiplying 3-Digit Numbers With Regrouping | Multiply 3-digit numbers by a 1-digit number with regrouping, estimate products and check that answers are reasonable; one- and two-step word problems. | 4 |
| A7.4 Challenge | Missing-digit multiplications, adding many numbers by pairing, heads-and-legs problems and choosing factors for a target product. | 5 |

#### Book A (2015/2018 ed.), Chapter 8: Division — `/test/grade3-a8`

_How do you divide, and what do you do with a remainder?_

| Lesson | Objective | Question types |
|---|---|---|
| A8.1 Odd and Even Numbers | Tell odd from even numbers by pairing and by the ones digit; odd and even sums, differences and products. | 4 |
| A8.2 Division With Remainders | Divide with a remainder using equal groups and multiplication facts; check with multiplication; know the remainder is less than the divisor. | 4 |
| A8.3 Dividing 2- and 3-Digit Numbers | Use long division to divide 2- and 3-digit numbers by a 1-digit number, with and without remainders, and divide tens and hundreds mentally. | 3 |
| A8.4 Real-World Problems: Division | Decide what to do with a remainder: round up (boxes needed), round down (full groups), or give the remainder; share money and things. | 4 |
| A8.5 Challenge | Numbers from remainder conditions, secret numbers and ages from clues, missing digits in a division, and two-step packing problems. | 4 |

#### Book A (2015/2018 ed.), Chapter 9: Using Bar Models: Multiplication and Division — `/test/grade3-a9`

_How can bar models help you solve multiplication and division problems?_

| Lesson | Objective | Question types |
|---|---|---|
| A9.1 Equal Units: Multiplying and Dividing | Use equal-unit bar models to find a total, one unit, or the number of units, and choose the bar model for a story. | 4 |
| A9.2 Comparing: Times as Many | Use comparison bar models for "times as many": find the larger amount, the total, the difference, the smaller amount, and how many times. | 3 |
| A9.3 Two-Step Word Problems | Solve two-step problems with bar models, mixing the four operations (totals and differences of units, change, rates). | 3 |
| A9.4 Challenge | Multi-step bar-model problems: ages in the future, giving to make "times as many", three people, costs with "more than", and working backward. | 5 |

## Not covered (yet)

- Hands-on and drawing tasks (draw a figure on dot paper, build a picture graph, make a line plot from your own measurements) are turned into *choose-the-right-picture* questions; free drawing is not graded.
- Performance tasks and STEAM projects (open-ended) are not auto-gradable.
- The 2020 Book A's exact lesson list was not available (only chapter titles and some lessons, see above); its lessons are our split of the chapter content.

## Adding or changing a lesson

Each chapter is a `Chapter` in `lib/tests/grade3/` (see `types.ts`): lessons with `objective` and a list of question types (`generator(size, make)` from lib/suite.ts). Add a question type to a lesson's `sources`, run `npm test`, and it appears in the chapter test, the lesson practice and the Year Review automatically. The home-page entries are in `lib/catalog.ts`.
