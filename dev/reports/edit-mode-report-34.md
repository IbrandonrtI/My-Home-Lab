# Edit mode report, run 34 (edit-mode-77)

Branch `edit-mode-76-fixes`, commits `164e858` and the docs commit after it, on top of `8b84a60`. Not pushed.

## Summary

- **The problem:** every group of cards had its own 24 columns, so the column lines of different groups did not match. The Jellyfin card (Media & Entertainment) started 9.5 / 13.1 / 18.0 / 24.2 px to the right of the cards of Monitoring & Management at 1000 / 1440 / 1920 / 2560 px.
- **Fixed (you chose the design):** every tab has one set of 24 column lines. A group of cards is a whole number of those columns wide, and its cards use the same columns. A card in one group that sits on a column line lines up with a card of another group on that line.
- **Your saved layout:** the panel converts it by itself, once, at its first start after the refresh, as one Undo step. Every card converts exactly. As you agreed, the two rows of 49 % + 51 % become 12 + 12 columns.
- **Tested on a local copy first.** I copied nothing to the live folder; you put the new page and panel live together with `sudo homelab-setup refresh`.
- **Live after the refresh** (measured without signing in): every offset is 0 px (at most 0.02), the closed player's gap is 8 px, and all 101 checks pass. See *Live re-test after the refresh*.

## Step 0

