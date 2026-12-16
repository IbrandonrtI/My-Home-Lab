# Edit mode: live test on the server

This file is the full task for a Claude Code session that runs on the lab server (`homelab`, user `brandon`). The session tests the Edit button on the real dashboard in a headless browser and writes a report. It does not change any repository file. Brandon takes the report back to be fixed.

## Start it (Brandon)

```bash
cd ~/My-Home-Lab && git pull
sudo homelab-setup refresh
tmux new -s edittest
read -rs HLP_PW; export HLP_PW; echo
claude "Read ~/My-Home-Lab/dev/edit-mode-live-test.md and do the task in it."
```

Type the control panel password at the `read` prompt. It is kept in the shell variable `HLP_PW` only and is never written to a file. Leave the tmux session with `Ctrl+B`, then `D`. Come back with `tmux attach -t edittest`. When the session says it is done, the report is in `~/edit-mode-report.md` and the screenshots are in `~/edit-mode-shots/`.

## Rules for the session

- Do not edit anything in `~/My-Home-Lab`. Only read it. Only write the report, the screenshots, the test script and the backup folder named below.
- Never print `HLP_PW`, never write it to a file, never pass it on a command line. Read it in the test script from the environment.
- Before the first Save, back up the live dashboard files: copy `services.yaml`, `settings.yaml`, `custom.css`, `custom.js` and `bookmarks.yaml` from `~/homepage-config` to `~/edit-test-backup/` (keep the file modes). At the end, put the arrangement back to how it was and show that `diff -r` against the backup has no difference in `services.yaml` and `settings.yaml`. If a restore is needed, copy the files back, or use Undo in the Customize panel. After copying files back by hand, run `docker restart homepage`, because Homepage keeps its own copy of the card list.
- Test only through the browser, as a person would. Do not call the panel's API directly, except to read the files and the state for checking.
- A test that cannot be run is reported as BLOCKED with the reason. Never mark a test PASS without having checked it.
- If something looks dangerous (a card disappears, a file looks cut off), stop, restore the backup, and report it first.

## Setup

1. Find the dashboard address the way a browser sees it: the Tailscale name and port that serves the Homepage (`tailscale serve status`), and the local port (`docker ps`). Use the Tailscale name for the tests.
2. Check that the files on the server are the new ones: `~/homepage-config/custom.js` must contain `homelab edit`, and `~/homepage-config/custom.css` must contain `#hl-editbtn`. If not, report it as the first finding and stop.
3. Use Python Playwright with Chromium (`pip install playwright --break-system-packages` and `playwright install chromium`, or whatever works here). Use one script, `~/edit-test/run.py`, with one function per test below, so the tests can be run again.
4. Window size for the main run: 1440 by 900. Take a screenshot at every step that matters and name it with the test number.

## Tests

For each one write PASS, FAIL or BLOCKED, what was done, and what was seen.

**A. The button**

- **1.** Open the Home tab. The Edit button is in the tab bar, after the tabs, bell, search and icons. The "All services are healthy" pill is not there.
- **2.** Open the Stats tab, then the Links tab, then Customize. Say on which tabs the Edit button shows (it should show on every tab).
- **3.** Resize the window to 800, 700 and 600 wide. The button is gone at 700 and below.
- **4.** Scroll the Home tab to the bottom and back. Say if the Edit button stays in the bar at the top (it scrolls away with the bar) and that nothing else sits where it should be.

**B. Starting to edit**

- **5.** Press Edit. The login box appears over the page. Cancel closes it and nothing changes.
- **6.** Press Edit again, enter the password, press Enter. The button now says Editing, a bar with Save and Cancel shows at the bottom right of the window, and the handles show on cards and groups.
- **7.** Count the handles. The Navidrome group, the Calendar group, and the Customize and Terminal cards have none. Name every card and group that has a handle and every one that has not.
- **8.** Scroll the page down and up while editing. The Save and Cancel bar stays at the bottom right every time. Give its measured position at the top, middle and end of the page.
- **9.** While editing, the tab buttons are locked, clicking a card does not open its service, and the Jellyfin library and the music player do not react to the mouse.

**C. Moving**

- **10.** Drag one card into another group and back (do not save). Save stays off until something changes, and turns on after a move.
- **11.** Drag Jellyfin and Navidrome so they swap places. Say what the page looks like during and after the drag. Look for broken layout, overlapping cards, the Jellyfin library frame in the wrong place, red "Service Unavailable" boxes that were not there before, and the music player restarting.
- **12.** Count how many times the Navidrome player frame and the Jellyfin frame load again during one drag. Report the numbers.
- **13.** Drag a group (for example Monitoring & Management) to another place. Say what happens when it is dropped past the last group.
- **14.** Use the keyboard: focus a handle and press the arrow keys. The card or group moves one place at a time.
- **15.** Drag a card to near the top and bottom edge of the window. The page scrolls while dragging.
- **16.** Press Cancel. It asks once more (Discard changes?). Press it again. The page returns to its first arrangement and no file changed (`diff` against the backup).

**D. Saving**

- **17.** Swap Jellyfin and Navidrome again and press Save. The page reloads with the new order. Check `services.yaml`: the order changed and nothing else in the file did (compare the two files with `diff`). Check that the cards keep their widgets, ids and every other line.
- **18.** Open the Customize panel, Cards. The new order shows there, and Undo is offered. Do not press Undo yet.
- **19.** Run `sudo homelab-setup refresh`. Ask Brandon to type the sudo password if it is needed. After it, the saved order is still in place (the installer must not put the cards back).
- **20.** Move a group and save. Check the order of the groups in `settings.yaml` for the Home tab.
- **21.** Use Undo in the panel. The group order comes back in one step.
- **22.** Put everything back to how it was in the backup (swap Jellyfin and Navidrome back through Edit mode, then save). Show that `diff` against the backup has no difference in `services.yaml` and `settings.yaml`.

**E. Errors and edge cases**

- **23.** List the browser console errors and warnings from the whole run, with the page and the step. Separate the ones that also appear without Edit mode (open the page, do nothing, read the console) from the new ones.
- **24.** Wait until the panel login has run out (or clear the panel cookie), press Save. The login box comes back. The first password typed is accepted (no "The request is not valid."), and the save then goes through. Try it at least five times, because the old fault did not show every time.
- **25.** Press Save while the cards in the file differ from the page (change `services.yaml` by hand in the test by adding a harmless blank card through the panel in a second browser context, then Save in the first one). The save is refused with a clear message and nothing is lost.
- **26.** Reload the page in the middle of an edit with changes made. The browser asks before leaving.
- **27.** Load the page at 1024 and 768 wide, press Edit, move a card, cancel. Say if anything breaks.

**F. Added after the first live run** (the first run found that cards with the same name on Home and on Stats were mixed up by Save)

- **28.** Save on the Stats tab. Open Stats, press Edit, drag one card to a new place in its group, Save. Then compare `services.yaml` with the backup: only that card moved, and the cards on Home with the same names (Jellyfin, Downtify, Immich, Nextcloud) are still in their Home groups with their ids. Then put it back.
- **29.** Save a group move on Home. Drag one group to another place and Save. `services.yaml` must show no difference against the backup, and the group order for Home in `settings.yaml` changed. Then put it back.
- **30.** Save a card that has the same name as a card on Stats. Move Jellyfin (Home) into another group on Home and Save. The Stats copy (id `stat-jellyfin`) stays in Library Totals. Then put it back.
- **31.** Cancelled sign-in. With no panel login: press Edit, press Cancel on the login box, press Edit again. The login box comes back at once.
- **32.** Hold the pointer still. Start dragging a card, move to the bottom edge of the window and stop moving the mouse for two seconds. The page keeps scrolling. Let go, and it stops.
- **33.** Narrow windows. At 701, 768, 800 and 860 px wide, with and without Edit mode, the page has no sideways scroll and the whole Edit button is inside the window (on a very narrow window it may sit on a second row).
- **34.** Drop on the middle. In a group with several cards, drag a card exactly onto the middle of another one. It takes that card's place. Do this in a one-column group and in Media & Entertainment, where the cards sit side by side, and in both directions (a later card onto an earlier one, and the reverse).
- **35.** After a save, the page waits for Homepage. Move Jellyfin into Files & Photos and Save. Record the network requests of the reloaded page: there is no 403 or 400 for Jellyfin's widget or site monitor, and the page never shows Jellyfin in its old group. Then put it back.
- **36.** Group handle and fold arrow. In Edit mode on Home, at 1440, 1100 and 1024 px wide, take the box of each group's handle (`.hl-ggrip`), of its fold arrow (`.hl-gfold`) and of its name (`h2`). The handle must not overlap either of the other two in any group. Say where the handle sits (distance from the top and right edge of the group) and, at 1024 px, whether it comes close to the name of Monitoring & Management. Click the fold arrow of Network & DNS in Edit mode: the group folds and opens again, and Save stays off.

**G. Resizing** (added with Stage 2; the sandbox tests use a fake page, so these are the first checks on the real Homepage)

Take a backup of `custom.css` as well as `services.yaml` and `settings.yaml` before this section. Press Edit on Home at 1440 px wide unless a test says otherwise.

