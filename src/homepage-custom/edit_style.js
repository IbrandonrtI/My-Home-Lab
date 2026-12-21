  // Colors and charts in Edit mode. Every pencil window has a Color field (background and accent), written to the control panel at once with the rest of the window. The four charts of the Stats tab are arranged by the grid editor (edit_grid.js).
  var COLORS = ["#e5484d", "#f76b15", "#f5d90a", "#30a46c", "#12a594", "#3e63dd", "#8e4ec6", "#d6409f"];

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
    kids(d.box, [el("p", "hl-note", "To move or resize the chart, drag the handle at its top or pull its edges and corners."), cl.el, err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, save])]);
    enterSaves(d.box, save);
    save.focus();
  }
  // The pencil of every chart that the grid editor does not hold (the grid gives the charts it holds their handle, pencil and tools itself, see gridChartTools).
  function graphDecorate() {
    gcards().forEach(function (c) {
      if (c.parentNode && gridHas(c.parentNode)) return;
      var title = gtitle(c), pen = c.querySelector(":scope > .hl-xedit");
      if (!pen) {
        pen = el("button", "hl-cedit hl-xedit");
        pen.type = "button";
        pen.innerHTML = PENCIL_SVG;
        pen.addEventListener("click", function () { editGraph(gid(pen.parentNode)); });
        c.appendChild(pen);
      }
      pen.title = "Edit " + title;
      pen.setAttribute("aria-label", "Edit " + title);
    });
  }
