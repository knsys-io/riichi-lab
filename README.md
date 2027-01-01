# Riichi Lab

Open [Riichi Lab.html](Riichi%20Lab.html) in a modern browser. This single file works offline without an install or account. [dev.html](dev.html) is the development version and needs its source files alongside it.

## New to Mahjong? Start Here (v2.1.1)

Open **Training → New to Mahjong? Start Here → Start learning**. Collapse the banner if you already know the basics. The **Beginner guide** is also available from Reference, the Learning Path and the Play lobby. Search for “beginner”, “tutorial”, “basics” or “how to play”.

Start with the 20-second **What’s the goal?** introduction. For help reading characters, enable **Tile labels** at the top of the screen or tap **#** on a phone.

1. **Tiles and suits** — Identify Characters, Circles, Bamboo, winds, dragons and red fives. Read compact notation such as `0p`.
2. **Building a hand** — Assemble four melds and a pair, spot invalid groups and meet Seven Pairs and Thirteen Orphans.
3. **Turns** — Follow the dealer, live wall and discard rivers.
4. **Calls** — Practice Chii, Pon, Kan, Ron, Tsumo and passing.
5. **Why can’t I win?** — Compare complete hands, find five common yaku and see why dora alone cannot qualify a win.
6. **Tenpai and Riichi** — Select all winning tiles, check eligibility and place a sideways discard and a 1,000-point stick.
7. **Furiten and basic safety** — See how discarding one wait blocks Ron on both ends. Practice temporary and Riichi furiten and find safe tiles for each opponent.
8. **Play your first guided hand** — Draw `9p`, plan a discard, declare Riichi and claim Ron. Open **How was this scored?** for the optional han, fu, ura-dora and payment breakdown. Try another example to win on the other end of the wait.

Tap an underlined term or focus it with Tab for a definition. Escape dismisses the definition. Use **Shift+R** outside text fields to open or close Reference without losing your place. Use Tab to move between controls and Enter or Space to activate them. Select a wait again to remove it, then choose **Check waits**. The guide respects light and dark themes and your device’s reduced-motion setting.

Choose **Continue** to return to your last lesson and step. Checkmarks and your place are saved locally per player, separately from profile backups. Answers reset on reload. **Reset guide progress** on the lesson list clears only that player’s guide progress. Practice adds no mastery, ranking or match-history credit. **Play my first real hand** starts a single hand against Beginner bots with plain-English tips when the live coach is on when the table is empty. If you already have a match, it returns you to that table. You can also continue to the Learning Path or explore skill drills.

## Simulation Lab and match review

Use **Simulation Lab** from a coached turn or call, a recorded decision, the Analyzer or graded WWYD discard feedback. Pick two moves or run all legal actions over 32, 128, 256 or 512 paired deals. A legal riichi and a silent discard appear separately. Watch the progress meter or stop early. Repeating a run uses the same deals.

Each pair uses the same simulated opponents, wall and hidden indicators. The simulator uses your own hand, public information and bot styles. It samples developed hands more often late in the hand and requires riichi opponents to be in tenpai. Simulated players use a faster policy based on shape, style, dora and pressure. Calls and subsequent declarations are simplified. Net points include winning payments, losses, deposits and draw settlement. Places gained measure the immediate change in rank. The margin measures sampling noise in the paired difference and cannot account for model bias or choosing among many alternatives.

Edited and puzzle hands start from an artificial equal-score table. Missing indicators are sampled. Use recorded hands for realistic scores, rivers and opponent calls. Unassigned opponent groups in the editor cannot be simulated.

Under **Progress → Matches & replays → Decision report**, select **Estimate all flagged moves** for a 64-deal comparison per recorded decision, or open a specific move for more trials. Point costs across several moves in a hand overlap. Red marks critical mistakes and amber marks other review decisions. The post-match assignment selects up to five outstanding mistakes across distinct concepts before filling the remaining places by severity.

## Shape trainer and table style

Open **Training → Shape trainer** to recognize a block, find all winning ranks, practice efficiency or try the timed sprint. The shape overlay can show several possible uses of the same tile. **Review weak shapes** draws from recent recognition misses and alternatives retained in the replay retry queue. If there are no matches, the trainer mixes all patterns.

**Play → Table style** offers four illustrated opponent portraits and optional Japanese announcements. Speech requires a local Japanese voice supported by the browser. Visual call captions work without speech. Reduce motion disables the dealing, stick, call and tile animations.

## Personal Coaching Intelligence (v2.0)

Open **Progress → Personal Coach** and choose **10, 25 or 50 matches**. Each completed match counts once, including a single-round game. Repeated hands stay with their match. Once two full windows are available, the coach compares them without overlap. For example, after 50 matches the 25-match view compares matches 26–50 with matches 1–25. Weekly activity, recent hand practice and the 10/30/100-hand replay charts remain separate.

### Reading the report

- **Skill accuracy** counts graded opportunities for efficiency, push or fold, calls and riichi. One move can test several skills. Each chart runs from oldest to newest, with gaps for ungraded matches. Rates need at least 10 observations. A tie can leave strongest or weakest skill unassigned.
- **Decision accuracy** counts each graded move once in retained replays. The coverage count shows how many matches contributed. The archive holds up to six matches and may rotate sooner if storage is limited. Win and deal-in rates come from recorded hand results. In a review, reveal the original decision to see its grade alongside the outcome. A reasonable trade-off keeps credit even after a loss.
- **Decision habits** require at least three affected hands across two completed matches. Severity determines the display order. Confidence reflects repetition. The coach lists isolated critical flags separately. A falling share of hands with a given flag appears as improvement. Missing evidence can leave a category ungraded.
- **Coverage** excludes unfinished matches, identifiable partial histories and hands with ambiguous multiple wins from match trends. Abandoning a table keeps previously recorded hands available for hand-based review. Older records without match IDs cannot establish a completed match. Once detailed replays rotate out, some older records no longer identify partial imports or multiple winners. Imported ranked and challenge matches remain practice only.

### Train my mistakes

When a saved retry is available, choose **Train my mistakes** in Training or **Progress → Mistake lab**. A session combines up to five distinct exercises drawn from recorded decisions, a one-tile variation when available, related due questions and fresh drills. The dashboard recommends resuming an unfinished personal set first.

