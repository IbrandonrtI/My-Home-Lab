  // Colors and charts in Edit mode. Every pencil window has a Color field (background and accent), and the four charts of the Stats tab can be moved and resized like cards. The colors are written to the control panel at once with the rest of the window; the order and the sizes of the charts are kept with Save.
  var COLORS = ["#e5484d", "#f76b15", "#f5d90a", "#30a46c", "#12a594", "#3e63dd", "#8e4ec6", "#d6409f"];
  var gseq = [], gseq0 = [], gnat = [], gmoved = false, gdrag = null;

  // Same rule as the control panel and as 01_groups.js: lower case, every run of other characters becomes one dash.
  function slug(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function colorOf(key) { return (info && info.colors && info.colors[key]) || ""; }

  // The Color field of a window. `value()` is "" for the theme's own look. `changes(key)` is what to send to the panel, or null when nothing changed: the key is the one the item has after the window's other changes (a renamed link has a new key; the panel carries the old color over by itself).
  function colorField(key) {
    var now = colorOf(key), val = now, w = el("div", "hl-fld hl-color"), row = el("div", "hl-clr-row"), chips = [];
    var pick = textInput("color", now || "#3e63dd", 0, "Pick a color"), none = button("Default", "hl-chip"), prev = el("span", "hl-clr-prev");
    pick.className = "hl-clr-pick";
    function paint() {
      none.setAttribute("aria-pressed", String(!val));
      chips.forEach(function (c) { c.b.setAttribute("aria-pressed", String(c.hex === val)); });
      prev.style.setProperty("--c", val || "transparent");
      prev.classList.toggle("hl-none", !val);
    }
    function set(v) { val = v; if (v) pick.value = v; paint(); }
    none.addEventListener("click", function () { set(""); });
    pick.addEventListener("input", function () { set(pick.value.toLowerCase()); });
    kids(row, [prev, none]);
    COLORS.forEach(function (hex) {
      var b = el("button", "hl-clr-sw");
      b.type = "button";
      b.title = hex;
      b.setAttribute("aria-label", "Color " + hex);
      b.style.setProperty("--c", hex);
      b.addEventListener("click", function () { set(hex); });
      chips.push({ b: b, hex: hex });
      row.appendChild(b);
    });
    row.appendChild(pick);
    kids(w, [el("span", "hl-fld-l", "Color"), row, el("span", "hl-fld-h", "Tints the background and sets the accent. Default keeps the look of the theme.")]);
    paint();
    return {
      el: w, key: key, value: function () { return val; }, now: now,
      changes: function (newKey) { return val === now ? null : (function (o) { o[newKey || key] = val || null; return o; })({}); }
    };
  }

  // ---- Charts ----
  var PENCIL_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
  function gcards() { return Array.prototype.slice.call(document.querySelectorAll("#hl-graphs [data-hl-graph]")); }
  function gid(c) { return c.getAttribute("data-hl-graph"); }
  function gcard(id) { return document.querySelector('#hl-graphs [data-hl-graph="' + id + '"]'); }
  function gtitle(c) { var b = c.querySelector(".hl-dk-head b"); return b ? b.textContent.trim() : "chart"; }
  // The order the charts have on the page now: the saved places (CSS order) first, then the order they are drawn in.
  function graphStart() {
    var list = gcards().map(function (c, i) { return { id: gid(c), o: parseInt(window.getComputedStyle(c).order, 10) || 0, i: i }; });
    list.sort(function (a, b) { return a.o - b.o || a.i - b.i; });
    gseq0 = list.map(function (x) { return x.id; });
    // The order the charts are drawn in is the natural one: with it no place needs to be kept.
    gnat = gcards().map(gid);
    gseq = gseq0.slice();
    gmoved = false;
  }
  function graphApply() {
    if (!gmoved) return;
    gseq.forEach(function (id, i) { var c = gcard(id); if (c) c.style.setProperty("order", String(i + 1), "important"); });
  }
  // The places go into the sizes that Save sends. A chart that is back where it was has no place of its own to send.
  function graphNote() {
    var live = gseq.filter(function (id) { return gcard(id); }), nat = gnat.filter(function (id) { return gcard(id); });
    var same = gseq.join() === gseq0.join(), natural = live.join() === nat.join(), was = gseq0.filter(function (id) { return gcard(id); }).join() !== nat.join();
    gseq.forEach(function (id, i) {
      var key = "graph:" + id, cur = sized[key];
      if (cur === null || (cur && cur.reset)) cur = same ? cur : { w: null, h: null };
      if (natural && was) {
        // Back in the drawn order after a saved order: the saved places are taken away.
        cur = cur || {};
        cur.o = null;
        sized[key] = cur;
        return;
      }
      if (same || natural) {
        if (cur && typeof cur === "object" && "o" in cur) { delete cur.o; if (cur.w === undefined && cur.h === undefined) delete sized[key]; }
        return;
      }
      cur = cur || {};
      cur.o = i + 1;
      sized[key] = cur;
    });
  }
  function placeGraph(d, x, y) {
    var others = gseq.filter(function (id) { return id !== d.id && gcard(id); }), ref = null;
    for (var i = 0; i < others.length; i++) {
      if (isBefore(gcard(others[i]).getBoundingClientRect(), x, y, true)) { ref = others[i]; break; }
    }
    var next = others.slice();
    next.splice(ref ? next.indexOf(ref) : next.length, 0, d.id);
    if (next.join() === gseq.join()) return;
    gseq = next;
    gmoved = true;
    graphApply();
  }
  function graphDown(e, grip) {
    if (gdrag || waiting()) return;
    var c = grip.parentNode;
    gdrag = { el: c, id: gid(c), pid: e.pointerId, x: e.clientX, y: e.clientY, on: false, ghost: null };
    e.preventDefault();
  }
  function graphMove(e) {
    if (!gdrag.on) {
      if (Math.abs(e.clientX - gdrag.x) + Math.abs(e.clientY - gdrag.y) < 6) return;
      gdrag.on = true;
      gdrag.el.classList.add("hl-dragging");
      gdrag.ghost = el("div", "hl-ghost", gtitle(gdrag.el));
      document.body.appendChild(gdrag.ghost);
      document.documentElement.classList.add("hl-dragmode");
    }
    ghostAt(gdrag.ghost, e);
    placeGraph(gdrag, e.clientX, e.clientY);
  }
  function graphUp() {
    var d = gdrag;
    gdrag = null;
    if (!d || !d.on) return;
    d.el.classList.remove("hl-dragging");
    d.ghost.remove();
    document.documentElement.classList.remove("hl-dragmode");
    graphNote();
    discard = 0;
    refresh();
  }
  // Keyboard: the arrow keys on the handle of a chart move it one place.
  function styleKey(e) {
    var gp = e.target.closest(".hl-xgrip");
    if (!gp) return false;
    var up = e.key === "ArrowUp" || e.key === "ArrowLeft", down = e.key === "ArrowDown" || e.key === "ArrowRight";
    if (!up && !down) return true;
    e.preventDefault();
    var id = gid(gp.parentNode), seq = gseq.filter(function (x) { return gcard(x); }), at = seq.indexOf(id), to = seq[at + (up ? -1 : 1)];
    if (!to) { say(up ? "It is already the first one." : "It is already the last one."); return true; }
    var next = gseq.slice();
    next.splice(next.indexOf(id), 1);
    next.splice(next.indexOf(to) + (up ? 0 : 1), 0, id);
    gseq = next;
    gmoved = true;
    graphApply();
    graphNote();
    gp.focus();
    discard = 0;
    refresh();
    return true;
  }
  function editGraph(id) {
    if (!mode || busy || unsaved()) return;
    var c = gcard(id);
    if (!c) return;
    var title = gtitle(c), d = dialog("Edit " + title), cl = colorField("graph:" + id), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    save.addEventListener("click", function () {
      var ch = cl.changes();
      if (!ch) { d.close(); return; }
      applyChange({ colors: ch, same: true }, "card", "Color saved. Undo is in the control panel.", err, [save, cancel]);
    });
    kids(d.box, [el("p", "hl-note", "Drag the handle at the top of the chart to move it, and its edges and corners to resize it."), cl.el, err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, save])]);
    enterSaves(d.box, save);
    save.focus();
  }
  // The handle, the pencil and the resize zones of every chart. A chart is drawn again when new data arrives, so what was moved or sized and is not saved yet is put back on the new one.
  function graphDecorate() {
    var cards = gcards(), kept = gridKept();
    cards.forEach(function (c) {
      // A chart that the grid editor has taken over has its own handle and pencil, and no resize zones of the classic editor.
      if (c.parentNode && gridHas(c.parentNode)) return;
      var id = gid(c), key = "graph:" + id, title = gtitle(c), cur = sized[key];
      if (gseq.indexOf(id) < 0) gseq.push(id);
      var gr = c.querySelector(":scope > .hl-xgrip");
      if (!gr) {
        gr = el("span", "hl-grip hl-xgrip");
        gr.setAttribute("role", "button");
        gr.tabIndex = 0;
        gr.title = "Drag to move";
        c.appendChild(gr);
      }
      gr.setAttribute("aria-label", "Move " + title + ". Drag it, or press an arrow key.");
      var pen = c.querySelector(":scope > .hl-xedit");
      if (!pen) {
        pen = el("button", "hl-cedit hl-xedit");
        pen.type = "button";
        pen.innerHTML = PENCIL_SVG;
        pen.addEventListener("click", function () { editGraph(gid(pen.parentNode)); });
        c.appendChild(pen);
      }
      pen.title = "Edit " + title;
      pen.setAttribute("aria-label", "Edit " + title);
      if (kept.indexOf(c) >= 0) {
        // The grid editor holds the charts: with the classic editor chosen they keep their pencil only.
        gr.remove();
        sizable(c, "", "", false);
        return;
      }
      sizable(c, key, "Resize " + title, true);
      // The charts are drawn again when new readings arrive. A card that is being pulled at that moment is a new element, and it takes over the size that is held.
      if (rz && rz.on && rz.el !== c && !rz.el.isConnected && rz.el.getAttribute("data-hl-size") === key) {
        rz.el = c;
        if (rz.h && rz.nh) showSize(c, 0, rz.nh);
        if (rz.w && rz.nw) showSize(c, rz.nw, 0);
      }
      if (cur === null || (cur && cur.reset)) { if (!c.hasAttribute("data-hl-reset")) { clearSize(c); c.setAttribute("data-hl-reset", "1"); } }
      else if (cur) {
        if (cur.w && !c.style.getPropertyValue("width")) showSize(c, cur.w, 0);
        if (cur.h && !c.style.getPropertyValue("min-height")) showSize(c, 0, cur.h);
      }
    });
    graphApply();
  }
