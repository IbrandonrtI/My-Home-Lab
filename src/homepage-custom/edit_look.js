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
  // Maps (the tab colors and the colors of single cards, bookmarks and labels) are sent as the entries that changed. A color of null takes an entry away.
  var LKMAPS = { tabs: 1, cards: 1, links: 1, labels: 1 };
  function lkMerge(map, change, parts) {
    Object.keys(change).forEach(function (n) {
      if (!parts) { if (change[n] === null) delete map[n]; else map[n] = change[n]; return; }
      var one = Object.assign({}, map[n]);
      Object.keys(change[n]).forEach(function (p) { if (change[n][p] === null) delete one[p]; else one[p] = change[n][p]; });
      if (Object.keys(one).length) map[n] = one; else delete map[n];
    });
  }
  function lkSet(key, value, redraw) {
    if (key === "background") { lkPend.background = Object.assign(lkPend.background || {}, value); Object.assign(lk.bg, value); }
    else if (LKMAPS[key]) {
      lkPend[key] = lkPend[key] || {};
      if (key === "labels") Object.keys(value).forEach(function (name) { lkPend[key][name] = Object.assign({}, lkPend[key][name], value[name]); }); else Object.assign(lkPend[key], value);
      lkMerge(lk.values[key], value, key === "labels");
    }
    else if (key === "names") {
      lkPend.names = Object.assign(lkPend.names || {}, value);
      Object.keys(value).forEach(function (n) {
        var t = value[n].replace(/\s+/g, " ").trim(), was = lk.shipped.filter(function (x) { return x.key === n; })[0];
        if (!t || (was && t === was.name)) delete lk.values.names[n]; else lk.values.names[n] = t;
      });
    }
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
  function lkRange(label, now, put, lo, hi, step, show, hint) {
    var val = el("span", "hl-val", show(now)), inp = el("input");
    inp.type = "range";
    inp.min = lo;
    inp.max = hi;
    inp.step = step;
    inp.value = now;
    inp.setAttribute("aria-label", label);
    inp.addEventListener("input", function () { var n = Number(inp.value); val.textContent = show(n); put(n); });
    return kids(el("div", "hl-fld"), [kids(el("div", "hl-slider-h"), [el("span", "hl-fld-l", label), val]), inp, hint ? el("span", "hl-fld-h", hint) : null]);
  }
  function lkSlider(label, key, lo, hi, step, unit, hint) {
    return lkRange(label, lk.values[key], function (n) { lkSet(key, n); }, lo, hi, step, function (n) { return n + unit; }, hint);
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
  // The picture. An upload is written at once, as in the control panel, so it waits until the other changes are saved.
  function lkBackground() {
    var b = lk.bg, box = el("div"), pic = el("div", "hl-pic"), file = el("input"), addr = textInput("url", "", 0, "Picture address");
    if (b.shown) pic.style.backgroundImage = 'url("' + b.shown.replace(/"/g, "%22") + '")';
    file.type = "file";
    file.hidden = true;
    file.accept = "image/jpeg,image/png,image/webp,image/gif,image/avif";
    file.addEventListener("change", function () {
      var f = file.files[0];
      file.value = "";
      if (!f) return;
      if (dirty || lkChanged()) { unsaved(); return; }
      if (f.size > 14 * 1024 * 1024) { say("That picture is larger than 14 MB. Choose a smaller one.", true); return; }
      say("Sending the picture...");
      lkAsk("bg-upload", { file: f }, function (r) {
        if (!r.reload) return;
        try { window.sessionStorage.setItem(AGAIN, "Picture saved. Undo is in the control panel."); } catch (e) {  }
        leaving = true;
        say(r.restarting ? "The picture is saved. The dashboard restarts for about 10 seconds, then the page reloads." : "The picture is saved. The page reloads in a moment.");
        setTimeout(reloadOnFreshPage, 600);
      });
    });
    var up = button("Upload a Picture...", "hl-main", function () { file.click(); }), use = button("Use This Address", "", function () { lkAsk("bg-url", { url: addr.value.trim() }, function () { say("Press Save to keep the picture."); }); });
    up.disabled = use.disabled = lkBusy;
    var shown = b.blurs, at = Math.max(0, shown.map(function (x) { return x[0]; }).indexOf(b.blur));
    kids(box, [el("p", "hl-note", "The picture behind the cards. A picture from a web address is kept with Save. An uploaded picture is written at once, and the dashboard restarts for about 10 seconds."), pic,
      kids(el("div", "hl-actions"), [file, up]),
      el("p", "hl-fld-h", "JPG, PNG, WebP, GIF or AVIF, up to 14 MB. Press Save or Cancel before you upload."),
      b.mounted === false ? el("p", "hl-note hl-bad-note", "The dashboard cannot see its pictures folder yet, so an uploaded picture will not show. Run: sudo homelab-setup upgrade") : null,
      kids(el("div", "hl-fld"), [el("span", "hl-fld-l", "Or Use a Picture from the Web"), addr]), use,
      el("h3", "", "How the Picture Looks Behind the Cards"),
      lkRange("Picture Blur", at, function (n) { lkSet("background", { blur: shown[n][0] }); }, 0, shown.length - 1, 1, function (n) { return shown[n][1]; }, "None keeps the picture sharp. Very Huge makes it very soft."),
      lkRange("Picture Brightness", b.brightness, function (n) { lkSet("background", { brightness: n }); }, 0, 100, 1, function (n) { return n + "%"; }, "A low value makes the picture darker, so the text is easier to read."),
      lkRange("Picture Color", b.saturate, function (n) { lkSet("background", { saturate: n }); }, 0, 100, 1, function (n) { return n + "%"; }, "Low turns the picture toward gray."),
      lkRange("How Much Picture Shows", b.opacity, function (n) { lkSet("background", { opacity: n }); }, 0, 100, 1, function (n) { return n + "%"; }, "A higher value shows more of the picture. A lower value covers it with the dark layer.")]);
    var back = button("Restore Default Sliders", "", function () { delete lkPend.background; lkAsk("bg-defaults", {}, function () { say("The sliders are back at their defaults. Press Save to keep the change."); }); });
    back.disabled = lkBusy;
    box.appendChild(back);
    return box;
  }
  // The colors of single cards, tiles, bookmarks and group labels, as on the control panel's Look screen.
  var lkFollow = [], lkOpenList = {};
  function lkList(d, title) {
    d.open = !!lkOpenList[title];
    d.addEventListener("toggle", function () { lkOpenList[title] = d.open; });
    return d;
  }
  function lkBadge(text, dim) { return el("span", "hl-badge" + (dim ? " hl-dim" : ""), text); }
  function lkPaintRow(map, key, name, sub, def) {
    var v = lk.values, badge = el("span"), reset = button("Reset", "", function () { var c = {}; c[key] = null; lkSet(map, c); show(); }), pick = textInput("color", "#8ab4ff", 0, "Color of " + name);
    function base() { return v.paintAll || def || "#8ab4ff"; }
    function show() {
      var set = !!v[map][key];
      badge.textContent = set ? "Custom" : (v.paintAll ? "All Color" : "Default");
      badge.className = "hl-badge" + (set ? "" : " hl-dim");
      reset.disabled = !set;
      pick.value = v[map][key] || base();
    }
    pick.addEventListener("input", function () { var c = {}; c[key] = pick.value; lkSet(map, c); show(); });
    lkFollow.push(show);
    show();
    return kids(el("div", "hl-prow"), [kids(el("div", "hl-ptxt"), [el("b", "", name), sub ? el("span", "", sub) : null]), badge, pick, reset]);
  }
  function lkPaintSection(title, hint, items, map, keyOf, subOf) {
    if (!items.length) return null;
    var d = lkList(el("details", "hl-paint"), title), sum = el("summary"), bulk = "#8ab4ff", all = textInput("color", bulk, 0, "One color for all in " + title);
    all.addEventListener("input", function () { bulk = all.value; });
    var rows = el("div");
    items.forEach(function (it) { rows.appendChild(lkPaintRow(map, keyOf(it), it.name, subOf(it), it.color)); });
    var apply = button("Apply", "", function () { var c = {}; items.forEach(function (it) { c[keyOf(it)] = bulk; }); lkSet(map, c); lkFollow.forEach(function (f) { f(); }); });
    var none = button("Set All to Default", "", function () { var c = {}; items.forEach(function (it) { c[keyOf(it)] = null; }); lkSet(map, c); lkFollow.forEach(function (f) { f(); }); });
    kids(sum, [el("b", "", title), lkBadge(String(items.length), false)]);
    kids(d, [sum, el("p", "hl-note", hint), kids(el("div", "hl-prow hl-bulk"), [el("span", "hl-fld-l", "One Color for All Below"), all, apply, none]), rows]);
    return d;
  }
  function lkPaintLabels() {
    var v = lk.values, P = lk.paint, d = lkList(el("details", "hl-paint"), "Labels"), sum = el("summary"), rows = el("div"), bt = "#eef2f9", bi = "#c9d6f2";
    var part = function (name, key, text, def) {
      var pick = textInput("color", "#ffffff", 0, text + " color of " + name), reset = button("Reset", "", function () { var c = {}, o = {}; o[key] = null; c[name] = o; lkSet("labels", c); show(); });
      function show() { var set = !!(v.labels[name] || {})[key]; reset.disabled = !set; pick.value = (v.labels[name] || {})[key] || def; }
      pick.addEventListener("input", function () { var c = {}, o = {}; o[key] = pick.value; c[name] = o; lkSet("labels", c); show(); });
      show();
      return kids(el("span", "hl-lpart"), [el("span", "hl-fld-h", text), pick, reset]);
    };
    P.labels.forEach(function (name) { rows.appendChild(kids(el("div", "hl-prow"), [kids(el("div", "hl-ptxt"), [el("b", "", name)]), part(name, "text", "Text", "#eef2f9"), part(name, "icon", "Icon", "#c9d6f2")])); });
    var t = textInput("color", bt, 0, "Text color for all labels"), i = textInput("color", bi, 0, "Icon color for all labels");
    t.addEventListener("input", function () { bt = t.value; });
    i.addEventListener("input", function () { bi = i.value; });
    var apply = button("Apply", "", function () { var c = {}; P.labels.forEach(function (n) { c[n] = { text: bt, icon: bi }; }); lkSet("labels", c, true); });
    var none = button("Set All to Default", "", function () { var c = {}; P.labels.forEach(function (n) { c[n] = { text: null, icon: null }; }); lkSet("labels", c, true); });
    kids(sum, [el("b", "", "Labels"), lkBadge(String(P.labels.length), false)]);
    kids(d, [sum, el("p", "hl-note", "The names above each row of cards. Choose a color for the text and for the small icon next to it."),
      kids(el("div", "hl-prow hl-bulk"), [el("span", "hl-fld-l", "One Color for All Labels"), kids(el("span", "hl-lpart"), [el("span", "hl-fld-h", "Text"), t]), kids(el("span", "hl-lpart"), [el("span", "hl-fld-h", "Icon"), i]), apply, none]), rows,
      lkChoice("Icon Style", "How the small icon next to every label looks.", [["plain", "Plain Icon"], ["circle", "Circle Badge"], ["square", "Rounded Square Badge"], ["ring", "Glowing Ring"]].map(function (x) {
        return lkChip(x[1], v.labelIcon === x[0], function () { lkSet("labelIcon", x[0], true); });
      }))]);
    return d;
  }
  // A color chosen for a single item wins over One Color for Everything, so the drawer offers to clear them once.
  var lkAskedSingles = false;
  function lkClearSingles() {
    var v = lk.values, n = Object.keys(v.cards).length + Object.keys(v.links).length + Object.keys(v.labels).length, c = {}, l = {}, k = {};
    if (!n) return;
    lkAskedSingles = true;
    Object.keys(v.cards).forEach(function (x) { c[x] = null; });
    Object.keys(v.links).forEach(function (x) { k[x] = null; });
    Object.keys(v.labels).forEach(function (x) { l[x] = { text: null, icon: null }; });
    lkConfirm("Clear Single Colors?", n + (n === 1 ? " item has a color of its own" : " items have a color of their own") + ", and a single color wins over One Color for Everything. Clear them so everything takes this color? Cancel keeps them.", "Clear Single Colors", function () {
      if (Object.keys(c).length) lkSet("cards", c);
      if (Object.keys(k).length) lkSet("links", k);
      if (Object.keys(l).length) lkSet("labels", l);
      lkDraw();
    });
  }
  function lkPaint() {
    var v = lk.values, P = lk.paint, box = el("div"), badge = lkBadge(v.paintAll ? "On" : "Off", !v.paintAll), pick = textInput("color", v.paintAll || "#8ab4ff", 0, "One color for everything");
    var off = button("Turn Off", "", function () { lkAskedSingles = false; lkSet("paintAll", ""); pick.value = "#8ab4ff"; shown(); });
    function shown() {
      badge.textContent = v.paintAll ? "On" : "Off";
      badge.className = "hl-badge" + (v.paintAll ? "" : " hl-dim");
      off.disabled = !v.paintAll;
      lkFollow.forEach(function (f) { f(); });
    }
    lkFollow = [];
    pick.addEventListener("input", function () { lkSet("paintAll", pick.value); shown(); });
    pick.addEventListener("change", function () { if (v.paintAll && !lkAskedSingles) lkClearSingles(); });
    off.disabled = !v.paintAll;
    kids(box, [el("p", "hl-note", "Set a color for single cards, the calendar, the tiles of the Stats tab and the bookmarks of the Links tab: a tint, a colored edge and a soft glow. It works best with Transparent glass (see Colors). A theme already sets these."),
      lkChoice("Color Style", "Gradient: the color is strong on one side and fades out across the card. Solid: the same color across the whole card.", [["gradient", "Gradient"], ["solid", "Solid"]].map(function (x) {
        return lkChip(x[1], v.paintStyle === x[0], function () { lkSet("paintStyle", x[0], true); });
      })),
      kids(el("div", "hl-fld"), [el("span", "hl-fld-l", "One Color for Everything"), kids(el("div", "hl-colorrow"), [pick, badge, off]),
        el("span", "hl-fld-h", "Choose a color to give every card, tile and bookmark the same color. A color chosen for a single item below takes precedence.")]),
      lkPaintSection("Service Cards", "The cards of the Home tab.", P.cards, "cards", function (it) { return it.id; }, function (it) { return it.group; }),
      lkPaintSection("Stats Tiles", "The tiles of the Stats tab.", P.stats, "cards", function (it) { return it.id; }, function (it) { return it.group; }),
      lkPaintSection("Calendar", "The calendar and the list of coming events.", P.calendar, "cards", function (it) { return it.id; }, function (it) { return it.group; }),
      lkPaintSection("Bookmarks", "The bookmarks of the Links tab.", P.links, "links", function (it) { return it.name; }, function (it) { return it.group; }),
      lkPaintLabels()]);
    return box;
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
  // Motion and icons.
  function lkMotion() {
    var v = lk.values;
    return kids(el("div"), [
      lkChoice("Motion", "Cards lift when pointed at, a soft light follows the pointer, a slow glow drifts behind the cards, status dots pulse and numbers count up. Lively makes all of it larger and slower. Off turns all of it off. A device that is set to reduce motion always gets Off.",
        [["off", "Off"], ["subtle", "Subtle"], ["lively", "Lively"]].map(function (m) { return lkChip(m[1], (v.motion || "subtle") === m[0], function () { lkSet("motion", m[0], true); }); })),
      lkChoice("Icons", "Glass Plates puts every icon on the same rounded glass tile, so icons of different shapes and colors look like a set. Plain shows the icons as they are.",
        [lkChip("Glass Plates", (v.iconStyle || "plate") === "plate", function () { lkSet("iconStyle", "plate", true); }), lkChip("Plain", v.iconStyle === "none", function () { lkSet("iconStyle", "none", true); })])]);
  }
  // The row of icons next to the search icon.
  function lkQuick() {
    var v = lk.values, mode = v.dockMode || "auto", box = el("div");
    kids(box, [lkChoice("Quick Launch", "A row of icons in the bar next to the search icon that opens a service with one click. Most Visited starts with Jellyfin, Immich, Nextcloud, FileBrowser and Portainer, then moves the services you open most often to the front (counted in this browser only). Choose Cards lets you pick up to 12, in the order you tick them. Off hides the row and its three-dot menu. The three-dot menu at the end of the row lets you add your own links and reorder the icons in this browser. It is not shown on a phone.",
      [["auto", "Most Visited"], ["custom", "Choose Cards"], ["off", "Off"]].map(function (m) { return lkChip(m[1], mode === m[0], function () { lkSet("dockMode", m[0], true); }); }))]);
    box.appendChild(el("p", "hl-note", "The row changes on the dashboard after you press Save."));
    if (mode !== "custom") return box;
    var offered = lk.paint.cards.filter(function (c) { return lk.dockSkip.indexOf(c.id) < 0; }), known = offered.map(function (c) { return c.id; });
    offered.forEach(function (c) {
      var on = v.dock.indexOf(c.id) >= 0, row = el("label", "hl-check"), inp = el("input"), t = el("span");
      inp.type = "checkbox";
      inp.checked = on;
      inp.setAttribute("aria-label", c.name);
      inp.addEventListener("change", function () {
        var cur = v.dock.filter(function (id) { return known.indexOf(id) >= 0; });
        if (inp.checked) {
          if (cur.length >= 12) { inp.checked = false; say("Up to 12 cards can be in quick launch.", true); return; }
          cur.push(c.id);
        } else cur.splice(cur.indexOf(c.id), 1);
        lkSet("dock", cur);
      });
      kids(t, [document.createTextNode(c.name + "  "), el("span", "hl-fld-h", c.group)]);
      kids(row, [inp, t]);
      box.appendChild(row);
    });
    return box;
  }
  // The names of the two drives, and the name at the top of the page.
  var LKNAMEBAD = /[\x00-\x1f\x7f"\\<>{}`]/;
  var lkWarned = false;
  function lkNameField(label, hint, shown, now, send) {
    var inp = textInput("text", now, 24, label);
    inp.placeholder = shown;
    inp.addEventListener("input", function () {
      if (LKNAMEBAD.test(inp.value)) { lkWarned = true; say("A name cannot have these characters:  \" \\ < > { } `  or line breaks.", true); return; }
      if (lkWarned) { lkWarned = false; say(hintNow()); }
      send(inp.value);
    });
    return kids(el("div", "hl-fld"), [el("span", "hl-fld-l", label), inp, hint ? el("span", "hl-fld-h", hint) : null]);
  }
  function lkNames() {
    var v = lk.values, box = el("div"), hints = { main: "The first drive: shown on its tile at the top and in the Stats tab.", backup: "The second drive. When it is not connected, its tile shows “Connect”, then this name, then “Drive”." };
    lk.shipped.forEach(function (n) {
      box.appendChild(lkNameField(n.label, hints[n.key], n.name, v.names[n.key] || "", function (t) { var c = {}; c[n.key] = t; lkSet("names", c); }));
    });
    var restore = button("Restore Original Names", "", function () {
      var c = {};
      lk.shipped.forEach(function (n) { c[n.key] = ""; });
      if (lkWarned) { lkWarned = false; say(hintNow()); }
      lkSet("names", c, true);
    });
    var show = el("label", "hl-check"), tick = el("input");
    tick.type = "checkbox";
    tick.checked = v.hello !== false;
    tick.setAttribute("aria-label", "Show the name at the top of the page");
    tick.addEventListener("change", function () { lkSet("hello", tick.checked, true); });
    kids(show, [tick, el("span", "", "Show a Name")]);
    var who = lkNameField("Name at the Top of the Page", "Leave it empty to use the admin name from the installer, or the account the panel runs as.", lk.helloDefault || "Your name", v.helloName || "", function (t) { lkSet("helloName", t); });
    who.querySelector("input").disabled = v.hello === false;
    kids(box, [kids(el("div", "hl-actions"), [restore]), el("h3", "", "Top of the Page"), show, who, el("p", "hl-note", "The name at the top of the page changes on the dashboard after you press Save. To show a logo beside it, use the Logo section.")]);
    return box;
  }
  // The logo at the top left. The picture, its size and its link are a draft like the colors. Ready-made logos and pictures are made by the panel.
  var lkLogoPick = { i: -1, src: "" }, lkLogoColor = "";
  var LKWEB = /^https?:\/\/[^\s"'<>\\]+$/;
  function lkLogoSet(change, redraw) {
    var cur = Object.assign({}, lk.values.logo);
    Object.keys(change).forEach(function (k) { if (change[k] === null) delete cur[k]; else cur[k] = change[k]; });
    lkSet("logo", cur, redraw);
  }
  // A saved ready-made logo has its name back after a reload: the panel keeps which logo and color made the picture, and the picture is drawn again to check it is still the same.
  var lkArtKey = "";
  function lkLogoVerify(lg) {
    var a = lg.art, key = a.i + ":" + a.color + ":" + lg.src.length;
    if (lkArtKey === key) return;
    lkArtKey = key;
    call("logo-art", { i: a.i, color: a.color }).then(function (r) {
      if (r.src !== ((lk && lk.values.logo) || {}).src) return;
      lkLogoPick = { i: a.i, name: r.name, src: r.src };
      if (lkSec === "logo") lkDraw();
    }).catch(function () {  });
  }
  function lkLogo() {
    var lg = lk.values.logo || {}, has = !!lg.src, on = has && !lg.off, box = el("div"), color = lkLogoColor || lk.values.accent;
    var known = has && lkLogoPick.src === lg.src && lkLogoPick.i >= 0;
    if (has && !known && lg.art) lkLogoVerify(lg);
    var now = el("div", "hl-logo-now");
    if (has) { var im = el("img"); im.alt = ""; im.src = lg.src; im.style.opacity = on ? "1" : "0.4"; now.appendChild(im); }
    kids(now, [el("span", "hl-fld-h", !has ? "No logo chosen" : (known ? lkLogoPick.name : "Your picture") + (on ? "" : " (hidden)"))]);
    var show = el("label", "hl-check"), tick = el("input");
    tick.type = "checkbox";
    tick.checked = on;
    tick.disabled = !has;
    tick.setAttribute("aria-label", "Show the logo at the top of the page");
    tick.addEventListener("change", function () { lkLogoSet({ off: tick.checked ? null : true }, true); });
    kids(show, [tick, el("span", "", "Show the Logo")]);
    kids(box, [el("p", "hl-note", "The logo shows at the top left of the dashboard, on its own or beside the name (see Names). It shows on this page now, and Save keeps it."), now, show]);
    var tiles = el("div", "hl-logo-tiles"), pick = textInput("color", color, 0, "Color of the ready-made logos"), buttons = [];
    var names = [];
    function draw(list) {
      list.forEach(function (t, i) {
        var b = buttons[i];
        if (!b) {
          b = el("button", "hl-logo-tile");
          b.type = "button";
          buttons[i] = b;
          b.addEventListener("click", function () {
            var chosen = lkLogoColor || lk.values.accent;
            call("logo-art", { i: i, color: chosen }).then(function (r) {
              lkLogoPick = { i: i, name: names[i], src: r.src };
              lkLogoSet({ src: r.src, off: null, art: { i: i, color: chosen } }, true);
              say("The logo is ready. Press Save to keep it.");
            }).catch(function (err) { say(err.message, true); });
          });
          tiles.appendChild(b);
        }
        names[i] = t.name;
        b.title = t.name;
        b.setAttribute("aria-label", "Use the " + t.name + " logo");
        b.setAttribute("aria-pressed", String(on && lkLogoPick.i === i && lkLogoPick.src === lg.src));
        b.replaceChildren();
        var img = el("img");
        img.alt = "";
        img.src = t.img;
        b.appendChild(img);
      });
    }
    function load(c) { call("logo-tiles", { color: c }).then(function (r) { draw(r.tiles); }).catch(function (err) { say(err.message, true); }); }
    pick.addEventListener("input", function () {
      lkLogoColor = pick.value;
      load(pick.value);
      if (lkLogoPick.i >= 0 && lkLogoPick.src === (lk.values.logo || {}).src) {
        call("logo-art", { i: lkLogoPick.i, color: pick.value }).then(function (r) { lkLogoPick.src = r.src; lkLogoSet({ src: r.src, art: { i: lkLogoPick.i, color: pick.value } }); }).catch(function () {  });
      }
    });
    load(color);
    var file = el("input"), addr = textInput("url", "", 0, "Address of a logo picture on the web");
    file.type = "file";
    file.hidden = true;
    file.accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";
    file.addEventListener("change", function () {
      var f = file.files[0];
      file.value = "";
      if (!f) return;
      call("logo-file", { file: f }).then(function (r) { lkLogoPick = { i: -1, src: r.src }; lkLogoSet({ src: r.src, off: null, art: null }, true); say("The logo is ready. Press Save to keep it."); }).catch(function (err) { say(err.message, true); });
    });
    var up = button("Choose a Picture from This Computer...", "hl-main", function () { file.click(); }), use = button("Use This Address", "", function () {
      var v = addr.value.trim();
      if (!LKWEB.test(v) || v.length > 600) { say("Type a web address that starts with http:// or https:// first.", true); return; }
      lkLogoPick = { i: -1, src: v };
      lkLogoSet({ src: v, off: null, art: null }, true);
      say("Press Save to keep it.");
    });
    kids(box, [el("h3", "", "Ready-Made Logos"), tiles, kids(el("div", "hl-colorrow"), [pick, el("span", "hl-fld-h", "Color of the ready-made logos")]),
      el("h3", "", "Your Own Picture"), kids(el("div", "hl-actions"), [file, up]), el("p", "hl-fld-h", "PNG, JPG, WebP, GIF or SVG, up to 15 MB. It is shrunk to fit."),
      kids(el("div", "hl-fld"), [el("span", "hl-fld-l", "Or Use a Picture from the Web"), addr]), use]);
    if (has) {
      var link = textInput("url", lg.link || "", 600, "Web address the logo opens");
      link.addEventListener("input", function () {
        var v = link.value.trim();
        if (v && !LKWEB.test(v)) { say("The link must be a web address that starts with http:// or https:// and has no spaces.", true); return; }
        lkLogoSet({ link: v || null });
      });
      kids(box, [el("h3", "", "Link and Size"), kids(el("div", "hl-fld"), [el("span", "hl-fld-l", "Web Address the Logo Opens"), link, el("span", "hl-fld-h", "Optional. Leave it empty for a logo that only shows.")]),
        lkRange("Logo Size", lg.size || 48, function (n) { lkLogoSet({ size: n === 48 ? null : n }); }, 24, 96, 2, function (n) { return n + " px"; })]);
    }
    return box;
  }
  // The time zone and the city for the clock and the weather. The panel writes them at once, as on its own Look screen.
  var lkLoc = null;
  function lkPlaceSection() {
    var L = lk.location, D = lkLoc || (lkLoc = { timeZone: L.timeZone, place: null }), box = el("div");
    var zone = textInput("text", D.timeZone, 60, "Time zone"), q = textInput("text", "", 60, "City for the weather card"), results = el("div", "hl-chips"), now = el("p", "hl-fld-h");
    zone.placeholder = "America/New_York";
    zone.setAttribute("list", "hl-zone-list");
    var zones = el("datalist");
    zones.id = "hl-zone-list";
    L.zones.forEach(function (z) { var o = el("option"); o.value = z; zones.appendChild(o); });
    var save = button("Save Time Zone and City", "hl-main", function () {
      lkAsk("place-save", { timeZone: D.timeZone && D.timeZone !== L.timeZone ? D.timeZone : undefined, place: D.place || undefined }, function () {
        lkLoc = null;
        lkDraw();
        say("Saved. Reload the dashboard to see the new time and weather. Undo is in the control panel.");
      });
    });
    function refreshBtn() {
      var changed = !!(D.timeZone && D.timeZone !== L.timeZone) || !!D.place;
      save.disabled = !changed || lkBusy;
      now.textContent = "Now: " + (L.city || "no city set") + (L.timeZone ? ", time zone " + L.timeZone : ", the clock uses the time zone of the browser") + (D.place ? "  ->  " + D.place.name + (D.place.region ? ", " + D.place.region : "") : "");
    }
    zone.addEventListener("input", function () { D.timeZone = zone.value.trim(); refreshBtn(); });
    function search() {
      var text = q.value.trim();
      if (!text) { say("Type the name of a city first.", true); return; }
      call("place-search", { q: text }).then(function (r) {
        results.replaceChildren();
        if (!r.places.length) { results.appendChild(el("span", "hl-fld-h", "No city with that name was found. Try the name alone, without a state or country.")); return; }
        r.places.forEach(function (p) {
          var label = p.name + (p.region ? ", " + p.region : "") + (p.country ? ", " + p.country : "");
          results.appendChild(lkChip(label, D.place && D.place.name === p.name && D.place.lat === p.lat, function () {
            D.place = p;
            refreshBtn();
            results.replaceChildren(el("span", "hl-fld-h", "Chosen: " + label));
          }));
        });
      }).catch(function (err) { say(err.message, true); });
    }
    q.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); search(); } });
    refreshBtn();
    kids(box, [el("p", "hl-note", "The installer found these from the internet connection. Change them here if they are wrong. This changes only the dashboard's clock and its weather card, and it is written at once, without Save."),
      kids(el("div", "hl-fld"), [el("span", "hl-fld-l", "Time Zone"), zone, zones, el("span", "hl-fld-h", "Start typing a region or city, for example America/Chicago or Europe/London, and choose one from the list.")]),
      kids(el("div", "hl-fld"), [el("span", "hl-fld-l", "City for the Weather Card"), kids(el("div", "hl-colorrow hl-cityrow"), [q, button("Search", "", search)]), results]),
      now, kids(el("div", "hl-actions"), [save])]);
    return box;
  }
  var LKSECTIONS = [["themes", "Themes", lkThemes], ["colors", "Colors", lkColors], ["shape", "Shape", lkShape], ["background", "Background", lkBackground], ["paint", "Card Colors", lkPaint], ["motion", "Motion and Icons", lkMotion], ["quick", "Quick Launch", lkQuick], ["names", "Names", lkNames], ["logo", "Logo", lkLogo], ["place", "Time Zone and City", lkPlaceSection]];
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
    lkLoc = null;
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