A reveal gives no mastery credit. Early retries leave the schedule unchanged. Recorded positions use 1, 3, 7 and 30 days. Generated questions use 1, 3, 7 and 14 days. Variations track their own results. Completed answers update the existing player records. Navigating away or reloading drops the unfinished lineup and preserves your daily and paused decks.

Reports and charts are calculated locally for the active profile. No new coaching fields or separate coaching database are saved. Use **Progress → Saved data → Export save** to transfer the underlying history and scheduled retries. A match-only JSON file transfers the table alone.

## Decision Engine 3.3 and table play

For up to four close two-shanten cuts with at least 12 draws left, the engine follows two consecutive improvements and examines the widest structural wait on the third draw. The estimate counts draws without replacement and excludes yaku, furiten, intervening calls and future danger. Final-hand risk weighting distinguishes a narrow lead from fourth place. In WWYD, compare the ordered pairs of improving draws that each cut keeps.

### Development benchmarks

| Balanced version | Source / 1,554 | Reserved validation / 223 | Deduplicated development / 628 | /mjg/ / 224 | Epsilon Prism / 937 |
|---|---:|---:|---:|---:|---:|
| v1.4.1 | 1,007 | 139 | 430 | 147 | 553 |
| 3.2 Phase 2 | 1,009 | 139 | 430 | 147 | 555 |
| 3.2 Phase 3 and release | 1,011 | 139 | 432 | 149 | 555 |

Phase 2 limits the dora exception to one rating unit and protects wider follow-up waits against up to 0.75 units of tie-breaking penalty. Phase 3 compares productive non-advancing draws among three close cuts. Shape credit can restore at most one unit of an existing tie-break. Two strict-subset disagreements remain, R70 and Nanikiru 2007. The other source totals are Tile Efficiency 85/135, Riichi Book I 77/82, Uzaku 346/568 and Nanikiru 354/545. NAGA covers 30 cuts with 15 matches.

Run `node benchmark.js` offline for published counts and paired comparisons. Only cuts with recorded estimates in both versions enter a pair. Epsilon Prism gained two matches and lost none versus v1.4.1 on 937 shared positions. Versus v1.1 the shared result is 554 to 555 on 934. The 628-position pool removes fitting-pool overlap and repeated patterns after suit and red-five normalization. These positions helped guide changes and remain development data.

Phase 4 used `node ablation.js` to reduce fitted influence after search while holding the other terms fixed. Halving it in quiet positions changed 69 picks, dropping source agreement to 985, validation to 130, development to 419 and /mjg/ to 147. Epsilon Prism fell from 546 to 543 on 923 shared positions. The bounded alternative never activated. Neither was adopted. A separate 80-hand threat sample found no ablation changes across 240 placement checks. Defense weights stayed frozen.

### One-time reserved evaluation

The [frozen protocol](EVALUATION.md) was committed at dbd7c2e before comparing the unchanged Phase 3 engine with separately enumerated references. The seeded 500-position design reserves every fifth entry per category, leaving 400 for development. The final 100 were evaluated once and are now retired. No tuning followed.

| Category | Matches | Positions with tied references |
|---|---:|---:|
| Shape | 27/30 | 21 |
| Efficiency | 24/30 | 13 |
| Value | 18/20 | 5 |
| Defense | 17/20 | 3 |
| Total | **86/100** | 42 |

The coach matched 47 of 58 unique-best cases and 39 of 42 cases with several equally best cuts. This measures agreement with a synthetic two-draw policy using the same shanten and scoring primitives, with separate discard selection and no fitted weights. Defense uses known river safety and placement. Value uses gross self-draw points within the horizon, which can tie at zero. These results do not measure expert consensus, game win rate or improvement over a previous engine. See the [immutable result record](engine-3.2-final.json). Routine checks read the record. Use new independent positions for future evaluations.

### Defensive benchmark and Engine 3.3 freeze

Run `node defense-benchmark.js` for the 240 development positions. Generation defaults to development. The shared random stream still advances through rejection checks for skipped slots to keep subsequent boards identical. Routine tests and the default command omit reserved positions from ranking. The benchmark accepts one split per run and checks its seed, count, split labels and ordered input hash against [the immutable Engine 3.2 baseline](defense-baselines.json) before scoring. Output goes to stdout.

**Frozen decisions.** The reference policy, sample, tie handling and metrics below stay fixed. The two changes from `a65fda0` apply only to the following comparisons.

- **Balanced** applies a single +1.0 coach unit after the normal comparisons. Require exactly one suspected flush (at least two melds with one numbered suit among them), no riichi and a non-final hand. If the leader is absent from that opponent's river, select the highest-ranked live alternative in their river less than 1.0 unit behind. Require equal shanten, at least as many improving copies, no extra discarded bonuses and no worse furiten. Red and ordinary fives share river safety. The global flush danger calculation stays fixed.
- **Defense** starts from the lowest danger cut in All-last with at most eight draws left. Both cuts must be safe against every active threat, with at least one threat. Use each threat's own discards and passes after its riichi. Allow up to 5 extra danger units in first and 15 in fourth, always measured from the original minimum. Keep the lowest shanten strictly below the original, breaking ties in the existing danger order. Require live improving copies, no dead hand, no furiten and no extra discarded bonuses. Second and third retain the original order.
- **Scope** keeps Efficiency, Value, scoring, match rules and bot personality weights fixed. Bot styles that use the shared Balanced rating can inherit a changed preference.

**Evaluation protocol.** The development gates are at most 3 avoidable Balanced flush cases and 8 unnecessary Defense placement folds, no additional overall safety violations for either strategy and unchanged results across all seven puzzle benchmarks. Tests pin the engine, reference method, baseline and ordered development outcomes. The table below separates the historical 3.2 rows from 3.3 development results.

**One-time evaluation complete.** We evaluated the frozen Engine 3.3 commit `c0ec794` once on the 60 reserved decisions. The [result record](engine-3.3-reserved.json) includes the commit ID, ordered input and outcome hashes, six groups and paired placement results. Use that record for future comparisons. Retire this split from evaluation and tuning. The 3.2 aggregates were already public, and each group has just ten decisions. Treat differences as descriptive.

