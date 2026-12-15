# Edit mode live test, run 27: every card on every tab

## Result

- **Rounds:** 5 on the live page (the limit). Round 5 tested everything once more.
- **Tested:** every card of every tab, built from the live page: 33 grid cards (Home and Stats, with the charts) with move, all 8 handles, Reset, Lock, arrow keys and Shift+arrows; the 6 cards of the Media group (classic editor) with move, e/s/se, double click and arrow keys; 9 links with move and one resize; the 2 fixed cards of Customize; Save, reload, Edit again and Undo on Home, Stats and Links; Cancel on Home and Stats; 900 and 390 px.
- **Not tested:** the *Classic editor* button (it was removed in run 26 at your request, so that check does not apply); the 8 handles on links and classic cards (they have only e, s and se); moving a card to another group; the Layout window and the pencil windows.
- **Passed in round 5:** 618 of 622 card checks; Save, reload, Edit again and Undo on all three tabs (at most 3 px, `window.GridStack` undefined, Save disabled, files the same as the backup after Undo); Cancel; no sideways scroll and no cut text at 390 px, cards stacked and Edit not offered there. Build check, ruff and repo check pass; `test_grid test_arrange test_edit_mode`: 300 tests, OK.
- **Fixed in this run:**
  1. A card of a group with a saved layout (your Network, Monitoring and Calendar) did not follow a drag (it went to the top of the group) or a resize.
  2. The bottom edge of a group covered the bottom handle of its last card (a side effect of a fix of run 26).
  3. A card made narrower cut its text; it now grows to fit its content, on the side that was pulled, and past the edge of the group if it has to.
  4. Classic editor: after a double click took a saved width back, pulling the height brought the saved width back.
  5. Downloaders could not be moved: its handle was hidden.
- **Still failing:**
  - Folder Sizes, pulled in by a top corner: it keeps its width (its table needs it) but gets taller than it needs (nothing cut). Found in the last round, not fixed (see round 5).
  - **D1, for your decision:** Continue Watching has a width handle that does nothing, because it always takes its own row (your saved width of 160 px is not used). Remove the width handle, or let it be narrower than its row?
  - **D2, for your decision:** at 900 px the saved grid layouts still apply (from 701 px), so cards do not stack and Tailscale and Speedtest Tracker cut their text. Stack the saved layouts below a wider limit, or let their rows grow with the content?
  - The unit test `test_a_phone_keeps_the_stacked_layout_and_the_grid_waits_for_a_wider_window` errors now and then (it reads the page 300 ms after loading; seen in run 26 too). It passed in the final run. The rules did not let me change it; it needs a wait for the list instead of a fixed 300 ms.
  - Not part of this work: 11 other unit tests fail on this server (no root, no Node.js, installer tests that cannot find the folder); they were not run.
- **Files changed:** `src/homepage-custom/edit_grid.js`, `src/homepage-custom/08_edit_mode.js`, `homepage-config/custom.js` (built), `homepage-config/custom.css` ("homelab tabs" block), `tests/test_grid.py` (6 tests added), `tests/test_edit_mode.py` (2 tests added), `dev/decisions.md`, `dev/reports/edit-mode-report-27.md`.
- **Live page:** `custom.js` and the "homelab tabs" block of `custom.css` are the same as the repo (`custom.js` plus the one blank line that was already there); your saved sizes and grid layouts and every other file are the same as `~/edit-test-backup-27/`. No Save is left.
- No key or password was printed, no sudo was used, no drive was touched, and the classic editor was not removed.

Live Homepage, Edit mode, Chromium (Playwright, headless). Main window 1440 × 900; also 900 and 390 px. Branch `edit-mode-67-fixes`. Screenshots of every FAIL: `~/Downloads/edit-mode-shots-27/` (the round number is at the start of each name). Test script: `~/edit-test/run27.py` with `run27_tests.py`.

## Before round 1

