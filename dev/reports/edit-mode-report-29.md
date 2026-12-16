# Edit mode live test, run 29 (edit-mode-72)

## Result

- **Step 0: PASS.** The upgraded panel saves the grid from 1000 px, and one Undo brings back all six files.
- **Item 1 (classic editor kept away from the grid's groups and the charts): done.** It has 5 new unit tests; the three run-28 cases are no longer possible. Live: 11 checks PASS. The Classic editor button is still there.
- **Item 2 (saved sizes from 1000 px, migrated without a Save): done.** The migration went through the panel's code with its own Undo step; at 1440 and 1000 px nothing moved. I also fixed a bug where the grid and sizes blocks swapped places at every panel start.
- **Item 3 (narrow groups of links): done.** The buttons wrap under the name. Found live: the number of links is now left out instead of cutting the name. Unit test at 260 px; live 3 PASS.
- **Item 4:** nothing in `~/edit-test` was deleted.
- **Live round 1 went wrong in the harness.** Its Undo loop compared the files with a copy taken before the deploy, so it pressed Undo 16 times and emptied the panel's Undo history. Only `custom.css` and the history were affected. Both were put back from `~/edit-test-backup-29`, the deploy was redone, and the harness can no longer undo below the history it started with. Details under "Round 1".
- **Round 2:** everything PASS (587 card checks, AL list as in run 28, 900/999/1000/390 px) except **Folder Sizes on the Stats Save (4 px, from the 5 px grid rows, not from this run)**. That is a decision for you.
- **Unit tests 313 OK; ruff, build check and repo check pass.** Committed on `edit-mode-67-fixes`, not pushed.
- **The panel needs `sudo homelab-setup upgrade` again.**

## What was asked

0. The panel was upgraded (`sudo homelab-setup upgrade`): check it with one Save of a card resize on Home (the grid block must start at 1000 px), then Undo and compare the files with the backup.
1. Keep the classic editor away from the groups the grid editor handles (all but the one with the Downloaders row, and the charts): no classic move or resize zones there, and no sizes written for them. Unit tests, including the three cases of run 28. Keep the Classic editor button.
2. The classic editor's saved sizes start at 1000 px too; migrate the saved sizes already in `custom.css` without a new Save, the same careful way as the grid block; check 1440 px; unit tests; `dev/decisions.md` and `docs/homepage.md`.
3. A link group narrower than about 327 px: its Edit button over its name. Fix it (for example the buttons wrap under the name), with a unit test at 260 px.
4. `measure28.py` and `r28-measure.json` may stay in `~/edit-test`; nothing else there is deleted.

Then deploy, re-test on the live page everything changed, the full AL list, one pass over every card of every tab, and 900, 1000 and 390 px; unit tests, ruff, build check, repo check.

## Step 0: the upgraded panel

- `/usr/local/sbin/homelab-panel` is the same file as `scripts/homelab-panel` of commit `ed26529` (`cmp`), and the service was started at 04:43 UTC, after the upgrade. The upgrade did not change the dashboard files (they were the same as after run 28).
- **Backup:** the whole `~/homepage-config` folder copied to `~/edit-test-backup-29/` and compared with `diff -r`: identical.
- **Save:** Immich made 50 px taller in the grid editor on Home, Save. The grid block of `custom.css` then had only `@media (min-width: 1000px)` lines (marks: Calendar, Files & Photos, Monitoring & Management, Network & DNS). **PASS.**
- **Undo:** one Undo in the panel ("Dashboard arranged"); all six files (`services.yaml`, `settings.yaml`, `bookmarks.yaml`, `custom.css`, `custom.js`, `widgets.yaml`) are the same as `~/edit-test-backup-29/`. **PASS.**
- **Note:** this run changed the panel again (item 2), so the installed panel is the old one again; see "Still to do".

## Item 1: the classic editor keeps away from the grid's groups

- **Change** (`edit_grid.js`, `08_edit_mode.js`, `edit_style.js`): `gridKept()` gives the cards of the groups the grid editor can hold (`gridCandidates()`), but only while the classic editor is the chosen one. With the classic editor, `decorate()` gives these cards no move handle and no resize zones, and their groups accept no drops (`data-hl-drop="0"`). `graphDecorate()` gives the charts no handle and no resize zones (the pencil stays). So the classic editor cannot write a size for any of them. The Downloaders group (Media & Entertainment, which the grid cannot hold) and the links keep the classic editor; moving and resizing whole groups is the same as before.
- When the grid editor is chosen again, `decorate()` runs before GridStack is built, so the cards get their move handles back (GridStack uses them as its own).
- **The Classic editor button is still there** (Home, Stats; the choice is kept per browser).
- **Unit tests** (`tests/test_edit_mode.py`), each one checked to fail without the change:
  - `test_with_the_classic_editor_the_groups_of_the_grid_get_no_card_handles_and_the_downloaders_group_keeps_them`
  - `test_the_classic_editor_cannot_make_immich_narrower_by_pulling_its_height`
  - `test_the_classic_editor_cannot_make_a_card_of_a_two_column_list_shorter_by_pulling_its_width` (Stats Music)
  - `test_the_classic_editor_cannot_make_tailscale_taller_over_adguard`
  - `test_with_the_classic_editor_the_charts_keep_their_pencil_and_get_no_handle_or_resize_zones`
- **Tests changed on purpose (behaviour changed on purpose):**
  - The page of the unit tests gets one hidden extra item in each list (`EXTRA_LI`) for the classic-editor tests (`EditMode`), so the grid cannot hold those groups and the old classic tests of moving and sizing cards still test the classic editor. The grid tests (`GridEditor`) get the page without it.
  - Seven classic chart tests (dragged, moved back, arrow keys, resized, wider than half, drawn again, every chart) tested what the classic editor can no longer do; they were replaced by the chart test above.
  - The button lists in `test_logging_in` and `test_the_arrow_keys` are back to `Layout, Save, Cancel` (no group of that page can be held by the grid, so there is no Classic editor button there).
  - `test_cancel_saves_nothing_and_the_old_sizes…` (test_grid) puts a hidden extra item into Files & Photos before the first Edit, so the classic editor can still make the older size it needs.

## Item 2: the saved sizes start at 1000 px

- **Change** (`05_layout_cards.py`): `SIZE_MIN = 1000` for every saved size (cards, groups, links, groups of links, charts, rows that wrap, the Links tab that wraps). The clock and the weather keep their own range (1181 to 1479 px).
- **Migration without a new Save:** `sizes_regen()` writes the old sizes block again from its marks when the panel starts, in the same careful way as `grid_regen()`: only when every size reads back the same, as its own Undo step ("Saved sizes written again by a new version (they start at 1000 pixels)"), and nothing is written a second time.
- **Bug found and fixed on the way:** both regens put their block at the end of `custom.css`, so at every start of the panel the two blocks swapped places, each time with an Undo step that changed nothing. Now both write the block again where it is (`block_again`). The two empty Undo steps that the first deploy left in the live history are gone, because the history was put back (see "Round 1").
- **Careful steps:**
  1. Backup `~/edit-test-backup-29` (whole folder, `diff -r` identical).
  2. Dry run on a copy: all 11 sizes read back the same (cards downtify, jellyfin, metube, navidrome, watching; the Media row; groups Calendar, Files & Photos, Media, Monitoring, Network). The block is the same apart from `701px` → `1000px`.
  3. Before the deploy, the live page was measured with the migrated `custom.css` served in its place: 0 of 72 boxes moved at 1440 px and at 1000 px (Home, Stats, Links). At 900 px Home changed as intended (the sizes no longer apply there), with no cut text and no sideways scroll.
  4. Deploy with the panel's own code, so the Undo step lands in the panel's history.
  5. After the deploy: 1440 px, 0 of 72 boxes moved; 1000 px Home and Links, 0 moved. On 1000 px Stats, 28 boxes moved down because the text of the Last Backup card had grown by one line (live data, "Yesterday 01:01 EST…", 119.5 → 142 px); Stats has no saved sizes or grids.
- **Unit tests** (`tests/test_arrange.py`): the rules only apply from 1000 px; an old sizes block is written again once, with its own Undo step, and nothing the second time; it is not written when it would not read back the same; the panel writes the sizes at its start; both blocks stay in place and the next start writes nothing. The grid rewrite test now checks the block stays in place (`css == before` with only the media line changed): this assertion changed on purpose.

## Item 3: narrow groups of links

- **Change** (`edit_links.js`, `custom.css` tabs block): when even the shortest buttons would leave less than 100 px for the name, the group gets `hl-lwrap`: **+ Add link** and **Edit group** go on a line under the name, inside the group, and the name gets 30 px of room below it.
- **Round 1 found one more thing on the live page:** "Entertainment" and "Online Shopping" were still cut with dots on their own line. The name element also holds the number of links (`::after`, 28 px). "Entertainment" with its number needed 136 px, and 126 px were left of the move handle. Now the name is measured by its text. When the name fits but its number does not, the number is left out while Edit mode is open (`hl-nocount`). A name that does not fit even without its number is still cut, as before. **This is a design choice for you** (see "Decisions").
- **Correction of run 28:** the run-28 report said the Edit button covered the name at 260 px. That was a mistake of the measure: the text range of a name cut with dots still has the width of the whole name. The name was in fact cut to "Entert…" before the buttons.
- **Unit test:** `test_in_a_group_of_links_260_pixels_wide_the_buttons_go_under_the_name_and_cover_nothing`. It checks that the buttons wrap, the name is not cut and ends before the handle, nothing covers the name, the handle or the first link, the buttons stay inside the group and can be clicked, and the number is left out only where it does not fit. Without the fix it fails.

## Item 4: ~/edit-test

Nothing was deleted there. `measure28.py` and `r28-measure.json` stay. The test scripts of this run are in the scratchpad (`r29/`); `~/edit-test` was only read.

## Round 1, and the Undo history put back

- **What went wrong:** the harness compared the files with a copy taken before the deploy (`base-29`), not after it. Its "Undo until the files are the same as the backup" (at most 4 presses) therefore never saw the files match, and pressed Undo 4 times in al4 and in each of the three Save tests (16 presses). Beyond the steps of the test itself, this undid the sizes migration, the two empty steps and then the older steps of the history. Only `custom.css` and the Undo history (`.panel-history`) were affected; the YAML files and `custom.js` were not (Undo only holds `custom.css`). The history was empty at the end of the round.
- **What I did:**
  1. Saved the state as it was (`scratchpad/r29/damaged-r1/`).
  2. Put `custom.css` and `.panel-history` back from `~/edit-test-backup-29` (the 9 steps you had before this run).
  3. Did the deploy again: spliced the tabs block, then `grid_regen` and `sizes_regen` with the panel's code. The grid block was already right; the sizes block was written again, which adds one Undo step. A second start wrote nothing.
- **The result** is the same as `~/edit-test-backup-29` apart from `701px` → `1000px` in the sizes block and two lines of the tabs block (the wrap of the link buttons, and the hidden number). The blocks are in their old order again (sizes before grid). The history has your 9 steps plus "Saved sizes written again…".
- **The harness now** compares with a copy taken after the deploy (`base-29-post`), and it never presses Undo when the history has no more steps than it had at the start of the run.
- **Round 1 results that are still valid:** lw29 found the cut names above. The other results were measured partly on the wrong files, so the whole round was run again as round 2.

## Round 2 (live, after the history was put back and the number fix was deployed)

Before the round: `custom.js` (build plus the blank line after `/* <<< homelab panel <<< */`) and the tabs block deployed again, with `hl-nocount`; reference copy `base-29-post` taken after the deploy. After the round the six files were the same as `base-29-post`, and the history had the same 10 steps. Each Save test pressed Undo once.

| Group | Result |
| --- | --- |
| Step 0 again (p0): Save on Home writes only `@media (min-width: 1000px)`; one Undo, files the same | PASS |
| c29: classic chosen on Home and Stats, held groups have no card handles (11 on Home, 16 on Stats), Media keeps them, no drops into grid groups, bottom pulls on Tailscale, AdGuard and Speedtest change nothing, Save stays off, back to the grid every card has its handle | 11 PASS |
| lw29: the three groups of links made 260 px wide on the live Links tab | 3 PASS |
| ao1: 900, 999, 1000 and 390 px on Home, Stats, Links (Edit button only from 1000, grids only from 1000, no cut text, no sideways scroll) | 12 PASS |
| ao3: Folder Sizes top-corner pulls (ne, nw) | 2 PASS |
| ao4: Continue Watching has only its bottom handle; pulled 40 px | 2 PASS |
| ao5: Classic editor button shown, switch, kept after reload and across tabs, back to grid | 8 PASS |
| Classic editor on the Media group (Navidrome, Jellyfin, Metube, Downtify, Continue Watching bottom only; Downloaders move, no resize zones) and the Downloaders row | 34 card checks PASS |
| AL list (al1 to al4) | same numbers as run 28: largest move into Edit mode 105.3 px (the edit bar), height difference 0.4 px, third card 0.8 px, charts 4.3 px, no overlaps |
| Every card of every tab (move, 8-way resize, Lock, Reset, arrow keys; links: move, resize) | 587 PASS, 0 FAIL |
| Save, reload, Edit again, Undo on Home and Links | PASS |
| Save on Stats | **2 FAIL** (Folder Sizes 4 px, see below); Undo PASS |

**Folder Sizes, Stats Save (not caused by this run):** the Save of Stats writes a grid only for the Music Library group. Folder Sizes, in a group with no saved grid, keeps Homepage's own height on the saved page (list item 160.75 px, card 152.8 px), the same as before the Save. In the grid editor heights are whole rows of 5 px: 160.75 px needs 33 rows, 165 px, so the editor shows the card 4.25 px taller than the page. Run 28 passed with 3 px because the folder list was a little shorter then. The tolerance (3 px) was not changed. See "Decisions".

### Every card, every tab (round 2)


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

### Classic editor, Media group (round 2)


#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| navidrome-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| jellyfin-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| metube-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downtify-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| watching-card | PASS | PASS (s) | not offered | not offered | PASS | — |
| downloaders-card | PASS | — | — | — | — | no resize zones: PASS |

## Checks

- Unit tests `python3 -m unittest test_grid test_arrange test_edit_mode`: **313 tests, OK** (787 s).
- ruff (installer, repocheck, panel, alerts, rename, tests): **all checks passed**.
- `bash tools/build.sh --check`: **all seven built files match**.
- `python3 scripts/homelab-repocheck .`: **0 problems**, 1 warning (shellcheck is not installed).
- `~/edit-test`: only read; nothing added or deleted.

## Decisions I need from you

1. **Folder Sizes is 4 px taller in the grid editor than on the page** (Stats, rows of 5 px). The options:
   - (a) leave it, since a height is always rounded up to whole rows and nothing is cut;
   - (b) smaller rows (for example 1 px), which changes every saved grid mark;
   - (c) let the editor show a card that was not touched at the page's own height, and round only the cards that were moved or resized.

   The live test keeps its 3 px tolerance and will report this as FAIL until you choose.
2. **A group of links on its own line leaves out its number of links** when the name fits but the number does not (Edit mode only). The other choice is to cut the name with dots, as before (which also hid the number).
3. **The Last Backup card** on Stats grew by one line at 1000 px ("Yesterday 01:01 EST…"). That is live data, not layout. Say if you want its text kept to one line.

## Still to do (for you)

- **Run `sudo homelab-setup upgrade` again.** This run changed the panel (`SIZE_MIN`, `sizes_regen`, `block_again`). Until then, the installed panel writes a classic size Save with `@media (min-width: 701px)`. On its first start after the upgrade it finds nothing to write (the live sizes block is already at 1000 px).
- Not pushed (as asked).