Balanced matched its 3.2 metrics in every group. Defense changed only in placement, where agreement rose from 7/10 to 10/10 and unnecessary folds fell from 6 to 2. Across five paired boards, Defense changed its cut with the score context on two boards, up from zero. In first place, folds fell from 3 to 2 with agreement steady at 5/5. In fourth, folds fell from 3 to 0 and agreement rose from 2/5 to 5/5. Neither strategy added safety violations or avoidable danger.

**Sample.** A seeded generator (0xd3f170) draws from a red-five wall and rejects complete hands, hands beyond three shanten and canonical duplicates from the puzzle banks. It uses no WWYD answers or archived final evaluation cases. Every fifth board in each group is reserved. Each group has 40 development and 10 reserved positions.

| Group | What varies |
|---|---|
| multi | Two or three simultaneous riichi threats with a common safe discard |
| flush | Two exposed sequences in one suit and off-suit discards. Called tiles appear once in visibility counts. |
| river | An opponent's own discard or a tile passed after riichi, alongside a suji candidate |
| scarcity | A four-copy wall or one to four visible copies of an honor |
| placement | Late South final-hand boards with the player leading or in fourth place |
| conflict | Safe alternatives against different riichi opponents with no common genbutsu |

The 25 placement boards each appear twice with scores swapped. Both variants stay in one split. This gives 275 distinct canonical hands across 300 decisions. The snapshot generator enforces physical tile limits and orders the latest declarations West, North, East. It does not simulate full game histories or verify hidden opponents' tenpai.

**Reference.** The benchmark runs the existing Balanced and Defense rankings over the same legal cuts. A separate public-information rule ignores engine danger scores, coach ratings and fitted weights. It considers opponents in riichi or with two visible calls. A river tile or one that passed after that opponent's riichi has zero exposure to them. For other tiles, with u unseen copies, count u single-tile and u(u-1)/2 pair supports. Add the product of unseen companion copies for each possible sequence, excluding two-sided waits whose other end is already safe. Sum across threats with a 1.5 dealer multiplier and a 0.5 multiplier for numbered tiles outside the suspected flush. These are relative exposure units, not probabilities. The proxy omits special waits, concealed hand structure and actual hand value.

**Measures.** The four screens can overlap. The benchmark shares the engine's shanten, acceptance, furiten and visible bonus accounting. It does not establish expert agreement or deal-in rates.

- **Safety violations** count cuts without known safety against every active threat when a common safe cut exists. This includes deliberate pushes. Only positions offering common safety enter the denominator.
- **Avoidable danger** counts positions with a strictly less exposed cut at equal shanten, at least as many improving copies, no more discarded bonuses and no worse furiten status. `excessUnits` sums the exposure differences to the least exposed such peer.
- **Defensive agreement** accepts all minimum-exposure ties. In fourth on the final hand, restrict the comparison to minimum-shanten cuts with live improving copies when available.
- **Unnecessary folds** flag a shanten loss when a minimum-shanten cut with live improving copies is equally safe or safer, or when chasing from fourth in the final hand. This is a structural screen, not proof that folding was wrong.

| Split and strategy | Safety violations | Avoidable danger | Agreement | Unnecessary folds |
|---|---:|---:|---:|---:|
| 3.2 Development Balanced | 73/200 | 10/240 | 169/240 | 0/240 |
| 3.2 Development Defense | 21/200 | 9/240 | 216/240 | 46/240 |
| 3.2 Reserved Balanced | 13/50 | 2/60 | 44/60 | 0/60 |
| 3.2 Reserved Defense | 5/50 | 1/60 | 50/60 | 14/60 |
| 3.3 Development Balanced | 71/200 | 8/240 | 171/240 | 0/240 |
| 3.3 Development Defense | 21/200 | 9/240 | 219/240 | 42/240 |
| 3.3 Reserved Balanced | 13/50 | 2/60 | 44/60 | 0/60 |
| 3.3 Reserved Defense | 5/50 | 1/60 | 53/60 | 10/60 |

The JSON also records per-group totals, placement-pair changes, and SHA-256 fingerprints of the ordered inputs and outcomes. The earlier 500-position benchmark and its retired final slice remain separate.

### Ranking details

In quiet positions with at least 12 draws left, Balanced compares live candidates at the same positive shanten within 1.5 coach units of the lead. It checks whether a cut loses improving tiles without gaining others and compares unrounded counts of ordered draws. The adjustment is capped at 1.5 units and accounts for any existing acceptance penalty. Defense, placement, scoring potential and wait quality can outweigh extra draws.

In **Compare discards**, read paired values in the order shown in the comparison heading. The source answer and the coach’s higher-rated cut can differ. A tie means the Balanced ratings differ by less than 0.0001 coach units. Improving at least once includes hands that improve twice. Neither figure is a match win probability.


**Analyzer** and the in-game coach offer Efficiency, Balanced, Defense and Value. Value prioritizes live scoring routes, retained bonuses and potential payments, so check the risk column before choosing a discard. Balanced counts disjoint groups and candidate blocks, checks for competing shapes and compares the waits and payments after improving. In quieter positions a small linear model adjusts the relative scores of live alternatives at the same shanten. It uses hand features only. It has no access to a puzzle ID, a solution, hidden tiles or a future wall.

The model was fitted on 843 comparable positions from the Uzaku and Nanikiru collections. Every fifth entry in each collection was reserved from fitting. The blend was selected after comparing several settings, so this is a validation sample. The original fit moved agreement on those 223 reserved positions from 125 to 134. The earlier Engine 3.0 benchmark moved from 936 to 996 matches out of 1,554. These figures include calibration puzzles and trainer efficiency targets. They describe reference agreement. Real match performance is measured separately.

To reproduce the fit with Node, run `node features.js`, then `node fit.js --save`, then `node benchmark.js --save`, then `node build.js`. The intermediate feature file lives under `tmp`. The packaged trainer includes the weights and benchmark and works offline.

Select a nameplate to inspect the opponent’s profile, including calling and riichi tendencies, public threat clues, visible bonus tiles and possible flushes. High pressure can come from open groups as well as riichi. Expert bots give extra weight to a lead, the gap to the next place and which wins could close it in the last hand. These estimates use only information available to that player.

## Learning path and players

