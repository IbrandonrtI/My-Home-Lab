  // ---- Grid editor: the cards of every group, and the row of charts on the Stats tab, laid out by GridStack ----
  // GridStack is loaded from the control panel while Edit mode is open, and is never part of the normal page. What it shows is saved by the panel as plain CSS Grid rules (24 columns, rows of 5 pixels), so the saved layout needs no script.
  var GRID = { cols: 24, row: 5, gap: 4, min: 80 }, GRID_CHARTS = "@charts", GRID_CHART_IDS = ["docker-cpu", "docker-mem", "temp", "plays"];
  var GRID_ICONS = {
    lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
    unlock: "M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2z",
    reset: "M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"
  };
  var HINT_GRID = "Drag a card by its handle at the top, and pull its edges or corners to resize. Save keeps it.";
  var gridLists = [], gridLoad = null, gridTok = 0, gridRemove = false, gridAsk = 0, gridBtn = null, gridMore = null, gridFollowing = null;

  // The grid editor is the one that opens; the classic editor stays available from the bar and is remembered in this browser.
  function gridPref() { try { return window.localStorage.getItem("hl-grid") !== "0"; } catch (e) { return true; } }
  function gridSetPref(on) { try { window.localStorage.setItem("hl-grid", on ? "1" : "0"); } catch (e) { /* the choice is only kept for this visit */ } }
  function gridTab() { return gridCandidates().length > 0; }
  function gridActive() { return gridLists.length > 0; }
  function gridWide() { return !window.matchMedia(NARROW).matches; }

  // The charts of the Stats tab that can be arranged: the four that are drawn, once there is data for them.
  function gridChartCards() {
    var box = document.getElementById("hl-graphs");
    if (!box || box.hidden || box.querySelector(".hl-dk-empty")) return [];
    return Array.prototype.filter.call(box.querySelectorAll("[data-hl-graph]"), function (c) {
      return GRID_CHART_IDS.indexOf(c.getAttribute("data-hl-graph")) >= 0 && c.getBoundingClientRect().width > 0;
    });
  }

  // The groups whose cards the grid can take over: every card has an id (that is how the panel finds it), none of them belongs to the panel itself, and none is the Downloaders row, which opens and closes and so has no fixed height.
  function gridCandidates() {
    var out = [];
    groups().forEach(function (g) {
      var n = gname(g), gi = groupInfo(n), ul = listOf(g), cards = cardsOf(g);
      if (!n || !gi || gi.locked || !ul || !cards.length || ul.querySelectorAll(":scope > li").length !== cards.length) return;
      if (!cards.every(function (c) { return c.id && /^[A-Za-z0-9_-]+$/.test(c.id) && !NOSIZE[c.id] && !locked[c.getAttribute("data-name")]; })) return;
      out.push({ name: n, ul: ul, cards: cards });
    });
    var charts = gridChartCards();
    if (charts.length) out.push({ name: GRID_CHARTS, charts: true, box: document.getElementById("hl-graphs"), cards: charts });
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

  // The height a card needs for its own content, measured with the height taken away.
  function gridNatural(card) {
    var old = card.getAttribute("style");
    card.style.setProperty("height", "auto", "important");
    card.style.setProperty("min-height", "0", "important");
    var h = card.getBoundingClientRect().height;
    if (old === null) card.removeAttribute("style"); else card.setAttribute("style", old);
    return h;
  }

  // Where every card is now, in cells of the grid. A list that already has a saved grid is measured from its own box; any other list is measured from the layout Homepage gave it, so the cards do not move when the grid takes over.
  // A saved chart keeps its margin at the top of the box, where a saved card is pulled up by it, so the charts are measured from below that margin.
  function gridMeasure(L) {
    var g = GRID, base = L.box || L.ul, r = base.getBoundingClientRect(), saved = window.getComputedStyle(base).getPropertyValue("--hl-grid").trim() === "1";
    var cw = (saved ? r.width : r.width + 2 * g.gap) / g.cols, ox = saved ? r.left + g.gap : r.left, oy = saved && L.charts ? r.top + g.gap : r.top;
    L.saved = saved;
    // A chart is measured where it is, before it is put into an item of its own; the lock of a chart is on the chart, the lock of a card on its list item.
    var pairs = L.pairs || L.cards.map(function (li) { return { el: li, card: li.firstElementChild }; });
    return pairs.map(function (p) {
      var li = p.el, card = p.card, b = card ? card.getBoundingClientRect() : li.getBoundingClientRect();
      var minW = Math.max(1, Math.ceil((g.min + 2 * g.gap) / cw)), minH = Math.max(1, Math.ceil(((card ? gridNatural(card) : b.height) + 2 * g.gap) / g.row));
      var it = { el: li, minW: minW, minH: minH, lock: window.getComputedStyle(L.charts ? card : li).getPropertyValue("--hl-lock").trim() === "1" };
      if (!b.width || !b.height) { it.w = Math.min(g.cols, 12); it.h = minH; it.auto = true; return it; }
      it.w = Math.min(g.cols, Math.max(minW, Math.round((b.width + 2 * g.gap) / cw)));
      it.x = Math.min(g.cols - it.w, Math.max(0, Math.round((b.left - ox) / cw)));
      it.y = Math.max(0, Math.round((b.top - oy) / g.row));
      it.h = Math.max(minH, Math.round((b.height + 2 * g.gap) / g.row));
      return it;
    });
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
    var cs = window.getComputedStyle(L.ul);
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
      column: g.cols, cellHeight: g.row, margin: g.gap, float: true, animate: true,
      handle: ".hl-cgrip", draggable: { handle: ".hl-cgrip", appendTo: "body", scroll: false }, resizable: { handles: "n,ne,e,se,s,sw,w,nw" }, alwaysShowResizeHandle: true, acceptWidgets: false
    }, L.ul);
    L.gs.on("dragstart resizestart", function (e, el) {
      gridZoomFix(el);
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
      refresh();
    });
    L.gs.on("change", function () { refresh(); });
  }

  // The Same size button of a group sits between its Add card and Edit group buttons while the grid editor holds the group.
  function gridSameButton(L) {
    var g = L.ul.closest(".services-group");
    if (!g || g.querySelector(":scope > .hl-gsame")) return;
    var b = el("button", "hl-gbtn hl-gsame", "Same size"), a = g.querySelector(":scope > .hl-gadd");
    b.type = "button";
    b.title = "Give the cards of this group the same size: the cards of a row share its width, and all take the height of the tallest card";
    b.setAttribute("aria-label", "Give the cards of " + L.name + " the same size");
    b.addEventListener("click", function () { gridSame(L); });
    g.appendChild(b);
    b.style.right = (a ? parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8 : 62) + "px";
    gridEditAfter(g);
  }
  // Edit group moves left of the button next to it.
  function gridEditAfter(g) {
    var e = g.querySelector(":scope > .hl-gedit-c"), a = g.querySelector(":scope > .hl-gsame") || g.querySelector(":scope > .hl-gadd");
    if (e && a) e.style.right = (parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8) + "px";
  }
  // Cards that sit side by side form a row and share the 24 columns equally; every card takes the height of the tallest card, so none is shorter than its content. The rows keep their order, one under the other.
  function gridSame(L) {
    if (!mode || busy || gridRemove) return;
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
        var w = Math.floor(GRID.cols / k) + (i < GRID.cols % k ? 1 : 0);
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
      var g = GRID, z = parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1, cw = L.ul.getBoundingClientRect().width / z / g.cols, changed = false;
      lis.forEach(function (li) {
        var card = li && li.firstElementChild, n = li && li.gridstackNode;
        if (!card || !n || n.locked) return;
        var frameW = card.offsetWidth - card.clientWidth, frameH = card.offsetHeight - card.clientHeight;
        var left = !!was && n.x !== was.x && n.x + n.w === was.x + was.w, up = !!was && n.y !== was.y && n.y + n.h === was.y + was.h;
        // past the edge of the group it grows on the other side as well
        var w = Math.min(g.cols, Math.max(n.w, Math.ceil((card.scrollWidth + frameW + 2 * g.gap) / cw - 0.05)));
        var x = left ? Math.max(0, n.x + n.w - w) : Math.min(n.x, g.cols - w), y0 = n.y, h0 = n.h;
        // The width is given back first, so the height is measured with the text at that width (at the narrow width it wraps more and asks for more height than it needs). GridStack animates the width, so the animation is off while it is measured.
        var tr = li.style.getPropertyValue("transition"), trp = li.style.getPropertyPriority("transition"), wide = w !== n.w;
        if (wide) { li.style.setProperty("transition", "none", "important"); L.gs.update(li, { x: x, w: w }); changed = true; }
        var h = Math.max(h0, Math.ceil((card.scrollHeight + frameH + 2 * g.gap) / g.row - 0.05));
        if (wide) { if (tr) li.style.setProperty("transition", tr, trp); else li.style.removeProperty("transition"); }
        var y = up ? Math.max(0, y0 + h0 - h) : y0;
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
  function gridBase() { gridLists.forEach(function (L) { L.start = JSON.stringify(gridLayout(L)); }); }
  function gridDiffers(L) { return JSON.stringify(gridLayout(L)) !== L.start; }
  function gridChanged() { return gridRemove || gridLists.some(gridDiffers); }

  function gridOrder(name) {
    for (var i = 0; i < gridLists.length; i++) if (gridLists[i].name === name) return gridLists[i].order;
    return null;
  }
  function gridOwns(t) { return gridActive() && !!t.closest && !!t.closest("ul.grid-stack > li.grid-stack-item"); }
  function gridHas(li) { return gridActive() && li.classList.contains("grid-stack-item"); }
  // With the classic editor chosen, the cards and charts that the grid editor would hold get no move handle, no resize zones and no drops of the classic editor, and so no sizes from it: it cannot lay out what the grid lays out (a saved grid places every card, and its sizes made cards narrower or shorter in Homepage's lists). The classic editor keeps the groups that the grid cannot hold (the one with the Downloaders row) and the links (edit-mode-72).
  function gridKept() {
    if (gridActive() || gridPref()) return [];
    var out = [];
    gridCandidates().forEach(function (L) { out.push.apply(out, L.cards); });
    return out;
  }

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
    if (e.shiftKey) { L.gs.update(li, { w: Math.min(GRID.cols - n.x, Math.max(n.minW || 1, n.w + step[0])), h: Math.max(n.minH || 1, n.h + step[1]) }); gridFitSoon(L, [li]); }
    else L.gs.update(li, { x: Math.min(GRID.cols - n.w, Math.max(0, n.x + step[0])), y: Math.max(0, n.y + step[1]) });
    L.touched[gridKey(li)] = true;
    gp.focus();
    say("Now at column " + (li.gridstackNode.x + 1) + ", row " + (li.gridstackNode.y + 1) + ", " + li.gridstackNode.w + " columns wide.");
    refresh();
    return true;
  }

  function gridOut() {
    var out = {};
    gridLists.forEach(function (L) {
      if (gridRemove) { if (L.saved) out[L.name] = null; return; }
      if (gridDiffers(L)) out[L.name] = gridLayout(L);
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
    gridRemove = false;
    document.documentElement.classList.remove("hl-gridon");
    document.documentElement.classList.remove("hl-dragmode");
    refresh();
  }

  function gridStart() {
    if (gridActive()) gridStop();
    gridDraw();
    if (!mode || !gridTab() || !gridPref()) return Promise.resolve();
    if (!gridWide()) { say("The grid editor needs a wider window. Make the window wider, or use the classic editor."); return Promise.resolve(); }
    var found = gridCandidates(), token = ++gridTok;
    if (!found.length) return Promise.resolve();
    say("Loading the grid editor...");
    return gridLib().then(function () {
      if (!mode || token !== gridTok) return;
      var lists = gridCandidates();
      if (!lists.length) return;
      decorate();  // the move handles that the classic editor did not give the cards of these groups (gridKept), which the grid uses as its own
      document.documentElement.classList.add("hl-gridon");
      lists.forEach(function (L) { if (L.charts) gridChartsPrepare(L); });
      lists.forEach(gridBuild);
      gridLists = lists;
      gridBase();
      start = JSON.stringify(read());
      say(hintNow());
    }).catch(function (err) {
      document.documentElement.classList.remove("hl-gridon");
      gridLists = [];
      say(err.message, true);
    }).then(function () { gridDraw(); refresh(); });
  }

  function gridToggle() {
    if (!mode || busy) return;
    if (dirty) { say("There are changes that are not saved yet. Press Save or Cancel first.", true); return; }
    gridSetPref(!gridPref());
    if (gridPref()) gridStart();
    else { gridStop(); say(hintNow()); }
    gridDraw();
  }
  function gridWipe() {
    if (!gridAsk) {
      gridAsk = window.setTimeout(function () { gridAsk = 0; gridDraw(); }, 4000);
      gridDraw();
      return;
    }
    window.clearTimeout(gridAsk);
    gridAsk = 0;
    gridRemove = true;
    gridLists.forEach(function (L) { L.gs.setStatic(true); });
    say("The cards go back to the layout Homepage gives them when you press Save.");
    refresh();
  }

  function gridBar() {
    gridBtn = el("button", "hl-eb", "Classic editor");
    gridBtn.type = "button";
    gridBtn.addEventListener("click", gridToggle);
    gridMore = { wipe: el("button", "hl-eb", "Reset grid") };
    gridMore.wipe.type = "button";
    gridMore.wipe.addEventListener("click", gridWipe);
    [gridBtn, gridMore.wipe].forEach(function (b) { b.hidden = true; bar.insertBefore(b, parts.save); });
    window.addEventListener("resize", function () { if (mode && !gridActive() && gridPref() && gridTab() && gridWide() && !dirty && !busy) gridStart(); });
  }
  function gridDraw() {
    if (!gridBtn) return;
    var here = mode && gridTab();
    gridBtn.hidden = !here;
    gridBtn.textContent = gridPref() ? "Classic editor" : "Grid editor";
    gridBtn.title = gridPref() ? "Use the classic editor on this browser" : "Arrange the cards of this tab on a grid";
    gridBtn.disabled = busy;
    var saved = gridLists.some(function (L) { return L.saved; });
    gridMore.wipe.hidden = !(here && gridActive() && saved);
    gridMore.wipe.textContent = gridAsk ? "Reset all cards?" : "Reset grid";
    gridMore.wipe.title = "Take the saved grid away; the cards go back to the layout Homepage gives them";
  }