- The live files were backed up to `~/edit-test-backup-27/` before anything else.
- Since run 26 you had saved your own layout: grid layouts for Calendar, Monitoring & Management and Network & DNS; widths for the Media cards (Navidrome 820, Jellyfin 758 × 582, Continue Watching 160 × 579, Metube 726, Downtify 609); group widths (49 %, 100 %); a height for Calendar. That is the backup, and every Undo in this run must bring the files back to it.
- The *Classic editor* button was removed in run 26 at your request, so the check "the Classic editor button switches and back" is **not applicable**. It was not brought back.

## The list (built from the live page)

| Tab | Group | Editor | Cards |
| --- | --- | --- | --- |
| Home | Media & Entertainment | classic (it holds the Downloaders row) | Navidrome, Jellyfin, Continue Watching, Downloaders, Metube, Downtify |
| Home | Network & DNS | grid (saved layout) | Tailscale, AdGuard Home, Speedtest Tracker |
| Home | Monitoring & Management | grid (saved layout) | Portainer, Beszel, Netdata |
| Home | Files & Photos | grid | Immich, Nextcloud, FileBrowser |
| Home | Calendar | grid (saved layout) | This Month, Coming Up |
| Stats | the charts | grid | Temperature, Jellyfin plays, Docker CPU, Docker memory |
| Stats | Preview | grid | Last Backup, Containers, Updates, Folder Sizes |
| Stats | Music Library | grid | Downtify, Recently Saved Songs |
| Stats | Library Totals | grid | Immich, Nextcloud, Jellyfin, Recently Added |
| Stats | Storage | grid | Main Pool, Backup Pool |
| Links | Entertainment, Online Shopping, Productivity | classic (links) | 3 links each |
| Customize | Customize, Terminal | none (fixed) | Control panel, Web terminal |

Every grid card has all 8 handles, Lock, Reset and a move handle; the cards of the Media group have the classic handle and the e, s and se zones (Downloaders: no resize zones, on purpose); links have e, s and se; the two Customize cards have nothing, on purpose.

## What is tested, and what is not

- **Every grid card (33):** move to a free place; all 8 handles; Reset after each; Lock (drag and corner pull while locked); arrow keys and Shift+arrows. Cancel per tab.
- **The classic cards of the Media group (6):** move (all 6); e, s and se (5 cards; Downloaders has none); double click on an edge (automatic size) and then a pull; arrow keys. The classic editor has no Lock or Reset for one card; Cancel puts everything back.
- **Links (9):** move and one resize each.
- **Customize:** no handles (expected).
- **Save, reload, Edit again, Undo:** once per tab with changes in several groups (Home: two grid groups, Calendar and a classic card; Stats: a chart and a tile; Links: a link).
- **900 and 390 px:** no sideways scroll, no cut text, cards stacked, Edit not offered on the phone; at 900 px Edit mode opens.
- **Not tested:** the 8 handles on links and on classic cards (they only have e, s and se); dragging a card into another group (cards stay in their group in the grid editor); the Layout window; colors and the pencil windows (other runs).

## Round 1

Live page as it was at the start (no fix deployed). Results as the script recorded them; the causes are below.

#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| tailscale-card | PASS | FAIL: nw (cut text) | PASS | PASS | PASS | — |
| adguard-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| speedtest-card | PASS | FAIL: s (no change) | PASS | PASS | PASS | — |
| portainer-card | PASS | FAIL: nw (no change) | PASS | PASS | PASS | — |
| beszel-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| netdata-card | PASS | FAIL: s (no change), w (no change) | PASS | PASS | PASS | — |
| immich-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | FAIL | — |
| nextcloud-card | PASS | FAIL: ne (no change) | FAIL (8 of 10) | PASS | FAIL | — |
| filebrowser-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | FAIL (10 of 10) | PASS | FAIL | — |
| cal-month | FAIL: went to (0, 0), dropped at (0, 3) | FAIL: w (no change) | PASS | PASS | PASS | — |
| cal-agenda | FAIL: went to (12, 0), dropped at (12, 3) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| navidrome-card | FAIL: see log | FAIL: s (see log) | FAIL (3 of 3) | PASS | PASS | — |
| jellyfin-card | FAIL: see log | FAIL: s (see log) | FAIL (3 of 3) | PASS | PASS | — |
| watching-card | FAIL: see log | FAIL: e (no change), se (see log) | FAIL (3 of 3) | PASS | PASS | — |
| metube-card | PASS | FAIL: s (see log) | FAIL (3 of 3) | PASS | PASS | — |
| downtify-card | FAIL: see log | FAIL: s (see log) | FAIL (3 of 3) | PASS | PASS | — |
| downloaders-card | FAIL: see log | — | — | — | — | — |

