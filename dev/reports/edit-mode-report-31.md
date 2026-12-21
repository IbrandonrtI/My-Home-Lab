# Edit mode, run 31 (edit-mode-74) and run 32 (edit-mode-75)

## Run 32: your answers to the seven decisions, and the next round

### Run 32 result

- **All seven decisions are closed** and written in `dev/decisions.md` (edit-mode-75).
- **(a) Stacked cards (decision 7): fixed.** Every handle now lies inside its own card, and the card under the pointer has its handles on top. The new live test pulled the bottom edge of every card that has a card directly below it: 10 cards at 1440 px and 10 at 2560 px, **20 of 20 PASS**. Only the pulled card changed each time. The handle check found no overlap on Home or Stats at 1440, 1920 or 2560 px (6 of 6).
- **(b) The seven moves.** Both were wrong, in different cases; see *What was wrong in (b)*. After the fix, all 14 checks (7 cards × arrow keys and drag) at 1920 and 2560 px **PASS** (in rounds 1 and 2).
- **(c) 2560 px is finished.** The card pass ran in full at 1440, 1920 and 2560 px on Home, Stats and Links: **2149 PASS, 2 FAIL**. Both FAILs are at 2560 px, happened once each, and passed at the other widths and in round 2; see *Still open after run 32*. After all the resets every group was back (60 of 60), and Cancel put back the layout every time (12 of 12).
- **(d) Continue Watching at 1920 px: a zoom rounding, not a real size.** The saved size and row were right; Edit mode measured Navidrome, above it, one row too tall. Now fixed. Every check of C passes at 1440, 1920 and 2560 px (5 of 5 at each width in round 2).
- **Checks:** see *Checks (run 32)*.
- **Live page:** three rounds (the limit). Before each deploy the live folder was backed up (`~/edit-test-backup-32`, `~/edit-test-backup-32b`, each checked with `diff -r`: identical). Every Save was followed by exactly one Undo (8 Saves and 8 Undos in all). After every round the six files were the same as the copy taken after the deploy, and the history was 12 steps.

### Decision 4 in two sentences

When Edit mode opened, every group kept the width it had on the normal page, so the group to the left of Files & Photos left it no room to grow leftwards, and a pull on its left edge made it too wide for its row, so it dropped to the next row. **Example:** at 1200 px, pulling the left edge of Files & Photos 60 px to the left made it jump down below Network & DNS, about 500 px lower, instead of growing leftwards with its right edge in place.

**Now (as you asked until you answer):** the left edge works as in a visual page builder. The left edge moves, the right edge stays, and the group on the left gives up the room (or gets it back), so both stay in one row. The arrow keys on the left handle do the same. A double click on both handles takes it back and leaves nothing to save. Three new unit tests check this (`tests/test_run32.py`).

**The three older tests** were not edited. They failed before this fix and pass now:

| Test | What it expects | Before | Now |
| --- | --- | --- | --- |
| `test_audit51.Audit51.test_pulling_the_left_handle_keeps_the_right_edge` | At 1200 px, pulling the left handle of Files & Photos 60 px to the left makes it more than 40 px wider, and its right edge stays within 3 px | FAIL: "518 not less than 3" (the group dropped to the next row) | PASS |
| `test_audit53.Audit53.test_the_share_is_in_whole_per_cent_and_pulling_it_back_gives_the_automatic_width` | After a pull of 120 px on the right edge of Network & DNS and a double click, the share is back within 1 % and Save is off | FAIL: "Save is not disabled" | PASS |
| `test_live_fixes.SmallFixes.test_the_group_of_the_player_gets_handles_and_can_be_made_taller_and_a_group_can_be_pulled_from_its_left_edge` | The player's group has 5 handles and can be made taller at 1200 and 1600 px; Files & Photos keeps its place in the order and its right edge when pulled from the left | FAIL: "518 not less than 3" | PASS |

On the live page no group had a left handle at 1440, 1920 or 2560 px: a group gets one only when it is the last one in a full row, and none was. So this was tested with the unit tests only.

### Decision 5: folded groups

- Edit mode does not open a folded group, so nothing on the page moves.
- The group's handles are on its title bar. Its move handle and its right handle work while it is folded, and so does its left handle when it has one.
- **Cannot work while folded:** the bottom edge and the two bottom corner handles. They are hidden while the group is folded, because its cards are hidden and a new height could not be seen. The cards of a folded group cannot be arranged until it is opened.
- A folded group had been 4 px shorter in Edit mode than on the page (the −4 px margins of the grid passed through its empty box). Fixed; the unit test checks it with A's limits (3 px for places and widths), and 0 px for the folded group itself.

### What was wrong in (b)

Tested with the arrow keys and with a drag, at 1920 and 2560 px:

1. **The app was wrong in the drag.** GridStack took the point where a card is held from the *first move* of the pointer, not from the press. So a dragged card lagged behind the pointer by that first step. The round-5 Continue Watching move (aimed at row 125, landed at 136) is exactly one step of 60 px, which is 11 rows at 2560 px. This happens at every width; the zoom only changes how many rows one step is. **Fixed** (`gridGrabFix`): the hold point is now taken from the press. On the test page a drag of 200 px now lands exactly: 40 rows at 1440 px, and 213.3 CSS px at 1920 px.
2. **My test's aim was wrong in two ways:**
   - for long moves at 2560 px it aimed outside the window (715 px above the middle), so the page scrolled during the drag. The pass now scrolls first, so the start and the end are both in the window;
   - it aimed Metube and Downtify at a free spot *above* the Downloaders row. Your run-31 choice keeps them below every other card, so the grid put them back, which is correct. The pass now aims them below their row.
