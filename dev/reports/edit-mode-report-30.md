# Edit mode live test, run 30 (edit-mode-73)

## Result

**Everything passes.**

- **The upgraded panel:** one Save on Home writes only `@media (min-width: 1000px)`. One Undo brings back the six files and the same 10 history steps. PASS.
- **Stats Save, reload, Edit again, Undo:** 3 PASS. The height check is now 5 px, following the edit-mode-67 rounding decision; positions and widths keep 3 px.
- **Unit tests:** 313 OK. Ruff, the build check and the repo check pass.
- **Undo was never pressed more often than Save** (3 Saves, 3 Undos).
- **Live files:** the same as `~/edit-test-backup-30` at the end.
- **Your three decisions** are recorded in `dev/decisions.md` (edit-mode-73).
- Committed on `edit-mode-67-fixes`, not pushed.

## What was asked

- Your answers to the three run-29 decisions:
  1. **Folder Sizes:** option (a), leave it. Change the Stats Save test's height check from 3 to 5 px. Positions and widths keep 3 px.
  2. **Link count in narrow groups:** keep it hidden.
  3. **Last Backup:** leave it.
- No more rounds of new fixes. Once:
  - Make a backup, `~/edit-test-backup-30`.
  - Check the upgraded panel: one Save of a card resize on Home writes only `@media (min-width: 1000px)`. One Undo brings the six files and the 10-step history back.
  - Run the Stats Save, reload, Edit again and Undo check with 5 px for heights.
  - Run the unit tests, ruff, the build check and the repo check.
  - Never press Undo in a script more times than Save.
  - Commit, write the report, do not push.

## Backup and the installed panel

- `~/edit-test-backup-30`: the whole `~/homepage-config` folder, compared with `diff -r`: **identical**. Before it was made, the live folder was the same as after run 29: the six files and the 10 history steps. Only the services' own data and log files had changed.
- `/usr/local/sbin/homelab-panel` is **the same file** as `scripts/homelab-panel` of the run-29 commit (`cmp`). The service was started on 17 December at 03:02 UTC, after your upgrade. At that start the panel wrote nothing: the history still had 10 steps, and the files were unchanged.

## How the scripts press Undo (run 30)

- Each Save a script makes is counted, and so is each Undo. A script presses Undo **at most once per Save**, and only while the files are not yet the same as `~/edit-test-backup-30`.
- On top of that, the run-29 guard stays: Undo is never pressed when the history has no more steps than at the start of the script.
- Totals in this run: **3 Saves, 3 Undos** (p30 round 1, p30 round 2, Stats).

## Step 1: the upgraded panel (p30)

- Immich made 50 px taller in the grid editor on Home, then Save.
- After the Save:
  - the grid block's only media line is `@media (min-width: 1000px)`;
  - the sizes block's only media line is `@media (min-width: 1000px)`;
  - neither block contains `701px`;
  - the history has 11 steps.
- One Undo ("Dashboard arranged"). Afterwards the six files equal `~/edit-test-backup-30`, and the history has the **same 10 steps** (same folder names). **PASS.**
- The first try reported FAIL because of a mistake in my check: it looked for `701px` anywhere in `custom.css`. The 8 it found are all in the hand-written tabs block (Homepage's own small-screen rules); they were there before the Save, and the grid and sizes blocks had none. The check now looks at those two blocks only, and the second try (one more Save and one Undo) passed. The Undo after the first try had already brought back the files and the 10 steps.

## Step 2: Stats Save, reload, Edit again, Undo (5 px for heights)

- The same actions as before: Temperature chart Shift+ArrowDown, Music ArrowDown, then Save.
- **The change to the test:** a card's height may now differ by up to 5 px between the editor and the saved page, and between the saved page and Edit mode again. This follows the decision in `dev/decisions.md` (edit-mode-67, repeated in edit-mode-73): heights in the grid editor are rounded up to whole 5 px rows so that nothing is ever cut. It is not a loosened test. **Positions (x, y) and widths keep 3 px.**

| Check | Largest difference [x/y/width, height] | Result |
| --- | --- | --- |
| Editor against the saved page, inside each group | [3, 4] (Folder Sizes height 157 → 153 px, y 36 → 38) | PASS |
| Edit mode again, against the saved page; Save stays off | [3, 4] (Folder Sizes height 153 → 157 px) | PASS |
| After one Undo: six files the same as the backup, history 10 steps | — | PASS |

## Your decisions, as recorded

`dev/decisions.md`, new section "Run 30: three open points decided by the user (edit-mode-73)":

- Folder Sizes stays up to 5 px taller in the grid editor, following edit-mode-67.
  - The live Save test allows 5 px for heights; this follows that decision and is not a loosened test.
  - Positions and widths keep 3 px.
- The number of links stays hidden when only the name fits.
- Last Backup grows to fit its text; it is not forced onto one line.

No code was changed in run 30, so nothing was deployed; the only repo changes are the decisions and the reports. The harness changes are in the scratchpad (`r30/`); `~/edit-test` was only read.

## Checks

- Unit tests `python3 -m unittest test_grid test_arrange test_edit_mode`: **313 tests, OK** (787 s).
- ruff (installer, repocheck, panel, alerts, rename, tests): **all checks passed**.
- `bash tools/build.sh --check`: **all built files match**.
- `python3 scripts/homelab-repocheck .`: **0 problems**, 1 warning (shellcheck is not installed).
- At the end: the six live files are the same as `~/edit-test-backup-30`, and the history has the same 10 steps.

## Still open

- Nothing from runs 28 to 30 is open.
- Still in place, as you asked earlier:
  - migration step 2 (removing the classic editor) has not been started;
  - the Classic editor button stays.
- Five script files show only a file-mode change from the build (`installer/homelab-setup`, `scripts/drives`, `scripts/homelab`, `scripts/homelab-panel`, `scripts/homelab-update`). They are left uncommitted, as before.
- `shellcheck` is not installed, so the repo check skips the shell lint (a warning, not a problem).
