/* >>> homelab edit >>> */
(function () {
  if (window.parent !== window) return;
  var FRAME_ID = "hl-edit-bridge", NARROW = "(max-width: 999px)";  // Edit mode is offered from 1000 pixels, where the saved grid layouts start (GRID_MIN of the panel)
  var HINT = "Drag cards or pull their edges. Save keeps it.";
  var SNAP = 12, SNAP_OVER = 40;
  var STEP = 20, MAXW = 2400, MAXH = 2000, FLOOR = { group: [240, 80], top: [80, 0], link: [80, 32], bgroup: [240, 80] };
  // The limits of the control panel (SIZE_LIMITS and LINK_H_MIN in 05_layout_cards.py). A link's height is that of its box inside the list item, which has a padding of its own, so it can be lower than 40 (run 33: the panel refused 34 for a link of the Others group).
  var MINW = 80, MINH = 40, LINK_BOX_MIN = 20;
  // The tabs that only hold links: their groups sit in a grid of columns (see custom.css), and become a row that wraps once one of them has a width of its own.
  var LINK_TAB = '#layout-groups:not(:has(#navidrome-card)):not(:has(#customize-card)):not(:has(li[id^="stat-"]))';
  var frame = null, origin = "", ready = false, needLogin = false, waiters = [], pending = {}, seq = 0, connectTimer = 0;
  var mode = false, busy = false, leaving = false, info = null, locked = {}, start = "", dirty = false;
  var sayTimer = 0, bar = null, wrap = null, parts = {}, back = null, watch = null, queued = false, drag = null, discard = 0, sized = {}, rz = null, settling = 0;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function groups() {
    return Array.prototype.slice.call(document.querySelectorAll("#layout-groups > .services-group, #services > .services-group"));
  }
  function gname(g) {
    var h = g.querySelector(".service-group-name");
    return h ? h.textContent.replace(/\s*·\s*\d+$/, "").trim() : "";
  }
  // A group can be kept where it is: it then cannot be dragged or resized. The choice is kept in this browser.
  function pinList() { try { return JSON.parse(window.localStorage.getItem("hl-pinned") || "[]"); } catch (e) { return []; } }
  function isPinned(key) { return pinList().indexOf(key) >= 0; }
  function setPinned(key, on) {
    var list = pinList().filter(function (k) { return k !== key; });
    if (on) list.push(key);
    try { window.localStorage.setItem("hl-pinned", JSON.stringify(list)); } catch (e) {  }
  }
  function pinField(key) {
    var cb = el("input"), row = el("label", "hl-chk");
    cb.type = "checkbox";
    cb.checked = isPinned(key);
    kids(row, [cb, el("span", "", "Keep this group where it is and at its size. Its cards can still be arranged.")]);
    return { el: row, box: cb };
  }
  function listOf(g) { return g.querySelector(".services-list"); }
  function cardsOf(g) {
    var ul = listOf(g), out = [];
    if (!ul) return out;
    for (var i = 0; i < ul.children.length; i++) {
      if (ul.children[i].matches("li.service") && ul.children[i].getAttribute("data-name")) out.push(ul.children[i]);
    }
    return out;
  }
  function activeTab() {
    var b = document.querySelector('#myTab button[aria-selected="true"]');
    return b && b.textContent.trim() ? b.textContent.trim() : "Home";
  }
  function read() {
    var out = [];
    groups().forEach(function (g) {
      var n = gname(g);
      if (n) out.push({ name: n, cards: gridOrder(n) || cardsOf(g).map(function (c) { return c.getAttribute("data-name"); }) });
    });
    return out;
  }
  // A tab has something to edit when it shows a group of cards or a group of links.
  function hasGroups() { return groups().some(function (g) { return !!gname(g); }) || bgroups().length > 0; }
  function groupInfo(n) {
    if (!info) return null;
    for (var i = 0; i < info.services.length; i++) if (info.services[i].group === n) return info.services[i];
    return null;
  }

  // The address of the control panel is the one the Customize tab uses. Homepage only draws the groups of the open tab, so it is read from Homepage's own list of cards.
  function originOf(src) {
    try { return new URL(src, window.location.href).origin; } catch (e) { return ""; }
  }
  function findOrigin() {
    var f = document.querySelector("#customize-card iframe");
    if (f && f.getAttribute("src")) return Promise.resolve(originOf(f.getAttribute("src")));
    return fetch("/api/services", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("no list");
      return r.json();
    }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var items = list[i].services || [];
        for (var j = 0; j < items.length; j++) {
          var w = items[j].id === "customize-card" ? (items[j].widgets || [])[0] : null;
          if (w && w.src) return originOf(w.src);
        }
      }
      return "";
    }).catch(function () { return ""; }).then(function (o) {
      return o || (/\.ts\.net$/.test(window.location.hostname) ? "https://" + window.location.hostname + ":1100" : "");
    });
  }
  function openBridge(o) {
    if (!o) return false;
    origin = o;
    frame = document.createElement("iframe");
    frame.id = FRAME_ID;
    frame.title = "Control panel sign-in";
    frame.src = origin + "/?only=edit";
    document.body.appendChild(frame);
    return true;
  }
  function flush(err) {
    var w = waiters;
    waiters = [];
    clearTimeout(connectTimer);
    w.forEach(function (x) { if (err) x.no(err); else x.ok(); });
  }
  function loginBox(on) {
    document.documentElement.classList.toggle("hl-edit-login", !!on);
    if (on && !back) {
      back = el("div", "hl-edit-back");
      var no = el("button", "hl-edit-cancel", "Cancel");
      no.type = "button";
      no.addEventListener("click", function () { loginBox(false); flush(new Error("Sign-in was cancelled.")); });
      back.appendChild(no);
      document.body.appendChild(back);
    }
    if (back) back.hidden = !on;
  }
  function armTimer() {
    clearTimeout(connectTimer);
    connectTimer = setTimeout(function () {
      if (!ready && !document.documentElement.classList.contains("hl-edit-login")) flush(new Error("The control panel did not answer. Check that it is running."));
    }, 25000);
  }
  function connect() {
    if (ready) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      waiters.push({ ok: resolve, no: reject });
      // The sign-in frame is kept after a cancel. The panel only announces its login once, so it is shown again from here.
      if (frame) {
        if (needLogin) loginBox(true);
        armTimer();
        return;
      }
      if (waiters.length > 1) return;
      findOrigin().then(function (o) {
        if (!openBridge(o)) { flush(new Error("The address of the control panel was not found.")); return; }
        armTimer();
      });
    });
  }
  // The requests of one window or one Save carry the same token, so the panel keeps them as one Undo step.
  var joinToken = "";
  function joinStart() { joinToken = "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function joinEnd() { joinToken = ""; }
  function ask(op, data) {
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      var t = setTimeout(function () { delete pending[id]; reject(new Error("The control panel did not answer.")); }, data && data.file ? 90000 : 20000);
      pending[id] = { t: t, fn: function (d) {
        if (d.ok) { resolve(d); return; }
        var err = new Error(d.error || "Something went wrong.");
        err.login = !!d.login;
        reject(err);
      } };
      frame.contentWindow.postMessage(Object.assign({ hle: 1, id: id, op: op, join: joinToken }, data || {}), origin);
    });
  }
  // A request that fails because the login ran out asks for the password again, once, and then repeats.
  function call(op, data) {
    return connect().then(function () { return ask(op, data); }).catch(function (err) {
      if (!err.login) throw err;
      ready = false;
      return connect().then(function () { return ask(op, data); });
    });
  }
  window.addEventListener("message", function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== origin) return;
    var d = e.data;
    if (!d || d.hlp !== 1) return;
    if (d.type === "edit-ready") { ready = true; needLogin = false; loginBox(false); flush(); }
    else if (d.type === "edit-login") { ready = false; needLogin = true; loginBox(true); }
    else if (d.type === "edit-reply" && pending[d.id]) {
      var p = pending[d.id];
      delete pending[d.id];
      clearTimeout(p.t);
      p.fn(d);
    }
  });

  function say(text, bad) {
    if (!parts.msg) return;
    parts.msg.textContent = text;
    parts.msg.classList.toggle("bad", !!bad);
    window.clearTimeout(sayTimer);
    if (!mode && text) sayTimer = window.setTimeout(function () { if (!mode && !busy) { parts.msg.textContent = ""; draw(); } }, 8000);
  }
  function visible() {
    return mode || (!window.matchMedia(NARROW).matches && hasGroups());
  }
  function draw() {
    if (!bar) return;
    place();
    var shown = visible(), tabs = !!document.getElementById("tabs");
    wrap.hidden = !shown || !tabs;
    wrap.classList.toggle("hl-open", mode);
    var editText = mode ? "Editing" : "Edit";
    if (parts.edit.textContent !== editText) parts.edit.textContent = editText;
    parts.edit.setAttribute("aria-pressed", String(mode));
    bar.hidden = !mode && !busy && !parts.msg.textContent;
    parts.save.hidden = !mode;
    parts.cancel.hidden = !mode;
    parts.edit.disabled = busy || mode;
    parts.save.disabled = !dirty || busy;
    parts.cancel.disabled = busy;
    bar.classList.toggle("hl-unsaved", mode && dirty && !busy);
    var cancelText = discard ? "Discard changes?" : "Cancel";
    if (parts.cancel.textContent !== cancelText) parts.cancel.textContent = cancelText;
    linkDraw();
    lkDrawBar();
    layDraw();
    gridDraw();
  }
  function cardsChanged() { return JSON.stringify(read()) !== start || Object.keys(sized).length > 0 || gridChanged(); }
  function refresh() {
    if (typeof gridSpans === "function") gridSpans();
    dirty = mode && !settling && (cardsChanged() || linksChanged() || lkChanged());
    draw();
    westSync();
  }
  function place() {
    var tabs = document.getElementById("tabs");
    if (tabs && wrap.parentNode !== tabs) tabs.appendChild(wrap);
    if (bar.parentNode !== document.body) document.body.appendChild(bar);
  }
  function buildBar() {
    wrap = el("div", "hl-editbtn");
    wrap.id = "hl-editbtn";
    parts.edit = el("button", "", "Edit");
    parts.edit.type = "button";
    parts.edit.title = "Move, resize and change the cards and groups on this page";
    parts.edit.addEventListener("click", begin);
    wrap.appendChild(parts.edit);
    bar = el("div", "hl-editbar");
    bar.id = "hl-editbar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Edit this page");
    parts.msg = el("span", "hl-edit-msg");
    parts.msg.setAttribute("aria-live", "polite");
    parts.save = el("button", "hl-eb hl-eb-main", "Save");
    parts.cancel = el("button", "hl-eb", "Cancel");
    parts.save.type = parts.cancel.type = "button";
    parts.save.addEventListener("click", save);
    parts.cancel.addEventListener("click", cancel);
    [parts.msg, parts.save, parts.cancel].forEach(function (n) { bar.appendChild(n); });
    linkBar();
    lkBar();
    layBar();
    gridBar();
    place();
    copyVars(bar);
  }

  function begin(note) {
    if (mode || busy) return;
    busy = true;
    say("Connecting to the control panel...");
    draw();
    call("state").then(function (st) {
      info = st;
      locked = {};
      st.services.forEach(function (g) { g.cards.forEach(function (c) { if (c.locked) locked[c.name] = true; }); });
      busy = false;
      mode = true;
      var lg0 = document.getElementById("layout-groups");
      normalFree = !lg0 || lg0.classList.contains("hl-free");
      gkeep = {};
      snapped = {};
      document.documentElement.classList.add("hl-editing");
      if (window.hlFreeFlow) window.hlFreeFlow();
      // The sign-in frame may still hold the keyboard; the keys of edit mode (Escape during a drag, the arrow keys) have to reach the page.
      try { if (document.activeElement && document.activeElement.tagName === "IFRAME") document.activeElement.blur(); window.focus(); } catch (e) { /* the page keeps the focus it has */ }
      start = JSON.stringify(read());
      linkStart();
      dirty = false;
      decorate();
      gridStart(typeof note === "string" && !!note);
      say(typeof note === "string" && note ? note : hintNow());
      draw();
    }).catch(function (err) {
      busy = false;
      say(err.message, true);
      draw();
    });
  }

  function decorate() {
    queued = false;
    if (!mode) return;
    // The cards are moved and resized by the grid editor; only the groups it holds give their cards a move handle (edit-mode-74).
    var held = gridWide() ? gridCandidates().map(function (L) { return L.ul; }) : [];
    groups().forEach(function (g) {
      var n = gname(g), gi = groupInfo(n), open = !!gi && !gi.locked;
      var pin = isPinned("group:" + n), moves = open && !pin, grid = held.indexOf(listOf(g)) >= 0;
      g.setAttribute("data-hl-move", moves ? "1" : "0");
      groupButton(g, n, open, moves);
      var gg = g.querySelector(":scope > .hl-ggrip");
      if (moves && !gg) {
        gg = el("span", "hl-grip hl-ggrip");
        gg.setAttribute("role", "button");
        gg.tabIndex = 0;
        gg.title = "Drag to move the group";
        g.appendChild(gg);
      }
      if (!moves && gg) gg.remove();
      if (gg) gg.setAttribute("aria-label", "Move the group " + n + ". Drag it, or press an arrow key.");
      sizable(g, moves ? "group:" + n : "", "Resize the group " + n, true);
      cardsOf(g).forEach(function (c) {
        var name = c.getAttribute("data-name"), can = open && !locked[name] && grid;
        c.setAttribute("data-hl-move", can ? "1" : "0");
        var cg = c.querySelector(":scope > .hl-cgrip");
        if (can && !cg) {
          cg = el("span", "hl-grip hl-cgrip");
          cg.setAttribute("role", "button");
          cg.tabIndex = 0;
          cg.title = "Drag to move";
          c.appendChild(cg);
        }
        if (!can && cg) cg.remove();
        if (cg) cg.setAttribute("aria-label", "Move " + name + ". Drag it, or press an arrow key.");
        cardButtons(c, n, name, open && editable(n, name));
      });
    });
    var tops = topCells(), keep = tops.map(function (t) { return t.el; });
    Array.prototype.forEach.call(document.querySelectorAll('#widgets-wrap [data-hl-size^="top:"]'), function (n) {
      if (keep.indexOf(n) < 0) { sizable(n, "", "", false); clearSize(n); }
    });
    tops.forEach(function (t) {
      sizable(t.el, t.key, "Resize " + t.label, false);
      var cur = sized[t.key];
      if (cur && cur.w && !t.el.style.getPropertyValue("width")) showSize(t.el, cur.w, 0);
    });
    linkDecorate();
    graphDecorate();
    keepGroups();
    westSync();
  }
  // The clock and the weather of the top bar, in a window from 1181 to 1479 px wide, where they sit in their own row. From 1480 px they share one row with the numbers of the bar, which a fixed size could cut off. The numbers (CPU, memory and the others) share their row equally, so they keep their size.
  function topCells() {
    var out = [];
    if (!window.matchMedia("(min-width: 1181px) and (max-width: 1479px)").matches) return out;
    [["datetime", 'information-widget-datetime', "the clock"], ["weather", 'information-widget-openmeteo', "the weather"]].forEach(function (w) {
      var n = document.querySelector('#widgets-wrap [class*="' + w[1] + '"]');
      if (n) out.push({ el: n, key: "top:" + w[0], label: w[2] });
    });
    return out;
  }
  // The places to take hold of an element for resizing: the right edge, the bottom edge and the bottom right corner. The left edge and the bottom left corner are added where westSync finds that pulling them can keep the right edge in place. There is no top edge: the top of an item is set by what is above it, so no pull could move it.
  var BASE = ["e", "s", "se"], WEST = ["w", "sw"];
  var SIDES = { link: BASE, bgroup: BASE, group: BASE.concat(WEST), top: ["e"] };
  var SIDE_HELP = { e: "Press the left or right arrow key to change the width.", w: "Press the left or right arrow key to change the width.", s: "Press the up or down arrow key to change the height.", se: "Press an arrow key to change the size.", sw: "Press an arrow key to change the size." };
  function sizable(n, key, label, both) {
    var have = n.getAttribute("data-hl-size") || "";
    if (!key) {
      if (have) { n.removeAttribute("data-hl-size"); Array.prototype.forEach.call(n.querySelectorAll(":scope > .hl-rz"), function (z) { z.remove(); }); }
      return;
    }
    if (have !== key) n.setAttribute("data-hl-size", key);
    var sides = SIDES[key.split(":")[0]] || SIDES.top;
    Array.prototype.forEach.call(n.querySelectorAll(":scope > .hl-rz"), function (z) { if (sides.indexOf(z.getAttribute("data-hl-side")) < 0) z.remove(); });
    sides.forEach(function (side) {
      var z = n.querySelector(":scope > .hl-rz-" + side);
      if (!z) {
        z = el("span", "hl-rz hl-rz-" + side);
        z.setAttribute("role", "button");
        z.tabIndex = 0;
        z.setAttribute("data-hl-side", side);
        n.appendChild(z);
      }
      z.setAttribute("aria-label", label + ". " + (SIDE_HELP[side] || "Press an arrow key to change the size."));
    });
  }
  // The left edge of an item can be pulled only where the right edge can stay: the item is the last one of a row that is full, and has another item before it. In a row that is not full, or at the start of a row, a pull to the left could only make the item grow to the right, so those handles are hidden.
  function westOk(n) {
    var k = kindOf(n), p = n.parentNode;
    if (!p || p.nodeType !== 1 || WEST.length === 0 || SIDES[k].indexOf("w") < 0) return false;
    var r = n.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    var cs = window.getComputedStyle(p), pr = p.getBoundingClientRect(), edge = pr.right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);
    if (Math.abs(r.right - edge) > 3) return false;
    var row = Array.prototype.filter.call(p.children, function (c) {
      if (c === n || kindOf(c) !== k) return false;
      var b = c.getBoundingClientRect();
      return b.width > 0 && Math.abs(b.top - r.top) < 4;
    });
    return row.length > 0 && row.every(function (c) { return c.getBoundingClientRect().left < r.left; });
  }
  // A folded group shows only its title bar, so its handles are on the title bar; the handles of its height (the bottom edge and the bottom corners) are hidden while it is folded, since its content is hidden and a height could not be seen.
  function westSync() {
    if (!mode || rz || drag) return;
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-size]"), function (n) {
      var ok = westOk(n), folded = n.classList.contains("hl-folded");
      ["w", "sw", "s", "se"].forEach(function (side) {
        var z = n.querySelector(":scope > .hl-rz-" + side);
        if (!z) return;
        var on = (WEST.indexOf(side) < 0 || ok) && !(folded && side.indexOf("s") === 0);
        z.classList.toggle("hl-rz-off", !on);
        z.tabIndex = on ? 0 : -1;
        if (on) z.removeAttribute("aria-hidden"); else z.setAttribute("aria-hidden", "true");
      });
    });
  }
  // Another tab was opened while editing. Homepage draws the groups of the new tab a moment later, so Edit mode takes that page as the new starting point once the list of groups and cards has stopped changing (two looks, 300 ms apart, that agree; at the latest after 4 seconds), and nothing is saved from the old tab. The wait does not depend on how busy the rest of the page is.
  function settle() {
    window.clearTimeout(settling);
    var t0 = Date.now(), last = "";
    function look() {
      if (!mode) { settling = 0; return; }
      var now = JSON.stringify(read());
      if ((now === last && (groups().length || bgroups().length)) || Date.now() - t0 > 4000) {
        settling = 0;
        start = now;
        linkStart();
        sized = {};
        dirty = false;
        gridStop();
        decorate();
        gridStart(true);
        say(Date.now() - refusedAt < 2500 ? "The tab is open now. Try again." : hintNow());
        draw();
        return;
      }
      last = now;
      settling = window.setTimeout(look, 300);
    }
    look();
  }
  function tabClick(e) {
    var b = mode && e.target.closest && e.target.closest("#myTab button");
    if (!b || b.getAttribute("aria-selected") === "true") return;
    if (busy || dirty || drag || rz) {
      e.preventDefault();
      e.stopPropagation();
      say("There are changes that are not saved yet. Press Save or Cancel first.", true);
      return;
    }
    discard = 0;
    settle();
    refresh();
  }
  // Groups that sit side by side and are given a width of their own: a group that does not fit any more drops to the next row, and the group that follows it stays below it, on a row of its own, instead of moving up beside it. This runs on the saved page too, because the sizes are kept in the stylesheet.
  var rowsBusy = 0;
  function rowFix() {
    rowsBusy = 0;
    if (window.hlFreeFlow) window.hlFreeFlow(!!(rz && rz.w && kindOf(rz.el) === "group"));
    var box = document.getElementById("layout-groups");
    if (!box) return;
    var all = Array.prototype.slice.call(box.children).filter(function (g) { return g.classList && g.classList.contains("services-group"); });
    all.forEach(function (g) { if (g.hasAttribute("data-hl-row")) g.removeAttribute("data-hl-row"); });
    if (window.getComputedStyle(box).display !== "flex") return;
    var seen = all.map(function (g, i) {
      var cs = window.getComputedStyle(g), r = g.getBoundingClientRect();
      return { g: g, i: i, order: parseInt(cs.order, 10) || 0, top: r.top, w: r.width, fixed: cs.flexGrow === "0" && cs.flexBasis === "auto", on: r.height > 0 && cs.display !== "none" };
    }).filter(function (x) { return x.on; });
    if (!seen.some(function (x) { return x.fixed; })) return;
    seen.sort(function (a, b) { return a.order - b.order || a.i - b.i; });
    var hit = [], room = box.getBoundingClientRect().width;
    for (var k = 1; k < seen.length - 1; k++) {
      var p = seen[k - 1], x = seen[k], y = seen[k + 1];
      // A group below a row that is full from edge to edge did not drop because of a width, so it is left alone.
      if (x.top > p.top + 2 && p.w < room - 2 && Math.abs(y.top - x.top) < 2 && (p.fixed || x.fixed) && !y.fixed) hit.push(y.g);
    }
    hit.forEach(function (g) { g.setAttribute("data-hl-row", "1"); });
  }
  function rowsSoon() {
    if (rowsBusy) return;
    rowsBusy = window.requestAnimationFrame(rowFix);
  }
  // While a card or group is dragged, the page does not scan itself again for every change it makes; it does that once when the pointer is let go.
  var scanHeld = false;
  function soon() {
    rowsSoon();
    if (drag && drag.on) { scanHeld = true; return; }
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () { queued = false; decorate(); if (bar) draw(); });
  }

  // `tie` is for a pointer on the middle of a card (within a pixel): the card being dragged takes the place of the card it is dropped on.
  function isBefore(r, x, y, grid, tie) {
    if (!grid) return y < r.top + r.height / 2 || (tie && Math.abs(y - (r.top + r.height / 2)) <= 1);
    return y < r.top || (y <= r.bottom && (x < r.left + r.width / 2 || (tie && Math.abs(x - (r.left + r.width / 2)) <= 1)));
  }
  // A list whose items sit side by side (a grid with columns, or a row that wraps) is read left to right, row by row. A list that wraps but holds one item per row (a narrow group) is a column, so `items` (their boxes) tells which it is.
  function sideBySide(ul, items) {
    var cs = window.getComputedStyle(ul), side;
    if (cs.display === "grid") side = cs.gridTemplateColumns.split(" ").length > 1;
    else side = /flex/.test(cs.display) && /^row/.test(cs.flexDirection) && cs.flexWrap !== "nowrap";
    if (!side || !items) return side;
    var boxes = items.map(function (n) { return n.getBoundingClientRect(); });
    return boxes.some(function (a, i) { return boxes.some(function (b, j) { return j > i && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4; }); });
  }
  // While the pointer is outside the places where the item can land, the page shows the item where it came from, as it will be after the drop.
  function putHome(d) {
    var h = d.home, nx = h.n && h.n.parentNode === h.p ? h.n : null;
    if (h.p && (d.el.parentNode !== h.p || d.el.nextSibling !== nx)) h.p.insertBefore(d.el, nx);
  }
  // Whether the pointer is over the area that holds the items being moved, with a little room around it. Outside it nothing is marked as a landing place, and letting go there puts the item back.
  function inside(box, x, y) {
    var r = box.getBoundingClientRect();
    return x >= r.left - 24 && x <= r.right + 24 && y >= r.top - 24 && y <= r.bottom + 24;
  }
  function placeGroup(d, x, y) {
    var box = d.el.parentNode;
    d.over = inside(box, x, y);
    if (!d.over) { putHome(d); return; }
    var mv = groups().filter(function (g) { return g.parentNode === box && g.getAttribute("data-hl-move") === "1"; });
    var others = mv.filter(function (g) { return g !== d.el; }), ref = null;
    for (var i = 0; i < others.length; i++) {
      if (isBefore(others[i].getBoundingClientRect(), x, y, true)) { ref = others[i]; break; }
    }
    var at = mv.indexOf(d.el);
    if (at >= 0 && (mv[at + 1] || null) === ref) return;
    // Past the last group that can move means right after it, so a group that stays at the top by itself keeps its place in the list.
    box.insertBefore(d.el, ref || (others.length ? others[others.length - 1].nextSibling : null));
  }
  // A size follows the pointer to the pixel; only the arrow keys move in steps of STEP.
  function whole(v) { return Math.round(v); }
  // The page can be zoomed to fit the screen (by 0.9 or 1.1), and the browser then gives boxes and pointer moves in zoomed pixels. Sizes are set and saved in CSS pixels, so every size is read through cssBox and every pointer move is divided by the zoom; otherwise a size would be zoomed twice and jump as soon as the pull starts.
  function pageZoom() { return parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1; }
  function cssBox(n) {
    var r = n.getBoundingClientRect(), z = pageZoom();
    return { left: r.left / z, right: r.right / z, top: r.top / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z };
  }
  function kindOf(n) { return (n.getAttribute("data-hl-size") || "").split(":")[0]; }
  function firstBox(n) { return kindOf(n) === "link" ? n.firstElementChild : null; }
  // A size taken back with a double click in this visit keeps its saved size switched off while the item is pulled again, so only the side that is pulled changes.
  var greset = {};
  // Sets a size on the page the same way the saved rules do (see the sizes block the control panel writes into custom.css).
  function showSize(n, w, h) {
    var s = n.style, k = kindOf(n), f = firstBox(n);
    if (!greset[n.getAttribute("data-hl-size")]) n.removeAttribute("data-hl-reset");
    if (w) {
      s.setProperty("width", w + "px", "important");
      s.setProperty("max-width", "100%", "important");
      if (k !== "link" || isFlow(n.parentNode)) s.setProperty("flex", "0 0 auto", "important");
    }
    if (h) {
      s.setProperty("min-height", h + "px", "important");
      if (f) { f.style.setProperty("box-sizing", "border-box", "important"); f.style.setProperty("min-height", h + "px", "important"); }
      rowTops();
    }
  }
  // Gives an item a height and reads back what the page really gives it. When the item and its box show more than was asked (a margin or padding of the card is added to the height), the height is lowered by that much, so the item has exactly the height asked for, live and after Save. Returns the height that was set.
  function fitHeight(n, h) {
    showSize(n, 0, h);
    var a = cssBox(n).height;
    if (a > h + 0.5 && a < h + 40) {
      h = Math.max(0, Math.floor(h - (a - h)));
      showSize(n, 0, h);
    }
    return h;
  }
  // The box that lays an item out in a row: the nearest ancestor that is not display: contents (the charts sit in such elements).
  function rowBox(n) {
    var p = n.parentNode;
    while (p && p.nodeType === 1 && window.getComputedStyle(p).display === "contents") p = p.parentNode;
    return p && p.nodeType === 1 ? p : null;
  }
  // The items of the same row that the tallest item of the row stretched keep the height they have when one item of the row is given a height, so only that item changes. Each gets that height as its own size, so it is saved with the rest and the page looks the same after a reload. An item that is not stretched, or that has a height of its own already, is left as it is.
  function pinRow(n) {
    var row = rowBox(n), key = n.getAttribute("data-hl-size"), pins = [];
    if (!row) return;
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-size]"), function (s) {
      var k = s.getAttribute("data-hl-size");
      if (s === n || rowBox(s) !== row || kindOf(s) === "top" || s.hasAttribute("data-hl-reset") || s.style.getPropertyValue("min-height") || (sized[k] && sized[k].h)) return;
      var shown = cssBox(s).height, natural = naturalHeight(s);
      if (shown > 0 && shown - natural > 1.5 && /^(0px|auto)$/.test(window.getComputedStyle(s).minHeight)) pins.push([s, Math.ceil(shown)]);
    });
    pins.forEach(function (p) { var m = fitHeight(p[0], p[1]); noteSize(p[0], undefined, m, 0, -1000, 0); });
  }
  // A row where an item has a height of its own does not stretch the others to the tallest item, so every card, group or chart keeps its own height. The attribute is the one the saved rules of the control panel do with :has.
  function rowTops() {
    var on = [];
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-size]"), function (n) {
      var b = n.style.getPropertyValue("min-height") && (!n.hasAttribute("data-hl-reset") || greset[n.getAttribute("data-hl-size")]) ? rowBox(n) : null;
      if (b && on.indexOf(b) < 0) { on.push(b); b.setAttribute("data-hl-top", "1"); }
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-top]"), function (b) { if (on.indexOf(b) < 0) b.removeAttribute("data-hl-top"); });
  }
  function clearSize(n) {
    var f = firstBox(n);
    ["width", "max-width", "flex", "min-height", "grid-column", "--hl-span"].forEach(function (p) { n.style.removeProperty(p); });
    if (f) { f.style.removeProperty("min-height"); f.style.removeProperty("box-sizing"); }
    rowTops();
  }
  // The shortest height the content allows, so a card or group is never made smaller than what it holds.
  function naturalHeight(n) {
    var f = firstBox(n), keep = n.style.getPropertyValue("min-height"), keepKid = f ? f.style.getPropertyValue("min-height") : "";
    // Measured with the row not stretching, so an item that the tallest item of its row stretches can be made smaller than that.
    var row = rowBox(n), marked = !!row && row.hasAttribute("data-hl-top");
    if (row && !marked) row.setAttribute("data-hl-top", "1");
    var keepSelf = n.style.getPropertyValue("align-self");
    n.style.setProperty("align-self", "flex-start", "important");
    n.style.setProperty("min-height", "0", "important");
    if (f) f.style.setProperty("min-height", "0", "important");
    var h = cssBox(n).height;
    if (keepSelf) n.style.setProperty("align-self", keepSelf); else n.style.removeProperty("align-self");
    if (keep) n.style.setProperty("min-height", keep, "important"); else n.style.removeProperty("min-height");
    if (f) { if (keepKid) f.style.setProperty("min-height", keepKid, "important"); else f.style.removeProperty("min-height"); }
    if (row && !marked) row.removeAttribute("data-hl-top");
    return h;
  }
  // Puts a width on an element and reads back what the page really gives it. A width below what the content needs is raised to it, and a width the page cannot give (the window or the group is the limit) is replaced by what is shown (a card then keeps no width of its own, as it fills its group), so a size is never saved that cannot be seen.
  function settleWidth(n, w) {
    showSize(n, w, 0);
    var a = cssBox(n).width;
    if (a > w + 1) { w = Math.ceil(a - 0.01); showSize(n, w, 0); a = cssBox(n).width; }
    return { w: w, full: a < w - 1, shown: a };
  }
  // A list of links laid out in several columns is a grid of equal columns, so the links of a row cannot have widths of their own. The first time a link is given a width, its list becomes a row that wraps: every link keeps the width it has, links that no longer fit drop to the next row, and links without a size keep the width of a column. `--hl-n` is the number of columns the list had, `--hl-m` the number it has in a medium window. The saved rule of the control panel (`lflow:` in the sizes block) does the same after a reload, and marks the list with `--hl-flow`.
  function isFlow(ul) {
    return !!ul && ul.nodeType === 1 && (ul.hasAttribute("data-hl-flow") || window.getComputedStyle(ul).getPropertyValue("--hl-flow").trim() === "1");
  }
  function flowOn(n) {
    var k = kindOf(n), ul = n.parentNode;
    if (!ul || ul.nodeType !== 1) return false;
    if (k === "bgroup") {
      if (isFlow(ul)) return true;
      if (!ul.matches(LINK_TAB)) return false;
      ul.setAttribute("data-hl-flow", "1");
      return true;
    }
    if (k === "group") return window.getComputedStyle(ul).display === "flex";
    if (k !== "link" || !n.closest(".bookmark-group")) return false;
    if (isFlow(ul)) return true;
    var cs = window.getComputedStyle(ul), cols = cs.display === "grid" ? Math.max(1, cs.gridTemplateColumns.split(" ").length) : 1;
    cols = Math.min(8, cols);
    ul.setAttribute("data-hl-flow", "1");
    ul.style.setProperty("--hl-n", String(cols));
    ul.style.setProperty("--hl-m", String(cols > 1 ? 2 : 1));
    return true;
  }
  // What the control panel needs to write the same row that wraps: the group of links and the number of columns.
  function flowKey(n) {
    var ul = n.parentNode, g = n.closest(".bookmark-group"), cols = ul && ul.style.getPropertyValue("--hl-n");
    if (kindOf(n) !== "link" || !ul || !g || !ul.hasAttribute("data-hl-flow") || !cols) return null;
    return { key: "lflow:" + slug(bname(g)), cols: parseInt(cols, 10) };
  }
  function putWidth(n, want) {
    var s = settleWidth(n, want);
    return { w: s.full ? (kindOf(n) === "link" ? null : Math.floor(s.shown)) : s.w, shown: s.shown };
  }
  // The height shown is that of the outer box, the one the handles sit on, so the number matches what is seen even where the item has padding of its own.
  function visibleH(n) { return Math.round(cssBox(n).height); }
  // A group, or a group of links, is saved as a share of its row, so it looks the same at every width of the window. The groups of links have a gap of 18 px between them that is not part of the share.
  // A group of cards is saved in columns of its tab instead (edit-mode-77): the tab has one set of 24 column lines across the row of groups, a group covers a whole number of them, and the grid of its cards uses the same columns (--hl-span, see gridSpan), so cards of different groups that sit on one column line line up. SHARE_COLS must match the panel.
  var SHARE_GAP = 18, SHARE_MIN = 5, SHARE_COLS = 24, SHARE_COL_MIN = 2;
  function shareUnit(n) { return kindOf(n) === "group" ? SHARE_COLS : 100; }
  function rowRoom(n) {
    var p = n.parentNode, cs = window.getComputedStyle(p), room = cssBox(p).width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    return Math.max(100, room - (kindOf(n) === "bgroup" ? SHARE_GAP : 0));
  }
  function shareOf(n, w) { var u = shareUnit(n); return Math.min(u, Math.max(u === SHARE_COLS ? SHARE_COL_MIN : SHARE_MIN, Math.round(w * u / rowRoom(n)))); }
  // The width a share gives, in CSS pixels, and the columns a group of cards then covers (read by its grid).
  function shareWidth(n, share) { return share * rowRoom(n) / shareUnit(n); }
  // A group of cards gets the same width as its saved rule (a share of the row in columns, not a number of pixels), so Edit mode and the saved page put it on the same column lines.
  function showShare(n, share) {
    showSize(n, shareWidth(n, share), 0);
    if (kindOf(n) !== "group") return;
    n.style.setProperty("width", "calc((100%) * " + share + " / " + SHARE_COLS + ")", "important");
    n.style.setProperty("--hl-span", String(share));
  }
  function shareKind(n) { var k = kindOf(n); return k === "group" || k === "bgroup"; }
  // When the groups flow in rows that wrap (on the normal page already, or once a group is resized in Edit mode), a group without a width of its own stretches to fill its row. So that the groups stay where the normal page has them, and only the group that is pulled changes, every group keeps the width it has on the normal page, measured in the layout the normal page has (normalFree). Such a width is not a change until a group is resized; then all of them are saved with it, so the page looks the same after Save.
  // On a page whose groups sit in the two-column layout, the widths are only kept when a group is resized (force), because a width of its own takes a group out of that layout (edit-mode-74).
  // snapped: the groups whose width only became a size because another group was resized (keepSnap); they are taken away again when that resize is undone with a double click.
  var gkeep = {}, normalFree = true, snapped = {};
  function keepGroups(force) {
    var lg = document.getElementById("layout-groups");
    if (!lg || (!normalFree && !force)) return;
    var todo = groups().filter(function (g) {
      var key = g.getAttribute("data-hl-size");
      return g.parentNode === lg && key && !gkeep[key] && !(key in sized) && !g.style.getPropertyValue("width") && g.offsetHeight > 0;
    });
    if (!todo.length) return;
    var off = !normalFree && lg.classList.contains("hl-free");
    if (off) lg.classList.remove("hl-free");
    var widths = todo.map(function (g) { return cssBox(g).width; });
    if (off) lg.classList.add("hl-free");
    todo.forEach(function (g, i) { showSize(g, widths[i], 0); gkeep[g.getAttribute("data-hl-size")] = true; });
  }
  // After a group is resized, every kept width becomes a size to save, as a whole share of the row (the saved form). The nearest share is taken; if that would move a group to another row, the shares are rounded down instead, so the rows stay as they are.
  function keepSnap() {
    var todo = [];
    Object.keys(gkeep).forEach(function (key) {
      var g = null;
      delete gkeep[key];
      groups().some(function (n) { if (n.getAttribute("data-hl-size") === key) { g = n; return true; } return false; });
      if (g && !(key in sized) && g.offsetHeight) { todo.push({ key: key, g: g, room: rowRoom(g), w: cssBox(g).width }); snapped[key] = true; }
    });
    function put(round) {
      todo.forEach(function (t) {
        var u = shareUnit(t.g), share = Math.max(u === SHARE_COLS ? SHARE_COL_MIN : SHARE_MIN, Math.min(u, round(t.w * u / t.room + (round === Math.floor ? 0.01 : 0))));
        showShare(t.g, share);
        sized[t.key] = { w: share * t.room / u };
      });
    }
    var tops = todo.map(function (t) { return Math.round(cssBox(t.g).top); });
    put(Math.round);
    if (todo.some(function (t, i) { return Math.abs(Math.round(cssBox(t.g).top) - tops[i]) > 2; })) put(Math.floor);
    rowFix();
  }
  // After a pull, the group takes exactly the width that will be saved, so what is seen is what a reload shows.
  function shareFix(n) {
    var cur = sized[n.getAttribute("data-hl-size")];
    if (!shareKind(n) || !cur || typeof cur.w !== "number") return;
    // A group of cards takes its width in columns exactly (not rounded to the pixel), so it starts and ends on the column lines of its tab.
    if (kindOf(n) === "group") showShare(n, shareOf(n, cur.w));
    else showSize(n, Math.round(shareOf(n, cur.w) * rowRoom(n) / 100), 0);
  }
  function sizesOut() {
    var out = {};
    Object.keys(sized).forEach(function (key) {
      var v = sized[key], el = null;
      if (v && typeof v === "object" && typeof v.w === "number" && (key.indexOf("group:") === 0 || key.indexOf("bgroup:") === 0)) {
        Array.prototype.some.call(document.querySelectorAll("[data-hl-size]"), function (n) { if (n.getAttribute("data-hl-size") === key) { el = n; return true; } return false; });
        if (el) { v = { w: shareOf(el, v.w), u: kindOf(el) === "group" ? "c" : "%" }; if (sized[key].h !== undefined) v.h = sized[key].h; }
      }
      out[key] = inLimits(key, v);
    });
    return out;
  }
  // Every size sent is a whole number inside the limits of the control panel, so a Save is never refused for a size the page itself made (a fraction, or a link box lower than 40).
  function inLimits(key, v) {
    if (!v || typeof v !== "object" || /^l?flow:/.test(key)) return v;
    var out = {}, link = key.indexOf("link:") === 0;
    Object.keys(v).forEach(function (d) {
      var x = v[d];
      if (typeof x === "number" && d === "w" && v.u !== "%" && v.u !== "c") x = Math.min(MAXW, Math.max(MINW, Math.round(x)));
      else if (typeof x === "number" && d === "h") x = Math.min(MAXH, Math.max(link ? LINK_BOX_MIN : MINH, Math.round(x)));
      out[d] = x;
    });
    return out;
  }
  function noteSize(n, w, h, startW, startH, shownW) {
    var key = n.getAttribute("data-hl-size"), cur = sized[key];
    if (cur === null || (cur && cur.reset)) cur = { w: null, h: null };
    cur = cur || {};
    if (w !== undefined) { if (Math.abs((w === null ? shownW : w) - startW) < 1 && cur.w === undefined) { /* no real change */ } else cur.w = w; }
    if (h !== undefined) { if (Math.abs(h - startH) < 1 && cur.h === undefined) { /* no real change */ } else cur.h = h; }
    if (cur.w === undefined && cur.h === undefined) delete sized[key]; else sized[key] = cur;
  }
  // A card with a width of its own in a list that wraps also needs the list saved as a row that wraps.
  function noteFlow(n) {
    var f = flowKey(n), cur = sized[n.getAttribute("data-hl-size")];
    if (f && cur && cur.w) sized[f.key] = { w: f.cols };
  }
  // The width the label shows is the width of the box on the page now, not the width that was asked for. "Full width" is said only when the item really fills the row or group it sits in.
  function shownW(n, w, k) {
    var real = Math.round(cssBox(n).width);
    if (w === null) {
      var p = n.parentNode, cs = window.getComputedStyle(p), avail = cssBox(p).width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      return real >= avail - 2 ? null : real;
    }
    return real;
  }
  function sizeText(w, h, k) {
    var ws = w === null ? "full width" : w + (k === "top" ? " px wide" : "");
    return k === "top" ? ws : ws + " × " + h;
  }
  function startResize(e, z) {
    var n = z.parentNode, side = z.getAttribute("data-hl-side"), r = cssBox(n), k = kindOf(n), fl = FLOOR[k] || FLOOR.card;
    // +1 grows with the pointer going right or down, -1 with it going left or up.
    var sx = side.indexOf("e") >= 0 ? 1 : side.indexOf("w") >= 0 ? -1 : 0, sy = side.indexOf("s") >= 0 ? 1 : side.indexOf("n") >= 0 ? -1 : 0;
    var flowed = sx !== 0 && flowOn(n);
    var room = 0, kk = kindOf(n);
    if (flowed && kk === "link") {
      // The room from the left edge of the item to the end of its row, so a pull that ends close to the end of the row fills that room instead of dropping the item below the others.
      var pn = n.parentNode, pcs = window.getComputedStyle(pn);
      room = Math.floor(cssBox(pn).right - (parseFloat(pcs.paddingRight) || 0) - r.left);
    }
    rz = { z: pageZoom(), room: room, extra: 0, el: n, id: e.pointerId, x: e.clientX, y: e.clientY, sw: r.width, sh: r.height, sx: sx, sy: sy, w: sx !== 0, h: sy !== 0 && k !== "top", on: false, ghost: null, fh: Math.max(fl[1], Math.ceil(naturalHeight(n))), fw: fl[0], nw: 0, nh: 0, put: null,
      flowed: flowed, nb: sx < 0 && k === "group" ? leftOf(n) : null };
    if (rz.nb) rz.nbw = cssBox(rz.nb).width;
    e.preventDefault();
  }
  // The group just left of a group in the same row. The left edge of a group moves as in a visual builder: the right edge stays and this group gives up (or takes back) the room.
  function leftOf(n) {
    var r = n.getBoundingClientRect(), best = null, bx = -Infinity;
    Array.prototype.forEach.call(n.parentNode.children, function (c) {
      if (c === n || kindOf(c) !== "group") return;
      var b = c.getBoundingClientRect();
      if (b.width > 0 && Math.abs(b.top - r.top) < 4 && b.right <= r.left + 2 && b.right > bx) { best = c; bx = b.right; }
    });
    return best;
  }
  // The label that follows the pointer stays inside the window, also at the right edge.
  function ghostAt(g, e) {
    var x = Math.max(4, Math.min(e.clientX + 14, window.innerWidth - g.offsetWidth - 8)), y = Math.min(e.clientY + 14, window.innerHeight - g.offsetHeight - 4);
    g.style.transform = "translate(" + x + "px," + Math.max(4, y) + "px)";
  }
  function moveResize(e) {
    if (!rz.on) {
      if (Math.abs(e.clientX - rz.x) + Math.abs(e.clientY - rz.y) < 4) return;
      rz.on = true;
      // The size is counted from the point where the pull really starts, so the item does not jump by the few pixels of the first move.
      rz.x = e.clientX;
      rz.y = e.clientY;
      if (rz.h) {
        pinRow(rz.el);
        // What the item shows above the height asked for (a margin of its card) is found once, so a move does not have to measure it again.
        var start = Math.ceil(rz.sh);
        rz.extra = Math.max(0, start - fitHeight(rz.el, start));
      }
      // Only a width needs the rows that wrap; a height pulled on a group leaves the layout of the page as it is.
      if (kindOf(rz.el) === "group" && rz.w) { keepGroups(true); if (window.hlFreeFlow) window.hlFreeFlow(true); }
      rz.ghost = el("div", "hl-ghost", "");
      document.body.appendChild(rz.ghost);
      document.documentElement.classList.add("hl-dragmode");
    }
    var k = kindOf(rz.el);
    if (rz.h) { rz.nh = Math.min(MAXH, Math.max(rz.fh, whole(rz.sh + rz.sy * (e.clientY - rz.y) / rz.z))) - rz.extra; showSize(rz.el, 0, rz.nh); }
    if (rz.w) {
      var asked = Math.min(MAXW, Math.max(rz.fw, whole(rz.sw + rz.sx * (e.clientX - rz.x) / rz.z)));
      if (rz.nb) {
        // The group on the left can give up room only down to its own smallest width.
        asked = Math.min(asked, whole(rz.sw + rz.nbw - (FLOOR.group || FLOOR.card)[0]));
        rz.nbn = rz.nbw - (asked - rz.sw);
        showSize(rz.nb, rz.nbn, 0);
      }
      // Close to the end of the row (a little short of it, or a little past it) the item fills the room that is left beside the others. Past that it takes the whole row and drops below them.
      if (rz.room > rz.fw && asked > rz.room - SNAP && asked <= rz.room + SNAP_OVER) asked = rz.room;
      rz.put = putWidth(rz.el, asked);
      rz.nw = rz.put.w;
      rowsSoon();
    }
    rz.ghost.textContent = sizeText(rz.w ? shownW(rz.el, rz.nw, k) : Math.round(cssBox(rz.el).width), visibleH(rz.el), k);
    ghostAt(rz.ghost, e);
  }
  function endResize() {
    var d = rz;
    rz = null;
    if (!d.on) return;
    d.ghost.remove();
    document.documentElement.classList.remove("hl-dragmode");
    // The height noted is that of the item's box (fitHeight takes away what the item shows above it), so it is compared with the box at the start: a pull that ends where it began is no change (run 33: a link pulled back to its own height was saved as 34 px).
    noteSize(d.el, d.w ? d.nw : undefined, d.h ? d.nh : undefined, d.sw, d.sh - (d.extra || 0), d.put ? d.put.shown : 0);
    if (d.w) shareFix(d.el);
    if (d.nb && d.nbn !== undefined) {
      // The two groups keep the share of the row they had together, so the saved shares add up to the same row and the right edge stays.
      var both = shareOf(d.nb, d.nbw) + shareOf(d.el, d.sw), mine = sized[d.el.getAttribute("data-hl-size")];
      var nbs = mine && typeof mine.w === "number" ? Math.max(SHARE_COL_MIN, both - shareOf(d.el, mine.w)) : null, nbw = nbs !== null ? shareWidth(d.nb, nbs) : d.nbn;
      if (nbs !== null) showShare(d.nb, nbs); else showSize(d.nb, Math.round(nbw), 0);
      noteSize(d.nb, nbs !== null ? nbw : Math.round(nbw), undefined, d.nbw, 0, nbw);
      delete snapped[d.nb.getAttribute("data-hl-size")];
    }
    noteFlow(d.el);
    if (kindOf(d.el) === "group" && d.el.getAttribute("data-hl-size") in sized) keepSnap();
    discard = 0;
    rowFix();
    refresh();
  }
  // A double click on a handle takes the size back to automatic. The saved size stays on the page until Save, so the element is marked and the saved rule steps aside.
  function resetSize(z) {
    var n = z.parentNode, key = n.getAttribute("data-hl-size");
    clearSize(n);
    // A size that was only pulled on this page, and not saved before, has nothing to take away: the item is back to what is saved and Save has nothing to write for it.
    var was = n.getBoundingClientRect();
    n.setAttribute("data-hl-reset", "1");
    var now = n.getBoundingClientRect();
    if (Math.abs(now.width - was.width) < 0.5 && Math.abs(now.height - was.height) < 0.5) {
      n.removeAttribute("data-hl-reset");
      delete sized[key];
      delete greset[key];
    } else { sized[key] = null; greset[key] = true; }
    delete snapped[key];
    unsnap();
    // A list of links that was turned into a row that wraps for this size goes back to its columns when no link in it has a width of its own any more.
    var list = n.parentNode;
    if (list && list.hasAttribute && list.hasAttribute("data-hl-flow") && !Array.prototype.some.call(list.children, function (c) { return c !== n && c.style && c.style.getPropertyValue("width"); })) {
      list.removeAttribute("data-hl-flow");
      list.style.removeProperty("--hl-n");
      list.style.removeProperty("--hl-m");
    }
    rowFix();
    discard = 0;
    refresh();
  }
  // When no group has a size of its own any more apart from the widths that keepSnap kept for the others, those widths are taken away too, so a resize undone with a double click leaves nothing to save and the page in its own layout.
  function unsnap() {
    var keys = Object.keys(snapped);
    if (!keys.length) return;
    var real = Object.keys(sized).some(function (k) { return (k.indexOf("group:") === 0) && !snapped[k] && sized[k] !== null; });
    if (real) return;
    keys.forEach(function (k) {
      groups().forEach(function (g) { if (g.getAttribute("data-hl-size") === k) clearSize(g); });
      delete sized[k];
    });
    snapped = {};
    if (window.hlFreeFlow) window.hlFreeFlow();
  }
  // A move or a resize made while a new tab is still being taken over would become part of its starting point and be lost, so it waits for that moment.
  function waiting() {
    if (!settling) return false;
    refusedAt = Date.now();
    say("The tab is still opening. Try again in a moment.");
    return true;
  }
  function onDown(e) {
    if (!mode || busy || drag || rz || (e.pointerType === "mouse" && e.button !== 0) || !e.target.closest) return;
    if (e.target.closest(".hl-cedit, .hl-gadd")) return;
    if (gridOwns(e.target)) return;
    if (e.target.closest(".hl-rz, .hl-ggrip, li.service, li.bookmark") && waiting()) return;
    var rzone = e.target.closest(".hl-rz");
    if (rzone) { startResize(e, rzone); return; }
    var item = null, kind = "", gg = e.target.closest(".hl-ggrip");
    if (gg) { item = gg.parentNode; kind = item.classList.contains("bookmark-group") ? "bgroup" : "group"; }
    else {
      var lk = e.target.closest("li.bookmark");
      if (lk && lk.getAttribute("data-hl-move") === "1" && e.pointerType !== "touch") { item = lk; kind = "link"; }
    }
    if (!item) return;
    drag = { el: item, kind: kind, id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false, ghost: null, raf: 0, over: true, home: { p: item.parentNode, n: item.nextSibling } };
    e.preventDefault();
  }
  function onMove(e) {
    if (rz && e.pointerId === rz.id) { moveResize(e); return; }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      drag.on = true;
      drag.el.classList.add("hl-dragging");
      drag.ghost = el("div", "hl-ghost", dragLabel(drag));
      document.body.appendChild(drag.ghost);
      document.documentElement.classList.add("hl-dragmode");
    }
    ghostAt(drag.ghost, e);
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    put(drag);
    if (!drag.raf) drag.raf = window.requestAnimationFrame(edgeScroll);
  }
  function put(d) {
    if (d.kind === "group") placeGroup(d, d.cx, d.cy);
    else if (d.kind === "bgroup") placeBGroup(d, d.cx, d.cy);
    else placeLink(d, d.cx, d.cy);
  }
  // Holding the pointer near the top or bottom edge keeps scrolling, even when the mouse is not moving.
  function edgeScroll() {
    if (!drag || !drag.on) return;
    drag.raf = 0;
    var step = drag.cy < 60 ? -12 : drag.cy > window.innerHeight - 60 ? 12 : 0, page = document.getElementById("inner_wrapper");
    if (step) {
      if (page && page.scrollHeight > page.clientHeight) page.scrollTop += step; else window.scrollBy(0, step);
      put(drag);
    }
    drag.raf = window.requestAnimationFrame(edgeScroll);
  }
  // Ends a drag. With `back` the item returns to the place it was taken from: that is what Escape does, and what letting go outside every place for it does.
  function endDrag(back) {
    var d = drag;
    drag = null;
    if (!d || !d.on) return;
    if (d.raf) window.cancelAnimationFrame(d.raf);
    if (back && d.home.p) d.home.p.insertBefore(d.el, d.home.n && d.home.n.parentNode === d.home.p ? d.home.n : null);
    d.el.classList.remove("hl-dragging");
    d.ghost.remove();
    document.documentElement.classList.remove("hl-dragmode");
    discard = 0;
    refresh();
  }
  function onUp(e) {
    if (rz && e.pointerId === rz.id) { endResize(); afterHold(); return; }
    if (!drag || e.pointerId !== drag.id) return;
    endDrag(drag.over === false);
    afterHold();
  }
  function afterHold() {
    if (!scanHeld) return;
    scanHeld = false;
    soon();
  }
  function keySize(e, z) {
    var side = z.getAttribute("data-hl-side"), n = z.parentNode, k = kindOf(n), fl = FLOOR[k] || FLOOR.card, r = cssBox(n);
    var dx = e.key === "ArrowRight" ? STEP : e.key === "ArrowLeft" ? -STEP : 0, dy = e.key === "ArrowDown" ? STEP : e.key === "ArrowUp" ? -STEP : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    var west = side.indexOf("w") >= 0, north = side.indexOf("n") >= 0;
    var useW = dx && (side.indexOf("e") >= 0 || west), useH = dy && (side.indexOf("s") >= 0 || north) && k !== "top";
    if (!useW && !useH) return;
    if (west) dx = -dx;
    if (north) dy = -dy;
    // A group of cards is as wide as a whole number of columns of its tab, so an arrow key on its side makes it one column wider or narrower (a step of 20 px was less than half a column and always rounded back).
    if (useW && k === "group") dx = (dx > 0 ? 1 : -1) * rowRoom(n) / SHARE_COLS;
    var flowed = useW && flowOn(n);
    var w = useW ? Math.min(MAXW, Math.max(fl[0], whole(r.width) + dx)) : undefined;
    var h = useH ? Math.min(MAXH, Math.max(Math.max(fl[1], Math.ceil(naturalHeight(n))), whole(r.height) + dy)) : undefined;
    // An arrow key that should make the item smaller, when it already is as small as its content allows, says so and changes nothing.
    if ((useH && dy < 0 && h > Math.ceil(r.height) + 1) || (useW && dx < 0 && w > Math.ceil(r.width) + 1)) { say("It is already as small as it can be and still show everything."); return; }
    var put = null;
    if (k === "group" && useW) { keepGroups(true); if (window.hlFreeFlow) window.hlFreeFlow(true); }
    var nb = west && useW && k === "group" ? leftOf(n) : null, nbw = nb ? cssBox(nb).width : 0, sw = r.width;
    if (nb) w = Math.min(w, whole(sw + nbw - FLOOR.group[0]));
    if (h) { pinRow(n); h = fitHeight(n, h); }
    if (w) {
      put = putWidth(n, w);
      if (nb) showSize(nb, nbw - (w - sw), 0);
      rowFix();
    }
    noteSize(n, put ? put.w : undefined, h, -1000, -1000, put ? put.shown : 0);
    if (put) shareFix(n);
    if (nb && put) {
      // As with the pointer: the group on the left gives up the room, and the two keep their share of the row together.
      var both = shareOf(nb, nbw) + shareOf(n, sw), mine = sized[n.getAttribute("data-hl-size")];
      var nbs2 = Math.max(SHARE_COL_MIN, both - shareOf(n, mine && typeof mine.w === "number" ? mine.w : w)), nw2 = shareWidth(nb, nbs2);
      showShare(nb, nbs2);
      noteSize(nb, nw2, undefined, nbw, 0, nw2);
      delete snapped[nb.getAttribute("data-hl-size")];
    }
    noteFlow(n);
    if (k === "group" && n.getAttribute("data-hl-size") in sized) keepSnap();
    discard = 0;
    refresh();
    say(sizeText(put ? shownW(n, put.w, k) : Math.round(cssBox(n).width), visibleH(n), k));
  }
  function onKey(e) {
    if (mode && drag && drag.on && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endDrag(true); afterHold(); return; }
    if (!mode || !e.target.closest) return;
    if (e.target.closest(".hl-rz, .hl-grip") && /^Arrow/.test(e.key) && waiting()) { e.preventDefault(); return; }
    var zone = e.target.closest(".hl-rz");
    if (zone) { keySize(e, zone); return; }
    if (gridArrow(e)) return;
    if (linkKey(e)) return;
    var gp = e.target.closest(".hl-ggrip");
    if (!gp || !gp.parentNode.classList.contains("services-group")) return;
    var up = e.key === "ArrowUp" || e.key === "ArrowLeft", down = e.key === "ArrowDown" || e.key === "ArrowRight";
    if (!up && !down) return;
    e.preventDefault();
    var item = gp.parentNode, sibs = groups().filter(function (g) { return g.parentNode === item.parentNode && g.getAttribute("data-hl-move") === "1"; });
    var to = sibs[sibs.indexOf(item) + (up ? -1 : 1)];
    if (!to) { say(up ? "It is already the first one." : "It is already the last one."); return; }
    item.parentNode.insertBefore(item, up ? to : to.nextSibling);
    gp.focus();
    discard = 0;
    refresh();
  }

  // Homepage serves a saved copy of the page until it is told the files changed. The page asks it to rebuild that copy and reloads once it has, or after about six seconds.
  function refreshHomepage(tries) {
    return fetch("/api/revalidate", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("revalidate");
      return fetch("/api/hash", { cache: "no-store" });
    }).then(function (r) { return r.json(); }).then(function (j) {
      try { if (j && j.hash) window.localStorage.setItem("hash", j.hash); } catch (e) {  }
    }).catch(function () {
      if (tries >= 2) return null;
      return new Promise(function (ok) { setTimeout(ok, 500); }).then(function () { return refreshHomepage(tries + 1); });
    });
  }
  function reloadOnFreshPage() {
    var gone = false;
    function go() { if (!gone) { gone = true; window.location.reload(); } }
    setTimeout(go, 6000);
    refreshHomepage(0).then(go, go);
  }
  function save() {
    if (!mode || !dirty || busy) return;
    busy = true;
    say("Saving...");
    draw();
    joinStart();
    var sent = read(), data = { tab: activeTab(), groups: sent };
    if (Object.keys(sized).length) data.sizes = sizesOut();
    if (gridChanged()) data.grids = gridOut();
    // Cards and links are separate files with their own panel changes. Only one of them can change on one tab, because the Links tab has no cards that move.
    // A link that was moved and resized is looked up by its new group, so the links go first.
    (linksChanged() ? saveLinks() : Promise.resolve()).then(function () {
      return cardsChanged() ? call("arrange", data) : null;
    }).then(function () {
      return lkSave();
    }).then(function () {
      joinEnd();
      say("Saved. The page reloads in a moment.");
      leaving = true;
      setTimeout(reloadOnFreshPage, 900);
    }).catch(function (err) {
      joinEnd();
      busy = false;
      say(err.message, true);
      draw();
    });
  }
  function cancel() {
    if (!mode || busy) return;
    if (dirty && !discard) {
      discard = setTimeout(function () { discard = 0; draw(); }, 4000);
      draw();
      return;
    }
    leaving = true;
    window.location.reload();
  }