- **37.** Handles. Every card (except the Downloaders row), every group that has a group handle, and the clock and the weather show resize handles. The cards have eight handles (four sides and four corners), the groups the right edge, the bottom edge and the bottom right corner; the clock and the weather on the right edge only. The CPU, memory and other numbers of the top bar and the Downloaders row have none. The edge handles show a short line, brighter under the pointer. Navidrome and Calendar groups have no group handle. Say which cards have no handle or have one in a strange place (for example over a card's text or over the Jellyfin frame). The Navidrome player frame is wider than its card on purpose and is cut off at the card, so measure what is visible: the handle at the card edge must get the pointer (`document.elementFromPoint` on the handle's centre returns the handle), and the frame's own box being wider than the card is not a failure.
- **37b.** Cards that wrap (added with the independent resize). At 1440 and at 2000 px wide, on the Home tab, open Edit and in each of the groups Network & DNS, Monitoring & Management, Files & Photos and Calendar, and among the tiles of the Stats tab: (1) pull the right edge of one card wider. Only that card changes width, the others keep theirs, and the card at the far right of the row drops below once there is no room. (2) Pull the right edge of the card at the far right: it drops below the others and starts at the left. (3) Pull the left edge of the last card of a row towards the left: it takes the start of the row and the cards that were on its left drop below it nearest first; pull back in the same drag and the order is restored. (4) Pull the top edge: the card gets taller downwards. (5) Press Save, reload and compare with the preview: the rows must be the same. For Navidrome and Jellyfin (media group) say whether the two cards still sit side by side when neither is resized and whether the rules above also hold there. Say if anything is cut off, overlaps another card or a handle, or if the page gets a sideways scroll.
- **38.** Pull the corner of Tailscale outwards and inwards. The card follows the pointer to the pixel, the chip shows the size, the neighbouring cards move along, and the Save button turns on. When the card gets wider than its group, the group grows with it (to the pixel) and the card fills the group, so Tailscale and AdGuard end level on the right; the other groups move aside or down. Pull the card back in: the group must go back to its old width, and pull it out again: the group must be no wider than the card needs. Check with the browser tools that the chip equals the real box (width and height) at every step, and that width and height are whole pixels.
- **39.** Save it. The page reloads and the card and the group have the same size as in the preview (compare the boxes). `custom.css` has a `homelab sizes` block with a rule for the group (the card has no width of its own, only a height if it was changed), and nothing else in the file changed (`diff` against the backup shows only that block).
- **40.** Real cards with unusual content. Resize Jellyfin (it can hold a frame), Navidrome (its frame) and Immich (widgets) wider and taller. The content must not spill out of the card, and no sideways scroll appears. Say what each one looks like. Jellyfin and Navidrome sit in a group without a handle, so their width stops at the group and the chip says *full width*: check that nothing is saved for the width in that case (Save stays off when only that was tried). Save and reload once to see that the saved sizes look the same as the preview.
- **41.** Resize a group (Network & DNS) wider and taller with its handle. The cards inside stay in the group and the other groups move aside. Also try making it narrower than its widest card: the chip must show the width the group really stops at, not the width that was asked for.
- **42.** Clock and weather. At 1440 px resize the clock wider and narrower, then the weather. Look at the page at 1200 px and at 1479 px (the sizes apply) and at 1480 px, 1499 px, 1500 px and 1600 px (the clock and weather have no handles there and keep their automatic size, so the page must look exactly as it does without sizes) and say if anything is cut off or pushed out of the top bar, or if the page gets a sideways scroll. Also narrow and widen the window across 1480 px while editing: the handles go away and come back. At 1100 px the clock and weather must have their normal size and no handles, both when the page is loaded at 1100 px and when the window is narrowed from 1440 px to 1100 px while editing (an unsaved width must go away too, and come back when the window is widened again). Save, reload.
- **43.** Keyboard and reset. Focus a handle with Tab and press the arrow keys: the size changes by 20 px per press (right and left on the right-edge handle, up and down on the bottom-edge handle, all four on the corner). Double-click a handle: the size goes back to automatic at once, and after Save the rule for that item is gone from `custom.css`. When nothing is left, the whole `homelab sizes` block is gone.
- **44.** Move and resize together. Move Tailscale below AdGuard, resize Immich, and Save. Open the Customize panel and press Undo once: both the order and the size are back (the panel has no Redo).
- **45.** Survival and phones. Run `sudo homelab-setup refresh` twice: the saved sizes are still there. Load the page at 600 px wide: the saved sizes are not applied (cards are in their normal stacked layout, no sideways scroll). Load it at 701 px and 1024 px and say if anything breaks.
- **46.** Cancel and errors. Resize two things, press Cancel and *Discard changes?*: nothing is written (`diff` against the backup is empty). Resize one card, then in a second browser context remove that card in the Customize panel, then press Save in the first one: the save is refused with a message that tells you to reload, the page stays in Edit mode, and nothing is written. Then put everything back so `diff` against the backup is empty.

**H. Cards** (added with Stage 3a)

Take a backup of `services.yaml`, `settings.yaml` and `custom.css` first. Press Edit on Home at 1440 px wide. Card changes are written at once, so put everything back at the end (Undo in the Customize panel, one step per change) and compare with the backup.

- **47.** Pencils and Add card. Every card of an open group has a pencil next to its handle, and every open group has an Add card button next to its handle. The Customize card, the cards of Customize, Edit Links and Terminal have none, and neither do the Downloaders row, Metube and Downtify. Check with `document.elementFromPoint` at the middle of every pencil and Add card button that it returns that element itself (in the first run the pencil of every card below the first in a column was under the resize handle of the card above). Say if a pencil or button overlaps a handle, a card's text or the group name, at 1440, 1100 and 1024 px wide. A press on the pencil must not start a drag.
- **48.** Rename. Open the pencil of a card of your own (add one first in test 51 if there is none) and of a card that HomeLab fills in (Tailscale, for example). Change the name, the icon (use Choose and search for a name) and the short text, and press Save. The page reloads and opens Edit mode again by itself, with a message that the card was saved. Only that card changed in `services.yaml` (`diff` against the backup), its `id` is the same, and a size saved for it before still applies.
- **49.** Address. The address box of a card that HomeLab fills in is greyed out. For a card of your own it can be changed, and a status dot (siteMonitor) it had follows the new address.
- **50.** Remove. Remove a card of your own: the window asks once more, *Keep it* changes nothing, *Remove it* removes the card and Edit mode opens again. Remove a card that HomeLab fills in: the question says it can be restored from HomeLab's list. Remove the last card of a group: the question says the group goes too, and the group is gone from `services.yaml` and `settings.yaml`. Navidrome has no Remove button.
- **51.** Add. Add a card to a group with a name, an address and an icon. Try an empty name and a name that is already used: the window stays open and shows the reason, and nothing is written. Add a card from HomeLab's list into its usual group and, once, into another group. Cards already on the dashboard are greyed out.
- **52.** Save or Cancel first. Move a card without saving: the pencil and Add card show *Press Save or Cancel first* and open nothing.
- **53.** Undo and survival. Press Undo in the Customize panel once after each change: only the last change goes back. Remove a card that HomeLab fills in, run `sudo homelab-setup refresh` twice, and check that it is still gone. Put it back from HomeLab's list.
- **54.** Window. It opens centred, takes the colours of the page, closes with Escape and with a click on the dark area, keeps the Tab key inside, and Enter in a text box saves. It fits a window 700 px wide.

**I. Links** (added with Stage 3b-1)

Take a backup of `bookmarks.yaml`, `settings.yaml` and `custom.css` first. Press Edit on the Links tab at 1440 px wide. Link changes are written at once, so put everything back at the end (Undo in the Customize panel, one step per change) and compare with the backup.

- **55.** Controls. Every link has a pencil inside its right end and the link text stops before it. Every group of links has Add link and Edit group on the line of its name, left of the arrow, and the bar has Add group. Check with `document.elementFromPoint` at the middle of every one that it returns that element itself, and that none is cut off by the group or the edge of the window. Say what it looks like next to the Edit Links group and the Terminal group, which get nothing. Clicking a link does not open it.
- **56.** Change a link. Change the name, address, icon (use Choose), short label and description of one link and press Save. The page reloads and opens Edit mode again with a message. Only that link changed in `bookmarks.yaml` (`diff` against the backup); lines the window does not show are kept. Try an empty name, an empty address, a name that another link has, and a short label of seven letters: the window stays open and says why, and nothing is written.
- **57.** Remove a link. *Keep it* changes nothing. *Remove it* removes it. Remove the last link of a group: the question says the group goes too, and the group is gone from `bookmarks.yaml` and from the `layout` of `settings.yaml`.
- **58.** Add a link to a group, with and without a short label (it is made from the name when empty), then add a link with a name that is already used: refused with a reason.
- **59.** Edit group. Rename a group: its links stay, the page shows the new name, and `settings.yaml` has the new name in its `layout`. Try a name that another group has: refused. Remove a group: the question says how many links go with it; *Keep it* changes nothing.
- **60.** Add group. Make a group with a first link. It shows on the Links tab after the reload. Try a used group name and an empty one: refused.
- **61.** Window sizes. At 1200, 1024 and 800 px wide, the pencil, Add link and Edit group of every group do not overlap each other, the group name, the arrow or a neighbouring group, and the line of the hint in the bar names links on the Links tab.
- **62.** Undo and survival. Press Undo in the Customize panel once after each change: only the last change goes back. After a rename, remove and add, run `sudo homelab-setup refresh` twice and check that the links are as left. The link windows fit a window 700 px wide, and Escape and a click outside close them.

