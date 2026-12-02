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

**Decision.** `custom.js` stops the dashboard page from scrolling while the pointer is over the Jellyfin box, Navidrome, the terminal, the Customize panel or the Edit Links panel.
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
**Consequence.** The panel's own refusals stay: no change to the Customize card, no Remove on Navidrome, no cards in Customize, Edit Links or Terminal. The address of a card that HomeLab fills in is locked, as on the Cards screen. A card added by hand has no `id`, so it cannot be resized. The Downloaders row and its apps get no pencil (they are hidden inside the folded row). The pencil and Add card sit above the resize handles (`z-index` 8 against 7), because on the real page the cards of a column touch and the resize handle of one card reaches over the top edge of the next. The card handle stays below them: it sits at the middle, exactly where the visible line of the handle above is, and the pencil (right of the middle) is the one that needs the pointer. Removing an installer card is allowed with a warning, and the card is adopted as customized, so the installer does not add it again.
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

## The Look drawer on the page runs the panel's own look code in the hidden frame

**Decision.** The Look button in the Edit bar opens a drawer (`hl-look`) with the themes, your own themes and Day and Night. The drawer only draws controls. The choices go to the hidden panel frame (`look`, `look-theme`, `look-mine`, `look-pic`, `look-sched`, `look-save`, `look-make`, `look-rename`, `look-delete` in `src/panel-ui/09_edit_look.js`), which holds the draft in the same variables the Customize panel uses (`lookW`, `bgW`, `schedW`) and sends the preview to the page with the messages the page already accepts (`css`, `bg`). The page accepts them from the frame `hl-edit-bridge` as well as from the panel cards. The draft is written by Save, in the same click as moves of cards and links (`look-save` after `arrange` and the links save), and Cancel reloads the page, which drops it. The answer to every action is the whole state again, and each theme tile is drawn from plain data (`themeTileData`) that the panel's own tile uses too.
**Why.** The theme logic is large (colors per card, the picture, personal settings a theme never changes, the version check of the look) and already tested. Writing a second copy on the page would drift. The drawer needs no way to write files of its own. The choice of preview and Save matches how moves work, and it keeps Cancel simple.
**Consequence.** `render()` does nothing in the hidden frame (`?only=edit`), and the frame does not keep a draft in the session storage that the Customize panel could pick up. Day and Night is a draft too (the panel's own card saves at once), and saving it switches the theme right away, so it wins over a theme chosen in the same Save. A theme of your own with a layout or cards part is written at once (with its colors) after a confirmation, and the page reloads, because the panel writes those parts itself. Names of themes must be 30 letters or fewer; the panel checks them again. A refused name stays in the window as a message, so what was typed is not lost. Making a theme with a picture from this machine copies the picture and restarts Homepage (`restarting` in the answer), because Homepage serves only the files that were there at its start; deleting a theme keeps its picture file while `settings.yaml` uses it. Using a theme with layout or cards is two panel changes (the layout and cards, then the look and picture), so it takes two Undo steps.
**Colors and Shape.** The drawer has a second and third section for the colors and the shape settings of the panel's Look screen. A slider, color or choice is sent to the frame at once with `look-set`, and several values that follow each other are sent as one request, so the preview is as fast as the panel's own. The frame accepts only a fixed list of settings with fixed limits (`EDIT_LOOK_NUMBERS`, `EDIT_LOOK_COLORS`, `EDIT_LOOK_FLAGS`, `EDIT_LOOK_CHOICES`, and tab colors for tabs that exist); a test checks that the list and the limits are the ones the panel's `look_clean` accepts. Save waits until the last value has reached the frame. **Reset All Settings** asks first and is written at once (`look-reset`), as in the panel, so it is one Undo step.
**Background and Card Colors.** The drawer's fourth and fifth sections use the same `look-set` request. The four picture sliders travel as a `background` entry and the colors of single cards, bookmarks and labels as maps of the entries that changed (a color of null takes an entry away), so a quick series of changes is still one request and Save still waits for it. The frame checks every name against the panel's own lists (card ids, bookmark names, label names) and every color. A web address is a draft like a slider. An uploaded picture is not: the panel writes it at once and restarts Homepage, as on its own Look screen, so the frame refuses an upload while anything is unsaved (the panel would drop the draft when it reloads its state) and the page reloads afterwards. The page sends the file to the frame as it is, and the frame passes it to the panel's own upload, so the type and size checks are the panel's.
**Motion, Icons, Quick Launch and Names.** The sixth to eighth sections use `look-set` as well. Motion, icons, the quick launch mode and the greeting switch are choices in the same tables; the names of the two drives, the name at the top and the quick launch cards are checked in the frame with the panel's limits (24 letters, no quote mark, backslash, angle bracket, brace or backtick or line breaks; at most 12 different cards, and never the music player or Downloaders). A name equal to the original is not kept, as in the panel. The names and the motion and icons are previewed at once. Quick launch and the name at the top show after Save, because the panel's own preview does not draw them either. The stats bar finds the backup drive by the word in its label, so it first turns a renamed label back into the shipped one (it reads the names from the saved look or from a preview), and the backup tile shows the name given. The quick launch list leaves out the cards the row never shows (the music player and Downloaders). The name of the server is gone: it was shown only in a widget that the stats bar hides, so the panel and the drawer no longer offer it, and a server name saved earlier is dropped quietly at the next save. The ninth and tenth sections finish the Look screen. The logo is a draft: the panel's frame makes the ready-made logos and shrinks a picture from this computer (`logo-tiles`, `logo-art`, `logo-file`), and `look-set` takes the whole logo (`logo`) and checks it with the panel's rules (a web address or a small PNG, JPG, WebP or GIF picture, a link, a size of 24 to 96). The time zone and the city are not a draft, because the panel writes them to the clock and weather widgets at once: `place-search` and `place-save` call the panel's own routes, and unsaved look changes stay as they are.
**Source.** `src/homepage-custom/edit_look.js`, `src/panel-ui/09_edit_look.js`, `themeTileData`, `schedulePackage` and `makeTheme` in `src/panel-ui/07_look_themes.js`, `fromPanel` in `src/homepage-custom/07_panel.js`, `tests/test_edit_mode.py`, `tests/test_repo_consistency.py`.

## Wider cards take the whole row, and a pushed group keeps a row of its own

**Decision.** A card in a list laid out in columns has two sizes, its column and the whole row. The widest size the panel accepts (2400 px) is the whole row: the panel writes `grid-column: 1 / -1` next to the width for a card of that size, and the page shows *whole row* while the edge is pulled past the middle. For groups that sit side by side, a small script (`rowFix` in the Edit script, also run on the saved page) gives the group that follows a dropped group a row of its own, with `data-hl-row` and one CSS rule.
**Why.** Pure CSS cannot say "this item wrapped, so the next one must not move up". The sizes are kept in CSS rules, not in the page, so the whole row needed a value the existing size format can hold; the widest size does, and it needs no new key. The Navidrome player is a column (card, container, box of the frame) so that a taller card, pulled by hand or stretched by its neighbour, gives a taller player.
**Consequence.** The row rule applies only to the flex layout of the groups (windows up to 1499 px on the Home tab). Above that the Home tab is a grid and a group width does not push anything.
**Source.** `rowFix` and `putRow` in `src/homepage-custom/08_edit_mode.js`, `size_rule` in `src/homelab-panel/05_layout_cards.py`, `tests/test_edit_mode.py`, `tests/test_arrange.py`.
