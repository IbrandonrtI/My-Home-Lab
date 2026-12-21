  // Links in Edit mode (the bookmarks of the Links tab). A pencil on every link changes or removes it, every group has Add link and Edit group, and the bar has Add group. Like card changes, each one is written to the control panel at once as a step of its own, and the page reloads and opens Edit mode again.
  var HINT_LINKS = "Drag links or pull their edges. Save keeps it.", addGroupBtn = null, startLinks = "";

  function bgroups() { return Array.prototype.slice.call(document.querySelectorAll(".bookmark-group")).filter(function (g) { return g.getClientRects().length > 0; }); }
  function bname(g) {
    var h = g.querySelector(".bookmark-group-name");
    return h ? h.textContent.replace(/\s*·\s*\d+$/, "").trim() : "";
  }
  function bmarks(g) { return Array.prototype.slice.call(g.querySelectorAll(".bookmark")); }
  function bmName(li) {
    var n = li.querySelector(".bookmark-name");
    return n ? n.textContent.trim() : "";
  }
  function linkGroup(name) {
    var list = (info && info.links) || [];
    for (var i = 0; i < list.length; i++) if (list[i].group === name) return list[i];
    return null;
  }
  function linkInfo(group, name) {
    var g = linkGroup(group);
    if (!g) return null;
    for (var i = 0; i < g.links.length; i++) if (g.links[i].name === name) return g.links[i];
    return null;
  }
  function linkByName(name) {
    var list = (info && info.links) || [];
    for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].links.length; j++) if (list[i].links[j].name === name) return list[i].links[j];
    return null;
  }
  function listOfLinks(g) { return g.querySelector("ul"); }
  // The links as the page shows them now, group by group, and as they were when Edit mode started. A move is the difference.
  function linkState() {
    return bgroups().filter(function (g) { return !!linkGroup(bname(g)); }).map(function (g) { return { name: bname(g), links: bmarks(g).map(bmName) }; });
  }
  function linkStart() { startLinks = JSON.stringify(linkState()); }
  function linksChanged() { return !!info && !!info.links && JSON.stringify(linkState()) !== startLinks; }
  // The whole list in order, as the panel's links save takes it. A group that has no links left is not sent, and the panel does not keep it.
  function saveLinks() {
    var groups = linkState().filter(function (g) { return g.links.length; }).map(function (g) {
      return { name: g.name, was: g.name, links: g.links.map(function (n) {
        var c = linkByName(n) || {};
        return { name: n, href: c.href || "", icon: c.icon || "", abbr: c.abbr || "", description: c.description || "", was: n };
      }) };
    });
    return call("link", { link: { op: "save", version: info.linksVersion || "", groups: groups } });
  }
  function dragLabel(d) {
    return d.kind === "group" ? gname(d.el) : d.kind === "bgroup" ? bname(d.el) : bmName(d.el);
  }
  // Drops a link into the group under the pointer, before the link the pointer is above.
  function placeLink(d, x, y) {
    var under = document.elementsFromPoint(x, y), g = null;
    for (var i = 0; i < under.length && !g; i++) {
      var c = under[i].closest && under[i].closest(".bookmark-group");
      if (c && c.getAttribute("data-hl-drop") === "1" && listOfLinks(c)) g = c;
    }
    // A pointer just below a group, in its column, means the end of that group (the group grows by one row as the link lands, so the last place can be out of reach otherwise).
    if (!g) {
      bgroups().forEach(function (c) {
        var r = c.getBoundingClientRect();
        if (!g && c.getAttribute("data-hl-drop") === "1" && listOfLinks(c) && x >= r.left && x <= r.right && y > r.bottom && y <= r.bottom + 60) g = c;
      });
    }
    d.over = !!g;
    if (!g) { putHome(d); return; }
    var ul = listOfLinks(g), all = bmarks(g), others = all.filter(function (c) { return c !== d.el; }), ref = null, side = sideBySide(ul, all.map(function (n) { return n.querySelector(":scope > a") || n; }));
    for (var j = 0; j < others.length; j++) {
      if (isBefore((others[j].querySelector(":scope > a") || others[j]).getBoundingClientRect(), x, y, side, !!(others[j].compareDocumentPosition(d.el) & Node.DOCUMENT_POSITION_FOLLOWING))) { ref = others[j]; break; }
    }
    var at = all.indexOf(d.el);
    if (at >= 0 && (all[at + 1] || null) === ref) return;
    ul.insertBefore(d.el, ref);
  }
  function placeBGroup(d, x, y) {
    var box = d.el.parentNode, mv = bgroups().filter(function (g) { return g.parentNode === box && g.getAttribute("data-hl-move") === "1"; });
    d.over = inside(box, x, y);
    if (!d.over) { putHome(d); return; }
    var others = mv.filter(function (g) { return g !== d.el; }), ref = null;
    for (var i = 0; i < others.length; i++) {
      if (isBefore(others[i].getBoundingClientRect(), x, y, true)) { ref = others[i]; break; }
    }
    var at = mv.indexOf(d.el);
    if (at >= 0 && (mv[at + 1] || null) === ref) return;
    box.insertBefore(d.el, ref || (others.length ? others[others.length - 1].nextSibling : null));
  }
  // Keyboard: the arrow keys on a group handle move the group. Shift with the up or down arrow on the pencil of a link moves the link, and past the end of a group into the next or the one before.
  function linkKey(e) {
    var gp = e.target.closest(".hl-ggrip"), pen = e.target.closest(".hl-bedit");
    var up = e.key === "ArrowUp" || (!pen && e.key === "ArrowLeft"), down = e.key === "ArrowDown" || (!pen && e.key === "ArrowRight");
    if (gp && gp.parentNode.classList.contains("bookmark-group")) {
      if (!up && !down) return true;
      e.preventDefault();
      var item = gp.parentNode, sibs = bgroups().filter(function (g) { return g.parentNode === item.parentNode && g.getAttribute("data-hl-move") === "1"; }), to = sibs[sibs.indexOf(item) + (up ? -1 : 1)];
      if (!to) { say(up ? "It is already the first one." : "It is already the last one."); return true; }
      item.parentNode.insertBefore(item, up ? to : to.nextSibling);
      gp.focus();
      discard = 0;
      refresh();
      return true;
    }
    if (pen && e.shiftKey && (up || down)) {
      e.preventDefault();
      var li = pen.parentNode, g = li.closest(".bookmark-group"), list = bmarks(g), i = list.indexOf(li), ul = listOfLinks(g);
      if (up && i > 0) ul.insertBefore(li, list[i - 1]);
      else if (down && i < list.length - 1) ul.insertBefore(li, list[i + 1].nextSibling);
      else {
        var gs = bgroups().filter(function (x) { return x.getAttribute("data-hl-drop") === "1"; }), near = gs[gs.indexOf(g) + (up ? -1 : 1)];
        if (!near) return true;
        if (up) listOfLinks(near).appendChild(li); else listOfLinks(near).insertBefore(li, listOfLinks(near).firstChild);
      }
      li.querySelector(".hl-bedit").focus();
      discard = 0;
      refresh();
      return true;
    }
    return false;
  }
  // The text of the bar: the cards and links have their own.
  function hintNow() {
    if (gridActive()) return HINT_GRID;
    var cards = groups().some(function (g) { var gi = groupInfo(gname(g)); return !!gi && !gi.locked; });
    return !cards && bgroups().length ? HINT_LINKS : HINT;
  }

  // The fields of a link. Used by the windows that change a link, add a link and add a group.
  function linkForm(box, c, colorKey) {
    var f = {
      nm: textInput("text", c.name, 60, "Name"), ad: textInput("url", c.href, 0, "Address"), ic: iconField(c.icon),
      ab: textInput("text", c.abbr, 0, "Short label"), ds: textInput("text", c.description, 120, "Description"), cl: colorKey ? colorField(colorKey) : null
    };
    f.ad.placeholder = "https://...";
    kids(box, [field("Name", f.nm), field("Address", f.ad), f.ic.el,
      field("Short label", f.ab, "Up to 6 letters or digits. Shown when the link has no icon. Leave it empty to use the first letters of the name."),
      field("Description", f.ds, "Optional."), f.cl && f.cl.el]);
    f.values = function () {
      return { name: f.nm.value.trim(), href: f.ad.value.trim(), icon: f.ic.input.value.trim(), abbr: f.ab.value.trim(), description: f.ds.value.trim() };
    };
    return f;
  }
  function linkProblem(v) {
    if (!v.name) return "Type a name for the link.";
    if (!v.href) return "Type the address of the link.";
    if (!/^[A-Za-z0-9 ]{0,6}$/.test(v.abbr)) return "The short label can have up to 6 letters or digits.";
    return "";
  }

  function editLink(group, name) {
    if (!mode || busy || unsaved()) return;
    var c = linkInfo(group, name);
    if (!c) return;
    var d = dialog("Edit " + name), f = linkForm(d.box, c, "link:" + slug(group) + "/" + slug(name)), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = button("Remove", "hl-bad");
    var ctl = [save, cancel, rm], actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    save.addEventListener("click", function () {
      var v = f.values(), bad = linkProblem(v);
      if (bad) { err.textContent = bad; return; }
      var same = v.name === c.name && v.href === (c.href || "") && v.icon === (c.icon || "") && v.abbr === (c.abbr || "") && v.description === (c.description || "");
      var colors = f.cl.changes("link:" + slug(group) + "/" + slug(v.name));
      if (same && !colors) { d.close(); return; }
      applyChange({ link: { op: "edit", group: group, old: c.name, name: v.name, href: v.href, icon: v.icon, abbr: v.abbr, description: v.description }, colors: colors, same: same }, "link", "Link saved. Undo is in the control panel.", err, ctl);
    });
    var last = (linkGroup(group) || { links: [] }).links.length === 1;
    var yes = button("Remove it", "hl-bad", function () {
      applyLink({ op: "remove", group: group, name: c.name }, "Link removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
    }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
    kids(ask, [el("p", "", "Remove " + c.name + "? It is removed from the Links tab. Undo in the control panel restores it." + (last ? " It is the last link in the group, so the group goes too." : "")), kids(el("div", "hl-actions"), [no, yes])]);
    rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [err, actions, ask]);
    enterSaves(d.box, save);
    f.nm.focus();
    f.nm.select();
  }

  function addLink(group) {
    if (!mode || busy || unsaved() || !linkGroup(group)) return;
    var d = dialog("Add a link to " + group), f = linkForm(d.box, { name: "", href: "", icon: "", abbr: "", description: "" }), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var add = button("Add the link", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    add.addEventListener("click", function () {
      var v = f.values(), bad = linkProblem(v);
      if (bad) { err.textContent = bad; return; }
      applyLink({ op: "add", group: group, name: v.name, href: v.href, icon: v.icon, abbr: v.abbr, description: v.description, tab: activeTab() }, "Link added. Undo is in the control panel.", err, [add, cancel]);
    });
    kids(d.box, [err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, add])]);
    enterSaves(d.box, add);
    f.nm.focus();
  }

  // A group of links starts with one link, because the panel keeps no empty groups.
  function addGroup() {
    if (!mode || busy || unsaved()) return;
    var d = dialog("Add a group of links"), gn = textInput("text", "", 40, "Group name"), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    kids(d.box, [field("Group name", gn, "The group starts with the link below.")]);
    var f = linkForm(d.box, { name: "", href: "", icon: "", abbr: "", description: "" });
    var add = button("Add the group", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    add.addEventListener("click", function () {
      var v = f.values(), n = gn.value.trim(), bad = !n ? "Type a name for the group." : linkProblem(v);
      if (!bad && linkGroup(n)) bad = "There is already a group called '" + n + "'.";
      if (bad) { err.textContent = bad; return; }
      applyLink({ op: "add", group: n, name: v.name, href: v.href, icon: v.icon, abbr: v.abbr, description: v.description, tab: activeTab() }, "Group added. Undo is in the control panel.", err, [add, cancel]);
    });
    kids(d.box, [err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, add])]);
    enterSaves(d.box, add);
    gn.focus();
  }

  // Rename a group of links, or remove it with all its links.
  function editGroup(group) {
    if (!mode || busy || unsaved()) return;
    var g = linkGroup(group);
    if (!g) return;
    var d = dialog("Edit the group " + group), gn = textInput("text", group, 40, "Group name"), err = el("div", "hl-err"), cl = colorField("bgroup:" + slug(group)), pf = pinField("bgroup:" + slug(group));
    err.setAttribute("role", "alert");
    kids(d.box, [field("Group name", gn), cl.el, pf.el, err]);
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = button("Remove the group", "hl-bad");
    var ctl = [save, cancel, rm], actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    save.addEventListener("click", function () {
      var n = gn.value.trim();
      if (!n) { err.textContent = "Type a name for the group."; return; }
      var colors = cl.changes("bgroup:" + slug(n));
      setPinned("bgroup:" + slug(group), false);
      setPinned("bgroup:" + slug(n), pf.box.checked);
      if (n === group && !colors) { d.close(); refresh(); return; }
      applyChange({ link: { op: "group-rename", group: group, to: n }, colors: colors, same: n === group }, "link", n === group ? "Color saved. Undo is in the control panel." : "Group renamed. Undo is in the control panel.", err, ctl);
    });
    var count = g.links.length;
    var yes = button("Remove the group", "hl-bad", function () {
      applyLink({ op: "group-remove", group: group }, "Group removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
    }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
    kids(ask, [el("p", "", "Remove the whole group " + group + " and its " + count + " link" + (count === 1 ? "" : "s") + "? Undo in the control panel brings them back."), kids(el("div", "hl-actions"), [no, yes])]);
    rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [actions, ask]);
    enterSaves(d.box, save);
    gn.focus();
    gn.select();
  }

  // The pencils and buttons are drawn with the other handles.
  function pill(g, cls, text, fn) {
    var b = g.querySelector(":scope > ." + cls.split(" ").join("."));
    if (!b) {
      b = el("button", cls, text);
      b.type = "button";
      b.addEventListener("click", function () { fn(b.getAttribute("data-group")); });
      g.appendChild(b);
    }
    return b;
  }
  // The three buttons of a group (+ Add link, Same size, Edit group, from the right) stay clear of its name and its count: when the group is narrow they get shorter, first "+ Add", "Same" and "Edit", then "+", "Same" and "Edit". The full words stay in the label for screen readers.
  var TIERS = [["+ Add link", "Same size", "Edit group"], ["+ Add", "Same", "Edit"], ["+", "Same", "Edit"]];
  var NAME_MIN = 100;  // a name cut shorter than this shows only a few letters, so the buttons go to a line of their own instead
  function fit(g, a, e, grip, m) {
    var h = g.querySelector(".bookmark-group-name"), r = document.createRange(), end = 0, i;
    g.classList.remove("hl-lwrap");
    if (h) h.classList.remove("hl-nocount");
    [a, m, e].forEach(function (b) { b.style.removeProperty("top"); });
    if (h) {
      h.classList.remove("hl-trim");
      r.selectNodeContents(h);
      end = r.getBoundingClientRect().right;
    }
    function words(t) { [a, m, e].forEach(function (b, k) { if (b.textContent !== t[k]) b.textContent = t[k]; }); }
    function line(right) {
      a.style.right = right + "px";
      m.style.right = (right + a.offsetWidth + 8) + "px";
      e.style.right = (right + a.offsetWidth + 8 + m.offsetWidth + 8) + "px";
    }
    g.classList.remove("hl-lsame-under");
    var base = 44 + (grip ? grip.offsetWidth + 8 : 0);
    for (i = 0; i < TIERS.length; i++) {
      words(TIERS[i]);
      line(base);
      if (e.getBoundingClientRect().left >= end + 40) break;
    }
    // No room for the three buttons beside the name, but room for + Add link and Edit group: those two stay on the line of the name, as they were before Same size was added (run 33), and Same size goes on a line of its own under the name, at the right.
    if (h && i === TIERS.length) {
      for (i = 0; i < TIERS.length; i++) {
        words(TIERS[i]);
        a.style.right = base + "px";
        e.style.right = (base + a.offsetWidth + 8) + "px";
        if (e.getBoundingClientRect().left >= end + 40) break;
      }
      if (i < TIERS.length) {
        if (m.textContent !== TIERS[0][1]) m.textContent = TIERS[0][1];
        g.classList.add("hl-lsame-under");
        var zz = pageZoom();
        m.style.setProperty("top", (Math.ceil((h.getBoundingClientRect().bottom - g.getBoundingClientRect().top) / zz) + 6) + "px");
        m.style.right = "14px";
        if (h.title) h.removeAttribute("title");
        return;
      }
      words(TIERS[TIERS.length - 1]);
      line(base);
    }
    // In a group so narrow that even the shortest buttons would leave the name less than NAME_MIN, the buttons go on a line of their own under the name, so the name shows in full (edit-mode-72; at 260 pixels it had been cut to a few letters).
    if (h && e.getBoundingClientRect().left < end + 40 && e.getBoundingClientRect().left - h.getBoundingClientRect().left - 12 < NAME_MIN * pageZoom()) {
      g.classList.add("hl-lwrap");
      var z = pageZoom(), gr = g.getBoundingClientRect(), top = Math.ceil((h.getBoundingClientRect().bottom - gr.top) / z) + 6;
      [a, m, e].forEach(function (b) { b.style.setProperty("top", top + "px"); });
      for (i = 0; i < TIERS.length; i++) {
        words(TIERS[i]);
        line(14);
        if (e.getBoundingClientRect().left >= g.getBoundingClientRect().left + 8 * z) break;
      }
      r.selectNodeContents(h);
      // On its own line the name is only cut when it is wider than the group, left of the handle. When the name fits but not the number of links shown after it, the number is left out instead (the cut with dots hid it too).
      var room = ((grip ? grip.getBoundingClientRect().left : gr.right - 44 * z) - h.getBoundingClientRect().left) / z - 12;
      if (h.scrollWidth > room && r.getBoundingClientRect().width <= room * z) {
        h.classList.add("hl-nocount");
        if (h.title) h.removeAttribute("title");
      } else if (h.scrollWidth > room) {
        g.style.setProperty("--hl-name-max", Math.max(60, room) + "px");
        h.classList.add("hl-trim");
        h.title = bname(g);
      } else if (h.title) h.removeAttribute("title");
      return;
    }
    // A name that is still too long is cut with "..." before the buttons. The full name is the tooltip.
    if (h && e.getBoundingClientRect().left < end + 40) {
      g.style.setProperty("--hl-name-max", Math.max(60, e.getBoundingClientRect().left - h.getBoundingClientRect().left - 12) + "px");
      h.classList.add("hl-trim");
      h.title = bname(g);
    } else if (h && h.title) h.removeAttribute("title");
  }
  // Same size for a group of links, the way it works for the cards of a group (gridSame): links that sit side by side share the width of their row equally, which for a list of links means the equal columns of the list, so every width of its own is taken away; and every link takes the height of the tallest link, so none is shorter than its content. It is a change like a pull: Save keeps it, Cancel takes it back, and Undo in the panel takes a Save back.
  function linkSame(name) {
    if (!mode || busy || waiting()) return;
    var g = bgroups().filter(function (x) { return bname(x) === name; })[0];
    var lis = g ? bmarks(g).filter(function (li) { return kindOf(li) === "link"; }) : [];
    if (!lis.length) return;
    // The height to give is that of the tallest link as it is shown now (its own height, pulled or saved, counts), as for the cards.
    var tall = Math.ceil(Math.max.apply(null, lis.map(function (li) { return cssBox(li).height; })) - 0.02);
    // Then every size is taken away, the saved one too (it steps aside, as after a double click), and it is noted which links had one: only those, and the links that get a height, are a change.
    var had = lis.map(function (li) {
      var key = li.getAttribute("data-hl-size"), pulled = !!sized[key];
      clearSize(li);
      var a = cssBox(li);
      li.setAttribute("data-hl-reset", "1");
      greset[key] = true;
      var b = cssBox(li);
      return pulled || Math.abs(a.width - b.width) >= 0.5 || Math.abs(a.height - b.height) >= 0.5;
    });
    var ul = listOfLinks(g);
    if (ul && ul.hasAttribute("data-hl-flow")) { ul.removeAttribute("data-hl-flow"); ul.style.removeProperty("--hl-n"); ul.style.removeProperty("--hl-m"); }
    var nat = lis.map(function (li) { return naturalHeight(li); });
    tall = Math.max(tall, Math.ceil(Math.max.apply(null, nat) - 0.02));
    lis.forEach(function (li, i) {
      var key = li.getAttribute("data-hl-size"), h = tall - nat[i] < 1 ? null : fitHeight(li, tall);
      if (h === null && !had[i]) {
        li.removeAttribute("data-hl-reset");
        delete greset[key];
        delete sized[key];
        return;
      }
      sized[key] = { w: null, h: h };
    });
    rowTops();
    discard = 0;
    refresh();
  }
  function linkDecorate() {
    bgroups().forEach(function (g) {
      var n = bname(g), known = !!linkGroup(n);
      ["hl-gadd hl-gadd-solo hl-ladd", "hl-gadd hl-lsame", "hl-gadd hl-gedit"].forEach(function (cls) {
        var cur = g.querySelector(":scope > ." + cls.split(" ").join("."));
        if (!known && cur) cur.remove();
      });
      if (!known) return;
      var a = pill(g, "hl-gadd hl-gadd-solo hl-ladd", "+ Add link", addLink), e = pill(g, "hl-gadd hl-gedit", "Edit group", editGroup), m = pill(g, "hl-gadd hl-lsame", "Same size", linkSame);
      m.setAttribute("data-group", n);
      m.setAttribute("aria-label", "Give the links of " + n + " the same size");
      m.title = "Give the links of this group the same size: the links of a row share its width, and all take the height of the tallest link";
      a.setAttribute("data-group", n);
      a.setAttribute("aria-label", "Add a link to " + n);
      e.setAttribute("data-group", n);
      e.setAttribute("aria-label", "Edit the group " + n);
      var gg = g.querySelector(":scope > .hl-ggrip");
      if (!gg) {
        gg = el("span", "hl-grip hl-ggrip");
        gg.setAttribute("role", "button");
        gg.tabIndex = 0;
        gg.title = "Drag to move the group";
        g.appendChild(gg);
      }
      gg.setAttribute("aria-label", "Move the group " + n + ". Drag it, or press an arrow key.");
      var pin = isPinned("bgroup:" + slug(n));
      if (pin) gg.remove();
      g.setAttribute("data-hl-drop", "1");
      g.setAttribute("data-hl-move", pin ? "0" : "1");
      // A group of links only has a size of its own on a tab that holds nothing but links (see LINK_TAB); its links have one anywhere.
      sizable(g, g.parentNode && g.parentNode.matches && g.parentNode.matches(LINK_TAB) && !pin ? "bgroup:" + slug(n) : "", "Resize the group " + n, true);
      fit(g, a, e, gg, m);
      bmarks(g).forEach(function (li) {
        var name = bmName(li), can = !!linkByName(name), pen = li.querySelector(":scope > .hl-bedit");
        li.setAttribute("data-hl-move", can ? "1" : "0");
        var lkey = "link:" + slug(n) + "/" + slug(name), was = li.getAttribute("data-hl-size");
        // A link that was dragged into another group, after it was given a size, is known by its new group from then on.
        if (can && was && was !== lkey && sized[was] !== undefined && sized[lkey] === undefined) { sized[lkey] = sized[was]; delete sized[was]; }
        sizable(li, can ? lkey : "", "Resize " + name, true);
        if (can && !pen) {
          pen = el("button", "hl-cedit hl-bedit");
          pen.type = "button";
          pen.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
          pen.addEventListener("click", function () { editLink(pen.getAttribute("data-group"), pen.getAttribute("data-link")); });
          li.appendChild(pen);
        }
        if (!can && pen) pen.remove();
        if (pen) {
          var a = li.querySelector(":scope > a");
          if (a) pen.style.top = (a.offsetTop + a.offsetHeight / 2) + "px";
          pen.setAttribute("data-group", n);
          pen.setAttribute("data-link", name);
          pen.title = "Edit " + name;
          pen.setAttribute("aria-label", "Edit " + name + ". Hold Shift and press the up or down arrow key to move it.");
        }
      });
    });
    linkDraw();
  }
  // Add group is in the bar, on the tab that has groups of links.
  function linkBar() {
    addGroupBtn = el("button", "hl-eb", "Add group");
    addGroupBtn.type = "button";
    addGroupBtn.hidden = true;
    addGroupBtn.addEventListener("click", addGroup);
    bar.insertBefore(addGroupBtn, parts.save);
  }
  function linkDraw() {
    if (addGroupBtn) addGroupBtn.hidden = !(mode && info && info.links && (bgroups().length || /^links$/i.test(activeTab())));
  }
