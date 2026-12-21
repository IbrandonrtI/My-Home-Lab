# Edit mode live test, run 26 (rows of 5 pixels, edit-mode-67)

## Result

- **Rounds:** 7 on the live page. Rounds 1 to 3 tested section AL (rows of 5 px); rounds 4 and 5 your first two requests; rounds 6 and 7 your report about groups, Continue Watching and the classic editor button.
- **Everything passes on the live page** (round 7, and round 6 for the steps that did not change): AN1 to AN5, AM1 to AM4, AL1 to AL4, AK1, AK3 to AK6. The build check, ruff and the repo check pass. The grid, Edit-mode and arrange tests: 298, all pass except one timing flake that passes on its own.
- **Fixed in this run:**
  1. **AK6:** a saved chart layout moved the charts 5 px down when Edit mode opened again.
  2. **Cards jumping when resized on a zoomed page** (classic editor and grid editor).
  3. **New *Same size* button** on every group the grid editor holds.
  4. **Groups:** Edit mode keeps the groups where the normal page has them (it fell back to the default rows on a wide window); resizing one group changes only that group; a wider group pushes the next one to the next row; all groups are saved together so the page looks the same after Save.
  5. **The edge of a group was covered** by the left handle of the first card of the group beside it, so pulling it pulled that card.
  6. **Continue Watching** shows its handle, pencil and resize zones in Edit mode.
  7. **The *Classic editor* button is removed**; a browser that had chosen it opens the grid editor.
- **Your decisions applied:** AL1 allows 5 px (a card is never shorter than its content); one Same size button, tallest height, Save or Cancel; fix the group editor rather than move groups onto the grid; remove the button.
- **Still not perfect:** on a wide window the normal page has a gap of about 18 px between columns of groups that Edit mode has not, so groups further right sit 16 to 40 px further left in Edit mode (rows and widths are the same). A kept group width is saved as a whole share of the row, so the other groups can change by up to 1 % when one is resized (4 to 5 px seen).
- **Still failing:** 11 unit tests outside this work, the same as before this run (5 need root, 4 installer tests cannot find the repository folder, 1 needs Node.js, 1 out-of-date test).
- **Not covered by Same size:** groups in the classic editor (Media & Entertainment, the Links tab).
- **Files changed in the repo:** `src/homepage-custom/08_edit_mode.js`, `src/homepage-custom/edit_grid.js`, `src/homepage-custom/edit_layout.js`, `homepage-config/custom.js` (built), `homepage-config/custom.css` ("homelab tabs" block), `tests/test_grid.py`, `tests/test_edit_mode.py`, `dev/edit-mode-live-test.md` (AL1 limit, sections AM and AN), `dev/decisions.md`, `dev/reports/edit-mode-report-26.md`.
- **Live files changed:** `~/homepage-config/custom.js` and the "homelab tabs" block of `~/homepage-config/custom.css`; both match the repo (`custom.js` plus the one blank line that was already there). Backup from before the first deploy: `~/edit-test-backup-26/`. No Save is left on the live page.
- **Also seen:** every script in the repo is stored without the executable bit (mode 100644, from the "Add files via upload" commits); I kept 644 so the commits hold only the fixes. `npx markdownlint-cli2` could not run (Node.js is not installed); I checked the Markdown files I changed by script instead.
- No password or key was printed, no sudo was used and no drive was touched.

## Before round 1

- An earlier attempt at this run (started 19:44) was cut off after an AL4 Save and never pressed Undo. The live `custom.css` still held a `grid:Files & Photos|r5;…` block. `~/edit-test-backup-26/` had been taken before that Save.
- I pressed Undo once in the panel ("Undo: Dashboard arranged"). After that all six files (`services.yaml`, `settings.yaml`, `bookmarks.yaml`, `custom.css`, `custom.js`, `widgets.yaml`) were the same as `~/edit-test-backup-26/`. That backup is the live state before any deploy from this run.
- The screenshots of the cut-off attempt were moved to `~/Downloads/edit-mode-shots-26/aborted-attempt/`.
- `curl` on port 8300 for `gridstack.js`: 200. `grep -c hl-gridon` on the live `custom.css`: 28. The installed panel (`/usr/local/sbin/homelab-panel`) is the same as `scripts/homelab-panel` in the repo. The live `custom.js` differs from the repo build only by one blank line.

## Round 1

Repo commit `e0d7413`. Steps: AL1 to AL4, plus AK1, AK3, AK4, AK5 and AK6.

Measuring note: in Edit mode every group gets an *Edit group / + Add card* row of about 30 px above it, so on the Home tab a card's page position drops by 30 px per group above it (Media 30 px, the three middle groups 60 px, Calendar 87 px). This is the same in the classic editor (run 25). So, as in run 25, cards are also compared inside their own list, and the grid editor is compared with the classic editor.

| Step | Result | Short reason |
| --- | --- | --- |
| AL1 | **FAIL** | Columns are fine (third card 0.8 to 4.8 px), but Nextcloud is 4.4 px taller in the editor (limit 3 px). |
| AL2 | **FAIL** (as measured; not a bug) | Taller by exactly 50 px. ArrowDown measured 26.8 px; the card's list item moves exactly 30 px, but the card under the mouse pointer lifts 2 px (hover) and the first reading was taken during the 0.3 s slide. |
| AL3 | **PASS** | Charts move at most 4.3 px. Temperature +60 px exactly; its plot and lines fill it. |
| AL4 | **PASS** | Saved layout matches the editor (0 px inside the list), mark starts with `r5;`, Edit again: nothing moved, Save disabled. Undo: files same as backup. |
| AK1 | **PASS** | Grid opens on its own; Media stays classic. Inside the lists at most 9 px (FileBrowser); grid vs classic editor at most 4.8 px. |
| AK3 | **PASS** | Resize, drag, Lock and Reset work, no overlap. |
| AK4 | **PASS** | Charts move at most 4.3 px; tools inside each chart; no classic leftovers. |
| AK5 | **PASS** | Resize and move with no overlap; charts draw fully; pencil opens the color window. |
| AK6 | **FAIL** | With a saved chart layout, opening Edit mode moves all four charts down 5 px (row 0 → row 1). |

