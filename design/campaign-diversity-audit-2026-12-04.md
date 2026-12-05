# Campaign diversity audit — December 4, 2026

## Finding and decision

The campaign has good variation between adjacent clue sets and intended answers. Reusing an accepted answer within a short run is common in Difficulty 1, whose generated target boards have only 24 permutations. A small deterministic local anti-repeat rule would substantially reduce that repetition. Difficulty 2 could benefit slightly; this audit provides little reason to change Difficulties 3–5.

**Decision: record the findings and leave the game unchanged.** The retry policy below was simulated in memory only. It is a possible future improvement, not an implemented feature or an approved gameplay change.

Audited revision: [`355e90b6bcc79141c535e8ca31905295c02b44e4`](https://github.com/SilasReinagel/SchrodingersShapes/commit/355e90b6bcc79141c535e8ca31905295c02b44e4), campaign version 2. The audit covered all 50,000 levels: IDs 10000–59999, with 10,000 levels per difficulty.

## Definitions and scope

- **Intended board:** the target board selected by the generator. Other boards may also satisfy its clues.
- **Solution set:** every accepted final board for a puzzle, including alternate answers.
- **Shared answer:** at least one identical board solves two puzzles. This does not mean their clue sets or complete solution sets are identical.
- **Played window:** an actual eight-level run at the same difficulty, following campaign progression. There are 1,250 such windows per difficulty. These use the player's progression boundaries, including the opening tutorials, rather than the generator's internal window boundaries.
- **Board distance:** the fraction of cell positions with different shapes (Hamming distance). Shape identities and positions are literal; rotations and reflections are not collapsed.
- **Clue overlap:** Jaccard similarity, shared normalized clues divided by the union of clues. Clue order is ignored; equivalent zero-count operators are normalized. Shapes and scope positions remain significant.

Comparisons between different board sizes are excluded from cell-distance statistics. Content similarity is not a measurement of human solving difficulty or deduction strategy.

## Whole-campaign census

All 50,000 puzzles were solvable, with no generation errors. Enumeration found 81,145 valid-answer occurrences; no puzzle reached the safety limit of 65 answers. Every enumerated answer and intended board passed the separate strict constraint checker.

| Difficulty | Board width × height | Distinct full puzzles / clue sets | Distinct intended boards | Distinct complete solution sets | Distinct accepted boards |
|---|---|---:|---:|---:|---:|
| 1 | 2 × 2 | 7,246 | 26 | 644 | 109 |
| 2 | 2 × 3 | 9,997 | 1,408 | 4,201 | 2,002 |
| 3 | 3 × 3 | 10,000 | 9,416 | 9,494 | 11,132 |
| 4 | 3 × 4 | 10,000 | 9,977 | 9,984 | 13,967 |
| 5 | 4 × 4 | 10,000 | 10,000 | 10,000 | 21,098 |

There are 47,243 distinct full puzzles across the campaign. Difficulty 1's generated intended boards contain one cat, square, circle, and triangle: 24 permutations. Authored lessons bring the intended-board total to 26. This restriction does **not** imply that only 24 answers are accepted: alternate solutions bring the accepted-board union to 109.

28,114 puzzles have one answer and 21,886 have multiple answers (43.77%). Multiple answers are permitted by the generator's configured solution-count ceilings of 3, 4, 6, 8, and 12; their presence alone is not a defect.

## Proximity in actual campaign play

No played eight-level window contains an exact repeated puzzle or exact repeated normalized clue set. Shared answers are a different issue:

| Difficulty | Windows sharing an answer | Share of 1,250 windows | Adjacent pairs sharing an answer |
|---|---:|---:|---:|
| 1 | 1,050 | 84.00% | 381 / 8,750 (4.35%) |
| 2 | 47 | 3.76% | 2 / 8,750 (0.023%) |
| 3 | 1 | 0.08% | 0 / 8,750 |
| 4 | 0 | 0% | 0 / 8,750 |
| 5 | 0 | 0% | 0 / 8,750 |

The 84% figure describes windows containing at least one repeated accepted answer, not the percentage of puzzles or adjacent pairs that repeat.

| Difficulty | Mean intended cells changed, adjacent pair | Mean closest-answer cells changed, adjacent pair | Mean exact clue overlap, adjacent pair |
|---|---:|---:|---:|
| 1 | 77.41% | 64.13% | 13.47% |
| 2 | 75.55% | 70.24% | 14.47% |
| 3 | 73.86% | 71.35% | 19.30% |
| 4 | 71.84% | 68.30% | 20.41% |
| 5 | 71.91% | 66.12% | 19.57% |

Closest-answer distance takes the minimum over all answer pairs from the two complete solution sets. These adjacent statistics use only the seven neighboring pairs inside each played window.

For a concrete opening example, levels 10003 and 10006 both accept `1032`; levels 10005 and 10006 both accept `1023`. Boards are encoded row-major with 0 = cat, 1 = square, 2 = circle, and 3 = triangle. The sole Difficulty 3 window with a shared answer contains levels 36218 and 36221: both accept `123131220` and share 18 of their 20 clues (81.82% Jaccard overlap).

## Seed proximity and stronger hash check

Seed gaps of 1, 2, 4, 8, 16, and 32 were compared with 20,000 deterministic random pairs per difficulty. These seed-gap comparisons include boundaries between played windows.

| Difficulty | Intended cells changed at gap 1 | Intended cells changed at gap 2 | Intended cells changed in random pairs |
|---|---:|---:|---:|
| 1 | 77.36% | 70.55% | 75.20% |
| 2 | 75.53% | 71.72% | 74.45% |
| 3 | 73.81% | 72.35% | 73.65% |
| 4 | 71.81% | 71.25% | 72.68% |
| 5 | 71.86% | 71.80% | 72.08% |

There is mild two-step seed correlation, especially in Difficulty 1. Broadly, adjacent answers and clues already diverge about as much as random pairs.

A separate in-memory experiment added the Murmur3 32-bit avalanche finalizer to the existing seed-string hash, leaving campaign and generator rules otherwise unchanged. Across all 10,000 levels in each of Difficulties 1–3, shared-answer windows became 82.16%, 4.00%, and 0.08%, respectively, compared with 84.00%, 3.76%, and 0.08% originally. Difficulty 1's gap-2 intended distance improved to 74.75%, but local answer repetition barely improved. Stronger seed mixing addresses a small correlation; it does not resolve the small answer space.

## Simulated local anti-repeat rule

The simulation rejected a candidate if any of its valid answers matched an earlier puzzle's answer in the current played eight-level window. It tried a bounded number of alternative deterministic seeds, retaining the original puzzle when none passed. The first three authored lessons were preserved, along with the generator's existing solvability and solution-count limits.

Alternative seeds used `campaign-v2/${id}/diversity-${attempt}`. The retry cap counts extra candidates after the original. Every level in Difficulties 1 and 2 was included.

| Difficulty | Maximum extra tries | Windows sharing an answer | Levels replaced | Extra candidate generations |
|---|---:|---:|---:|---:|
| 1 | 0 | 1,050 / 1,250 (84.00%) | 0 | 0 |
| 1 | 1 | 435 / 1,250 (34.80%) | 1,350 | 1,836 |
| 1 | 3 | 39 / 1,250 (3.12%) | 1,821 | 2,491 |
| 1 | 7 | 1 / 1,250 (0.08%) | 1,861 | 2,559 |
| 2 | 0 | 47 / 1,250 (3.76%) | 0 | 0 |
| 2 | 1 | 1 / 1,250 (0.08%) | 46 | 47 |
| 2 | 3 | 0 / 1,250 (0%) | 47 | 48 |
| 2 | 7 | 0 / 1,250 (0%) | 47 | 48 |

Three extra tries reduced Difficulty 1 adjacent shared-answer pairs from 381 to 8 and Difficulty 2 from 2 to 0. No repeated clue pairs were introduced inside these windows. Mean answer counts changed only slightly: 1.9352 to 1.9217 in Difficulty 1 and 1.4671 to 1.4675 in Difficulty 2.

Across the full campaign, applying this policy only to Difficulties 1 and 2 would replace 1,868 puzzles and require 2,539 extra candidate generations (5.08% of 50,000). This is a count of extra generator calls, **not** a device runtime or latency benchmark. It also does not establish unchanged human difficulty.

If revisited, a three-retry deterministic lookback is a focused starting point, primarily for Difficulty 1 and optionally Difficulty 2. Any implementation would need to address campaign identity/versioning, existing saves, and device performance before shipping.

## Clue structure and limitations

Generated puzzles always filled their clue budgets: 6, 12, 20, 25, and 30 clues by difficulty. The three authored Difficulty 1 lessons have 2, 3, and 4 clues. All generated clues in the census were count clues; the first authored lesson supplied the only cell-specific clue.

This regularity may produce a repetitive solving rhythm even when exact clue content differs. Varying clue counts or rule families is a separate design experiment requiring solvability and difficulty checks. The audit does not establish that such a change is necessary.

## Verification method

The audit loaded production TypeScript modules from the pinned Git revision using in-memory transpilation. It memoized deterministic generator calls and instrumented target-board selection in memory; game source files were unchanged.

An enumeration helper used the production solver's partial pruning. Counts were cross-checked against the unchanged production counter for the first 16 levels and every 997th seed in each difficulty. Every enumerated answer and intended board was independently checked with `game/utils.ts`'s strict constraint checker. No enumeration reached the cap of 65.

Finally, 95 uncached production puzzle definitions (19 per difficulty, spanning starts, ends, middle positions, and window boundaries) matched the memoized census exactly. The reroll and hash experiments were isolated simulations, not changes to shipped campaign generation. This note records the results and methodology; it does not install an audit runner or change runtime code.
