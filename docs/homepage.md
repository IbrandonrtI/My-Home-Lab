# The dashboard

The dashboard is the front door of the lab. It's a [Homepage](https://gethomepage.dev) page with my own styling on top: frosted-glass cards, a status dot on every card and live numbers from the services. It fits anything from a phone to a big monitor. The installer sets it all up, and you can change the look with the Edit button and the layout from the Edit button or the Customize panel.

## Contents

- [The top bar](#the-top-bar)
- [The four tabs](#the-four-tabs)
- [The notification bell](#the-notification-bell)
- [The progress ring](#the-progress-ring)
- [Motion, graphs and search](#motion-graphs-and-search)
- [On a phone](#on-a-phone)
- [Edit mode](#edit-mode)
- [The Customize panel](#the-customize-panel)
- [Keeping it simple](#keeping-it-simple)
- [Where the files are](#where-the-files-are)

![The Home tab of the dashboard on a desktop screen](images/homepage-home.png)

## The top bar

Along the top is a row of small widgets:

- HomeLab shows CPU, memory, CPU temperature and how long the machine has been up.
- Main Pool and Backup Pool show how full each pool is. The backup one says "Connect Backup Drive" until a backup drive is connected.
- Network shows how much data is going in and out.
- Next come the date and time, and the weather for your city.
- The last one is a search box that searches the web.

Quick Launch also works: start typing anywhere on the page and it jumps to a card, searches the web or opens an address.

## The four tabs

### Home

This is where the services live, in groups:

| Group | Cards |
| :--- | :--- |
| Network and DNS | Tailscale, AdGuard Home, Speedtest Tracker |
| Monitoring and Management | Portainer, Beszel, Netdata |
| Files and Photos | Immich, Nextcloud, FileBrowser |
| Media and Entertainment | Navidrome, Jellyfin, MeTube, Downtify |
| Calendar | This Month and Coming Up |

Each card has a dot that shows whether the service is up, and most show live numbers. The AdGuard card shows how many queries it has blocked, the Immich card counts photos and videos, and so on. Click a card to open the service.

The Edit button sits at the end of the tab bar, where the service status pill used to be. The bell and the install ring open their details inside the screen, even on a phone where the bell sits in the middle of the bar.

The Navidrome card is a bit different. It has the music player inside it, so songs play without leaving the dashboard. The player starts as a slim bar. Press the arrow or the bar (*Open the player*) to open it, and the same arrow closes it again. Closing it doesn't stop the music, and the choice is remembered in that browser. Another small button changes the player's height.

![The Navidrome card with the player open](images/navidrome-card.png)

**Continue watching.** When Jellyfin has a card, refresh adds a Continue Watching card under it, once. The card shows a row of posters with what one Jellyfin user has started and not finished, newest first. Each poster shows how far along it is and how much time is left. Episodes show the show's name and poster, with the season and episode underneath. Press a poster to open it in Jellyfin. The row shows the first administrator's progress; to show someone else's, put their Jellyfin user name in `/var/lib/homelab/watching-user`. The list is refreshed every minute by the same job that gathers the stats, and the posters are kept as small pictures so the row loads at once. When there is nothing to continue, or the list is more than 30 minutes old, the card keeps its place and size and shows one empty tile, *Nothing to continue*, so a saved layout has no gap. To fill it right away, run `sudo homelab-stats watching`.

**Downloaders.** Under the players there is one slim row called Downloaders. It starts closed. Press it to open the two apps that download things: MeTube and Downtify. The row stays where it is, and the apps open below it. The row remembers your last choice in the browser you use. Refresh adds the row once and moves those cards right under it, in that order; a card that is not installed is skipped. An app whose card appears later is put in the dropdown once as well, after the app that comes before it in that list. After that the order is yours: move the row or any of the apps on the Cards screen, and an app you take out of the dropdown stays out. The apps are hidden only while the row is closed and sits in the same group as they do. If you remove the row, the apps are always shown. A removed row is not added again; to bring it back, delete `/var/lib/homelab/downloaders-card` and run `sudo homelab-setup refresh`. The services file as it was before the first move is kept as `services.yaml.before-downloaders`.

Continue Watching and Navidrome are ordinary cards: in Edit mode they are moved and resized on the grid like any other card of their group, and the pencil window moves a card to another group. The group that holds Navidrome is first by default and keeps the wide player layout there; move it with the Layout window and every group follows the order you set, at every window width. A removed Continue Watching card is not added again; to bring it back, delete `/var/lib/homelab/continue-watching-card` and run `sudo homelab-setup refresh`. The Navidrome card can be moved but not removed.

The calendar shows holidays, any online calendars you add (Google, school) and your own events. Add them from the terminal with `homelab event add` and `homelab calendar add`.

New services get a card automatically. Every few minutes the lab looks for containers with a web page and makes a card for any that don't have one yet.

### Stats

The numbers tab. It refreshes by itself every few minutes:

| Group | What it shows |
| :--- | :--- |
| Preview | When the last backup ran and how it went, how many containers are running, how many updates are waiting, and how big the folders are (counted again only when something changed) |
| Music Library | How many songs Downtify saved, and the newest ones |
| Library Totals | Photos and videos in Immich, files and shares in Nextcloud, movies, shows and episodes in Jellyfin, and what was added to Jellyfin lately |
| Storage | The Main pool and the Backup pool: used, free, size and health |

A tile that would sit alone at the end of a row stretches over the empty places, so a row never ends in a hole.

Above these groups come two rows of charts. The first row is drawn from `homepage-config/images/history.json`, which the stats job fills in every 15 minutes and keeps for about a week:

- **Temperature** shows the processor and every drive that gave a reading, with a gap where a drive was asleep (it is not woken up for this).
- **Jellyfin plays per day** shows how many times a movie or a show was played over the last 14 days, one smooth line each (music is not counted). It is read from Jellyfin's activity log, so it needs the Jellyfin card's API key like the Jellyfin numbers do. Until then the space holds a note, and `sudo homelab-stats` prints why Jellyfin could not be read.

The second row shows **Docker CPU** and **Docker memory** for the last hour, one stacked area per container. Each chart gives its eight busiest containers their own color and adds the rest together as "other". Pointing at a chart lists every container's value at that minute, the biggest first, and what is inside "other". CPU is shown as a share of the whole machine (all cores together), so 100 % means every core is busy. The control panel samples `docker stats` once a minute and keeps the last 60 readings in `homepage-config/images/docker-trends.json` (a few KB). The charts start empty after an update and fill in over the first hour.

![The Stats tab](images/homepage-stats.png)

### Links

Bookmarks, in groups, each with its logo. [Edit mode](#edit-mode) adds, changes, moves, resizes or removes links and groups of links without editing a file: press **Edit** at the end of the tab bar. A new link gets the color of the other links in its group, so it matches your theme. From the terminal, use `homelab bookmark add NAME URL`. If an older version gave a bookmark a shared logo link that no longer works, `homelab bookmark icons` lists it and `homelab bookmark icons --apply` switches it to a matching icon from the icon set.

### Customize

The control panel and a web terminal. Both are covered below.

## The notification bell

Next to the Customize tab sits a small bell. It borrows the colors and shape of the tabs, so it follows the theme. It stays quiet while everything is fine. When something needs attention, a badge shows how many items there are, and the badge color shows how serious they are: red for something broken, yellow for a warning, blue for information.

Click the bell to open the list. The server checks these things every five minutes:

| What | When it shows up |
| :--- | :--- |
| A service is down | A container stopped or reports that it isn't healthy |
| Updates | New container versions or system updates are waiting, or the machine needs a restart |
| Drives and backups | A pool is missing or almost full, a drive reports a problem, or the last backup failed or is more than a day old |
| Disk space | The boot drive is getting full |
| Tailscale | Tailscale is not connected, so the lab can't be reached from outside |
| Temperature | A drive is running hot |
| Files being written | Something is writing to a storage pool, such as an upload. Updates and drive changes wait until it stops |

The Refresh button in the list looks at everything again right away instead of waiting for the next check. It needs the panel to be running. If the panel doesn't answer, the list says so and keeps showing the last saved result.

An item you can fix from the panel has a button. Update opens the Updates screen, and the drive and backup items open the Drives screen. The bell only reads what the server writes down, and it never changes anything on its own.

![The notification bell with its list open](images/bell.png)

## The progress ring

To the right of the bell, a small ring shows up while something slow is running and goes away when it's done. Click it to see what's running, with a percent, a bar and the current step.

It covers the last install steps that finish in the background (for example `6 of 19 steps done`), updates, drive changes, backups and restores started from the panel, and RAID arrays that build or check themselves for hours. The time left only appears when it can be worked out, and it's a rough guide. A check or a restart can't tell how far along it's, so the ring just turns.

The ring turns amber when an install step failed, is waiting for something you need to do, or hasn't changed for about 20 minutes. The list then names the step and the command to run, `sudo homelab-setup status`. Work of unknown size, such as an upload, gets no ring. The bell says that files are being written instead.

## Motion, graphs and search

A few touches make the page feel alive. All of them follow the theme and can be turned down or off under **Look → Motion, Icons and Quick Launch**.

- Cards lift a little when you point at them, and a soft light follows the pointer across the glass.
- A slow glow drifts behind the cards, tinted with the colors of the theme.
- The small status dot on a card pulses green while the service is up and red when it is down.
- Numbers count up to their value when they first show, and glide to a new value when it changes.
- The system numbers in the top panel are drawn as round gauges for CPU, memory, temperature and storage, with the network speeds (and a small graph of the last hour) and the uptime beside them. Each one has a slot of equal width, so nothing shifts when a number gets longer or shorter. The temperature ring is out of 100 °C and shifts from green to yellow to red as the CPU gets hotter. The backup drive shows only while it is connected. The original widgets stay in the page, hidden, and supply the values. The control panel keeps the history in `homepage-config/images/trends.json` (about 3 KB, a new point every 30 seconds).
- While the page is new, or Homepage has just restarted, a tile that cannot reach its service yet shows a moving placeholder instead of a red "API Error". If the error is still there after about 25 seconds, it shows as before.
- The top of the page is one panel. It holds your name (the admin name you typed in the installer, or the name you set under Look; no "Good evening" in front), the clock and weather, and the system numbers. On a wide screen (1480 pixels or more) all of that fits in one slim row; on a narrower one the name, clock and weather sit above the numbers. The clock and the weather are stacked at the right. Below it is one bar with the tabs, the notification bell, the search icon and a row of small icons that opens your favorite services with one click, each part separated by a thin line.
- The five icons start with Jellyfin, Immich, Nextcloud, FileBrowser and Portainer. Once you have opened a service at least three times, the services you open most often move to the front. The counts are kept in the browser, so each browser and person has their own. The icons stay in the bar on every tab. The small three-dot menu at the end of the row lets you change the row in this browser: add a service or bookmark from the dashboard, add your own link (a name and a web address), move icons earlier or later (drag a row by its handle to a new place, or select the handle and press the up or down arrow key), or remove them. **Use Most Visited** in that menu goes back to the automatic row.
- The Jellyfin card leaves out the Songs count. The small arrow on the card (the same one Navidrome has) opens Jellyfin's own movies and shows library inside the card. While it is open the Jellyfin card sits to the right of the music player, the other services move below the two, the calendar fills the space beside the next group, and the card's counts are hidden (sign in to Jellyfin once in that box). The library is drawn at a fixed desktop width (1137 pixels) and scaled to fit the card, because Jellyfin switches to its small-screen layout in a narrow box. The home slideshow is hidden in this box, so there is no empty gap at the top. It still shows in a normal Jellyfin tab. Select the arrow again to close the library: the card goes back to its normal place and shows its counts. The choice is kept in the browser. On a narrow window the two cards stack.
- Pointing at the Jellyfin library, the music player, Terminal or Customize keeps the page itself still, so scrolling to the top or bottom of one of them does not move the dashboard. Move the pointer off the frame to scroll the page again.
- Press `Ctrl+K` (or select the search icon in the bar) to search every card, bookmark and tab, then `Enter` to open it. This is in addition to the Quick Launch that starts when you type.

Motion is Subtle by default. A device that is set to reduce motion always gets none of the movement. The name at the top, the quick launch row and the magnifier are hidden on a phone, where the page's own search bar stays.

## On a phone

On a tablet or a narrow browser window (up to about 1180 pixels wide) the gauges at the top sit in one panel of three columns, with Network on its own row. On a phone the cards stack in one column. It's the same dashboard, so the services and the player work the same way. The gauges at the top sit in one compact panel of two columns, and Network has its own row under a thin line, with its graph reaching across to the edge. If you added a logo, it sits centered at the top of that panel, above a thin line. The tab names are sized to fit the width of the screen. The Continue Watching row scrolls sideways.

<img src="images/homepage-phone.png" alt="The dashboard on a phone" width="300">

## Edit mode

Each tab has an **Edit** button at the end of the tab bar. It lets you arrange the page itself: cards, groups, links, the charts of the Stats tab, the tabs, the colors and the look. There are no Layout, Cards or Links screens in the Customize panel any more; everything they did is here.

1. Press **Edit**. A small window asks for the Customize panel password the first time, and again whenever that login has run out.
2. Cards are moved and resized on the grid, inside their group (see [Grid editor](#grid-editor)); to put a card in another group, choose the group in its pencil window. Drag a group by the handle at its top right corner to change the order of the groups. Press **Escape** while dragging, or let go outside the groups, and the group goes back to where it was. With the keyboard, focus a handle and press an arrow key.
3. To resize a group, drag a handle on its right edge, its bottom edge or its bottom right corner. A group that is the last one in a full row also has handles on its left side. Pulling them works as in a visual page builder: the left edge moves, the right edge stays where it is, and the group on its left gives up the room (or gets it back), so the two stay in one row. The arrow keys on the left handle do the same. A pull that is taken back with a double click on both handles leaves nothing to save. Edit mode shows the groups where the page has them. When a group is resized on a window 1500 pixels wide or more, the groups are shown in rows that wrap, as they are after a size is saved, and every other group keeps the width it had. The clock and the weather at the top have a handle on their right edge only. A size follows the pointer to the pixel, and the arrow keys change it in steps of 20 pixels. The width of a group of cards snaps to whole columns of its tab (24 columns across the page; half the page is 12), and an arrow key on a group edge moves it one column. A group of links keeps its width as a share of its row, in whole per cent. Either way a width looks the same on a narrower or a wider window. With the keyboard, focus a handle and press an arrow key. Double-click a handle to put the item back to its automatic size. The handles of a group on the right or left edge of the page sit outside it; when **Space at the Left and Right** (in Look) leaves less room than that, they move in by what is missing, so the page does not scroll sideways.
4. Press **Save** to keep the change. The page reloads with the new arrangement. **Cancel** drops every change; when something was changed it asks once more (*Discard changes?*).
5. To change a card, press the pencil next to its handle. The window shows the name, the address, the icon, the short text, the green or red dot that shows whether the card is running, the group the card is in (an existing group or a new one on a tab of your choice) and, for cards that read live numbers with a key, a box for the API key or password. **Remove** asks once more before it removes the card. A saved key is never shown: the box says whether one is saved, and an empty box keeps it; *Undo* puts the old key back. To add a card, press **Add card** next to a group's handle: either type a new card, or choose cards from HomeLab's list.
6. On the Links tab, the same works for links, and a group of links has handles on its right edge, its bottom edge and its bottom right corner too. The pencil on a link changes its name, address, icon, short label and description, or removes it. **Add link** at the top of a group adds a link to it. **Edit group** renames the group or removes it with all its links, and **Add group** in the bar at the bottom makes a new group with its first link. Drag a link by any part of it to move it inside its group or into another group, and drag a group by the handle on its name line to change the order of the groups. With the keyboard, hold Shift and press the up or down arrow on a link's pencil, or press an arrow key on a group's handle. Moves are kept with **Save**, like moves of cards. The order of the groups is also written to the page layout, so the dashboard shows it after a reload.
   Links and groups of links can be made wider and taller, on every side and corner; each keeps a width of its own, and a list of links becomes a row that wraps. A link that is moved to another group loses the size it had.
   **Same size** sits between *+ Add link* and *Edit group* on every group of links, as it does between *+ Add card* and *Edit group* on every group of cards. For links it works like it does for cards: the links of a row share its width (in a list of links, that is the equal columns of the list, so every width of its own is taken away), and every link takes the height of the tallest link. Save keeps it, Cancel takes it back, and **Undo** in the panel takes a Save back. A group that already is the same leaves nothing to save. In a group too narrow for the three buttons beside its name, *+ Add link* and *Edit group* stay on the name line and *Same size* goes on a line of its own under the name.
   A group of links that is in `bookmarks.yaml` but not in the `layout` of `settings.yaml` (one written by hand, like *Others*) is shown by Homepage on every tab, in a box of its own below the other groups, where it could not be resized. The control panel puts such a group in the layout, on the tab of the other groups of links (*Links* when there is none), with no icon: when it starts (its own step in **Undo**; it then restarts Homepage so the page shows it) and at every Save of the links. A line such as `icon : ...` (with a space before the colon) is kept as it is meant.
7. Every pencil window has a **Color** field, for cards, links, groups of links, groups of cards and the charts of the Stats tab. It tints the background and sets the accent; pick one of the swatches or any color, or press *Default* to go back to the theme's own look. The color is kept with the rest of the window. The small tiles and the calendar of the Stats tab have no pencil: their colors are in the Look drawer under *Card Colors*.
8. The four charts of the Stats tab (Docker CPU, Docker memory, temperature and plays) are arranged on the grid like cards: drag one by the handle at its top to move it, and pull its edges and corners to resize it. They have a pencil for the color. The new places and sizes are kept with **Save**.
9. **Layout** in the bar opens a window with the tabs and their groups. Add a tab, rename it, move it left or right, move a group to another tab, change the order of the groups with Up and Down, choose *Cards in a list* or *Cards in a row*, the number of columns (1 to 8; a larger number is set to 8) and the icon of a group, and on a tab of links how many groups sit in a row. A group that you kept in place (the lock in its Edit group window) shows a *locked* label there, and its Up, Down and tab choices are off; the lock keeps only the group where it is and at its size, and its cards can still be arranged. The page changes when you save the layout. **Save the layout** writes everything as one step. **Put HomeLab's Cards Back** (here and in the Add card window) returns the cards that HomeLab fills in to their own name, icon and group and shows hidden ones again; your own cards are kept. The cards of HomeLab's apps (Speedtest Tracker, Tailscale, Immich and the others) come back too when you removed them, but without their key: add it with the pencil, or press Undo right after the removal to get the card back with its key.
10. **Edit group** next to *Add card* changes the name, the icon and the color of a group of cards, or removes it with all its cards after asking once more. The groups that HomeLab fills in keep their name and cards; their icon and color can be changed.
11. **Look**, next to the Edit button at the top right, opens a drawer at the side of the window. It has ten parts, chosen at the top of the drawer: **Themes** (the themes, your own themes, which can be used, renamed and deleted, *Make a Theme from These Settings*, and Day and Night), **Colors** (the main, glass, text and smaller text colors, each as a color picker, a hex code and a few swatches; Card Tint on or off; how solid or transparent the glass is; the shine and raised edge of the glass; the glow; a dark or light look; the text style; how strong the card colors are; the card depth; and a color for each tab) **Shape** (how round the corners are, the brightness of the card edge, the space at the left and right, and the darkness over the picture), **Background** (the picture, a picture from a web address, the four sliders for blur, brightness, color and how much of the picture shows, and *Restore Default Sliders*) **Card Colors** (the color style, one color for everything, and a color for single cards, tiles, calendar, bookmarks and group labels, with the icon style of the labels), **Motion and Icons** (Off, Subtle or Lively motion, and Glass Plates or Plain icons), **Quick Launch** (Most Visited, Choose Cards with up to 12 cards, or Off) and **Names** (the names of the two drives, and whether the top of the page shows a name), **Logo** (one of ten ready-made logos in a color you choose, a picture from this computer, which is shrunk to fit, or a picture from a web address; the size, a web address the logo opens, and whether it shows) and **Time Zone and City** (the time zone of the clock and the city of the weather card), with **Reset All Settings** below them. Choosing a theme or moving a slider shows the result on the page behind the drawer right away. Everything is a preview and is kept with **Save**, like moves; **Cancel** puts the page back. **Reset All Settings** asks first and then writes the defaults at once (the page keeps the Edit mode, and one Undo takes it back). *Also change the background picture* decides whether the picture of the theme comes with it. Day and Night is kept with Save too, and when it is saved the dashboard switches to the day or night theme right away. A theme of your own that also contains the layout or the cards asks first, because those are written at once and the page reloads; Undo takes it back in two steps (the colors and the picture, then the layout and the cards). Making a theme that has a picture from this machine restarts the dashboard for about 10 seconds, because Homepage serves only the pictures it knew at start, so wait a moment before pressing Save. Deleting a theme keeps its picture while the dashboard is using it. A picture you **upload** (JPG, PNG, WebP, GIF or AVIF, up to 14 MB, checked by the control panel) is written at once, and the dashboard restarts for about 10 seconds. So the drawer asks you to press Save or Cancel first when there are unsaved changes. Quick launch and the name at the top of the page change on the dashboard after Save; the motion, the icons and the drive names show at once. The logo shows on the page at once and is kept with Save. The time zone and the city are written at once, and the clock and the weather show them after you reload the dashboard.

What to know:

- Nothing is written until you press Save. A save is one change, so **Undo** in the Customize panel takes it back in one step. That includes sizes: a move and a resize saved together are taken back together.
- While you edit, the Edit button reads *Editing* and a Save and Cancel bar stays in the bottom right corner of the window as you scroll. Holding a group or a link close to the top or bottom edge of the window keeps scrolling the page until you move away or let go.
- The Jellyfin library that can be open inside its card does not react to the mouse while you edit, so a card can be dropped anywhere, including over it.
- Pressing the name of a group, on the normal dashboard and while editing, folds or opens it, like the small arrow at its right. Opening Edit mode does not open a folded group, so the page does not move. A folded group shows only its title bar, and its handles are on that bar: it can be moved and made wider or narrower. Its bottom edge and its bottom corner handles are hidden while it is folded, because its cards are hidden and a height could not be seen; the cards of a folded group cannot be arranged until it is opened.
- You can open another tab while you edit, as long as nothing is changed. With changes that are not saved, the tab buttons answer *There are changes that are not saved yet* until you press Save or Cancel. A new tab starts as a fresh page: nothing from the old tab is carried over. For the first moment after a tab opens (well under a second), moves and sizes answer *The tab is still opening. Try again in a moment.*, and then *The tab is open now. Try again.* The arrow that closes the player works while you edit. While the player is closed, its group shows the layout Homepage gives it (a slim Navidrome card, the cards below move up), also when the group has a saved layout; the grid leaves that group alone until the player is opened again, and the saved layout comes back with the open player.
- **Same size** on the group of the player works while the player is closed too: it opens the player first (the grid only holds that group while the player is open), then gives the cards the same size. With changes that are not saved it says to save or cancel first.
- The group that holds Navidrome and the Calendar group stay where they are on the page, so they have no handle. Cards that belong to the panel itself cannot be moved.
- A group that has no cards left when you press Save is removed, as before. Moving a card that HomeLab fills in (on the Stats tab) marks its block as customized, so `sudo homelab-setup upgrade` stops rewriting it.
- Save refuses and says so when the cards in the file no longer match the page, for example when the lab added a card while you were editing. Reload the page and arrange it again.
- When a group is given a width and the group after it no longer fits, that group drops to the next row and the groups after it stay below it. The numbers in the top bar (CPU, memory and the others) cannot be resized.
- A width in pixels that an older version saved for a group is changed to a share of the row the next time sizes are saved, worked out for a window 1440 pixels wide. For a group of cards that share is in columns of the tab.
- A group of cards takes whole columns of its tab, and its cards use those same columns, so cards of groups side by side line up (edit-mode-77). Before, every group had 24 columns of its own, and the column lines of two groups did not match. The first time the control panel starts after the update, it puts the saved widths and layouts on those columns. In **Undo** that is one step, *Groups and cards put on the 24 columns of their tab*. A card that cannot be put on a column exactly is named in that step, with how far it moves.
- Saved sizes are kept in their own block of `homepage-config/custom.css` (`homelab sizes`), which `sudo homelab-setup refresh` leaves alone. They apply from 1000 px, like the saved grid layouts (before, from 701 px; the control panel writes an older block again from its marks the first time it starts after the update, as its own step in **Undo**); the clock and the weather only from 1181 to 1479 px, where they have a row of their own. From 1480 px they share one row with the system numbers, so they keep their automatic size there and show no handles, and a size saved in a narrower window does not apply (it could cut the numbers off). Narrowing or widening the window while editing takes their handles and any unsaved width away, and brings them back, as the window enters or leaves that range. On a phone every card keeps its automatic size. Sizes of cards, rows of cards and charts that the classic editor saved before it was removed keep working as they are, until the group (or the row of charts) is saved with the grid, which takes them away; the control panel does not write new ones.
- Changes to cards are written at once, not with Save. Each one is a change of its own, so **Undo** in the Customize panel takes back the last one. The page then reloads and opens Edit mode again. If there are moves or sizes that are not saved yet, the pencil and Add card ask you to press Save or Cancel first.
- The address of a card that HomeLab fills in cannot be changed (the window shows it greyed out); its name, icon and text can. Removing such a card works, and HomeLab's list brings it back. The Navidrome card has no Remove, and the Customize card and the cards of the panel's own groups have no pencil. The Downloaders row has no pencil, because it is a dropdown and not a card. Its two apps (Metube and Downtify) have one while the row is open; press the row, also while editing, to open it. A group with a card that was added by hand cannot be arranged on the grid, because that card has no id.
- In a group of links too narrow for its name and its buttons on one line (when less than 100 px would be left for the name), **+ Add link**, **Same size** and **Edit group** go on a line of their own under the name, so the name shows in full. When the name fits there but the number of links after it does not, the number is left out while Edit mode is open.
- Changes to links and groups of links are written at once in the same way, and each one is a step of its own for **Undo**. A link name can be used only once on the Links tab. Moves are not written at once: while links or groups are moved and not saved, the pencil and the Add buttons ask you to press Save or Cancel first. A group is removed together with its last link, because the panel keeps no empty groups. Moving a group to another tab is done in the Layout window. Links cannot be dragged with a finger, only with a mouse, a pen or the keyboard. The order of the groups is saved in the `layout` of `settings.yaml` as well as in `bookmarks.yaml`, because the dashboard orders groups by the layout. When a group has no links left after a move, Save removes it. Save refuses and says so when the links were changed in another window after Edit mode was opened. The Edit button is not shown on a window narrower than 1000 pixels, where the saved grid layouts do not apply either. On a narrow window the tab bar wraps and the Edit button moves to a second row.

### Grid editor

Every tab that has groups of cards, and the row of four charts at the top of the Stats tab, is arranged with the grid editor. It lays the cards out on a grid with [GridStack](https://gridstackjs.com/) (MIT licence). There is no other editor for cards any more (the classic editor was removed). The Links tab, and the place and size of whole groups, keep their own handles (see above). Opening Edit mode moves nothing: every group and card stays where the page has it (the heights of cards are rounded up to whole rows, so a card can be up to 5 pixels taller).

- The tab has 24 columns. A group is a grid with as many of them as it covers (12 for a group half as wide as the page), with rows of 5 pixels; the row of charts has 24. So a card of one group lines up with a card of the group beside it. A card is moved by its handle (the small bar on its top edge, a little right of the middle) and resized from any edge or corner. Every handle sits inside the card it belongs to, so the handles of two cards never meet in the space between them, and the card under the pointer has its handles on top. A dragged card stays under the pointer from the moment it is taken hold of, also on a page zoomed to fit the screen. Cards never overlap: a card that is in the way is pushed down, and a freed place stays empty. A card moves only inside its own group, and a chart only inside the row of charts.
- The pencil (when the card has one) sits next to the handle, and **Lock** and **Reset** appear after it when the pointer is on a card. **Lock** keeps a card where it is and at its size; no other card can push it. **Reset** puts one card back where it was when Edit mode was opened, and brings back the cards that it had pushed away. **Reset grid** takes the saved grid of the tab away: the cards and the charts show at once the layout Homepage gives them, the bar says *Unsaved changes*, and every card can still be moved and resized. **Save** keeps it (or the new layout, when you moved or resized a card after the reset); **Cancel** brings back the saved layout, and **Undo** in the panel does after a Save.
- The keyboard works too: focus the handle of a card and press the arrow keys to move it one column of the tab or six rows (30 pixels), or hold Shift with them to make it wider or taller.
- While there are changes that are not saved, the bar says *Unsaved changes* and Save is available. Cancel puts everything back.
- Save writes the grid as plain CSS Grid rules in its own block of `homepage-config/custom.css` (`homelab grid`), so the saved layout shows without any script and GridStack is not loaded on the normal page. The sizes that the classic editor saved for the cards of a group, or for the charts, are removed when the grid is saved for them. Cards that already have a saved size are read as they are, so the grid starts from the layout you see. A card of a group saved with the grid opens on the row and column of its saved rule, so it is not moved by the rounding of a zoomed page. The order of the cards in `services.yaml` does not change.
- In the group with the Downloaders row, the row and its two apps always stay below every other card of the group: the grid moves them down when another card is put lower. So a closed row, which hides its apps, leaves no gap. While the row is closed its apps are hidden in Edit mode too; open it to arrange them. Continue Watching can be given any width and height and keeps them after a reload. The charts are not drawn again while they are being arranged; a new reading shows once Edit mode is closed.
- The saved grid layouts start at 1000 pixels. A narrower window (a tablet, a phone, or a small browser window) keeps the layout of Homepage, and Edit mode is not offered there. Below 1000 pixels the cards of a saved grid had too little room and cut their text (Tailscale and Speedtest Tracker at 900 pixels). Layouts saved before this change, which started at 701 pixels, are written again by the control panel the first time it starts after the update, from the marks in the grid block, so they keep working without being saved again; that change has its own step in **Undo**.
- The files of GridStack are kept in the panel's `ui` folder (`gridstack.js`, `gridstack.css`) and are fetched only while Edit mode is open.

## The Customize panel

The Customize tab is a small control panel. Its sign-in is a real form (a username field the panel does not use, and the password field), so the browser can offer and fill a saved password; the dashboard keeps the keyboard focus in the control panel and the terminal while the pointer leaves them, so the browser's list of saved passwords stays open when the pointer moves onto it. It uses the admin password you chose at the start of the install (change it later with `homelab panel password`), and it only runs on the server. After four wrong passwords from the same device it makes that device wait, a little longer each time. Other devices are not affected, and the count is forgotten after 15 minutes. You can also open it directly at `https://pc.your-tailnet.ts.net:1100`. It has four screens: Drives, Upload, Backups and Updates, and **Undo** at the top right takes back the last change made anywhere, including in Edit mode. The look of the dashboard (themes, colors, background, names, logo and the clock and weather place), the tabs, the cards and the links are changed in [Edit mode](#edit-mode), not in the panel.

### What the Look settings do

These settings are in the Look drawer of Edit mode (see above). The Customize panel no longer has a Look screen, so a phone or a window narrower than 1000 pixels, where Edit mode is off, cannot change them; open the dashboard on a larger screen for that.

- Themes: there are ten ready-made looks: Pastel Night, Violet Glow, Arctic Slate, City Lights, Retro Amber, Deep Teal, Frosted Wave, Mica Blue, Crystal Glass (light, clear glass with raised edges and dark text) and Crystal Night (the same glass in a dark version). Several are based on well-known color schemes (Catppuccin Mocha, Dracula, Nord, Tokyo Night, Gruvbox and Solarized Dark). A theme sets the colors, the glass, the shapes, the text style, the background picture and the panel itself. A look saved with an older theme keeps working until another theme is chosen.
- Day and Night: the dashboard switches to one theme by day and another at night, for everyone who has it open. It uses sunrise and sunset at the weather city (or two fixed times). The switch is made by the control panel, so it works while no browser is open. Names, the logo, motion and quick launch are never changed by it, and a theme you choose yourself stays until the next switch. Its settings are in `homepage-config/.panel-schedule.json`.
- Motion, Icons and Quick Launch: Off, Subtle or Lively motion; every icon on the same glass tile or shown as it is; and which cards are in the quick launch row (the most visited services, or up to 12 that you choose, or off).
- Your own themes: *Make a Theme from These Settings* saves the current look under *Your Themes*, optionally with the background, the layout and the list of cards. Choosing one asks first, and Undo reverts the layout and cards in one step. A theme never overwrites a card's address or widget settings. Custom themes live in `homepage-config/.panel-themes.json`, so a backup of that folder keeps them.
- Shape and colors: sliders for rounded corners, glass clarity and blur, the shine and the raised edge of the glass, a glow around the cards, and how dark the layer over the picture is, with a live preview. A Light or Dark choice and a text style (Apple, Windows, monospace or rounded, using fonts already on the device) are there too. You can set one color for everything or a different color for a single card, tile, bookmark or group label.
- Names and Logo: your own names for the two drives, and what the top left of the page shows: your name, a logo, both side by side, or neither. The name can be changed or left empty to use the admin name.
- Time Zone and City: the install finds both from your internet connection. This card changes the clock's time zone and the weather city.
- Background Picture: pick a picture and set how blurry, bright and colorful it's. The installer stores all ten theme pictures (kept in the `theme-pictures` folder of the repository) before Homepage starts, so picking a theme doesn't restart the dashboard. If one is missing, the dashboard loads it from its web address until `sudo homelab-setup refresh` stores them all (that restarts Homepage once). Choosing a theme never restarts the dashboard.

In the Look drawer a change is a preview until you press Save. Day and Night is kept with Save too, and Time Zone and City is kept as soon as its own button is pressed. The cards of the Customize panel carry a small label: *Saves Now* means the card's own button keeps the change at once, and *Runs Now* is used on the Drives, Upload and Updates screens, where buttons act at once. Every button in the panel acts as soon as it is pressed, so the panel has no Save button.

### Drives

A picture of the storage, in the style of TrueNAS.

- The Main pool and Backup pool boxes, with a tile for each drive showing its name, size, how full it's, its temperature, its health and whether it's asleep.
- Drives that are connected but not in a pool wait at the top. Drag one into a pool to add it, or select it to see its details and buttons: the model, serial number, file system and how much of it's used. The panel looks at the drive read-only for a moment to count, and changes nothing on it. A USB stick or memory card has no health report and no motor, so its card says "Not Reported" and "Always On".
- Configure Drives builds ready-made setups: a plain pool, a mirror, SnapRAID, ZFS and RAID. A SnapRAID setup updates its protection data every night at 04:00. When more than 40 files were deleted since the last update, the update does not run and the bell says so, because it would make those files impossible to restore. If the deletions are meant, run `sudo drives snapraid sync` once. A SnapRAID setup built before this limit existed needs `sudo drives snapraid schedule` once to get it.
- **Move Folders** appears on a pool box that has two or more drives. It lists the top-level folders (Movies, Shows, Music and so on) with their size on each drive. Tick the folders, choose the drive they should go to, and press **Move the Folders**. Every file is copied and checked before the old copy is removed, the pool looks the same afterwards, and the page can be closed while it works. The option *Keep new files of these folders on their drive* (on by default) makes new files go to the drive that already holds their folder, for example new movies to the Jellyfin drive. It applies to the whole pool, and the same dialog has a **Turn Off** button when it is on. It is not offered for SnapRAID, ZFS or RAID setups.
- Taking a drive out copies its files to the other drives first. Every action that could erase something asks for confirmation.
- Fix Drives mounts the pools again after a power loss or a disconnection, checks that Immich and Nextcloud can find their files and starts the containers. If a drive is gone, a warning card keeps those two stopped and offers **Restore From Backup** or **Start on Empty Folders** ([details](maintenance.md#if-a-data-drive-fails-or-goes-missing)). A restore shows a progress bar and a **Cancel** button that removes what it copied. Fix Drives also makes sure the music folder is writable, so song uploads work.

![The Drives screen of the Customize panel](images/panel-drives.png)

### Upload

The Upload screen sends photos and videos straight to Immich, and songs straight to the music folder, from any device. Photos go through an Immich key that you paste once, and the panel keeps it in a private file on the server. Songs are saved as they are, and a song with the same name is never replaced. Navidrome picks up new songs at its next scan, within the hour.

![The Upload card](images/panel-upload.png)

### Backups

The Backups screen is a task list like the one in TrueNAS. A task copies a folder somewhere on a schedule, and every run keeps a version that can be restored. The destination can be a drive, another computer over SSH, or the cloud (Backblaze B2, S3, Google Drive and others). You can run a task right away, and browse and restore its versions.

For a backup kept on a drive of this computer there is also a **Download** button. It opens a small browser of the backup where you can save a single file, or a whole folder as a `.zip`, to the device you are using. That's the way out when nothing else works. The schedule can be every hour, every day, every few days (2 to 30), every week or every month. The nightly backup of the files is the first task in the list. Its **Edit** window has the same schedule choices, a setting for how many days deleted or replaced files are kept (30 by default) and a **What to back up** list with a tick box for each folder of the Main pool. An unticked folder is not copied, and the window says what that means for restoring.

![The Backups card with a nightly task](images/panel-backups.png)

### Updates

One page for everything that's waiting to be updated, with a button for each.

- Containers: shows which services have a newer version. **Check Now** looks again. **Update Containers** dumps the databases first and then updates the services one by one. If an upload or a backup is running, nothing is updated. The row says why and offers **Update Anyway**, but it's better to wait and press **Update Containers** again.
- System: the packages from Ubuntu or Mint. **Update System** installs them, which can take several minutes. Ubuntu sometimes holds a few packages back. The screen says how many, and they don't count as waiting. `sudo apt full-upgrade` installs them anyway.
- Restart: shown only when a system update needs it. **Restart Machine** asks first.

A loading bar fills as an update runs, with the log under it. For containers it counts the steps, and for the system update it counts the packages, using what the update tools actually print. **Check Now** and **Restart Machine** can't tell how far along they are, so their bar just pulses. The update carries on if you close the page.

![The Updates screen](images/panel-updates.png)

### The web terminal

Below the panel is a terminal in the browser. It's a shell on the server, signed in as the server user, so you can run commands from a phone. It uses the same password as the panel.

![The web terminal showing the homelab screen](images/panel-terminal.png)

## Keeping it simple

`homelab simple on` hides the small description text under every card name, for a calmer page. `homelab simple off` brings it back.

## Where the files are

| What | Where |
| :--- | :--- |
| The dashboard's settings, cards, widgets and styles | [`homepage-config/`](../homepage-config/) |
| The control panel's web page | [`panel/`](../panel/) |
| The program behind the panel | [`scripts/homelab-panel`](../scripts/homelab-panel) |
| The Homepage stack | [`stacks/homepage.yaml`](../stacks/homepage.yaml) |