Under **Training → View path**, the ten chapters are available in any order. Answer both examples in each chapter correctly to unlock the final. Finish with at least 8 out of 10 for course completion. Progress and unfinished assessments resume on the same local profile. Each chapter has an additional practice link.

Under **Progress → Skill ranks → Manage players**, create, rename or switch players. The existing save is Player 1. Each player has a separate storage key, and wipe, import and export apply to the active player. Profiles share the browser's storage capacity and are for local organization. Switching reloads the trainer. An export contains that player’s progress and settings. To restore under a different name, first create the destination player, then import the export.

The weekly goal counts distinct practice days from Monday to Sunday. Completing a hand or answering a question counts toward the day. The current streak includes yesterday if you have yet to practice today. Earlier saves retain their historical results, but daily tracking begins with this version.

Press **?** to see keyboard shortcuts. **Shift + T, P, A, R, G** open Training, Play, Analyzer, Reference and Progress. **Shift + L** opens the course, **Shift + D** switches theme and **Shift + B** toggles tile codes. Navigation shortcuts pause in dialogs and text fields.

## Save and resume a match (v1.9)

Choose **Save & Exit** at the table to pause automatic turns and the blind timer. A successful save returns to Training. **Continue match** shows the round, game length, difficulty, points, place and remaining draws. **Resume** opens the last committed decision. A selected tile is not a committed discard. If a bot is up, choose **Continue turns** to restart automation or **Next action** in step-by-step mode. **Abandon match** asks for confirmation and keeps completed hands and training progress.

Blind countdown time can survive a reload in the same tab when session storage is available. Closing the tab or transferring a match resets that clock. The wall, hands, pending calls and recorded bot seed travel with the match.

### Move a table between devices

1. On **Continue match**, choose **Export JSON**. You can also use **Progress → Saved data → Export match JSON**. The file includes private tiles and wall order. Keep it private and check that the download completed.
2. On the destination, select the correct player and choose **Import match** in the Play lobby, on the card or under Saved data. Use a trusted `riichi-lab-match` version 1 JSON file up to 16 MB.
3. Check the preview. If there is an unfinished table, export it first and confirm **Replace unfinished match**. Cancel leaves it in place. A match import preserves the destination profile’s settings, training history, scoring drafts and replay archive. Earlier replay links stay with the source profile.
4. Imported ranked and challenge games continue as practice. They can record a replay but award no ladder marks, challenge clears or duplicate hand credit. Use the original profile to finish a ranked game for credit.

**If saving fails**, keep the tab open. Export the match or the full profile before closing or reloading. Check browser storage permissions or free space without clearing Riichi Lab’s data, then retry. A failed explicit save or import keeps the previous local snapshot. After an import failure, select the file again and review a fresh preview. If the download itself fails, check download permissions and device space before retrying.

## Backups and preferences

Go to **Progress → Saved data → Export save** before moving the folder, switching HTML files, or changing browsers. The JSON file contains your local progress, preferences, active match, saved positions, replays and practice queues. To restore, close other trainer tabs, choose **Import save** in the destination, check the summary and confirm replacement. This replaces the current save as a whole. Export the destination first if you want to keep both. Only use your own trusted backup files. The books and app files stay separate.

Under **Training → Preferences**, set regular practice to 5, 10 or 15 questions. You can also confirm single answers before grading, collapse detailed puzzle comparisons and adjust the bot delay. Daily and personalized sets keep their own lengths. Use **Table style** for the reduced motion setting. The narrow bar below the table shows the remaining live wall.

## Start training

Use **Play → Table style** to choose Jade, Midnight or Plum felt and an Ivory, Porcelain or Ink finish. Upright discards, reduced motion and optional tile sounds are saved in this browser. The same four-seat view appears in Play, Advanced WWYD, Push or Fold and replays. Select a player’s nameplate to inspect their public discards and declared groups. The center shows the current round, live draws, honba and riichi sticks.

The glowing edge shows the active seat. A sideways discard marks a riichi declaration. A faded discard was called. Within a meld the sideways tile identifies the source, with an added kan stacked above it. Older recordings without call direction show those groups upright.

The Training page groups the daily challenge and coach recommendation above four practice modes. **Jump to drills** moves to the skill selector. **Resume drill** restores your most recent unfinished regular session after a reload. Starting a different regular drill replaces that slot. The daily challenge and personal daily set have separate saves.

On a tile rack, use Tab to focus a tile, Left and Right to move, Home or End to jump and Enter to select. Open **Reference → Glossary** to search definitions and alternate spellings. The Yaku search keeps your text when you change filters.

In **Play → Bot personalities**, assign Balanced, Aggressive, Defensive, Speed demon or Value hunter to each named opponent. **Mix styles** assigns three distinct styles immediately. **Random** rolls a style when a new match starts. Seat changes preserve player identities. **Reset** restores the Balanced defaults. Beginner bots stay closed, while Advanced and Expert use the full personality settings.

In **Progress → Skill ranks**, use **Challenge** to practice a specific skill. Intermediate requires 5 correct decisions. Advanced requires 15 correct decisions plus 4 correct in the latest 5 challenges. Expert requires 30 plus 5 out of 5. Promotions are permanent in this browser. The personal challenge targets a weak skill that still has a promotion available.

Open **Training → Defense Academy → Lessons** for six lessons and randomized exercises. **Push or fold** generates a table with at least one riichi opponent. Choose Push, Cautious or Fold and select your discard. The simulator tracks plan agreement separately. The personal coach gives defense credit for both the suggested plan and a suitable discard. Its guidance uses public information and estimates, with no exact deal-in probabilities.

Expand **Danger heatmap** in Analyzer or during your turn with the Play coach visible. Select a rating to see the clue for that tile and opponent. Safe applies only to ron by the named opponent. In Advanced WWYD and the simulator, the map appears after answering.

In **Analyzer**, select a discard and choose **Explore hand shapes**. Switch between the selected cut and the recommendation to see how blocks change. Choose any improving tile for a preview of the next efficiency discard or the completed hand. Previews leave your table untouched. The same tool appears after answering a discard question in WWYD or Advanced WWYD. Each diagram shows one minimum-shanten interpretation. Other groupings may use the same tiles differently.

