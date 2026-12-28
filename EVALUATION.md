# Decision Engine 3.2 evaluation policy

Frozen for the engine at 592bf2e. The protocol commit precedes evaluation. No weight, policy, partition or threshold changes after opening the reserved slice.

## Inputs and endpoint

Use the existing heldout.js generator, seed 0x320a11, unchanged order, canonical suit and red-five duplicate exclusions, and physical red fives. Of 150 shape, 150 efficiency, 100 value and 100 defense positions, the zero-based indices divisible by five are reserved. Only the other 400 may be used for development. Run the final comparison once. No replacement, sampling until agreement, or post-result tuning. The primary endpoint is the number of Balanced top discards among all equally best reference discards out of 100. Report each category and tie count as descriptive diagnostics. Include every position. No minimum accuracy requirement or claim of superiority over a previous release.

## Reference labels

reference-policy.js takes a public state and category. It does not import the coach, candidate rankings, fitted weights or book labels. It shares basic tile, shanten and scoring primitives, so errors in these primitives could affect both sides. Each possible physical discard is considered once. Normal and red fives remain distinct. Maximize these criteria in order, with all exact ties accepted.

1. Shape and efficiency minimize shanten, maximize expected shanten reductions over two own draws, then maximize immediate improving copies. These categories use different starting distance ranges. Non-improving first draws can improve the second draw.
2. Value minimizes shanten, maximizes expected gross closed self-draw payment within two draws, then maximizes two-draw progress, retained dora including reds, and immediate improving copies. Use the existing scoring rules without riichi, ura, honba or deposits. When a win is out of reach the payment criterion ties at zero.
3. Defense uses the declaring opponents' actual rivers. A tile is known safe if every declarer discarded its base rank. A player in a strict lead prefers safety before shanten, otherwise shanten before safety. Then use progress and immediate copies. This is a conservative placement heuristic, not an estimate of opponent hands or deal-in probability.

## Enumeration and checks

Subtract all visible tiles from the physical wall and cross-check the pool against the engine. Enumerate ordered draws without replacement. With N unseen tiles, weight each first draw by its copies and each second draw by its remaining copies after consuming the first. Use integer sums with denominator N × (N − 1). A first-draw win ends the line. Otherwise consider every distinct intermediate discard maintaining minimum shanten. Select the one maximizing the weighted second-draw outcome before seeing that draw, with payment before progress for value and progress alone elsewhere. Misses pay zero. There are no intervening opponent actions, future defense choices, strategic calls or ron. This fixed horizon is a reproducible proxy, not a human expert label or match win rate.

Check representative non-reserved fixtures for tie handling, candidate legality, order invariance, red identity and placement priorities before the run. At evaluation, verify unique patterns, legal answers, draw mass and progress bounds. Freeze the full label list with a digest before computing any Balanced picks. The scorer gets only a copy of the state, never the label or category. The one-shot command requires a clean commit and exclusively creates engine-3.2-final.json. Preserve its protocol commit, input and source hashes, labels, objective vectors, picks and totals. Retain any failed run for investigation rather than overwriting it. Subsequent tests check stored evidence only, without generating or rescoring the final cases. Once opened the slice is retired for future model selection.