3. **The page zoom itself was right.** GridStack's scale is exactly 1/zoom, and the arrow keys were always exact (6 rows per press at every width).

### What was wrong in (d)

- The saved rule was right: Continue Watching is saved at row 153 (`grid-row: 154 / span 110`). The normal page showed it there, at 765 CSS px.
- When Edit mode opened again, Navidrome, above it, was measured at **757.0139 px** for content of exactly 757 px (153 rows with the gaps). The browser lays boxes out in 1/64 of a screen pixel, and at zoom 0.9 that rounding made the box 0.0125 screen px taller. Rounded up, 153.0028 rows became 154, and Continue Watching was pushed one row down.
- **Fix:** before rounding up, the measurement takes away that 1/64 of a screen pixel (`gridNatural`). That is far less than a pixel, so nothing is cut. A card of a saved layout also opens on the row and column of its saved rule (`gridSavedPlace`).
- **Unit test:** `test_a_card_whose_content_fills_whole_rows_is_not_given_one_row_more_on_a_zoomed_page` gives a card the number the live page measured. It failed before the fix (154 ≠ 153) and passes now. The test page itself rounds that box down, not up, so the live number had to be given to it.
- No tolerance was changed.

### Live rounds (run 32)

| Round | What | Result |
| --- | --- | --- |
| 1 | Deploy 1. A against the normal view, widths 390 to 1000, handle overlap, (a) bottom edges, (b) moves, the left edge of groups, C | (a) 20/20, handle overlap 6/6, widths 12/12 PASS. (b): 12 of 14; Metube and Downtify at 1920 px were the test's aim (see above). C at 1920 px still one row low: the cause of (d) was found with two more Saves, each followed by one Undo. A: only the differences you decided on (see below). |
| 2 | Deploy 2 (the fix of d). C, (b) moves, the card pass | C: 15 of 15 PASS (5 checks at each width). (b): 14 of 14 PASS. The card pass did 1440 px (Home and Stats) with 0 FAIL, then reached my time limit at 1920 px. |
| 3 | A again, Links at 1440 px, the card pass at 1920 and 2560 px | Links 1440 PASS. Card pass: 2 FAIL (see *Still open after run 32*). A: see below. |

**A against the normal view (round 3).** Links: PASS at every width. On Home and Stats every difference is one you have decided on:

- **Decision 1 (the old Media widths):** Navidrome, Jellyfin, Metube and Downtify are narrower or wider in Edit mode (up to 40 px for Metube at 1920 px; Metube and Downtify showed in round 3 because the Downloaders row was open). The normal page is unchanged.
- **Decision 2 (rows of 5 px):** the charts are 5.2 to 6 px taller, Preview 5.2 px at 1000 px, and the tiles under a taller card are up to 5 px lower.
- **One to look at:** at 1920 px in round 3, the Library Totals group was 9.2 px taller in Edit mode than on the page. It has two rows of tiles, and each row was rounded up once (4.5 px and 4.6 px), so each card stays within your 6 px but the group adds up both. In round 1 the same group showed no difference; the Jellyfin tile had other live data then (256.5 px tall, against 132.4 px in round 3). I did not change the check.

### The card pass (run 32)

1440 px from round 2 (Home, Stats) and round 3 (Links); 1920 and 2560 px from round 3. A cell is PASS only when the check passed at every width it ran at. Music Library was open this time, so its two tiles were tested too. Screenshots of every FAIL are in `~/Downloads/edit-mode-shots-31` (`r32-…`).

#### Home (run 32)

| Card | Move | Resize (8 handles) | Reset | Lock | Arrow keys |
| --- | --- | --- | --- | --- | --- |
| navidrome-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| jellyfin-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| watching-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| downloaders-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| metube-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| downtify-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| tailscale-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| adguard-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| speedtest-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| portainer-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| beszel-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| netdata-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| immich-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| nextcloud-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| filebrowser-card | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| cal-month | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| cal-agenda | FAIL: move at 2560 | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |

#### Stats (run 32)

| Card | Move | Resize (8 handles) | Reset | Lock | Arrow keys |
| --- | --- | --- | --- | --- | --- |
| gc-temp | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| gc-plays | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| gc-docker-cpu | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| gc-docker-mem | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-lastbackup | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-containers | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-updates | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-folders | PASS (1440, 1920, 2560 px) | FAIL: resize w at 2560 | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-music | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-songs | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-immich | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-nextcloud | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-jellyfin | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-added | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-mainpool | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |
| stat-backuppool | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) |

#### Links (run 32)

| Card | Move | Resize (8 handles) | Reset | Lock | Arrow keys |
| --- | --- | --- | --- | --- | --- |
| YouTubeyoutube.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| Twitchtwitch.tv | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| Spotifyspotify.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| Amazonamazon.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| Neweggnewegg.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| eBayebay.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| GitHubgithub.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| Gmailmail.google.com | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |
| Outlookoutlook.offic | PASS (1440, 1920, 2560 px) | PASS (1440, 1920, 2560 px) | — | — | — |

### Still open after run 32

1. **Coming Up (cal-agenda), move at 2560 px (once).** The drag started no move: no placeholder showed and the card stayed where it was. Nothing overlapped. The same move passed at 1440 and 1920 px, and its resizes, Reset, Lock and arrow keys passed at 2560 px. The screenshot does not show why. It could be the press landing before the grid was ready for that card, but **this is not confirmed**; round 3 was the last round.
2. **Folder Sizes, left-edge pull inwards at 2560 px (once).** The card went from 6 to 4 columns and from 29 to 31 rows, and the check saw its content cut at the bottom. At 1440 and 1920 px the same pull gave 35 rows with nothing cut (decision 3: it grows down). So the fit to the text after the narrowing was probably measured too early at 2560 px, but **this is not confirmed**. The test page has no Folder Sizes card, so I could not reproduce it there.
3. **Library Totals at 1920 px** in A (above): 9.2 px for two rows of tiles.
4. **Unit tests that failed before** (not caused by this run); see *Checks (run 32)*.