**J. Moving links** (added with Stage 3b-2)

Take a backup of `bookmarks.yaml`, `settings.yaml` and `custom.css` first. Press Edit on the Links tab at 1440 px wide. Put everything back at the end (Undo, one step per Save) and compare with the backup.

- **63.** Handles. Every group of links has a handle at the right end of its name line, left of the arrow, and Add link and Edit group sit left of it. Check with `document.elementFromPoint` at the middle of every handle, Add link and Edit group that it returns that element itself, and that nothing overlaps the name, the count or the arrow at 1440, 1200, 1024, 800 and 701 px. Every link has the grab cursor, and every group has a dashed outline.
- **64.** Move inside a group. Drag a link to another place in its group: the link follows the pointer, the others make room, and the Save button turns on. A click on a link without moving it does not turn it on. Save: the page reloads with the new order, only the order changed in `bookmarks.yaml` (`diff` against the backup), and each link keeps its icon, short label and any other line. One press of Undo takes it back.
- **65.** Move into another group. Drag a link into another group, above, between and below its links, and onto the group's name line. Save. The link is in the new group, `bookmarks.yaml` shows it there, and its colour matches that group's links (look at the page). Undo takes it back.
- **66.** Last link. Drag the only link of a group into another group (add a group with one link first if there is none). The empty group stays on the page until Save. Save: the group is gone from `bookmarks.yaml` and from the `layout` of `settings.yaml`. Undo brings the group and its entry back.
- **67.** Move a group. Drag a group by its handle above and below the others, in the two-column layout. Save. The new order shows on the page after a reload, in `bookmarks.yaml` and in the `layout` of `settings.yaml`, and the links inside are the same. Undo takes it back.
- **68.** Cancel and warnings. Move a link, then press Cancel and *Discard changes?*: nothing is written. Move a link and press the pencil, Add link, Edit group or Add group: each says *Press Save or Cancel first* and opens nothing. The moved link can still be dragged again.
- **69.** Keyboard. Focus the pencil of a link and press Shift with the down and up arrows: the link moves one place, goes into the next group past the end of its group, and the focus stays on the pencil. Focus a group handle and press the arrow keys. Save keeps the result.
- **70.** A stale Save. Open the Links tab in Edit mode in one window and, in a second browser context, add a link in the Customize panel. Then move a link in the first window and press Save: it is refused with a message that says the links were changed, the page stays in Edit mode, and only the second window's change is in `bookmarks.yaml`. Then put everything back.
- **71.** Survival. After a Save of moves, run `sudo homelab-setup refresh` twice and check that the order is as saved. Edit a link's name with the pencil afterwards and check that the order stays.

**K. Look: themes** (added with Stage 3c-1)

Take a backup of `settings.yaml`, `custom.css`, `.panel-themes.json` and `.panel-schedule.json` first (a file that does not exist is fine). Press Edit on the Home tab at 1440 px wide, then **Look**. Put everything back at the end (Undo, one step per Save; delete the themes you made) and compare with the backup.