@@include edit_cards.js@@
@@include edit_links.js@@
@@include edit_look.js@@
@@include edit_style.js@@
@@include edit_layout.js@@
@@include edit_grid.js@@
  function init() {
    buildBar();
    draw();
    rowsSoon();
    again();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    document.addEventListener("keydown", onKey);
    document.addEventListener("dblclick", function (e) { var z = mode && e.target.closest && e.target.closest(".hl-rz"); if (z && !busy) resetSize(z); });
    document.addEventListener("click", function (e) {
      if (mode && e.target.closest && e.target.closest("li.service, li.bookmark") && !e.target.closest(".hl-cedit, .hl-dl-head, .hl-shrink, .hl-gtool")) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    document.addEventListener("click", tabClick, true);
    document.addEventListener("dragstart", function (e) { if (mode) e.preventDefault(); }, true);
    window.addEventListener("beforeunload", function (e) { if (mode && dirty && !leaving) { e.preventDefault(); e.returnValue = ""; } });
    window.addEventListener("resize", function () { draw(); soon(); });
    // The button and the bar of Edit mode change themselves; that must not start another round.
    watch = new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var t = recs[i].target;
        if (!(t && t.closest && t.closest("#hl-editbtn, #hl-editbar"))) { soon(); return; }
      }
    });
    watch.observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) init(); else document.addEventListener("DOMContentLoaded", init);
})();
/* <<< homelab edit <<< */