### AL1: FAIL (one card height)

Rectangles (left, top, width, height), page coordinates:

| Card | Normal | Grid editor | gs (x, y, w, h) |
| --- | --- | --- | --- |
| Media / Navidrome | (70, 289, 644, 673) | (70, 319, 644, 673) | classic |
| Media / Jellyfin | (726, 289, 644, 673) | (726, 319, 644, 673) | classic |
| Media / Metube | (70, 1362, 644, 65) | (70, 1392, 644, 65) | classic |
| Media / Downtify | (726, 1362, 644, 65) | (726, 1392, 644, 65) | classic |
| Network / Tailscale | (70, 1484, 428, 117) | (70, 1544, 428, 117) | 0, 0, 24, 25 |
| Network / AdGuard Home | (70, 1609, 428, 117) | (70, 1669, 428, 117) | 0, 25, 24, 25 |
| Network / Speedtest Tracker | (70, 1734, 428, 117) | (70, 1794, 428, 117) | 0, 50, 24, 25 |
| Monitoring / Portainer | (506, 1484, 428, 117) | (506, 1544, 428, 117) | 0, 0, 24, 25 |
| Monitoring / Beszel | (506, 1609, 428, 117) | (506, 1669, 428, 117) | 0, 25, 24, 25 |
| Monitoring / Netdata | (506, 1734, 428, 117) | (506, 1794, 428, 117) | 0, 50, 24, 25 |
| Files / Immich | (942, 1484, 428, 117) | (942, 1544, 428, 117) | 0, 0, 24, 25 |
| Files / Nextcloud | (942, 1609, 428, 133) | (942, 1669, 428, 137) | 0, 25, 24, 29 |
| Files / FileBrowser | (942, 1750, 428, 117) | (942, 1814, 428, 117) | 0, 54, 24, 25 |
| Calendar / This Month | (70, 1924, 646, 319) | (70, 2011, 646, 322) | 0, 0, 12, 66 |
| Calendar / Coming Up | (724, 1924, 646, 319) | (724, 2011, 646, 317) | 12, 0, 12, 65 |

Continue Watching and Downloaders are hidden (0 × 0) in both views. No overlap.

Third card minus first card, per column:

| Column | Normal | Editor | Difference |
| --- | --- | --- | --- |
| Network (Tailscale → Speedtest) | 249.2 | 250.0 | 0.8 |
| Monitoring (Portainer → Netdata) | 249.2 | 250.0 | 0.8 |
| Files (Immich → FileBrowser) | 265.2 | 270.0 | 4.8 |
| Calendar (one card per column) | n/a | n/a | n/a |

Heights, normal → editor: the 117 px cards 116.6 → 117 (+0.4), **Nextcloud 132.6 → 137 (+4.4)**, This Month 319.3 → 322 (+2.7), Coming Up 319.3 → 317 (−2.3), Media cards 0.

Inside the lists (`ak1b`): grid vs normal at most 9 px (FileBrowser, which sits below Nextcloud); grid vs classic editor, page coordinates, at most 4.8 px.

**Cause:** `gridMeasure` in `src/homepage-custom/edit_grid.js` sets the smallest height of a card with `Math.ceil` over rows of 5 px, so a card can be up to 5 px taller than its content. Nextcloud needs 140.6 px with its padding = 28.1 rows, which becomes 29 rows = 137 px.

Screenshots: `r1-al1-a-normal-top`, `r1-al1-b-edit-top`, `r1-al1-c-edit-files`, `r1-al1-d-edit-calendar`.

### AL2: FAIL as measured (the editor moves 30 px)

- Immich bottom edge pulled by 50 px: 117 → 167 px (+50 px exactly), gs h 25 → 35. Nextcloud and FileBrowser were pushed down 50 px, no overlap, the bar said *Unsaved changes*.
- ArrowDown on the handle: gs y 0 → 6 (6 rows of 5 px). The step measured the card at 1544.4 → 1571.2, **26.8 px**. Nextcloud and FileBrowser moved the same, no overlap, focus stayed on the handle.
- Diagnostic (`al2p`, `al2d`): the list item's `top` goes 0 → 30 px over the 0.3 s animation and stays at 30 px. About a second later the card inside it rises 2 px. That is the theme's hover lift (`.service-card:hover { transform: translateY(-2px) }`): the mouse was left at Immich's bottom edge after the resize, and the card slid under it. The container did not scroll.
- **Cause:** a measuring problem, not the editor. For the next round the step moves the mouse off the cards before it presses the key (as someone using the keyboard would), and waits for the slide to finish.
- Cancel: the cards went back (positions after Cancel are the normal view).

Screenshots: `r1-al2-a-taller`, `r1-al2-b-arrow-down`.

### AL3: PASS

| Chart | Normal | Editor | Editor, Temperature +60 |
| --- | --- | --- | --- |
| Temperature | (70, 249, 644, 237) | (70, 249, 646, 237) | (70, 249, 646, 297) |
| Jellyfin plays | (726, 249, 644, 237) | (724, 249, 646, 237) | (724, 249, 646, 237) |
| Docker CPU | (70, 498, 644, 213) | (70, 499, 646, 217) | (70, 554, 646, 217) |
| Docker memory | (726, 498, 644, 213) | (724, 499, 646, 217) | (724, 499, 646, 217) |

- Largest move when Edit mode opens: 4.3 px.
- Temperature: 237 → 297 px (+60 exactly), gs h 49 → 61. Docker CPU was pushed below it; no overlap.
- Temperature's plot grew 120 → 180 px; the SVG fills the plot (100 % × 100 %) and the lines span 100 % of its width. The other charts are unchanged.

Screenshots: `r1-al3-a-normal`, `r1-al3-b-edit`, `r1-al3-c-temp-taller`.

### AL4: PASS

