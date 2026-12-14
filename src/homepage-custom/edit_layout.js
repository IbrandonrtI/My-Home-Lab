  // What the control panel's Layout and Cards screens used to do, in Edit mode: the tabs and where each group sits (Layout in the bar), a window for every group of cards (name, icon, color, remove), the group a card is in, and putting HomeLab's cards back. Like the other windows, each change is written at once as a step of its own that Undo in the control panel takes back, and the page reloads and opens Edit mode again.
  var layBtn = null, PANEL_GROUPS = ["Customize", "Terminal"];

  function tabsOf() { return (info && info.layout) || []; }
  function layoutGroup(name) {
    var t = tabsOf();
    for (var i = 0; i < t.length; i++) for (var j = 0; j < t[i].groups.length; j++) if (t[i].groups[j].name === name) return t[i].groups[j];
    return null;
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  // Only a tab of links puts groups side by side, so only there is "Groups in a row" offered.
  function takesRows(t) {
    return t.groups.some(function (g) { return /bookmarks/.test(g.kind); }) && t.groups.every(function (g) { return /bookmarks/.test(g.kind) || PANEL_GROUPS.indexOf(g.name) >= 0; });
  }

  // The group a card goes in: one of the open groups, or a new group on a tab. Used by the card window and by Add card.
  function groupPicker(current) {
    var sel = el("select"), gnew = textInput("text", "", 40, "New group name"), tsel = el("select"), w = el("div", "hl-fld");
    sel.setAttribute("aria-label", "Group");
    ((info && info.services) || []).forEach(function (g) { if (!g.locked) sel.appendChild(new Option(g.group, g.group)); });
    sel.appendChild(new Option("A new group...", "__new"));
    sel.value = current;
    if (sel.value !== current) sel.value = "__new";
    gnew.placeholder = "Name of the new group";
    tsel.setAttribute("aria-label", "Tab for the new group");
    tabsOf().forEach(function (t) { tsel.appendChild(new Option("On the tab: " + t.name, t.name)); });
    if (tabsOf().some(function (t) { return t.name === activeTab(); })) tsel.value = activeTab();
    function show() { var nw = sel.value === "__new"; gnew.hidden = tsel.hidden = !nw; }
    sel.addEventListener("change", function () { show(); if (sel.value === "__new") gnew.focus(); });
    show();
    kids(w, [el("span", "hl-fld-l", "Group"), sel, gnew, tsel]);
    return {
      el: w, isNew: function () { return sel.value === "__new"; }, tab: function () { return tsel.value; },
      value: function () { return sel.value === "__new" ? gnew.value.trim() : sel.value; },
      problem: function () { return sel.value === "__new" && !gnew.value.trim() ? "Type a name for the new group." : ""; }
    };
  }

  // A small icon box for a row of the Layout window: the picture, the text and Choose.
  function miniIcon(value, label) {
    var inp = textInput("text", value, 0, label), prev = el("span", "hl-ico-prev"), pane = el("div", "hl-pick"), row = el("div", "hl-row"), w = el("div", "hl-mini");
    inp.placeholder = "mdi-home or plex.svg";
    function redraw() { prev.textContent = ""; prev.appendChild(iconEl(inp.value)); }
    inp.addEventListener("input", redraw);
    redraw();
    pane.hidden = true;
    // An icon chosen from the list counts as typed, so the row that owns the box hears about it.
    function chosen() { redraw(); inp.dispatchEvent(new Event("input", { bubbles: true })); }
    var pick = button("Choose...", "", function () { pane.hidden = !pane.hidden; if (!pane.hidden) openPicker(pane, inp, chosen); });
    kids(row, [prev, inp, pick]);
    kids(w, [row, pane]);
    return { input: inp, el: w };
  }

  // ---- Layout window: tabs, groups, their icons, shapes and columns ----
  function editLayout() {
    if (!mode || busy || unsaved() || !tabsOf().length) return;
    var T = clone(tabsOf()), start = JSON.stringify(T), d = dialog("Tabs and groups"), body = el("div", "hl-lay"), err = el("div", "hl-err"), newTab = textInput("text", "", 24, "Name of the new tab");
    d.box.classList.add("hl-wide");
    err.setAttribute("role", "alert");
    var save = button("Save the layout", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), back = button("Put HomeLab's Cards Back", "", function () { d.close(); restoreHl(); });
    function names() { return T.map(function (t) { return t.name; }); }
    function moveGroup(ti, gi, to) {
      var g = T[ti].groups.splice(gi, 1)[0], dest = T.filter(function (t) { return t.name === to; })[0];
      if (dest) dest.groups.push(g);
      draw();
    }
    function groupRow(t, ti, g, gi) {
      var row = el("div", "hl-lrow"), up = button("Up", "hl-sm"), down = button("Down", "hl-sm"), sel = el("select"), style = el("select"), cols = textInput("number", g.columns, 0, "Columns of " + g.name);
      up.setAttribute("aria-label", "Move " + g.name + " up");
      down.setAttribute("aria-label", "Move " + g.name + " down");
      var locked = isPinned("group:" + g.name);
      up.disabled = locked || gi === 0;
      down.disabled = locked || gi === t.groups.length - 1;
      if (locked) { up.title = down.title = "This group is locked in place. Unlock it in its settings on the page."; }
      up.addEventListener("click", function () { var a = t.groups; a.splice(gi - 1, 0, a.splice(gi, 1)[0]); draw(); });
      down.addEventListener("click", function () { var a = t.groups; a.splice(gi + 1, 0, a.splice(gi, 1)[0]); draw(); });
      sel.setAttribute("aria-label", "Move " + g.name + " to a tab");
      names().forEach(function (n) { sel.appendChild(new Option("Tab: " + n, n)); });
      sel.value = t.name;
      sel.disabled = locked;
      sel.addEventListener("change", function () { if (sel.value !== t.name) moveGroup(ti, gi, sel.value); });
      style.setAttribute("aria-label", "Shape of " + g.name);
      style.appendChild(new Option("Cards in a list", ""));
      style.appendChild(new Option("Cards in a row", "row"));
      style.value = g.style === "row" ? "row" : "";
      style.addEventListener("change", function () { g.style = style.value; });
      cols.min = 1;
      cols.max = 8;
      cols.placeholder = "Columns";
      cols.title = "How many columns (empty = automatic)";
      cols.addEventListener("input", function () {
        var v = cols.value.trim(), n = parseInt(v, 10);
        if (v !== "" && (isNaN(n) || n > 8 || n < 1)) {
          n = isNaN(n) || n < 1 ? 1 : 8;
          cols.value = String(n);
          v = String(n);
          err.textContent = "A group has from 1 to 8 columns. " + g.name + " is set to " + n + ".";
        } else err.textContent = "";
        g.columns = v;
      });
      var ic = miniIcon(g.icon, "Icon of " + g.name);
      ic.input.addEventListener("input", function () { g.icon = ic.input.value.trim(); });
      kids(row, [el("span", "hl-lname", g.name), locked ? el("span", "hl-badge", "locked") : null, g.automatic ? el("span", "hl-badge", "automatic") : null, up, down, sel, style, cols, ic.el]);
      return row;
    }
    function tabBox(t, ti) {
      var box = el("section", "hl-ltab"), head = el("div", "hl-lhead"), nm = textInput("text", t.name, 24, "Name of the tab " + t.name);
      nm.addEventListener("change", function () {
        var v = nm.value.trim();
        if (!v || names().some(function (n, i) { return i !== ti && n === v; })) { nm.value = t.name; err.textContent = v ? "There is already a tab called '" + v + "'." : "A tab needs a name."; return; }
        err.textContent = "";
        t.name = v;
        draw();
      });
      var left = button("Left", "hl-sm"), right = button("Right", "hl-sm");
      left.setAttribute("aria-label", "Move the tab " + t.name + " to the left");
      right.setAttribute("aria-label", "Move the tab " + t.name + " to the right");
      left.disabled = ti === 0;
      right.disabled = ti === T.length - 1;
      left.addEventListener("click", function () { T.splice(ti - 1, 0, T.splice(ti, 1)[0]); draw(); });
      right.addEventListener("click", function () { T.splice(ti + 1, 0, T.splice(ti, 1)[0]); draw(); });
      kids(head, [nm, left, right]);
      box.appendChild(head);
      if (takesRows(t)) {
        var per = el("select"), wrap = el("div", "hl-lper");
        per.setAttribute("aria-label", "Groups in a row on " + t.name);
        per.appendChild(new Option("Standard (2)", ""));
        [1, 2, 3, 4].forEach(function (n) { per.appendChild(new Option(String(n), String(n))); });
        per.value = t.perRow ? String(t.perRow) : "";
        per.addEventListener("change", function () { t.perRow = per.value; });
        kids(wrap, [el("span", "", "Groups in a row"), per]);
        box.appendChild(wrap);
      }
      t.groups.forEach(function (g, gi) { box.appendChild(groupRow(t, ti, g, gi)); });
      if (!t.groups.length) box.appendChild(el("p", "hl-note", "Empty. A tab with no group is not kept."));
      return box;
    }
    function draw() {
      var top = d.box.scrollTop;
      body.textContent = "";
      T.forEach(function (t, ti) { body.appendChild(tabBox(t, ti)); });
      d.box.scrollTop = top;
    }
    var addTab = button("Add a tab", "", function () {
      var v = newTab.value.trim();
      if (!v) { err.textContent = "Type a name for the tab."; newTab.focus(); return; }
      if (names().indexOf(v) >= 0) { err.textContent = "There is already a tab called '" + v + "'."; return; }
      err.textContent = "";
      T.push({ name: v, rowsOk: false, perRow: "", groups: [] });
      newTab.value = "";
      draw();
    });
    save.addEventListener("click", function () {
      if (JSON.stringify(T) === start) { d.close(); return; }
      var tabs = T.filter(function (t) { return t.groups.length; }).map(function (t) {
        return { name: t.name, perRow: takesRows(t) ? t.perRow : "", groups: t.groups.map(function (g) { return { name: g.name, icon: g.icon || "", style: g.style || "", columns: g.columns === "" || g.columns === undefined ? "" : g.columns }; }) };
      });
      applyChange({ more: [{ op: "layout", data: { tabs: tabs } }], same: true }, "card", "Layout saved. Undo is in the control panel.", err, [save, cancel, back, addTab]);
    });
    kids(d.box, [el("p", "hl-note", "Each box is a tab of the dashboard. Move a group to another tab, change the order with Up and Down, and choose how its cards are laid out. Drag cards and groups on the page itself to place them more precisely. The page changes when you save the layout."),
      kids(el("div", "hl-lnew"), [newTab, addTab]), body, err,
      kids(el("div", "hl-actions"), [back, el("span", "hl-grow"), cancel, save])]);
    draw();
    enterSaves(d.box, save);
  }

  // Cards that HomeLab ships, hidden or changed, return to their own name, icon and group.
  function restoreHl() {
    if (!mode || busy || unsaved()) return;
    var d = dialog("Put HomeLab's cards back?"), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var no = button("Cancel", "", function () { d.close(); }), yes = button("Put Them Back", "hl-main", function () {
      applyChange({ more: [{ op: "hlrestore", data: {} }], same: true }, "card", "HomeLab's cards are back. Undo is in the control panel.", err, [yes, no]);
    });
    kids(d.box, [el("p", "hl-note", "HomeLab's own cards return to their name, icon and group, and hidden ones show again, the cards of its apps (Speedtest, Immich and the others) included. A card of an app that comes back has no key in it yet: add it with the pencil, or use Undo in the control panel to take the hiding back with its key. Cards you added are kept. Undo takes this whole step back."), err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), no, yes])]);
    yes.focus();
  }

  // ---- A group of cards: name, icon, color, and removing it ----
  function editCardGroup(group) {
    if (!mode || busy || unsaved()) return;
    var gi = groupInfo(group);
    if (!gi || gi.locked) return;
    var lg = layoutGroup(group), d = dialog("Edit the group " + group), err = el("div", "hl-err"), fixed = !!gi.automatic;
    err.setAttribute("role", "alert");
    var nm = textInput("text", group, 40, "Group name"), ic = iconField(lg ? lg.icon : ""), cl = colorField("group:" + group), pf = pinField("group:" + group);
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = fixed ? null : button("Remove the group", "hl-bad");
    var ctl = [save, cancel, rm], actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    kids(d.box, [fixed ? el("p", "hl-note", "HomeLab fills in this group, so it keeps its name and its cards. Its icon and color can be changed.") : field("Group name", nm), ic.el, cl.el, pf.el, err]);
    save.addEventListener("click", function () {
      var n = fixed ? group : nm.value.trim();
      if (!n) { err.textContent = "Type a name for the group."; nm.focus(); return; }
      setPinned("group:" + group, false);
      setPinned("group:" + n, pf.box.checked);
      var more = [], icon = ic.input.value.trim();
      if (lg && icon !== (lg.icon || "")) {
        var tabs = clone(tabsOf());
        tabs.forEach(function (t) { t.groups.forEach(function (g) { if (g.name === group) g.icon = icon; }); });
        more.push({ op: "layout", data: { tabs: tabs } });
      }
      if (n !== group) more.push({ op: "group", data: { group: { op: "rename", group: group, to: n } } });
      var colors = cl.changes("group:" + n);
      if (!more.length && !colors) { d.close(); refresh(); return; }
      applyChange({ more: more, colors: colors, same: true }, "card", n !== group ? "Group renamed. Undo is in the control panel." : "Group saved. Undo is in the control panel.", err, ctl);
    });
    if (rm) {
      var count = gi.cards.length;
      var yes = button("Remove the group", "hl-bad", function () {
        applyChange({ more: [{ op: "group", data: { group: { op: "remove", group: group } } }], same: true }, "card", "Group removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
      }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
      kids(ask, [el("p", "", "Remove the whole group " + group + " and its " + count + " card" + (count === 1 ? "" : "s") + "? Undo in the control panel brings them back."), kids(el("div", "hl-actions"), [no, yes])]);
      rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    }
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [actions, ask]);
    enterSaves(d.box, save);
    if (!fixed) { nm.focus(); nm.select(); } else save.focus();
  }

  // The Layout button of the bar and the Edit group button of every open group of cards.
  function layBar() {
    layBtn = el("button", "hl-eb", "Layout");
    layBtn.type = "button";
    layBtn.title = "Tabs, the tab of each group, icons, shapes and columns";
    layBtn.hidden = true;
    layBtn.addEventListener("click", editLayout);
    bar.insertBefore(layBtn, parts.save);
  }
  function layDraw() { if (layBtn) layBtn.hidden = !(mode && info && tabsOf().length); }
  function groupEditButton(g, group, can) {
    var b = g.querySelector(":scope > .hl-gedit-c"), a = g.querySelector(":scope > .hl-gsame") || g.querySelector(":scope > .hl-gadd");
    if (can && !b) {
      b = el("button", "hl-gbtn hl-gedit-c", "Edit group");
      b.type = "button";
      b.addEventListener("click", function () { editCardGroup(b.getAttribute("data-group")); });
      g.appendChild(b);
    }
    if (!can && b) { b.remove(); return; }
    if (!b) return;
    b.setAttribute("data-group", group);
    b.setAttribute("aria-label", "Edit the group " + group);
    if (a) b.style.right = (parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8) + "px";
  }
