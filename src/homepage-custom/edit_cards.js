  // Cards in Edit mode. Every card has a pencil that opens a window to rename it, change its icon, text and address, or remove it, and every open group has an Add card button. Each change is written to the control panel at once, as a step of its own that Undo in the panel takes back. The page then reloads and opens Edit mode again.
  var AGAIN = "hl-edit-again", dlg = null, iconLib = null;

  function copyVars(n) {
    var inner = document.getElementById("inner_wrapper");
    if (!inner) return;
    var cs = window.getComputedStyle(inner);
    ["--lk-accent", "--lk-glass", "--lk-glass-a", "--lk-text", "--lk-muted", "--lk-ink", "--lk-hi", "--lk-radius", "--lk-font"].forEach(function (k) {
      var v = cs.getPropertyValue(k);
      if (v && v.trim()) n.style.setProperty(k, v.trim());
    });
  }
  // The Downloaders row is a dropdown, not a card, so it has no pencil. Its two apps have one while the row is open.
  var NOPENCIL = /^downloaders-card$/;
  function cardInfo(group, name) {
    var g = groupInfo(group);
    if (!g) return null;
    for (var i = 0; i < g.cards.length; i++) if (g.cards[i].name === name) return g.cards[i];
    return null;
  }
  // The pencil is for cards the panel may change. The Customize card, the cards of the panel's own groups and the small tiles and calendar that HomeLab fills in (their colors are in the Look drawer) are left alone.
  function editable(group, name) {
    var g = groupInfo(group), c = g && cardInfo(group, name);
    return !!c && !g.locked && !c.locked && !c.hl;
  }
  function unsaved() {
    if (!dirty) return false;
    say("There are changes that are not saved yet. Press Save or Cancel first.", true);
    return true;
  }

  function iconUrl(name) {
    name = (name || "").trim();
    if (!name) return null;
    if (/^https?:\/\//i.test(name)) return { url: name, cls: "" };
    var m = name.match(/^mdi-([a-z0-9-]+?)(?:-?#[0-9a-fA-F]{3,8})?$/);
    if (m) return { url: "https://cdn.jsdelivr.net/npm/@mdi/svg@7.4.47/svg/" + m[1] + ".svg", cls: "mdi" };
    m = name.match(/^si-([a-z0-9-]+?)(?:-?#[0-9a-fA-F]{3,8})?$/);
    if (m) return { url: "https://cdn.jsdelivr.net/npm/simple-icons@11.14.0/icons/" + m[1] + ".svg", cls: "mdi" };
    m = name.match(/^([A-Za-z0-9._-]+)\.(svg|png)$/);
    if (m) return { url: "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/" + m[2] + "/" + m[1] + "." + m[2], cls: "" };
    return null;
  }
  function iconEl(name) {
    var box = el("span", "hl-ico"), i = iconUrl(name);
    if (i) {
      var im = el("img", i.cls);
      im.alt = "";
      im.loading = "lazy";
      im.referrerPolicy = "no-referrer";
      im.addEventListener("error", function () { im.remove(); });
      im.src = i.url;
      box.appendChild(im);
    }
    return box;
  }
  function loadIcons() {
    if (!iconLib) {
      iconLib = call("icons").then(function (r) { return { apps: r.apps || [], mdi: r.mdi || [] }; }).catch(function () { iconLib = null; return { apps: [], mdi: [] }; });
    }
    return iconLib;
  }

  function kids(n, list) {
    list.forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function button(text, cls, fn) {
    var b = el("button", "hl-btn" + (cls ? " " + cls : ""), text);
    b.type = "button";
    if (fn) b.addEventListener("click", fn);
    return b;
  }
  function textInput(type, value, max, label) {
    var i = el("input");
    i.type = type;
    i.value = value || "";
    if (max) i.maxLength = max;
    i.autocomplete = "off";
    i.spellcheck = false;
    if (label) i.setAttribute("aria-label", label);
    return i;
  }
  function field(label, input, hint) {
    var w = el("label", "hl-fld");
    kids(w, [el("span", "hl-fld-l", label), input, hint ? el("span", "hl-fld-h", hint) : null]);
    return w;
  }

  // A window above the page. It closes with Escape or a click on the dark area, unless a change is being written.
  function dialog(title) {
    if (dlg) dlg.close();
    var back = el("div", "hl-dlg-back"), box = el("div", "hl-dlg"), prev = document.activeElement;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", title);
    box.appendChild(el("h2", "", title));
    back.appendChild(box);
    copyVars(back);
    document.body.appendChild(back);
    function onKeys(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) d.close();
      } else if (e.key === "Tab") {
        var f = Array.prototype.filter.call(box.querySelectorAll("button, input, select, textarea, [tabindex]"), function (n) { return !n.disabled && n.tabIndex >= 0 && n.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    var d = {
      box: box,
      close: function () {
        if (!back.parentNode) return;
        back.remove();
        document.removeEventListener("keydown", onKeys, true);
        if (dlg === d) dlg = null;
        if (prev && prev.focus && document.body.contains(prev)) prev.focus();
      }
    };
    // The window closes on a click on the dark area, but not when a press inside it ended there (selecting text in a box). It closes on the click so focus can return to the pencil.
    var down = false;
    back.addEventListener("mousedown", function (e) { down = e.target === back; });
    back.addEventListener("click", function (e) { if (down && e.target === back && !busy) d.close(); down = false; });
    document.addEventListener("keydown", onKeys, true);
    dlg = d;
    return d;
  }

  // Enter in a text box of a window presses its main button, except in the icon search.
  function enterSaves(box, main) {
    box.addEventListener("keydown", function (e) {
      var t = e.target;
      if (e.key !== "Enter" || !t || t.tagName !== "INPUT" || t.type === "search" || t.type === "checkbox" || main.hidden || main.disabled) return;
      e.preventDefault();
      main.click();
    });
  }

  // Writes one change of a card or a link, then reloads the page and opens Edit mode again. A refusal of the panel is shown inside the window.
  function applyCard(card, done, err, buttons) { return applyChange({ card: card }, "card", done, err, buttons); }
  function applyLink(link, done, err, buttons) { return applyChange({ link: link }, "link", done, err, buttons); }
  function applyChange(data, op, done, err, buttons) {
    busy = true;
    err.textContent = "";
    buttons.forEach(function (b) { if (b) b.disabled = true; });
    say("Saving...");
    draw();
    // `colors` and `same` are not for the panel's card or link action: the colors go to their own request after it, and `same` says the window changed nothing but the color, so the first request is left out.
    // `more` is a list of further requests of the same window, in order ({op, data}: a card moved to another group, a layout, a group renamed).
    joinStart();
    var colors = data.colors, more = data.more || [], main = Object.assign({}, data), miss = "";
    delete main.colors;
    delete main.same;
    delete main.more;
    var first = data.same ? Promise.resolve() : call(op, main);
    return first.then(function () {
      return more.reduce(function (p, m) { return p.then(function () { return call(m.op, m.data); }); }, Promise.resolve());
    }).then(function () {
      if (!colors || !Object.keys(colors).length) return null;
      return call("colors", { colors: colors }).catch(function (e) { miss = " The color was not saved: " + e.message; });
    }).then(function () {
      joinEnd();
      done += miss;
      try { window.sessionStorage.setItem(AGAIN, done); } catch (e) {  }
      leaving = true;
      if (dlg) dlg.close();
      say(done + " The page reloads in a moment.");
      draw();
      setTimeout(reloadOnFreshPage, 600);
    }).catch(function (e) {
      joinEnd();
      busy = false;
      buttons.forEach(function (b) { if (b) b.disabled = false; });
      err.textContent = e.message;
      say(hintNow());
      draw();
    });
  }

  function openPicker(pane, inp, redraw) {
    if (pane.firstChild) return;
    var kind = "apps", lib = { apps: [], mdi: [] }, MAX = 60;
    var q = textInput("search", "", 0, "Search icons"), tabs = el("div", "hl-pick-tabs"), grid = el("div", "hl-pick-grid"), note = el("p", "hl-note");
    q.placeholder = "Search, for example: plex, music, server";
    function choose(v) { inp.value = v; redraw(); pane.hidden = true; inp.focus(); }
    function draw2() {
      var t = q.value.trim().toLowerCase(), names = lib[kind] || [];
      var hits = names.filter(function (n) { return !t || n.toLowerCase().indexOf(t) >= 0; });
      grid.textContent = "";
      hits.slice(0, MAX).forEach(function (n) {
        var val = kind === "apps" ? n : "mdi-" + n, b = button("", "hl-pick-it", function () { choose(val); });
        b.title = val;
        kids(b, [iconEl(val), el("span", "", kind === "apps" ? n.replace(/\.(svg|png)$/, "") : n)]);
        grid.appendChild(b);
      });
      if (!hits.length) grid.appendChild(el("p", "hl-note", kind === "apps" && !names.length
        ? "The list of app icons could not be loaded. An icon name such as plex.svg can still be typed in the icon box."
        : "No icons match. Try a shorter search."));
      note.textContent = hits.length > MAX ? "Showing the first " + MAX + " of " + hits.length + ". Type more letters to narrow it down." : "";
    }
    function drawTabs() {
      tabs.textContent = "";
      [["apps", "Apps and logos"], ["mdi", "Symbols"]].forEach(function (k) {
        var b = button(k[1], "hl-chip", function () { kind = k[0]; drawTabs(); draw2(); });
        b.setAttribute("aria-pressed", String(kind === k[0]));
        tabs.appendChild(b);
      });
    }
    q.addEventListener("input", draw2);
    kids(pane, [q, tabs, grid, note]);
    drawTabs();
    grid.appendChild(el("p", "hl-note", "Loading the icons..."));
    q.focus();
    loadIcons().then(function (l) {
      lib = l;
      if (!lib.apps.length && lib.mdi.length) { kind = "mdi"; drawTabs(); }
      draw2();
    });
  }
  function iconField(value) {
    var inp = textInput("text", value, 0, "Icon"), prev = el("span", "hl-ico-prev"), pane = el("div", "hl-pick"), row = el("div", "hl-row");
    inp.placeholder = "mdi-home, plex.svg or a picture address";
    function redraw() { prev.textContent = ""; prev.appendChild(iconEl(inp.value)); }
    inp.addEventListener("input", redraw);
    redraw();
    pane.hidden = true;
    var pick = button("Choose...", "", function () {
      pane.hidden = !pane.hidden;
      if (!pane.hidden) openPicker(pane, inp, redraw);
    });
    kids(row, [prev, inp, pick]);
    var w = el("div", "hl-fld");
    kids(w, [el("span", "hl-fld-l", "Icon"), row, pane, el("span", "hl-fld-h", "Optional. Leave it empty for no icon.")]);
    return { input: inp, el: w };
  }

  // Rename, change the icon, the text or the address of a card, or remove it.
  function editCard(group, name) {
    if (!mode || busy || unsaved()) return;
    var c = cardInfo(group, name);
    if (!c || !editable(group, name)) return;
    var d = dialog("Edit " + name);
    var nm = textInput("text", c.name, 60, "Name"), ds = textInput("text", c.description, 160, "Short text");
    var ad = textInput("url", c.href, 0, "Address"), ic = iconField(c.icon), err = el("div", "hl-err"), cl = c.id ? colorField("card:" + c.id) : null;
    err.setAttribute("role", "alert");
    ad.placeholder = "https://...";
    if (c.managed) ad.disabled = true;
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = c.fixed ? null : button("Remove", "hl-bad");
    var ctl = [save, cancel, rm];
    var actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    // The green or red dot, the key or password the card uses for its numbers, and the group it is in. The panel only says whether a key is saved, never what it is, so the box starts empty and an empty box keeps the saved one.
    var dot = el("input"), dotRow = el("label", "hl-chk"), boxes = {}, keyEls = [], gp = c.fixed ? null : groupPicker(group);
    dot.type = "checkbox";
    dot.checked = !!c.dot;
    kids(dotRow, [dot, el("span", "", "Show a green or red dot to indicate whether it is running")]);
    (c.hl ? [] : (c.keys || [])).forEach(function (k) {
      var box = textInput("password", "", 400, k.label), show = el("input"), sw = el("label", "hl-chk");
      box.autocomplete = "new-password";
      box.placeholder = k.set ? "Saved. Type a new one to replace it." : "Not set yet. Paste it here.";
      show.type = "checkbox";
      show.addEventListener("change", function () { box.type = show.checked ? "text" : "password"; });
      kids(sw, [show, el("span", "", "Show what I type")]);
      boxes[k.field] = box;
      keyEls.push(kids(el("div", "hl-fld"), [el("span", "hl-fld-l", k.label), box, sw, el("span", "hl-fld-h", (k.set ? "Saved. " : "Not saved yet. ") + "The card uses it to read its live numbers and never shows it again. Leave the box empty to keep the one that is saved.")]));
    });
    kids(d.box, [field("Name", nm), field("Address", ad, c.managed ? "HomeLab fills in the address of this card, so it cannot be changed here." : "Optional."), ic.el, field("Short text", ds, "Optional. Shown under the name."), c.managed ? null : dotRow]
      .concat(keyEls, [gp && gp.el, cl && cl.el, err]));
    save.addEventListener("click", function () {
      if (!nm.value.trim()) { err.textContent = "Type a name for the card."; nm.focus(); return; }
      if (gp && gp.problem()) { err.textContent = gp.problem(); return; }
      var card = { op: "edit", group: group, old: c.name, name: nm.value.trim(), href: ad.value.trim(), icon: ic.input.value.trim(), description: ds.value.trim(), dot: c.managed ? !!c.dot : dot.checked };
      var secrets = {};
      Object.keys(boxes).forEach(function (f) { if (boxes[f].value.trim()) secrets[f] = boxes[f].value.trim(); });
      if (Object.keys(secrets).length) card.secrets = secrets;
      var to = gp ? gp.value() : group, more = [];
      if (to !== group) more.push({ op: "card", data: { card: { op: "move", group: group, name: card.name, to: to, tab: gp.tab() } } });
      var same = card.name === c.name && card.href === (c.href || "") && card.icon === (c.icon || "") && card.description === (c.description || "") && card.dot === !!c.dot && !card.secrets;
      var colors = cl && cl.changes();
      if (same && !colors && !more.length) { d.close(); return; }
      applyChange({ card: card, more: more, colors: colors, same: same }, "card", "Card saved. Undo is in the control panel.", err, ctl);
    });
    // Removing asks once more. Cards that HomeLab fills in can be brought back from its list. The Navidrome card has no Remove.
    if (rm) {
      var last = (groupInfo(group) || { cards: [] }).cards.length === 1;
      var why = c.hl
        ? "It is removed from the dashboard. Restore it any time with Add card, from HomeLab's list, or with Undo in the control panel."
        : c.managed
          ? "It is removed from the dashboard. Undo in the control panel brings it back as it was. Add card, from HomeLab's list, brings it back without its key."
          : "It is removed from the dashboard. Undo in the control panel restores it.";
      var yes = button("Remove it", "hl-bad", function () {
        applyCard({ op: "remove", group: group, name: c.name }, "Card removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
      }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
      kids(ask, [el("p", "", "Remove " + c.name + "? " + why + (last ? " It is the last card in the group, so the group goes too." : "")), kids(el("div", "hl-actions"), [no, yes])]);
      rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    }
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [actions, ask]);
    enterSaves(d.box, save);
    nm.focus();
    nm.select();
  }

  // Add a new card to a group, or cards from HomeLab's list.
  function addCard(group) {
    if (!mode || busy || unsaved()) return;
    var gi = groupInfo(group);
    if (!gi || gi.locked) return;
    var d = dialog("Add a card to " + group), mine = el("div", "hl-pane"), list = el("div", "hl-pane");
    var tabs = el("div", "hl-pick-tabs"), picks = {}, err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var nm = textInput("text", "", 60, "Name"), ad = textInput("url", "", 0, "Address"), ds = textInput("text", "", 160, "Short text"), ic = iconField("");
    ad.placeholder = "https://...";
    var add1 = button("Add the card", "hl-main"), add2 = button("Add the ticked cards", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    var ctl = [add1, add2, cancel];
    var gp = groupPicker(group), dot = el("input"), dotRow = el("label", "hl-chk");
    dot.type = "checkbox";
    kids(dotRow, [dot, el("span", "", "Show a green or red dot to indicate whether it is running")]);
    kids(mine, [field("Name", nm), field("Address", ad, "Optional."), ic.el, field("Short text", ds, "Optional. Shown under the name."), dotRow, gp.el]);
    add1.addEventListener("click", function () {
      if (!nm.value.trim()) { err.textContent = "Type a name for the card."; nm.focus(); return; }
      if (gp.problem()) { err.textContent = gp.problem(); return; }
      applyCard({ op: "add", group: gp.value(), name: nm.value.trim(), href: ad.value.trim(), icon: ic.input.value.trim(), description: ds.value.trim(), dot: dot.checked, tab: gp.isNew() ? gp.tab() : activeTab() }, "Card added. Undo is in the control panel.", err, ctl);
    });
    var cat = info.hlcards || [], gsel = el("select");
    gsel.setAttribute("aria-label", "Put them in");
    kids(gsel, [new Option("Each in its usual group", "")]);
    info.services.forEach(function (g) { if (!g.locked) gsel.appendChild(new Option(g.group, g.group)); });
    if (!cat.length) list.appendChild(el("p", "hl-note", "The list of HomeLab's cards is not on this machine yet. On the server run: sudo homelab-setup upgrade"));
    var names = [];
    cat.forEach(function (x) { if (names.indexOf(x.group) < 0) names.push(x.group); });
    names.forEach(function (n) {
      var box = el("div", "hl-cat");
      box.appendChild(el("h3", "", n));
      cat.filter(function (x) { return x.group === n; }).forEach(function (x) {
        var on = !!x.in, row = el("label", "hl-item"), cb = el("input");
        cb.type = "checkbox";
        cb.disabled = on;
        cb.setAttribute("aria-label", x.name + (on ? " (already on the dashboard)" : ""));
        cb.addEventListener("change", function () { if (cb.checked) picks[x.id] = 1; else delete picks[x.id]; });
        var tx = el("span", "hl-item-t");
        kids(tx, [el("b", "", x.name), el("span", "", x.description || "")]);
        kids(row, [cb, iconEl(x.icon), tx, on ? el("span", "hl-badge", "On the dashboard" + (x.in !== n ? " (in " + x.in + ")" : "")) : (x.extra ? el("span", "hl-badge", "Extra") : null)]);
        box.appendChild(row);
      });
      list.appendChild(box);
    });
    if (cat.length) kids(list, [field("Put them in", gsel), kids(el("div", "hl-actions"), [button("Put HomeLab's Cards Back", "", function () { d.close(); restoreHl(); })])]);
    add2.addEventListener("click", function () {
      var ids = Object.keys(picks);
      if (!ids.length) { err.textContent = "Tick at least one card."; return; }
      var keyless = cat.some(function (x) { return x.plain && picks[x.id]; });
      applyCard({ op: "add-list", ids: ids, group: gsel.value || undefined, tab: activeTab() }, keyless ? "Cards added. A card of an app has no key yet: open its pencil to enter it. Undo is in the control panel." : "Cards added. Undo is in the control panel.", err, ctl);
    });
    function show(which) {
      mine.hidden = which !== "new";
      list.hidden = which !== "list";
      add1.hidden = which !== "new";
      add2.hidden = which !== "list";
      tabs.textContent = "";
      [["new", "New card"], ["list", "From HomeLab's list"]].forEach(function (k) {
        var b = button(k[1], "hl-chip", function () { show(k[0]); });
        b.setAttribute("aria-pressed", String(which === k[0]));
        tabs.appendChild(b);
      });
      err.textContent = "";
    }
    kids(d.box, [tabs, mine, list, err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, add1, add2])]);
    show("new");
    enterSaves(d.box, add1);
    nm.focus();
  }

  // The pencil and the Add card button are drawn with the other handles. They go away when Edit mode ends, together with the page reload.
  function cardButtons(c, group, name, can) {
    can = can && !NOPENCIL.test(c.id);
    var pen = c.querySelector(":scope > .hl-cedit");
    if (can && !pen) {
      pen = el("button", "hl-cedit");
      pen.type = "button";
      pen.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
      pen.addEventListener("click", function () { editCard(pen.getAttribute("data-group"), pen.getAttribute("data-card")); });
      c.appendChild(pen);
    }
    if (!can && pen) pen.remove();
    if (pen) {
      pen.setAttribute("data-group", group);
      pen.setAttribute("data-card", name);
      pen.title = "Edit " + name;
      pen.setAttribute("aria-label", "Edit " + name);
    }
  }
  function groupButton(g, group, can, grip) {
    var b = g.querySelector(":scope > .hl-gadd");
    if (can && !b) {
      b = el("button", "hl-gadd", "+ Add card");
      b.type = "button";
      b.addEventListener("click", function () { addCard(b.getAttribute("data-group")); });
      g.appendChild(b);
    }
    if (!can && b) b.remove();
    if (b) {
      b.setAttribute("data-group", group);
      b.classList.toggle("hl-gadd-solo", !grip);
      b.setAttribute("aria-label", "Add a card to " + group);
    }
    groupEditButton(g, group, can);
  }
  // Edit mode opens again by itself after a card change.
  function again() {
    var note = "";
    try { note = window.sessionStorage.getItem(AGAIN) || ""; window.sessionStorage.removeItem(AGAIN); } catch (e) {  }
    if (!note) return;
    var tries = 0, t = window.setInterval(function () {
      tries++;
      if (hasGroups()) { window.clearInterval(t); begin(note); }
      else if (tries > 60) window.clearInterval(t);
    }, 250);
  }
