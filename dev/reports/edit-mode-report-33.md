# Edit mode report, run 33 (edit-mode-76)

Branch `edit-mode-76-fixes`, made from main at `1b17d7a`. Not pushed.

## Summary

- **Others:** fixed in the control panel. The group was not in the `layout` of `settings.yaml`, so Homepage showed it on every tab, in a box of its own, where Edit mode could not size it. The panel now puts such a group on the Links tab. The size message came from a link of the group, and that is fixed too. **Live after `sudo homelab-setup refresh`** (the panel is root's file).
- **Same size:** every group on Home, Stats and Links has it, the groups of links and the closed-player group included. Live now (page files).
- **Saved-password list:** two causes found in the dashboard page and fixed (live now); the panel's sign-in is now a real form (**live after the refresh**).
- **Testing:** the live password was not in this session, so, as you chose, Edit mode was tested on a private local copy of the live page. The live page was checked without signing in.
- **One incident:** my local copy's container was picked up by `homelab-cards`, which added a card for it to the live dashboard for about 75 minutes. It is gone; details below.

## Step 0

- **Backup:** `~/edit-test-backup-33`, a copy of the whole live folder, checked with `diff -r`: identical.
- **Baseline:** the live `bookmarks.yaml` was copied to `~/edit-test-33/bookmarks.baseline.yaml` (same sha256).
- **Installed panel:** `/usr/local/sbin/homelab-panel` was the same file as `scripts/homelab-panel` of main.
- **Live `custom.js`:** the build of main plus the blank line the installer adds.

## How it was tested

- **No live Edit mode.** `HLP_PW` was not set, and Edit mode needs the panel password. You chose a local copy.
- **The local copy:**
  - a second Homepage container (`hl-test-33`, same image, `v2.10.0`) on `127.0.0.1:3901`, with a copy of the live config folder; no `/`, no `/mnt` and no Docker socket mounted;
  - the panel of the branch on `127.0.0.1:3902`, with its own test password, pointed at that copy;
  - the Customize card of the copy pointed at the local panel.
- **Saves:** every Save on the copy was followed by exactly one Undo, and the files were compared with the copy's baseline after each part.
- **No sudo, no drive touched.**

## Problem 1: the Others group

**Cause.**

- **On every tab.** `Others` is in `bookmarks.yaml` but not in the `layout` of `settings.yaml` (Entertainment, Online Shopping and Productivity are, with `tab: Links` and an icon). Homepage shows such a group on **every** tab (live: Home, Stats, Links and Customize), in a separate box (`#bookmarks`) below `#layout-groups`.
- **Placement.** That box has other margins: at 1440 px the group sat at x = 32 with a width of 1376 px, the other groups at x = 66 with 1290 px. It has no icon because the icon comes from the layout.
- **No group handles.** Edit mode gives a group of links a size of its own only in a tab of links (inside `#layout-groups`).
- **The size message.** Reproduced on the copy: Edit mode sent `{"link:others/homepage": {"h": 34}}`. A link's height is saved for its box inside the list item, which has 12 px of padding, so a link of 46 px has a box of 34 px. The panel took heights from 40 px only. A pull that ended where it began also counted as a change, because the box was compared with the list item. The same could happen in any group of links.
- **Also found.** Two links of Others are written `icon : …` (a space before the colon). The panel's reader dropped that line, so the next Save of the links from Edit mode would have lost those two icons.

**Every group checked.** The other three groups of links are in the layout and were fine. All cards groups of Home and Stats are in the layout.

**Fix (you chose: put it on the Links tab).**

- **The layout.**
  - The panel puts every group of links that is not in the layout on the tab of the other groups of links (*Links* when there is none), with no icon, after the last group of links.
  - It does so when it starts, as its own Undo step (*Groups of links put on the Links tab: Others*), and then restarts Homepage, which keeps its own copy of the layout.
  - It does so at every Save of the links too, from the list being saved.
  - On the copy, Others then showed only on the Links tab, at x = 66 like the others, with its three group handles, the handles of its ten links and Same size.
  - It is 644 px wide at 1440 px (it has no saved width, the others have 100 %); you can resize it now.
- **Link sizes.**
  - A pull that ends where it began is no change.
  - Link heights are accepted from 20 px.
  - The page rounds every size and keeps it inside the panel's limits before sending it, so the message cannot come from a size the page made.
- **`icon :`** is read and kept.

## Problem 2: Same size

**Before.** Same size was on every group of cards the grid editor holds: the groups of Home and Stats. It was missing on:

- every group of links (Links tab, and Others on every tab);
- *Media & Entertainment* while the player is closed;
- the Customize and Terminal groups.

**Where the button is now.**

- **Groups of cards (Home, Stats):** as before, between *+ Add card* and *Edit group*.
- **Media & Entertainment, player closed:**
  - same place; it opens the player and then applies, because the grid holds that group only while the player is open;
  - with unsaved changes it says *Save or cancel first*.
- **Groups of links (Links):**
  - between *+ Add link* and *Edit group*, on the name line;
  - it works as for cards: the links of a row share its width (the equal columns of the list, so widths of their own are taken away), and every link takes the height of the tallest link as shown;
  - in a group too narrow for three buttons beside its name, *Same size* goes on a line under the name, and *+ Add link* and *Edit group* stay where they were.
- **Not added:**
  - the Customize and Terminal groups: Edit mode does not edit them at all (no handles, no Add card, no Edit group);
  - the row of charts on Stats, which is not a group.

  Say if you want either.

## Problem 3: the saved-password list in Brave

**Causes found in the page.**

1. **The dashboard blurred a frame when the pointer left it** (`03_extras_frames_names.js`), and also when the pointer left the window. Brave draws its list of saved passwords as a window of its own, so moving the pointer onto the list counts as leaving the page; the page then took the focus from the password field, and Brave closed the list.
   - With the mouse button held, the browser sends no leave events, which is why click and hold worked.
   - Reproduced on the copy: after a `mouseleave` on the page, the password field had lost the focus.
2. **The guard against a loading frame scrolling the page** blurred any frame that took the focus in the first 12 seconds after the page loaded, unless the page itself had been clicked. A click inside the frame does not count, so on a page opened straight on the Customize tab the sign-in lost the focus when clicked early.

**Checked and not a cause.**

- The light that follows the pointer only sets two style values on the card.
- The pointer handlers of Edit mode do nothing until a drag starts.
- The timers of the page (bell, stats, player, charts every 30 s) do not touch the Customize card or its frame.
- The panel's page draws its sign-in once and only again after a failed request.
- The terminal has no sign-in of its own.
- Homepage itself reloads the whole page when its files change (`/api/hash`). That is not part of this problem, but a page left open while someone saves elsewhere does reload.

**Fixes.**

- The frames of the Customize card and the terminal are never blurred by the pointer, and no frame is blurred when the pointer leaves the window. The players still give the keys back to the page when the pointer moves to another part of it (tested).
- A frame that takes the focus while the pointer is over it counts as the person's click.
- The panel's sign-in is a real `<form>`, with:
  - a `username` field for the password manager (not shown, not sent);
  - `name="password"`, `id="hlp-password"` and `autocomplete="current-password"`;
  - a submit button.

**Tests.** While the sign-in is open, the pointer moves over the box, the page around it and out of the window for 30 seconds. They check that the field keeps the focus and that neither the form nor the field is replaced:

- the Customize card: PASS;
- the sign-in window of Edit mode: PASS.

Both fail on the old code. On the live page after the deploy, the same 30-second check on the Customize card's sign-in: the field never lost the focus.

## Results per tab (local copy, round 1)

Each width ran: the inventory in Edit mode, then (on Links) every edge and the arrow keys of every group and a link, a Save and one Undo, then Same size on every group (Cancel; at 1440 px one Save per tab and one Undo), then the adds at 1000 px.

### Home

| Width | Groups with handles and Same size | Same size | Save, reload, Undo | Message, clipping, overlap |
| --- | --- | --- | --- | --- |
| 1000 | 5 of 5 (Media with the player closed too) | 5 PASS | - | none |
| 1440 | 5 of 5 | 5 PASS | Media & Entertainment: kept after the reload, one Undo back to the baseline | none |
| 1920 | 5 of 5 | 5 PASS | - | none |
| 2560 | 5 of 5 | 5 PASS | - | none |

### Stats

| Width | Groups with handles and Same size | Same size | Save, reload, Undo | Message, clipping, overlap |
| --- | --- | --- | --- | --- |
| 1000 | 4 of 4 | 4 PASS | - | none |
| 1440 | 4 of 4 | 4 PASS (Preview and Library Totals took the tallest card) | Preview: kept after the reload, one Undo | none |
| 1920 | 4 of 4 | 4 PASS | - | none |
| 2560 | 4 of 4 | 4 PASS | - | none |

### Links

| Width | Groups (3 handles + Same size, links 3 handles each) | Edges and arrow keys | Save of the pulls, one Undo | Same size | Adds |
| --- | --- | --- | --- | --- | --- |
| 1000 | 4 of 4, Others inside `#layout-groups` | 3 of 4 PASS: Productivity's corner was under the Save bar (see below) | PASS, no message | 4 PASS | PASS (see below) |
| 1440 | 4 of 4 | 4 PASS | PASS | 4 PASS | - |
| 1920 | 4 of 4 | 4 PASS | PASS | 4 PASS | - |
| 2560 | 4 of 4 | 4 PASS | PASS | 4 PASS | - |

**Adds at 1000 px.**

- A new group with a 39-letter name and one link: 3 group handles, Same size, 3 link handles, buttons clear of the name.
- A new link in Others: 11 links with 3 handles each.
- The new group resized on two edges and saved: kept its size after the reload, the message never showed, and the old groups kept their handles.
- Three Undo steps (the Save and the two adds) brought the files back to the baseline.

The cases you listed:

- a group with no icon (Others);
- a long group name;
- a group with one link;
- a group with many links (Others, 10 and 11).

### Customize

| Width | Result |
| --- | --- |
| 1000 to 2560 | No page errors. Customize and Terminal have no Edit mode controls by design. Others no longer shows here on the copy. |

**Counts.** On the copy: 16 Saves (each Add counted as one) and 16 Undo in the full round, then 2 and 2, then 1 and 1. After each part the files equalled the copy's baseline.

**Harness problems (not page problems), fixed in the harness.**

- The group name field takes 40 letters.
- A name cut with dots still has its full width as a text range.
- After an Undo the page is reloaded by Homepage.

## Rounds

| Round | What | Result |
| --- | --- | --- |
| 1 | Local copy: all of the above; fixes before it from the unit tests | All PASS but the corner under the Save bar |
| Deploy | Live `custom.js` and `custom.css` (after `~/edit-test-backup-33b`) | Done |
| Live check | Home, Stats, Links, Customize at 1000, 1440, 1920, 2560 without signing in; 30 s focus test | No page errors; the field kept the focus; live files equal the post-deploy copy |

Only one round was needed. Rounds 2 and 3 were not run: nothing failed that a fix could change, and live Edit mode needs the password.

## The incident

- **What happened.** Root's `homelab-cards auto` (every 5 minutes) saw my test container `hl-test-33` with a published port. At 04:20 UTC it added a *Homepage* card for it to the live `services.yaml` and four rules to `custom.css`, and a Tailscale address on port 1013 pointing at `192.168.1.198:3901`.
- **Was anything exposed?** No. The container listened on `127.0.0.1` only, so that address answered nothing (checked).
- **The cleanup.** I removed the container at about 05:24. `homelab-cards` took the card, the rules and port 1013 away at 05:35.
- **After it.** `services.yaml`, `settings.yaml`, `bookmarks.yaml` and `custom.js` were identical to the backup, and `custom.css` differed only by your own Save.

## Your Save during the run

At 05:16 UTC an Undo step *Dashboard arranged* changed the live `custom.css`:

- the Media & Entertainment grid (Navidrome 11 columns, Jellyfin 10, Continue Watching 3, Metube and Downtify 12 each);
- the sizes block moved to the end.

None of my tests talked to the live panel, so I took it as yours, kept it, and backed it up with the rest (`~/edit-test-backup-33b`) before the deploy. If it was not yours, Undo in the panel takes it back (it is the newest step before anything of mine; my deploy made no Undo step).

## Checks

- **Unit tests:** 897 run, 3 skipped, 13 did not pass. None of them is caused by this run:
  - `test_backup_folders` (5) and `test_immich_graphics` (4): the test machine; `test_immich_graphics` fails on main too (checked);
  - `test_the_browser_scripts_parse`: `node` is not installed;
  - `test_refresh_adds_it_to_an_older_file`: it compares with the last commit;
  - `test_a_double_click_on_a_handle_takes_the_saved_size_back_to_automatic`: an old flake. The page opened without Edit mode sometimes measures a link at 55.99998 px instead of 56. It failed 1 time in 16 on main and 1 time in 14 on the branch, run alone. The test was not changed;
  - my new closed-player test depended on the order of the tests (an earlier test left the player open in the browser). It now closes the player itself, and passes alone and with the others.
- **New tests:** `tests/test_edit_mode_33.py`, 18 tests. All pass, and 17 fail on the old code. The one that passes before checks that the cards of a row share 24 columns after Same size on the player group, which worked before.
- **ruff** (the CI list): passed.
- **Build check:** all files match.
- **Repo check:** 0 problems, 1 warning (shellcheck is not installed).
- **Markdown:** the local check script (`~/edit-test-32/mdcheck.py`) found 0 problems. markdownlint itself needs Node, which is not installed.

## Still open

1. **Run `sudo homelab-setup refresh`.** That installs the panel, which puts Others on the Links tab, takes link heights below 40 px, and gives the real sign-in form. Until then:
   - Others stays on every tab without group handles;
   - a link pulled lower than 40 px can still bring the size message;
   - the sign-in is the old one (the page side of Problem 3 is live already).
2. **The Save bar covers a handle.** The Save and Cancel bar can cover the bottom-right handle of a group that ends at the bottom right of the window (Productivity at 1000 px after the groups above it grew). Scrolling frees it. This was there before; say if the bar should move.
3. **No Same size on the Customize and Terminal groups, or on the Stats charts row** (see Problem 2).
4. **Others is 644 px wide** on the Links tab at 1440 px once it is there (no saved width). Resize it or press Same size as you like.

## Check by hand in Brave

1. **After the refresh, on the Customize tab** (signed out of the panel):
   - click the password box, let Brave show the saved login, move the mouse onto it and click: it should stay open and fill the box;
   - try it once with the page opened straight at the Customize tab, within the first seconds.
2. **The same in Edit mode's sign-in window.**
3. **The Links tab:**
   - Others shows only there, below Productivity, lined up with the others, with its handles;
   - pull its edges, press Same size, Save, reload: the size is kept;
   - then one Undo in the panel.
4. **Same size** on one group of Home and one of Stats, then Cancel: the old layout comes back.