#### Stats

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| gc-temp | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-plays | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-cpu | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-mem | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-lastbackup | PASS | FAIL: e (no change), w (cut text), nw (cut text) | FAIL (7 of 10) | PASS | PASS | — |
| stat-containers | PASS | PASS (n, ne, e, se, s, sw, w, nw) | FAIL (10 of 10) | PASS | PASS | — |
| stat-updates | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-folders | PASS | FAIL: ne (cut text), e (cut text), se (cut text) | PASS | PASS | PASS | — |
| stat-music | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-songs | PASS | FAIL: ne (cut text), e (cut text), s (no change) | PASS | PASS | PASS | — |
| stat-immich | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-nextcloud | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-jellyfin | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-added | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-mainpool | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-backuppool | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |

#### Links

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| YouTubeyoutube.com | PASS | FAIL: e (no change) | — | — | — | — |
| Twitchtwitch.tv | PASS | FAIL: e (no change) | — | — | — | — |
| Spotifyspotify.com | FAIL: see log | FAIL: e (no change) | — | — | — | — |
| Amazonamazon.com | PASS | FAIL: e (no change) | — | — | — | — |
| Neweggnewegg.com | PASS | FAIL: e (no change) | — | — | — | — |
| eBayebay.com | FAIL: see log | FAIL: e (no change) | — | — | — | — |
| GitHubgithub.com | PASS | FAIL: e (no change) | — | — | — | — |
| Gmailmail.google.com | PASS | FAIL: e (no change) | — | — | — | — |
| Outlookoutlook.offic | FAIL: see log | FAIL: e (no change) | — | — | — | — |

#### Customize

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| fixed | — | — | — | — | — | cards no handles: PASS |

**Save, reload, Edit again, Undo:**

| Tab | Saved page vs editor | Edit again | Undo |
| --- | --- | --- | --- |
| Home | FAIL as measured (8 px) | FAIL as measured (8 px), Save disabled | PASS |
| Stats | FAIL as measured (8 px) | FAIL as measured (8 px), Save disabled | PASS |
| Links | not run: the link pull did nothing, so Save stayed disabled | — | — |

**Cancel:** Home FAIL as measured, Stats PASS.

**900 and 390 px:**

| Width | Tab | Sideways scroll | Cut text | Stacked | Edit offered |
| --- | --- | --- | --- | --- | --- |
| 900 | Home | no | **Tailscale, Speedtest Tracker** | no (the saved grid applies from 701 px) | yes; the grid editor opens, no overlap |
| 900 | Stats | no | none | no | yes |
| 900 | Links | no | none | — | yes |
| 390 | Home, Stats, Links | no | none | yes | no (correct) |

### Causes

**Real bugs:**

- **R1. A card of a group with a saved layout does not follow a drag or a resize.** The saved rules (which must also work without the script) give every card of the group `top: -4px`, `width: auto` and `height: auto`, all `!important`. The rules of the grid editor take over for cards at rest, but not for a card that is being dragged or resized, so that card stays at the top of the group and keeps its size. GridStack then reads the card at row 0 (This Month and Coming Up went to row 0; Beszel too, which the round-1 move check wrongly passed, see below) or does not change its size (Portainer nw, Netdata w, Calendar w).
- **R2. The bottom edge of a group covered the bottom handle of its last card** (Speedtest s, Netdata s, Recently Saved Songs s). This came from the fix of run 26 that put all edges of a group above the grid handles; only the right edge needs that.
- **R3. A card made narrower can cut its text.** The smallest height of a card is measured once, at its width when Edit mode opens; a narrower card wraps its text onto more lines and needs more (Tailscale nw, Last Backup w and nw, Folder Sizes ne/e/se also sideways, Recently Saved Songs ne/e).
- **R4. Classic editor: after a double click took a saved width back, pulling the height brought the saved width back** (Navidrome, Jellyfin, Metube and Downtify s). `showSize` removed the mark that switches the saved size off.