- Immich bottom edge +50: editor Immich (942, 1544, 428, 167), Nextcloud (942, 1719, 428, 137), FileBrowser (942, 1864, 428, 117).
- Save. Mark in `custom.css`: `grid:Files & Photos|r5;filebrowser-card:0,64,24,25,0;immich-card:0,0,24,35,0;nextcloud-card:0,35,24,29,0`. It starts with `r5;`. No other file changed.
- After reload, normal view: Immich (942, 1484, 428, 167), Nextcloud (942, 1659, 428, 137), FileBrowser (942, 1804, 428, 117). Same sizes, and every top is exactly 60 px higher, the same as the unchanged Tailscale (1544 → 1484), which is the Edit-mode row. Inside the list: 0 px. `window.GridStack` is undefined.
- Edit mode again: Immich gs (0, 0, 24, 35), the same as before Save; every card back at its editor position; Save disabled, no *Unsaved changes*.
- Undo (one press): all six files the same as the backup.

Screenshots: `r1-al4-a-before-save`, `r1-al4-b-normal-after-save`, `r1-al4-c-edit-again`, `r1-al4-d-after-undo`.

### AK1: PASS

- The grid editor opened on its own after the `hl-grid` choice was removed. Bar: *Layout · Classic editor · Save (disabled) · Cancel*. 4 grid lists with 11 cards.
- Rectangles as in AL1. The Media & Entertainment group stays with the classic editor: classic handle, pencil and 5 resize zones on each card, Downloaders with its handle only.
- Inside the lists the largest move is 9 px (FileBrowser, below the taller Nextcloud); grid vs classic editor at most 4.8 px. Run 25 had 19 px here.

### AK3: PASS

- Immich right edge −220: (942, 1544, 428, 117) → (942, 1544, 210, 117), gs w 24 → 12. Nothing else moved.
- Nextcloud dragged by its handle beside Immich: it is full width, so it went to the top (gs y 2) and Immich went below it (gs y 31). No overlap.
- FileBrowser locked: a drag at its handle place and a corner pull did not move it.
- Reset on Nextcloud: back to gs (0, 25, 24, 29). Immich, which was resized by hand, stays where it was pushed (gs y 81). No overlap. Cancel: all back.

### AK4: PASS

- Charts move at most 4.3 px when Edit mode opens (table in AL3).
- On every chart the handle (38 × 26, 8 px right of the middle), the pencil and Lock / Reset are inside the chart and do not cover its title.
- No classic leftovers: `hl-xgrip` 0, `hl-xedit` 0, `hl-rz` 0, `data-hl-size` 0.

### AK5: PASS

- Docker memory right edge −250: 646 → 374 px wide (gs w 12 → 7).
- Temperature bottom edge +120: 237 → 357 px; Docker CPU pushed below it.
- Docker CPU dragged to the right of the row: gs (12, 52), Docker memory pushed below it (gs y 97). No overlap.
- Drawing: every SVG fills its plot, lines span 100 %, nothing outside the card (Temperature scales 2.4× in height, Docker memory 0.29× in width).
- Pencil with unsaved changes: no dialog (the bar asks to save first, as in run 25). Pencil with nothing changed: the *Edit Jellyfin plays per day* window opened with the color choices; Cancel closed it.

### AK6: FAIL

- Temperature bottom edge +120, Save. Mark: `grid:@charts|r5;docker-cpu:0,73,12,45,0;docker-mem:12,50,12,45,0;plays:12,0,12,49,0;temp:0,0,12,73,0`: only numbers. No sizes block and no `graph:` mark in it (6 `graph:` strings elsewhere in the file, the same as the backup).
- After reload: the four charts match the editor exactly (0 px). `window.GridStack` is undefined.
- **Edit mode again: all four charts moved down 5 px** (gs y 0 → 1, 50 → 51, 73 → 74). Save stayed disabled, but the step says nothing may move.
- Undo (one press): files the same as the backup.
- **Cause:** in the saved chart rules each chart keeps a 4 px margin inside the grid box, while a saved group of cards cancels its 4 px padding with `top: -4px`. `gridMeasure` measures both kinds of saved list from the top of the box, so a saved chart reads 4 px down. With rows of 10 px that rounded to row 0; with rows of 5 px it rounds to row 1.

Console: only `undefined` errors (the same as in run 25) and a 401 / 412 from the panel login before the first Undo.

### Round 1 fixes

1. **AK6, the charts move 5 px when Edit mode opens on a saved layout.** In `gridMeasure` (`src/homepage-custom/edit_grid.js`), a saved chart box is now measured from 4 px (one gap) below its top, where the charts start. Saved card groups are measured as before. The saved format is unchanged.
2. **AL1, a card up to 5 px taller in the editor.** In `gridMeasure`, the smallest height of a card is now its content height rounded to the nearest row (`Math.round`) instead of always rounded up (`Math.ceil`). A card is then at most 2.5 px off its content height. Nextcloud: 132.6 px → 28 rows = 132 px instead of 137 px. **Taken back in round 3**: it goes against the edit-mode-67 decision that a card is never shorter than its content (see Round 3).
3. **AL2:** no code change; the step now moves the mouse off the cards before pressing the key and waits 1.5 s for the slide (see AL2 above).
4. **Test added:** `tests/test_grid.py`, `test_a_chart_resized_and_moved_on_the_grid_is_saved_and_shown_again_without_the_script` now also checks that the charts do not move when Edit mode is opened again on the saved layout (at most 1 px). Before, it only checked that Save is disabled, which is why this was not caught. No expected number or tolerance was changed.

### Round 1 checks

| Check | Result |
| --- | --- |
| `bash tools/build.sh`, then `bash tools/build.sh --check` | **passed**: all 7 built files match `src/` |
| `ruff check installer/homelab-setup scripts/homelab-repocheck scripts/homelab-panel scripts/homelab-alerts scripts/homelab-rename tests` | **passed** ("All checks passed!") |
| `python3 scripts/homelab-repocheck .` | **passed**: 0 problems, 1 warning (shellcheck is not installed) |
| `cd tests && python3 -m unittest discover -s .` | 702 tests in 1037 s: **2 failures, 12 errors**. Chromium and Playwright are available. Every one of the 14 also fails on the unchanged commit `e0d7413` (checked with my changes stashed). See below. |