### Checks (run 32)

- **Unit tests:** 879 run, 869 pass, 3 skipped, 7 fail. The 7 failed before this run too, and none is caused by it:
  - `test_backup_folders` (5): the test machine;
  - `test_the_browser_scripts_parse`: `node` is not installed;
  - `test_refresh_adds_it_to_an_older_file`: it compares with the last commit.

  The three older tests of decision 4 (in *Still open* of run 31) pass again.

- **ruff:** passed (one unused loop name in the new test was renamed).
- **Build check:** every built file matches its sources.
- **Repo check:** 0 problems, 1 warning (shellcheck is not installed).
- **markdownlint:** CI runs `markdownlint-cli2` with Node, and Node is not installed on this machine. Downloading Node into my working folder was refused by the permission check, so **markdownlint itself was not run**. Instead a local script checked every markdown file in the repository (and both copies of this report) against the rules of `.markdownlint.json`. It covers the common rules (headings, lists, blank lines, tables, code blocks, links, emphasis), not all of them. It found 17 real problems in files of earlier runs:
  - blank lines around lists and headings in this report;
  - double blank lines in `dev/decisions.md` and the reports of runs 28 and 29;
  - heading levels that skipped a level in the run-27 report.

  All are fixed, and it now finds 0. CI's markdownlint is the real check.

### Tests added or changed on purpose (run 32)

- **New:** `tests/test_run32.py`:
  - the left edge of a group, three tests;
  - handles inside their card, and the card under the pointer on top;
  - the bottom-edge pull of every card with a card below, at 1440 and 2560 px;
  - a folded group in Edit mode;
  - moves by drag and arrow keys on a zoomed page;
  - a saved card on its saved row at every zoom.
- **New:** in `tests/test_grid.py`:
  - `test_a_card_whose_content_fills_whole_rows_is_not_given_one_row_more_on_a_zoomed_page` (d);
  - `test_a_saved_continue_watching_opens_in_edit_mode_on_its_saved_place_on_a_zoomed_page_too`.

  `media_page()` now takes a width (default 1440 px, as before).
- **Live harness** (`~/edit-test-32/h/run32_tests.py`):
  - it waits until the cards stop moving before it reads a handle (round 5 had pressed where a handle had been before a Reset moved it);
  - it scrolls to a card's Reset button before pressing it (round 5 stopped on Metube's);
  - long moves are aimed inside the window;
  - Metube and Downtify are aimed below their row.
- No test or tolerance was loosened, and no expected number was changed.

## Run 31 (the report as written after run 31)

## Result

- **A (Edit mode moved groups):** fixed (5 causes). The Calendar group is full width below Files & Photos in both views, at every width. Groups are in the same rows on every tab at every width, and Links matches exactly. What is left are differences of 5 to 16 px with two known causes: the old Media widths, and rows of 5 px. Both need your decision.
- **B (Reset grid):** fixed. Every check passed at 1440 and 2560 px.
- **C (Continue Watching):** fixed. Its width and height can be changed and are kept after a reload, with no script; 19 of 20 checks passed. The one FAIL is the 5 px row rounding at 1920 px. No design decision was needed.
- **Classic editor:** removed (button, code, CSS, tests, docs). The page looked the same afterwards at 1000, 1440, 1920 and 2560 px.
- **Card pass (round 5, 1000 to 2560 px):** 1967 PASS, 130 FAIL. 104 of the FAILs follow from 15 pulls that grabbed the handle of the card below, which is a real fault of the page and is still open. 4 are the narrower cards that grow down. 7 are moves under the page zoom, cause not confirmed. Cancel and the group resets passed everywhere.
- **Checks:** unit tests: 868 run, 858 pass, 3 skipped; the other 10 fail as they did before this run (see *Still open*). ruff passed. The build check passed. The repo check found 0 problems and 1 warning (shellcheck is not installed).
- **Live page:** after every round the six files were the same as the copy taken after the deploy, and the history was back to 12 steps.

## What was asked

- **Step 0.** Check that the installed panel and `~/homepage-config/custom.js` match the branch; back up `~/homepage-config` as `~/edit-test-backup-31` before any deploy.
- **Three problems** (find the cause, write a unit test that fails before the fix, fix it):
  - **A.** Opening Edit mode moves a group (Calendar beside Files & Photos at half width). Groups and cards must match the normal view at 1000, 1440, 1920 and 2560 px: heights within 5 px, places and widths within 3 px; only the rows of the Edit buttons may move groups down.
  - **B.** After *Reset grid* the cards lost their resize edges and could not be dragged. It must show Homepage's layout, keep every card free, say *Unsaved changes*; Save keeps it, Cancel brings the old layout back, Undo too after a Save.
  - **C.** Continue Watching: its width and height must be changeable and kept after a reload, with no script.
- **Remove the classic editor** (the second step of the migration), with a plan first.
- **Test everything** in rounds at 1000, 1440, 1920, 2560, 900 and 390 px.
- **Then:** unit tests, ruff, the build check, the repo check, this report, and a commit (no push).

## Step 0

