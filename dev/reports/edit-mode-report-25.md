# Edit mode live test, run 25: section AK (grid editor on every tab, and the charts row)

- **Page:** live dashboard at 1440 × 900, Edit mode. Headless Chromium 159 (Playwright), persistent profile `~/edit-test/profile`.
- **Date:** 2026-12-14
- **Screenshots:** `~/Downloads/edit-mode-shots-25/` (46 files)
- **Logs:** `~/edit-test/r25-log-*.json`
- **Scripts:** `~/edit-test/run25.py`, `~/edit-test/run25_tests.py`

## Summary

The first run was on edit-mode-65 as shipped. I then fixed the failures in `homepage-config/custom.css` (the "homelab tabs" block), put the new block on the live page, and ran the failed steps again. The fixes and the re-tests are described in the section "Fixes and re-tests" at the end.

| Step | First run | After the fixes | In one line |
| --- | --- | --- | --- |
| AK1 | **FAIL** (small) | **FAIL** (not fixed) | The grid opens on its own and the Media group stays classic. Grid cards sit up to 19 px lower inside their group than in the normal view, over the 12 px limit. This comes from the 10 px rows; see the fixes section. |
| AK2 | **PASS** | **PASS** | On the 7 cards checked, the handle is 8 px right of the middle and every tool is inside the card, clear of the title. |
| AK3 | **FAIL** | **PASS** | Resize, drag, Lock and no overlap all work. On a half-width card, Reset stuck out of the card and was covered by the group's resize zone. Fixed: Lock and Reset now go one row down, inside the card, and Reset works. |
| AK4 | **FAIL** | **PASS** | The chart positions were fine (≤ 9 px) and so were the tools, but the charts lost all their styling in the grid editor. Fixed: the charts now look the same as in the normal view. |
| AK5 | **FAIL** | **PASS** | Resize and move work with no overlap, and the pencil opens the color window. The charts were drawn unstyled; fixed, and a taller chart's plot now fills it. |
| AK6 | **FAIL** | **PASS** | Opening Edit mode with a saved chart layout squeezed all four charts to 15 px wide. Fixed: 0 px difference after reload and in Edit mode again. |
| AK7 | **PASS** | **PASS** | After 70 s there are still 4 charts, once each, unmoved, and the bar does not say *Unsaved changes*. |
| AK8 | **PASS** | **PASS** (not re-run) | Tab reaches the handle. The arrows move the card by columns and 3 rows, and Shift with the arrows makes it wider and taller. |
| AK9 | **PASS** | **PASS** | Classic editor brings back the classic handles on cards and charts (max 11 px apart from the grid). The choice survives a reload. |
| AK10 | **PASS** | **PASS** | Dragging across the page selects no text, on Home and on Stats. |

## Before the test

- `custom.js` and `custom.css` changed at 17:22 (edit-mode-65). I backed them up to `~/edit-test-backup-25/`.
- `curl …:8300/gridstack.js` returned 200, and `grep -c hl-gridon custom.css` returned 24.
- There was one Save, in AK6, and I pressed Undo in the panel right after it ("Undo: Dashboard arranged"). Every other step ended with Cancel.
- The final `cmp` shows all six dashboard files byte-identical to `~/edit-test-backup-25/`.
- The browser profile had `hl-grid = 1` saved from earlier runs. I removed it before AK1 so the default could be tested. AK9 set it back to `1`, which is how it was before the run.
- No password was printed, no sudo was used and no drive was touched.

Rectangles are (left, top, width, height) in page pixels, counted from the top of the scrolling tab. `gs` is the GridStack cell (x, y, w, h) on a 24-column grid with 10 px rows. Tool boxes are in window pixels.

---

## AK1: Home, the grid editor opens on its own: FAIL (small)

**The grid opens on its own.** After pressing Edit, with no other button pressed:

- `hl-gridon` is on and GridStack is loaded.
- There are 4 grid lists with 11 cards.
- The bar shows *Layout · Classic editor · Save (disabled) · Cancel*.

**Rectangles in the normal view and in Edit mode:**

