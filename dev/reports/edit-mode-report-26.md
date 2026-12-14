# Edit mode live test, run 26 (rows of 5 pixels, edit-mode-67)

## Result

- **Rounds:** 3 on the live page at 1440 px.
- **Passed (round 3, the code that is live now):** AL2, AL3, AL4, and the regression steps AK1, AK3, AK4, AK5 and AK6. `bash tools/build.sh --check`, ruff and `homelab-repocheck` pass. The grid, Edit mode and arrange unit tests pass (287 tests).
- **Fixed:** AK6. A saved chart layout moved all four charts down 5 px when Edit mode was opened again (a 4 px offset that rounded to a whole row with the new 5 px rows). Now 0 px.
- **Still failing:**
  - **AL1, Nextcloud's height** in the editor is 4.4 px over its height in the normal view (limit 3 px). This needs your choice: either a card may be up to 2.5 px shorter than its content (rounding to the nearest row; this passed AL1 in round 2, at most 2.3 px), or the rule of edit-mode-67 stays ("a card is never made shorter than its content"), and then AL1 should allow up to 5 px. I did not decide it and took the rounding back out.
  - **11 unit tests outside this work**, all failing in the same way before this run: 5 in `test_backup_folders` (need root), 4 in `test_immich_graphics` (installer repository path is empty in the test), `test_the_browser_scripts_parse` (Node.js not installed) and `test_refresh_adds_it_to_an_older_file` (out of date: it expects the last commit's `custom.css` not to have the cloak yet).
- **Files changed in the repo:** `src/homepage-custom/edit_grid.js`, `homepage-config/custom.js` (built from it), `tests/test_grid.py` (one new check: saved charts do not move when Edit mode opens again), `dev/decisions.md`, `dev/reports/edit-mode-report-26.md`.
- **Live files changed:** `~/homepage-config/custom.js` only (the AK6 fix). Backup from before the deploy: `~/edit-test-backup-26/`. No Save is left on the live page.
- **Also seen:** every script in the repo is stored without the executable bit (mode 100644, from the "Add files via upload" commits); `tools/build.sh` sets 755 on the files it writes. I kept 644 so the commits hold only the fixes.
- `npx markdownlint-cli2` could not run: Node.js is not installed here. I checked the two Markdown files I changed by script instead (blank lines around headings and lists, no double blank lines, no trailing spaces, `| --- |` table separators, no code fences).
- No password or key was printed, no sudo was used, no drive was touched, and the classic editor was not removed.

Live Homepage at 1440 × 900, headless Chromium (Playwright), Edit mode. Screenshots: `~/Downloads/edit-mode-shots-26/` (round number at the start of each file name). Test script: `~/edit-test/run26.py` with `run26_tests.py`.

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