**Need your decision (not fixed):**

- **D1. Continue Watching has a width handle that does nothing.** A rule keeps it as wide as its row (it opens on a row of its own), so the e and se pulls only change its height, and the width of 160 px you saved is not used. Either the width handle goes, or Continue Watching may be narrower than its row (then other cards can sit beside it). This is a design choice.
- **D2. At 900 px the cards do not stack, and two cards cut their text.** The saved grid layout applies from 701 px (decision of edit-mode-61), so at 900 px Network & DNS is a narrow group of fixed-height cards and Tailscale and Speedtest Tracker cut their text. Stacking at 900 px means a new limit for the saved layouts (and for the grid editor), and it changes how a saved layout looks on a tablet; letting rows grow to their content changes the saved rules. Both are design choices.

**Mistakes of my test script (re-tested in round 2):**

- The move check only checked that the card landed where the drop marker showed, not where it was dropped; Beszel passed although it went to the top (R1).
- The resize check pulled "outward" into an occupied place (Nextcloud ne pulled up into Immich; GridStack cannot push a card upwards, so nothing changes, which is right), and some later "Reset" lines failed only because an earlier step had moved a neighbour.
- The arrow-key check expected a full-width card to move sideways (Immich, Nextcloud, FileBrowser).
- The Cancel check compared with the layout after the tests, not at the start.
- The classic move dragged to a place off the screen (tall player cards) or to the place the card already had (the last card of a group).
- The links were pulled wider although a link already fills its group.
- The Save check measured the list items, whose box includes the gap around a card in the editor but not on the saved page; the visible cards are what counts.
- The "Lock" column of the classic cards shows PASS, but the classic editor has no Lock or Reset for one card; from round 2 it says *not offered*.

### Round 1 fixes

1. **R1** (`edit_grid.js`, `custom.css`): while a card is dragged or resized, its inline position and size are copied into variables (`--hl-d-top` and the others) by a small observer, and one rule of the grid editor puts them first, over the saved rules. The saved rules and the saved format are not changed.
2. **R2** (`custom.css`): only the right edge and the bottom-right corner of a group are above the grid handles.
3. **R3** (`edit_grid.js`, `gridFitSoon`): after a resize (by mouse, Shift+arrows or Same size), once the animation is over, a card whose content does not fit any more is made as large as its content, in height and in width.
4. **R4** (`08_edit_mode.js`): a size taken back with a double click keeps its saved size switched off while the item is pulled again, so only the pulled side changes.

**Tests added** (each fails without its fix and passes with it, checked by building without the fixes):

- `test_grid`: `test_a_card_of_a_saved_layout_follows_the_pointer_when_it_is_dragged_or_resized` (R1), `test_the_bottom_handle_of_every_card_is_on_top` (R2; cards shorter than 80 px are left out, because their own move handle covers their bottom edge and no card of the dashboard is that short), `test_a_card_made_narrow_grows_so_its_text_is_not_cut` (R3, AdGuard Home and the Jellyfin plays chart).
- `test_edit_mode`: `test_a_saved_width_taken_back_with_a_double_click_stays_off_when_the_height_is_pulled` (R4).

**A first version of the R1 fix was wrong:** it copied the inline style with a `MutationObserver`, which runs a moment later. GridStack reads the place of a dragged card back at once, so it saw the previous step, and the last step of a drag was lost (`test_dragging_a_tall_card_down_does_not_scroll_the_page_away`: 160 px instead of 200 px). The unit tests caught it. The fix now copies the values right after GridStack's own steps (`_dragFollow` and `_applyChange`) set them, in the same way as the zoom fix of run 26.

### Round 1 checks