The unit tests that fail, none of them in the grid editor or Edit mode:

- `test_backup_folders.BackupScript` (5 errors): `scripts/homelab-backup` stops with "Run as root: sudo homelab-backup", so these tests need root. Not run with sudo (not allowed).
- `test_immich_graphics` (4 errors): "The repository file stacks/immich.yaml is missing (looked in )": the installer's repository path is empty when these tests run. The file is there.
- `test_repo_consistency.PageScripts.test_the_browser_scripts_parse` (1 error): `node` is not installed (as in run 25).
- `test_reload_cloak_ships.test_refresh_adds_it_to_an_older_file` (1 failure): it takes `HEAD:homepage-config/custom.css` as an "older file" without the cloak. That is only true on the commit that adds the cloak, so the test is out of date. Not changed (the rules do not allow editing a test to make it pass).
- `test_stats_watching` (1 failure, 1 error): the test virtualenv had no PyYAML. With PyYAML these pass. I installed PyYAML into `~/edit-test/venv` for the next rounds.
- `test_arrange…test_renaming_a_group_of_links_carries_everything_in_it_over` (1 error): `FileExistsError` on a panel-history folder named after the current second. It passed when run again; it fails now and then.

Also seen: every script in the repo is stored without the executable bit (mode 100644, from the "Add files via upload" commits). `tools/build.sh` sets 755 on the five files it writes. I set them back to 644 so the commits hold only the fix; this is worth fixing on its own.

### Round 1 deploy

- Only `custom.js` changed. The live file was the same as the backup (the old repo build plus one blank line after the panel block), so I applied the repo diff to it with `patch`. The live file is now the new repo build plus that same blank line. `patch` left a `custom.js.orig` (the same as the backup); I removed it.
- Smoke check on the live page: the Edit button is there, Edit mode opens the grid (4 lists, 11 cards), no new console errors.

## Round 2

Repo commit `9b0ea0e` (branch `edit-mode-67-fixes`), deployed as in round 1. Steps: AL1, AL2 and AK6 (failed in round 1), and AL3, AL4, AK1, AK3, AK4 and AK5 (their code, `gridMeasure`, changed), plus the inside-list measure `ak1b`.

The first start of this round was stopped by me during AL1, before any Save: the Undo step of AL4 and AK6 compared the files with `~/edit-test-backup-26/`, which still has the old `custom.js`, so it would have kept pressing Undo. The script now compares with `~/edit-test/base-26/`, a copy of the live files taken after the deploy; `~/edit-test-backup-26/` stays as the backup from before the deploy.

| Step | Result | Short reason |
| --- | --- | --- |
| AL1 | **PASS** | Third card 0.8 px at most; heights 2.3 px at most. |
| AL2 | **PASS** | +50 px exactly; ArrowDown 30.0 px. |
| AL3 | **PASS** | Charts move 2 px at most; Temperature +60 px; its plot fills it. |
| AL4 | **PASS** | Saved view matches the editor (0 px); `r5;` mark; Edit again: nothing moved, Save disabled; Undo: files the same. |
| AK1 | **PASS** | 5 px at most inside the lists; 8 px at most against the classic editor (Calendar). |
| AK3 | **PASS** | As in round 1; no overlap. |
| AK4 | **PASS** | Charts move 2 px at most; tools inside; no classic leftovers. |
| AK5 | **PASS** | As in round 1; no overlap; charts draw fully; pencil works. |
| AK6 | **PASS** | Edit mode again on the saved layout: 0 px, Save disabled. |

### AL1: PASS

Normal view as in round 1. Grid editor:

| Card | Grid editor | gs (x, y, w, h) | Height normal → editor |
| --- | --- | --- | --- |
| Network / Tailscale | (70, 1544, 428, 117) | 0, 0, 24, 25 | 116.6 → 117 (+0.4) |
| Network / AdGuard Home | (70, 1669, 428, 117) | 0, 25, 24, 25 | 116.6 → 117 (+0.4) |
| Network / Speedtest Tracker | (70, 1794, 428, 117) | 0, 50, 24, 25 | 116.6 → 117 (+0.4) |
| Monitoring / Portainer | (506, 1544, 428, 117) | 0, 0, 24, 25 | 116.6 → 117 (+0.4) |
| Monitoring / Beszel | (506, 1669, 428, 117) | 0, 25, 24, 25 | 116.6 → 117 (+0.4) |
| Monitoring / Netdata | (506, 1794, 428, 117) | 0, 50, 24, 25 | 116.6 → 117 (+0.4) |
| Files / Immich | (942, 1544, 428, 117) | 0, 0, 24, 25 | 116.6 → 117 (+0.4) |
| Files / Nextcloud | (942, 1669, 428, 132) | 0, 25, 24, 28 | 132.6 → 132 (−0.6) |
| Files / FileBrowser | (942, 1809, 428, 117) | 0, 53, 24, 25 | 116.6 → 117 (+0.4) |
| Calendar / This Month | (70, 2006, 646, 317) | 0, 0, 12, 65 | 319.3 → 317 (−2.3) |
| Calendar / Coming Up | (724, 2006, 646, 317) | 12, 0, 12, 65 | 319.3 → 317 (−2.3) |

Media cards: unchanged sizes, 30 px lower (the Edit-mode row). No overlap; no card is clipped.

| Column, third card minus first | Normal | Editor | Difference |
| --- | --- | --- | --- |
| Network | 249.2 | 250.0 | 0.8 |
| Monitoring | 249.2 | 250.0 | 0.8 |
| Files | 265.2 | 265.0 | −0.2 |

Largest height difference: 2.3 px (Calendar).

### AL2: PASS

