# Edit mode live test, run 28 (edit-mode-71)

## Result

- **Rounds:** 2 on the live page. Round 1 tested everything that changed plus the full AL list and every card; round 2 ran again the one step whose script was wrong (AO5 on Stats). No code changed after round 1.
- **All five items are done:**
  1. **Folder Sizes** keeps the height its text needs after a top-corner pull (live: 6 × 34 cells before and after, both corners). Unit test added.
  2. **Continue Watching** has only its bottom handle; its saved width and layout are untouched (live: 40 px pull → +40 px, width the same). Unit test added.
  3. **Saved grid layouts start at 1000 px.** Below that: Homepage's own layout, no Edit button, no Edit bar. The live grid block was rewritten from its marks by the panel's own code after a backup to `~/edit-test-backup-28/`; the three saved layouts read back the same, and at 1440 px (and 1000 px) every card, group, chart and group of links is where it was (0 of 72 boxes differ). Unit tests and notes in `dev/decisions.md` and `docs/homepage.md`.
  4. **The phone test** waits for the list instead of 300 ms (a timing fix, not a looser check).
  5. **The Classic editor button** was removed by my own commit `4778d76` (14 Dec, run 26) after I asked about it in a dialog; it is back as it was, with its tests.
- **Passed on the live page:** AO1 to AO5 (widths, 1440 px the same, Folder Sizes, Continue Watching, the Classic editor button); the Media group and Downloaders in the classic editor; the full AL list (AL1 to AL4); every card of Home and Stats in the grid editor and every link (587 checks, 0 FAIL); Save, reload, Edit again and Undo on Home, Stats and Links; Cancel. Build check, ruff, repo check and the 310 unit tests pass.
- **Still failing (found by re-testing the classic editor; not changed by this run, not fixed):**
  - **Classic editor on the groups that normally use the grid** (only reached with the Classic editor button): Immich gets narrow (633 → 272 px) when its height is pulled, because Files & Photos is a flex column and the "rows do not stretch" rule makes its cards as narrow as their content; Stats Music gets shorter (233 → 127 px) when its width is pulled, because its list becomes a row that wraps; Tailscale overlaps AdGuard Home when made taller, because Network & DNS has a saved grid layout that places every card. The first one also happens after Save, as the panel writes the same rule. A fix changes the saved rules of the classic editor (the page cannot tell a column from a row that wraps without the script), so **this is for your decision:** fix the classic editor for these groups, or let the classic editor keep away from groups that the grid editor holds (for example no card handles there in the classic editor).
  - **A group of links narrower than about 327 px:** its Edit button covers the group name (seen at 260 px in a unit test page; never tested before, as such narrow groups only came from narrow windows).
  - **Not done by me:** the installed panel is still the old one (root owns `/usr/local/sbin/homelab-panel`, and sudo is not allowed). Please run `sudo homelab-setup upgrade`. Until then a Save in the grid editor writes the grid block from 701 px again.
- **For your decision:** the sizes of the classic editor ("homelab sizes" block) still start at 701 px; should they start at 1000 px too? And the classic editor on grid groups (above).
- **Live files now:** against `~/edit-test-backup-28/` only the five deployed lines of `custom.css` differ (two Edit-mode rules, three grid `@media` lines), plus the one-blank-line build of `custom.js`. No Save is left; every Save of the tests was undone and the six files compared.
- **`~/edit-test`:** two files of this run were written there before you asked me not to touch it (`measure28.py`, the first width measure, and its output `r28-measure.json`); moving them out was refused, so they are still there. Nothing else in it was changed; the scripts of this run are in my scratch folder.
- No key or password was printed, no sudo was used, no drive was touched, and the classic editor was not removed.


## What was asked

Your answers to the questions of run 27, then rounds until everything works (at most 5), with the same rules:

