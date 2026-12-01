  // The Look drawer. The panel keeps the colors and the picture as a draft and previews them on this page. They are written with Save, together with the moves.
  var lk = null, lkDrawer = null, lkBody = null, lkBusy = false, lkOn = false, lkBtn = null;
  function lkChanged() { return !!(lk && (lk.changed || lkHasPending())); }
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
  // Sliders, colors and chips send their value at once, and several values that follow each other are sent as one request. The panel previews them on this page.
  var lkPend = {}, lkFlying = false, lkSec = "themes";
  function lkHasPending() { return Object.keys(lkPend).length > 0; }
  function lkSet(key, value, redraw) {
    if (key === "tabs") { lkPend.tabs = Object.assign(lkPend.tabs || {}, value); lk.values.tabs = Object.assign({}, lk.values.tabs, value); }
    else { lkPend[key] = value; lk.values[key] = value; }
    lk.changed = true;
    refresh();
    lkFlush(redraw);
  }
  function lkFlush(redraw) {
    if (lkFlying || !lkHasPending()) return;
    var batch = lkPend;
    lkPend = {};
    lkFlying = true;
    call("look-set", { values: batch }).then(function (r) {
      lkFlying = false;
      lk.changed = r.changed || lkHasPending();
      refresh();
      if (redraw) lkDraw();
      lkFlush();
    }).catch(function (err) {
      lkFlying = false;
      lkPend = {};
      say(err.message, true);
      call("look").then(function (r) { lk = r; refresh(); lkDraw(); });
    });
  }
  // Save waits for the last value to reach the panel.
  function lkIdle() {
    return new Promise(function (ok) { (function wait() { if (!lkFlying && !lkHasPending()) ok(); else setTimeout(wait, 40); })(); });
  }
  function lkChip(text, on, fn) {
    var b = button(text, "", fn);
    b.setAttribute("aria-pressed", String(!!on));
    return b;
  }
  function lkSlider(label, key, lo, hi, step, unit, hint) {
    var val = el("span", "hl-val", lk.values[key] + unit), inp = el("input");
    inp.type = "range";
    inp.min = lo;
    inp.max = hi;
    inp.step = step;
    inp.value = lk.values[key];
    inp.setAttribute("aria-label", label);
    inp.addEventListener("input", function () { var n = Number(inp.value); val.textContent = n + unit; lkSet(key, n); });
    return kids(el("div", "hl-fld"), [kids(el("div", "hl-slider-h"), [el("span", "hl-fld-l", label), val]), inp, hint ? el("span", "hl-fld-h", hint) : null]);
  }
  function lkColor(label, key, hint, swatches) {
    var pick = textInput("color", lk.values[key], 0, label), hex = textInput("text", lk.values[key], 7, label + " (hex code)"), sw = el("div", "hl-swatches");
    function put(v) { pick.value = v; hex.value = v; lkSet(key, v); }
    pick.addEventListener("input", function () { put(pick.value); });
    hex.addEventListener("input", function () { var v = hex.value.trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v) && v !== lk.values[key]) { pick.value = v; lkSet(key, v); } });
    hex.addEventListener("change", function () { var v = hex.value.trim().toLowerCase(); hex.value = /^#[0-9a-f]{6}$/.test(v) ? v : lk.values[key]; });
    swatches.forEach(function (c) {
      var b = el("button", "hl-swatch");
      b.type = "button";
      b.style.background = c;
      b.title = c;
      b.setAttribute("aria-label", "Use " + c);
      b.addEventListener("click", function () { put(c); });
      sw.appendChild(b);
    });
    return kids(el("div", "hl-fld"), [el("span", "hl-fld-l", label), kids(el("div", "hl-colorrow"), [pick, hex]), sw, hint ? el("span", "hl-fld-h", hint) : null]);
  }
  function lkChoice(label, hint, options) { return kids(el("div", "hl-fld"), [el("span", "hl-fld-l", label), kids(el("div", "hl-chips"), options), hint ? el("span", "hl-fld-h", hint) : null]); }
  function lkColors() {
    var v = lk.values, tint = v.glassTint !== false, box = el("div");
    var nowTint = function (on) { return function () { lkSet("glassTint", on, true); }; };
    kids(box, [
      lkColor("Main Color", "accent", "The color of the active tab, bars and icons, and of the edge of a card you point at when the card has no color of its own.", ["#8ab4ff", "#5ec8ff", "#7ee0a0", "#ffa66b", "#ff8fb5", "#c9a0ff", "#ffd36b", "#c3cad6"]),
      lkColor("Glass Color", "glass", "The tint of every card and tile (only when Card Tint is on).", ["#0d121e", "#06141f", "#07150d", "#1c0f12", "#1a0c16", "#111214"]),
      lkColor("Text Color", "text", "The names and numbers on cards, tiles and bookmarks. Choose a light color on a dark picture and a dark color on a bright one.", ["#eef2f9", "#ffffff", "#fff6ee", "#f2fcff", "#fff2f7", "#1a2233"]),
      lkColor("Smaller Text Color", "muted", "The descriptions and labels under the names.", ["#a9b4c7", "#dde8f8", "#ecd0bf", "#bcdbe8", "#efcadb", "#4a5568"]),
      lkChoice("Card Tint", "No Tint removes the colored glass layer from the cards, so only the blur remains. Colors set for single cards are kept.", [lkChip("Tint On", tint, nowTint(true)), lkChip("No Tint", !tint, nowTint(false))])]);
    if (tint) {
      kids(box, [lkChoice("Glass Style", "Transparent glass lets the picture and the colors of the cards show through.", [lkChip("Tinted", !v.glassClear, function () { lkSet("glassClear", false, true); }), lkChip("Transparent", !!v.glassClear, function () { lkSet("glassClear", true, true); })]),
        v.glassClear ? lkSlider("How Transparent", "glassLevel", 0, 100, 1, "%", "A higher value is clearer. 100% is plain frosted glass with no tint.") : lkSlider("How Solid the Glass Is", "glassOpacity", 0, 100, 1, "%", "A low value shows the picture through the cards. A high value makes them solid.")]);
    }
    kids(box, [
      lkSlider("Shine on the Glass Edge", "glassRim", 0, 100, 1, "%", "A thin bright line around the glass. 0% turns it off."),
      lkSlider("Raised Glass Edge", "glassBevel", 0, 100, 1, "%", "A rounded, raised edge with a soft shadow, like thick glass. It looks best on light glass. 0% turns it off."),
      lkSlider("Glow Around Cards", "glow", 0, 100, 1, "%", "A soft glow in the color of each card. 0% turns it off."),
      lkChoice("Light or Dark Look", "Light changes the shadows, the lines and the layer over the picture to suit light glass. Also set the text colors to dark colors.", [lkChip("Dark", v.tone !== "light", function () { lkSet("tone", "dark", true); }), lkChip("Light", v.tone === "light", function () { lkSet("tone", "light", true); })]),
      lkChoice("Text Style", "Uses a font that is already on the device that shows the dashboard, so it can look different on another device.", [["default", "Dashboard Default"], ["apple", "Apple"], ["windows", "Windows"], ["mono", "Monospace"], ["rounded", "Rounded"]].map(function (f) {
        return lkChip(f[1], (v.font || "default") === f[0], function () { lkSet("font", f[0], true); });
      })),
      lkSlider("How Strong the Colors Are", "paintStrength", 0, 100, 1, "%", "How strong the colors of the cards, tiles and bookmarks are."),
      lkSlider("Card Depth", "cardDepth", 0, 100, 1, "%", "A darker shade of each card's own color under the bright color. 0% turns it off."),
      el("h3", "", "Color of Each Tab"),
      el("p", "hl-note", "Only the tab that is open shows its color in the preview. The other tabs show theirs after Save.")]);
    lk.tabNames.forEach(function (name) {
      var cur = v.tabs[name] || v.accent, pick = textInput("color", cur, 0, "Color of the tab " + name), row = el("div", "hl-tabrow");
      pick.addEventListener("input", function () { var t = {}; t[name] = pick.value; lkSet("tabs", t); });
      var reset = button("Use Main Color", "", function () { var t = {}; t[name] = lk.values.accent; lkSet("tabs", t, true); });
      kids(row, [pick, el("span", "hl-grow", name), reset]);
      box.appendChild(row);
    });
    return box;
  }
  function lkShape() {
    return kids(el("div"), [
      lkSlider("How Round the Corners Are", "radius", 0, 40, 1, " px"),
      lkSlider("Brightness of the Card Edge", "edge", 0, 60, 0.5, "%"),
      lkSlider("Space at the Left and Right", "side", 0, 120, 2, " px"),
      lkSlider("Darkness Over the Picture", "veil", 0, 100, 1, "%", "A dark layer between the picture and the cards that keeps the text readable. 0% shows the picture as it is."),
      el("p", "hl-note", "The height of the music player is changed on the dashboard itself, with the small arrows button next to the shrink button on the player.")]);
  }
  function lkThemes() {
    var tiles = el("div", "hl-themes"), box = el("div");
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
    kids(box, [el("p", "hl-note", "Choose a theme to see it on this page. It is kept when you press Save, and Cancel puts the page back."), tiles, picRow]);
    if (lk.mine.length) {
      var mine = el("div", "hl-themes");
      lk.mine.forEach(function (t) { mine.appendChild(lkMine(t)); });
      kids(box, [el("h3", "", "Your Themes"), mine]);
    }
    kids(box, [make, el("h3", "", "Day and Night"), lkSched()]);
    return box;
  }
  var LKSECTIONS = [["themes", "Themes", lkThemes], ["colors", "Colors", lkColors], ["shape", "Shape", lkShape]];
  function lkReset() {
    lkConfirm("Reset All Settings?", "Colors, glass, shapes, names, logo and card and label colors return to the defaults. The picture, cards and layout are unchanged. Look changes that are not saved yet are dropped. It is written right away, and Undo in the control panel restores the previous settings.", "Reset All Settings", function () {
      lkPend = {};
      lkAsk("look-reset", {}, function () { say("All settings are back to the defaults. Undo is in the control panel."); });
    });
  }
  function lkDraw() {
    if (!lkBody) return;
    var keep = lkBody.scrollTop;
    lkBody.replaceChildren();
    if (!lk) { lkBody.appendChild(el("p", "hl-note", "Loading...")); return; }
    var nav = el("nav", "hl-looknav");
    nav.setAttribute("aria-label", "Look sections");
    LKSECTIONS.forEach(function (s) {
      var b = lkChip(s[1], lkSec === s[0], function () { lkSec = s[0]; lkDraw(); lkBody.scrollTop = 0; });
      b.disabled = lkBusy;
      nav.appendChild(b);
    });
    var cur = LKSECTIONS.filter(function (s) { return s[0] === lkSec; })[0] || LKSECTIONS[0];
    var reset = button("Reset All Settings", "hl-bad", lkReset);
    reset.disabled = lkBusy;
    kids(lkBody, [nav, cur[2](), kids(el("div", "hl-actions"), [reset])]);
    lkBody.scrollTop = keep;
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
  function lkSave() { return lkIdle().then(function () { return lkChanged() ? call("look-save") : null; }); }