- **Branch:** `edit-mode-67-fixes`.
- **Build check:** all files match.
- **Installed panel:** `/usr/local/sbin/homelab-panel` was the same file as `scripts/homelab-panel` of the branch.
- **Live `custom.js`:** the build, plus the blank line the installer adds after `/* <<< homelab panel <<< */`.
- **Two Saves of yours after run 30.** Two Undo steps, "Dashboard arranged" (17 December, 03:47 and 03:50 UTC), had changed the live `custom.css`:
  - the sizes block was moved to the end of the file (after the grid block);
  - Downtify and Metube were made wider (609 to 886 px, 726 to 869 px);
  - the three cards of Monitoring & Management and of Network & DNS were made full width, one under the other.

  I took this as the current state and did not undo it (the diff is kept in the scratchpad as `r31/user-changes-0317.diff`).
- **Backup:** `~/edit-test-backup-31` is a copy of the whole folder, checked with `diff -r`: identical.

## Your answers during the run

1. **Downloaders:** the row and its apps always stay below every other card of the group.
2. **Continue Watching with nothing to continue:** it shows an empty card (one tile, *Nothing to continue*) instead of hiding.
3. **A closed Navidrome player:** the group shows the layout of Homepage while the player is closed; the saved layout comes back when it is opened.

## Plan for removing the classic editor (as written in the chat)

- **Removed:**
  - the *Classic editor* / *Grid editor* button and its choice (`hl-grid`);
  - the classic move, resize and arrow keys of cards and charts;
  - the rows that wrap for cards, the group that grew with a card, the "whole row" card width;
  - the drag, order and sizes of the charts;
  - `gridKept`, `FULLROW`, `NOSIZE`, `playerSync`;
  - their CSS and their tests.
- **Kept:**
  - Layout;
  - moving and resizing whole groups;
  - Edit group, Same size, Add card, the pencils;
  - the Links tab (links and groups of links);
  - the clock and weather sizes;
  - the Look drawer and the Customize panel.
- **Older sizes:** `card:`, `flow:` and `graph:` marks saved before keep working as written until the group (or the row of charts) is saved with the grid, which takes them away in the same Undo step. The panel refuses new ones. **Correction:** the plan in the chat said live had none. That was wrong: live still has the `card:` widths of the five Media cards and `flow:Media & Entertainment|2` (your Saves had moved the sizes block, not removed it). They keep working as written, so the normal page is unchanged; see *Decisions* for how the grid shows them in Edit mode.
- **Check:** with the new page files given to the browser in place of the live ones, Home, Stats and Links were measured at 1000, 1440, 1920 and 2560 px. Every group, list item, chart and group of links is at the same place and size. The only differences are the inner boxes of Continue Watching and Downloaders: their first child is now the visible box, where it was Homepage's hidden one.

## What was wrong and what was fixed

### A. Opening Edit mode moved groups

**Causes** (each has a unit test in `tests/test_grid.py` that failed before the fix):

1. **Free flow at once.** Edit mode switched the page to the flowing layout (`hl-free`) as soon as it opened. `keepGroups` then measured the groups in the two-column layout, while the normal page shows them in free rows. So Calendar went beside Files & Photos at half width.
   - Edit mode now keeps the layout the normal page has.
   - Free flow starts only when a group is made wider or narrower.
2. **Page zoom ignored.** The page is zoomed (0.9 at 1920 px, 1.1 at 2560 px). The grid measured cards in screen pixels, so at those widths every card was off by the zoom. It now measures in CSS pixels.
3. **Saved list height.** The saved height of a list beat the height GridStack gives it. The grid's height now comes from GridStack (`--hl-gh`).
4. **Bottom margin.** The bottom margin of the last card collapsed into the group in the normal view, but not in the grid. The grid now keeps the same distance below the last card (`gridTail`).
5. **Entrance animation.** Homepage's entrance animation ran again when the grid put a card back into its list, which moved it 8 px. The animation is off in Edit mode.

### B. Reset grid left the cards without handles

**Cause.** *Reset grid* stopped the grid to show Homepage's layout and did not start it again.

**Fix.**

- *Reset grid* now switches off the saved grid rules of the page (only in this browser, until Save or Cancel) and builds the grid again on Homepage's layout.
- Every card keeps its handles, and the bar says *Unsaved changes*.
- Save writes the reset, Cancel puts the saved rules back, and the panel's Undo brings back the old layout after a Save.

### C. Continue Watching took a full row and its width was not kept

Continue Watching is on the **Home** tab (in Media & Entertainment), not on Stats.

**Causes.**

1. **The full row.** The tabs block gave the card a whole row (`grid-column: 1 / -1; flex: 0 0 100%`).
2. **The ignored width.** While a classic size was set, the classic `flow` rule of its group (`flex: 0 0 100% !important`) beat the saved width. And the group was still kept by the classic editor, not the grid.
3. **The hidden card.** When there was nothing to continue, the card was hidden (`hl-gone`), so it could not be placed.
4. **The width that came back.** After a resize the grid measured the card 350 ms later. The Look's motion setting animates a size for longer than that, so a narrower card was measured at its old width and got it back.

**Fix.**

- Continue Watching is now an ordinary grid card: its width and height are set with the handles or the arrow keys and saved with its group.
- With nothing to continue it shows one tile, *Nothing to continue* (your choice).
- The grid measures with the transitions off.
- Nothing needed a design decision: what sits beside a narrower Continue Watching is simply what you put there, like any other grid card.

## What was removed (the classic editor)

- **The button.** The *Classic editor* / *Grid editor* button and its choice (`hl-grid` in the browser).
- **Moving and sizing in the classic editor.**
  - the move, resize and arrow keys of cards;
  - the rows of cards that wrap (`flow:`);
  - the group that grew with a card;
  - the "whole row" width.
