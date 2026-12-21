  // ---- Grid editor: the cards of every group, and the row of charts on the Stats tab, laid out by GridStack ----
  // GridStack is loaded from the control panel while Edit mode is open, and is never part of the normal page. What it shows is saved by the panel as plain CSS Grid rules (rows of 5 pixels), so the saved layout needs no script.
  // Columns (edit-mode-77): a tab has one set of 24 column lines across its row of groups. A group with a width of its own covers a whole number of them (--hl-span, written by the panel), and its cards are laid out on those same columns, so a card of one group on a column line lines up with a card of another group on that line. A group without a width (and the row of charts) has all 24. L.cols is the number of columns of a list.
  var GRID = { cols: 24, row: 5, gap: 4, min: 80 }, GRID_CHARTS = "@charts", GRID_CHART_IDS = ["docker-cpu", "docker-mem", "temp", "plays"];
  var GRID_ICONS = {
    lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
    unlock: "M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2z",
    reset: "M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"
  };
  var HINT_GRID = "Drag a card by its handle or pull its edges. Save keeps it.";
  var gridLists = [], gridLoad = null, gridTok = 0, gridOff = [], gridAsk = 0, gridMore = null, gridFollowing = null;
  // The Downloaders row and the apps it opens and closes. A closed row hides its apps, so in a saved layout they stay below every other card of their group (edit-mode-74): hiding them then leaves no gap, because nothing is placed under them.
  var GRID_DL = "downloaders-card", GRID_DL_APPS = ["metube-card", "downtify-card"], GRID_PLAYER = "navidrome-card";
  function gridPlayerShut() { return document.documentElement.classList.contains("hl-player-min") && !!document.getElementById(GRID_PLAYER); }
  function gridTab() { return gridCandidates().length > 0; }
  function gridActive() { return gridLists.length > 0; }
  function gridWide() { return !window.matchMedia(NARROW).matches; }
  // The columns of its tab a group covers: its width in columns, or all of them.
  function gridSpan(g) {
    var v = g ? parseInt(window.getComputedStyle(g).getPropertyValue("--hl-span"), 10) : NaN;
    return v >= 1 && v <= GRID.cols ? v : GRID.cols;
  }
  // The columns of a list: those of its saved layout, or those its group covers.
  function gridColsOf(ul) {
    var cs = window.getComputedStyle(ul);
    if (cs.getPropertyValue("--hl-grid").trim() === "1" && cs.display === "grid") {
      var n = cs.gridTemplateColumns.trim().split(/\s+/).length;
      if (n >= 1 && n <= GRID.cols) return n;
    }
    return gridSpan(ul.closest(".services-group"));
  }
  // The cards of a layout of `have` columns on `want` columns: every edge goes to the nearest column line, so cards that touch still touch and none overlap. Must match grid_scale of the panel.
  function gridScale(items, have, want) {
    return items.map(function (it) {
      var x = Math.min(want - 1, Math.round(it.x * want / have)), r = Math.min(want, Math.max(x + 1, Math.round((it.x + it.w) * want / have)));
      var o = {};
      Object.keys(it).forEach(function (k) { o[k] = it[k]; });
      o.x = x;
      o.w = r - x;
      return o;
    });
  }

  // The charts of the Stats tab that can be arranged: the four that are drawn, once there is data for them.
  function gridChartCards() {
    var box = document.getElementById("hl-graphs");
    if (!box || box.hidden || box.querySelector(".hl-dk-empty")) return [];
    return Array.prototype.filter.call(box.querySelectorAll("[data-hl-graph]"), function (c) {
      return GRID_CHART_IDS.indexOf(c.getAttribute("data-hl-graph")) >= 0 && c.getBoundingClientRect().width > 0;
    });
  }

  // The groups whose cards the grid can take over: every card has an id (that is how the panel finds it), and none of them belongs to the panel itself or is locked.
  // While the Navidrome player is closed, its group shows the layout of Homepage (its saved layout only applies with the player open), so the grid leaves that group until the player is opened.
  function gridCandidates() {
    var out = [];
    groups().forEach(function (g) {
      var n = gname(g), gi = groupInfo(n), ul = listOf(g), cards = cardsOf(g);
      if (!n || !gi || gi.locked || !ul || !cards.length || ul.querySelectorAll(":scope > li").length !== cards.length) return;
      if (!cards.every(function (c) { return c.id && /^[A-Za-z0-9_-]+$/.test(c.id) && !locked[c.getAttribute("data-name")]; })) return;
      if (gridPlayerShut() && cards.some(function (c) { return c.id === GRID_PLAYER; })) return;
      out.push({ name: n, ul: ul, cards: cards, cols: gridColsOf(ul) });
    });
    var charts = gridChartCards();
    if (charts.length) out.push({ name: GRID_CHARTS, charts: true, box: document.getElementById("hl-graphs"), cards: charts, cols: GRID.cols });
    return out;
  }

  function gridLib() {
    if (window.GridStack) return Promise.resolve();
    if (gridLoad) return gridLoad;
    gridLoad = new Promise(function (ok, no) {
      var css = document.createElement("link"), js = document.createElement("script");
      css.rel = "stylesheet";
      css.href = origin + "/gridstack.css";
      js.src = origin + "/gridstack.js";
      js.onload = ok;
      js.onerror = function () { gridLoad = null; no(new Error("The grid editor could not be loaded from the control panel. Run: sudo homelab-setup upgrade")); };
      document.head.appendChild(css);
      document.head.appendChild(js);
    });
    return gridLoad;
  }

  // The height a card needs for its own content, measured with the height taken away, in CSS pixels.
  function gridNatural(card) {
    var old = card.getAttribute("style");
    card.style.setProperty("height", "auto", "important");
    card.style.setProperty("min-height", "0", "important");
    var z = pageZoom(), h = card.getBoundingClientRect().height / z;
    if (old === null) card.removeAttribute("style"); else card.setAttribute("style", old);
    // The browser lays boxes out in 1/64 of a screen pixel, so on a zoomed page a box of whole rows can read back a fraction of that step taller (757.0139 px for 757 at 1920 px, run 32), which was rounded up to one more row. That step is taken away; it is far less than a pixel, so nothing is cut.
    return Math.max(0, h - 1 / 64 / z);
  }

  // Where every card is now, in cells of the grid. A list that already has a saved grid is measured from its own box; any other list is measured from the layout Homepage gave it, so the cards do not move when the grid takes over.
  // A saved chart keeps its margin at the top of the box, where a saved card is pulled up by it, so the charts are measured from below that margin.
  // Boxes are read in CSS pixels (cssBox), the unit of the rows: on a page zoomed to fit the screen (0.9 or 1.1) the zoomed boxes had given every card about 10 % fewer or more rows (edit-mode-74).
  function gridMeasure(L) {
    var g = GRID, base = L.box || L.ul, r = cssBox(base), saved = window.getComputedStyle(base).getPropertyValue("--hl-grid").trim() === "1";
    var cw = (saved ? r.width : r.width + 2 * g.gap) / L.cols, ox = saved ? r.left + g.gap : r.left, oy = saved && L.charts ? r.top + g.gap : r.top;
    L.saved = saved;
    // A chart is measured where it is, before it is put into an item of its own; the lock of a chart is on the chart, the lock of a card on its list item.
    var pairs = L.pairs || L.cards.map(function (li) { return { el: li, card: li.firstElementChild }; });
    // The apps of a closed Downloaders row are shown for a moment, so their place (saved, or where Homepage puts them) is measured too.
    var shut = L.cards.filter(function (li) { return li.classList.contains("hl-dl-shut"); });
    shut.forEach(function (li) { li.classList.remove("hl-dl-shut"); });
    try { return gridMeasureItems(L, pairs, g, r, cw, ox, oy); } finally { shut.forEach(function (li) { li.classList.add("hl-dl-shut"); }); }
  }
  function gridMeasureItems(L, pairs, g, r, cw, ox, oy) {
    return pairs.map(function (p) {
      var li = p.el, card = p.card, b = cssBox(card || li);
      var minW = Math.max(1, Math.ceil((g.min + 2 * g.gap) / cw)), minH = Math.max(1, Math.ceil(((card ? gridNatural(card) : b.height) + 2 * g.gap) / g.row));
      var it = { el: li, minW: minW, minH: minH, lock: window.getComputedStyle(L.charts ? card : li).getPropertyValue("--hl-lock").trim() === "1" };
      if (!b.width || !b.height) { it.w = Math.min(L.cols, Math.ceil(L.cols / 2)); it.h = minH; it.auto = true; return it; }
      // A card of a saved layout is put where its saved rule puts it (grid-column and grid-row, in whole columns and rows). Measured in pixels, a card on a zoomed page could come out half a row off and be shown one row lower than saved (Continue Watching at 1920 px, run 31).
      var at = L.saved && !L.charts ? gridSavedPlace(li, L.cols) : null;
      if (at) { it.x = at[0]; it.w = Math.max(minW, at[1]); it.y = at[2]; it.h = Math.max(minH, at[3]); return it; }
      it.w = Math.min(L.cols, Math.max(minW, Math.round((b.width + 2 * g.gap) / cw)));
      it.x = Math.min(L.cols - it.w, Math.max(0, Math.round((b.left - ox) / cw)));
      it.y = Math.max(0, Math.round((b.top - oy) / g.row));
      it.h = Math.max(minH, Math.round((b.height + 2 * g.gap) / g.row));
      return it;
    });
  }

  // The place a saved rule gives a card: [x, w, y, h] from "grid-column: x+1 / span w; grid-row: y+1 / span h", or null when the card has no such rule.
  function gridSavedPlace(li, cols) {
    var cs = window.getComputedStyle(li), num = function (v) { return /^\d+$/.test(v) ? parseInt(v, 10) : NaN; }, span = function (v) { var m = /^span (\d+)$/.exec(v); return m ? parseInt(m[1], 10) : NaN; };
    var c0 = num(cs.gridColumnStart), w = span(cs.gridColumnEnd), r0 = num(cs.gridRowStart), h = span(cs.gridRowEnd);
    if (!(c0 >= 1 && w >= 1 && r0 >= 1 && h >= 1) || c0 - 1 + w > cols) return null;
    return [c0 - 1, w, r0 - 1, h];
  }

  // A small tool of a card: a picture, with its name written for screen readers and shown as a tip.
  function gridButton(cls, text, title, fn, icon) {
    var b = el("button", "hl-gtool " + cls);
    b.type = "button";
    b.title = title;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor"></path></svg><span class="hl-glabel"></span>';
    gridIcon(b, icon, text);
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  }

  function gridIcon(b, icon, text) {
    b.querySelector("path").setAttribute("d", GRID_ICONS[icon]);
    b.querySelector(".hl-glabel").textContent = text;
    b.setAttribute("aria-label", text);
  }

  // The charts sit in two boxes that are not drawn, so for the grid they are put into a list of their own, one item each, and put back when the grid editor stops. Nothing is changed for good: the saved rules place them where they are.
  function gridChartsPrepare(L) {
    L.pairs = L.cards.map(function (c) {
      var li = document.createElement("li");
      li.id = "gc-" + c.getAttribute("data-hl-graph");
      return { el: li, card: c };
    });
    L.measured = gridMeasure(L);
    L.homes = L.cards.map(function (c) { return { card: c, parent: c.parentNode, next: c.nextSibling, reset: c.getAttribute("data-hl-reset") }; });
    var ul = document.createElement("ul");
    ul.className = "hl-gcharts";
    L.pairs.forEach(function (p) {
      var c = p.card;
      Array.prototype.forEach.call(c.querySelectorAll(":scope > .hl-xgrip, :scope > .hl-xedit, :scope > .hl-rz"), function (n) { n.remove(); });
      c.removeAttribute("data-hl-size");
      c.setAttribute("data-hl-reset", "1");
      p.el.appendChild(c);
      ul.appendChild(p.el);
    });
    L.box.appendChild(ul);
    L.ul = ul;
    L.cards = L.pairs.map(function (p) { return p.el; });
  }
  function gridChartTools(li) {
    var c = li.firstElementChild, id = c.getAttribute("data-hl-graph"), title = gtitle(c);
    var gr = el("span", "hl-grip hl-cgrip");
    gr.setAttribute("role", "button");
    gr.tabIndex = 0;
    gr.title = "Drag to move";
    gr.setAttribute("aria-label", "Move " + title + ". Drag it, or press an arrow key.");
    li.appendChild(gr);
    var pen = el("button", "hl-cedit");
    pen.type = "button";
    pen.innerHTML = PENCIL_SVG;
    pen.title = "Edit " + title;
    pen.setAttribute("aria-label", "Edit " + title);
    pen.addEventListener("click", function () { editGraph(id); });
    li.appendChild(pen);
  }
  // The name a card has in the saved layout: its id, or for a chart the id of the chart.
  function gridKey(li) { return li.id.replace(/^gc-/, ""); }

  function gridBuild(L) {
    var g = GRID, items = L.measured || gridMeasure(L);
    var panel = L.ul.parentElement;
    L.keep = { panel: panel.getAttribute("style"), ul: L.ul.getAttribute("style"), li: items.map(function (it) { return it.el.getAttribute("style"); }) };
    L.order = L.cards.map(function (c) { return c.getAttribute("data-name"); });
    // The list starts one gap higher, so each card (inset by the gap) stays where it was.
    var cs = window.getComputedStyle(L.ul), grp = L.charts ? null : L.ul.closest(".services-group"), tail = grp ? gridTail(grp, items) : null;
    L.ul.style.setProperty("--hl-gmt", (parseFloat(cs.marginTop) || 0) - g.gap + "px");
    L.ul.style.setProperty("--hl-gmb", (parseFloat(cs.marginBottom) || 0) - g.gap + "px");
    L.ul.classList.add("grid-stack");
    items.forEach(function (it) {
      var li = it.el, card = li.firstElementChild;
      li.classList.add("grid-stack-item");
      li.setAttribute("data-hl-reset", "1");
      if (card) card.classList.add("grid-stack-item-content");
      if (!it.auto) { li.setAttribute("gs-x", it.x); li.setAttribute("gs-y", it.y); } else li.setAttribute("gs-auto-position", "true");
      li.setAttribute("gs-w", it.w);
      li.setAttribute("gs-h", it.h);
      li.setAttribute("gs-min-w", it.minW);
      li.setAttribute("gs-min-h", it.minH);
      li.setAttribute("gs-max-h", Math.floor(MAXH / g.row));
      if (it.lock) { li.setAttribute("gs-locked", "true"); li.setAttribute("gs-no-move", "true"); li.setAttribute("gs-no-resize", "true"); li.classList.add("hl-glocked"); }
      Array.prototype.forEach.call(li.querySelectorAll(":scope > .hl-rz"), function (z) { z.remove(); });
      li.removeAttribute("data-hl-size");
      if (L.charts) gridChartTools(li);
      var tools = el("span", "hl-gtools");
      tools.appendChild(gridButton("hl-glockbtn", it.lock ? "Unlock" : "Lock", "Lock this card so it cannot be moved or resized", function () { gridLock(L, li); }, it.lock ? "unlock" : "lock"));
      tools.appendChild(gridButton("hl-gresetbtn", "Reset", "Put this card back where it was when Edit mode was opened", function () { gridReset(L, li); }, "reset"));
      li.appendChild(tools);
    });
    if (!L.charts) { panel.style.setProperty("overflow", "clip", "important"); gridSameButton(L); }
    L.gs = window.GridStack.init({
      column: L.cols, cellHeight: g.row, margin: g.gap, float: true, animate: true,
      handle: ".hl-cgrip", draggable: { handle: ".hl-cgrip", appendTo: "body", scroll: false }, resizable: { handles: "n,ne,e,se,s,sw,w,nw" }, alwaysShowResizeHandle: true, acceptWidgets: false
    }, L.ul);
    L.gs.on("dragstart resizestart", function (e, el) {
      gridZoomFix(el);
      gridGrabFix(el);
      gridFollow(el);
      if (el && el.gridstackNode) L.was = { x: el.gridstackNode.x, y: el.gridstackNode.y, w: el.gridstackNode.w, h: el.gridstackNode.h };
      document.documentElement.classList.add("hl-dragmode");
    });
    L.touched = {};
    L.gs.on("dragstop resizestop", function (e, el) {
      if (el && el.id) L.touched[gridKey(el)] = true;
      if (e && e.type === "resizestop") gridFitSoon(L, [el], L.was);
      gridFollow(null);
      document.documentElement.classList.remove("hl-dragmode");
      gridDlKeep(L);
      refresh();
    });
    L.gs.on("change", function () { gridDlKeep(L); refresh(); });
    gridDlKeep(L);
    gridHeightFollow(L.gs);
    // The room between the last card and the bottom of the group stays what the page has (the margin of the last card, the margin of the list), so the group keeps its height (edit-mode-74).
    if (tail !== null) {
      var now = gridTail(grp, items);
      if (now !== null && Math.abs(now - tail) > 0.5) L.ul.style.setProperty("--hl-gmb", (parseFloat(L.ul.style.getPropertyValue("--hl-gmb")) || 0) + tail - now + "px");
    }
  }
  // Keeps the Downloaders row under every other card of its group, and its apps under the row (see GRID_DL). Cards that sit lower are not moved: the row and its apps go down below them.
  function gridDlKeep(L) {
    var dl = gridNodes(L).filter(function (li) { return li.id === GRID_DL; })[0];
    if (!dl || L.dlBusy) return;
    var nodes = gridNodes(L).map(function (li) { return li.gridstackNode; }), row = dl.gridstackNode;
    var apps = nodes.filter(function (n) { return GRID_DL_APPS.indexOf(n.el.id) >= 0; }), rest = nodes.filter(function (n) { return n !== row && apps.indexOf(n) < 0; });
    var floor = rest.reduce(function (m, n) { return Math.max(m, n.y + n.h); }, 0), moves = [];
    if (row.y < floor) moves.push([row.el, floor]);
    var top = Math.max(row.y, floor) + row.h, low = apps.reduce(function (m, n) { return Math.min(m, n.y); }, Infinity);
    if (apps.length && low < top) apps.forEach(function (n) { moves.push([n.el, n.y + top - low]); });
    if (!moves.length) return;
    L.dlBusy = true;
    try {
      L.gs.batchUpdate();
      // The apps first, lowest first, so the row has room to come down above them.
      moves.slice().reverse().forEach(function (m) { L.gs.update(m[0], { y: m[1] }); });
      L.gs.batchUpdate(false);
    } finally { L.dlBusy = false; }
    gridHeightFollow(L.gs);
  }
  // The distance from the bottom of the lowest card to the bottom of its group, in CSS pixels.
  function gridTail(grp, items) {
    var last = null;
    items.forEach(function (it) { var c = it.el.firstElementChild || it.el; if (c.getBoundingClientRect().height) last = Math.max(last === null ? -1e9 : last, cssBox(c).bottom); });
    return last === null ? null : cssBox(grp).bottom - last;
  }

  // GridStack gives the list the height of its rows in its inline style, which a saved layout (a fixed height with !important) would override, so the group ended up to 8 px shorter in Edit mode. Each height GridStack sets is copied into a variable that the rules of the grid editor put first.
  function gridHeightFollow(gs) {
    var p = Object.getPrototypeOf(gs);
    if (p && typeof p._updateContainerHeight === "function" && !p.hlHeight) {
      var orig = p._updateContainerHeight;
      p._updateContainerHeight = function () {
        var out = orig.apply(this, arguments), h = this.el && this.el.style.height;
        // The apps of a closed Downloaders row are hidden and sit below every other card, so the list ends at the last card that is shown, as on the saved page.
        if (h && this.engine && this.engine.nodes.some(function (n) { return n.el && n.el.classList.contains("hl-dl-shut"); })) {
          var rows = this.engine.nodes.reduce(function (m, n) { return n.el && !n.el.classList.contains("hl-dl-shut") ? Math.max(m, n.y + n.h) : m; }, 0);
          h = rows * (this.opts.cellHeight || GRID.row) + "px";
        }
        if (this.el) { if (h) this.el.style.setProperty("--hl-gh", h); else this.el.style.removeProperty("--hl-gh"); }
        return out;
      };
      p.hlHeight = true;
    }
    if (p && p.hlHeight) gs._updateContainerHeight();
  }

  // The Same size button of a group sits between its Add card and Edit group buttons while the grid editor holds the group.
  function gridSameButton(L) { gridSameFor(L.ul.closest(".services-group"), L.name); }
  function gridSameFor(g, name) {
    if (!g || g.querySelector(":scope > .hl-gsame")) return;
    var b = el("button", "hl-gbtn hl-gsame", "Same size"), a = g.querySelector(":scope > .hl-gadd");
    b.type = "button";
    b.title = "Give the cards of this group the same size: the cards of a row share its width, and all take the height of the tallest card";
    b.setAttribute("aria-label", "Give the cards of " + name + " the same size");
    b.addEventListener("click", function () { gridSameClick(name); });
    g.appendChild(b);
    b.style.right = (a ? parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8 : 62) + "px";
    gridEditAfter(g);
  }
  // The group is looked up when the button is pressed, because the grid is built again when a tab or the player changes.
  function gridSameClick(name) {
    var L = gridLists.filter(function (x) { return x.name === name && !x.charts; })[0];
    if (L) { gridSame(L); return; }
    // While the Navidrome player is closed its group keeps the layout of Homepage and the grid leaves it (edit-mode-74), so Same size opens the player first; the grid then takes the group, and Same size is done there. The grid is built again for that, so nothing may be unsaved.
    if (!mode || busy || !gridPlayerShut()) return;
    if (dirty) { say("Save or cancel first: Same size opens the player of this group, and the grid is built again for it.", true); return; }
    // The arrow of the player opens it and remembers the choice, as when it is pressed; a page without the arrow is opened the same way by hand.
    var open = document.querySelector("#" + GRID_PLAYER + " .hl-shrink");
    if (open) open.click();
    else {
      try { window.localStorage.setItem("hl-player-shrunk", "0"); } catch (e) { /* the choice is only not remembered */ }
      document.documentElement.classList.remove("hl-player-min");
    }
    var tries = 0;
    (function look() {
      var M = gridLists.filter(function (x) { return x.name === name && !x.charts; })[0];
      if (M) { gridSame(M); return; }
      if (++tries < 50 && mode) window.setTimeout(look, 100);
    })();
  }
  // Every group has Same size: the group of the player has it while the player is closed too.
  function gridSameShut() {
    if (!mode || !gridWide() || !gridPlayerShut()) return;
    groups().forEach(function (g) {
      if (!g.querySelector("#" + GRID_PLAYER) || gridLists.some(function (L) { return L.ul && L.ul.closest(".services-group") === g; })) return;
      var n = gname(g), gi = groupInfo(n);
      if (n && gi && !gi.locked) gridSameFor(g, n);
    });
  }
  // Edit group moves left of the button next to it.
  function gridEditAfter(g) {
    var e = g.querySelector(":scope > .hl-gedit-c"), a = g.querySelector(":scope > .hl-gsame") || g.querySelector(":scope > .hl-gadd");
    if (e && a) e.style.right = (parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8) + "px";
  }
  // Cards that sit side by side form a row and share the 24 columns equally; every card takes the height of the tallest card, so none is shorter than its content. The rows keep their order, one under the other.
  function gridSame(L) {
    if (!mode || busy) return;
    var nodes = gridNodes(L).map(function (li) { return li.gridstackNode; }), rows = [], h = 0, y = 0;
    if (nodes.some(function (n) { return n.locked; })) { say("A card of this group is locked. Unlock it first.", true); return; }
    nodes.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    nodes.forEach(function (n) {
      var row = rows[rows.length - 1];
      if (row && n.y < row.end) { row.items.push(n); row.end = Math.min(row.end, n.y + n.h); } else rows.push({ items: [n], end: n.y + n.h });
      h = Math.max(h, n.h);
    });
    rows.forEach(function (row) {
      var k = row.items.length, x = 0;
      row.items.sort(function (a, b) { return a.x - b.x; }).forEach(function (n, i) {
        var w = Math.floor(L.cols / k) + (i < L.cols % k ? 1 : 0);
        L.gs.update(n.el, { x: x, y: y, w: w, h: h });
        L.touched[gridKey(n.el)] = true;
        x += w;
      });
      y += h;
    });
    gridFitSoon(L, nodes.map(function (n) { return n.el; }));
    refresh();
  }

  // A card made narrower wraps its text onto more lines, so the height it needs grows. Once the card has its new size (after the animation of GridStack), a card whose content does not fit any more is made as large as its content, so no text is cut. It grows on the side that was pulled (`was` is the card before a pull), so the edge that was not touched stays where it is.
  function gridFitSoon(L, lis, was) {
    window.setTimeout(function () {
      if (gridLists.indexOf(L) < 0) return;
      var g = GRID, z = parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1, cw = L.ul.getBoundingClientRect().width / z / L.cols, changed = false;
      lis.forEach(function (li) {
        var card = li && li.firstElementChild, n = li && li.gridstackNode;
        if (!card || !n || n.locked) return;
        // The page can animate a size longer than GridStack does (the motion setting of the Look), so the card is measured with its transitions off: it then has its new size at once. Measured during the animation, a card made narrower still had its old width and got it back (Continue Watching, run 31).
        var still = [li, card].map(function (e) { var v = e.style.getPropertyValue("transition"), pr = e.style.getPropertyPriority("transition"); e.style.setProperty("transition", "none", "important"); return [e, v, pr]; });
        void card.offsetWidth;
        var frameW = card.offsetWidth - card.clientWidth, frameH = card.offsetHeight - card.clientHeight;
        var left = !!was && n.x !== was.x && n.x + n.w === was.x + was.w, up = !!was && n.y !== was.y && n.y + n.h === was.y + was.h;
        // past the edge of the group it grows on the other side as well
        var w = Math.min(L.cols, Math.max(n.w, Math.ceil((card.scrollWidth + frameW + 2 * g.gap) / cw - 0.05)));
        var x = left ? Math.max(0, n.x + n.w - w) : Math.min(n.x, L.cols - w), y0 = n.y, h0 = n.h;
        // The width is given back first, so the height is measured with the text at that width (at the narrow width it wraps more and asks for more height than it needs). GridStack animates the width, so the animation is off while it is measured.
        var tr = li.style.getPropertyValue("transition"), trp = li.style.getPropertyPriority("transition"), wide = w !== n.w;
        if (wide) { li.style.setProperty("transition", "none", "important"); L.gs.update(li, { x: x, w: w }); changed = true; }
        var h = Math.max(h0, Math.ceil((card.scrollHeight + frameH + 2 * g.gap) / g.row - 0.05));
        if (wide) { if (tr) li.style.setProperty("transition", tr, trp); else li.style.removeProperty("transition"); }
        var y = up ? Math.max(0, y0 + h0 - h) : y0;
        still.forEach(function (x) { if (x[1]) x[0].style.setProperty("transition", x[1], x[2]); else x[0].style.removeProperty("transition"); });
        if (h !== n.h || y !== n.y) { L.gs.update(li, { y: y, h: h }); changed = true; }
      });
      if (changed) refresh();
    }, 350);
  }

  // A group with a saved layout gives its cards a top, a width and a height of their own (the saved rules, which work without the script). While a card is dragged or resized GridStack moves it with its inline style and reads its place back at once, so right after GridStack sets that style it is copied into variables that the rules of the grid editor put first; otherwise a dragged card stayed at the top of its group.
  var GRID_FOLLOW = ["top", "left", "width", "height"];
  function gridCopy(el) {
    GRID_FOLLOW.forEach(function (p) {
      var v = el.style.getPropertyValue(p);
      if (v) el.style.setProperty("--hl-d-" + p, v); else el.style.removeProperty("--hl-d-" + p);
    });
  }
  function gridFollow(li) {
    if (gridFollowing) { GRID_FOLLOW.forEach(function (p) { gridFollowing.style.removeProperty("--hl-d-" + p); }); gridFollowing = null; }
    if (!li || !li.ddElement) return;
    [[li.ddElement.ddDraggable, "_dragFollow", "helper"], [li.ddElement.ddResizable, "_applyChange", "el"]].forEach(function (w) {
      var p = w[0] && Object.getPrototypeOf(w[0]), name = w[1], key = w[2];
      if (!p || typeof p[name] !== "function" || p["hl" + name]) return;
      var orig = p[name];
      p[name] = function () {
        var out = orig.apply(this, arguments), el = this[key];
        if (el && el.classList && el.classList.contains("grid-stack-item")) gridCopy(el);
        return out;
      };
      p["hl" + name] = true;
    });
    gridCopy(li);
    gridFollowing = li;
  }

  // GridStack scales the smallest size of a card for a zoomed page, but not the largest, so on a page zoomed above 1 (see the page fit of the extras) a wide card was cut to about 91 % of its group as soon as a pull started. The largest sizes are scaled the same way, once for all cards.
  function gridZoomFix(li) {
    var r = li && li.ddElement && li.ddElement.ddResizable, p = r && Object.getPrototypeOf(r);
    if (!p || p.hlZoomFix || typeof p._constrainSize !== "function") return;
    var keys = ["maxWidth", "maxWidthMoveLeft", "maxHeight", "maxHeightMoveUp"], orig = p._constrainSize;
    p._constrainSize = function () {
      var o = this.option || {}, s = this.rectScale || { x: 1, y: 1 }, keep = keys.map(function (k) { return o[k]; });
      keys.forEach(function (k) { if (o[k]) o[k] = o[k] / (k.indexOf("Width") > 0 ? s.x : s.y); });
      try { return orig.apply(this, arguments); } finally { keys.forEach(function (k, i) { o[k] = keep[i]; }); }
    };
    p.hlZoomFix = true;
  }

  // GridStack starts a drag only after the pointer has moved a little, and takes the grab point from that first move, so the card stayed behind the pointer by the length of that move: a quick drag of 700 px in 12 steps landed 11 rows short (Continue Watching at 2560 px, run 31). The grab point is taken where the button was pressed, so the card stays under the pointer.
  function gridGrabFix(li) {
    var d = li && li.ddElement && li.ddElement.ddDraggable, p = d && Object.getPrototypeOf(d);
    if (!p || p.hlGrabFix || typeof p._getDragOffset !== "function") return;
    var orig = p._getDragOffset;
    p._getDragOffset = function (ev) {
      var args = Array.prototype.slice.call(arguments), down = this.mouseDownEvent;
      // Only once per press: a later call in the same drag (GridStack turns a card with the R key) keeps its own event.
      if (down && this.hlDown !== down && typeof down.clientX === "number") { this.hlDown = down; args[0] = down; }
      return orig.apply(this, args);
    };
    p.hlGrabFix = true;
  }
  // GridStack may make the drag part of a card only when it is first taken hold of, so the fix is also put in place at that moment, before the first move.
  ["pointerdown", "mousedown", "touchstart"].forEach(function (t) {
    document.addEventListener(t, function (e) {
      var g = e.target && e.target.closest && e.target.closest("li.grid-stack-item > .hl-cgrip");
      if (g) gridGrabFix(g.parentNode);
    }, true);
  });

  function gridNodes(L) {
    return Array.prototype.slice.call(L.ul.querySelectorAll(":scope > li.grid-stack-item")).filter(function (n) { return n.gridstackNode; });
  }
  function gridLayout(L) {
    var out = gridNodes(L).map(function (li) {
      var n = li.gridstackNode;
      return { id: gridKey(li), x: n.x, y: n.y, w: n.w, h: n.h, lock: !!n.locked };
    });
    out.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    return out;
  }
  function gridBase() { gridLists.forEach(function (L) { L.start = JSON.stringify(gridLayout(L)); L.startCols = L.cols; }); }
  function gridDiffers(L) { return L.cols !== L.startCols || JSON.stringify(gridLayout(L)) !== L.start; }
  // A group that was made wider or narrower in Edit mode covers another number of columns of its tab: its cards are put on them (gridScale), so they keep their place in the group, as the panel does with a layout it has not been sent. The starting point (for Reset of a card) goes with them. A list without a saved layout shows the layout of Homepage after Save, so for it this is no change.
  function gridSpans() {
    if (!gridActive() || rz) return;
    gridLists.forEach(function (L) {
      if (L.charts || !L.gs) return;
      var want = gridSpan(L.ul.closest(".services-group"));
      if (want === L.cols) return;
      var have = L.cols, at = {};
      gridScale(gridLayout(L), have, want).forEach(function (it) { at[it.id] = it; });
      L.cols = want;
      L.start = JSON.stringify(gridScale(JSON.parse(L.start), have, want));
      if (!L.saved && !L.wiped && L.startCols === have) L.startCols = want;
      if (L.gs.engine) L.gs.engine._layouts = undefined;
      L.gs.column(want, function (column, old, nodes, rest) {
        rest.forEach(function (n) { var it = at[gridKey(n.el)]; if (it) { n.x = it.x; n.w = it.w; } nodes.push(n); });
        rest.length = 0;
      });
      gridNodes(L).forEach(function (li) { var it = at[gridKey(li)], n = li.gridstackNode; if (it && n && (n.x !== it.x || n.w !== it.w)) L.gs.update(li, { x: it.x, w: it.w }); });
      gridDlKeep(L);
      gridHeightFollow(L.gs);
    });
  }
  // A list whose saved layout was taken away with Reset grid (wiped) is a change even when no card was moved after it.
  function gridChanged() { return gridLists.some(function (L) { return L.wiped || gridDiffers(L); }); }

  function gridOrder(name) {
    for (var i = 0; i < gridLists.length; i++) if (gridLists[i].name === name) return gridLists[i].order;
    return null;
  }
  function gridOwns(t) { return gridActive() && !!t.closest && !!t.closest("ul.grid-stack > li.grid-stack-item"); }
  function gridHas(li) { return gridActive() && li.classList.contains("grid-stack-item"); }
  function gridLock(L, li) {
    var on = !li.gridstackNode.locked;
    L.gs.update(li, { locked: on, noMove: on, noResize: on });
    li.classList.toggle("hl-glocked", on);
    var b = li.querySelector(".hl-glockbtn");
    if (b) gridIcon(b, on ? "unlock" : "lock", on ? "Unlock" : "Lock");
    refresh();
  }
  // Puts one card back and then also the cards that were only pushed away by it, where their old place is free.
  function gridReset(L, li) {
    var base = JSON.parse(L.start), key = gridKey(li), was = base.filter(function (n) { return n.id === key; })[0];
    function elOf(id) { return document.getElementById(L.charts ? "gc-" + id : id); }
    if (!was || li.gridstackNode.locked) return;
    delete L.touched[key];
    L.gs.update(li, { x: was.x, y: was.y, w: was.w, h: was.h });
    function free(a, id) {
      return !L.gs.engine.nodes.some(function (n) {
        return gridKey(n.el) !== id && a.x < n.x + n.w && n.x < a.x + a.w && a.y < n.y + n.h && n.y < a.y + a.h;
      });
    }
    for (var pass = 0; pass < base.length; pass++) {
      var moved = false;
      base.forEach(function (b) {
        var el = elOf(b.id), n = el && el.gridstackNode;
        if (!n || n.locked || L.touched[b.id] || (n.x === b.x && n.y === b.y && n.w === b.w && n.h === b.h)) return;
        if (free(b, b.id)) { L.gs.update(el, { x: b.x, y: b.y, w: b.w, h: b.h }); moved = true; }
      });
      if (!moved) break;
    }
    refresh();
  }

  // The arrow keys on the handle of a card move it one column or six rows (30 pixels); with Shift they make it that much wider or taller.
  function gridArrow(e) {
    var gp = e.target.closest && e.target.closest(".hl-cgrip"), li = gp && gp.parentNode;
    if (!gp || !gridActive() || !li || !li.gridstackNode || !gridOwns(li)) return false;
    var step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (!step) return true;
    e.preventDefault();
    var L = gridLists.filter(function (x) { return x.ul === li.parentNode; })[0], n = li.gridstackNode;
    if (!L) return true;
    if (n.locked) { say("This card is locked. Unlock it to move it.", true); return true; }
    if (e.shiftKey) { L.gs.update(li, { w: Math.min(L.cols - n.x, Math.max(n.minW || 1, n.w + step[0])), h: Math.max(n.minH || 1, n.h + step[1]) }); gridFitSoon(L, [li]); }
    else L.gs.update(li, { x: Math.min(L.cols - n.w, Math.max(0, n.x + step[0])), y: Math.max(0, n.y + step[1]) });
    L.touched[gridKey(li)] = true;
    gp.focus();
    say("Now at column " + (li.gridstackNode.x + 1) + ", row " + (li.gridstackNode.y + 1) + ", " + li.gridstackNode.w + " columns wide.");
    refresh();
    return true;
  }

  function gridOut() {
    var out = {};
    gridLists.forEach(function (L) {
      // After Reset grid the saved layout is removed (null); a card moved or resized after it is saved as a new layout.
      // A layout is sent with the number of columns it is laid out on (the row of charts always has 24).
      var lay = L.charts ? gridLayout(L) : { cols: L.cols, items: gridLayout(L) };
      if (L.wiped) out[L.name] = gridDiffers(L) ? lay : null;
      else if (gridDiffers(L)) out[L.name] = lay;
    });
    return out;
  }

  // The charts go back into the boxes they were drawn in, in their old order.
  function gridChartsRestore(L) {
    L.homes.slice().reverse().forEach(function (h) {
      h.parent.insertBefore(h.card, h.next && h.next.parentNode === h.parent ? h.next : null);
      h.card.classList.remove("grid-stack-item-content");
      if (h.reset === null) h.card.removeAttribute("data-hl-reset"); else h.card.setAttribute("data-hl-reset", h.reset);
    });
    L.ul.remove();
    if (L.keep.panel === null) L.box.removeAttribute("style"); else L.box.setAttribute("style", L.keep.panel);
  }

  function gridStop() {
    gridTok++;
    gridLists.forEach(function (L) {
      try {
        L.gs.destroy(false);
        if (L.charts) { gridChartsRestore(L); return; }
        var sb = L.ul.closest(".services-group");
        if (sb) { Array.prototype.forEach.call(sb.querySelectorAll(":scope > .hl-gsame"), function (n) { n.remove(); }); gridEditAfter(sb); }
        L.ul.classList.remove("grid-stack");
        Array.prototype.slice.call(L.ul.classList).forEach(function (c) { if (/^gs-\d+$/.test(c)) L.ul.classList.remove(c); });
        if (L.keep.ul === null) L.ul.removeAttribute("style"); else L.ul.setAttribute("style", L.keep.ul);
        if (L.keep.panel === null) L.ul.parentElement.removeAttribute("style"); else L.ul.parentElement.setAttribute("style", L.keep.panel);
        L.cards.forEach(function (li, i) {
          Array.prototype.slice.call(li.attributes).forEach(function (a) { if (/^gs-/.test(a.name)) li.removeAttribute(a.name); });
          Array.prototype.slice.call(li.classList).forEach(function (c) { if (/^(grid-stack-item|ui-resizable|ui-draggable|hl-glocked)/.test(c)) li.classList.remove(c); });
          li.removeAttribute("data-hl-reset");
          if (li.firstElementChild) li.firstElementChild.classList.remove("grid-stack-item-content");
          Array.prototype.forEach.call(li.querySelectorAll(":scope > .ui-resizable-handle, :scope > .hl-gtools"), function (n) { n.remove(); });
          if (L.keep.li[i] === null) li.removeAttribute("style"); else li.setAttribute("style", L.keep.li[i]);
        });
        L.order.forEach(function (name) {
          var li = L.cards.filter(function (c) { return c.getAttribute("data-name") === name; })[0];
          if (li && li.parentNode === L.ul) L.ul.appendChild(li);
        });
      } catch (e) { /* the page of the tab was replaced; nothing is left to clean up */ }
    });
    gridLists = [];
    gridRulesBack();
    document.documentElement.classList.remove("hl-gridon");
    document.documentElement.classList.remove("hl-dragmode");
    refresh();
  }

  // quiet: a note is shown (after a change was written and Edit mode opened again), so the grid does not replace it with its own hint.
  function gridStart(quiet) {
    if (gridActive()) gridStop();
    gridDraw();
    if (!mode || !gridTab()) return Promise.resolve();
    if (!gridWide()) { say("The cards can be arranged on a window 1000 pixels wide or more."); return Promise.resolve(); }
    var found = gridCandidates(), token = ++gridTok;
    if (!found.length) return Promise.resolve();
    if (!quiet) say("Loading the grid editor...");
    return gridLib().then(function () {
      if (!mode || token !== gridTok) return;
      if (gridOn() && !quiet) say(gridPlayerShut() ? "Drag cards by their handle; open the player to edit media." : hintNow());
    }).catch(function (err) {
      document.documentElement.classList.remove("hl-gridon");
      gridLists = [];
      say(err.message, true);
    }).then(function () { gridDraw(); refresh(); });
  }

  // Builds the grid on every list it can hold, from the layout the page shows now. Returns the lists.
  function gridOn() {
    var lists = gridCandidates();
    if (!lists.length) return null;
    decorate();  // the move handles of the cards, which the grid uses as its own
    document.documentElement.classList.add("hl-gridon");
    lists.forEach(function (L) { if (L.charts) gridChartsPrepare(L); });
    lists.forEach(gridBuild);
    gridLists = lists;
    gridBase();
    start = JSON.stringify(read());
    return lists;
  }

  // Reset grid switches the rules of the saved layouts off on this page only (custom.css is not changed), so the cards show at once the layout Homepage gives them, and the grid is built again from it, with every card free to move and resize. Save removes the saved layouts (or saves the new one, when a card was moved or resized after it); Cancel reloads the page, which brings them back (edit-mode-74).
  function gridRulesOff(names) {
    function walk(list) {
      for (var i = list.cssRules.length - 1; i >= 0; i--) {
        var r = list.cssRules[i], sel = r.selectorText || "";
        if (!sel) { if (r.cssRules) walk(r); continue; }
        if (sel.indexOf("#inner_wrapper#inner_wrapper#inner_wrapper#inner_wrapper") < 0 || sel.indexOf("hl-gridon") >= 0) continue;
        if (names.some(function (n) { return n === GRID_CHARTS ? sel.indexOf("#hl-graphs") >= 0 : sel.indexOf('[data-hl-group="' + n + '"]') >= 0; })) {
          gridOff.push({ list: list, at: i, text: r.cssText });
          list.deleteRule(i);
        }
      }
    }
    Array.prototype.forEach.call(document.styleSheets, function (sh) { try { walk(sh); } catch (e) { /* a stylesheet from another origin cannot be read; it holds no saved layout */ } });
  }
  function gridRulesBack() {
    while (gridOff.length) {
      var o = gridOff.pop();
      try { o.list.insertRule(o.text, Math.min(o.at, o.list.cssRules.length)); } catch (e) { /* the page was replaced */ }
    }
  }

  function gridWipe() {
    if (!gridAsk) {
      gridAsk = window.setTimeout(function () { gridAsk = 0; gridDraw(); }, 4000);
      gridDraw();
      return;
    }
    window.clearTimeout(gridAsk);
    gridAsk = 0;
    var names = gridLists.filter(function (L) { return L.saved; }).map(function (L) { return L.name; });
    if (!names.length || !mode || busy) return;
    gridStop();
    gridRulesOff(names);
    var lists = gridOn() || [];
    lists.forEach(function (L) { if (names.indexOf(L.name) >= 0) L.wiped = true; });
    say("The cards show the layout Homepage gives them. Save keeps it; Cancel brings back the saved layout.");
    gridDraw();
    refresh();
  }

  function gridBar() {
    gridMore = { wipe: el("button", "hl-eb", "Reset grid") };
    gridMore.wipe.type = "button";
    gridMore.wipe.addEventListener("click", gridWipe);
    gridMore.wipe.hidden = true;
    bar.insertBefore(gridMore.wipe, parts.save);
    window.addEventListener("resize", function () { if (mode && !gridActive() && gridTab() && gridWide() && !dirty && !busy) gridStart(); });
    // The Navidrome player opened or closed: its group is taken by the grid, or given back, when nothing is unsaved.
    var shut = gridPlayerShut();
    new MutationObserver(function () {
      var now = gridPlayerShut();
      if (now === shut) return;
      shut = now;
      if (mode && gridActive() && !dirty && !busy) gridStart();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    // Opening or closing the Downloaders row shows or hides its apps; the list then ends at the last card shown.
    document.addEventListener("click", function (e) {
      if (gridActive() && e.target.closest && e.target.closest("#hl-downloaders")) window.setTimeout(function () { gridLists.forEach(function (L) { if (L.gs) gridHeightFollow(L.gs); }); }, 50);
    });
  }
  function gridDraw() {
    gridSameShut();
    if (!gridMore) return;
    var here = mode && gridTab();
    var saved = gridLists.some(function (L) { return L.saved; });
    gridMore.wipe.hidden = !(here && gridActive() && saved);
    gridMore.wipe.textContent = gridAsk ? "Reset all cards?" : "Reset grid";
    gridMore.wipe.title = "Take the saved grid away; the cards go back to the layout Homepage gives them";
  }
