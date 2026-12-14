  // ---- Grid editor (preview): the cards of every group on the Stats tab, laid out by GridStack ----
  // GridStack is loaded from the control panel while Edit mode is open, and is never part of the normal page. What it shows is saved by the panel as plain CSS Grid rules (24 columns, rows of 10 pixels), so the saved layout needs no script.
  var GRID = { cols: 24, row: 10, gap: 4, min: 80 };
  var HINT_GRID = "Drag a card by its handle at the top, and pull its edges or corners to resize. Save keeps it.";
  var gridLists = [], gridLoad = null, gridTok = 0, gridRemove = false, gridAsk = 0, gridBtn = null, gridMore = null;

  function gridPref() { try { return window.localStorage.getItem("hl-grid") === "1"; } catch (e) { return true; } }
  function gridSetPref(on) { try { window.localStorage.setItem("hl-grid", on ? "1" : "0"); } catch (e) { /* the choice is only kept for this visit */ } }
  function gridTab() { return !!document.querySelector('#layout-groups li.service[id^="stat-"]'); }
  function gridActive() { return gridLists.length > 0; }
  function gridWide() { return !window.matchMedia(NARROW).matches; }

  // The groups whose cards the grid can take over: every card has an id (that is how the panel finds it), and none of them belongs to the panel itself.
  function gridCandidates() {
    var out = [];
    groups().forEach(function (g) {
      var n = gname(g), gi = groupInfo(n), ul = listOf(g), cards = cardsOf(g);
      if (!n || !gi || gi.locked || !ul || !cards.length || ul.querySelectorAll(":scope > li").length !== cards.length) return;
      if (!cards.every(function (c) { return c.id && /^[A-Za-z0-9_-]+$/.test(c.id) && !locked[c.getAttribute("data-name")]; })) return;
      out.push({ name: n, ul: ul, cards: cards });
    });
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
  function gridMeasure(L) {
    var g = GRID, r = L.ul.getBoundingClientRect(), saved = window.getComputedStyle(L.ul).getPropertyValue("--hl-grid").trim() === "1";
    var cw = (saved ? r.width : r.width + 2 * g.gap) / g.cols, ox = saved ? r.left + g.gap : r.left, oy = r.top;
    L.saved = saved;
    return L.cards.map(function (li) {
      var card = li.firstElementChild, b = card ? card.getBoundingClientRect() : li.getBoundingClientRect();
      var minW = Math.max(1, Math.ceil((g.min + 2 * g.gap) / cw)), minH = Math.max(1, Math.ceil(((card ? gridNatural(card) : b.height) + 2 * g.gap) / g.row));
      var it = { el: li, minW: minW, minH: minH, lock: window.getComputedStyle(li).getPropertyValue("--hl-lock").trim() === "1" };
      if (!b.width || !b.height) { it.w = Math.min(g.cols, 12); it.h = minH; it.auto = true; return it; }
      it.w = Math.min(g.cols, Math.max(minW, Math.round((b.width + 2 * g.gap) / cw)));
      it.x = Math.min(g.cols - it.w, Math.max(0, Math.round((b.left - ox) / cw)));
      it.y = Math.max(0, Math.round((b.top - oy) / g.row));
      it.h = Math.max(minH, Math.round((b.height + 2 * g.gap) / g.row));
      return it;
    });
  }

  function gridButton(cls, text, title, fn) {
    var b = el("button", "hl-gtool " + cls, text);
    b.type = "button";
    b.title = title;
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  }

  function gridBuild(L) {
    var g = GRID, items = gridMeasure(L);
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
      var tools = el("span", "hl-gtools");
      tools.appendChild(gridButton("hl-glockbtn", it.lock ? "Unlock" : "Lock", "Lock this card so it cannot be moved or resized", function () { gridLock(L, li); }));
      tools.appendChild(gridButton("hl-gresetbtn", "Reset", "Put this card back where it was when Edit mode was opened", function () { gridReset(L, li); }));
      li.appendChild(tools);
    });
    panel.style.setProperty("overflow", "clip", "important");
    L.gs = window.GridStack.init({
      column: g.cols, cellHeight: g.row, margin: g.gap, float: true, animate: true,
      handle: ".hl-cgrip", draggable: { handle: ".hl-cgrip", appendTo: "body", scroll: false }, resizable: { handles: "n,ne,e,se,s,sw,w,nw" }, alwaysShowResizeHandle: true, acceptWidgets: false
    }, L.ul);
    L.gs.on("dragstart resizestart", function () { document.documentElement.classList.add("hl-dragmode"); });
    L.touched = {};
    L.gs.on("dragstop resizestop", function (e, el) {
      if (el && el.id) L.touched[el.id] = true;
      document.documentElement.classList.remove("hl-dragmode");
      refresh();
    });
    L.gs.on("change", function () { refresh(); });
  }

  function gridNodes(L) {
    return Array.prototype.slice.call(L.ul.querySelectorAll(":scope > li.grid-stack-item")).filter(function (n) { return n.gridstackNode; });
  }
  function gridLayout(L) {
    var out = gridNodes(L).map(function (li) {
      var n = li.gridstackNode;
      return { id: li.id, x: n.x, y: n.y, w: n.w, h: n.h, lock: !!n.locked };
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

  function gridLock(L, li) {
    var on = !li.gridstackNode.locked;
    L.gs.update(li, { locked: on, noMove: on, noResize: on });
    li.classList.toggle("hl-glocked", on);
    var b = li.querySelector(".hl-glockbtn");
    if (b) b.textContent = on ? "Unlock" : "Lock";
    refresh();
  }
  // Puts one card back and then also the cards that were only pushed away by it, where their old place is free.
  function gridReset(L, li) {
    var base = JSON.parse(L.start), was = base.filter(function (n) { return n.id === li.id; })[0];
    if (!was || li.gridstackNode.locked) return;
    delete L.touched[li.id];
    L.gs.update(li, { x: was.x, y: was.y, w: was.w, h: was.h });
    function free(a, id) {
      return !L.gs.engine.nodes.some(function (n) {
        return n.el.id !== id && a.x < n.x + n.w && n.x < a.x + a.w && a.y < n.y + n.h && n.y < a.y + a.h;
      });
    }
    for (var pass = 0; pass < base.length; pass++) {
      var moved = false;
      base.forEach(function (b) {
        var el = document.getElementById(b.id), n = el && el.gridstackNode;
        if (!n || n.locked || L.touched[b.id] || (n.x === b.x && n.y === b.y && n.w === b.w && n.h === b.h)) return;
        if (free(b, b.id)) { L.gs.update(el, { x: b.x, y: b.y, w: b.w, h: b.h }); moved = true; }
      });
      if (!moved) break;
    }
    refresh();
  }

  function gridOut() {
    var out = {};
    gridLists.forEach(function (L) {
      if (gridRemove) { if (L.saved) out[L.name] = null; return; }
      if (gridDiffers(L)) out[L.name] = gridLayout(L);
    });
    return out;
  }

  function gridStop() {
    gridTok++;
    gridLists.forEach(function (L) {
      try {
        L.gs.destroy(false);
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
      document.documentElement.classList.add("hl-gridon");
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
    gridBtn = el("button", "hl-eb", "Grid editor (preview)");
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
    gridBtn.textContent = gridPref() ? "Classic editor" : "Grid editor (preview)";
    gridBtn.title = gridPref() ? "Go back to the classic editor on this tab" : "Arrange the cards of this tab on a grid (preview)";
    gridBtn.disabled = busy;
    var saved = gridLists.some(function (L) { return L.saved; });
    gridMore.wipe.hidden = !(here && gridActive() && saved);
    gridMore.wipe.textContent = gridAsk ? "Reset all cards?" : "Reset grid";
    gridMore.wipe.title = "Take the saved grid away; the cards go back to the layout Homepage gives them";
  }