- **Charts in the classic editor.** Their drag, order and sizes (`graph:`). The charts are arranged by the grid. The chart pencil stays.
- **Code.** `FULLROW`, `NOSIZE`, `playerSync`, `placeCard`, `gridKept`, `gridPref`, `gridToggle` and their helpers in `08_edit_mode.js`, `edit_grid.js`, `edit_style.js` and `edit_links.js`.
- **CSS.** The `[data-hl-flow]` rules for lists of cards, the `card:`/`graph:` resize handles and `.hl-xgrip`.
- **Tests.** The tests of that code:
  - 36 fewer in `test_edit_mode.py` (other tests there were moved from cards to groups, links or the clock);
  - 7 in `test_audit56.py`;
  - 3 in `test_audit51.py`;
  - 3 in `test_live_fixes.py`;
  - 1 in `test_audit54.py`;
  - the 2 tests of `test_audit59.py`, whose file is removed because it had none left.
- **Panel.** It refuses new `card:`, `flow:` and `graph:` sizes, with a plain message. Removing one still works.

**Kept:**

- Layout;
- moving and resizing whole groups;
- Edit group, Same size and Add card;
- the pencils;
- the Links tab;
- the clock and weather sizes;
- the Look drawer and the Customize panel.

**Downloaders** (your choice):

- The row and its apps always stay below every other card of the group.
- When the row is closed, its apps are hidden in the grid too, and the group's height counts only what is shown.
- Written in `dev/decisions.md`.

**A closed Navidrome player** (your choice): while the player is closed, its group shows Homepage's layout and is not held by the grid; it is held again when the player is opened.

## Live tests

Five rounds on the live page (the limit). Every Save was followed by exactly one Undo. After each round the six files were compared with the copy taken after the deploy (`base-31-post`). They were the same every time, and the history was back to 12 steps.

| Round | What | Result |
| --- | --- | --- |
| 1 | A, widths 900/999/1000/390, B, C, Downloaders, closed player, buttons | A: rows right, small differences (see below). **Incident:** Undo could not be clicked at 2560 px, see *Incidents*. C did not narrow on live (transitions). |
| 2 | Same, after the fixes of round 1 | B and Downloaders pass. C: the fit fixed; the check had a wrong formula. Save of Media at 1440 refused by the panel (row 400), fixed. Card pass stopped on the player overlay. |
| 3 | Buttons, Save/Undo per tab, C, Downloaders, card pass | Buttons 8/8, Downloaders all pass. The card pass stopped twice because of my harness (Metube hidden in a closed row; a name clash in the Links part). |
| 4 | A again, C again (1000, 1440, 1920, 2560), Links Save, card pass at 1000 and 1440 | A and C: see the tables. Links Save PASS. Card pass: grabbed a neighbour's handle while Reset was still moving the cards, and stopped on a folded group. Both fixed in the harness. |
| 5 | Whole card pass at 1000, 1440, 1920 and 2560 | 1967 PASS, 130 FAIL. Stopped at 2560 px after Downloaders. See *Every card*. |

### A: normal view against Edit mode (round 4)

Every group and card in the normal view against Edit mode (boxes in px: x, y, width, height; the vertical offset of the Edit bar is taken away). Rows of groups are the same at every width on every tab.

| Tab | 1000 | 1440 | 1920 | 2560 |
| --- | --- | --- | --- | --- |
| Home | FAIL: Navidrome width 820 → 825, Jellyfin 935 → 944 | FAIL: Navidrome 820 → 809.5, Jellyfin 935 → 918.5 | FAIL: Navidrome 820 → 825.9, Jellyfin 935 → 909.3 (and x +5.9) | FAIL: Navidrome 820 → 815.2, Jellyfin 935 → 906.7 (and x −4.8) |
| Stats | FAIL: Preview height 316.4 → 321.6 (+5.2) | FAIL: charts height 461.4 → 467 (+5.6) | FAIL: charts +5.2; Jellyfin and Added tiles 4.5 px lower | FAIL: charts +6; Library Totals +5.8; Jellyfin and Added tiles 5 px lower |
| Links | PASS | PASS | PASS | PASS |
| Calendar (the reported fault) | PASS: full width below Files & Photos in both views | PASS | PASS | PASS |

Below the grid (round 4): at 900, 999 and 390 px Edit mode is not offered, nothing is cut and there is no side scroll (PASS on every tab); at 1000 px it opens (PASS).

Every remaining difference comes from one of two causes, and both need your decision (see *Decisions*):

- **Home:** the five Media cards still have the pixel widths the classic editor saved (`card:` sizes). The normal view uses those pixels; the grid can only show whole columns (a 24th of the list), so in Edit mode a card is up to half a column narrower or wider.
- **Stats:** the grid has rows of 5 px. A box whose height is not a multiple of 5 px is rounded up to the next row, so it is up to 5 px taller in Edit mode (6 px with the page zoom at 2560), and a tile under it moves down by the same amount.

### Buttons of the Edit bar (round 3, 1440 px)

The bar has Layout, Reset grid, Save and Cancel (checked by name). Edit group and Add card are on each group.

| Button | What was checked | Result |
| --- | --- | --- |
| Layout | Opens its window and closes it; no file changes | PASS |
| Edit group | Opens its window and closes it; no file changes | PASS |
| Add card | Opens its window and closes it; no file changes | PASS |
| Same size (Stats, Preview) | Gives the four tiles one height and says *Unsaved changes*; Cancel writes nothing; Save writes one height; Undo brings the files and history back | PASS |
| Reset grid | See B below | PASS |
| Save | Every Save of B, C, Downloaders, Same size and the Save table; each undone with exactly one Undo | PASS |
| Cancel | After every step of every check; the layout after Cancel is the one before (Home once FAIL in the round-3 card pass, not seen again: see the card tables) | see the card tables |