Choose **Training → Advanced WWYD** to make a decision without hints at a simulated four-player table. Use **Train with coach** for an adaptive focus, or **Choose skill** for efficiency, defense, hand value, calls, riichi or South 4 placement practice. Scoring practice opens a fu or payment drill. Table scenarios use generated starting scores and real turns played by the offline bots. No live game connection is used.

Select a discard, then commit with **Discard** or **Riichi**. On a call, choose an action or pass. Review the comparison, then choose **Similar situation** for another hand testing the same skill. The coach accepts discards within 1.5 rating points of its top choice when furiten, live status and the declaration decision agree. Its estimates are heuristic. **Progress → Personal Coach** shows sample sizes and recent flags alongside each skill.

Open **Training → Discard puzzles → Play WWYD** to choose from 152 indexed *Tile Efficiency* problems, 115 trainer exercises adapted from *Riichi Book I*, or unlimited generated hands. The first collection uses the book’s discard recommendations. The other two grade discards by shanten and then immediate ukeire. For waits and improving draws, select every matching rank. Shuffle prioritizes unsolved problems, and **Retry missed** revisits mistakes in the current book. Keep the `books` folder beside the HTML file for the source links.

### Comparing decisions

After answering a discard puzzle, use **Compare discards** to choose another tile. **Compare the blocks** shows one possible grouping for each cut. Amber marks narrow shapes, blue marks the pair and pink marks unused tiles. The coach considers good future waits, competing blocks and pair structure alongside speed, safety and value. Backfire examples use the same first improving draw for both choices and the widest next shape. **Compare future draws** compares time to tenpai over the same sampled sequences for up to six draws. It counts a tie if both lines fail to reach tenpai.

Open **Coach benchmark** below a puzzle to compare coach picks with the source, NAGA or Epsilon Prism and jump to individual disagreements. The snapshot compares 1,554 of 1,629 positions. Wait lists, drawing exercises, calls and kan decisions are excluded. Riichi cases compare the discard only. Riichi Book I uses efficiency targets. Model comparisons count only cuts with a recorded estimate. Rebuild the snapshot with `node benchmark.js --save` after engine or puzzle changes, then run `node build.js`. Some examples also contributed to fitting Engine 3.0. Match win rate is measured separately.

### Community WWYD collections