- Immich bottom edge +50: 117 → 167 px (+50), gs h 25 → 35. No overlap; *Unsaved changes* shown.
- Mouse moved off the cards, then ArrowDown on the handle: Immich (942, 1544) → (942, 1574), **30.0 px**, gs y 0 → 6. Inside its list 4 → 34. Nextcloud and FileBrowser moved down 30 px with it, no overlap, focus stayed on the handle.
- Cancel: back to the start.

### AL3: PASS

- Before → after Edit mode: Temperature (70, 249, 644, 237) → (70, 249, 646, 237); Jellyfin plays (726, 249, 644, 237) → (724, 249, 646, 237); Docker CPU (70, 498, 644, 213) → (70, 499, 646, 212); Docker memory (726, 498, 644, 213) → (724, 499, 646, 212). Largest move 2 px.
- Temperature bottom edge +60: 237 → 297 px (gs h 49 → 61). Docker CPU pushed below it. No overlap.
- Temperature's plot 120 → 180 px; the SVG fills it (100 % × 100 %), lines span the full width.

### AL4: PASS

- Editor before Save: Immich (942, 1544, 428, 167), Nextcloud (942, 1719, 428, 132), FileBrowser (942, 1859, 428, 117).
- Mark: `grid:Files & Photos|r5;filebrowser-card:0,63,24,25,0;immich-card:0,0,24,35,0;nextcloud-card:0,35,24,28,0`. It starts with `r5;`.
- After reload: Immich (942, 1484, 428, 167), Nextcloud (942, 1659, 428, 132), FileBrowser (942, 1799, 428, 117). All exactly 60 px higher, the same as the unchanged Tailscale (1544 → 1484), so 0 px against the editor. Sizes the same. `window.GridStack` undefined.
- Edit mode again: the same rectangles as before Save, Immich gs (0, 0, 24, 35), Save disabled.
- Undo (one press): all six files the same as before the step.

### AK1: PASS