A real edit through Layout, Edit group or Add card (which writes `services.yaml`) was not saved on the live page; their unit tests cover it.

### B: Reset grid (round 2, at 1440 and 2560 px)

| Check | 1440 | 2560 |
| --- | --- | --- |
| Offered; after confirm every card (15) can be moved and resized; *Unsaved changes* | PASS | PASS |
| Reset then move: saved as the new layout | PASS | PASS |
| Reset then resize: saved as the new layout | PASS | PASS |
| Reset then Save: the saved layouts are taken away | PASS | PASS |
| Undo after each Save: files, history and the old layout back | PASS | PASS |
| Reset then Cancel: the saved layout back, nothing written | PASS | PASS |

### C: Continue Watching (round 4)

| Width | Held with 8 handles | Narrower and taller in Edit mode | Size shown after reload, no Edit mode | Edit mode again: same, nothing to save |
| --- | --- | --- | --- | --- |
| 1000 | PASS (8) | PASS: 24 → 18 columns, 104 → 110 rows, nothing cut | PASS: 706 × 542 px | PASS |
| 1440 | PASS (8) | PASS | PASS: 973 × 542 px | PASS |
| 1920 | PASS (8) | PASS | PASS: 1493 × 542 px | FAIL: the same size, but one row lower (row 154 instead of 153); nothing to save. Same rounding as the Stats heights in A. |
| 2560 | PASS (8) | PASS | PASS: 1638 × 542 px | PASS |

Each width: one Save, then exactly one Undo; the files and the history (12 steps) were back every time (PASS).

### Downloaders (round 3) and the closed player (round 2)

| Check | 1440 | 2560 |
| --- | --- | --- |
| Row and apps below every other card at the start | PASS | PASS |
| They go below a card that is moved down | PASS | PASS |
| Closed row: no gap after Save and reload | PASS | PASS |
| Opened row: apps right below it | PASS | PASS |
| Undo: files and history back | PASS | PASS |
| Closed player: the Media group is left to Homepage, held again when the player opens; no file changes | PASS (1440) | |

### Save, reload, Edit again, Undo (rounds 3 and 4, 1440 px)

| Tab | Edit mode against the saved page | Edit mode again: nothing moves, nothing to save | Undo: files and history back |
| --- | --- | --- | --- |
| Home (round 3) | FAIL: Navidrome and Jellyfin, 10 and 16 px in width (the old `card:` widths, as in A) | FAIL: same cause | PASS |
| Stats (round 3) | PASS (largest difference 4 px in height) | PASS | PASS |
| Links (round 4) | PASS (3 px) | PASS | PASS |

### Every card, every handle (round 5)

Each card: move by its handle inside its group, the 8 resize handles (each followed by its Reset), Lock, the arrow keys, and Cancel per tab. At 900 and 390 px the grid is not offered (Edit mode starts at 1000 px); there the check is that nothing moves and nothing is cut (A, round 4: PASS).

Round 5 ran the whole pass at 1000, 1440, 1920 and 2560 px: 1967 checks PASS and 130 FAIL. At 2560 px it stopped in the Home tab, after the Downloaders card. Metube's Reset button was not visible, so Playwright timed out; see the screenshot `r5-GW-exception.png`. The rest of 2560 px (Home after Downloaders, Stats, Links) was not tested in round 5. Music Library on Stats is folded, so its two tiles (`stat-music`, `stat-songs`) cannot be reached and were left out.

**What passes everywhere:**

- After all the resets, every group (60 of 60) was back to its layout and *Save* was off.
- Cancel on every tab at every width put back the layout (12 of 12).
- Lock and the arrow keys passed on every card at every width.
- Every card of Links passed.

**How the 130 FAILs break down** (read from the logs, not tested again: round 5 was the last round allowed):

1. **A pull that did nothing (15).** The pull at a bottom or corner handle left the card the same. The next Reset showed that the card *below* it had changed instead: its top or top-corner handle was grabbed. For example, at 1440 px Jellyfin's lower-left corner pulled Continue Watching's upper-left corner, and at 2560 px Navidrome's bottom edge pulled Continue Watching's top. The cards are 8 px apart, and the handles reach out past the card's edge, so the handles of two stacked cards overlap and the lower card's handle is on top. **This is a real fault of the page,** not of the test. It happens only when two cards touch at that spot, so it changes with the width. It is not fixed; see *Still open*.
2. **Reset checks after that (104).** The pass reads each card's starting layout just before testing it. After a stray pull from (1), that starting layout already has the neighbour changed. Reset puts the card back where it was when Edit mode opened, which is correct, so the comparison fails for every check of that card. In each case the group was back once all its cards had been reset ("all back after the resets": 60 of 60). These come from (1), not from Reset.
3. **Nextcloud and Folder Sizes, top-corner pulls at 1000 px (4).** The card became narrower, so its text wrapped and it grew downwards. The check expects the bottom edge to stay. Nothing is cut. This is the same decision as in round 4.
4. **Moves at 1920 and 2560 px (7).** The card landed a few rows off the aimed spot (for example, Continue Watching was aimed at row 125 and landed at 136), or GridStack moved it up to the top of free space (stat-jellyfin). No card overlapped and none left its group. The page zoom is 0.9 at 1920 px and 1.1 at 2560 px. These moves passed at 1000 and 1440 px, so the pass's aim under zoom is the likely cause, but this was **not confirmed**.

The tables below are made from the round-5 log. A cell is PASS only when the check passed at every width it ran at. Screenshots of every FAIL are in `~/Downloads/edit-mode-shots-31` (`r5-FAIL-…`).