1. Folder Sizes, taller than it needs after a top-corner pull: fix it, with a unit test.
2. Continue Watching: only the height handle on cards that always take a full row; its saved width and layout unchanged; a unit test.
3. The saved grid layouts start at 1000 px (your choice, without measuring 925, 950 or 975 px). Below that, Homepage's own layout, and no Edit mode. Layouts saved before keep working without saving again: the panel writes the grid block again from its marks. Back up first, then check that the page at 1440 px looks exactly the same. Unit tests, and notes in `dev/decisions.md` and `docs/homepage.md`.
4. The flaky phone test waits for the list instead of 300 ms.
5. The Classic editor button: find when and why it was removed, put it back, and re-test the classic editor and the Downloaders group.

## Item 5: when and why the Classic editor button was removed

`git log -S"Classic editor" --oneline` lists eight commits; the button was removed in **`4778d76`** ("Edit mode: groups keep their size, Continue Watching gets its handles", 14 December 2026, 23:54 UTC), one of my own commits in run 26. Your message then ended with "is the classic editor button needed if not remove it". I turned that into a question dialog ("Removing the 'Classic editor' button … OK?"), and the answer recorded was "Yes, remove it (Recommended)". You had not asked for it to be removed, and removing the button was a step towards removing the classic editor, which you had told me not to start. **It is back**, as it was before `4778d76`: the same button, the same choice kept in this browser (`hl-grid`), the same two unit tests. It will not be removed again until you say so.

## What I changed