- **Backup:** `~/edit-test-backup-34/homepage-config` (a copy of the whole live folder) and `~/edit-test-backup-34/custom.css`. Checked with `diff -r` and sha256: identical.
- **Installed now:** `/usr/local/sbin/homelab-panel` is the panel of `8b84a60`. A refresh from `8b84a60` gives exactly the live `custom.css` and `custom.js` (checked with the installer's own functions).

## Measurements before the change (live page, not signed in)

All values are screen px. Page zoom is 1.0 at 1000 and 1440 px, 0.9 at 1920 px and 1.1 at 2560 px.

### Home, player open

| Width | Media mid line: Navidrome right / Jellyfin left | Network & DNS card right | Monitoring & Management card left | Off by |
| --- | --- | --- | --- | --- |
| 1000 | 496 / 504 | 486.47 | 494.47 | 9.5 px |
| 1440 | 716 / 724 | 702.91 | 710.91 | 13.1 px |
| 1920 | 956.41 / 963.59 | 938.39 | 945.58 | 18.0 px |
| 2560 | 1275.61 / 1284.39 | 1251.45 | 1260.23 | 24.2 px |

- **Files & Photos and Calendar:** off by the same amounts, because they also split 49 % / 51 %.
- **Line spacing:** a column of a half-width group was half as wide as a column of Media (26.7 px against 54.5 px at 1440 px).

### Home, player closed

- Navidrome's right edge and Jellyfin's left edge missed the mid line by 2 px each (Homepage's own gap of 12 px instead of 8 px), on top of the 1 % above.

### Stats

| Width | Groups | Result |
| --- | --- | --- |
| 1000 to 2560 | Preview (4 columns), Music Library, Library Totals, Storage (2 columns each), all full width | Already on shared lines: 0 px at every width |

### Links

| Width | Groups | Result |
| --- | --- | --- |
| 1000 to 2560 | Entertainment, Online Shopping, Productivity, Others, all full width, one column of links | Same edges: 0 px |

## Cause

- **The cause:** the group widths were saved in whole per cent of the row, and each group divided its own width into 24 columns. A split at 49 % lies between the row's column lines (12 of 24 is 50 %), so the right-hand group shifted by 1 % of the row.
- **Not the cause:**
  - padding: a group's 4 px padding cancels its list's −4 px margin;
  - borders, margins and the gap between groups: all 0;
  - the space between cards: 8 px, inside a group and across groups;
  - the page zoom: it scales everything evenly, with under 0.05 px of rounding.

## What changed

**One set of column lines per tab.**

- **Groups of cards:** widths are saved in columns of the tab (`12c`), not per cent.
- **Groups of links:** keep their per cent. They have no columns, and an 18 px gap between them.
- **A group's columns:** a group covers whole columns, and its cards use those same columns. The saved rule gives the group `--hl-span`, and its grid has that many columns (`c12;` in the mark).
- **Groups without a width:** a group without a width of its own, and the Stats charts row, keep 24 columns of their own.

**The panel.**

- **Conversion at start:**
  - it runs once at its first start;
  - per-cent widths become columns, and a row keeps the room it had together;
  - every saved grid is put on its group's columns.
  - Undo shows it as **Groups and cards put on the 24 columns of their tab**. If a card cannot be converted exactly, the step's name lists it, with how far an edge moved.
  - Media & Entertainment (as wide as the tab) is written back byte-for-byte.
- **After every Save:** a layout always has its group's number of columns. A group made wider or narrower takes its cards with it, every edge to the nearest line.
- **Old pages:** a per-cent width sent by an older page is put on columns.

**Edit mode.**

- **One engine:** the grid editor (GridStack) gives each group its own number of columns, read from the page.
- **Group edges:** a group snaps to whole columns when you let go. **The arrow keys on a group's edge move it one column**; before, a step of 20 px was less than half a column and always snapped back.
- **The cards follow:** when a group's width changes, its cards are put on the new columns, the same way the panel does it.
- **No sub-pixel move:** the width is set with the same `calc()` as the saved rule.

**The closed player.** From 1000 px Navidrome and Jellyfin keep 8 px between them, as you agreed. Their edges now sit on the mid line.

**Conversion of your saved layout** (on the copy; exact for every card):

| Group | Before | After |
| --- | --- | --- |
| Media & Entertainment | 100 %, 24 columns | 24 columns, unchanged |
| Network & DNS | 49 %, cards 24 of 24 | 12 columns, cards 12 of 12 |
| Monitoring & Management | 51 %, cards 24 of 24 | 12 columns, cards 12 of 12 |
| Files & Photos | 49 %, no grid | 12 columns, no grid |
| Calendar | 51 %, cards 12 + 12 of 24 | 12 columns, cards 6 + 6 of 12 |
| Stats and Links groups | no change | no change |

## How it was tested

- **The copy:** a copy of the backup folder in a temporary folder. Before the panel started, the copy's `custom.css` and `custom.js` were brought to the branch with the installer's own refresh functions (`css_tabs_block`, `js_groups_block`).
- **The panel:**
  - the branch's panel ran as a plain process on `127.0.0.1:8399` (the live one is on 8300);
  - it had its own random test password, which was never printed;
  - Docker, drives and backups were switched off.
- **The browser:**
  - in a headless browser, the live page was loaded with the copy's `custom.css` and `custom.js` swapped in;
  - the Customize card pointed at the local panel;
  - the live panel and the live `/api/revalidate` were blocked.
- **Untouched:** the live folder was never read or written by the test, Tailscale was not touched, and no container was started.
- **After every run:** the test panel was stopped and checked gone.
- **Saves and Undos:** one Save, one Undo (at 1440 px), twice. Every Cancel left the files as they were.

## Results per tab (local copy)

Checked:

- every card within 1 px of a column line of the tab;
- Jellyfin left = Monitoring & Management left, and Navidrome right = Network & DNS right;
- no overlap, no clipping, no horizontal scrolling, no page errors.

Checked in the normal view and in Edit mode, with the player open and closed, with Network & DNS folded, and with the Downloaders row opened and closed.

### Home

| Width | Normal view | Edit mode | Player closed | Folded, Downloaders | Same size, arrow keys, Lock, Reset grid, Cancel | Group one column narrower, Save, reload, Undo |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | PASS (0 px) | PASS | PASS (0 px) | PASS | - | - |
| 1440 | PASS (0 px) | PASS | PASS (0 px) | PASS | PASS | PASS: saved as `11c` and `c11`, the reload equals Edit mode, one Undo back to the converted layout |
| 1920 | PASS (0 px) | PASS | PASS (0 px) | PASS | - | - |
| 2560 | PASS (0.02 px) | PASS, but see "Still open" 1 | PASS (0.02 px) | PASS | - | - |

### Stats

| Width | Groups on the lines | Charts row |
| --- | --- | --- |
| 1000 | PASS | stacked, on the lines |
| 1440 | PASS | 2 px off the mid line (see "Still open" 2) |
| 1920 | PASS | 1.8 px off |
| 2560 | PASS | 2.2 px off |

### Links

| Width | Result |
| --- | --- |
| 1000 to 2560 | PASS, the same edges |

## Rollback

**If the page looks wrong after the refresh:**

1. Reload the page with Ctrl+Shift+R first. An old copy of `custom.js` in the browser can mix with the new rules.
2. In the Customize tab, look at Undo. The newest step should be **Groups and cards put on the 24 columns of their tab**, unless you saved something after the refresh.
3. Press Undo once to take that step back: Network & DNS and Monitoring & Management, and Files & Photos and Calendar, return to 49 % / 51 % with 24 columns of their own.
   - The step runs only once (`~/.config/homelab-panel/columns-77`), so it stays undone.
   - The new page shows an old layout as before. The only exception is the 8 px gap of the closed player.
   - The next Save of a group width in Edit mode puts the widths on columns again.

**To go back fully to the files and code you have now:**

```bash
cd ~/My-Home-Lab
git switch --detach 8b84a60
sudo homelab-setup refresh
cp -a ~/edit-test-backup-34/homepage-config/custom.css ~/edit-test-backup-34/homepage-config/custom.js \
      ~/edit-test-backup-34/homepage-config/settings.yaml ~/edit-test-backup-34/homepage-config/services.yaml \
      ~/edit-test-backup-34/homepage-config/bookmarks.yaml ~/edit-test-backup-34/homepage-config/widgets.yaml ~/homepage-config/
docker restart homepage
git switch edit-mode-76-fixes
```

- **`8b84a60`:** the commit the live panel and page come from now.
- **The copy back:** restores the files of the backup. Homepage keeps its own copy of the card list, hence the restart.
- **Your changes:** anything you saved after the backup is lost by the copy. Use Undo instead if that matters.
- **The marker:** to let the conversion run again later, delete `~/.config/homelab-panel/columns-77` and restart the panel.

## Live re-test after the refresh

You ran `sudo homelab-setup refresh`. I then measured the live page without signing in: a fresh browser, nothing saved, and every request to the panel blocked. Script: `~/edit-test-34/live_after.py`; results: `~/edit-test-34/live-after.json`.

**101 checks, 0 failures.** The live `custom.css` shows the conversion ran: Network & DNS, Monitoring & Management, Files & Photos and Calendar are `12c`, Media & Entertainment is `24c`, and no `49%` or `51%` is left.

Offsets in px (before → after):

| Width | Jellyfin vs Monitoring, left | Navidrome vs Network & DNS, right (open / closed) | Closed player gap |
| --- | --- | --- | --- |
| 1000 | 9.5 → 0 | 0 / 0 | 8.0 |
| 1440 | 13.1 → 0 | 0 / 0 | 8.0 |
| 1920 | 18.0 → 0 | 0 / 0 | 7.98 |
| 2560 | 24.2 → 0 | 0 / 0.02 | 8.0 |

Per tab:

| Tab | Cards measured | On a column line | Overlap | Clipped | Sideways scroll | Page errors |
| --- | --- | --- | --- | --- | --- | --- |
| Home, player open | 15 at each width | all | none | none | none | none |
| Home, player closed | 15 at each width | all | none | none | none | none |
| Stats | 12 at each width | all | none | none | none | none |
| Links | links only, no cards: the card check has nothing to measure | – | – | – | none | none |

Not done on the live page, because it would need signing in or saving: Edit mode, Save, Undo, arrow keys, and folding a group. Those were tested on the local copy (above).

## Still open

1. **At 2560 px, opening Edit mode makes two cards one row (5.5 px) taller.**
   - **Where:** Navidrome and Jellyfin, and the Downloaders row moves down by as much. FileBrowser and Nextcloud (Files & Photos, no saved grid) get 1.5 to 2.3 px taller.
   - **Not new:** it is the same on the old code.
   - **The cause:** at zoom 1.1 the browser gives the cards a height of 762.02 CSS px in a space of 762. The grid editor allows 1/64 px of rounding (0.014) before it gives a card another 5 px row so nothing is cut.
   - **Possible fix:** allow a little more rounding. That would loosen a tolerance, so I did not do it. Say if you want it.
2. **The Stats charts row** is not a group. It keeps its own gap of 12 px, so its middle edges are 2 px off the column lines (as the closed player was). The same 8 px fix would put it on the lines; say if you want it.
3. **Groups without a width** keep their own 24 columns, for example a tab where no group was ever resized, in Homepage's own two-column layout with 18 px between the groups. Their lines are shared once a group is resized.
4. **Edit mode adds 30 px above every group** for its buttons, as before. The cards inside a group do not move, sideways or down.

## Check by hand

After the refresh, at your usual window width:

1. Home: the left edge of Jellyfin and the left edge of the Portainer card, one above the other. The right edge of Navidrome and of the Tailscale card.
2. Close the player: Navidrome and Jellyfin keep the same edges.
3. Customize, Undo: the newest step is named **Groups and cards put on the 24 columns of their tab**. Do not press it unless you want the old widths back.
4. Edit mode: pull the right edge of Network & DNS. It snaps to whole columns when you let go, and its cards follow. Then Cancel.

## Checks

- **New tests:** `tests/test_edit_mode_34.py`, 14 tests, all pass. On the old code all 14 fail: 3 on their checks and 11 with errors, because the old panel lacks the new functions.
  - Three browser tests measure the left and right edges of cards across groups at 1000, 1440, 1920 and 2560 px: in the normal view, in Edit mode, and after an arrow key, Save and a reload.
- **Unit tests:** the whole suite (911 tests), run twice. Nothing that failed was caused by this run:
  - `test_backup_folders` (5) and `test_immich_graphics` (4): the test machine, as in run 33;
  - `test_the_browser_scripts_parse`: `node` is not installed;
  - `test_refresh_adds_it_to_an_older_file`: it compares with the last commit;
  - `test_a_double_click_on_a_handle_takes_the_saved_size_back_to_automatic`: the old flake (a link of 56.00001 px instead of 56). Run alone it passed 3 times in 3.
  - `test_edit_mode_33.SameSizeOnTheClosedPlayer` (failed in the second full run only): the test checks that the player is closed as soon as the Edit button exists, but the page closes it when the Navidrome card appears. That is a race. It fails just as often on the old code (8b84a60): 7 in 15 runs, against 7 in 15 on the new code.
- **Old tests brought to the new saved form.** None of their limits was made looser.
  - `test_arrange` (7 tests): a group's width is expected in exact columns (`10c`, `11c`, `12c`) where it was in per cent. Three new checks: a per-cent share sent by an older page becomes columns, the first start converts the layout, and the next start writes nothing.
  - `test_edit_mode`: the tests' own reader of the sizes block now reads `12c`.
    - Groups of cards are expected with `"u": "c"`.
    - The share and the reload are compared as columns × 100 / 24 and columns × room / 24, with the same limits as before (+ 1 %, 1.5 px).
    - In the resize test the pull is 120 px (two columns at that width). 80 px is now 1.4 columns and snaps to one. The check that the group got more than 60 px narrower, and the 1 % limit for the other groups, are unchanged.
  - `test_audit53`, `test_live_fixes`: the same, with the same limits (1.01 %, 1.5 px).
  - `test_run32`: "the two shares fit in one row" is now at most 24 columns. Left at 100 it would have become weaker.
- **ruff** (the CI list): passed.
- **Build check:** all files match.
- **Repo check:** 0 problems, 1 warning (shellcheck is not installed).