#### Home

| Card | Move | Resize (8 handles) | Reset | Lock | Arrow keys |
| --- | --- | --- | --- | --- | --- |
| navidrome-card | PASS (1000, 1440, 1920, 2560 px) | FAIL: resize s at 2560 | FAIL: reset after s at 2560; reset after sw at 2560; reset after w at 2560; reset after nw at 2560; reset after keys at 2560 | PASS (1000, 1440, 1920, 2560 px) | PASS (1000, 1440, 1920, 2560 px) |
| jellyfin-card | PASS (1000, 1440, 1920, 2560 px) | FAIL: resize sw at 1440; resize e at 2560; resize s at 2560 | FAIL: reset after sw at 1440; reset after w at 1440; reset after nw at 1440; reset after keys at 1440 | PASS (1000, 1440, 1920, 2560 px) | PASS (1000, 1440, 1920, 2560 px) |
| watching-card | FAIL: move at 2560 | FAIL: resize sw at 2560 | FAIL: reset after move at 1440; reset after n at 1440; reset after ne at 1440; reset after e at 1440; reset after se at 1440; reset after s at 1440; reset after sw at 1440; reset after w at 1440; reset after nw at 1440; reset after keys at 1440; reset after move at 2560; reset after n at 2560; reset after ne at 2560; reset after e at 2560; reset after se at 2560; reset after s at 2560; reset after sw at 2560; reset after w at 2560; reset after nw at 2560; reset after keys at 2560 | PASS (1000, 1440, 1920, 2560 px) | PASS (1000, 1440, 1920, 2560 px) |
| downloaders-card | PASS (1000, 1440, 1920, 2560 px) | PASS (1000, 1440, 1920, 2560 px) | FAIL: reset after move at 2560; reset after n at 2560; reset after ne at 2560; reset after e at 2560; reset after se at 2560; reset after s at 2560; reset after sw at 2560; reset after w at 2560; reset after nw at 2560; reset after keys at 2560 | PASS (1000, 1440, 1920, 2560 px) | PASS (1000, 1440, 1920, 2560 px) |
| metube-card | FAIL: move at 1920 | FAIL: resize sw at 1440; resize sw at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| downtify-card | FAIL: move at 1920 | FAIL: resize e at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| tailscale-card | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| adguard-card | PASS (1000, 1440, 1920 px) | FAIL: resize s at 1920 | FAIL: reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| speedtest-card | PASS (1000, 1440, 1920 px) | FAIL: resize s at 1440; resize sw at 1920 | FAIL: reset after move at 1920; reset after n at 1920; reset after ne at 1920; reset after e at 1920; reset after se at 1920; reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| portainer-card | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| beszel-card | PASS (1000, 1440, 1920 px) | FAIL: resize sw at 1920 | FAIL: reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| netdata-card | PASS (1000, 1440, 1920 px) | FAIL: resize sw at 1920 | FAIL: reset after move at 1920; reset after n at 1920; reset after ne at 1920; reset after e at 1920; reset after se at 1920; reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| immich-card | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| nextcloud-card | FAIL: move at 1920 | FAIL: resize ne at 1000; resize nw at 1000 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| filebrowser-card | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| cal-month | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| cal-agenda | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |

#### Stats

| Card | Move | Resize (8 handles) | Reset | Lock | Arrow keys |
| --- | --- | --- | --- | --- | --- |
| gc-temp | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| gc-plays | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| gc-docker-cpu | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| gc-docker-mem | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-lastbackup | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-containers | PASS (1000, 1440, 1920 px) | FAIL: resize sw at 1440 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-updates | FAIL: move at 1920 | PASS (1000, 1440, 1920 px) | FAIL: reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-folders | FAIL: move at 1920 | FAIL: resize ne at 1000; resize nw at 1000 | FAIL: reset after move at 1920; reset after n at 1920; reset after ne at 1920; reset after e at 1920; reset after se at 1920; reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-immich | PASS (1000, 1440, 1920 px) | FAIL: resize s at 1920 | FAIL: reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-nextcloud | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | FAIL: reset after move at 1920; reset after n at 1920; reset after ne at 1920; reset after e at 1920; reset after se at 1920; reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-jellyfin | FAIL: move at 1920 | PASS (1000, 1440, 1920 px) | FAIL: reset after move at 1920; reset after n at 1920; reset after ne at 1920; reset after e at 1920; reset after se at 1920; reset after s at 1920; reset after sw at 1920; reset after w at 1920; reset after nw at 1920; reset after keys at 1920 | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-added | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-mainpool | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |
| stat-backuppool | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) |

#### Links

| Card | Move | Resize (8 handles) | Reset | Lock | Arrow keys |
| --- | --- | --- | --- | --- | --- |
| YouTubeyoutube.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| Twitchtwitch.tv | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| Spotifyspotify.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| Amazonamazon.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| Neweggnewegg.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| eBayebay.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| GitHubgithub.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| Gmailmail.google.com | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |
| Outlookoutlook.offic | PASS (1000, 1440, 1920 px) | PASS (1000, 1440, 1920 px) | — | — | — |

## Incidents

1. **Undo at 2560 px (round 1).** The panel's header covered the Undo button at 2560 px, so two test Saves stayed in the history. I stopped the round, checked that nothing else had changed, and pressed the panel's Undo twice. The files were back to the copy taken after the deploy, and the history back to 12 steps. Since then the harness presses Undo at 1440 px, and refuses any further Save after an Undo that failed.
2. **Save refused at row 400 (round 2).** At 1440 px the Media cards are stacked and the group passed row 400, which the panel took as outside the grid. 400 rows is now the limit for one card, and a card can end at row 4000. You ran the upgrade for that panel fix.
3. **The card pass stopped (rounds 2 and 3).** Three times, each because of my harness, not the page:
   - it pointed at the player frames, which lie over their cards;
   - it tried Metube while the Downloaders row was closed;
   - a name clash in the Links part.

   Each was fixed and the pass was run again in rounds 4 and 5.