| Group / card | Normal | Edit (grid) | gs |
| --- | --- | --- | --- |
| Media / Navidrome | (70, 289, 644, 673) | (70, 319, 644, 673) | classic |
| Media / Jellyfin | (726, 289, 644, 673) | (726, 319, 644, 673) | classic |
| Media / Continue Watching | hidden (0 × 0) | hidden | classic |
| Media / Downloaders | hidden (0 × 0) | hidden | classic |
| Media / Metube | (70, 1362, 644, 65) | (70, 1392, 644, 65) | classic |
| Media / Downtify | (726, 1362, 644, 65) | (726, 1392, 644, 65) | classic |
| Network / Tailscale | (70, 1484, 428, 117) | (70, 1544, 428, 122) | 0, 0, 24, 13 |
| Network / AdGuard Home | (70, 1609, 428, 117) | (70, 1674, 428, 122) | 0, 13, 24, 13 |
| Network / Speedtest Tracker | (70, 1734, 428, 117) | (70, 1804, 428, 122) | 0, 26, 24, 13 |
| Monitoring / Portainer | (506, 1484, 428, 117) | (506, 1544, 428, 122) | 0, 0, 24, 13 |
| Monitoring / Beszel | (506, 1609, 428, 117) | (506, 1674, 428, 122) | 0, 13, 24, 13 |
| Monitoring / Netdata | (506, 1734, 428, 117) | (506, 1804, 428, 122) | 0, 26, 24, 13 |
| Files / Immich | (942, 1484, 428, 117) | (942, 1544, 428, 122) | 0, 0, 24, 13 |
| Files / Nextcloud | (942, 1609, 428, 133) | (942, 1674, 428, 142) | 0, 13, 24, 15 |
| Files / FileBrowser | (942, 1750, 428, 117) | (942, 1824, 428, 122) | 0, 28, 24, 13 |
| Calendar / This Month | (70, 1924, 646, 319) | (70, 2026, 646, 322) | 0, 0, 12, 33 |
| Calendar / Coming Up | (724, 1924, 646, 319) | (724, 2026, 646, 322) | 12, 0, 12, 33 |

No overlap.

**Why the cards move.** Measured on the page, the cards move by 30 to 102 px. Most of that comes from Edit mode itself, not from the grid:

- Each group gets an *Edit group / + Add card* row above it, about 30 px.
- In the classic editor the same cards sit at the same tops. For example, Tailscale is at 1544 in both editors.