- Grid opens on its own; Media stays classic (classic handle, pencil and resize zones).
- Inside the lists: 4 to 5 px for every card (the 4 px is the list's own inset in the grid). Run 25 had 19 px; round 1 had 9 px.
- Grid vs classic editor on the page: 1 px for all cards but the Calendar, which is 8 px higher. The Files group is 8 px shorter in the grid (426 px against 434 px) because of the rounding of Nextcloud and FileBrowser.

### AK3: PASS

Immich 428 → 210 px wide; Nextcloud dragged beside it went to the top, Immich below it; FileBrowser locked did not move; Reset put Nextcloud back to gs (0, 25, 24, 28); no overlap at any point; Cancel put everything back.

### AK4: PASS

Largest chart move 2 px. Handle, pencil, Lock and Reset are inside every chart and do not cover its title. No classic leftovers (0 / 0 / 0 / 0).

### AK5: PASS

Docker memory 646 → 374 px wide; Temperature 237 → 357 px tall; Docker CPU moved to the right column (gs 12, 52) with Docker memory pushed below it. No overlap. Every SVG fills its plot. The pencil asks to save first while there are changes, and opens the color window when there are none.

### AK6: PASS

- Temperature +120 px, Save. Mark `grid:@charts|r5;…` with numbers only; no sizes block, no `graph:` mark in it.
- After reload: 0 px against the editor; `window.GridStack` undefined.
- **Edit mode again: 0 px**, gs the same as saved (temp 0, 0, 12, 73), Save disabled.
- Undo (one press): files the same as before the step.

### Round 2 checks and deploy

- No code was changed in this round, so there was nothing to build or deploy. The checks of round 1 stand.
- The previously failing unit tests were run again with PyYAML now in the test virtualenv: the two `test_stats_watching` ones pass; 11 are left (5 need root, 4 in `test_immich_graphics`, 1 needs `node`, 1 out of date). They fail the same way on the unchanged commit.
- The live page matches the repo: the "homelab tabs" block of `custom.css` is the same as the repo's, the Edit-mode part of `custom.js` is the same, the whole `custom.js` differs only by the blank line that was already there, and the installed panel is the same as `scripts/homelab-panel`.
- No Save is left: after the last Undo all six live files are the same as `~/edit-test/base-26/` (the deployed state).

## Round 3

After round 2 I read the edit-mode-67 entry of `dev/decisions.md` again. It says: "Heights still round to the nearest row, and **a card is never made shorter than its content**." My AL1 fix of round 1 (`Math.round` for the smallest height) can make a card up to 2.5 px shorter than its content, which goes against that decision. With rows of 5 px, "never shorter than the content" and "at most 3 px off" (AL1) cannot both always hold: a card whose content needs 0.6 px more than a whole row is either 0.6 px short or 4.4 px too tall. This is a design choice, so I took that change back (commit `a174f46`) and left the choice to you. The AK6 fix stays.

Checks after the change: `build.sh --check` passed, ruff passed, repo check 0 problems; `python3 -m unittest test_grid test_edit_mode test_arrange`: **287 tests, OK** (699 s), including the new chart check. Deployed with `patch` as before; the live `custom.js` is again the repo build plus the one blank line.

Steps: all of AL1 to AL4 and AK1, AK3, AK4, AK5 and AK6, because `gridMeasure` changed again.

| Step | Result | Short reason |
| --- | --- | --- |
| AL1 | **FAIL** (waits for your choice) | Columns 0.8 to 4.8 px (fine); Nextcloud 132.6 → 137 px, +4.4 px (limit 3 px). |
| AL2 | **PASS** | +50 px exactly; ArrowDown 30.0 px. |
| AL3 | **PASS** | Charts move 4.3 px at most; Temperature +60 px; plot fills it. |
| AL4 | **PASS** | Saved view matches the editor (0 px on the page); `r5;` mark; Edit again: nothing moved, Save disabled; Undo: files the same. |
| AK1 | **PASS** | 9 px at most inside the lists (FileBrowser); grid vs classic at most 5 px. |
| AK3 | **PASS** | As before; no overlap. |
| AK4 | **PASS** | Charts move 4.3 px at most; tools inside; no classic leftovers. |
| AK5 | **PASS** | As before; no overlap; charts draw fully; pencil works. |
| AK6 | **PASS** | Edit mode again on the saved chart layout: **0 px**, Save disabled. |

Rectangles are the same as in round 1 (the code for cards is the same as in round 1):

- AL1: the cards as in the round 1 table. Nextcloud (942, 1669, 428, 137), gs h 29; FileBrowser (942, 1814, 428, 117). Third card minus first: Network 0.8, Monitoring 0.8, Files 4.8 px. Heights: +0.4 px for the 117 px cards, **+4.4 px Nextcloud**, +2.7 px This Month, −2.3 px Coming Up.
- AL2: Immich 117 → 167 px; ArrowDown 1544.4 → 1574.4 (30.0 px), gs y 0 → 6; Nextcloud and FileBrowser moved with it; no overlap.
- AL3: Temperature (70, 249, 646, 237) → (70, 249, 646, 297); the other charts as in round 1.
- AL4: mark `grid:Files & Photos|r5;filebrowser-card:0,64,24,25,0;immich-card:0,0,24,35,0;nextcloud-card:0,35,24,29,0`. Inside the list: editor (4, 4), (4, 179), (4, 324); saved view (4, 0), (4, 175), (4, 320); Edit again (4, 4), (4, 179), (4, 324). On the page all three are 60 px higher in the saved view, the same as the unchanged Tailscale: 0 px.
- AK6: after reload 0 px against the editor; Edit mode again 0 px, Save disabled.

After the last Undo all six live files are the same as `~/edit-test/base-26/` (the deployed state). Screenshots: `r3-*`.

## Why the run stopped after round 3

- **AL1 needs your choice** (see Result). Deciding it is a design choice, which the rules leave to you.
- **The unit tests still have 11 failures.** All of them were there before this run, none is in the grid editor or Edit mode, and none can be fixed under the rules: 5 need root (sudo), 1 needs Node.js to be installed, 1 is an out-of-date test that the rules do not let me edit, and 4 (`test_immich_graphics`) are in the installer, outside this work. That is the stop condition "something needs sudo".

## Round 4: resizing on a zoomed page (your report)

You saw Metube jump from 964 × 79 to 1167 × 79 at the first small pull, on every tab.

**Reproduced.** At 1440 px the card followed the pointer. At 1920 px a 6 px pull made Metube jump from 892 px to 804 px on the screen. The page fit (`04_extras_bell_install_hello.js`) zooms the whole page by 0.9 when the screen is about 1920 physical pixels wide and by 1.1 when it is about 2560. Your numbers fit ×1.1 exactly: 964 px on the screen is 876 CSS px. The editor set 964 as the CSS width, which shows as 1060, and the label then read 1060 × 1.1 ≈ 1167.

**Causes and fixes:**

1. **Classic editor** (`08_edit_mode.js`): every size was read with `getBoundingClientRect` (zoomed pixels) and set as CSS pixels, and pointer moves are in zoomed pixels too. Now one helper, `cssBox`, reads boxes in CSS pixels for all of the size code, and pointer moves are divided by the zoom. Moving cards (drag and drop) was already right, because it only compares positions on the screen with the pointer.
2. **Grid editor** (GridStack 14.1.1): at 2560 px a 6 px pull on Immich cut it from 24 to 22 columns at once. GridStack measures the zoom and uses it for the smallest size of a card, but not for the largest, so a card was held to 732 screen pixels, about 91 % of its 805 px group. Now `gridZoomFix` in `edit_grid.js` scales the largest sizes the same way, once, when the first pull starts. The vendored `gridstack.js` is not changed.

**Tests added:** `test_edit_mode`: on a page zoomed by 1.1, a classic card grows by what the pointer moved. `test_grid`: on a page zoomed by 1.1, a 6 px pull does not change the columns of a card, and a long pull still makes it narrower.

## Round 4: Same size (your request)

- A **Same size** button sits on every group the grid editor holds, between *+ Add card* and *Edit group*. *Edit group* now moves left of it.
- Pressed: cards that sit side by side (their rows overlap) form a row; the cards of a row share the 24 columns equally (for example 12 + 12, or 8 + 8 + 8; when 24 does not divide evenly, the first cards get one column more). Every card of the group takes the height of the tallest card, so no card is shorter than its content. The rows keep their order, one under the other.
- It is a change like a drag: the bar says *Unsaved changes*, Save keeps it, Cancel takes it back, Reset on a card puts that card back.
- If a card of the group is locked, nothing moves and the bar says "A card of this group is locked. Unlock it first."
- Groups in the classic editor (Media & Entertainment, the Links tab, or every group when the classic editor is chosen) have no button.
- **Tests added** (`test_grid`): two cards side by side become 12 + 12 columns with the height of the taller one, without overlap, and the buttons do not cover each other; a group with a locked card is left as it is.

**Decision from you, applied:** "never shorter than its content" stays, so the AL1 height limit in `dev/edit-mode-live-test.md` is now 5 px (it was 3 px), with the reason written there. Section AM was added there for the new fixes.

### Round 4 and 5 checks

| Check | Result |
| --- | --- |
| `bash tools/build.sh`, then `bash tools/build.sh --check` | **passed**: all 7 built files match `src/` |
| `ruff check installer/homelab-setup scripts/homelab-repocheck scripts/homelab-panel scripts/homelab-alerts scripts/homelab-rename tests` | **passed** |
| `python3 scripts/homelab-repocheck .` | **passed**: 0 problems, 1 warning (shellcheck is not installed) |
| `cd tests && python3 -m unittest discover -s .` | 706 tests in 1153 s: the same **11** failures as before this run (5 need root, 4 `test_immich_graphics`, 1 needs `node`, 1 out of date); every other test passes, including the 5 new ones |

Deploy: the new `custom.js` (the repo build plus the one blank line) was put on the live page. A first version with only the classic fix was deployed for the probe of round 4.

## Round 5

Steps AM1 to AM4 (new), and, because the grid and classic code changed, AL1 to AL4 and AK1, AK3, AK4, AK5 and AK6 again.

| Step | Result | Short reason |
| --- | --- | --- |
| AM1 | **PASS** | Classic and grid cards follow the pointer at 1440, 1920 and 2560 px; no jump. |
| AM2 | **PASS** | Calendar and Files & Photos get equal sizes; no overlap; the buttons are in order and do not cover each other; Cancel puts all back. |
| AM3 | **PASS** | With a locked card nothing moves and the bar says why. |
| AM4 | **PASS** | Saved Same size layout matches the editor (0 px); Edit again: nothing moves, Save disabled; Undo: files the same. |
| AL1 | **PASS** | Third card 4.8 px at most (limit 12 px); heights 4.4 px at most (new limit 5 px). |
| AL2 | **PASS** | +50 px exactly; ArrowDown 30.0 px. |
| AL3 | **PASS** | Charts move 4.3 px at most; Temperature +60 px. |
| AL4 | **PASS** | As in round 3; Undo: files the same. |
| AK1, AK3, AK4, AK5 | **PASS** | As in round 3. |
| AK6 | **PASS** | Edit mode again on the saved chart layout: 0 px, Save disabled. |

### AM1: PASS

Pointer moves of 3, 6, 10, 20 and 40 px on the right edge, each way. A classic card's first 4 px are the start of the pull and are not counted (as before).

| Width (zoom) | Metube, on the screen | Metube, label | Immich (grid), on the screen |
| --- | --- | --- | --- |
| 1440 (×1) | 644 → 646, 650, 660, 680; 637, 634, 630, 620, 600 | 646 × 73 … 680 × 73; 600 × 73 | 428 → 425, 422, 418, 408, 388 (24 → 22 columns) |
| 1920 (×0.9) | 892 → 893, 897, 907, 927; 884, 881, 878, 867, 847 | 992 × 73 … 1030 × 73 (CSS px) | 593 → 590, 587, 583, 573, 553 |
| 2560 (×1.1) | 1196 → 1198, 1202, 1212, 1232; 1189, 1186, 1181, 1172, 1152 | 1089 × 72 … 1120 × 72 (CSS px) | 796 → 793, 790, 786, 776, 756 (24 → 23 columns) |

- Before the fix at 2560 px: Immich 796 → 723 px (22 columns) at 6 px, and at 1920 px Metube 892 → 804 px at 6 px.
- Bottom-right corner of Metube by 6, 20 and 40 px: the height follows the pointer at every width (2560 px: 79.6 → 82.5, 96.8, 116.6 px).

### AM2: PASS

Buttons on the page (left, top, width, height):

| Group | Edit group | Same size | + Add card |
| --- | --- | --- | --- |
| Media & Entertainment (classic) | (1139, 253, 82, 22) | none | (1229, 253, 83, 22) |
| Network & DNS | (179, 1478, 82, 22) | (269, 1478, 80, 22) | (357, 1478, 83, 22) |
| Monitoring & Management | (615, 1478, 82, 22) | (705, 1478, 80, 22) | (793, 1478, 83, 22) |
| Files & Photos | (1051, 1478, 82, 22) | (1141, 1478, 80, 22) | (1229, 1478, 83, 22) |
| Calendar | (1051, 1945, 82, 22) | (1141, 1945, 80, 22) | (1229, 1945, 83, 22) |

8 px between the buttons; none covers another.

- **Calendar:** This Month (70, 2011, 646, 322) and Coming Up (724, 2011, 646, 317) → both 646 × 322, gs (0, 0, 12, 66) and (12, 0, 12, 66).
- **Files & Photos:** Immich 117, Nextcloud 137, FileBrowser 117 px high → all 137 px: (942, 1544), (942, 1689), (942, 1834), gs h 29 each, full width.
- No overlap. *Unsaved changes* shown, Save enabled.
- Cancel: no Same size button is left, and Edit mode opened again shows every card where it was at the start. No button in the normal view, none on the Links tab.

Screenshots: `r5-am2-a-before-calendar`, `r5-am2-b-after-calendar`, `r5-am2-a-before-files`, `r5-am2-b-after-files`.

### AM3: PASS

Nextcloud locked, Same size pressed on Files & Photos: nothing moved, and the bar said "A card of this group is locked. Unlock it first." Unlock worked. Cancel.

### AM4: PASS

- Same size on Files & Photos, then Save. Mark: `grid:Files & Photos|r5;filebrowser-card:0,58,24,29,0;immich-card:0,0,24,29,0;nextcloud-card:0,29,24,29,0`. No other file changed.
- After reload: Immich (942, 1484, 428, 137), Nextcloud (942, 1629, 428, 137), FileBrowser (942, 1774, 428, 137). All 60 px higher than in the editor, the same as the unchanged Tailscale (1544 → 1484): 0 px. `window.GridStack` undefined.
- Edit mode again: the same rectangles as before Save, Save disabled.
- Undo (one press): all six files the same as before the step.

### Round 5, other notes

- One `500` server error was logged once during AM2. Four more visits to the Home and Links tabs with Edit mode did not show it again, so it was a one-off, most likely a widget's data request; it is not from the editor.
- After the last Undo all six live files are the same as the deployed state, and the five data files are the same as `~/edit-test-backup-26/`.

## Rounds 6 and 7: groups, Continue Watching and the classic editor button (your report)

You reported: resizing one group changed the groups beside it; widening Monitoring & Management did not push Files & Photos down; Continue Watching had no handles or resize; pressing Edit put the groups back in their default places; and you asked whether the *Classic editor* button is needed.

**What I found:**

- **Groups moved when Edit was pressed (reproduced):** at 1920 px the normal page has two groups per row (Network + Monitoring, Files + Calendar); Edit mode showed three in a row and Calendar full width. At 2560 px Calendar went from 792 px to full width. Edit mode always switches the groups from the column layout of a wide page to rows that wrap, because the columns cannot hold a group with its own width. At 1440 px nothing moved, which is why the earlier tests did not see it.
- **Neighbours changed size, and nothing was pushed down:** in those rows, a group without its own width has `flex: 1 1 0` with a minimum of 300 px, so it stretches or shrinks to fill the row.
- **A second bug found on the way:** the right edge (and bottom-right corner) of a group was covered by the left resize handle of the first card of the group beside it in the grid editor. Pulling the right edge of Network & DNS really pulled that card. This may be part of what you saw.
- **Continue Watching:** its handle, pencil and resize zones were added in Edit mode, but its own rule (`#watching-card > :not(#hl-watching) { display: none }`) hid them.

**Fixes** (you chose to fix the group editor rather than move groups onto the grid, and to remove the button):

1. `08_edit_mode.js`: `keepGroups` gives every group the width it has on the normal page when Edit mode opens (measured with the rows of Edit mode off for a moment). This is not a change: Save stays disabled. `keepSnap` turns the kept widths into saved sizes when a group is resized, as whole shares of the row (the nearest share; rounded down if the nearest would move a group to another row).
2. `custom.css` ("homelab tabs" block): the edges of a group are above the grid handles of the cards beside it; Continue Watching no longer hides the handles of Edit mode.
3. `edit_grid.js`: the *Classic editor* button is removed. The old choice of the button (`hl-grid = 0`) no longer counts, so a browser that had chosen the classic editor opens the grid. The classic editor still holds what the grid cannot (Media & Entertainment, the Links tab). `hl-classic = 1` in the browser storage still selects it for the other cards, which only the tests of the classic editor use; no button sets it.

**Tests changed on purpose:**

- `test_edit_mode`: the tests of the classic editor now select it with `hl-classic` (they used the old `hl-grid` choice of the button); the two checks of the bar no longer expect *Grid editor*; `test_a_group_and_the_clock_are_resized_and_saved_in_one_go` now expects the other groups to be saved with the group that was pulled; `test_a_group_pushed_down_by_a_wider_group_has_its_row_and_the_group_after_it_stays_below` is replaced by a test of the new rule (see `dev/decisions.md`: with every group at a fixed width, the group after a pushed-down group follows it as usual).
- `test_grid`: the test that switched to the classic editor and back now checks that there is no such button and that an old `hl-grid = 0` is ignored; two tests that used the button now use `hl-classic` or Cancel.

**Tests added:** only the pulled group changes and a wider group pushes the next one down, and all groups are saved (`test_edit_mode`); Edit mode keeps the groups where a wide page has them, at 1600 and 2000 px (`test_edit_mode`); the edge of a group is not covered by the cards beside it (`test_grid`).

**A mistake I made and corrected:** while removing the toggle test from `test_grid.py`, my edit also cut out seven tests after it (among them the three added in round 4). I found it, restored the file from the last commit and made the four intended changes again; the suites below were run on the corrected file.

### Checks

| Check | Result |
| --- | --- |
| `bash tools/build.sh --check` | **passed**: all 7 built files match `src/` |
| `ruff check` (the files of the task) | **passed** |
| `python3 scripts/homelab-repocheck .` | **passed**: 0 problems, 1 warning (shellcheck is not installed) |
| `python3 -m unittest test_grid test_edit_mode test_arrange test_edit_mode_ships` | 298 tests in 748 s: all pass but one, `test_a_phone_keeps_the_stacked_layout_and_the_grid_waits_for_a_wider_window`, which looked for the list of Files & Photos 300 ms after loading, before the page had drawn it. Run on its own it passed 3 times out of 3; it is a timing problem of the test, not changed |

The other test files were not changed and their code was not touched; the full suite gave the same 11 failures outside this work in round 5.

### Deploy

The new `custom.js` (the repo build plus the one blank line) and the new "homelab tabs" block of `custom.css` (spliced into the live file; the rest of the live file is unchanged).

### Round 6 and 7 results (live page)

| Step | Result | Short reason |
| --- | --- | --- |
| AN1 | **PASS** | Same rows and widths (0 px) in Edit mode at 1440, 1920 and 2560 px; Save disabled. Groups further right sit 16 px (1920) or about 20 px per column (2560) further left: the gap between columns of the wide layout. |
| AN2 | **PASS** | Network 80 px narrower: only it changes (others 4 px at 1440 and 5 px at 2560, the rounding of a saved share). Monitoring 300 px wider: Files & Photos moves to the next row, keeping its width. |
| AN3 | **PASS** | Handle, pencil and three resize zones shown; 40 px taller exactly; pencil opens *Edit Continue Watching*. |
| AN4 | **PASS** | No classic button on Home, Stats or Links, also after `hl-grid = 0`; the grid opens on Home and Stats. |
| AN5 | **PASS** | Saved shares 28 / 33 / 33 / 100 / 100 %; after reload and in Edit mode again 0 px against the editor; Save disabled; Undo: files the same. |
| AM1 to AM4, AL1 to AL4, AK1, AK3 to AK6 | **PASS** | The same as in round 5. |

AN2 and AN5 failed at first in round 6 for two reasons: my test helper did not scroll the group into view (fixed in the helper), and the covered group edge above (fixed in the page). Round 7 is after both fixes and after the change to the nearest share.

**AN1 at 2560 px, groups (left, top, width, height):**

| Group | Normal | Edit mode |
| --- | --- | --- |
| Media & Entertainment | (73, 193, 2415, 1242) | (73, 226, 2415, 1242) |
| Network & DNS | (73, 1443, 792, 459) | (73, 1507, 792, 502) |
| Monitoring & Management | (884, 1443, 792, 459) | (864, 1507, 792, 502) |
| Files & Photos | (1696, 1443, 792, 459) | (1656, 1507, 792, 502) |
| Calendar | (73, 1910, 792, 408) | (73, 2048, 792, 436) |

Before the fix, Calendar was 2415 px wide in Edit mode here, and at 1920 px the three middle groups were in one row.

**AN2 at 2560 px, Monitoring 300 px wider:** Monitoring 792 → 1087 px; Network, Files and Calendar 792 → 797 px; rows: Network + Monitoring, then Files + Calendar.

After the last Undo all six live files are the same as the deployed state, and the five data files are the same as `~/edit-test-backup-26/`.
