# Decisions

Choices that are costly to undo, or easy to undo by mistake, and the reason for each. Add an entry when a choice like this is made. Each entry says where its reason comes from, and what is not known.

## Jellyfin follows the `12` tag

**Decision.** `stacks/jellyfin.yaml` uses the image `jellyfin/jellyfin:12`.
**Why.** `sudo homelab-update` then installs new 12.x releases. A new major version is a deliberate change to the stack file, and Jellyfin recommends a backup before one.
**Source.** `docs/services.md`, section Jellyfin, Updates.

## Jellyfin uses the Jellyfish theme in the Jellyflix colors

**Decision.** The Jellyfin look step writes `@import` lines for the [Jellyfish](https://github.com/n00bcodr/Jellyfish) theme into Jellyfin's Custom CSS.
**Why.** Ultrachromic and ElegantFin were tried first and did not display on Jellyfin 12.4. Jellyfish states support for version 12 and displayed correctly.
**Source.** Tried on the real server, November 2026. It has not been tested on other Jellyfin versions.

## The Custom CSS box is only filled when it is empty

**Decision.** `jf_set_css()` writes the theme only when the box is empty, or already holds Jellyfish lines. CSS written by hand is never replaced, and the step prints a note instead.
**Why.** Replacing CSS a person wrote would lose their work. A theme that is already there is not rewritten, so a re-run changes nothing.
**Consequence.** A server that already has CSS does not get later changes to the theme lines. Those must be pasted in by hand (Dashboard, Branding).
**Source.** Chosen when the step was designed, from two options: fill the box only when it is empty, or always replace it. The step runs by default and can be skipped.

## The Jellyfin box is drawn at 1137 pixels

**Decision.** `custom.js` draws the Jellyfin box exactly `JF_WIDE` (1137) pixels wide and scales it to fit the card. The installer's Custom CSS ends with a rule for that exact width that sets `--slideshow-height: 0px`.
**Why.** In a narrow card Jellyfin switches to its small-screen layout. The slideshow never filled in even at a desktop width, and it left an empty space at the top of the box, so it is hidden there. In a normal tab it still shows.
**Linked values.** `JF_WIDE` in `homepage-config/custom.js` and the `width` in `JELLYFIN_BOX_CSS` in `src/installer/45_jellyfin_look.py` must be equal. `tests/test_repo_consistency.py` checks this.
**Not known.** Whether `--slideshow-height` is the variable the theme and plugin really use is not confirmed. If the empty space returns, inspect the slideshow's element in a normal tab and write a rule for its real id or class.
**Source.** Tried on the real server, November 2026.

## The slideshow plugins are installed in a fixed order, with one restart

**Decision.** File Transformation is installed before Media Bar, from the repository `https://www.iamparadox.dev/jellyfin/plugins/manifest.json`. Jellyfin restarts once afterwards.
**Why.** Media Bar needs File Transformation. Plugins are built for one Jellyfin version, so when there is no build for the installed version the step leaves the slideshow out and tries again after Jellyfin has been updated.
**Source.** The plugin's published instructions, and `docs/services.md`.

## Embedded frames lock the page's scroll while the pointer is over them

**Decision.** `custom.js` stops the dashboard page from scrolling while the pointer is over the Jellyfin box, Navidrome, the terminal or the Customize panel.
**Why.** When a frame reached its end, the whole page started to scroll.
**Source.** Reported on the real server, November 2026.

## The panel listens on this machine only

**Decision.** By default the Customize panel binds to `127.0.0.1`. Tailscale Serve gives it an HTTPS address that only the private network can reach. It has its own password, stored hashed.
**Why.** It can change files and reach the drives tool, so it must not be open to the home network.
**Source.** `scripts/homelab-panel`, the opening description, and `docs/homepage.md`.

## Seven files are built from pieces

**Decision.** `installer/homelab-setup`, `scripts/drives`, `scripts/homelab`, `scripts/homelab-update`, `scripts/homelab-panel`, `panel/ui/app.js` and `homepage-config/custom.js` are generated from `src/` by `tools/build.py`. The GitHub Action fails when a built file differs from its pieces. The built files stay in the repository, so uploading and installing work as before.
**Why.** The first four were already large. The panel script (about 5,000 lines) and the two page scripts (3,000 and 1,750 lines) became too long to read in one piece, so they were split at the same kind of boundaries: whole functions, never the inside of one. The pieces of the two page scripts are not complete scripts on their own (a piece can start inside the wrapper function that the next piece finishes), so only the built file is run or checked.
**Source.** `tools/build.py`, `.github/workflows/checks.yml`.

## Some images follow a moving tag

**Decision.** Most images are pinned to an exact version. These are not: Downtify and MeTube (`latest`), Immich (`release`), Netdata (`stable`), Portainer (`latest`, set by the installer), Redis in the Nextcloud stack (`alpine`).
**Why.** Not recorded. The pinned ones follow the rule in the entry on Jellyfin. `homelab-update` compares image digests, so it still notices a newer image behind a moving tag.
**Consequence.** `docs/maintenance.md` says which images follow a moving name. `tests/test_repo_consistency.py` fails when a new image without a fixed version is added, unless it is listed on purpose.

## Navidrome allows being shown inside the dashboard

**Decision.** `stacks/navidrome.yaml` sets `ND_HTTPHEADERS_FRAMEOPTIONS: "ALLOWALL"`.
**Why.** The Navidrome card on the dashboard shows Navidrome in a frame. Navidrome refuses that by default, and its setting has no value that means "only this dashboard", so the frame would stay blank.
**Consequence.** Any page can show Navidrome in a frame. Navidrome is reachable only on the private network, and a page that frames it still needs the Navidrome login. Tightening it needs a reverse proxy that sets a `Content-Security-Policy: frame-ancestors` header for the dashboard address only.
**Source.** `stacks/navidrome.yaml`.

## A copy between drives never replaces a different file

**Decision.** The copies in the drives tool that are followed by removing the originals share two checks, `copy_conflicts` and `copy_check`. Drain, balance and adding a drive that finds files in the plain pool folder stop before copying when a file exists on both sides with different content, and name it. Their copies and final checks use `--update`, so a file that a service changed during the copy is not replaced by the older copy, and the final check counts everything still waiting, including links. Restore uses `copy_check` for its final check. Moving files saved on the boot drive keeps the pool's version and reports the difference.
**Why.** There were six separate copy-and-check routines of different strictness. Tests on loop devices showed that two of them could replace newer data with older data (a drain or balance while a service wrote to the pool) and that adding a drive could delete a boot-drive file that differed from the file on the drive.
**Source.** `src/drives/10_helpers.sh`, `tests/drives/`.

## The drives tool is tested on loop devices

**Decision.** `tests/drives/` builds real ext4 drives out of files (loop devices) and a real mergerfs pool in a temporary folder, using the tool's own test mode, and runs the flows on them. `tests/test_drives_loop.py` runs every scenario when it can (root, loop devices, FUSE, mergerfs, rsync, parted) and skips otherwise.
**Why.** The tool moves people's files and could only be tried on a real server.
**Source.** `tests/drives/lab.sh`.

## The update tool can change a version that is kept in a variable

**Decision.** When an image in a stack file has its version as a variable (`${IMMICH_VERSION:-release}`), `homelab-update` sets the variable and its default to the new version, instead of refusing.
**Why.** Immich's version is a variable. Images pinned to a version number would otherwise have to be updated by hand in Portainer. Immich and Redis follow a moving name by choice, because the owner does not want the lab tied to one version, so this only matters if the owner pins Immich later.
**Source.** `src/homelab-update/20_portainer.sh` and `tests/test_update_portainer.py`.

## Edit mode saves through a hidden copy of the panel

**Decision.** The Edit button on the dashboard page does not call the panel from the page. The page adds a hidden frame with the panel (`/?only=edit`) and sends it messages; the panel copy answers only the page that framed it, does the work with the panel's own login and save code, and the page never sees a password or a cookie. The arrangement is saved by one panel route, `/api/arrange`, as one change, so one Undo takes it back. Moves are shown on the page by moving the real elements; Save and Cancel both reload the page.
**Why.** The panel is on another address (port 1100) from Homepage. A call from the page would need the panel to accept requests from the dashboard's address with the login cookie, which opens a door that is closed today. The frame already exists in the Customize tab, so this uses the same login, the same allowed addresses and the same checks. Homepage draws only the groups of the open tab and rebuilds them from its own data, so a half-made arrangement cannot survive a tab change or a restart of the dashboard; the page therefore starts from a fresh page after Save or Cancel. Opening another tab is allowed only when nothing is changed (changes that are not saved block the tab buttons with a message), and the new tab becomes the starting point once Homepage has stopped redrawing.
**Consequence.** If Homepage adds or removes a card in the open group while you edit (the lab does this when it finds a new container), the page may fail to redraw until it is reloaded. Save then refuses when the cards no longer match the file.
**Source.** `src/homepage-custom/08_edit_mode.js`, `src/panel-ui/09_edit_bridge.js`, `api_arrange` in `src/homelab-panel/06_card_editing_themes.py`, `tests/test_edit_mode.py`, `tests/test_arrange.py`.

## Card changes in Edit mode are written at once, as steps of their own

**Decision.** The pencil on a card and the Add card button on a group open a window on the page. Its buttons call the panel through the same hidden frame as Save (`card` for add, edit, remove and add-list, `icons` for the picker, `state` for the card details). A change is written at once as one panel change, so Undo in the panel takes back exactly that one. The page then reloads and opens Edit mode again (a flag in `sessionStorage`). While moves or sizes are unsaved, the pencil and Add card refuse and ask for Save or Cancel first. The bridge passes only the four actions and the fields the windows use (never widget keys), and the panel checks them again.
**Why.** Moves and sizes are a preview of one arrangement that Save writes in one step. A card change touches the card's own lines and, for a remove, may delete a group, so it is not a preview that can be dropped with Cancel, and mixing both in one Save would make Undo take back two kinds of change at once. Reloading after every change is the same path Save uses and shows what Homepage really draws.
**Consequence.** The panel's own refusals stay: no change to the Customize card, no Remove on Navidrome, no cards in Customize or Terminal. The address of a card that HomeLab fills in is locked. A card added by hand has no `id`, so it cannot be resized. The Downloaders row and its apps get no pencil (they are hidden inside the folded row). The pencil and Add card sit above the resize handles (`z-index` 8 against 7), because on the real page the cards of a column touch and the resize handle of one card reaches over the top edge of the next. The card handle stays below them: it sits at the middle, exactly where the visible line of the handle above is, and the pencil (right of the middle) is the one that needs the pointer. Removing an installer card is allowed with a warning, and the card is adopted as customized, so the installer does not add it again.
**Source.** `src/homepage-custom/edit_cards.js` (included in `08_edit_mode.js`), `EDIT_OPS` in `src/panel-ui/09_edit_bridge.js`, `api_card` in `src/homelab-panel/06_card_editing_themes.py`, `tests/test_edit_mode.py`, `tests/test_repo_consistency.py`.

## Link changes in Edit mode are written at once, like card changes

**Decision.** The pencil on a link, Add link and Edit group on a group of links, and Add group in the bar open windows on the page that call the panel through the bridge (`link` for add, edit, remove, group-rename and group-remove; `state` also reports the links). Each change is one panel change that Undo takes back, then the page reloads and opens Edit mode again, the same way as for cards (`applyChange` in `edit_cards.js` serves both). Moving links and groups of links is not part of this step.
**Why.** The Links tab is a different file (`bookmarks.yaml`) with its own API, but the reasons for writing at once are the same as for cards: a change is not a preview that Cancel can drop, and mixing it into Save would put two kinds of change into one Undo step. A group of links starts with its first link because the panel keeps no empty groups.
**Consequence.** Link names are unique on the whole tab, so the panel refuses a used name and the window shows its message. The pencil sits inside the right end of the link and the link text keeps clear of it (`padding-right` in Edit mode), because the links are small and the groups of links have no resize handles. Homepage gives a group of links `overflow: hidden`, so Add link and Edit group cannot sit above the group as the card buttons do (live test 55 found them clipped away completely): they sit inside the group, on the line of its name, left of the arrow. The pencil is placed from the middle of the link itself, because the list item is taller than the link. On a narrow group the two buttons get shorter ("+ Add" and "Edit", then "+" and "Edit") so they stay clear of the name and its count; a first fixed placement covered the end of "Online Shopping" at 800 px (live re-test 61). A name that is still too long at the shortest labels is cut with "..." before the buttons (class `hl-trim`, the full name is the tooltip), because a 40-letter name wrapped and ran under them (live re-test 61, third run). The short label has no `maxlength`, so a seventh letter gets a message instead of being dropped. The page only draws controls for groups the panel reports in `links`, so a group that is drawn by something else gets none.
**Source.** `src/homepage-custom/edit_links.js` (included in `08_edit_mode.js`), `EDIT_LINK_OPS` and `EDIT_LINK_FIELDS` in `src/panel-ui/09_edit_bridge.js`, `api_link` in `src/homelab-panel/07_apply_links.py`, `tests/test_edit_mode.py`, `tests/test_repo_consistency.py`.

## Moves of links and groups of links are a preview that Save writes in one panel change

**Decision.** Links and groups of links are dragged on the page like cards. A link is grabbed anywhere on its row, a group by a handle (`hl-ggrip`) on its name line, and both can also be moved with the keyboard (Shift and the up or down arrow on the pencil, arrow keys on the handle). The page compares the links as they are with how they were when Edit mode started, and Save sends the whole list in order through the bridge (`link` with `op: "save"`, the `version` the panel gave in `state`, and the groups), which is the call the Links screen of the panel makes, so one Save is one Undo step. Moves, renames and removals are never mixed: while moves are unsaved the pencil and Add buttons ask for Save or Cancel first.
**Why.** The same reasons as for cards: a move is a preview that Cancel can drop, and the panel already has a whole-list save with a version check that refuses a save made from an old copy. A group that has no links left is not sent, and the panel does not keep it (and drops its layout entry), as on the Links screen.
**Consequence.** The drop position is decided by the link itself (its `a` box), not by its list item, which is taller. Touch is not supported for links (a finger scrolls the page, and there is no per-link handle); the Edit button is hidden on phones anyway. A link that was moved keeps its pencil and can be dragged again, because the page looks a link up by name in all groups. The buttons of a group sit left of the handle and are placed from its measured width.
**Source.** `src/homepage-custom/edit_links.js` and the drag code in `08_edit_mode.js`, `EDIT_LINK_OPS` in `src/panel-ui/09_edit_bridge.js`, `api_link` (`save`) and `links_apply` in `src/homelab-panel/07_apply_links.py`, `tests/test_edit_mode.py`, `tests/test_repo_consistency.py`.

## Sizes from Edit mode are CSS rules in their own block of custom.css

**Decision.** A card, a group or a widget of the top bar that is resized in Edit mode gets one rule in a `homelab sizes` block at the end of `custom.css`, written by the panel in the same change as the move (`sizes` next to `groups` in `/api/arrange`). Sizes are free pixel values that snap to 20 px. The rules apply only on windows 701 px wide and up (the clock and weather, 1181 to 1479 px), and each rule ends with a comment (`/* card:tailscale-card|320|140 */`) that the panel reads back, so the file is the only record. The installer replaces only the `homelab tabs` block, so the sizes block survives `refresh`.
**Why.** Homepage has no setting for the size of one card, and the layout rows block already shows that a block in `custom.css` is the way to keep a layout choice across refreshes. One change per Save keeps Undo to one step. The panel checks every key against the files (a card id must exist, a group name must exist, a top bar name must be a plain word), because the key ends up inside a CSS selector.
**Consequence.** A phone ignores saved sizes. Only the clock and the weather of the top bar can be resized, and only from 1181 to 1479 px: the numbers share one row equally, so widening one cut the text of the others in the first live test, and from 1480 px (where the one-row strip starts) the clock and the weather join that row, where a size set in a narrower window cut "1.38 TB free" in live test 42. The page script (`topCells`) and the panel (`TOP_RANGE`) use the same range, checked in `test_repo_consistency.py`. The Navidrome player frame is 32 px wider than its card on purpose and is cut off by its wrapper (`overflow: hidden`), so it shows nothing outside the card and the edge handle gets the pointer there. A card wider than its group widens the group (in steps of 20 px) and fills it, so only the group's width is saved, and pulling the card back gives the group its width back; a width the page cannot give is never saved, because the page reads back the real box while you pull. The page can only be tested against a stand-in page in the sandbox; real cards (Jellyfin and Navidrome frames, grid groups) are covered by live tests 37 to 46.
**Source.** `size_rule`, `sizes_apply` in `src/homelab-panel/05_layout_cards.py`, the resize code in `src/homepage-custom/08_edit_mode.js`, `tests/test_arrange.py` (class `Sizes`), `tests/test_edit_mode.py`, `dev/edit-mode-live-test.md`.

**Update: independent widths and eight handles.** A list of cards is a grid of equal columns, so a card could not have a width of its own and a wider card could only take the whole row. The first width given to a card now turns its list into a row that wraps (`data-hl-flow`, and in the saved file `flow:GROUP` with `--hl-flow: 1`): cards keep their own widths, a card that no longer fits drops to the next row, and cards without a size keep the width of a column. Cards have handles on all four sides and corners. A card made wider towards the left moves in front of the first card of its row, so the cards that were on its left drop below it, and it goes back to its place when it is made narrower again in the same pull. The panel keeps the `flow:` rule only while a card of the group has a width (`flow_clean`). Groups still have three handles, and the one-column group and media-group behaviour above is unchanged. Not done yet: wrapping of whole groups on the Home tab at 1500 px and wider (a fixed 7:5 grid), links, graphs and colors (later stages).

## The Look drawer on the page runs the panel's own look code in the hidden frame

**Decision.** The Look button in the Edit bar opens a drawer (`hl-look`) with the themes, your own themes and Day and Night. The drawer only draws controls. The choices go to the hidden panel frame (`look`, `look-theme`, `look-mine`, `look-pic`, `look-sched`, `look-save`, `look-make`, `look-rename`, `look-delete` in `src/panel-ui/09_edit_look.js`), which holds the draft in the same variables the Customize panel uses (`lookW`, `bgW`, `schedW`) and sends the preview to the page with the messages the page already accepts (`css`, `bg`). The page accepts them from the frame `hl-edit-bridge` as well as from the panel cards. The draft is written by Save, in the same click as moves of cards and links (`look-save` after `arrange` and the links save), and Cancel reloads the page, which drops it. The answer to every action is the whole state again, and each theme tile is drawn from plain data (`themeTileData`) that the panel's own tile uses too.
**Why.** The theme logic is large (colors per card, the picture, personal settings a theme never changes, the version check of the look) and already tested. Writing a second copy on the page would drift. The drawer needs no way to write files of its own. The choice of preview and Save matches how moves work, and it keeps Cancel simple.
**Consequence.** `render()` does nothing in the hidden frame (`?only=edit`), and the frame does not keep a draft in the session storage that the Customize panel could pick up. Day and Night is a draft too (the panel's own card saves at once), and saving it switches the theme right away, so it wins over a theme chosen in the same Save. A theme of your own with a layout or cards part is written at once (with its colors) after a confirmation, and the page reloads, because the panel writes those parts itself. Names of themes must be 30 letters or fewer; the panel checks them again. A refused name stays in the window as a message, so what was typed is not lost. Making a theme with a picture from this machine copies the picture and restarts Homepage (`restarting` in the answer), because Homepage serves only the files that were there at its start; deleting a theme keeps its picture file while `settings.yaml` uses it. Using a theme with layout or cards is two panel changes (the layout and cards, then the look and picture), so it takes two Undo steps.
**Colors and Shape.** The drawer has a second and third section for the colors and the shape settings of the panel's Look screen. A slider, color or choice is sent to the frame at once with `look-set`, and several values that follow each other are sent as one request, so the preview is as fast as the panel's own. The frame accepts only a fixed list of settings with fixed limits (`EDIT_LOOK_NUMBERS`, `EDIT_LOOK_COLORS`, `EDIT_LOOK_FLAGS`, `EDIT_LOOK_CHOICES`, and tab colors for tabs that exist); a test checks that the list and the limits are the ones the panel's `look_clean` accepts. Save waits until the last value has reached the frame. **Reset All Settings** asks first and is written at once (`look-reset`), as in the panel, so it is one Undo step.
**Background and Card Colors.** The drawer's fourth and fifth sections use the same `look-set` request. The four picture sliders travel as a `background` entry and the colors of single cards, bookmarks and labels as maps of the entries that changed (a color of null takes an entry away), so a quick series of changes is still one request and Save still waits for it. The frame checks every name against the panel's own lists (card ids, bookmark names, label names) and every color. A web address is a draft like a slider. An uploaded picture is not: the panel writes it at once and restarts Homepage, as on its own Look screen, so the frame refuses an upload while anything is unsaved (the panel would drop the draft when it reloads its state) and the page reloads afterwards. The page sends the file to the frame as it is, and the frame passes it to the panel's own upload, so the type and size checks are the panel's.
**Motion, Icons, Quick Launch and Names.** The sixth to eighth sections use `look-set` as well. Motion, icons, the quick launch mode and the greeting switch are choices in the same tables; the names of the two drives, the name at the top and the quick launch cards are checked in the frame with the panel's limits (24 letters, no quote mark, backslash, angle bracket, brace or backtick or line breaks; at most 12 different cards, and never the music player or Downloaders). A name equal to the original is not kept, as in the panel. The names and the motion and icons are previewed at once. Quick launch and the name at the top show after Save, because the panel's own preview does not draw them either. The stats bar finds the backup drive by the word in its label, so it first turns a renamed label back into the shipped one (it reads the names from the saved look or from a preview), and the backup tile shows the name given. The quick launch list leaves out the cards the row never shows (the music player and Downloaders). The name of the server is gone: it was shown only in a widget that the stats bar hides, so the panel and the drawer no longer offer it, and a server name saved earlier is dropped quietly at the next save. The ninth and tenth sections finish the Look screen. The logo is a draft: the panel's frame makes the ready-made logos and shrinks a picture from this computer (`logo-tiles`, `logo-art`, `logo-file`), and `look-set` takes the whole logo (`logo`) and checks it with the panel's rules (a web address or a small PNG, JPG, WebP or GIF picture, a link, a size of 24 to 96). A ready-made logo is drawn into a picture, so its name cannot be read back from the saved picture. The logo therefore also keeps `art` (`i`, the number of the ready-made logo, and `color`), only while the logo is a picture saved in the file, never for a web address. When the drawer opens, it draws that logo again and shows the name only when the new picture is the same as the saved one, so a picture of your own, or one changed in the Customize panel, is called *Your picture*. A new choice (another logo, a file or a web address) replaces or removes `art`. The time zone and the city are not a draft, because the panel writes them to the clock and weather widgets at once: `place-search` and `place-save` call the panel's own routes, and unsaved look changes stay as they are.
**Source.** `src/homepage-custom/edit_look.js`, `src/panel-ui/09_edit_look.js`, `themeTileData`, `schedulePackage` and `makeTheme` in `src/panel-ui/07_look_themes.js`, `fromPanel` in `src/homepage-custom/07_panel.js`, `tests/test_edit_mode.py`, `tests/test_repo_consistency.py`.

## The Customize panel has no Look screen

**Decision.** The panel's Look screen is gone: its tab, the section menu, the small preview and the draft it kept in the session storage. The panel opens on Drives. The look is changed only in the Look drawer of Edit mode. The look code that the hidden frame needs stays in the panel (`startLook`, `lookPreview`, `chooseTheme`, `saveLookNow`, the theme, background, schedule and logo helpers and the `look-*`, `logo-*` and `place-*` requests); only the code that drew the screen was removed.
**Why.** The drawer already had every control of the screen, so two screens meant two places to fix and to test. A look saved from the drawer or from the screen went through the same code, so nothing in the saved file changes.
**Consequence.** A phone or a window up to 700 px wide has no Edit mode, so it can no longer change the look; the dashboard looks the same there. A look draft left in a browser from the old screen is ignored. `docs/images/panel-look.png` is no longer used.
**Source.** `src/panel-ui/01_basics.js`, `06_look_logo_names.js`, `07_look_themes.js`, `tests/test_panel_screens.py`.

## Wider cards take the whole row, and a pushed group keeps a row of its own

**Decision.** A card in a list laid out in columns has two sizes, its column and the whole row. The widest size the panel accepts (2400 px) is the whole row: the panel writes `grid-column: 1 / -1` next to the width for a card of that size, and the page shows *whole row* while the edge is pulled past the middle. For groups that sit side by side, a small script (`rowFix` in the Edit script, also run on the saved page) gives the group that follows a dropped group a row of its own, with `data-hl-row` and one CSS rule.
**Why.** Pure CSS cannot say "this item wrapped, so the next one must not move up". The sizes are kept in CSS rules, not in the page, so the whole row needed a value the existing size format can hold; the widest size does, and it needs no new key. The Navidrome player is a column (card, container, box of the frame) so that a taller card, pulled by hand or stretched by its neighbour, gives a taller player.
**Consequence.** The row rule applies only to the flex layout of the groups (windows up to 1499 px on the Home tab). Above that the Home tab is a grid and a group width does not push anything.
**Source.** `rowFix` and `putRow` in `src/homepage-custom/08_edit_mode.js`, `size_rule` in `src/homelab-panel/05_layout_cards.py`, `tests/test_edit_mode.py`, `tests/test_arrange.py`.

## Edit mode replaces the Layout, Cards and Links screens of the panel, and Edit Links is gone

**Decision.** The panel's Layout, Cards and Links screens and the Edit Links box on the dashboard are removed. Edit mode does what they did: the **Layout** window (tabs added, renamed and moved; a group moved to another tab, reordered, shaped as list or row, columns, icon; groups in a row on a tab of links), **Edit group** on every open group (name, icon, color, remove), the card window (group, dot, API key or password, color) and **Put HomeLab's Cards Back** (in the Layout window and in the Add card window). The panel keeps Drives, Upload, Backups and Updates, and its header keeps **Undo** (there is no Save any more, because every screen acts at once). The windows use the panel requests that already existed (`/api/layout`, `/api/group`, `/api/card`, `/api/hlcards/restore`, `/api/colors`) through the hidden frame; the bridge has the new actions `group`, `layout` and `hlrestore`, each with a list of fields. A window that needs several requests sends them in order in one go (`more`), and the color goes last.
**Why.** Two places for the same job meant two places to fix and to test, and Edit mode could already move and resize everything. The old screens were the only way to reach the tab and group settings, so they had to be covered before they could go.
**Consequence.** A phone has no Edit mode, so it can no longer change tabs, groups, cards or links (accepted). An install that still has the Edit Links group gets it taken out of `settings.yaml` once (`layout_drop_linkedit`, remembered as `~linkedit-gone`); `services.yaml` loses it with the managed Customize block, and a block marked `customized` keeps the old iframe card, which now shows the normal panel. The old `?only=links` address shows the normal panel too.
**Colors and charts.** Every pencil window has a Color field (a tint and an accent) kept as `/* color:KEY|#rrggbb */` lines in the `homelab colors` block of `custom.css`. The four charts of the Stats tab are movable and resizable cards of their own (`graph:ID` sizes with an order `o`, kept in the same sizes block); their order is a CSS `order` and never a move in the page, because the sections are drawn again when new data comes.
**Source.** `src/homepage-custom/edit_layout.js`, `edit_style.js`, `edit_cards.js`, `edit_links.js`, `src/panel-ui/09_edit_bridge.js`, `colors_apply` and `sizes_apply` in `src/homelab-panel/05_layout_cards.py`, `tests/test_edit_mode.py`, `tests/test_arrange.py`, `tests/test_panel_screens.py`.

## Fixes after the first live run of edit mode 39

**Decision.** The requests of one window or one Save share a token (`X-Undo-Join`, sent by the page through the bridge). The first request makes the Undo entry and the later ones with the same token add their files to it, so one Undo takes a rename and a color, or a link move and a resize, back together. "Put HomeLab's Cards Back" also covers the installer's own cards (Speedtest, Tailscale, Immich...), which are in the same list as `plain` cards: they come back only when their `id` is not on the page, so a key typed into a card that is still there is kept. The small tiles and the calendar have no pencil. The resize handles of cards and charts sit inside the box (the top handle on the left half, the bottom handle on the right half) so neighbours and the move handle never cover each other. The CSS rule that always put Media & Entertainment first is gone: an installer step puts the group first in the saved layout once, and the layout decides from then on.

**Consequence.** A card of an app that was removed comes back without its key, and the window says so. A Stats tile cannot be hidden from the page any more (its color is in the Look drawer; the card list still offers it to add). Dropping on a row that wraps is read left to right, and a pointer just below a group of links means the end of that group.

## Fixes after the second live run of edit mode (edit-mode-41)

**Decision.** On a wide page (1500 px and more) the Home tab is a grid that puts the player group first: in the left column, or across the whole page when Jellyfin sits beside Navidrome. When the group is not first in the layout, the script sets `hl-media-later` on `#layout-groups` and the CSS gives that page two equal columns with the player group as wide as the page, in its own place, so the order of the Layout window holds at every width (CSS cannot test for the first group, a `:has()` cannot hold another `:has()`). A list that wraps is read left to right only when two of its cards really share a row; a narrow group whose cards sit one per row is a column, and a pointer within one pixel of the middle of a card counts as the middle. In edit mode every group has 30 px above it for its Edit group and Add card buttons, so they do not cover the handles at the bottom of the group above. The side handles of a card sit inside the card (7 px) and those of a group just outside it (6 px), so groups that touch keep every handle reachable. A frame that takes the focus while the page loads (the login of the player) no longer scrolls the page to itself until the person scrolls, clicks or types. The Remove question of an installer app's card says it comes back from HomeLab's list.

**Consequence.** Edit mode has more space between the groups than the saved page. A card that was removed and comes back is placed at the end of its group. A hidden card (Continue Watching) still takes a place in the order of the page.

## Fixes after the third live run of edit mode (edit-mode-42)

**Decision.** Adding a card from HomeLab's list marks the stats and calendar blocks of `services.yaml` as changed only when one of HomeLab's own cards is added, not for an app's card (Speedtest, Tailscale, Immich). An app's card from the list has the placeholder key of the shipped file, so the Add card message says it has no key yet and the Remove question says that Undo brings the card back as it was while the list brings it back without its key. When the player group is not first, the groups before it and the groups after it sit two to a row, and a group that would be alone in its row (an odd number of groups) takes the whole row. The scroll guard works on the window and on the inner scroller of the page: until the person scrolls, clicks or types, a scroll while a frame has the focus, or within three seconds after one took it, is undone and the frame gives the focus back. A scroll made by a script at any other time is left alone (the first version only acted while a frame had the focus, and the second did not reset the inner scroller, so the live test still saw the page open at the player).

**Consequence.** A key that was removed with its card is not kept anywhere: Undo is the way to get it back. Dragging a tall card onto a row of small cards still makes the row slide away under the pointer.

## Fixes after the fourth live run of edit mode (edit-mode-45)

**Decision.** The scroll guard no longer listens for a frame that finished loading: a script that scrolls the page just after a frame loaded (the first load of a page that opens with the player group low down) is left alone, and only a scroll made while a frame has the focus, or within three seconds after one took it, is undone. The resize handles of a group sit above those of the cards (z-index 8 against 7), so a group that was made taller keeps its right and bottom handles where a card of the next group touches them. The group of the calendar has no fixed `order` any more: it takes the place it has in the layout, on its own row, like any other group. The size shown while pulling is the height of the outer box, the one the handles sit on, also when an item has padding of its own. The chip "full width" stays: it says the item fills its row, which is what an item that cannot grow does.

**Consequence.** The calendar can be moved in edit mode and the page draws it where the Layout order puts it.

## Fix after the fifth live run of edit mode (edit-mode-46)

**Decision.** The scroll guard keeps every scroll that a script asks for (`scrollTo`, `scroll`, `scrollBy`, `scrollTop`), whenever it is made, and undoes only the jump that a frame causes by taking the focus. The earlier rule undid any scroll made within three seconds after a frame took the focus, so on a slow first load, where the player frame takes the focus about when a script scrolls, a script scroll was put back to the top.

**Consequence.** A widened group in a row of groups takes room from the groups beside it (they share the rest of the row, down to 300 px each, and then drop to the next row); this is how a row of groups is laid out, not a fault of the handle.

## Fix after the sixth live run of edit mode (edit-mode-47)

**Decision.** The number box in the Layout window ("Columns") is styled like the other boxes of the window and is wide enough for its word. It had no style of its own, so it showed white and cut the word to "Colum".

**Consequence.** After a cold load with the player group low on the page, a polling probe in a headless browser can still read the page at the player for a tenth of a second or so before the guard puts it back; a frame cannot be stopped from taking the focus from the page (`inert` on the frame does not stop it), so the guard undoes the jump when the browser reports it. A scroll that a script asks for is never undone.

## Free-size groups, group lock, drop marker and main-pool watchdog (edit-mode-48)

**Decision.** A group can be pulled by any of its edges and corners, including the player group (Media & Entertainment) and the Calendar group. When a group is pulled, the page switches to a flowing layout (class `hl-free` on `#layout-groups`, set by `freeFlow()`), where the groups wrap in rows and a saved width counts at every page width. The wide grid layout (1500 px and more) is used only while no group has a saved width. The drop place of a dragged item is marked by a dashed outline in the accent colour. A group can be locked ("kept where it is") in its edit window; the lock is kept in `localStorage` under `hl-pinned` and is therefore per browser, not on the server. A locked group has no drag grip and cannot be dropped elsewhere. The installer and `homelab-alerts` check the main storage pool: `check_main_pool` reports `pool:main-missing` (bad) when `/mnt/storage` is set up but not mounted and `pool:main-drive-missing` (warn) when one of its member drives is away. The installer no longer makes folders under `/mnt/storage` while the pool is set up but away, and `unlock_storage_folders` leaves the locked mount points locked.

**Consequence.** Before this change a saved group width was ignored at 1500 px and more, because the wide grid forced `width: auto`. The group handles on the left and top move the start of the group, so the group keeps its row position. The lock is not shared between browsers. The watchdog only reads the mounts; it never mounts, unmounts or repairs a drive.

## Fixes after the ninth live run of edit mode (edit-mode-49)

**Decision.** The Main Pool check cuts the options that mergerfs allows after a drive folder in `/etc/fstab` (`/mnt/disks/MAIN2=RW,48015140K`), so a drive that is mounted is no longer reported as missing. A group pulled by its left edge keeps its place in the order; before, it took the start of its row, as a card does. The marker of the drop place is thicker and has a glow in the accent colour, because the dashed outline that every group shows in edit mode made the earlier one hard to see.

**Consequence.** A group at the end of a full row keeps its right edge when it is pulled by the left edge, and the groups beside it give way. A group that is made too wide for its row drops to the next row, as before. The top handles of a group change its height only: the top of a group is set by the row above it, so pulling a top handle up makes the group taller towards the bottom, and pulling it down brings the height back to the height of the content at the smallest.

## The bell is refreshed after an upgrade (edit-mode-50)

**Decision.** When an install or upgrade replaces `homelab-alerts`, the installer runs it once at the end of the step that installs the helper commands, so the bell shows the result of the new version at once. Nothing runs when the script is already the new one, in a dry run, or in the test mode.

**Consequence.** Before this, the bell kept the result of the old version for up to 5 minutes, until the next scheduled run, which is how an old warning stayed on the bell in the tenth live run.

## Handles, flowing layout and cancel in edit mode (edit-mode-51)

**Decision.** After the eleventh live audit (3,189 checks), the handles that did not work were removed or limited. No item has handles on its top edge. Left handles are shown only on a group or one of the two player cards (Navidrome, Jellyfin) that is the last one of a full row, because only there the right edge can stay where it is while the left edge moves. Links, link groups, stat charts and cards in a group have right, bottom and corner handles only. When Edit mode opens on a window 1500 px wide or more, the page switches to the flowing layout (`hl-free`) at once and says so in the hint,. The other groups of a row still share the room that is left (the twelfth live run showed this); pinning their widths needs widths saved as a share of the row, which comes in the next stage. Escape during a drag, and a drop outside the groups, put the item back where it was; while the pointer is outside, the page already shows the item at its old place. Resetting a card that had made its group wider gives the group its old width. The size label shows the real size of the box.

**Why.** The audit found top and left handles that moved other items, changed the order, or did nothing, and a page that jumped on the first pull at wide windows. A handle that cannot do what it shows is worse than no handle. The keyboard focus is taken from the hidden sign-in frame when Edit mode opens, so that Escape reaches the page.

**Consequence.** Stage 2 (edit-mode-52) saves widths as a share of the row, and fixes the lock in the Layout window, the chart height while held, the Stats tiles order, the Look slider at 0 and the keyboard cases.

## Widths of groups as a share of the row (edit-mode-53)

**Decision.** The width of a group, and of a group of links, is saved as a whole number of per cent of its row (5 to 100), written as `width: calc(100% * N / 100)` (for groups of links, `calc((100% - 18px) * N / 100)`, because of the gap between them). The dashboard works the share out when Save is pressed and, after a pull, gives the group exactly that width, so what is seen is what a reload shows. Cards, links, charts and the clock and weather stay in pixels, in steps of 20. A width in pixels that an older version saved for a group is changed to a share, for a row of 1300 pixels (a window of 1440), the next time the panel writes sizes. The mark at the end of each rule shows it as `N%`.

**Why.** Run 11 found a group saved at 540 px that showed 486 px at 1920 and left a gap at 820. A share keeps the same look at every width, and it is the base for the next fixes.

**Consequence.** The other groups of a row still share the room that is left. The panel refuses a share for anything but a group or a group of links, and outside 5 to 100.

## Smaller fixes from the eleventh audit (edit-mode-54)

**Decision.**

- The lock of a group now also switches off Up, Down and the tab choice of that group in the Layout window, which shows a "locked" label. The text of the lock says that only the group is kept in place and its cards can still be arranged.
- The Layout window says that the page changes when the layout is saved, and a number of columns outside 1 to 8 is set to the nearest one with a message.
- The Look slider "Space at the Left and Right" at 0 no longer cuts 4 px off the groups or scrolls the page sideways (the margin of the groups is never below 0).
- A chart that is drawn again while it is pulled (new readings arrive) takes over the height that is held, so the page shows the size the label names.
- An arrow key that should shrink an item that is already as small as its content allows says so and changes nothing (it made a group 2 px taller before). A group, card, link or chart that is already first or last says so when it is moved with the keyboard.

**Not done.** Moving a group up with the keyboard still puts it before the group above it, and a group that comes first in the page takes the width of the first place. The clock and weather stay centred, so their width grows on both sides. The slim Navidrome bar still leaves room beside the tall Jellyfin card. These need a decision about the page layout and are left to Brandon.

## Handles at the edge of the page (edit-mode-55)

**Decision.** The side and corner handles of a group and of a group of links sit 7 px (links: 9 px) outside it. They now move in by what is missing when the room beside the groups is smaller (CSS variable `--hl-out`, the margin of the groups, never below 0), so that at Space at the Left and Right = 0 nothing sticks out of the window.

**Why.** Run 15 found that at 0 the handles of the three groups at the right edge reached x = 1447 in a window of 1440 px, which made the page wrapper scroll 7 px sideways, and the Look drawer can only be opened in Edit mode. The test of edit-mode-54 looked at the page outside Edit mode, so it did not see it.

**Not changed.** An iframe of a player starts 3 px left of the window at 0 (it was seen in run 15; it cannot be scrolled to). It comes from the page of the player, not from the handles.

## Free widths, independent heights and exact pulls (edit-mode-56)

**Decision.**

- A card, group, link or chart is sized on its own. The lists of cards in columns (the media group, the calendar, the Downloaders row, the tiles of the Stats tab) turn into a row that wraps as soon as a card in them gets a width, also after Save. Before, the grid rules of the media group and the calendar won over the row, so a narrower card left an empty column that the other card could not use. The rule of the row now repeats the group id and attribute so that it wins.
- A row where one item has a height does not stretch the other items (`align-items: flex-start`). The page marks the row with `data-hl-top` while a height is pulled; the panel writes the same with `:has` next to every saved height. The least height of an item is measured with the row not stretching, so an item that the tallest of its row stretched can be made smaller again.
- Sizes follow the pointer to the pixel (the 20 px steps are only for the arrow keys), counted from the point where the pull starts (after the first 4 px), so the item does not jump. The panel accepts any whole number of pixels in the old ranges. A group is still saved as a whole per cent of its row, so on release it can move by up to half of one per cent.

**Why.** The user showed that a narrowed card could not be filled, that giving one card a height made all cards of the row (and the charts) the same height with empty space and made it impossible to shrink them again, and that a group jumped when it was pulled slightly.

**Not done.** A chart beside a narrowed chart still grows to fill the row, as before (the charts share the row equally).

## Title stays full width, neighbours keep their height (edit-mode-57)

**Decision.**

- The "Downloaders" and "Watching" title items of a row of cards keep the full width of the row when the row becomes a flowing row (live and saved), so the title is never squeezed between cards.
- When a height is given to one item in a row where the tallest item stretched the others, the others are first given the height they were showing (`pinRow`), so they do not fall to their smallest size. These heights are part of the same change and are saved with it.
- A height is read back from the page after it is set. When the item shows more than was asked (a margin or padding of its card adds to it), the height that is set and saved is lowered by that much, so the item has exactly the height asked for, live and after Save. This also holds for the neighbours that are pinned. The least height of an item is measured with the item not stretched, whatever the row does.

**Why.** Run 17 found the Downloaders title was squeezed next to a card, and that giving one Preview tile a height made the tiles beside it collapse. Run 18 found the pinned tiles 8 px taller than they were, and the pulled tile stopping 16 px above its first height.

**Not changed.** The three open design choices stay with the user: group width with the keyboard, clock and weather alignment, and a slim Navidrome bar beside the tall Jellyfin card.

## Smoother moves and pulls (edit-mode-59)

**Decision.**

- While an item is moved or pulled, the players (iframes) do not take the pointer, and the cards are not blurred behind and do not animate. The user's video showed a pull that stalls when the pointer crosses Navidrome or Jellyfin, and a slow redraw of the glass cards over the players.
- A pull no longer measures the margin of the item on every move (it is found once when the pull starts), and the page does not scan itself again for each change it makes while a card or group is dragged (it does that once when the pointer is let go). The rows are checked once per frame during a width pull.

**Why.** The user said moving things is not smooth.

**Not changed.** The look of the cards returns as soon as the pointer is let go. A narrowed card does not make the card beside it wider by itself; each card is pulled by hand (the user's choice in edit-mode-56).

## One height per row on the real page, and pulls that fill the room (edit-mode-60)

**Decision.**

- On the real page the media group has its own rules (class `hl-jf-side`) that make every card of the row stretch to the tallest one, and the card rule won over the row rule, so a height given to Navidrome or Jellyfin, or to a Downloaders card, changed the card beside it. The row rule now also puts every item of the row at the top (`align-self`), live and in the saved rule.
- A card pulled by its right edge, when it has another card on its left in the same row, fills the room to the end of the row if the pointer ends a little short of the end of the row or up to 40 px past it. Before, a few pixels too many dropped the card below the other, with the room beside it left empty, which looked like something blocking it. A longer pull still takes the whole row.

**Why.** The video after run 19 showed cards of one row with the same height, and a card that could not be pulled to fill the freed room. The test pages did not have the class of the media group, so the tests passed.

**Not changed.** Groups are not filled this way: they share the row by per cent. Keyboard steps stay 20 px.

## A grid editor for the cards of the Stats tab, as a preview (edit-mode-61)

**Decision.**

- The classic editor keeps hitting rules of the real page that the test pages do not have, because it changes the sizes of cards with CSS on top of a flowing layout. A dedicated layout engine, GridStack (MIT, 99 KB, 27 KB compressed), is tried instead, only on the Stats tab and only when the user switches it on (**Grid editor (preview)** in the Edit bar). The classic editor stays untouched for everything else, so there are never two engines on one page.
- GridStack is used only while editing. It is served by the control panel (`ui/gridstack.js`, `ui/gridstack.css`) and loaded when the editor is switched on, so the normal page and `custom.js` do not carry it.
- A group of cards is a grid of 24 columns with rows of 5 pixels (10 pixels until edit-mode-65) and 4 pixels around each card. Cards move only inside their group, are moved by their existing handle, and are resized from 8 places. Gravity is off: a card stays where it is dropped and a freed place stays empty. Other cards only move when a card is dropped or resized onto them, and then they are pushed out of the way (edit-mode-63).
- The start positions are measured from the layout the page has (or from the saved grid), so nothing moves when the editor opens, apart from the rounding of heights to 5 pixels. The least height of a card is the height its content needs; the least width is 80 px.
- Save writes plain CSS Grid rules in a block of its own in `custom.css` (`homelab grid`; four ids of weight so they win over the sizes block and the theme), with the position, size and lock of every card, by card id. Windows of 700 px and below keep the stacked layout. The sizes and flow rule that the classic editor saved for the cards of a group are removed with the same Undo step, because the grid replaces them.
- A lock is saved as `--hl-lock: 1` on the card; the editor reads it back from the page.

**Why.** The user asked for a layout editor that behaves like a visual dashboard builder (independent sizes, no jumping, collisions handled by a real engine, locked cards, reset, an unsaved indicator, saved layout with stable ids). GridStack covers dragging, resizing, collisions and responsive columns; Homepage's cards stay Homepage's cards.

**Not changed.** The charts row, the other tabs, group sizes and the Links tab still use the classic editor until the preview is approved. The order of cards in `services.yaml` is not touched by the grid.

**Changes after the first live test (edit-mode-62).**

- The grid editor styles were outside the `homelab tabs` block of `custom.css`, so `upgrade` and `refresh` never copied them to the server. They now end inside the block; a test checks it.
- While a card is dragged, GridStack makes it `position: fixed`. The editor styles had forced `position: absolute`, so the card was drawn far from the pointer whenever the page was scrolled. The dragged card now keeps `fixed`.
- The move handle, Lock, Reset and the pencil sit inside the card, below the top resize edge, so a group header cannot cover them and the top edge can be pulled from its middle.
- The saved grid no longer replaces the margins of the list. It only widens the list by 4 px on each side, moves the cards up by 4 px and gives the list the height of its cards, so the group keeps the place Homepage gave it (the first live test showed cards 12 px higher).

**Changes after the second live test (edit-mode-63, edit-mode-64).**

- Gravity is off (`float: true`). Reset on a card also puts back the cards that were only pushed away by it, when their old place is free; cards the user moved or resized themselves stay.
- GridStack's own auto-scroll while dragging is off. A card taller than the space under it made the page scroll on and on, because the group grew under the pointer and a 200 px drag dropped the card about 790 px lower. The mouse wheel still scrolls during a drag.
- While the grid editor is on, the panel around a list is clipped (`overflow: clip`), so the 4 px that the list sticks out cannot scroll it.
- Lock and Reset sit to the right of the move handle, so they do not cover the title of a narrow card.

## The grid editor is the editor of every tab with cards, and of the charts (edit-mode-65)

**Decision.**

- The grid editor opens by default on every tab that has groups of cards (it was only on the Stats tab, and only when chosen). **Classic editor** in the Edit bar still switches to the old engine, and the choice is kept in the browser. This is the first of two steps; the classic engine for cards and charts is removed in the second one, after a live test.
- Cards that already have a size saved by the classic editor start from the layout they have on the page, so the user sees the same layout. The saved sizes are removed at the first Save of the group, as before.
- The row of four charts is a grid of its own, saved under the key `@charts` (a name no group can have). While it is edited the charts are moved into a list of their own, one item each, and moved back when the editor stops. They are not drawn again meanwhile. The saved rules make `#hl-graphs` the grid and place each chart by `data-hl-graph`; the box and the margins are computed so the row keeps its place. The older `graph:` sizes and order are removed when the row is saved.
- A group that holds the Downloaders row stays with the classic editor, because that row has no fixed height.
- The handle sits 8 px right of the middle, so the title of a narrow tile is not under it. The pencil and the tools follow it, and the tools are small round buttons with a picture and a tip (their names are kept for screen readers), so they fit on cards that are about 260 px wide.
- The arrow keys on the handle move a card (Shift resizes it), so keyboard users keep what the classic editor gave them.
- Text cannot be selected on the page while the grid editor is on (the drag over a locked card had highlighted text in the live test).

**Why.** The user asked for one layout engine on all tabs and approved the switch after the Stats preview worked on the live page (edit-mode-64).

**Not changed.** Groups are still placed and sized by the classic editor, and the Links tab too. Their move to the grid, and removing the classic cards editor, are the second step.

**Changes after the live test of edit-mode-65 (run 25, section AK).**

- The chart styles (`.hl-dk-card`, `.hl-dk-head`, `.hl-dk-plot` and the rest) apply in `.hl-gcharts` too, not only in `#hl-docker` and `#hl-history`. The grid editor moves the charts into that list, and without this they lost their card look, their legend and their axes while it was open.
- While the grid editor holds the charts, `#hl-graphs` is a plain box again, with the height of its list and the margins it has without a saved layout. The rule is as heavy as the saved `homelab grid` rules (four ids), so a saved chart layout no longer turns the box into a 24-column grid under the editor; that had squeezed the charts to 15 px wide. The margin of a saved chart is set to 0 there for the same reason.
- On a card narrower than the handle row (under 280 px with a pencil, under 200 px without), Lock and Reset sit one row lower at the right edge of the card. They had stuck out of a half-width card, where the resize zone of the group covered Reset so it could not be pressed. The card is a CSS container for this (`container-type: inline-size`), only while the grid editor is on.
- Left open in edit-mode-65 and done in edit-mode-67 (below): a card taller than a whole number of 10 px rows grew to the next row in the grid editor (117 px became 122 px), so the third card of a column sat up to about 15 px lower than in the classic editor.

## The grid has rows of 5 pixels (edit-mode-67)

**Decision.**

- The rows of the grid are 5 pixels high, not 10. A card is now off by 3 pixels at most when the editor opens (it was 5), so the third card of a column no longer ends up 15 to 19 px lower than in the normal view (live test run 25, step AK1).
- The saved layout counts rows, so the numbers change. A mark written by the panel now starts with `r5;`, as in `/* grid:Files & Photos|r5;immich-card:0,0,12,25,0 */`. A mark without it is read as rows of 10 pixels and its `y` and `h` are doubled, so a layout saved before this change opens the same way. It is rewritten in the new form the next time that tab is saved.
- The most rows are now 400 (it was 200), the default height of a card is 14 rows and of a chart 24 rows, and the arrow keys on the handle move six rows (30 pixels) as before.

**Why.** Rounding to whole rows is what moved the cards, and half the row size halves the error. The change to the saved format is small, and old layouts are converted when they are read, so nothing has to be saved again.

**Not changed.** Heights still round to the nearest row, and a card is never made shorter than its content.

**Changes after the live test of edit-mode-67 (run 26, section AL).**

- A saved chart layout is read back from 4 px below the top of `#hl-graphs`, where the charts start (each saved chart keeps its 4 px margin there, while a saved card is pulled up by its padding). With rows of 5 px that offset had rounded to a whole row, so all four charts moved 5 px down when Edit mode was opened on a saved layout (step AK6). `test_grid` now checks that they stay in place.
- A card is never made shorter than its content, so its height in the grid editor is rounded up to the next row and can be up to 5 px taller than in the normal view (Nextcloud: +4.4 px). Rounding to the nearest row (at most 2.5 px off, but up to 2.5 px shorter than the content) was tried and taken back. The user chose the first rule; the AL1 limit of the live test is now 5 px instead of 3 px.

## Resizing on a zoomed page, and Same size (edit-mode-68)

**Decision.**

- The page fit zooms the whole page by 0.9 or 1.1 on some screens, and the browser then reports boxes and pointer moves in zoomed pixels. The classic editor now reads every size in CSS pixels (`cssBox`) and divides pointer moves by the zoom, so a pulled card follows the pointer instead of jumping at the start of the pull. The size label shows CSS pixels, the size that is saved.
- GridStack scales the smallest size of a card for the zoom but not the largest, which cut a wide card to 22 of 24 columns at the first pixel of a pull on a page zoomed by 1.1. The grid editor wraps GridStack's size limit once so the largest sizes are scaled the same way. The vendored `gridstack.js` is not changed.
- Every group the grid editor holds has a **Same size** button between *+ Add card* and *Edit group*. Cards that sit side by side share the width of their row equally, and every card of the group takes the height of the tallest card, so none is shorter than its content. It is a change like a drag: Save keeps it and Cancel takes it back. Nothing happens while a card of the group is locked.

**Why.** The user saw cards jump when resized on a 1440p screen, and asked for an easy way to give the cards of a row or column the same size. The user chose one button, the tallest height, and Save or Cancel as for a drag.

**Not changed.** Groups in the classic editor (the one with the Downloaders row, the Links tab, or every group when the classic editor is chosen) have no Same size button.

## Groups keep their size in Edit mode (edit-mode-69)

**Decision.**

- When Edit mode opens, every group keeps the width it has on the normal page, measured before the groups are shown in rows that wrap. So Edit mode shows the groups where the normal page has them (it used to fall back to the default rows on a wide window), and pulling one group changes only that group: the others no longer stretch or shrink to fill the row, and a group made wider pushes the next one to the next row.
- These kept widths are not a change. When a group is resized, all of them are saved with it, as whole shares of the row (the nearest share, or rounded down if the nearest would move a group to another row), so the page looks the same after Save.
- The rule that kept the group after a pushed-down group on a row of its own is not used for kept widths: with every group at a fixed width it could not tell a group pushed down by a pull from a group that is on a second row anyway.
- The edges of a group are above the handles of the cards of the group beside it in the grid editor; the left handle of the first card had covered the right edge of the group before it.
- Continue Watching shows the handles of Edit mode, like the other cards of its group (its own rule had hidden them).
- The *Classic editor* button is removed. The grid editor holds every group it can; the classic editor keeps the others (the group with the Downloaders row, the Links tab). The old choice of the button (`hl-grid`) no longer counts; `hl-classic` in the browser storage still selects the classic editor for cards, for its tests.

**Why.** The user saw the other groups change size when one was resized, a wider group not pushing the next one down, the groups move to another layout when Edit was pressed, and no handles on Continue Watching. The user chose to fix the group editor rather than move the groups onto the grid, and to remove the classic editor button.

**Not changed.** On a wide window the normal page has a gap of about 18 px between columns of groups that the rows of Edit mode do not have, so a group further right sits up to 18 px (per column) further left in Edit mode and after a group is saved. Groups cannot sit beside the Media group in a column.

## Every card on every tab, live test run 27 (edit-mode-70)

**Decision.**

- **A card of a saved layout follows a drag or a resize.** The saved rules give every card of the group a top, a width and a height (`!important`, so they also work without the script). While a card is dragged or resized, the inline position and size that GridStack sets are copied into variables (`--hl-d-top` and the others) right after GridStack's own steps set them, and one rule of the grid editor puts them first. The saved rules and the saved format are not changed. (A copy by a `MutationObserver` was tried first; it came a step late, because GridStack reads the place of the card back at once.)
- **Only the right edge and the bottom-right corner of a group are above the grid handles.** All edges had been raised in edit-mode-69; the bottom edge then covered the bottom handle of the last card of the group.
- **After a resize, a card is made as large as its content.** Once GridStack has finished (350 ms), a card whose content does not fit (in height or in width) grows to fit, on the side that was pulled, and past the edge of the group on the other side. This holds for a pull, for Shift and the arrow keys, and for Same size. The smallest size of GridStack is still the one measured when Edit mode opens; the fit is what keeps a narrower card from cutting its text.
- **Classic editor: a size taken back with a double click stays off** while the item is pulled again, so only the pulled side changes (the saved width had come back when the height was pulled).
- **Downloaders shows its handle in Edit mode**, like Continue Watching: its rule hid everything but its own box, also the handles of Edit mode.

**Why.** Run 27 tested every card on every tab on the live page, and these were the failures.

**Not changed (for the user to decide).** Continue Watching has a width handle that does nothing, because it always takes its own row. At 900 px the saved grid layouts still apply (from 701 px), so cards do not stack and two cards of Network & DNS cut their text.

## Saved grid layouts start at 1000 pixels; the Classic editor button is back (edit-mode-71)

**Decision.**

- **The saved grid layouts start at 1000 pixels** (they started at 701). Below 1000 pixels the page keeps the layout of Homepage, and Edit mode is not offered (the Edit button and the Edit bar are hidden, as on a phone). The width was measured on the live page as the user asked: at 900 pixels the saved layout of Network & DNS cut the text of Tailscale and Speedtest Tracker; at 1000, 1100 and 1200 pixels no card of a saved layout cut its text. The user chose 1000 pixels without measuring between 900 and 1000. In the panel it is `GRID_MIN`, in the page script `NARROW` of `08_edit_mode.js`, and in the "homelab tabs" block of `custom.css` the two rules that hide the Edit button and the Edit bar.
- **Layouts saved before keep working without being saved again.** When the panel starts, `grid_regen` writes the grid block again from its marks (the same way a Save writes it), if that changes the block. It writes nothing when the block is already in the new form, and it keeps the old block when any layout would not read back exactly the same. The rewrite is an Undo step of its own ("Saved layouts written again by a new version"). On the live page the rewrite changed only the three `@media` lines, and the page at 1440 and 1000 pixels has every card, group, chart and group of links at the same place and size as before (Home, Stats and Links; within 0.5 px).
- **Not changed:** the sizes that the classic editor saves (the "homelab sizes" block, and the rows of the flow layout) still start at 701 pixels, because the request was about the grid layouts. Between 701 and 999 pixels they still apply although Edit mode is not offered there. Whether they should start at 1000 pixels too is for the user to decide.
- **Cards that always take a full row get only the bottom handle** (Continue Watching): a width pulled on them changed nothing. Their saved width and layout are left as they are.
- **A card pulled in by a top corner is no taller than its content needs at the width it gets back.** The fit to the content gives the width back first and measures the height after it; GridStack animates the width for 0.3 s, so the animation is off while the height is measured (Folder Sizes got 289 rows instead of 73 in the unit test).
- **The *Classic editor* button is back**, as it was before edit-mode-69. It was removed in commit `4778d76` (edit-mode-69) after the question "is the classic editor button needed if not remove it" was answered with "Yes, remove it" in a question dialog; the user did not mean to remove it, and the step of the migration that removes the classic editor has not started. It must not be removed again until the user says so.
- **The unit test of the phone layout waits for the list** of Files & Photos instead of a fixed 300 ms (a timing fix: the checks are the same).

**Why.** The user's answers to the questions of run 27 (edit-mode-70).

## The classic editor keeps away from the grid's groups; saved sizes start at 1000 pixels (edit-mode-72)

**Decision.**

- **With the classic editor chosen, the cards of the groups that the grid editor holds and the charts get no move handle, no resize zones and no drops** (`gridKept` in `edit_grid.js`: the cards of `gridCandidates()` while the grid is not the chosen editor). So the classic editor writes no sizes for them. It keeps the group with the Downloaders row (which the grid cannot hold) and the links; the moving and resizing of whole groups is the same as with the grid editor. When the grid editor is chosen again, the move handles of the cards are made before GridStack is built (it uses them as its own).
- **Why:** run 28 found that the classic editor made Immich narrower when its height was pulled (Homepage lays out Files & Photos as a flex column, and the rule that keeps a row from stretching made its cards as narrow as their content), Stats Music shorter when its width was pulled (its list became a row that wraps), and Tailscale overlap AdGuard Home when made taller (a saved grid places every card). The user chose to keep the classic editor away from these groups rather than fix it for them. The *Classic editor* button stays.
- **The saved sizes of the classic editor start at 1000 pixels** (`SIZE_MIN`, they started at 701): cards, groups, links, groups of links, charts, the rows that wrap and the tab of links that wraps. The clock and the weather keep their range of 1181 to 1479 pixels. `sizes_regen` writes an older sizes block again from its marks when the panel starts, the same careful way as `grid_regen` (only when every size reads back the same; its own Undo step; nothing written a second time). It writes the block again where it is (`block_again`), and so does `grid_regen`: when both wrote their block at the end of `custom.css`, the two blocks swapped places at every start of the panel, each time with an Undo step that changed nothing (found on the live page before the fix; two such steps were left in its history then, and taken out again when the history was put back, see the run-29 report). On the live page at 1440 and 1000 pixels every card, group, chart and group of links stayed where it was.
- **A group of links too narrow for its name and its buttons** (less than 100 px left for the name with the shortest buttons): the buttons go on a line under the name (`hl-lwrap`), and the name shows in full. The run-28 report said the Edit button covered the name at 260 px; that was a mistake of the measure (the text range of a name cut with dots still has the width of the whole name): the name was cut to "Entert…" before the buttons. The user asked for the buttons to wrap under the name. On its own line the name is measured by its text: when the name fits left of the move handle but the number of links shown after it does not, the number is left out (`hl-nocount`) instead of cutting the name with dots, which hid the number too (on the live Links tab at 260 px, "Entertainment" with its number needed 136 px and had 126). Only a name that does not fit even without the number is still cut.

## Run 30: three open points decided by the user (edit-mode-73)

- **Folder Sizes is up to 5 px taller in the grid editor than on the page; this is left as it is.** It follows the edit-mode-67 decision above: a height in the grid editor is rounded up to whole rows of 5 px so that nothing is ever cut, so a card may be up to 5 px taller there than on the page. On Stats, Folder Sizes (160.75 px) takes 33 rows, 165 px, 4.25 px more. Its group has no saved grid, so the page keeps Homepage's own height after a Save.
  - The live Save test (editor against the saved page, and Edit mode again) now allows **5 px for the height** of a card, as AL1 already does. This follows that decision; it is not a loosened test. **Positions and widths keep 3 px.**
- **The number of links stays hidden** on a group of links whose buttons wrap under the name, when the name fits only without it (`hl-nocount`, edit-mode-72). The name must stay readable.
- **Last Backup on Stats grows to fit its text** at 1000 px (live data such as "Yesterday 01:01 EST…" can take two lines). Nothing is cut, and its text is not forced onto one line.

## The classic editor is removed; Edit mode keeps the page as it is; Reset grid shows the layout at once (edit-mode-74)

**Decision.**

- **The classic editor of cards and charts is removed** (the second step of the migration that edit-mode-65 started; the user asked for it in run 31). Gone:
  - the *Classic editor* / *Grid editor* button and its choice in the browser (`hl-grid`);
  - the drag of cards between and inside groups, their resize zones and arrow keys;
  - the rows that wrap for cards (`data-hl-flow` on lists of cards), the group that grew with a card, the "whole row" width of a card;
  - the drag, order and sizes of the charts;
  - `gridKept`, `FULLROW`, `NOSIZE`, `playerSync`, and their CSS and tests.

  Kept: Layout, moving and resizing whole groups, the clock and the weather sizes, Edit group, Same size, Add card, the pencils, the Links tab with its links and groups of links, the Look drawer and the Customize panel. A card goes to another group through its pencil window.
- **Sizes the classic editor saved before** (`card:`, `flow:`, `graph:` marks in the sizes block) are not converted: they keep working exactly as written, so the page looks the same, and nothing has to be saved again. The first grid Save of a group (or of the charts) takes them away in the same Undo step, as before. The control panel refuses new ones (`OLD_SIZE_KINDS`). On the live page the Media & Entertainment group still has them (`card:` widths of Navidrome, Jellyfin, Continue Watching, Metube and Downtify, and `flow:Media & Entertainment|2`); the run-31 plan first said there were none, which was a misreading of the user's Saves of 17 December (they moved the sizes block to the end of the file, they did not remove it). They stay until that group is saved with the grid. With the new page files the page measured the same at 1000, 1440, 1920 and 2560 px. In Edit mode the grid shows those widths in whole columns (a 24th of the list), so a card can be up to half a column narrower or wider there than in the normal view (Navidrome 810 against 820 px at 1440); a Save of the group then keeps the grid's width.
- **The grid also holds the group with the Downloaders row.** The user chose (run 31): the row and its two apps (Metube, Downtify) always stay below every other card of the group (`gridDlKeep`), and the saved list of such a group has no fixed height (`height: auto`, `margin-bottom: -8px`), so a closed row, which hides its apps, leaves no gap. In Edit mode the apps of a closed row are hidden as on the page, and the list ends at the last card shown.
- **Continue Watching** can be given any width and height on the grid, saved with the layout of its group, with no script. It had a full row because of `grid-column: 1 / -1; flex: 0 0 100%` in the tabs block and, while a classic size was set, the classic `flow` rule (`flex: 0 0 100% !important`), which beat a saved width; and its group stayed with the classic editor. The user chose (run 31): with nothing to continue the card shows one empty tile (*Nothing to continue*) instead of hiding, so a saved layout has no gap. The look of the card and of the Downloaders row moved from the list item to their inner box, which is now the first child of the item, like the box of any card, so the grid sizes them like cards.
- **A closed Navidrome player.** The user chose (run 31): while the player is closed, the group that holds it shows the layout of Homepage (a slim card, the cards below move up); its saved rules are written under `html:not(.hl-player-min)`. The grid leaves that group alone while the player is closed (the bar says so) and takes it again when the player is opened, when nothing is unsaved.
- **Opening Edit mode moves nothing** (run 31, problem A): on the live Home tab at 1920 and 2560 pixels Calendar had moved beside Files & Photos at half width, and Files & Photos beside Monitoring and Network.
  - The normal page already showed the groups in rows that wrap (`hl-free`, because they have widths of their own), but `keepGroups` measured the widths with those rows off for a moment, in the two-column layout, where Calendar is half wide. It now measures in the layout the normal page has (`normalFree`).
  - Edit mode no longer switches to rows that wrap by itself: only a group that is resized does (`keepGroups(true)`, then `hlFreeFlow(true)`), so a page in the two-column layout keeps it too.
  - The grid read the boxes in zoomed pixels on a page zoomed to fit the screen (0.9 at 1920, 1.1 at 2560), so every card got about 10 % fewer or more rows. It reads them in CSS pixels now (`cssBox`).
  - A saved layout gives its list a fixed height with `!important`, which beat the height GridStack sets, so a group ended up to 8 px early. The height GridStack sets is copied into `--hl-gh`, which the grid rule puts first, and the room under the last card is kept (`gridTail`).
  - Cards no longer play their entrance animation in Edit mode: a card put back in its list started it again and was measured 8 px too low.
- **Reset grid shows the layout of Homepage at once** (problem B). It had only marked the saved layouts for removal and made the grid static, so no card could be moved or resized until Save or Cancel. The rules of the saved layouts are now switched off on the page itself (CSSOM, the file is not changed), the grid is built again from the layout Homepage gives, and every card can be moved and resized; the bar says *Unsaved changes*. Save removes the saved layouts, or saves the new layout when a card was moved or resized after the reset; Cancel reloads the page, which brings them back; Undo in the panel takes a Save back.

- **A card can end far down a tall group.** At 1440 pixels the cards of the media group are stacked, and the group ran past row 400 (2000 px), so the panel refused its Save ("outside the grid"). 400 rows is now the limit of the height of one card (`GRID_MAX_ROWS`, as `MAXH` of the page), and a card can end as low as row 4000 (`GRID_MAX_BOTTOM`).
- **The fit to the content measures with the transitions off.** The motion setting of the Look can make a size animate for longer than GridStack's 0.3 s, so a card made narrower was measured at its old width 350 ms later and got it back (Continue Watching on the live page). The card and its list item now have their transitions switched off while they are measured, which gives them their new size at once.

**Why.** The user's requests and answers of run 31, and the live rounds of run 31.

**Not changed.** Heights in the grid editor are still rounded up to whole rows of 5 px (edit-mode-67, edit-mode-73).

## Run 31: the seven open decisions, closed by the user (edit-mode-75)

All seven decisions of the run-31 report are **closed**. The user's answers, and what was done:

1. **The old Media widths: closed, left as they are.** The `card:` widths that the classic editor saved for the five Media cards stay until the user saves that group with the grid. The normal page does not change. In Edit mode the grid shows them in whole columns, so Navidrome and Jellyfin can be up to 16 px narrower or wider there than on the normal page (edit-mode-74).
2. **Rows of 5 px: closed, up to 6 px taller in Edit mode is accepted.** A height that is not a multiple of 5 px is rounded up to whole rows in Edit mode, so a card can be up to 6 px taller there (5 px, 6 px with the zoom of 1.1 at 2560 px), and what is under it moves down by the same amount. The normal view does not change. The live check of Edit mode against the normal page counts such a difference as expected; places and widths keep 3 px.
3. **Narrower cards grow down: closed, kept.** A card made narrower whose text wraps grows downwards, so nothing is cut off.
4. **The left edge of a group: closed, it works like a visual page builder.** Pulling the left edge of a group (or pressing an arrow key on its left handle) moves that edge, the right edge stays where it is, and the group on its left gives up the room or gets it back, so both stay in one row. Before, every group kept the width it had on the page when Edit mode opened, so the group on the left left no room and the pulled group grew too wide for its row and dropped to the next one. A double click on both handles takes the pull back and leaves nothing to save. The three older tests that expect this (`test_audit51` left handle, `test_audit53` share, `test_live_fixes` player group left edge) pass again, unchanged.
5. **Folded groups: closed, they stay folded in Edit mode.** Opening Edit mode does not open a folded group, so the page does not move. Its handles are on its title bar: it can be moved and made wider or narrower there. Its bottom edge and its bottom corner handles are hidden while it is folded, because its cards are hidden and a height could not be seen. A folded group had been 4 px shorter in Edit mode, because the −4 px margins of the grid passed through its empty box; it is now the same (`display: flow-root`).
6. **The closed player: closed, the handles on its top line are enough.** Nothing changed.
7. **The handles of stacked cards: closed, fixed.** Every handle of a grid card lies inside its card (the corner handles 16 px, 4 px in from the corner), so the handles of two cards never meet in the 8 px between them, and the card under the pointer has its handles on top. Also fixed with it:
   - **A drag lost its first step.** GridStack took the point where a card is held from the first move of the pointer instead of from the press, so a dragged card stayed behind the pointer by that first step (11 rows in one live case at 2560 px). It now takes it from the press (`gridGrabFix`).
   - **One row more on a zoomed page.** The browser lays boxes out in 1/64 of a screen pixel. On a zoomed page a card whose content is exactly whole rows could read back a fraction of that step taller (Navidrome: 757.0139 px for 757 at 1920 px), which was rounded up to one row more, and the card under it moved one row down (Continue Watching at 1920 px). That step is taken away before the rounding (`gridNatural`). A card of a saved layout also opens on the row and column of its saved rule (`gridSavedPlace`).

**Why.** The user's answers of 20 December 2026 to the seven decisions of the run-31 report.

## The Others group, Same size on every group, and the saved-password list (edit-mode-76, run 33)

**Decision.**

- **A group of links missing from the layout goes on the Links tab.** The user's own `bookmarks.yaml` has a group *Others* that is not in the `layout` of `settings.yaml`. Homepage shows such a group on every tab, in a box of its own (`#bookmarks`) below `#layout-groups`, with other margins (34 px further left, 86 px wider at 1440 px) and no icon, and Edit mode gives a group of links a size only inside a tab of links, so it had no group handles. The user chose (run 33): the control panel puts such a group in the layout, on the tab of the other groups of links (*Links* when there is none), with no icon, after the last group of links (`links_unlisted`). It does so when it starts, as its own Undo step (*Groups of links put on the Links tab: …*), and then restarts Homepage, which keeps its own copy of the layout; and at every Save of the links, from the list being saved (a group removed in that Save is not put back).
- **The size message came from a link, not from the group.** A link's height is saved for its box inside the list item, which has 12 px of padding on the live page, so a link of 46 px has a box of 34 px; the panel took heights from 40 px only and refused it (*A size must be a whole number of pixels from 40 to 2000*). And a pull that ended where it began was noted as a change, because the box was compared with the list item. Now a pull that ends where it began is no change, link heights are accepted from 20 px (`LINK_H_MIN`, `LINK_BOX_MIN`), and the page rounds every size and keeps it inside the panel's limits before it sends it (`inLimits`).
- **`icon : …`** (a space before the colon, which YAML and Homepage accept) is read by the panel; the line had been dropped, and the icon lost at the next Save of the links.
- **Same size on every group.** Groups of links have it, between *+ Add link* and *Edit group*; it works as for cards: equal widths in the row (for a list of links, the equal columns, so every width of its own is taken away) and the height of the tallest link as shown. Save, Cancel and Undo as for a pull; a group that already is the same leaves nothing to save. When the three buttons do not fit beside the name but two do, *Same size* goes on a line under the name, so *+ Add link* and *Edit group* stay where the older tests expect them. The group of the Navidrome player has *Same size* while the player is closed too: it opens the player (the grid holds that group only then, edit-mode-74) and applies there; with unsaved changes it asks to save or cancel first.
- **Not given Same size:** the Customize and Terminal groups of the Customize tab, which Edit mode does not edit at all (no handles, no Add card, no Edit group); and the row of charts of the Stats tab, which is not a group.
- **The browser's list of saved passwords.** Two things on the dashboard took the keyboard focus away from the sign-in of the control panel, and the browser closes its list when the field loses the focus:
  - the page blurred a frame when the pointer left it, also when it left the window; the browser draws the list as a window of its own, so moving the pointer onto the list blurred the frame. The frames of the Customize card and the terminal are never blurred by the pointer now, and no frame is blurred when the pointer leaves the window; the players still give the keys back to the page when the pointer moves onto another part of it;
  - the guard that keeps a frame from scrolling the page while it loads blurred a frame that took the focus in the first 12 seconds. A frame that takes the focus while the pointer is over it was clicked by the person, and counts as touching the page.
  The sign-in of the panel is a real form: a username field for the password manager (the panel has none, it is not shown and not sent), the password field (`name`, `id`, `autocomplete="current-password"`) and a submit button. The terminal has no sign-in of its own. Nothing replaces the form while it is open: the tests move the pointer over the box, the page and out of the window for 30 seconds and check the focus and the form all the time. The page itself is reloaded by Homepage when its files change (`/api/hash`), which is not part of this.

**Why.** The user's run-33 requests: Others could not be resized and the bar showed the size message; Same size on every category of every tab; the saved-password list in Brave on Windows closed as soon as the pointer moved onto it.

**Not changed.** The Save and Cancel bar at the bottom right of the window can cover the bottom-right handle of a group that ends there (found at 1000 px); scrolling the page frees it.

## One set of column lines per tab (edit-mode-77, run 34)

**Decision.**

- **The groups stay separate, but the groups in one row share the column lines of the tab.** Every group of cards had a grid of 24 columns of its own. With the 49 % + 51 % rows of the Home tab, the lines of two groups side by side did not match: Jellyfin sat 9.5, 13.1, 18.0 and 24.2 px right of the Monitoring & Management cards at 1000, 1440, 1920 and 2560 px. The user chose this design over one grid for the whole tab (run 34).
- **A group of cards is saved in whole columns of its tab** (`group:Name|12c||`, the rule `width: calc((100%) * 12 / 24)` and `--hl-span: 12`). Its grid has that many columns: the grid mark carries `c12;` when it is not 24, and the rule writes `repeat(12, …)`. The 24 columns of the tab and the columns of a half-width group then fall on the same lines. A group of links keeps its share in per cent, and the row of charts keeps 24 columns.
- **The 49/51 rows became 50/50** (12 + 12 columns), at the user's request.
- **Group edges snap to columns,** and an arrow key on a group edge moves it one column; cards of a half-width group snap to its 12 columns. A width that arrives in per cent (from a page that was open before the update) is turned into columns.
- **Saved layouts are converted once, automatically.** The panel does it the first time it starts after the update, as one Undo step, *Groups and cards put on the 24 columns of their tab* (marker `columns-77` in the panel's state folder, so an Undo of that step is not done again at the next start). Each edge goes to the nearest column line (`grid_scale`, rounding half up, as JavaScript's `Math.round` does). A card that cannot be converted exactly is named in the step's label, with how far it moved. On the user's layout every card converted exactly, and the Media block is unchanged byte for byte.
- **The closed player keeps 8 px between its two cards** from 1000 px (it had 2 px more than every other gap), at the user's request.
- **One layout engine.** Edit mode reads the column count of each group from the page (`gridSpans`), so it shows the same lines as the page and nothing jumps when it opens.

**Why.** The user's run-34 brief (cards of different groups should line up within 1 px) and their answers 1–4.

**Checked.** On a local copy of the page with a test panel on another port: all four widths, normal view and Edit mode, player open and closed, groups folded, the Downloaders row, Stats; Save, Undo, arrow keys. On the live page after `sudo homelab-setup refresh`, measured without signing in: 101 checks, no failures, offsets at most 0.02 px. New tests: `tests/test_edit_mode_34.py`, which fail on the old code.

**Not changed.**

- At 2560 px, Navidrome and Jellyfin are one row (5.5 px) lower in Edit mode than on the page; it is the same with the old code (a natural height of 762.02 px at the zoom of 1.1, more than the 1/64 px that is taken away).
- The Stats row of charts is not a group, so its cards are 2 px off the lines of the groups below it at 1440 px.