- **72.** The drawer. Look opens a drawer on the right with ten theme tiles (name, short text, a small preview in that theme's own colors, checked with `getComputedStyle`), the picture box, Your Themes (only when there are some), *Make a Theme from These Settings* and Day and Night. It sits above the bottom bar and does not overlap it, also when the bar's message is long. Look again or Close shuts it. Check at 1440, 1200 and 1024 px, and that the buttons below the fold can be reached by scrolling the drawer.
- **73.** Preview. Choose three themes one after another. Each shows on the page behind the drawer within a second (colors, glass, shapes, the picture), the chosen tile is marked, and Save turns on. Nothing is written: `custom.css` and `settings.yaml` are the same as in the backup.
- **74.** Cancel. After choosing a theme, Cancel and *Discard changes?*: the page reloads with the old look, and no file changed.
- **75.** Save. Choose a theme and Save. The page reloads with the theme, `custom.css` and `settings.yaml` have changed (the picture is in `settings.yaml`), and Look shows that theme as chosen with Save off. One Undo in the Customize panel takes it back.
- **76.** The picture box. With the box cleared, choose a theme and Save: the colors change and the picture stays. With the box ticked, the picture changes too.
- **77.** Your themes. Make a theme with Look and Background Picture ticked: it appears under Your Themes with chips, and `.panel-themes.json` has it. Rename it. Use it after choosing another theme: its colors and picture come back as a draft. Try an existing name: the message in the bar says it is taken. Delete it.
- **78.** A theme with layout or cards. Make a theme that also contains the layout and the picture (wait about 15 seconds: Homepage restarts), change the layout, then use the theme: a window explains that it is written at once and that Undo takes two steps. After the reload the layout is back and the theme's picture shows (no 404 for `/images/theme-my-*.jpg` in the console). Two Undo presses take it back. Delete the theme after it was saved with Save: the picture file stays while the dashboard uses it.
- **79.** Day and Night. Tick the box, choose fixed times and two themes: Save turns on, and nothing is written yet. Save: `.panel-schedule.json` is enabled with those times and the dashboard switches theme. Open Look again: the box is ticked and Save is off. Clear the box and Save: it is off in the file.
- **80.** Unsaved changes. After choosing a theme, the pencil on a card says to press Save or Cancel first. A move of a card and a theme chosen together are kept by one Save.

**L. Look: colors and shape** (added with Stage 3c-2a)

Take a backup of `settings.yaml` and `custom.css` first. Press Edit on the Home tab at 1440 px wide, then **Look**, then **Colors** or **Shape** at the top of the drawer. Put everything back at the end (Undo, one step per Save) and compare with the backup.

- **81.** Sections. The drawer has *Themes*, *Colors* and *Shape*. Colors has four color fields (a picker, a hex box and swatches each), Card Tint, the glass sliders, Light or Dark Look, Text Style, How Strong the Colors Are, Card Depth and a color row for every tab. Shape has four sliders. Reset All Settings is below each. The drawer does not overlap the bar, also at 1024 px, and the lower controls can be reached by scrolling the drawer.
- **82.** Preview. Move *How Round the Corners Are* and *Darkness Over the Picture*: the cards on the page behind the drawer change as the slider moves, the number next to the slider follows, and Save turns on. Nothing is written: `custom.css` and `settings.yaml` are the same as in the backup. Move the slider back to its first value: Save turns off again.
- **83.** Colors. Type `#ff0000` in the Main Color box: the active tab and the icons turn red at once, and so does the edge of a card you point at when that card has no color of its own. Type a wrong text such as `red` and leave the box: it goes back to the last good color. Click a swatch of Text Color: the text on the cards changes. Choose a color for one tab with its picker: the open tab changes at once, the others after Save. Save: the page reloads with these colors and Look shows the saved values with Save off.
- **84.** Card Tint and glass. *No Tint* hides the glass style and the glass sliders, and the cards lose their colored layer. *Tint On* brings them back. *Transparent* shows *How Transparent*, *Tinted* shows *How Solid the Glass Is*. Check light with *Light*, and a text style with *Monospace*: the page uses the font. Cancel and *Discard changes?* puts all of it back.
- **85.** Many quick changes. Drag a slider quickly back and forth and press Save at once: the value in `custom.css` is the last one shown. Reopen Look: the slider shows that value.
- **86.** Reset All Settings. Cancel in the question changes nothing. Reset All Settings then writes the defaults at once: `custom.css` loses the saved values, the message in the bar says the defaults are back, and Save is off. A slider can be moved after that and saved. One Undo in the Customize panel brings the earlier look back.
- **87.** Together. Move a slider and a card, then press Save: one Save keeps both, and one Undo takes back the last change in the Customize panel only. The pencil of a card says to press Save or Cancel first while a slider has been moved.
- **88.** Survival. After a Save, run `sudo homelab-setup refresh` twice: the look is as saved.

**M. Look: background and card colors** (added with Stage 3c-2b)

Take a backup of `settings.yaml`, `custom.css` and the `images` folder first. Press Edit on the Home tab at 1440 px wide, then **Look**, then **Background** or **Card Colors**. Put everything back at the end (Undo, one step per Save; remove the test picture) and compare with the backup.

- **89.** Background section. It shows the picture in use, *Upload a Picture...*, the web address box, four sliders (Picture Blur, Picture Brightness, Picture Color, How Much Picture Shows) and *Restore Default Sliders*. The drawer does not overlap the bar at 1440 and 1024 px.
- **90.** Sliders. Move each slider: the picture on the page behind the drawer changes at once (blur, brightness, color, how much shows), the numbers follow, and Save turns on. Nothing is written. Cancel and *Discard changes?* puts the page back. Save writes the four values to `settings.yaml`, and Look shows them again with Save off.
- **91.** Web address. Type the address of a real picture and press *Use This Address*: it shows in the drawer and on the page, and Save turns on. Save writes it to `settings.yaml`. A wrong text such as `javascript:alert(1)` is refused with a message.
- **92.** Restore Default Sliders. After changing the sliders, the button sets them to Medium, 42%, 60% and 80%. Save keeps them.
- **93.** Upload. With unsaved changes, choosing a file says to press Save or Cancel first and writes nothing. After Save, upload a small JPG or PNG: the bar says the picture is saved and the dashboard restarts, the page reloads (wait up to 30 seconds) and the new picture shows. `settings.yaml` names `/images/background-...`, the file is in the `images` folder, and there is no 404 for it in the console. One Undo in the Customize panel takes it back. A text file renamed to `.png` is refused with a message, and a file over 14 MB is refused before it is sent. Nothing changes in either case.
- **94.** One color for everything. Choose a color: the badge says *On*, every card, tile and bookmark takes the color on the tab that is open, and the single rows say *All Color*. *Turn Off* brings the old colors back. Save keeps it.
- **95.** Single colors. Open *Service Cards*, choose a color for one card: its badge says *Custom* and the card changes on the Home tab. *Reset* puts it back. *One Color for All Below* with *Apply* gives every card in the list that color and *Set All to Default* removes them. The same for Stats Tiles, Calendar and Bookmarks (the Stats and Links tiles show only on their own tab, so check them after Save). A list stays open when you change something.
- **96.** Labels and style. Set a text color and an icon color for one label and the icon style *Circle Badge*, and a Color Style of *Solid*. Reset the text color of that label only. Save: the page shows the styles after the reload and Look shows the saved values with Save off.
- **97.** Together and survival. Move a picture slider, a card color and a card in the layout, then press Save once: all three are kept, and one Undo takes back the last panel change only. After a Save, run `sudo homelab-setup refresh` twice: the picture, the sliders and the colors are as saved.

**N. Fixes of delivery 28**

Take a backup of `settings.yaml` and `custom.css` first. Everything here ends with Cancel or Undo, and the files must equal the backup at the end.

- **98.** One color asks first. In Look, Card Colors, give one card a color of its own, then choose a color for *One color for everything*. A question *Clear Single Colors?* appears once. Cancel keeps the single colors, and choosing another color does not ask again. After *Turn Off*, choosing a color asks again. *Clear Single Colors* gives every row *All Color*, and Save writes only `paintAll`.
- **99.** The bar. The text left of Save and Cancel is one short line on Home, Stats and Links (no more than 14 words) and does not cover the cards. *Editing* and *Look* have a visible gap of about 10 px between them.
- **100.** Group names. On the normal dashboard, press the name of a group on Home (for example *Files & Photos*) and on Links (for example *Entertainment*): it folds and opens like the small arrow, with a pointer cursor over the name. The same while editing. Folding is not a change (Save stays off). Check the *Customize*, *Terminal* and Stats groups too.
- **101.** Metube and Downtify. While editing, press the *Downloaders* row: it opens (it did nothing before). Metube and Downtify now have a pencil, Downloaders does not. Open the pencil of Metube: the window shows its name, icon and text, and Cancel closes it.
- **102.** Graph pop-ups. On Stats, point at the Docker CPU graph and the Docker memory graph near their right and lower parts: the pop-up lies over the *Updates* tile and the groups below, not under them. Check Temperature and Jellyfin plays per day as well.

**O. Delivery 29: tabs, wider cards, player height, Calendar bottom**

Take a backup of `settings.yaml`, `custom.css`, `services.yaml` and `bookmarks.yaml` first. Every step ends with Cancel, and the files must equal the backup at the end.

- **103.** Tabs. On Home press Edit, then press *Stats*: the tab opens, Edit mode stays on (the bar shows), Save is off, and the groups of Stats have their handles. Press *Links*, then *Home*: the same. Now move a card on Home without saving and press *Stats*: nothing changes and the bar says *There are changes that are not saved yet*. Cancel (twice) and the page reloads. Then open a tab and move something at once, without waiting: after about a second Save turns on, and a second tab press is refused with the same message. A move made in the very first moment after the tab press (keyboard: focus a card's handle and press an arrow key right after pressing the tab) is refused with *The tab is still opening* and the bar then says *The tab is open now. Try again.*, or it is counted. It is never lost without a word. A move made about a second after the press is counted.
- **104.** Navidrome player. With the player open, in Edit mode pull the bottom of the Navidrome card down by 200 px: the player grows with it, down to the bottom of the card, and nothing is empty below it. Do it again by pulling the Jellyfin card down instead (the card beside it): the player of Navidrome grows too. Close the player with its arrow, also while editing: it slides shut and the Navidrome card becomes a slim bar, whatever height it was given, while Jellyfin keeps its own height beside it. Open it again: the card has its height back. Do the same after pulling the Navidrome card itself taller: closing still gives a slim card, and opening gives the pulled height back. Cancel.
- **105.** Whole row. In Edit mode pull the right edge of the Navidrome card to the right, past the middle of the way: the size shows *whole row*, and Jellyfin moves below it. Let go, press Save, and the page reloads with Navidrome on the whole row and Jellyfin below it. `custom.css` has `grid-column: 1 / -1` on `#navidrome-card`. Do the same for Jellyfin. Take both back: pull the edge back (or double-click the handle), Save, and the two sit side by side again.
- **106.** Pushed groups. At about 1440 px, in Edit mode, pull the right edge of *Network & DNS* to the right until *Monitoring & Management* drops to the next row: *Files & Photos* stays below it, on its own row, and does not move up beside it. Pull *Monitoring & Management* wider instead, so it drops: the same. Save and reload: the saved page has the same rows. Double-click the handle to take the width back, Save.
- **107.** Calendar. At the end of the page *Calendar* and *Files & Photos* end the same distance below their last card (8 px). Pull the bottom edge of *Calendar* down: it ends the same way as a group of the same height.
- **108.** Label at the edge. On Stats start dragging the *Music Library* group by its handle at the right: the floating label stays whole inside the window.

**P. Deliveries 33 and 34: Motion and Icons, Quick Launch, Names**

Take a backup of `settings.yaml` and `custom.css` first. Every step ends with Cancel, and the files must equal the backup at the end.

- **109.** Sections. In Look the row at the top shows eight buttons: Themes, Colors, Shape, Background, Card Colors, Motion and Icons, Quick Launch, Names. The first choices are *Subtle* and *Glass Plates* (unless changed before).
- **110.** Motion and icons. Choose *Lively*: the cards lift more when pointed at and the glow behind them is stronger. Choose *Off*: no lift, no glow. Choose *Plain*: the icons lose their glass tile. Save stays on while any of these is not saved, Cancel puts everything back.
- **111.** Quick launch. Choose *Off*, Save: the row of icons next to the search icon is gone after the page reloads. Choose *Choose Cards*: the cards are listed (not *Navidrome* and not *Downloaders*, which the row never shows). Tick three, Save: the row shows those three in the order ticked, and Look shows them ticked again. Ticking a 13th card (if there are that many) says *Up to 12 cards can be in quick launch* and does not tick it. *Most Visited* brings the usual row back.
- **112.** Names. Type a name in *Main Pool Name*: it shows at once on the main drive tile in the stats bar. Type a name in *Backup Pool Name*: it shows on the backup tile, and the main drive tile stays (this was missing in delivery 33). Type a name with a `<` in it: the bar says that name cannot have these characters and Save stays off, and the message goes again when the name is valid. Type the original name (for example *Main Pool*): it is not a change. *Restore Original Names* clears the three boxes. Save and reload: the names are as saved at 1440, 1100 and 700 px. There is no *Server Name* box any more.
- **113.** Name at the top. Untick *Show a Name* and the box below it turns grey. Save: the top of the page no longer shows the name. Tick it again, type a name, Save: the name shows after the reload. Leave the box empty: the admin name shows.

**Q. Delivery 35: Logo, Time Zone and City, no Server Name**

Take a backup of `settings.yaml`, `custom.css` and `widgets.yaml` first. Every step ends with Cancel or Undo, and the files must equal the backup at the end.

- **114.** Sections. In Look the row at the top shows ten buttons, the last two being *Logo* and *Time Zone and City*. *Names* has only the two drives and the name at the top (no server name). The two drive names still show at once on their tiles in the stats bar, and the backup name keeps both tiles.
- **115.** Ready-made logo. In *Logo* choose one of the ten pictures: it shows at the top left of the page at once, before Save, and the box *Show the Logo* is ticked. Change the color of the ready-made logos: the ten pictures change color and the chosen logo follows, and its name (for example *House*) stays. After Save and Look opened again, the name is still there. Choose a picture from your computer instead: the name becomes *Your picture*. Move *Logo Size*: the logo grows and shrinks on the page. Type a link: Save keeps it. Cancel puts the page back.
- **116.** Your picture. Choose a small PNG or JPG from your computer: it becomes the logo. A text file is refused with a message and nothing changes. Type a web address that is not a picture address (for example `abc`): the bar says to type an address that starts with http:// or https:// and nothing changes.
- **117.** Hide and show. Untick *Show the Logo*: the logo goes from the page at once. With *Show a Name* ticked in Names, the name shows alone. Save, reload, and Look shows the same. Tick it again and Save: the logo and the name show side by side.
- **118.** Time zone and city. In *Time Zone and City* type a time zone from the list (for example *America/Chicago*) and search a city (for example *Chicago*), choose it, and press *Save Time Zone and City*. The bar says to reload the dashboard. `widgets.yaml` has the new `timeZone` and the new `label`, `latitude` and `longitude`. Before you reload, a look change that was waiting (for example a corner slider) is still waiting and Save still keeps it; a reload drops changes that were not saved. Then reload: the clock and the weather card show the new place. One Undo takes the place back.
- **119.** Refusals. Type *Mars/Olympus* as time zone and press the button: the bar says it is not a valid time zone and `widgets.yaml` is unchanged. Search for *Nowhereville*: the window says no city was found.

**R. Delivery 39: links and charts resize, colors, the Layout and Group windows, and the old screens gone**

First run `sudo homelab-setup upgrade` once (it takes the Edit Links group out of `settings.yaml` and `services.yaml`). Take a backup of `services.yaml`, `settings.yaml`, `bookmarks.yaml`, `custom.css` first and put everything back at the end (Undo in the Customize panel, one step per change; moves and sizes are one step per Save). 1440 px wide unless a test says otherwise. Every PASS needs a screenshot, and every size or color test needs a look at the saved `custom.css` blocks (`homelab sizes`, `homelab colors`) as well.

- **120.** The old screens are gone. The Customize panel has the tabs Drives, Upload, Backups and Updates only, opens on Drives, and has Undo, Open in New Tab and Log Out at the top right, with no Save. `#layout`, `#cards` and `#links` fall back to Drives. The Links tab has no Edit Links box, `settings.yaml` has no `Edit Links` group, `services.yaml` has no `linkedit-card`, and the Customize tab still shows the Control panel and the Terminal.
- **121.** Links, size. On the Links tab press Edit. A link has handles on all four sides and corners, and so does a group of links. Make one link wider by its right edge: it gets its own width and the links after it wrap below (the far right one first). Make it wider by its left edge: it takes the start of its row and the links that were on its left drop below it, nearest first. A link at the right end of its row that is widened drops below the others and starts at the left. Save, reload: the same picture, and the `homelab sizes` block has a `link:` line for it.
- **122.** Links, group. Make a group of links wider and taller on every side. The handles are not hidden by the group's edge (the group clips its content normally; in Edit mode they must be reachable) and the handle of a neighbour does not take the pull. The groups that no longer fit wrap to the next row. Save, reload, check `bgroup:` lines. Double-click a handle: the automatic size comes back and the line leaves the block.
- **123.** Links, keys. Focus a handle of a link and press the arrow keys: the width changes by 20 px each press and the size shown follows.
- **124.** Charts. On the Stats tab press Edit. Each of the four charts (Docker CPU, Docker memory, temperature, plays; some may be missing if the lab has no data) has a handle at the top, a pencil and the eight resize zones. Drag a chart to another place: the others make room, and the order after Save and a reload is the order shown. Resize one chart by its sides and corners and Save: the size stays after a reload and after the next data refresh (wait a minute while editing: a chart that is drawn again keeps its unsaved size and place).
- **125.** Charts, keyboard. Focus the handle of a chart and press the arrow keys: it moves one place. Move it back to where it was: the saved block has no order line for the charts (check that `o` is gone).
- **126.** Chart window. The pencil of a chart opens a window with only a Color field. Pick a swatch and Save: the chart is tinted after the reload. *Default* takes the tint away.
- **127.** Color field. Open the pencil of a card, of a link, of a group of links, and the *Edit group* window of a group of cards: each has a Color field with eight swatches, *Default*, and a color picker. Pick a color, rename the item in the same window, and Save: one reload, the new name, the color kept (`color:` lines in the `homelab colors` block use the new key), and Undo in the panel takes name and color back together (one step for the window).
- **128.** Colors, look. Does the tinted card stay readable in the theme that is active? Look at a dark and a light theme and say if text is readable on the tint. Check that the cards of other groups did not change.
- **129.** The stats tiles and the calendar have no pencil. Their colors are in the Look drawer under *Card Colors*. Change one there and see that it still works.
- **130.** Layout window. *Layout* in the bar opens *Tabs and groups* with one box per tab and one row per group. Add a tab called *Test*, move the Media group to it with its tab menu, and press *Save the layout*: one reload, Edit mode opens again, the tab *Test* is in the tab bar with the group, and `settings.yaml` has `tab: Test` for the group. A tab with no group is not kept (the window says so).
- **131.** Layout window, order and names. Rename a tab, move a tab left and right, move a group Up and Down, and Save: the tab bar and the group order match the window. Undo once: everything goes back as one step.
- **132.** Layout window, shapes. Set one group to *Cards in a row*, columns 3, and another icon (use *Choose*). Save: `settings.yaml` has `style: row`, `columns: 3` and the icon, and the group looks like that after the reload. On the Links tab the window offers *Groups in a row* (the Home tab does not). Set it to 3 and Save: the groups of links sit three in a row at 1440 px.
- **133.** Layout window, refusals. An empty tab name and a name that exists are refused with a reason and nothing is written. Cancel and Save without a change write nothing (`diff` against the backup, and Undo is unchanged).
- **134.** Edit group. Every open group of cards has *Edit group* beside *Add card* (not the Customize and Terminal groups; the groups that HomeLab fills in show only icon and color). Rename a group: its cards stay, and the sizes and colors saved for the group move to the new name. Remove a group: the question says how many cards go with it, *Keep it* changes nothing, and Undo brings the group back.
- **135.** Card window, group. Open the pencil of a card, pick another group in *Group*, Save: the card is at the end of that group after the reload. Pick *A new group...*, give it a name and a tab: the group is made on that tab. An empty name for the new group is refused.
- **136.** Card window, dot and key. A card that is not filled in by HomeLab has the *dot* tick; a card with a key or a password (Tailscale, Immich, AdGuard Home and others) has a box for it. The box starts empty and says whether a key is saved. Type a new key, Save, open the window again: it says a key is saved and never shows it. The key is not in any screenshot or in the report.
- **137.** Add card. The Add card window has the *Group* choice (existing group, or a new group and its tab), the dot tick, and in the list pane the button *Put HomeLab's Cards Back*.
- **138.** Put HomeLab's cards back. Hide one of HomeLab's own cards (Remove on Speedtest Tracker, say) and, on the Stats tab, nothing else (the small tiles have no pencil). Then press *Put HomeLab's Cards Back* in the Layout window. It asks first; *Cancel* changes nothing. *Put Them Back* shows the hidden card again in its own group and keeps the cards you added. A card of an app that is still on the page keeps its address and key. A card of an app that was removed comes back without its key (the box in its pencil window says so). Undo takes the whole step back in one step.
- **139.** Phone. At 390 px wide there is no Edit button, and the dashboard looks as before (no Edit Links box, nothing left over where it was).
- **140.** Survival. After all the changes run `sudo homelab-setup refresh` twice: sizes, colors, the layout and the cards are as left. Then put everything back (Undo, or restore the backup) and show the final `diff -r`.

## Report

Write `~/edit-mode-report.md` with:

1. A short summary: how many tests passed, failed and were blocked, and the three most important findings.
2. A table of all tests with the result.
3. For every FAIL and every odd thing you saw: the steps, what was expected, what happened, the screenshot name, the console message if any, and your guess at the cause in one line. Do not fix anything.
4. The dashboard address, the window size, the browser version and the commit of `~/My-Home-Lab` (`git log -1 --oneline`).
5. The result of the final `diff` against the backup.

Finish by saying where the report and the screenshots are.

## S. Fixes after the first live run (edit-mode-40)

Retest these. Take the screenshot after each step as before. Do not print any key or password.

- **S1.** One Undo for one window (127). Open the pencil of a card, a link, a group of links and the *Edit group* window of a group of cards. In each, rename and pick a color, then Save. Press Undo in the panel once: the name and the color are both back. Do the same on the Links tab with one Save that moves a link and makes another wider (121): one Undo takes both back.
- **S2.** Handles (37, 122, 124). On Home, Stats and Links, ask `document.elementFromPoint` at the middle of every resize handle of every card, chart, link and group of links: each must return the handle itself. The top handle of a card is its left part and the bottom handle its right part (the move handle sits in the middle of the top edge). On Links, pull the bottom of Entertainment: only Entertainment changes. On Home, pull the bottom of Immich: Immich resizes and nothing moves.
- **S3.** Put the cards back (138, 50). As in 138 above, with Speedtest Tracker and also with Tailscale and Immich.
- **S4.** Layout window icon (132). Choose an icon with *Choose* for one group, Save: the icon is in `settings.yaml` and shown after the reload.
- **S5.** No pencil on the small Stats tiles and the calendar (129). Their colors are in the Look drawer.
- **S6.** Group order (131). Move *Media & Entertainment* down in the Layout window and Save: the Home tab shows it there. Move it back up: it is first again. `settings.yaml` lists it first after `sudo homelab-setup upgrade` has run once.
- **S7.** Chart order lines (125). Save a new chart order, reload, move the charts back to the order they are drawn in (Docker CPU... as the page first shows them), Save: the `homelab sizes` block has no `o` for any chart.
- **S8.** Drops (34, 65). Drop a card exactly on the middle of another in Media & Entertainment and in a one-column group, in both directions: it takes that card's place. Drag a link into another group and below its last link (also just below the group's bottom edge): it goes last.
- **S9.** The bar (61, 99). On Home, Stats and Links the text in the bar is one line, and on Links it says *links*.
- **S10.** Light theme (128). Give a card and a link yellow, in the light theme: say the text color and the box color of the card (computed values) and whether the text is readable.

## T. Fixes after the second live run (edit-mode-41)

Retest these. Take the screenshot after each step as before. Do not print any key or password.

- **T1.** Wide pages (S6). Move *Media & Entertainment* down in the Layout window and Save. At 1200, 1440, 1500, 1700 and 2300 px wide the Home tab shows the groups in the order of the window, with Media & Entertainment as wide as the page in its own place. Say the top of each group at each width. Move it back up: it is first, beside the other groups, at every width. Check the calendar is not cut off.
- **T2.** One-column drops (S8). In Network & DNS drag the last card onto the middle of the first one: it takes the first place. Repeat upward and downward in Media & Entertainment and with the Downloaders row. If it still fails, write down for the first card: its box, `getComputedStyle` of the list (display, flex-flow, grid-template-columns) and the pointer position.
- **T3.** Handles and buttons (S2). As S2 on Home, Stats and Links, now at 1200, 1440, 1500 and 1700 px: every resize handle, Edit group and Add card returns itself at its middle. Say any that do not, and the gap in pixels between the two groups concerned.
- **T4.** The player at the bottom. With Media & Entertainment moved down, reload Home: it opens at the top, not at the login of the player. Scroll down by hand: the page scrolls normally.
- **T5.** Remove the Speedtest card: the question says it comes back from HomeLab's list. Put it back with Add card and say where it lands in the group.
- **T6.** Put everything back with Undo and compare with the backup as before.

## U. Fixes after the third live run (edit-mode-42)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive.

- **U1.** Add from the list. Remove the Speedtest card, then *+ Add card*, *From HomeLab's list*, tick *Speedtest Tracker*, *Add the ticked cards*. The message says the card has no key yet. In `services.yaml` the lines `# >>> homelab stats >>>` and `# >>> homelab calendar >>>` have no word `customized` after them (compare before and after, do not print any key). Undo twice (the add, then the remove): the card is back with its own key.
- **U2.** Remove question. For Speedtest: the question says Undo brings it back as it was and the list brings it back without its key.
- **U3.** Wide page, Media moved down. At 1500, 1700 and 2300 px: no group sits alone in half a row. Say the top, left and width of every group.
- **U4.** Load with Media moved down, at 1440 and 1200 px. Sample `#inner_wrapper.scrollTop` every 50 ms for 4 s: it never goes above 0 for more than 300 ms. Then run `document.getElementById('inner_wrapper').scrollTop = 500` after 5 s: it stays at 500.
- **U5.** Undo everything and compare with the backup as before.

## V. Fixes after the fourth live run (edit-mode-45)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive.

- **V1.** Cold load (U4). With Media & Entertainment moved down, open the Home tab in a fresh browser at 1440 and 1200 px (no cache). Sample `#inner_wrapper.scrollTop` every 50 ms for 8 s: it stays at 0. Then run `document.getElementById('inner_wrapper').scrollTo(0, 700)` from a script 6 s after the load: it stays at 700.
- **V2.** Handles after a group is made taller. Pull the bottom of Network & DNS down by 150 px, then ask `document.elementFromPoint` at five heights of its right-edge handle: each returns Network's own handle, not a handle of a card of another group. Pull Network wider with it and say that Network changed and nothing else.
- **V3.** Calendar. Drag the Calendar group by its handle above Monitoring & Management (wide and narrow), Save: the page draws Calendar there after the reload. Say its top and the top of the group it was moved above. Move it back.
- **V4.** The size chip. Pull the bottom edge of Tailscale and of Network & DNS: the height in the chip equals the height of the box from `getBoundingClientRect` (say both numbers). Same for a link.
- **V5.** Undo everything and compare with the backup as before.

## W. Fix after the fifth live run (edit-mode-46)

Retest this. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive.

- **W1.** Cold load (V1) again, 6 loads in new browsers at 1440 and 1200 px with Media & Entertainment moved down. Before the script scroll, `#inner_wrapper.scrollTop` stays 0. Then run `document.getElementById('inner_wrapper').scrollTo(0, 700)` at 3 s, 6 s and 9 s in different loads: it stays at 700 at 50, 500, 1000 and 2000 ms, also in the first load after a pause. Say the highest scrollTop before the script scroll.
- **W2.** Undo everything and compare with the backup as before.

## X. Layout window (edit-mode-47)

- **X1.** Open Layout in edit mode and take a screenshot of the first group rows. The "Columns" box has the same dark look as the other boxes and shows the whole word. Say its width.

## Y. Free-size groups, lock, drop marker and drive check (edit-mode-48)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive.

- **Y1.** Drop marker. Drag a card and a group in edit mode: the place where the item will land has a dashed accent outline. Screenshot while dragging.
- **Y2.** Lock. Open the edit window of Network & DNS, tick the lock box, save: the group has no drag grip and cannot be dragged. Reload: it is still locked in the same browser. Untick it and save: the grip is back. Do the same for one link group.
- **Y3.** Free size at 1600 px. Pull Network & DNS by its right edge to 400 px, Save, reload: the width is kept and the groups beside it flow in the same row (several groups per row). Say the width from `getBoundingClientRect` before and after the reload.
- **Y4.** Handles. At 1440 px, every group shows handles on all four edges and corners, including Media & Entertainment and Calendar. Ask `document.elementFromPoint` at the centre of each handle of two touching groups: each returns its own handle.
- **Y5.** Left and top handles. Pull the left handle of a group at the end of a row 60 px to the left: its width grows, the order of the groups stays and its right edge stays. Pull the top handle of a group 120 px up: the group gets taller, its top stays where the row puts it.
- **Y6.** Main pool check. Open the bell: no item named `pool:main-missing` or `pool:main-drive-missing` while both drives are mounted. Run `homelab-alerts` check output once and say the lines for the pool. Do not unmount anything.
- **Y7.** Undo everything and compare with the backup as before.

## Z. Fixes after the ninth live run (edit-mode-49)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive.

- **Z1.** Main pool check. Open the bell and run `homelab-alerts show`: there is no line about the Main Pool while both drives are mounted. Say the output.
- **Z2.** Left handle. At 1440 px pull the left handle of Files & Photos 100 px to the left: the order of the groups is the same, the width grows, the right edge is the same as before (say both numbers). Cancel it.
- **Z3.** Top handle. Pull the top handle of Network & DNS 120 px up: the group is taller, its top is the same as before (say both numbers). Cancel it.
- **Z4.** Drop marker. Drag a card and a group again and take a screenshot: the item has a thick dashed outline and a glow in the accent colour that is easy to tell from the dashed outlines of the other groups.
- **Z5.** Undo everything and compare with the backup as before.

## AA. The bell after an upgrade (edit-mode-50)

- **AA1.** Right after `sudo homelab-setup upgrade` finishes (do not wait for the schedule), open the bell: it shows the result of the new version at once, and `images/alerts.json` was written at the time of the upgrade. Say both times. Do not press the Refresh button.

## AB. Handles, flowing layout and cancel (edit-mode-51)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive.

- **AB1.** At 1440 px, open Edit on the Dashboard, Links and Stats tabs: no item has a handle on its top edge (n, ne, nw). Say the count of handles per kind.
- **AB2.** Left handles. Only the last group of a full row (and the player cards) has left handles; pull one 60 px to the left: the width grows, the order is kept and the right edge does not move. Items that are not last in a row show no left handle.
- **AB3.** At 1600 px open Edit: the groups are in rows that wrap and the hint says so. Pull Network & DNS by its right edge: the other groups of its row share the room that is left (they change width), the row stays full and the order is kept. Pull its bottom edge: nothing else moves.
- **AB4.** Drag a card and press Escape before letting go: the card is back in its group and Save stays off. Drag a group and let go outside the groups: it is back in its place.
- **AB5.** Make a card wider than its group so the group grows, then double-click the handle: the card and the group have their old size.
- **AB6.** While pulling a handle, the size shown equals the real box size (compare with `getBoundingClientRect`).
- **AB7.** Undo everything and compare with the backup as before.

## AC. Left handles on players only and drop preview (edit-mode-52)

- **AC1.** At 1440 px, on Home and Stats, left handles (w, sw) are shown only on the last group of a full row and on Navidrome and Jellyfin. Downtify, Coming Up and the Stats tiles have none.
- **AC2.** Hold Files & Photos by its grip, take it over Network & DNS (the order changes), then move it out to the tab bar: while it is outside, the page shows it at its old place; let go there and the order is the old one and Save is off.
- **AC3.** Do the same with a card (Speedtest) held outside all groups, and with a link on the Links tab.

## AD. Widths as a share of the row (edit-mode-53)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Save only where the step says so, and Undo it at the end of the step.

- **AD1.** At 1440 px pull Network & DNS by its right edge 120 px wider and Save. In `custom.css` the rule ends with `/* group:Network & DNS|N% */` and its width is `calc(100% * N / 100)`. Say N.
- **AD2.** After the reload, at 1200, 1440, 1600 and 1920 px, the width of Network & DNS divided by the width of its row is N per cent (within 1 per cent). Say the four numbers.
- **AD3.** At 820 px the group fills its row or sits in the row as the rule says, with no empty gap larger than 20 px beside it.
- **AD4.** Link groups: on the Links tab pull the first link group wider, Save, and say the same for 1200, 1440 and 1920 px.
- **AD5.** Undo each Save and compare with the backup as before.

## AE. Smaller fixes (edit-mode-54)

Retest these. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Save nothing.

- **AE1.** Lock Network & DNS (its Edit group window), open Layout: its Up, Down and tab choice are off and it shows "locked". Another group is not. Unlock it again at the end.
- **AE2.** In Layout type 9 in a Columns box: it becomes 8 and a message names the limit. The window says "The page changes when you save the layout".
- **AE3.** Look, Space at the Left and Right at 0: the first group starts at x = 0 or more and the page has no sideways scroll. Cancel.
- **AE4.** On the Stats tab pull the bottom edge of a chart 60 px down and hold: the chart is taller while held, at the size the label names, also when new readings arrive. Cancel.
- **AE5.** With the keyboard on the bottom handle of a group, press the arrow up 12 times: the group never gets taller. On the grip of the first group press the arrow up: the bar says it is already the first one.

## AF. Handles at the edge (edit-mode-55)

Retest this. Take the screenshot as before. Do not print any key or password. Do not unmount or touch any drive. Save nothing.

- **AF1.** Edit, then Look, Shape: set Space at the Left and Right to 0 px. Say the width of the page wrapper (`#inner_wrapper` scrollWidth) and of the window: they must be equal, a sideways wheel must not move the page, and no handle (`hl-rz`) may end beyond x = window width. Take the screenshot of the right edge. Then pull the right handle of a group at the right edge 20 px and check that it still takes (Cancel after).
- **AF2.** With the slider at 70 px again, a handle of Network & DNS is 7 px outside its group as before. Cancel.

## AG. Free widths, independent heights, exact pulls (edit-mode-56)

Retest this on the live page at 1440 px. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Save nothing; Cancel after each step.

- **AG1.** Home: pull the right edge of Navidrome 240 px to the left. Say the left edge of Jellyfin and the right edge of Navidrome: Jellyfin must be next to it (gap about 20 px or less). Pull the right edge of Jellyfin 100 px to the right, then the right edge of Navidrome 60 px to the right: each card takes the room and the two stay in one row. Do the same for Metube and Downtify (Downloaders) and for This Month and Coming Up (Calendar). In the Downloaders row, also say the width of the "Downloaders" title: it must still span the whole row, with the cards below it.
- **AG2.** Stats: pull the bottom edge of the Temperature chart 120 px down. Say the heights of the four charts before and after: only Temperature changes. Pull it back up 200 px: it returns to its first height. Then take the first tile of the Preview group: say the height of every tile in its row, pull the bottom edge of that tile 60 px down, and say the heights again. Only that tile may change; the tiles beside it keep the height they had. Pull it back up: it returns to about its first height. If a tile still differs from its first height by more than 2 px, also say for that tile and for its first inner box: margin, padding, border, box-sizing and display (computed styles).
- **AG3.** Home: pull the bottom edge of Network & DNS 90 px down: the height of Monitoring & Management and of Files & Photos does not change. Pull it back up: it can be made as small as its content.
- **AG4.** Take hold of the right edge of Network & DNS, move 6 px and then 13 px more. Say the width before and after: the difference must be 13 px (not a step of 20). Do the same with the bottom edge of Files & Photos (9 px).
- **AG5.** Save a narrower Navidrome and a taller Temperature chart, reload and say the same numbers as AG1 and AG2, then Undo each Save and compare with the backup.

## AH. Smooth moves and pulls (edit-mode-59)

Retest this on the live page at 1440 px. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Save nothing; Cancel after each step.

- **AH1.** Home: take hold of the right edge of Jellyfin and pull it 600 px to the left and then back, across the whole player. Say the width at the start, at the left end and at the end: the width must follow the pointer all the way, with no stop while the pointer is over a player. Do the same with the bottom edge of Navidrome (200 px down and back).
- **AH2.** While a pull is held, say the computed `backdrop-filter` of a card and the computed `pointer-events` of the Jellyfin iframe: they must be `none` while held, and back to the normal values (blur and `auto`) after the release.
- **AH3.** Drag a card (Metube) over the players and over a group, and release it. The page must follow the pointer without a pause, and the card must land where the outline showed. Cancel.
- **AH4.** Say how many milliseconds a 60-step pull of Network & DNS (300 px to the right) takes in the browser (`performance.now()` around the moves) and the number of long frames if the tool shows them.

## AI. Heights of the media row and filling the room (edit-mode-60)

Retest this on the live page at 1440 px, in Edit mode. Take the screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Save nothing; Cancel after each step.

- **AI1.** Home: say the height of Navidrome and of Jellyfin. Pull the bottom edge of Navidrome 150 px down: Jellyfin must keep its height. Pull the bottom edge of Jellyfin 80 px down: Navidrome must keep its height. Then do the same with Metube and Downtify (Downloaders): only the card you pull changes.
- **AI2.** Home: pull the right edge of Navidrome 240 px to the left. Then take hold of the right edge of Jellyfin and pull the pointer to the end of the row, a few pixels past it. Say the left and right edges of both cards: Jellyfin must reach the end of the row and stay next to Navidrome (same top). Pull it 120 px further: it must take the whole row and drop below. Do the same with Metube and Downtify, and with This Month and Coming Up.
- **AI3.** Stats: in the Library Totals group, say the heights of Immich, Nextcloud, Jellyfin and Recently Added. Pull the bottom edge of Jellyfin 60 px up and 60 px down: only Jellyfin changes. Do the same with Immich (down 40 px): only Immich changes. Also say the first height back when you pull it up again.
- **AI4.** Save a taller Navidrome (150 px), reload, say the heights of Navidrome and Jellyfin (Jellyfin must have its first height), then Undo and compare with the backup.

## AJ. Grid editor preview on the Stats tab (edit-mode-61, again in edit-mode-62)

Test this on the live page at 1440 px, on the Stats tab, in Edit mode. Take a screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Save nothing, or press Undo in the panel after each Save; Cancel after each step. Write the results in `~/edit-mode-report-22.md`.

First check that the panel serves the files: `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8300/gridstack.js` must say 200 (the panel itself listens on 8300; Tailscale shows it as 1100). Check also that the live `custom.css` holds the grid editor styles: `grep -c hl-gridon ~/homepage-config/custom.css` (path as on this server) must not be 0. Then press **Grid editor** in the Edit bar (from edit-mode-65 on the grid editor opens by itself, so press it only if the bar shows that name).

- **AJ1.** Cards stay where they were: before and after switching the grid editor on, say the left, top, width and height of every card on the tab. Nothing may move by more than about 12 px. Say if a card is clipped or its background does not match the card (the faint gradient inside it).
- **AJ2.** Drag a small card (a tile of Preview) into an empty place of its group by its handle. The handle, Lock, and Reset are inside the card, just below its top edge, also on the first row of a group. Do this once with the page at the top and once after scrolling the tab down by about 1000 px: the card must follow the pointer both times (say the pointer position and the card's left and top in the middle of the drag). Pressing Lock or Reset on a first-row card must not fold the group. Pressing the middle of the card (not the handle) must not move it. Say what the other cards of the group did.
- **AJ3.** Drag a large card between two others of its group: the two must make room and nothing may overlap (say the rectangles).
- **AJ4.** Resize Immich wider, taller and smaller from the right edge, the bottom edge, the bottom-right corner and the left and top edges. Only that card may change its size. Say the heights of the other cards of the group before and after, and where a card that was pushed down is after the first one is made smaller again (gravity is off, so it stays where it was pushed; that is expected).
- **AJ5.** Resize a card that is surrounded by other cards, and move a card to the far right and far bottom of its group. Say what moved and whether anything overlapped.
- **AJ6.** Lock a card (hover it, press Lock). Try to move it, to resize it, and to push it by dragging another card onto it. It must not move. Unlock it again.
- **AJ7.** Press Reset on a card you moved: it must return to its place. The Save button must then be disabled again if nothing else changed. While something is changed, the bar must say *Unsaved changes*.
- **AJ8.** Save a layout (one move and one resize), reload, and say the rectangles of the cards: they must be the same as before Save, with no script running (`window.GridStack` must be undefined on the normal page). Open Edit mode and the grid editor again: nothing may move. Say the `homelab grid` block of `custom.css` (without any key) and that `services.yaml` has the same order of cards as the backup. Then press Undo in the panel and compare with the backup.
- **AJ9.** Resize the window to 900 px and to 1200 px while saved: the cards keep the same shares of the group. At 390 px (a phone) the cards must be stacked, full width, with no sideways scroll.
- **AJ10.** Links and widgets: in the normal view (not editing) open a card link and a widget (for example the Jellyfin tile); both must still work. In the grid editor the links do not open, as in the classic editor.
- **AJ11.** Press **Classic editor**: the classic handles come back and the cards sit where they were. Press **Reset grid** after a save: after Save the groups go back to the layout Homepage gave them.

## AK. Grid editor on every tab, and the charts row (edit-mode-65)

Test this on the live page at 1440 px, in Edit mode. Take a screenshot after each step as before. Do not print any key or password. Do not unmount or touch any drive. Do not use sudo. Save nothing, or press Undo in the panel after each Save; Cancel after each step. Write the results in `~/edit-mode-report-25.md`.

First check the files as in AJ (`curl` on port 8300 must say 200, and `grep -c hl-gridon ~/homepage-config/custom.css` must not be 0). The grid editor now opens by itself; press **Classic editor** only where a step says so.

- **AK1.** Home tab. Open Edit mode: the grid editor must open on its own, with no button to press. Say the rectangles (left, top, width, height) of every card of every group before (press Cancel, say them in the normal view) and after (in Edit mode); nothing may move by more than about 12 px. Say which groups did not turn into a grid (the group with the Downloaders row should stay with the classic editor) and what its cards show instead.
- **AK2.** Home tab, the handle row. For three cards that have a pencil and three that do not, say the boxes of the handle, the pencil, Lock and Reset, and whether each is inside the card and does not cover the card title (the title box is the first line of the card). The handle should be about 8 px right of the middle.
- **AK3.** Home tab, move and resize. Make Immich narrower from its right edge, then drag Nextcloud by its handle beside it. Say the rectangles and whether anything overlapped. Press Lock on one card and try to move it. Press Reset on a moved card. Cancel.
- **AK4.** Stats tab, the charts row. Say the rectangles of the four charts before Edit mode and after it opens (they should not move by more than about 12 px) and what the handle, pencil, Lock and Reset look like on a chart. Say whether any classic resize zone or the old handle is still on a chart.
- **AK5.** Charts, resize and move. Pull the right edge of Docker memory to make it narrower, pull the bottom edge of Temperature to make it taller, and drag Docker CPU by its handle to the right of the row. Say the rectangles, whether the charts keep drawing correctly (no stretched or cut text, the lines still cover the plot) and whether anything overlapped. Then press the pencil of a chart: the color window must open. Cancel.
- **AK6.** Charts, save and show. Save one chart resize, reload, and say the rectangles of the four charts: they must match what the editor showed (within about 3 px), and `window.GridStack` must be undefined on the normal page. Say the `grid:@charts` mark in `custom.css` (it holds only numbers) and that no `graph:` mark is left in the sizes block. Open Edit mode again: nothing may move and Save must be disabled. Then Undo in the panel and compare the files with the backup.
- **AK7.** Charts, no redraw. Open Edit mode on the Stats tab and wait 70 seconds (the charts ask for new data every minute). The four charts must still be there once, in their places, and the bar must not say *Unsaved changes*.
- **AK8.** Keyboard. Focus the handle of a card (Tab to it) and press the right arrow twice and the down arrow once: the card moves two columns and three rows (six rows of 5 pixels from edit-mode-67 on). Hold Shift with the arrows: the card becomes wider and taller. Say the rectangles. Press Cancel.
- **AK9.** Classic editor. Press **Classic editor**: the classic handles come back on the cards and the charts, and nothing moved. Press **Grid editor**: back to the grid. Reload: the editor opens as you left it.
- **AK10.** Text. In the grid editor drag across the page (press on empty space and drag over several cards): no text may be highlighted.

## AL. Rows of 5 pixels (edit-mode-67)

Test this on the live page at 1440 px, in Edit mode, with the same rules as AK: do not print any key or password, do not unmount or touch any drive, do not use sudo, save nothing or press Undo in the panel after each Save, and press Cancel after each step. Write the results in `~/edit-mode-report-26.md`.

- **AL1.** Home tab. Say the rectangles of every card in the normal view and in the grid editor. For each column of cards in a grid group, say how far the third card is from the first one, in the normal view and in the editor; the two numbers must be within 12 px of each other. Say the height of each card in both views (the difference should be 5 px or less: a card is never made shorter than its content, so its height is rounded up to the next row of 5 px; this was 3 px until run 26).
- **AL2.** Home tab. Make a card taller by pulling its bottom edge by 50 px, and say the height it gets. Press the down arrow on its handle once: it must move 30 px. Cancel.
- **AL3.** Stats tab. Say the rectangles of the four charts before and after Edit mode opens (at most 12 px apart). Make one chart 60 px taller and check that its lines still fill the plot. Cancel.
- **AL4.** Save one card resize on the Home tab, reload, and say the rectangles: they must match the editor within 3 px. Say the `grid:` mark in `custom.css` (it must start with `r5;`). Open Edit mode again: nothing may move and Save must be disabled. Then Undo in the panel and compare the files with the backup.

## AM. Resizing on a zoomed page, and Same size (edit-mode-68)

Test this on the live page in Edit mode, with the same rules as AK and AL. The page fit zooms the whole page by 0.9 when the screen is about 1920 pixels wide and by 1.1 when it is about 2560 pixels wide, so use a window of 1440, 1920 and 2560 pixels (with a device pixel ratio of 1).

- **AM1.** At each width, pull the right edge of Metube (classic editor) and of Immich (grid editor) by 3, 6, 10, 20 and 40 px, both ways, and say the width of the card after each step. The card must change by about what the pointer moved (within 3 px), and never jump at the start of a pull. Pull the bottom-right corner of Metube by 40 px: the height must follow the pointer the same way. Cancel.
- **AM2.** Home tab. Press **Same size** on the Calendar group and on Files & Photos. Say the rectangles before and after: cards side by side share the width of the group equally, and every card of the group gets the height of its tallest card; nothing overlaps; the bar says *Unsaved changes*. Say where the button sits: between *+ Add card* and *Edit group*, covering neither. A group in the classic editor (Media & Entertainment) has no Same size button. Cancel puts everything back.
- **AM3.** Lock a card of Files & Photos and press Same size: nothing moves and the bar says that a card is locked. Unlock it. Cancel.
- **AM4.** Press Same size on Files & Photos, Save, reload, and say the rectangles: they must match the editor within 3 px. Open Edit mode again: nothing may move and Save must be disabled. Then Undo in the panel and compare the files with the backup.

## AN. Groups keep their size, Continue Watching, no classic button (edit-mode-69)

Test this on the live page in Edit mode, with the same rules as AK and AL.

- **AN1.** Home tab at 1440, 1920 and 2560 pixels. Say the rectangles of every group in the normal view and in Edit mode. The groups must be in the same rows, in the same order, with the same widths (within 2 px). Save must be disabled.
- **AN2.** At 1440 and 2560 pixels, make Network & DNS 80 px narrower by its right edge: only that group changes (the others by at most 1 % of the row, the rounding of a saved share). Cancel. Make Monitoring & Management 300 px wider: the group to its right moves to the next row, and no other group changes its width. Cancel.
- **AN3.** Continue Watching shows the handle, the pencil and the resize zones of the other cards of its group. Make it 40 px taller by its bottom edge: it grows by 40 px. The pencil opens its card window. Cancel.
- **AN4.** (Changed in edit-mode-71: the *Classic editor* button is back, see AO.) The grid editor opens on the Home and Stats tabs.
- **AN5.** Make Network & DNS narrower, Save, reload: every group has the same place and width as in the editor (within 3 px). Open Edit mode again: nothing moves and Save is disabled. Then Undo in the panel and compare the files with the backup.

## AO. Start at 1000 px, Folder Sizes, Continue Watching, the Classic editor button (edit-mode-71)

Test this on the live page, with the same rules as AK and AL.

- **AO1.** At 999 and 900 pixels: no Edit button and no Edit bar; the groups with a saved grid layout show the layout of Homepage (no `--hl-grid`), no card cuts its text, no sideways scroll. At 1000 pixels: the Edit button shows and the saved layouts apply.
- **AO2.** At 1440 and 1000 pixels the page has every card, group, chart and group of links at the same place and size as before the grid block was written again (within 0.5 px).
- **AO3.** Stats tab, grid editor: pull Folder Sizes in by its top-right and its top-left corner. It keeps the width its table needs and is no taller than its text needs at that width (it is not cut either). Cancel.
- **AO4.** Home tab: Continue Watching has only the bottom handle (no e, se, w or sw). Pull it 40 px down: it grows by 40 px and keeps its width. Cancel.
- **AO5.** The *Classic editor* button is in the Edit bar on the Home and Stats tabs. It switches to the classic editor (resize zones, no grid) and *Grid editor* switches back; the choice is kept after a reload. In the classic editor every card can be resized and moved. The Downloaders row has its move handle and no resize zones, and can be moved. Cancel; Save stays disabled.