Measured inside its own list (left, top, width, height relative to the group's list), only the grid adds a difference:

| Card | Normal | Classic edit | Grid edit | Grid vs normal |
| --- | --- | --- | --- | --- |
| Tailscale, Portainer, Immich (row 1) | (0, 0, 428, 117) | same | (4, 4, 428, 122) | 5 px |
| AdGuard, Beszel (row 2) | (0, 125, 428, 117) | same | (4, 134, 428, 122) | 9 px |
| Nextcloud (row 2) | (0, 125, 428, 133) | same | (4, 134, 428, 142) | 9 px |
| Speedtest, Netdata (row 3) | (0, 249, 428, 117) | same | (4, 264, 428, 122) | **15 px** |
| FileBrowser (row 3) | (0, 265, 428, 117) | same | (4, 284, 428, 122) | **19 px** |
| This Month / Coming Up | (0 / 654, 0, 646, 319) | same | (4 / 658, 4, 646, 322) | 4 px |
| Media cards (classic) | unchanged | unchanged | unchanged | 0 px |

- **Why it adds up:** each grid card's height is rounded up to whole 10 px rows (117 → 122, 133 → 142). The extra builds up down a column, so the third card is 15 to 19 px lower.
- **Classic edit vs grid edit**, measured on the page: up to 15 px (FileBrowser), and 12 px for the calendar.
- **Group heights:** 418 → 426 (Network and Monitoring), 434 → 446 (Files), and 371 → 366 (Calendar).

**The group that stays classic: Media & Entertainment** (the one with the Downloaders row).

- It is not a grid list.
- Its cards show the classic editor instead: the classic handle (`hl-grip`), the pencil, and 5 classic resize zones (`.hl-rz`), with no Lock or Reset.
- Downloaders shows only its handle and its own header (`hl-dl-head`), with no resize zones.

**Screenshots:** `ak1-a-normal-top`, `ak1-b-edit-top`, `ak1-c-edit-media-group`, `ak1-d-edit-files`, `ak1-e-edit-calendar`

---

## AK2: Home, the handle row: PASS

Boxes are in window pixels (left, top, width, height), measured while hovering the card. The title box is the card's name, its first line.

| Card | Pencil | Card | Title | Handle | Pencil box | Lock | Reset | Handle centre − card middle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tailscale | yes | (70, 387, 428, 122) | (131, 400, 61, 20) | (273, 400, 38, 26) | (320, 400, 28, 24) | (354, 400, 24, 24) | (382, 400, 24, 24) | +8 |
| AdGuard Home | yes | (70, 778, 428, 122) | (131, 791, 105, 20) | (273, 791, 38, 26) | (320, 791, 28, 24) | (354, 791, 24, 24) | (382, 791, 24, 24) | +8 |
| Speedtest Tracker | yes | (70, 389, 428, 122) | (131, 402, 128, 20) | (273, 400, 38, 26) | (320, 400, 28, 24) | (354, 400, 24, 24) | (382, 400, 24, 24) | +8 |
| This Month | no | (70, 472, 646, 322) | (131, 485, 78, 20) | (382, 485, 38, 26) | none | (425, 485, 24, 24) | (453, 485, 24, 24) | +8 |
| Coming Up | no | (724, 472, 646, 322) | (785, 485, 76, 20) | (1036, 485, 38, 26) | none | (1079, 485, 24, 24) | (1107, 485, 24, 24) | +8 |
| Last Backup (Stats) | no | (70, 367, 319, 162) | (131, 380, 84, 20) | (219, 380, 38, 26) | none | (262, 380, 24, 24) | (290, 380, 24, 24) | +9 |

- **Third card without a pencil:** on Home, only the two calendar cards in the grid have no pencil, so I took Last Backup on Stats as the third.
- **Inside the card:** every handle, pencil, Lock and Reset is inside its card. None covers the title.
- **Lock and Reset are now 24 × 24 icon buttons.** Their names are in `aria-label` and in a hidden label.

**Screenshots:** `ak2-1-tailscale-card` to `ak2-6-cal-agenda`, `ak2-7-last-backup`

---

## AK3: Home, move and resize: FAIL

**Start positions in Files & Photos:**

| Card | Rectangle | gs |
| --- | --- | --- |
| Immich | (942, 1544, 428, 122) | 0, 0, 24, 13 |
| Nextcloud | (942, 1674, 428, 142) | 0, 13, 24, 15 |
| FileBrowser | (942, 1824, 428, 122) | 0, 28, 24, 13 |

### 1. Immich made narrower from its right edge (−220 px)

- Immich went to **(942, 1544, 210, 122)**, gs 0, 0, 12, 13.
- Nothing else changed, and nothing overlapped.

### 2. Nextcloud dragged by its handle to beside Immich

- **This cannot work as written.** Nextcloud is still 24 columns wide, the full width of the group, so it cannot fit beside a 12-column Immich.
- **What happened instead:**

| Card | After the drag | gs |
| --- | --- | --- |
| Nextcloud | went above Immich: (942, 1554, 428, 142) | 0, 1, 24, 15 |
| Immich | pushed down to (942, 1704, 210, 122) | 0, 16 |
| FileBrowser | pushed down to (942, 1834, 428, 122) | 0, 29 |

No overlap, and *Unsaved changes* appeared.

**Variant: both cards narrowed first.**

| Card | After the drag | gs |
| --- | --- | --- |
| Immich | (942, 1544, 210, 122) | 0, 0, 12, 13 |
| **Nextcloud** | **beside it: (1160, 1544, 210, 142)** | 12, 0, 12, 15 |
| FileBrowser | (942, 1824, 428, 122), unchanged | |

No overlap. Screenshot: `ak3-e-variant-beside`.

### 3. Lock on FileBrowser

- **Lock:** FileBrowser is locked (`locked = true`, button now "Unlock"), and its handle is hidden.
- **Move attempt:** pressing where the handle was and dragging by (−300, +150), then pulling the bottom-right corner, did not move or resize it.

### 4. Reset on Nextcloud (the first attempt above)

- **Nextcloud:** went back to (942, 1674, 428, 142), gs 0, 13.
- **Immich:** it was resized, so Reset does not move it back. It stayed in Nextcloud's way and was **pushed to the bottom: (942, 1964, 210, 122), gs 0, 42**, below the locked FileBrowser.
- **Result:** rows 0 to 12 at the top of the group are left empty. Nothing overlapped.

### 5. Reset on a half-width card (the variant)

**Problem 1: the tools no longer fit in a 210 px card.**

| Card | Card box | Reset box | Reset sticks out by | Handle covers title |
| --- | --- | --- | --- | --- |
| Immich | (942, 387, 210, 122) | (1145, 400, 24, 24) | 17 px | 357 px² |
| Nextcloud | (1160, 377, 210, 142) | (1363, 390, 24, 24) | 17 px | 760 px² |

**Problem 2: on Nextcloud, at the group's right edge, Reset cannot be clicked.**

- The element at the middle of Reset is the **group's** classic resize zone (`span.hl-rz.hl-rz-e`, "Resize the group Files & Photos").
- Playwright's click timed out because that zone intercepted it.
- I then focused Reset and pressed Enter, which did nothing either. Nextcloud stayed at (1160, 1544, 210, 142).

**Cancel** put everything back to the normal view.

**Screenshots:** `ak3-a-immich-narrower`, `ak3-b-nextcloud-beside`, `ak3-c-locked`, `ak3-d-reset`, `ak3-e-variant-beside`, `ak3-g-narrow-tools`, `ak3-h-variant-reset`

---

## AK4: Stats, the charts row: FAIL

| Chart | Before Edit (normal) | In Edit (grid) | gs | Moved |
| --- | --- | --- | --- | --- |
| Temperature | (70, 249, 644, 237) | (70, 249, 646, 242) | 0, 0, 12, 25 | 5 px |
| Jellyfin plays | (726, 249, 644, 237) | (724, 249, 646, 242) | 12, 0, 12, 25 | 5 px |
| Docker CPU | (70, 498, 644, 213) | (70, 499, 646, 222) | 0, 25, 12, 23 | 9 px |
| Docker memory | (726, 498, 644, 213) | (724, 499, 646, 222) | 12, 25, 12, 23 | 9 px |

**Positions are fine:** the largest move is 9 px, and nothing overlaps.

**Tools on a chart** look the same as on a card:

- the handle is 8 px right of the middle;
- the pencil is a 28 × 24 button;
- Lock and Reset are 24 × 24 icons (padlock and curved arrow);
- all of them sit inside the chart, on its top line, and clear of the title.

| Chart | Handle | Pencil | Lock | Reset |
| --- | --- | --- | --- | --- |
| Temperature | (382, 260, 38, 26) | (429, 260, 28, 24) | (463, 260, 24, 24) | (491, 260, 24, 24) |

**No classic leftovers:** inside `#hl-graphs` there are no `.hl-xgrip`, no `.hl-xedit`, no `.hl-rz` and no `data-hl-size`.

**Why it fails: the charts lose all their styling as soon as the grid editor opens.** See `ak4-b-edit-hover-temp`, compared with `ak4-a-normal`.

- **Card look:** no background, border, rounded corners or padding.
- **Text runs together:**
  - the title and the value run together ("TemperatureCPU 60°C");
  - the legend becomes one line ("CPUBackup 1Boot DriveMain 2Main 3");
  - the axis labels become a line of text under the plot ("25°C50°C75°C", "10 days agonow");
  - the Temperature tooltip shows as plain lines below the plot ("Sat 10:05 AM / CPU 62°C / Backup 1 – / …").
- **Plot size:** the plot is a 65 px strip instead of filling the card.

**Cause.** In `custom.css`, all the chart styles (lines 1555 to about 1580) are written as `:is(#hl-docker, #hl-history) .hl-dk-card`, `.hl-dk-head`, `.hl-dk-plot` and so on. The grid editor moves each chart out of `#hl-docker` and `#hl-history` into `#hl-graphs > ul.hl-gcharts > li#gc-…`, so none of those rules match any more.

- **Possible fix:** scope those rules to `#hl-graphs` as well, or to `.hl-gcharts`.
- **After Cancel or Classic editor:** the charts go back into their boxes and look normal again (`ak9-a-classic-charts`).

---

## AK5: Charts, resize and move: FAIL

Start positions are as in AK4.

| Action | Result | Other charts | Overlap |
| --- | --- | --- | --- |
| Docker memory, right edge −250 px | **(724, 499, 374, 222)**, gs 12, 25, 7, 23 | unchanged | none |
| Temperature, bottom edge +120 px | **(70, 249, 646, 362)**, gs 0, 0, 12, 37 | Docker CPU pushed down to (70, 619, 646, 222) | none |
| Docker CPU dragged by its handle to the right of the row | see below | | none |

**The Docker CPU drag.** The pointer went to the right end of Docker memory's row. Docker CPU is 12 columns wide and does not fit in the 5 free columns there, so GridStack placed it at **(724, 509, 646, 222)**, gs 12, 26, 12, 23. That pushed **Docker memory down to (724, 739, 374, 222)**, gs 12, 49. Jellyfin plays was unchanged at (724, 249, 646, 242).

**Do the charts draw correctly? No.** All the styling is missing, as in AK4 (`ak5-c-cpu-moved`, `ak5-d-row-top`).

- **Lines still cover the plot:** the plot is an SVG with `viewBox 0 0 1000 100`, and its lines span 100% of its width, so they do cover the plot.
- **The plot keeps its shape:** the SVG height follows its width. It was 65 px on a 646 px chart and 37 px on the 373 px Docker memory.
- **So the taller Temperature chart (362 px) still has a 65 px plot**, with empty space below it.
- **No stretched text:** the SVGs contain no text. All labels are HTML, and they are the ones that run together.

**The pencil:**

- **With unsaved changes:** pressing the pencil of Jellyfin plays opened no window. The bar says "There are changes that are not saved yet. Press Save or Cancel first." This is intended; my first script only looked for a window, and the re-test confirmed the message.
- **With nothing changed** (after Cancel and Edit again): the pencil opened **"Edit Jellyfin plays per day"** with the Color field (Default) and Cancel/Save. Cancel closed it.

**Screenshots:** `ak5-a-mem-narrower`, `ak5-b-temp-taller`, `ak5-c-cpu-moved`, `ak5-d-row-top`, `ak5-e-pencil-unsaved`, `ak5-f-pencil-dialog`

---

## AK6: Charts, save and show: FAIL

**1. The edit.** Temperature's bottom edge was pulled down 120 px.

| Chart | Before Save (in the editor) | gs |
| --- | --- | --- |
| Temperature | (70, 249, 646, 362) | 0, 0, 12, 37 |
| Jellyfin plays | (724, 249, 646, 242) | |
| Docker CPU | (70, 619, 646, 222) | pushed |
| Docker memory | (724, 499, 646, 222) | |

**2. Save.** The panel wrote a `homelab grid` block into `custom.css`.

- `services.yaml`, `settings.yaml` and `bookmarks.yaml` were unchanged.
- No reload event reached my script within 40 s, but the next load showed the saved layout.
- **The mark** (it holds only ids and numbers): `grid:@charts|docker-cpu:0,37,12,23,0;docker-mem:12,25,12,23,0;plays:12,0,12,25,0;temp:0,0,12,37,0 */`
- **The rules:** `#hl-graphs` gets `display: grid` with 24 columns and 10 px rows, and each `[data-hl-graph="…"]` gets a `grid-column` and `grid-row`.
- **No `graph:` mark is left in a sizes block.** There is no `homelab sizes` block at all. The 6 `graph:` strings in `custom.css` are CSS selectors (`[data-hl-size^="graph:"]`), the same as in the backup.

**3. Normal page after reload.** The charts are at exactly the editor's rectangles: **0 px difference** on all four. `window.GridStack` is **undefined**. (`ak6-b-normal-after-save`)

**4. Edit mode again (why it fails).** Save is disabled and the bar shows no *Unsaved changes*, and the gs cells are right. But **the charts collapse to 15 px wide**:

| Chart | Normal | Edit mode again |
| --- | --- | --- |
| Temperature | (70, 249, 646, 362) | **(70, 249, 15, 354)** |
| Jellyfin plays | (724, 249, 646, 242) | **(101, 249, 15, 234)** |
| Docker CPU | (70, 619, 646, 222) | **(70, 619, 15, 214)** |
| Docker memory | (724, 499, 646, 222) | **(101, 499, 15, 214)** |

- In `ak6-c-edit-again`, the charts form a narrow strip on the left with their handles and pencils piled up. The strip runs over the Preview and Music Library groups.
- The likely cause:
  - The saved rules use the descendant selector `#hl-graphs [data-hl-graph]`, with `width: auto` and `grid-column`, so they still reach the charts after the editor moves them into `ul.hl-gcharts > li`.
  - At the same time the editor's own `display: flow-root` rule replaces the grid on `#hl-graphs`.
- The bar also shows **Reset grid**, as expected when a layout is saved.

**5. Undo in the panel** ("Undo: Dashboard arranged"), pressed once.

- All files are the same as the backup.
- The charts are back at (70, 249, 644, 237), (726, 249, 644, 237), (70, 498, 644, 213) and (726, 498, 644, 213).

**Screenshots:** `ak6-a-before-save`, `ak6-b-normal-after-save`, `ak6-c-edit-again`, `ak6-d-after-undo`

---

## AK7: Charts, no redraw: PASS

I opened Edit mode on Stats and checked every 10 s for 70 s.

- **Charts present:** each time there were 4 chart nodes in the page, one of each id.
- **Positions:** the same rectangles each time:
  - Temperature (70, 249, 646, 242)
  - Jellyfin plays (724, 249, 646, 242)
  - Docker CPU (70, 499, 646, 222)
  - Docker memory (724, 499, 646, 222)
- **Bar:** never showed *Unsaved changes*, and Save stayed disabled.
- **After Cancel:** the charts were back in the normal view at (70, 249, 644, 237) and so on.

**Screenshots:** `ak7-a-start`, `ak7-b-after-70s`

---

## AK8: Keyboard: PASS

**Tab reaches the handle.** I focused Immich's handle, then pressed Shift+Tab and Tab. The element before the handle in Tab order is Immich's own link ("Immich, Photo and video library"). Tab from that link lands on the handle (`span.hl-cgrip`, "Move Immich. Drag it, or press an arrow key."), and the handle keeps focus after the key presses.

**Full-width Immich (24 columns):**

| Keys | Immich after | Others |
| --- | --- | --- |
| Right, Right, Down | (942, 1574, 428, 122), gs 0, **3**, 24, 13 | Nextcloud pushed to (942, 1704), FileBrowser to (942, 1854) |
| Shift+Right, Shift+Down | (942, 1574, 428, **152**), gs 0, 3, 24, **16** | Nextcloud and FileBrowser pushed down 30 px more |

- At full width it cannot move or grow sideways, which is correct.
- Down moves 3 rows (30 px), and Shift+Down adds 3 rows (30 px).
- No overlap. The bar showed *Unsaved changes*.

**Half-width Immich (12 columns):**

| Keys | Before | After |
| --- | --- | --- |
| Right, Right, Down | gs 0, 3, 12, 16 at (942, 1574, 210, 152) | **gs 2, 6, 12, 16** at (978, 1602, 210, 152): 2 columns right, 3 rows down |
| Shift+Right, Shift+Down | | **gs 2, 6, 13, 19** at (978, 1602, 228, 182): 1 column wider, 3 rows taller |

No overlap. **Cancel** restored everything.

**Screenshots:** `ak8-a-focused`, `ak8-b-moved`, `ak8-c-bigger`, `ak8-d-narrow`

---

## AK9: Classic editor: PASS

**1. Classic editor pressed (on Stats).**

- The grid is off: no grid lists, and `hl-grid` is set to `0`.
- The bar now shows **Grid editor** in place of Classic editor.
- **The classic handles are back:**
  - on the cards: 12 handles and 60 classic resize zones;
  - on the charts: 4 handles (`.hl-xgrip`), 4 pencils (`.hl-xedit`) and 12 resize zones.
- The charts are back in `#hl-history` and `#hl-docker`, with their normal look.

**2. Did anything move?** The largest difference between the grid and the classic editor is 10.6 px:

- Preview tiles: 11 px (811 vs 800)
- charts: up to 9 px
- other cards: up to 7 px

**3. Reload while classic.** After the reload, Edit opens in the classic editor again.

**4. Grid editor pressed.** The grid is back: 5 lists, 16 items, `hl-grid` is `1`, and every rectangle is the same as the first grid (0 px).

**5. Reload while grid.** Edit opens in the grid editor again.

**Screenshots:** `ak9-a-classic-charts`, `ak9-b-classic-preview`, `ak9-c-reload-classic`, `ak9-d-grid-again`, `ak9-e-reload-grid`

---

## AK10: Text selection: PASS

| Tab | Press at | Drag to | Text selected during and after |
| --- | --- | --- | --- |
| Home | empty space at (20, 355), on the page wrapper | (1300, 855), across all three small groups | 0 characters |
| Stats | (20, 309), next to the charts | (1300, 809) | 0 characters |

- Pressing inside a card body and dragging 900 px to the right and 400 px down also selected 0 characters on both tabs.
- *Unsaved changes* did not appear.

**Screenshots:** `ak10-home`, `ak10-stats`

---

## Console

- **`undefined` errors:** the console logged `undefined` as an error 2 to 3 times in each Home Edit-mode session. These are the same as in earlier runs.
- **412 error:** one `Failed to load resource: 412`, during my first look at the page.
- **None** during AK6 or AK7.

## Problems found in the first run, by importance

1. **Charts lose their styling in the grid editor (AK4, AK5).** The chart CSS is scoped to `#hl-docker` and `#hl-history`, and the grid moves the charts out of those boxes. **Fixed.**
2. **With a saved chart layout, the grid editor squeezes the charts to 15 px wide (AK6).** The saved rules make `#hl-graphs` a 24-column grid, and they are heavier than the editor's own rule. **Fixed.**
3. **The tools overflow narrow cards (AK3).** On a 12-column Home card (210 px), Reset stuck 17 px out of the card. At the group's right edge, the group's resize zone (`hl-rz-e`) sat over Reset, so it could not be clicked. **Fixed.** The handle still covers part of a long title on cards this narrow; see below.
4. **Grid cards sit 15 to 19 px lower than in the normal view by the third card of a column (AK1).** Heights are rounded up to 10 px rows. **Not fixed**; see below.
5. **Reset can leave a hole (AK3).** Reset on a card can push another card, one that was resized, to the bottom of the group and leave the top rows empty. **Not changed.** It follows the rule that Reset never moves a card the user changed; noted for a later look.

## Fixes and re-tests

All fixes are in the "homelab tabs" block of `homepage-config/custom.css`. No script changed, so `bash tools/build.sh --check` still matches.

To re-test, I put the new block into the live `~/homepage-config/custom.css` the same way the installer does (`css_tabs_block`: only the block between the "homelab tabs" markers is replaced). The live file from before is kept in `~/edit-test-backup-25/`, and the file with the new block in `~/edit-test-backup-25b/`.

### Fix 1: chart styles in the grid editor (AK4, AK5)

**Change:** all 29 selectors `:is(#hl-docker, #hl-history)` now read `:is(#hl-docker, #hl-history, .hl-gcharts)`.

**AK4 re-test:**

- Positions are unchanged: at most 9 px from the normal view, with no overlap.
- **The look matches the normal view on all four charts:**
  - padding `12px 16px 10px`, radius 18 px, background `rgba(13, 18, 30, 0.56)`, and a flex header;
  - plot 566 × 125 in the editor against 564 × 120 in the normal view (the card is 5 px taller in the grid).
- The tools sit as before, with the title at (87, 269, 95, 21) clear of them.
- No classic handles are left on the charts.
- Screenshot: `fix-ak4-edit`.

**AK5 re-test** (the same three edits as before):

| Chart | After the edits | gs |
| --- | --- | --- |
| Temperature | (70, 249, 646, 362) | 0, 0, 12, 37 |
| Jellyfin plays | (724, 249, 646, 242) | 12, 0, 12, 25 |
| Docker CPU | (724, 509, 646, 222) | 12, 26, 12, 23 |
| Docker memory | (724, 739, 374, 222) | 12, 49, 7, 23 |

- No overlap.
- **The charts draw correctly:** legends and axes are in place, and nothing is stretched or cut.
- The plot now grows with the chart. The 362 px Temperature chart has a 566 × 245 plot, and the 374 px Docker memory chart a 294 × 129 plot.
- The pencil opened "Edit Jellyfin plays per day". With unsaved changes, it showed the "not saved yet" message in the bar instead.
- Screenshots: `fix-ak5-a-row`, `fix-ak5-b-lower`, `fix-ak5-c-pencil`.
- Small leftover: on the narrowed Docker memory (374 px), the handle sits over the end of the value "2.4 GiB" in the title line. This is the same limit as for narrow cards below.

### Fix 2: a saved chart layout under the grid editor (AK6)

**Change:** the editor rule for the charts box is now as heavy as the saved rules (four `#inner_wrapper` ids). While the editor holds the charts, it gives the box:

- `display: flow-root`;
- `height: auto`;
- the margins the box has without a saved layout (`14px var(--lk-side) 6px`).

A second rule sets the saved 4 px margin of each chart to 0 inside the editor list.

**AK6 re-test**, with the same edit (Temperature 120 px taller), one Save, then one Undo:

- **Normal page after reload:** 0 px difference from the editor, and `window.GridStack` is undefined.
- **The mark:** `grid:@charts|docker-cpu:0,37,12,23,0;docker-mem:12,25,12,23,0;plays:12,0,12,25,0;temp:0,0,12,37,0`.
- **No `graph:` mark** in a sizes block.
- **Edit mode again: 0 px difference on all four charts.**

| Chart | Edit mode again |
| --- | --- |
| Temperature | (70, 249, 646, 362) |
| Jellyfin plays | (724, 249, 646, 242) |
| Docker CPU | (70, 619, 646, 222) |
| Docker memory | (724, 499, 646, 222) |

- Save is disabled, and Reset grid shows.
- A first version of the fix left the charts 4 px wider and 4 px higher, because the saved box margins were still in use. Adding the margins removed that.
- **Undo** in the panel ("Undo: Dashboard arranged") was pressed once. Afterwards all files are the same as `~/edit-test-backup-25b/`.

### Fix 3: Lock and Reset on narrow cards (AK3)

**Change:** while the grid editor is on, each grid item is a CSS container (`container-type: inline-size`). When the card is narrower than the handle row needs (under 280 px with a pencil, under 200 px without), the Lock and Reset group moves to `top: 46px; right: 10px`.

**AK3 re-test**, with Immich and Nextcloud both narrowed to 210 px and Nextcloud dragged beside Immich at gs 12, 0:

| Card | Card box | Lock | Reset | Inside the card | Under the middle of Reset |
| --- | --- | --- | --- | --- | --- |
| Immich | (942, 387, 210, 122) | (1094, 431, 24, 24) | (1122, 431, 24, 24) | yes | the Reset button |
| Nextcloud | (1160, 379, 210, 142) | (1312, 421, 24, 24) | (1340, 421, 24, 24) | yes | the Reset button (was the group's resize zone) |

- **Reset on Nextcloud works by click.** Nextcloud went back to (942, 1674, 428, 142), gs 0, 13, with no overlap.
- **Wide cards are unchanged:**
  - Tailscale: handle (273, 400), Lock (354, 400), Reset (382, 400);
  - This Month: handle (382, 485), Lock (425, 485), Reset (453, 485);
  - Last Backup on Stats: Lock (262, 380), Reset (290, 380).
- Screenshots: `fix-ak3-a-narrow-tools`, `fix-ak3-b-reset`.
- **Still there:** on a 210 px card the handle (8 px right of the middle) covers the end of a long title, for example "Nextcloud" (760 px²). A card that narrow has no room for the icon, the title and the handle on one row. Moving the handle would break the rule that it sits at the middle, so I left it.

### AK1: not fixed

- The natural height of a Home card is 116.6 px (measured with the height freed). In rows of 10 px with 4 px around each card, it needs 13 rows, which shows the card at 122 px.
- Each card in a column is 5 px taller, so the third card ends up 10 to 15 px lower than in the classic editor. That is about 19 px inside the list, counting the list's 4 px offset.
- Only finer rows (5 px) would remove this. They change the saved `grid:` marks, the panel (`GRID_ROW`), the keyboard steps and the tests, so I did not count it as a small fix. It is written down in `dev/decisions.md`.

### Regression re-runs after the fixes

- **AK4:** max move 9.3 px.
- **AK7:** 4 charts, no move and no *Unsaved changes* after 70 s.
- **AK9:** classic and grid editors are at most 11 px apart, the grid again is 0 px from the first grid, and the choice survives a reload both ways.
- **AK10:** no text selected.

All the same as before the fixes.

## Checks

| Check | Result |
| --- | --- |
| `bash tools/build.sh --check` | **passed**: all 7 built files match `src/` (no script changed) |
| `ruff check installer/homelab-setup scripts/homelab-repocheck scripts/homelab-panel scripts/homelab-alerts scripts/homelab-rename tests` | **passed** ("All checks passed!"). Ruff was not installed, so I installed it into my test virtualenv (`~/edit-test/venv`); no system change. |
| `python3 scripts/homelab-repocheck .` | **passed**: 0 problems, 1 warning (shellcheck is not installed, so that part was skipped) |
| `npx --no-install markdownlint-cli2 "dev/*.md"` | **not run**: Node.js and npx are not installed on this server |
| `cd tests && python3 -m unittest test_grid test_arrange test_edit_mode` | **passed**: 286 tests, none skipped, in 697 s (Chromium and Playwright are available) |
| extra: `python3 -m unittest test_repo_consistency` | 1 error, because `node` is not installed (`test_the_browser_scripts_parse` runs `node --check`); the other tests pass |

Because markdownlint could not run and AK1 is still a FAIL, the fixes are pushed to the branch `edit-mode-65-fixes`, not to `main`.

## Files at the end

- The live `~/homepage-config/custom.css` has the fixed "homelab tabs" block, the same as the repo. Every other part of the file, and every other file, is unchanged.
- After the last Undo, `services.yaml`, `settings.yaml`, `bookmarks.yaml` and `custom.css` are the same as `~/edit-test-backup-25b/`.
- To go back to the version before the fixes, copy `~/edit-test-backup-25/custom.css` to `~/homepage-config/`.
- No password was printed, no sudo was used and no drive was touched. The classic editor was not removed (migration step 2 was not started).