- **Item 5, the Classic editor button:** restored in `src/homepage-custom/edit_grid.js` (`gridBtn`, `gridToggle`, `gridSetPref`, the old `gridPref` that reads `hl-grid`), with the two unit tests of before `4778d76` (`test_the_grid_opens_by_default_the_classic_editor_comes_back_and_is_remembered`, `test_cancel_saves_nothing_and_the_old_sizes_of_the_cards_are_replaced_by_the_grid`), the classic-editor test setup (`hl-grid` = `0`) and the two button lists of `test_edit_mode` that expect *Grid editor* in the bar. `docs/homepage.md` still described the button, so it needed no change.
- **Item 1, Folder Sizes:** `gridFitSoon` (fit to the content after a resize) now gives the width back first and measures the height after it. GridStack animates a width change for 0.3 s, so right after the width was given back the card was still narrow and its text still wrapped; the animation is switched off on that card while it is measured. Unit test: `test_a_card_pulled_in_by_a_top_corner_that_keeps_its_width_is_not_taller_than_its_content` (a table that needs 520 px and text that wraps; on the old code the card got 289 rows instead of 73).
- **Item 2, Continue Watching:** cards that always take a full row (`FULLROW` in `08_edit_mode.js`: `watching-card`) get only the bottom handle; the e, se, w and sw handles are not made. Its saved width (160 px) and its layout are untouched. Unit test: `test_a_card_that_always_takes_a_full_row_gets_only_the_height_handle` (fails without the change: it had e, s, se, w and sw).
- **Item 3, 1000 px:**
  - Panel (`src/homelab-panel/05_layout_cards.py`): `GRID_MIN = 1000`; the grid rules start with `@media (min-width: 1000px)`. `grid_regen()` runs once when the panel starts (`cmd_serve`, beside the look rewrite): it writes the grid block again from its marks when that changes it, and only when every layout reads back exactly the same; otherwise it keeps the old block. It has its own Undo step ("Saved layouts written again by a new version (they start at 1000 pixels)").
  - Page: `NARROW` in `08_edit_mode.js` is `(max-width: 999px)`; the two rules of the "homelab tabs" block that hide the Edit button and the Edit bar start at 999 px.
  - Unit tests: in `test_arrange` the start width, the rewrite of an old block (kept layouts, the user's own rules kept, one Undo step, nothing written a second time), the rewrite of a block with rows of 10 px, a block that would not read back the same is left alone, no block means nothing written, and the panel starts the rewrite; in `test_grid` a saved layout applies at 1000 px and not at 999 px; in `test_edit_mode` Edit mode is offered at 1000 px and not at 999 px.
  - Changed on purpose because Edit mode is no longer offered below 1000 px: four tests of `test_edit_mode` that opened Edit mode at 701, 760, 768, 800, 860 or 900 px now use 1000 px (and wider). The tab bar test still checks 701 to 860 px, without Edit mode. The test of the buttons of a narrow group of links makes the groups 327 px wide at 1000 px, the width they had in a window of 701 px, because a narrow window no longer has Edit mode. With groups of 260 px the Edit button covered the group name; that width was never tested before (see "Still failing").
  - `dev/decisions.md` (section edit-mode-71) and `docs/homepage.md` (Grid editor, Edit mode, Look) give the new width.
- **Item 4:** `test_a_phone_keeps_the_stacked_layout_and_the_grid_waits_for_a_wider_window` waits for the list of Files & Photos (`[data-hl-group="Files & Photos"] .services-list li.service`) instead of a fixed 300 ms. **This is a timing fix, not a looser check:** the three checks after it are the same.
- **A test fixed because of the button:** `test_a_card_of_a_saved_layout_follows_the_pointer_when_it_is_dragged_or_resized` (added in run 27, when the bar had no Classic editor button) pressed the handle of Nextcloud where the Edit bar, one button wider again, now lies. It now scrolls the card to the middle of the window first, as the other pulls of that file do. Its checks are the same. The page was right: with the last commit plus only the Folder Sizes change it passed, with the button back it failed, and `elementFromPoint` at the handle gave the Edit bar.

## Item 3: the width, the backup, the rewrite and the check at 1440 px

- **Width:** measured on the live page before any change (view only, no Edit mode, nothing saved): at 900 px the saved layout of Network & DNS cut the text of Tailscale (18 px in height, 25 px in width) and Speedtest Tracker (5 px); at 1000, 1100, 1200 and 1440 px no card of a saved layout cut its text. You chose 1000 px.
- **Backup:** every live dashboard file, the whole `~/homepage-config` folder (8 MB), copied to `~/edit-test-backup-28/` before the deploy, and compared with `diff -r`: identical.
- **The rewrite before it was done:** the new panel code was run on a copy of the live `custom.css` in my scratch folder. The three saved layouts (Calendar 2 cards, Monitoring & Management 3, Network & DNS 3) read back exactly the same, and the block differed only in its three `@media` lines.
- **The page at 1440 px before the live file was touched:** the live page, then the same page with the rewritten `custom.css` given to the browser in place of the live one (the file itself unchanged). Every card, card box, group, chart and group of links (37 boxes on Home, 32 on Stats, 3 on Links) had the same place and size to 0.5 px, also at 1000 px. At 900 px the rewritten file turned the saved layouts off, as it should. A comparison of the pictures is not useful: the wallpaper and the Navidrome backdrop change at every load, so every pixel differs.
- **Deploy:** `custom.js` is the repo build plus the one blank line after line 2210, as before; the "homelab tabs" block of the live `custom.css` was replaced by the repo's. Then the **panel's own rewrite** (`grid_regen` of the repo panel, run with the settings of the panel service, so its Undo step is in the panel's history) wrote the grid block again. A second run wrote nothing.
- **What changed in the live files** (against `~/edit-test-backup-28/`): exactly five lines of `custom.css` (the two Edit-mode rules from 700 to 999 px, the three grid `@media` lines from 701 to 1000 px) and the blank-line build of `custom.js`. `services.yaml`, `settings.yaml`, `bookmarks.yaml` and `widgets.yaml` are the same.
- **After the deploy:** at 1440 and at 1000 px every box of Home, Stats and Links is where it was before (0 of 72 differ); at 999 and 900 px no saved grid applies, no Edit button, nothing cut, no sideways scroll.
- **The installed panel cannot be updated by me:** `/usr/local/sbin/homelab-panel` belongs to root, and sudo is not allowed. Until you run `sudo homelab-setup upgrade`, the running panel is the old one. It reads the new block without trouble, but **a Save in the grid editor with the old panel writes the grid block from 701 px again**, so from 701 to 999 px the saved layouts would come back (with Edit mode still hidden there). After the upgrade, the new panel writes 1000 px, and its first start rewrites any 701 block on its own.
- **Not changed:** the sizes of the classic editor ("homelab sizes" block and its rows that wrap) still start at 701 px, as the request was about the grid layouts. **For your decision:** should they start at 1000 px too?

## Live tests (rounds)

Live Homepage, Chromium (Playwright, headless), 1440 × 900 unless said otherwise. Screenshots: `~/Downloads/edit-mode-shots-28/` (the round number is at the start of each name, FAIL screenshots start with `FAIL-`). Test scripts: `run28.py` and `run28_tests.py` in my scratch folder; they read the scripts of `~/edit-test` and write nothing there. The files are compared with `base-28` (= `~/edit-test-backup-28` plus the five deployed lines), so Undo cannot also undo the rewrite.

### Round 1

| Step | Result | Notes |
| --- | --- | --- |
| AO1: 900, 999, 1000 and 390 px, three tabs | **PASS** (12 of 12) | Below 1000 px: no Edit button, no Edit bar, no saved grid, nothing cut, no sideways scroll. At 1000 px: Edit button, the three saved layouts of Home apply, nothing cut. |
| AO2: 1440 and 1000 px the same as before | **PASS** | 0 of 72 boxes differ (see item 3). |
| AO3: Folder Sizes, top-right and top-left corner pulled in | **PASS** | Both: the card gets its width back (its table needs it) and keeps its height, 6 × 34 cells before and after; nothing cut, no overlap. |
| AO4: Continue Watching | **PASS** | Only the bottom handle (`s`). 40 px down: 579 → 619 px high, width 1300 px unchanged. |
| AO5: Classic editor button | **PASS** on Home; **FAIL** of the script on Stats | The button is in the bar on Home and Stats; it switches to the classic editor (103 resize zones on Home, no grid) and *Grid editor* switches back; the choice is kept after a reload; Save stays disabled. On Stats the script expected the grid, but the choice is kept for the browser, not for one tab, so Stats rightly opened in the classic editor (fixed in round 2). |
| Classic editor, Media group and Downloaders | **PASS** | Navidrome, Jellyfin, Metube, Downtify: move, e, s, se, double click then pull, arrow keys. Continue Watching: move, bottom handle, keys. Downloaders: moves down and up, has no resize zones. |
| Classic editor on cards of the grid groups (new in this run) | **FAIL** (6 checks) | Tailscale s and se, Immich s, se and double click then s, Stats Music e: see "Still failing". These are not changed by this run (see the probe below). |
| Grid editor, every card of Home and Stats, and every link | **PASS** (587 checks, 0 FAIL) | Move, all 8 handles, Lock, Reset, arrow keys and Shift+arrows on every card; every group back after Reset with Save disabled; Cancel. |
| AL1 | **PASS** | Largest height difference normal/editor 0.4 px (limit 5), third card of a column 0.8 px (limit 12). |
| AL2 | **PASS** | Immich +50 px: 117 → 167. ArrowDown: 30 px. |
| AL3 | **PASS** | Charts at most 4 px apart (limit 12). Temperature +60 px: 237 → 297, its lines still fill the plot (svg 100 % × 100 %). |
| AL4 | **PASS**, with a note | Mark `r5;`. Edit again: nothing moved, Save disabled. Undo: the files are the same as `base-28`. Measured from the group name (as Save is measured since run 27) the cards are within 1 px of the editor. Measured from the top of the list (the measure of run 26), every card of Files & Photos is 4 px higher on the page than in the editor, all three the same: the saved rules move the list up 4 px and pad it back, so the cards stay where they are. Run 26 had 0 px on this measure. |
| Save, reload, Edit again, Undo on Home, Stats and Links | **PASS** | Inside each group at most 1 px (Home) and 3 px (Stats, Links); Edit again: at most 3 px, Save disabled; after Undo all six files the same as `base-28`. |

**Probe (round 1), the classic editor on the grid groups,** on the live page with the classic editor, Cancel after each pull:

- **Immich (Files & Photos):** Homepage lays this list out as a flex column (`flex flex-col`). A height pull marks the list as a row whose items do not stretch (`data-hl-top`, and after Save the same rule written by the panel, `row_rule`), which gives every card `align-self: flex-start`; in a column that makes every card as narrow as its content: 633 → 272 px.
- **Stats Music (Music Library):** a width pull turns the list of two columns into a row that wraps (`data-hl-flow`, as designed for the classic editor); the card then has the height of its content instead of the height of its grid row: 233 → 127 px.
- **Tailscale (Network & DNS):** this group has a saved grid layout; its rules place every card on its rows, so a card made taller by the classic editor overlaps AdGuard Home, and the corner below it cannot be taken.
- None of this code was changed in this run (the classic editor only changed for Continue Watching). It is reached only with the Classic editor button, which was not there in run 27, so run 27 never tested these groups in the classic editor. On the unit-test page Files & Photos is not a flex column, so these were never seen there either.

### Round 2

- **Fixed (script):** AO5 on Stats now checks that the choice of the classic editor is kept across tabs.
- **AO5 again:** **PASS**, all eight button checks; the files are the same as `base-28`. The six checks of the classic editor on the grid groups fail as in round 1 (not changed).
- No code was changed after round 1, so nothing else was run again on the live page.

### Checks (after round 2)

| Check | Result |
| --- | --- |
| `bash tools/build.sh --check` | passed |
| `ruff check installer/homelab-setup scripts/homelab-repocheck scripts/homelab-panel scripts/homelab-alerts scripts/homelab-rename tests` | passed |
| `python3 scripts/homelab-repocheck .` | passed: 0 problems, 1 warning (shellcheck is not installed) |
| `cd tests && python3 -m unittest test_grid test_arrange test_edit_mode` | **310 tests, OK** (the phone test included). A first full run, while a live test ran at the same time, had 4 failures: the two button lists of `test_edit_mode` (fixed: they expect *Grid editor* again), the drag test covered by the bar (fixed, see above), and a reload that timed out in the restored button test (it passed on its own and in the second full run). |
| The 11 failures known before this work (root, Node.js, installer folder) | not run |


### Per tab: grid editor (round 1)

#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| tailscale-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| adguard-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| speedtest-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| portainer-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| beszel-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| netdata-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| immich-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| nextcloud-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| filebrowser-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| cal-month | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| cal-agenda | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |

#### Stats

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| gc-temp | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-plays | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-cpu | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-mem | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-lastbackup | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-containers | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-updates | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-folders | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-music | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-songs | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-immich | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-nextcloud | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-jellyfin | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-added | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-mainpool | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-backuppool | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |

#### Links

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| YouTubeyoutube.com | PASS | PASS (e) | — | — | — | — |
| Twitchtwitch.tv | PASS | PASS (e) | — | — | — | — |
| Spotifyspotify.com | PASS | PASS (e) | — | — | — | — |
| Amazonamazon.com | PASS | PASS (e) | — | — | — | — |
| Neweggnewegg.com | PASS | PASS (e) | — | — | — | — |
| eBayebay.com | PASS | PASS (e) | — | — | — | — |
| GitHubgithub.com | PASS | PASS (e) | — | — | — | — |
| Gmailmail.google.com | PASS | PASS (e) | — | — | — | — |
| Outlookoutlook.offic | PASS | PASS (e) | — | — | — | — |

### Per tab: classic editor (round 1)

#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| tailscale-card | PASS | FAIL: s (see log), se (no change) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| immich-card | PASS | FAIL: s (see log), se (see log) | not offered | not offered | PASS | double click, then pull the bottom: FAIL |
| navidrome-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| jellyfin-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| metube-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downtify-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| watching-card | PASS | PASS (s) | not offered | not offered | PASS | — |
| downloaders-card | PASS | — | — | — | — | no resize zones: PASS |

#### Stats

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| stat-music | PASS | FAIL: e (see log) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