| Check | Result |
| --- | --- |
| `bash tools/build.sh --check` | passed: all 7 built files match `src/` |
| `ruff check installer/homelab-setup scripts/homelab-repocheck scripts/homelab-panel scripts/homelab-alerts scripts/homelab-rename tests` | passed |
| `python3 scripts/homelab-repocheck .` | passed: 0 problems, 1 warning (shellcheck is not installed) |
| `cd tests && python3 -m unittest test_grid test_arrange test_edit_mode` | **297 tests, OK** |

The 11 other unit tests that fail on this server (no root, no Node.js, installer tests that cannot find the folder) were not run; they are not part of this work.

### Round 1 deploy

The new `custom.js` (the repo build plus the one blank line that was already there) and the new "homelab tabs" block of `custom.css`, spliced into the live file; your saved sizes and grid blocks are unchanged. The page loads and the grid editor opens (4 lists, 11 cards). Commit `0dc8ec3`.

## Round 2

Everything again (the fixes touched the grid and the classic editor), with the corrected checks. The Home grid cards stopped after Tailscale: the Reset button of AdGuard Home stayed "not stable" for 5 s (see below), so the other Home grid cards were not tested in this round.

#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| tailscale-card | PASS | FAIL: w (see log), nw (see log) | PASS | PASS | PASS | — |
| navidrome-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| jellyfin-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| watching-card | PASS | FAIL: e (no change), se (see log) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| metube-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downtify-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downloaders-card | FAIL: see log | — | — | — | — | — |