4. **The round-3 waiter hung.** The script that waited for the round-3 pass searched for its own command line, so it never ended, and nothing ran for about 12 hours. It was stopped. The files and the history had not changed.
5. **Round 5 stopped at 2560 px.** After Downloaders, Metube's Reset button was not visible and the click timed out. The pass pressed Cancel. The files were the same as the copy taken after the deploy, and the history was 12 steps.

## Tests changed on purpose

- **Unit tests whose behaviour changed:**
  - double-click and Cancel now use a link;
  - the size label, the edge handles and the arrow keys now use groups, links or the clock;
  - group moves replace card moves in the look, theme, link-button, tab and edge-scroll tests;
  - the chart pencil test;
  - the Reset grid test;
  - Continue Watching now shows an empty tile instead of hiding;
  - the Downloaders order now includes Continue Watching;
  - the wide-page test of `test_audit51.py`: Edit mode no longer starts free flow by itself.
- **`test_grid.py`:** the normal page is now read once it has stayed the same for one second (`still_layout`, used by the A and B tests). Under load (the live pass running alongside), the A tests failed 2 times in 4 and Reset-then-Save-then-reload 1 time in 2. The page script was still arranging the groups (`hl-media-later`), or Homepage's entrance animation was still running, when the normal page was read. Edit mode itself showed the final layout. After the change: 6 of 6 and 3 of 3. The tolerances are unchanged.
- **Live harness:**
  - the C check used `(list width + 8) / 24` for a column. GridStack's column is `list width / 24`, so it expected 8 px too much;
  - the card pass opens the Downloaders row, because its apps are hidden while it is closed.

No tolerance was loosened and no expected number was changed to make a test pass.

## Still open

1. **Pulling a card's bottom edge or bottom corner can grab the card below it** (round 5, 15 times, at 1440, 1920 and 2560 px). The cards are 8 px apart, and their handles reach out past the edges, so where two cards touch, the top handles of the lower card lie over the bottom handles of the upper one. The lower card's handles are on top. This is not fixed and not tested again (round 5 was the last). A simple fix would be to keep the handles inside the card, or to put the handles of the card under the pointer on top. Please say if you want one of them.
2. **Seven moves at 1920 and 2560 px landed a few rows off the aimed spot.** Nothing overlapped and nothing left its group. The same moves passed at 1000 and 1440 px, so the test's aim under the page zoom is the likely cause, but this is not confirmed.
3. **The rest of 2560 px in round 5** (Home after Downloaders, Stats, Links) was not tested: the pass stopped when Metube's Reset button was not visible. In round 4 those cards passed at 1440 px and the Links tab at every width.
4. **The unit tests that failed before this run** still fail. None of them is caused by this run:
   - `test_backup_folders` (5): the test machine;
   - `test_the_browser_scripts_parse`: `node` is not installed;
   - `test_refresh_adds_it_to_an_older_file`: it compares with the last commit;
   - `test_audit51` left handle, `test_audit53` share, and `test_live_fixes` player group left edge: decision 4 below.

## Decisions I needed from you (all closed in run 32)

Your answers are in *Run 32* above and in `dev/decisions.md` (edit-mode-75).

1. **The old Media widths (A, Save table).** Navidrome, Jellyfin, Continue Watching, Metube and Downtify still have the pixel widths that the classic editor saved, and the normal page uses them. In Edit mode the grid shows them in whole columns, so a card is up to 16 px narrower or wider than in the normal view. The options:
   - **(a)** leave them as they are; they go away the first time you Save that group in the grid;
   - **(b)** have the page drop them now and use the grid's whole columns. The normal view then changes by up to 16 px.
2. **Rows of 5 px (A on Stats, C at 1920).** A height that is not a multiple of 5 px is rounded up in Edit mode, so it is up to 6 px taller there and what is under it moves down by the same amount. That is just over the 5 px allowed. The options:
   - **(a)** accept up to one row (5 px, 6 px with the zoom);
   - **(b)** have the normal view also round heights to whole rows. The page then changes by up to 5 px.
3. **Narrower cards grow down.** When you pull a top corner of Nextcloud or Folder Sizes inwards at 1000 px, the card gets narrower, its text wraps, and it grows downwards so nothing is cut. The test expects the bottom edge to stay. The options:
   - **(a)** keep it as it is (nothing is cut);
   - **(b)** keep the bottom edge and let the card grow upwards instead.
4. **The left handle of groups and kept widths.** Three older tests expect a group to be resizable from its left edge while its width is kept. Since edit-mode-69 the kept width wins. Which should win?
5. **Folded groups in Edit mode.** A folded group (Music Library) keeps its cards hidden in Edit mode, so they cannot be moved. Should Edit mode unfold it?
6. **The handles of the closed player card** show only on the card's top line. Is that enough?
7. **The handles of stacked cards** (open item 1): keep them inside the card, or put the card under the pointer on top?

## A mistake in the plan

The plan in the chat said that live had no older `card:` or `flow:` sizes. That was wrong: your two Saves of 17 December moved the sizes block, they did not remove it. The Media group still has them. They keep working as written, so the page looks the same (checked at 1000, 1440, 1920 and 2560 px). This is corrected in the plan section above and in `dev/decisions.md`.
