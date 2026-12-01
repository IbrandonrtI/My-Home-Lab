  // The Look drawer. The panel keeps the colors and the picture as a draft and previews them on this page. They are written with Save, together with the moves.
  var lk = null, lkDrawer = null, lkBody = null, lkBusy = false, lkOn = false, lkBtn = null;
  function lkChanged() { return !!(lk && lk.changed); }
  // The panel sends hex colors, and the styles of the small preview take the three numbers of a color.
  function lkRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""), n = m ? parseInt(m[1], 16) : 0;
    return (n >> 16 & 255) + ", " + (n >> 8 & 255) + ", " + (n & 255);
  }
  function lkSwatch(t) {
    var shot = el("div", "hl-shot"), tabs = el("div", "hl-shot-tabs"), cards = el("div", "hl-shot-cards");
    kids(tabs, [el("span", "on"), el("span"), el("span")]);
    t.cols.forEach(function (c) { var i = el("i"); i.style.setProperty("--c", lkRgb(c)); cards.appendChild(i); });
    kids(shot, [tabs, cards]);
    shot.style.setProperty("--pc", lkRgb(t.accent));
    shot.style.setProperty("--pg", lkRgb(t.glass));
    shot.style.setProperty("--pa", String(t.alpha));
    shot.style.setProperty("--pr", t.radius + "px");
    shot.style.setProperty("--pe", String(t.edge));
    shot.style.setProperty("--bl", t.blur + "px");
    shot.style.setProperty("--prm", t.rim);
    return shot;
  }
  function lkTile(t, onpick) {
    var b = el("button", "hl-theme");
    b.type = "button";
    b.setAttribute("aria-pressed", String(lk.current === t.id));
    b.setAttribute("data-theme", t.id);
    b.disabled = lkBusy;
    kids(b, [lkSwatch(t), el("b", "", t.name), el("span", "hl-theme-b", t.blurb)]);
    b.addEventListener("click", onpick);
    return b;
  }
  // Every action of the drawer is one request to the panel. The answer is the whole state again, so the drawer is always drawn from what the panel holds.
  function lkAsk(op, data, done, fail) {
    if (lkBusy) return Promise.resolve();
    lkBusy = true;
    lkDraw();
    return call(op, data).then(function (r) {
      lkBusy = false;
      lk = r;
      say(hintNow());
      refresh();
      lkDraw();
      if (done) done(r);
    }).catch(function (err) {
      lkBusy = false;
      lkDraw();
      if (fail) fail(err); else say(err.message, true);
    });
  }
  function lkConfirm(title, text, yes, fn) {
    var d = dialog(title), no = button("Cancel", "", function () { d.close(); }), ok = button(yes, "hl-main", function () { d.close(); fn(); });
    kids(d.box, [el("p", "hl-note", text), kids(el("div", "hl-actions"), [el("span", "hl-grow"), no, ok])]);
    ok.focus();
  }
  function lkMake() {
    var d = dialog("Make a Theme"), nm = textInput("text", "", 30, "Theme name"), bl = textInput("text", "", 90, "Theme description"), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var kinds = [["look", "Look", "Colors, glass, shapes, names and logo, as they are now (also what is not saved yet).", true],
      ["background", "Background Picture", "The picture and its sliders.", true],
      ["layout", "Layout", "The tabs, which groups are on each tab, their order and columns.", false],
      ["cards", "Cards", "The list of cards. Applying the theme later restores them.", false]];
    var boxes = kinds.map(function (k) {
      var c = el("input"), row = el("label", "hl-part"), t = el("span");
      c.type = "checkbox";
      c.checked = k[3];
      c.setAttribute("aria-label", k[1]);
      kids(t, [el("b", "", k[1]), el("span", "hl-fld-h", k[2])]);
      kids(row, [c, t]);
      return { id: k[0], box: c, row: row };
    });
    var cancel = button("Cancel", "", function () { d.close(); }), go = button("Save the Theme", "hl-main", function () {
      var chosen = boxes.filter(function (b) { return b.box.checked; }).map(function (b) { return b.id; });
      if (!nm.value.trim()) { err.textContent = "Give the theme a name."; nm.focus(); return; }
      if (!chosen.length) { err.textContent = "Select at least one item for the theme to contain."; return; }
      lkAsk("look-make", { name: nm.value.trim(), blurb: bl.value.trim(), parts: chosen }, function (r) {
        d.close();
        say("The theme is saved. It is listed under Your Themes." + (r.restarting ? " The dashboard restarts for about 10 seconds to store the picture, so wait a moment before you press Save." : ""));
      }, function (e) { err.textContent = e.message; });
    });
    kids(d.box, [el("p", "hl-note", "Select what the theme should contain, so that using it later changes those too."), field("Name", nm), field("Description", bl, "Optional.")]);
    boxes.forEach(function (b) { d.box.appendChild(b.row); });
    kids(d.box, [err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, go])]);
    enterSaves(d.box, go);
    nm.focus();
  }
  function lkRename(t) {
    var d = dialog("Rename the Theme"), nm = textInput("text", t.name, 30, "Theme name"), err = el("div", "hl-err");
    var cancel = button("Cancel", "", function () { d.close(); }), go = button("Rename", "hl-main", function () {
      if (!nm.value.trim()) { err.textContent = "Give the theme a name."; nm.focus(); return; }
      lkAsk("look-rename", { theme: t.id, name: nm.value.trim() }, function () { d.close(); }, function (e) { err.textContent = e.message; });
    });
    err.setAttribute("role", "alert");
    kids(d.box, [field("Name", nm), err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, go])]);
    enterSaves(d.box, go);
    nm.focus();
    nm.select();
  }
  function lkUse(t) {
    var server = (t.parts || []).filter(function (p) { return p === "layout" || p === "cards"; });
    if (!server.length) { lkAsk("look-mine", { theme: t.id }); return; }
    if (dirty) { unsaved(); return; }
    var what = server.map(function (p) { return p === "layout" ? "layout (tabs and groups)" : "cards (their names, icons, groups and order)"; }).join(" and ");
    lkConfirm("Use " + t.name + "?", "This also restores the theme's " + what + ". It is written right away, together with its colors and picture. Undo in the control panel takes it back in two steps: first the colors and the picture, then the layout and the cards. The page reloads.", "Use This Theme", function () {
      lkAsk("look-mine", { theme: t.id, confirmed: true }, function (r) {
        if (!r.reload) return;
        try { window.sessionStorage.setItem(AGAIN, "Theme in place. Undo is in the control panel."); } catch (e) {  }
        leaving = true;
        say("The theme is in place. The page reloads in a moment.");
        setTimeout(reloadOnFreshPage, 600);
      });
    });
  }
  function lkMine(t) {
    var names = { look: "Look", background: "Picture", layout: "Layout", cards: "Cards" }, chips = el("div", "hl-chips");
    (t.parts || []).forEach(function (p) { chips.appendChild(el("span", "hl-tag", names[p] || p)); });
    var use = button("Use", "", function () { lkUse(t); }), rn = button("Rename", "", function () { lkRename(t); });
    var rm = button("Delete", "hl-bad", function () {
      lkConfirm("Delete " + t.name + "?", "The theme is removed from the list. The page as it is now stays the same.", "Delete the Theme", function () { lkAsk("look-delete", { theme: t.id }); });
    });
    [use, rn, rm].forEach(function (b) { b.disabled = lkBusy; });
    return kids(el("div", "hl-mine"), [lkTile(t, function () { lkUse(t); }), chips, kids(el("div", "hl-actions"), [use, rn, rm])]);
  }
  function lkSched() {
    var s = lk.sched, box = el("div", "hl-sched"), on = el("input");
    on.type = "checkbox";
    on.checked = s.on;
    on.disabled = lkBusy;
    on.setAttribute("aria-label", "Switch themes by day and night");
    function send(ch) { lkAsk("look-sched", Object.assign({ on: s.on, mode: s.mode, dayAt: s.dayAt, nightAt: s.nightAt, day: s.day, night: s.night }, ch)); }
    on.addEventListener("change", function () { send({ on: on.checked }); });
    var head = el("label", "hl-check");
    kids(head, [on, el("span", "", "Switch themes by day and night")]);
    box.appendChild(head);
    if (s.on) {
      var pick = function (label, key) {
        var sel = el("select");
        sel.setAttribute("aria-label", label);
        sel.disabled = lkBusy;
        lk.themes.forEach(function (t) { var o = el("option", "", t.name); o.value = t.id; sel.appendChild(o); });
        sel.value = s[key];
        sel.addEventListener("change", function () { var c = {}; c[key] = sel.value; send(c); });
        return field(label, sel);
      };
      var time = function (label, key) {
        var i = textInput("time", s[key], 0, label);
        i.disabled = lkBusy;
        i.addEventListener("change", function () { if (!i.value) return; var c = {}; c[key] = i.value; send(c); });
        return field(label, i);
      };
      var sun = button("Sunrise and Sunset", "", function () { send({ mode: "sun" }); }), fixed = button("Fixed Times", "", function () { send({ mode: "fixed" }); });
      sun.setAttribute("aria-pressed", String(s.mode === "sun"));
      fixed.setAttribute("aria-pressed", String(s.mode === "fixed"));
      sun.disabled = fixed.disabled = lkBusy;
      kids(box, [pick("Theme by Day", "day"), pick("Theme at Night", "night"), kids(el("div", "hl-chips"), [sun, fixed])]);
      if (s.mode === "sun") box.appendChild(el("p", "hl-note", s.hasPlace ? "Uses the city of the weather card" + (s.city ? " (" + s.city + ")" : "") + (s.sunrise ? ". Today: sunrise " + s.sunrise + ", sunset " + s.sunset + "." : ".") : "No city is set for the weather card yet. Choose one in the control panel first, or use fixed times."));
      else kids(box, [time("Day starts at", "dayAt"), time("Night starts at", "nightAt")]);
      box.appendChild(el("p", "hl-note", "When this is saved, the dashboard switches to the day or night theme right away. A theme you choose yourself stays until the next switch."));
    }
    return box;
  }
  function lkDraw() {
    if (!lkBody) return;
    lkBody.replaceChildren();
    if (!lk) { lkBody.appendChild(el("p", "hl-note", "Loading...")); return; }
    var tiles = el("div", "hl-themes");
    lk.themes.forEach(function (t) { tiles.appendChild(lkTile(t, function () { lkAsk("look-theme", { theme: t.id }); })); });
    var pic = el("input"), picRow = el("label", "hl-check");
    pic.type = "checkbox";
    pic.checked = lk.pic;
    pic.disabled = lkBusy;
    pic.setAttribute("aria-label", "Also change the background picture");
    pic.addEventListener("change", function () { lkAsk("look-pic", { on: pic.checked }); });
    kids(picRow, [pic, el("span", "", "Also change the background picture")]);
    var make = button("Make a Theme from These Settings...", "", lkMake);
    make.disabled = lkBusy;
    kids(lkBody, [el("p", "hl-note", "Choose a theme to see it on this page. It is kept when you press Save, and Cancel puts the page back."), tiles, picRow]);
    if (lk.mine.length) {
      var mine = el("div", "hl-themes");
      lk.mine.forEach(function (t) { mine.appendChild(lkMine(t)); });
      kids(lkBody, [el("h3", "", "Your Themes"), mine]);
    }
    kids(lkBody, [make, el("h3", "", "Day and Night"), lkSched()]);
  }
  function lkOpen() {
    if (!mode || lkOn) return;
    lkOn = true;
    lkDrawer = el("aside", "hl-dlg hl-look");
    lkDrawer.id = "hl-look";
    lkDrawer.setAttribute("role", "region");
    lkDrawer.setAttribute("aria-label", "Look");
    var head = el("div", "hl-look-head"), close = button("Close", "", lkClose);
    kids(head, [el("h2", "", "Look"), close]);
    lkBody = el("div", "hl-look-body");
    kids(lkDrawer, [head, lkBody]);
    copyVars(lkDrawer);
    document.body.appendChild(lkDrawer);
    lkPlace();
    lkBtn.setAttribute("aria-pressed", "true");
    lkDraw();
    call("look").then(function (r) { lk = r; refresh(); lkDraw(); }).catch(function (err) { say(err.message, true); lkClose(); });
  }
  function lkClose() {
    if (!lkOn) return;
    lkOn = false;
    if (lkDrawer) lkDrawer.remove();
    lkDrawer = lkBody = null;
    lkBtn.setAttribute("aria-pressed", "false");
    lkBtn.focus();
  }
  function lkBar() {
    lkBtn = el("button", "hl-lookbtn", "Look");
    lkBtn.type = "button";
    lkBtn.hidden = true;
    lkBtn.setAttribute("aria-pressed", "false");
    lkBtn.title = "Change the theme and the look of this page";
    lkBtn.addEventListener("click", function () { if (lkOn) lkClose(); else lkOpen(); });
    window.addEventListener("scroll", lkPlace, { passive: true });
    wrap.appendChild(lkBtn);
  }
  // The drawer starts below the tab bar, where the Look button is, and ends just above the bottom bar, which grows when its message is long.
  function lkPlace() {
    if (!lkDrawer || bar.hidden) return;
    var low = bar.getBoundingClientRect().top, tabs = document.getElementById("tabs"), high = tabs ? tabs.getBoundingClientRect().bottom + 8 : 16;
    if (low > 0) lkDrawer.style.bottom = Math.max(8, window.innerHeight - low + 10) + "px";
    lkDrawer.style.top = Math.max(16, Math.min(high, window.innerHeight * 0.5)) + "px";
  }
  function lkDrawBar() { if (lkBtn) { lkBtn.hidden = !mode; lkBtn.disabled = busy; } lkPlace(); }
  function lkSave() { return lkChanged() ? call("look-save") : null; }