#### Stats

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| gc-temp | FAIL: went to (0, 71), dropped at (0, 95) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-plays | FAIL: went to (3, 71), dropped at (0, 95) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-cpu | FAIL: went to (0, 52), dropped at (0, 53) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-mem | FAIL: went to (12, 52), dropped at (12, 53) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-lastbackup | FAIL: went to (0, 2), dropped at (0, 3) | FAIL: ne (see log), e (see log), w (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-containers | FAIL: went to (6, 2), dropped at (6, 3) | FAIL: ne (see log), sw (see log), w (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-updates | FAIL: went to (12, 2), dropped at (12, 3) | FAIL: ne (see log), sw (see log), w (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-folders | FAIL: went to (18, 2), dropped at (18, 3) | FAIL: ne (see log), e (see log), se (see log), sw (cut text), w (cut text), nw (cut text) | PASS | PASS | PASS | — |
| stat-music | FAIL: went to (0, 2), dropped at (0, 3) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-songs | FAIL: went to (12, 2), dropped at (12, 3) | FAIL: ne (see log), e (see log), w (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-immich | FAIL: went to (0, 66), dropped at (0, 79) | FAIL: e (no change) | PASS | PASS | PASS | — |
| stat-nextcloud | FAIL: went to (2, 66), dropped at (0, 79) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-jellyfin | FAIL: went to (0, 28), dropped at (0, 29) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-added | FAIL: went to (12, 28), dropped at (12, 29) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-mainpool | FAIL: went to (0, 2), dropped at (0, 3) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-backuppool | FAIL: went to (12, 2), dropped at (12, 3) | FAIL: se (see log) | PASS | PASS | PASS | — |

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

#### Customize

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| fixed | — | — | — | — | — | cards no handles: PASS |

**Save, reload, Edit again, Undo:**

| Tab | Saved page vs editor | Edit again | Undo |
| --- | --- | --- | --- |
| Home | FAIL as measured: only the two hidden cards (Continue Watching and Downloaders are 0 × 0 here) | FAIL as measured, same cards; Save disabled | PASS |
| Stats | FAIL as measured: the charts were measured against the page, which scrolls | PASS (at most 3 px), Save disabled | PASS |
| Links | PASS (at most 3 px) | PASS (0 px), Save disabled | PASS |

**Cancel:** Stats PASS; Home not reached (the Home grid test stopped).

**900 and 390 px:** the same as round 1 (D2).

### Causes

**Real bugs:**

- **R3b. The fit to the content grew a card on the wrong side.** After the left or top edge was pulled in, the card grew back to the right or downwards, so the edge that was not touched moved (Containers, Updates w/nw/sw), and a card at the right edge of its group could not grow at all and kept cut text (Folder Sizes w/nw/sw). Now it grows on the side that was pulled.
- **R5. Downloaders cannot be moved.** Its handle is there but hidden: the rule that hides what Homepage puts in the Downloaders row (`#downloaders-card > :not(#hl-downloaders)`) also hides the handle of Edit mode, as it did for Continue Watching in run 26.

**Still for your decision:** D1 (Continue Watching e and se), D2 (900 px).

**Mistakes of my test script:**

- With the fit to the content (R3), a card pulled in can keep its width (Folder Sizes cannot be narrower than its table) and can get taller; the check expected exactly "smaller in the pulled direction and nothing else". From round 3: a pull out must grow that side; a pull in must not grow it; the other side may grow to fit; the edge opposite the pulled one stays.
- The move check of round 2 asked for the exact cell; a drop lands within one row of 5 px of the pointer (the marker and the card always agreed). From round 3 a card must land where the marker shows and within one cell of the drop point. For cards with no free place inside their group, the script dragged below the end of the group, where GridStack stops the card at the end of the grid; from round 3 it moves them inside the group.
- The Reset button was clicked while the card was still growing (the fit runs 350 ms after the pull); the script now waits.
- The Save check included hidden cards and measured the charts against the scrolling page; from round 3 hidden cards are left out and the charts are measured from the tab bar.

### Round 2 fixes

1. **R3b** (`edit_grid.js`): the size of a card before a pull is kept, and the fit grows the card on the side that was pulled, keeping the other edge.
2. **R5** (`custom.css`): the rule of the Downloaders row leaves the handles of Edit mode visible (as for Continue Watching).

**Tests added:** `test_grid`: `test_a_card_pulled_narrow_from_its_left_edge_keeps_its_right_edge_and_its_text` (R3b, the Jellyfin plays chart; it fails without the fix with 6 px cut); `test_edit_mode`: `test_the_downloaders_row_and_continue_watching_show_their_move_handle` (R5; it fails without the fix).

### Round 2 checks and deploy

| Check | Result |
| --- | --- |
| `bash tools/build.sh --check` | passed |
| `ruff check …` (the files of the task) | passed |
| `python3 scripts/homelab-repocheck .` | passed: 0 problems, 1 warning (shellcheck) |
| `cd tests && python3 -m unittest test_grid test_arrange test_edit_mode` | **299 tests, OK** |

Deployed in the same way as round 1 (the new `custom.js` and the "homelab tabs" block); the page loads and the grid editor opens. Commit below.

## Round 3

Everything again, after the round 2 fixes (commit `c22dbd9`).

#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| tailscale-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| adguard-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | FAIL | — |
| speedtest-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| portainer-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| beszel-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| netdata-card | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| immich-card | FAIL: went to (0, 14), dropped at (0, 25) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| nextcloud-card | FAIL: went to (0, 39), dropped at (0, 50) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | FAIL | — |
| filebrowser-card | FAIL: went to (0, 50), dropped at (0, 50) | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| cal-month | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| cal-agenda | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| navidrome-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| jellyfin-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| watching-card | PASS | FAIL: e (no change), se (see log) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| metube-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downtify-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downloaders-card | PASS | — | — | — | — | — |

#### Stats

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| gc-temp | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-plays | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-cpu | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-mem | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-lastbackup | FAIL: went to (16, 0), dropped at (18, 0) | FAIL: ne (cut text), nw (cut text) | PASS | PASS | PASS | — |
| stat-containers | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-updates | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-folders | FAIL: went to (2, 0), dropped at (0, 0) | FAIL: ne (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-music | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-songs | PASS | FAIL: ne (see log), nw (see log) | PASS | PASS | PASS | — |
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

#### Customize

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| fixed | — | — | — | — | — | cards no handles: PASS |

**Save, reload, Edit again, Undo:**

| Tab | Saved page vs editor | Edit again | Undo |
| --- | --- | --- | --- |
| Home | FAIL as measured: only the two hidden cards again (my filter looked at the list item, not at the card) | the same, Save disabled | PASS |
| Stats | FAIL as measured: the charts are 45 px off sideways because the tab bar, used as the reference, moves sideways in Edit mode (the Edit button joins it) | the same | PASS |
| Links | PASS | PASS, Save disabled | PASS |

**Cancel:** Home PASS, Stats PASS. Every group of Home and Stats was back to its start after the Resets.

**900 and 390 px:** the same as before (D2).

### Causes

**Real bug:**

- **R3c. The fit stopped at the top (or left) of the group.** After a pull on the top edge, the card grows back upwards to fit its content; when it reached the top of the group it stopped there, even if the content needed more, so Last Backup still cut its text after a pull on its ne or nw corner. Now it grows on the other side for the rest. Folder Sizes and Recently Saved Songs show the same case the right way round (they grew downwards because the top was reached); the check counted the bottom moving as a FAIL.

**Still for your decision:** D1 (Continue Watching e and se), D2 (900 px).

**Mistakes of my test script:**

- For cards with no free place inside their group, the script moves them onto other cards; GridStack then decides where they go (the marker and the card always agreed). From round 4 the exact place is only checked when the target is free.
- FileBrowser had no target at all (it is the last card and full width); it now moves up.
- Shift+arrow on AdGuard Home and Nextcloud: the width stayed because the content needs it (nothing cut), which is right.
- The opposite edge may move when the card had to grow past the edge of the group (Folder Sizes, Recently Saved Songs).
- The Save check: hidden cards are now left out by the size of the card, and the charts are measured from the left of the page and from the top of the tab bar.

### Round 3 fix

1. **R3c** (`edit_grid.js`): the fit grows on the pulled side first and, at the edge of the group, on the other side for what is left.

**Test added:** `test_grid`: `test_a_card_at_the_top_pulled_in_from_its_top_left_corner_still_shows_all_its_text` (it fails without the fix with 39 px cut).

### Round 3 checks and deploy

| Check | Result |
| --- | --- |
| `bash tools/build.sh --check` | passed |
| `ruff check …` (the files of the task) | passed |
| `python3 scripts/homelab-repocheck .` | passed: 0 problems, 1 warning (shellcheck) |
| `cd tests && python3 -m unittest test_grid test_arrange test_edit_mode` | 300 tests: all pass but `test_a_phone_keeps_the_stacked_layout_and_the_grid_waits_for_a_wider_window` (an error) |

That test reads the list of Files & Photos 300 ms after the page is loaded; when the page is slower to draw, the list is not there yet. Run on its own it passed 4 times out of 5 on this commit, and 6 out of 6 on the commit before this run. It also failed once in the full suite of run 26, before any change of this run. The error is in the test's timing, not in the dashboard, and the rules of this run do not let me change the test; see the Result.

Deployed in the same way (only `custom.js` changed); the page loads and the grid editor opens.

## Round 4

Everything again, after the round 3 fix (commit `bdc89cc`).

#### Home

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| tailscale-card | PASS | FAIL: nw (see log) | PASS | PASS | PASS | — |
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
| navidrome-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| jellyfin-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| watching-card | PASS | FAIL: e (no change), se (see log) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| metube-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downtify-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downloaders-card | PASS | — | — | — | — | — |

#### Stats

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| gc-temp | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-plays | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-cpu | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| gc-docker-mem | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-lastbackup | PASS | FAIL: ne (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-containers | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-updates | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-folders | PASS | FAIL: ne (see log), nw (see log) | PASS | PASS | PASS | — |
| stat-music | PASS | PASS (n, ne, e, se, s, sw, w, nw) | PASS | PASS | PASS | — |
| stat-songs | PASS | FAIL: ne (see log), nw (see log) | PASS | PASS | PASS | — |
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

#### Customize

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| fixed | — | — | — | — | — | cards no handles: PASS |

**Save, reload, Edit again, Undo:**

| Tab | Saved page vs editor | Edit again | Undo |
| --- | --- | --- | --- |
| Home | PASS (at most 1 px) | PASS (at most 1 px), Save disabled | PASS |
| Stats | FAIL as measured: the moved Downtify tile 4 px | PASS (at most 3 px), Save disabled | PASS |
| Links | PASS (at most 3 px) | PASS (0 px), Save disabled | PASS |

**Cancel:** Home PASS, Stats PASS; every group back after the Resets.

**900 and 390 px:** the same as before (D2).

### Causes

No new bug of the dashboard.

- **The six corner pulls (Tailscale nw; Last Backup, Folder Sizes and Recently Saved Songs ne and nw):** a pull on a top corner inwards makes the card narrower and lower at the same time. The narrower card needs more height for its text, so the fit of R3 makes it taller instead (for example Last Backup 34 → 38 rows, Tailscale 28 → 29), with nothing cut and the right edges kept. That is the behaviour that was asked for ("never smaller than its content"); the check expected the height not to grow. From round 5 the check allows the height to grow in a pull that also made the card narrower, as long as nothing is cut. This changes my test script only, because the behaviour was changed on purpose by R3.
- **Save on Stats, 4 px:** measured again with time to settle (`mm`), the moved tile is at 68 px in the editor, on the saved page and in Edit mode again: 0 px. In round 4 the script measured the editor 400 ms after the arrow key, during the slide of 0.3 s with its easing, and read 64 px. From round 5 it waits a second before measuring.

**Still for your decision:** D1 (Continue Watching e and se), D2 (900 px). No code was changed in round 4.

## Round 5 (the last round: everything once more)

No code change since round 4 (commit `bdc89cc`); the check of a pull on a top corner allows the height to grow when the same pull made the card narrower (see round 4), and the Save check waits a second.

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
| navidrome-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| jellyfin-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| watching-card | PASS | FAIL: e (no change), se (see log) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| metube-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downtify-card | PASS | PASS (e, s, se) | not offered | not offered | PASS | double click, then pull the bottom: PASS |
| downloaders-card | PASS | — | — | — | — | — |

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
| stat-folders | PASS | FAIL: ne (see log), nw (see log) | PASS | PASS | PASS | — |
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

#### Customize

| Card | Move | Resize (handles) | Reset | Lock | Arrow keys | Other |
| --- | --- | --- | --- | --- | --- | --- |
| fixed | — | — | — | — | — | cards no handles: PASS |

**Result of the card checks:** 622 checks, **618 PASS**, 4 FAIL (below).

**Save, reload, Edit again, Undo:**

| Tab | Saved page vs editor | Edit again | Undo |
| --- | --- | --- | --- |
| Home | PASS (at most 1 px); `window.GridStack` undefined | PASS (at most 1 px), Save disabled | PASS: files the same as the backup |
| Stats | PASS (at most 3 px) | PASS (at most 3 px), Save disabled | PASS |
| Links | PASS (at most 3 px) | PASS (0 px), Save disabled | PASS |

**Cancel:** Home PASS, Stats PASS. Every group of Home and Stats was back to its start after the Resets.

**900 and 390 px:**

| Width | Tab | Sideways scroll | Cut text | Stacked | Edit offered |
| --- | --- | --- | --- | --- | --- |
| 900 | Home | no | Tailscale, Speedtest Tracker (D2) | no (D2) | yes; grid editor opens, no overlap |
| 900 | Stats | no | none | no (D2) | yes |
| 900 | Links | no | none | — | yes |
| 390 | Home, Stats, Links | no | none | yes | no (right) |

### Still failing after round 5

- **Folder Sizes, ne and nw pulled in** (2 checks). The card keeps its width (its table needs 6 columns) but ends up taller (34 → 41 rows), although nothing is cut. Cause: the fit measures the height the content needs while the card is still at the narrower width of the pull, and then puts the width back to what the table needs; at that width the card would need less height. A fix would measure the height again after the width is set. It was found in the last round; under the rules (5 rounds) it is not fixed in this run.
- **Continue Watching, e and se** (2 checks): D1, your decision.
- **900 px:** D2, your decision.
- **Unit test:** `test_a_phone_keeps_the_stacked_layout_and_the_grid_waits_for_a_wider_window` errors now and then (timing of the test); see round 3.