**Uzaku** and **Nanikiru** contain 568 and 545 positions from [Sevoii’s bot data](https://github.com/Sevoii/wwyd-bot/blob/HEAD/src/assets/wwyd.json). All include PyStyle and Epsilon Prism estimates. The 36 entries with NAGA results have a NAGA marker in the problem list. The [/mjg/ collection](https://github.com/vg-mjg/mjg-repo/blob/master/wwyd/wwyd.json) adds 249 entries, including call, riichi and kan problems. Another 537 records share a position and answer with the bot and are credited by date on that puzzle. For the 2024-12-23 record the importer resolves the invalid 789n suit as 789m using bot position 301-30.

The source determines the grade. After answering, choose a different comparison cut to see which draws each alternative loses. Backfire counts unseen copies that improve only the other line at equal shanten. Above 24 copies the coach restores some weight to those draws when the narrower line gains no other improving tiles. Safety receives no rating weight without opponent information. The coach can still prefer different moves for value or follow-up shape. Simulation tables show precomputed results for the listed cuts. They do not evaluate the current match or use your opponents’ hands.

Credits go to the /mjg/ community for Uzaku, Zihao Huang for its references, Hue for Nanikiru editing, and Navitas, Hue and Fumsa for advice. Atlas, Kodomius, Navitas, zarile and others contributed NAGA simulations. Alec supplied Epsilon Prism simulations. See the [bot license](books/wwyd-license.md) for noncommercial use. To refresh, download the two linked JSON files and run `node import-wwyd.js tmp/bot.json tmp/mjg.json`, then `node build.js`. The bundled puzzles work offline.

### Play settings

In **Play**, choose Beginner, Intermediate, Advanced or Expert before starting. All three bots share the selected level for the match. Advanced is the default.

Choose **Single round → Play one hand** for one East hand with randomized seats. A win or draw opens your decision review immediately, even when East would normally repeat. Select **Play another hand** to reshuffle seats with the same rules and bot difficulty.

Choose **Play** for an offline four-player match against three bots. **East only** covers one dealer rotation and **East & South** covers two. You start as dealer. The table saves one match in your browser after each action. Leaving Play pauses bot turns. Return with **Resume table**.

- Select a tile to preview a discard. Confirm with **Discard**, or use the separate riichi button when eligible. The highlighted suggestion changes with Efficiency, Balanced and Defense. Hide the coach for independent decisions.
- The table pauses for legal calls and wins. Switch **Auto turns** to **Step by step** to advance one action at a time. Yellow outlines mark the recent discard, red outlines mark declarations and faded tiles were claimed. Claimed tiles remain in the discard history for furiten and count once for visibility.
- When someone wins, try counting han, fu and payments. Include counters but leave deposits separate. **Show walkthrough** reveals the winning groups, patterns, minipoints and payment math. Outside physical-table mode, yakuman goes straight to settlement. Expand **Your discard review** to compare earlier choices with the best one-step efficiency at that time.
- **Table guide** covers physical setup, calling and scoring. The bots and coach use heuristic strategy. They evaluate only their own hands and public information. They do not calculate expected final placement.

### Blind training

Choose **Play → Blind training** before a regular match. This mode uses an unsorted rack and independent scoring. Drag tiles within your rack, or use **Arrange** and tap the source and destination. Tap **Done arranging** to select a discard. The latest draw stays separate. Select the tile before declaring riichi or a kan on your own turn. The same call buttons appear for every opposing discard. If more than one legal grouping exists, choose the tiles after declaring the call.

Choose untimed, 5, 10 or 20 seconds. Expiry passes an opponent discard or discards your draw. After a call it uses the rightmost legal tile. Leaving Play, hiding the browser tab or opening a dialog pauses the clock. Decision pressure in **Progress → Mistake lab** compares average time, expirations and coach agreement for each limit. Unopposed passes count toward time but only graded moves count toward agreement.

Declare tenpai or noten at exhaustive draws. This check does not change settlement. Flag your own decisions before reading the coach's review. Blind training leaves ranked and challenge matches unchanged.

### Mistake laboratory

Open **Training → Mistake lab** for the saved retry queue, sorted by due date. Filter by concept and select **Change one tile** to practice a nearby position with the public table held constant. The replacement comes from the unseen pool. The lab looks for a change in recommendation where possible and explains when the same choice still works. Locked or forced positions may have no suitable variation. Speed and Defense compare discard strategies. Original retries and variations have separate performance records.

### Practice for a physical table

**Training → Table drills** includes win recognition, furiten, etiquette, exposed hands, dangerous suits and late folding. Four correct answers in the last five increase the pressure in folding and add contrary evidence to suit reads. A tile in a player's own river is safe for ron against that player. A suit read or suji clue is an estimate.

**Play → Physical table** hides hints and the dora conversion. Check each opposing discard yourself. Ron and tsumo controls appear even without a win. An incorrect claim gives feedback without a penalty. Legal chi, pon, kan and riichi options are still assisted. After your win, mark each yaku once and enter the total han, rounded fu and payments. First submissions count toward scoring practice. **Keep deal order** independently disables sorting.

**Read the table** in the live coach or results shows the discard history and its safety implications. Change coach placement under **Table style**. **Fullscreen** uses the browser fullscreen API when available and otherwise hides site navigation. Use **Reference** or Shift + R for a quick lookup, and Escape to return.

### Advanced scoring and daily practice (v1.6)

Open **Training > Table drills > Advanced scoring**. The 21 exercises use the house rules shown on each question and leave your match settings alone.

- **Renhou** asks for the ron payment. Enter zero if the claim is illegal.
- **Double yakuman** asks for the total number of yakuman units. Check the winning tile and whether this is the initial deal.
- **Pao payments** asks for the amount each seat pays and the winner receives. Count honba and include riichi deposits in the winner's total.

Use **Check answer** for feedback or **Reveal without credit** to study the explanation. Shift + R toggles Reference even in a scoring field. The training dashboard keeps an unfinished daily set's topics until you finish or the day changes.

**Resume scoring** restores one unfinished exercise and typed amounts per player in the current tab. Opening another exercise asks before replacing the draft. Drafts use sessionStorage, so closing the tab can lose them and blocking browser storage disables recovery. They are excluded from backups. A confirmed import or wipe clears the current player's draft in that tab.

### Weekly training and the bot ladder

**Progress → Weekly plan** uses the weekly goal and records blocks of five graded answers. The schedule is set on the first graded answer each Monday-to-Sunday week. Radar axes show observed accuracy. Session accuracy and grouped deal-in rates use existing local history. 

**Play → Local bot ladder** starts a coach-free East match with red fives. Finish in the top two to gain marks. Promotions unlock three challenge matches. Leaving a match unfinished gives no marks. Your ladder is local to your player profile.

### Replay and personal practice

In **Progress → Matches & replays**, choose a 10, 30 or 100 hand window. The chart groups consecutive hands and shows the share without coaching flags. The change compares the first and last equal halves, omitting the middle hand for odd totals. Guided play counts. **Recurring decisions** ranks concepts by the number of hands affected. **Retry** uses saved positions in that window. **Generate five drills** creates a fresh set weighted toward your most frequent concepts. Older records may only have broad error labels.

Select a **Critical move** to jump to its review card. Filter flagged decisions by topic or severity and choose **Highest priority** or **Chronological**. Priority reflects the mistake type and coach rating gap, not points lost. Retry a single decision or the first five available in the filtered list. **Reveal answer** shows feedback without changing mastery or the review schedule.

After a discard retry, **Compare discards** shows up to three cuts from the same public position. Original, retry and current coach labels share a card when the tile is identical. Red fives stay distinct. The historical coach label comes from the recording. Older hands may have no recorded suggestion. All card metrics are recalculated with the current Balanced engine. When shanten matches, backfire lists the exact improving tiles lost and gained relative to the current coach cut. Two-draw estimates appear only when the engine searched those lines. The probability of improving at least once includes improving twice. Expand a card for opponent risk clues and live tiles.

Recorded matches are kept locally for up to six matches, subject to available storage. Scheduled retries have independent snapshots and can outlast a recording. A mastered move can still be retried from its recording without restarting its schedule. If both sources are gone, the report can show only the saved summary. Comparison cards and pending retry selections are temporary and do not change backup formats.

Open **Replay hand** after settlement, or select a recorded hand in **Progress → Matches & replays**. Step across hands with Previous and Next, drag the slider, or jump to an orange marker. Select a legal discard to compare its resulting shape and improving draws. Exploring an alternative leaves the recorded match unchanged. Bot hands are hidden by default and never used to rank your decisions.

**Play from here** starts a practice hand at a recorded discard or call. Bot hands and visible indicators stay as they were at that step. New recordings preserve the live wall, dead wall and bot random state for branching. Older recordings use shuffled draws. Save a completed branch to compare the next attempt with it. Only the practice branch can use these future tiles. The coach and Simulation Lab work from public information and the player's hand. Older games without a stored bot level use Advanced. Use **Undo move** to reconsider a decision, **Retry same wall** to test another line from the start, or **Shuffle wall** to try new draws. Calls can change who draws each tile. At settlement, compare your points from that step with the original outcome. One result alone cannot tell you which move was stronger. Practice hands are temporary and never affect your record.

**Retry this move** reconstructs a flagged position without coaching. The home screen offers up to five due moves plus a separate daily set based on your last 20 hands. Use **Retry** on the due date or later. Correct retries schedule reviews after successive gaps of 1, 3, 7 and 30 days. Five scheduled successes retire the position. Existing active retries retain their current stage and due date. Previously mastered positions stay retired. A miss resets that sequence. Unscheduled practice does not advance it.

**Progress** separates actual game results from agreement with the coach. Recording starts with the first position played in this version. Existing notes remain available. The browser keeps up to six recent match recordings, rotating older recordings sooner if storage runs low. Performance history and pending retries are saved separately in the same browser.

### Match house rules

Use **Play → House rules → Customize** before a regular match. Choose Classic, Extended or change individual rules. Ranked matches keep their original rules. The Extended preset enables double riichi, nine terminals and honors, four matching first winds, four accepted riichi, four kans by multiple players, nagashi mangan, pao, kiriage, automatic agari-yame and West extension. It accepts double ron and treats triple ron as an abort. Alternatively allow all ron claims or only the nearest winner. Each winner collects honba and the nearest receives deposits. Pao applies to the responsible yakuman portion of big three dragons or big four winds. On ron the discarder pays counters. On tsumo the liable player pays counters. Abortive draws repeat the dealer except in single-hand mode. A West extension stops when someone reaches 30,000 after a settled hand or West 4 rotates.

**Validation**. Run `node validate.js` for a seeded 500-hand independent wait check, excluding hands in the bundled collections. See validation.json for exceptions to widest-wait play. Run `node benchmark.js --save` to regenerate disagreements.csv and the in-app benchmark. Each row describes a reference disagreement. One position can appear for more than one model. Confidence labels measure the gap between the best two Balanced ratings. Below 1.5 units is low. Below five units or under high pressure is moderate. These labels are uncalibrated.



Start at 25,000 each. Open tanyao, optional red fives (enabled by default), no kiriage, single nearest ron, and four kan maximum. After riichi, you may declare a concealed kan only when the draw completes a fixed triplet. All waits must stay the same and every winning interpretation must use that triplet. A completed kan cancels ippatsu for everyone, reveals another dora indicator and gives a replacement draw. Riichi and any permanent furiten continue. Unless you win or can declare another legal concealed kan, discard the replacement tile. The game scores ippatsu, last-tile wins, replacement wins, robbing an added kan and hidden indicators for riichi winners. Classic mode omits abortive draws, double riichi, nagashi mangan and liability payments. Only Kokushi Musou (Thirteen Orphans) can rob a concealed kan. The announced tile must be the missing terminal or honor. Normal furiten restrictions apply. Passing a legal ron causes temporary furiten, permanent after riichi. A successful robbery scores the yakuman alone, with no kan completion, new dora or ura indicator, replacement draw or four-kan abort. **First-turn yakuman** is off for Classic and older saves and on for the Extended preset. Tenhou awards one yakuman for winning with the dealer’s starting hand. Chiihou awards one for winning on a non-dealer’s first uninterrupted self-draw. Any chi, pon or kan ends eligibility. Earlier riichi declarations do not. These awards stack with other natural yakuman. Renhou is unsupported. East repeats after winning or ending a drawn hand in tenpai. **Bankruptcy cutoff (Tobi)** is off for Classic and older saves and on in the Extended preset. If anyone finishes a hand below 0 after all payments, the match ends even if the dealer would repeat or play would extend into West. Exactly 0 is allowed. Negative scores remain in the standings. Classic games stop at the scheduled wind. The leader receives unclaimed sticks at the end. Ties favor initial seat order. House rules vary in person.

- Hover over a dotted underline or tap it for a plain-English definition. In explanations, use Tab to focus a term and Escape to dismiss it. Answer options and table decision prompts show definitions after grading.
- Take the daily five-question challenge for a mix of skills. The same daily challenge resumes if you leave halfway through. Use the tile labels switch to see notation.
- Choose a focused drill for tile efficiency, waits, defense, yaku recognition, fu, point payments, shanten, dora or table decisions. Select every completing tile before checking a wait. Efficiency questions accept ties and let you take the hand into the analyzer.
- **Auto** adjusts each skill separately. You start at Beginner. Four or five correct in the last five fresh Auto questions moves you up a level, two or fewer moves you down. The window resets at each change. You can also set a fixed level. New sessions avoid the last 100 prompts per skill where possible. Limited pools may repeat, and some rules questions use written examples.
- Open **Progress** to see accuracy by skill and retry mistakes. Missed questions are due immediately. Correct reviews schedule follow-ups after 1, 3, 7 and 14 days, then retire the question. A miss restarts the sequence. Reviews and fixed-level attempts count toward accuracy but leave Auto levels unchanged. The browser keeps up to 100 missed questions, 50 recent sessions and 50 saved positions. Keep using the same browser and file location. Private browsing, changing the file path or clearing browser storage can make progress unavailable.
- Use **Reference** to search 30 illustrated yaku, compare dealer and non-dealer payments, or read the glossary.

## Try a decision

1. Open **Analyzer**. In the example, compare **9 Bamboo** with the drawn **6 Characters**. Both leave you one step from tenpai. Discarding 9 Bamboo leaves 17 improving copies, compared with 13 for 6 Characters. The player across the table already discarded 9 Bamboo.
2. Select a tile in the hand or a row in **Discard ranking** to inspect it. **Discard & draw** plays the highlighted discard. Pick any available draw or take a random one.
3. Choose **Undo** to try another line. **New hand** deals a fresh hand with empty rivers. **Guide** lets you reload the example.

In **Edit table**, click an input and use the tile palette or type notation. Enter 14 concealed tiles minus three for each open group, with the draw or winning tile last. Enter calls as space-separated groups such as `123m 777z 8888p`. The editor supports chi, pon and open kan. Enter only the indicator, not the tile it points to. Include each physical tile once. Opponent rivers and your own discards are optional. Check Riichi beside each declared player.

For a scoring exercise, clear the table and enter `234m345p456s66m` with the open pon `777z` and indicator `2p`. Select **Analyze hand**, then **Score this hand**. Switch between tsumo and ron and change the seat wind to see how payments change. Enter red fives directly as `0m`, `0p` or `0s`. Each replaces one ordinary five and adds one han to a qualifying hand. A four indicator makes a red five in its suit worth two bonuses. Red indicators point to six. The Play lobby switch applies to new matches. Ongoing matches keep their original rules.

| Code | Suit |
| --- | --- |
| 1–9m | Characters |
| 1–9p | Circles |
| 1–9s | Bamboo |
| 1–7z | East, South, West, North, White, Green, Red |

The Analyzer treats `0m`, `0p` and `0s` as fives for hand shape and furiten. It tracks red and ordinary fives separately when comparing discards, counting remaining copies and scoring dora.

## Reading a recommendation

**Efficiency** minimizes shanten, then maximizes improving copies, breaking ties with furiten and danger. For each distinct discard the engine checks all possible draw types against standard hands, seven pairs and thirteen orphans. Shanten measures structural distance to tenpai. Ukeire counts unseen copies that improve that distance. Unseen tiles may be in other hands or the dead wall.

**Defense** minimizes estimated ron danger. **Balanced** uses [decision.js](decision.js) in the analyzer, live coach, bots and match reviews. It considers distance, dora, yaku routes, visible threats and the score gap in the final hand. Call suggestions check the required discard and swap restrictions. The weights are heuristics, with no calibrated deal-in probabilities or guarantee of optimal play.

**Two draws ahead** searches the lowest live shanten tier before tenpai when there is a choice and at least eight wall tiles remain. It tries every unseen draw, every follow-up discard preserving the resulting shanten and every second draw. It keeps the widest follow-up, breaking ties by self-draw value. The percentages assume two random draws without replacement and no intervening calls, wins or folds. Future moves can change with the actual table. The analyzer estimates timing from your own discards.

When all ready options have very few winning tiles, the coach can also recommend stepping back to one shanten early in a hand. It weighs the chance of rebuilding against wall length, pressure and the value of staying ready.

**Compare future draws** is available in Analyzer, coached Play, Advanced WWYD feedback and replay review. It compares up to six of your own draws using the same 256 repeatable samples for every discard. It keeps draws that lower shanten, favors wide follow-ups that preserve dora and holds the first ready shape. Once ready, it calculates the remaining self-draw probability directly. Small differences between sampled results can be noise.

**Gross / trial** counts misses as zero. **Avg. win** counts only successful self-draws. The projection excludes ron, calls, opponent wins, hidden indicators and lost deposits. Check the risk column separately before choosing a discard.

**Decision report** appears in match review and under **Progress → Matches & replays** for recorded games. Coach agreement credits sound trade-offs and separates solo decisions from guided play. Select a bar to revisit a decision. Each bar summarizes up to five decisions ending there. Skills have separate sample counts because a move may test several skills or none. Older records may lack hand-value grades.

**Payments by wait** scores ordinary ron and tsumo separately, checks furiten and compares riichi with remaining silent. Average payments weight unseen copies and both win methods, excluding unpredictable bonuses. They describe winning outcomes only. In the final hand the comparison checks possible placement gains on direct hits and shared payments. It does not simulate future dealer repeats.

**Safe** refers to genbutsu against the indicated opponent. Their own discards qualify, as do tiles that passed after their riichi during simulated turns. Edited rivers have no timing information, so loading an edit clears inferred passes. Suji and walls reduce certain two-sided waits. A low-risk tile can still deal in. See the [Japanese Mahjong Wiki defense guide](https://riichi.wiki/Defense) and [suji examples](https://riichi.wiki/Suji).

## Scope and rules

The trainer uses four-player riichi with open tanyao, double-wind pairs worth four fu, one yakuman per qualifying pattern, counted yakuman at 13 han and no kiriage by default. The point calculator includes honba, riichi sticks and an optional kiriage switch. The separate Analyzer checks alternative decompositions and winning-tile placements. Its manual scoring dialog excludes situational bonuses, concealed kans, automatic ura dora, counters and deposits. It scores the specified win independently of whether ron is legal. The analyzer checks discard furiten separately. See the [Japanese Mahjong Wiki scoring table](https://riichi.wiki/Scoring_table) for payments.

In **Analyzer** only, practice draws come from unseen tiles without replacement. Each turn adds one random discard per opponent. Use the editor to set up a new position after a call. For actual opponent hands, wins and calls use **Play**. There is no connection to a game client.

## Tests

With Node.js installed, run `node build.js` after editing the source, then `node --test` in this folder. No dependencies are required.

### Mobile QA checklist (390×844 and 320×640)

In Chrome, check the portable file at 390×844 and 320×640 CSS pixels in both light and dark themes.

- In Personal Coach, switch between all three match windows with empty and populated history. Check chart widths, labels, weekly controls and the recommended action.
- Start Train my mistakes. Check the original decision, answer comparison, variation, quiz and finish controls. Scroll each action clear of the bottom navigation and check for clipped labels or horizontal page scrolling.

- Check the training cards, resume actions and Table drills for horizontal overflow.
- Save during a bot turn. Check the four Continue match actions, long player names, import preview and replacement warning. Verify that each action clears the fixed navigation when scrolled into view.
- Cancel an import, then try an invalid file and a blocked storage write. Check that recovery actions wrap and the previous table still resumes.
- Open each scoring category. Check that the winning tile stays distinct, long yaku names wrap and both submission controls clear the fixed bottom navigation.
- Type a partial amount, toggle Shift + R twice, reload and resume. Check that the amount survives and answers stay hidden. Cancel a draft replacement and check again.
- Submit a mixed pao exercise. Expand the payment walkthrough and verify that payer amounts, deposits and the next exercise button remain readable and reachable.

## Local release checklist

Use Node.js 24 and Git from the repository root. The portable app itself needs only a browser.

1. After app changes, run `node build.js` and review the generated HTML alongside the source. Use `node build.js --check` to compare the exact bytes without writing.
2. Run `node --test`, review the diff and commit the intended changes.
3. Run `node verify.js` on the clean branch. It reports the branch and commit, checks staged and unstaged diffs, checks portable parity and runs the full suite. It prints file summaries and a progress update every 30 seconds during long runs. Only the final aggregate determines the test count. A missing or empty result, any failure, skip, cancellation or TODO, or any non-ignored working-tree change blocks release.
4. Merge locally into main, run `node verify.js` again and create the annotated release tag only after it passes.

On Windows, .gitattributes pins source and portable HTML checkouts to LF even with core.autocrlf enabled. Existing files may keep their previous line endings until checked out again. A CRLF-only change to the portable file fails the byte check. Run `node build.js` to restore the generated bytes and review Git status. No global Git configuration change is needed.

## Study the books

Choose **Training → Browse books** or **Reference → Books**. Each lesson has an original practice question, feedback, a related drill and a link to the supplied reading. Correct answers save locally. Match review links flagged moves to relevant lessons.

Keep the `books` folder beside either HTML file for the source reader. If the browser does not display PDFs inline, use the new-tab link. Lessons and quizzes are included in the portable HTML itself.

The local reading copies are *Tile Efficiency* (Uzaku series, English translation by konomu) and *Riichi Book I* (Daina Chiba, CC BY-NC 3.0, copyright and credits on page 4). The latter includes original PDF pages 1–4 and 59–272 with annotations removed. The chapter links translate original page numbers to the shorter edition. These copies are for local study. Keep the supplied books private when sharing the trainer.

