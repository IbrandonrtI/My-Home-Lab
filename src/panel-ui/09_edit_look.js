// The Look drawer of Edit mode on the dashboard asks for these. The colors and the picture are previewed on the dashboard by the same messages the Customize panel sends, and the panel's own look code does the work.
function schedSaved() {
  const sc = S.schedule || {};
  return { mode: sc.mode || "sun", dayAt: sc.dayAt || "07:00", nightAt: sc.nightAt || "19:00", day: sc.dayTheme || "liquid", night: sc.nightTheme || "crystalnight" };
}
function schedState() {
  const sc = S.schedule || {}, W = scheduleStart();
  return { on: schedOn === null ? !!sc.enabled : schedOn, mode: W.mode, dayAt: W.dayAt, nightAt: W.nightAt, day: W.day, night: W.night,
    hasPlace: !!sc.hasPlace, city: sc.city || "", sunrise: sc.sunrise || "", sunset: sc.sunset || "", phase: sc.phase || "" };
}
function schedDirty() {
  const sc = S.schedule || {};
  if (schedOn === null && !schedW) return false;
  const on = schedOn === null ? !!sc.enabled : schedOn;
  return on !== !!sc.enabled || (on && !same(scheduleStart(), schedSaved()));
}
// The single settings of the look that the drawer can change, with what the panel accepts for each. The panel checks them again when it saves.
const EDIT_LOOK_NUMBERS = { radius: [0, 40], edge: [0, 60], side: [0, 120], veil: [0, 100], glassLevel: [0, 100], glassOpacity: [0, 100], glassRim: [0, 100], glassBevel: [0, 100], glow: [0, 100], paintStrength: [0, 100], cardDepth: [0, 100] };
const EDIT_LOOK_COLORS = ["accent", "glass", "text", "muted"];
const EDIT_LOOK_FLAGS = ["glassTint", "glassClear", "hello"];
const EDIT_LOOK_CHOICES = { tone: ["dark", "light"], font: ["default", "apple", "windows", "mono", "rounded"], paintStyle: ["gradient", "solid"], labelIcon: ["plain", "circle", "square", "ring"], motion: ["off", "subtle", "lively"], iconStyle: ["plate", "none"], dockMode: ["auto", "custom", "off"] };
const EDIT_NAME_BAD = /[\x00-\x1f\x7f"\\<>{}`]/;
const EDIT_NAME_MAX = 24;
// Cards that the quick launch row never shows, so they are not offered.
const DOCK_SKIP = ["navidrome-card", "downloaders-card"];
const EDIT_BG_NUMBERS = ["saturate", "brightness", "opacity"];
const EDIT_UPLOAD_MAX = 14 * 1024 * 1024;
const EDIT_LOGO_FILE_MAX = 15 * 1024 * 1024;
const EDIT_LOGO_DATA_MAX = 150000;
const EDIT_WEB = /^https?:\/\/[^\s"'<>\\]+$/;
const EDIT_LOGO_DATA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/]+={0,2}$/;
// The logo as the panel keeps it: a picture, and optionally "off", a link, a size and which ready-made logo (and color) made the picture. Anything else is refused.
function editLogo(x) {
  if (!x || typeof x !== "object" || Array.isArray(x) || Object.keys(x).some(k => !["src", "off", "link", "size", "art"].includes(k))) throw new Error("That request is not understood.");
  const src = typeof x.src === "string" ? x.src.trim() : null;
  if (src === null || (src && !((EDIT_WEB.test(src) && src.length <= 600) || (EDIT_LOGO_DATA.test(src) && src.length <= EDIT_LOGO_DATA_MAX)))) throw new Error("That logo picture cannot be used. Choose a PNG, JPG, WebP or GIF picture or a web address that starts with http:// or https://.");
  if (!src) return {};
  const out = { src };
  if (x.off !== undefined && typeof x.off !== "boolean") throw new Error("That value is not allowed.");
  if (x.off) out.off = true;
  if (x.art !== undefined && x.art !== null) {
    const a = x.art;
    if (!a || typeof a !== "object" || Array.isArray(a) || Object.keys(a).some(k => k !== "i" && k !== "color") || !Number.isInteger(a.i) || a.i < 0 || a.i >= LOGO_ART.length || typeof a.color !== "string" || !HEX6.test(a.color)) throw new Error("That request is not understood.");
    if (src.startsWith("data:")) out.art = { i: a.i, color: a.color.toLowerCase() };
  }
  if (x.link !== undefined && x.link !== "") {
    if (typeof x.link !== "string" || x.link.length > 600 || !EDIT_WEB.test(x.link.trim())) throw new Error("The logo link must be a web address that starts with http:// or https:// and has no spaces.");
    out.link = x.link.trim();
  }
  if (x.size !== undefined) {
    if (typeof x.size !== "number" || !Number.isInteger(x.size) || x.size < 24 || x.size > 96) throw new Error("The logo size must be from 24 to 96.");
    if (x.size !== 48) out.size = x.size;
  }
  return out;
}
const HEX6 = /^#[0-9a-f]{6}$/i;
function editLookValues() {
  const out = { tabs: Object.assign({}, lookW.tabs || {}), cards: Object.assign({}, lookW.cards || {}), links: Object.assign({}, lookW.links || {}), labels: clone(lookW.labels || {}), paintAll: lookW.paintAll || "" };
  for (const k of [...Object.keys(EDIT_LOOK_NUMBERS), ...EDIT_LOOK_COLORS, ...EDIT_LOOK_FLAGS, ...Object.keys(EDIT_LOOK_CHOICES)]) out[k] = lookW[k];
  out.names = Object.assign({}, lookW.names || {});
  out.logo = clone(lookW.logo || {});
  out.helloName = lookW.helloName || "";
  out.dock = Array.isArray(lookW.dock) ? lookW.dock.slice() : [];
  return out;
}
function editBgState() {
  const b = S.background, B = bgW || savedBg();
  return { shown: B.url || b.image || "", url: B.url || "", blur: B.blur, saturate: B.saturate, brightness: B.brightness, opacity: B.opacity,
    defaults: b.defaults || { blur: "md", saturate: 60, brightness: 42, opacity: 80 }, blurs: BLURS.map(id => [id, BLUR_NAMES[id]]), mounted: b.mounted !== false };
}
function editLookChanged() { return lookDirty() || bgDirty() || schedDirty(); }
function editLookReply() {
  if (!lookW) lookW = startLook();
  const tile = t => themeTileData(t);
  return { themes: S.look.themes.map(tile), mine: (S.mythemes || []).map(t => Object.assign(tile(t), { parts: t.parts })), current: lookW.theme,
    pic: themePic, changed: editLookChanged(), sched: schedState(), values: editLookValues(), tabNames: S.look.tabNames.slice(), dockSkip: DOCK_SKIP.slice(), location: { timeZone: (S.location || {}).timeZone || "", city: (S.location || {}).city || "", zones: ((S.location || {}).zones || []).slice() }, shipped: SHIPPED_NAMES.map(n => ({ key: n[0], name: n[1], label: n[2] })), helloDefault: S.look.helloDefault || "", bg: editBgState(), paint: clone(S.paint), undo: S.undo || "" };
}
function editTheme(id, list) {
  const t = typeof id === "string" ? list.find(x => x.id === id) : null;
  if (!t) throw new Error("That theme was not found. Close the Look window and open it again.");
  return t;
}
const EDIT_LOOK_PARTS = ["look", "background", "layout", "cards"];
const EDIT_LOOK_OPS = {
  look: async () => editLookReply(),
  "look-theme": async d => { if (!lookW) lookW = startLook(); chooseTheme(editTheme(d.theme, S.look.themes)); return editLookReply(); },
  "look-mine": async d => {
    const t = editTheme(d.theme, S.mythemes || []);
    if (!lookW) lookW = startLook();
    if (t.parts.some(p => p === "layout" || p === "cards")) {
      if (d.confirmed !== true) throw new Error("This theme also restores the layout or the cards. Confirm first.");
      await api("POST", "/api/mytheme", { op: "apply", id: t.id });
      S = await api("GET", "/api/state");
      useMyThemeLook(t);
      if (lookDirty() || bgDirty()) await saveLookNow();
      return Object.assign(editLookReply(), { reload: true });
    }
    useMyThemeLook(t);
    return editLookReply();
  },
  "look-set": async d => {
    if (!lookW) lookW = startLook();
    const v = d.values, next = {}, maps = {};
    let bgNext = null;
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("That request is not understood.");
    const colorOrNull = c => c === null || (typeof c === "string" && HEX6.test(c));
    const lower = c => (c === null ? null : c.toLowerCase());
    const mapOf = (x, known, check) => {
      if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("That request is not understood.");
      const m = {};
      for (const [n, c] of Object.entries(x)) { if (!known.has(n) || !check(c)) throw new Error("That color is not allowed."); m[n] = c; }
      return m;
    };
    for (const [k, x] of Object.entries(v)) {
      if (EDIT_LOOK_NUMBERS[k]) { if (typeof x !== "number" || !(x >= EDIT_LOOK_NUMBERS[k][0] && x <= EDIT_LOOK_NUMBERS[k][1])) throw new Error("That value is not allowed."); next[k] = x; }
      else if (EDIT_LOOK_COLORS.includes(k)) { if (typeof x !== "string" || !HEX6.test(x)) throw new Error("A color looks like #8ab4ff."); next[k] = x.toLowerCase(); }
      else if (EDIT_LOOK_FLAGS.includes(k)) { if (typeof x !== "boolean") throw new Error("That value is not allowed."); next[k] = x; }
      else if (EDIT_LOOK_CHOICES[k]) { if (!EDIT_LOOK_CHOICES[k].includes(x)) throw new Error("That value is not allowed."); next[k] = x; }
      else if (k === "helloName") { const t = typeof x === "string" ? x.replace(/\s+/g, " ").trim() : null; if (t === null || t.length > EDIT_NAME_MAX || EDIT_NAME_BAD.test(t)) throw new Error("The name can have up to 24 letters, without these characters: \" \\ < > { } `"); next[k] = t; }
      else if (k === "logo") next.logo = editLogo(x);
      else if (k === "dock") {
        const ok = new Set(S.paint.cards.filter(c => !DOCK_SKIP.includes(c.id)).map(c => c.id));
        if (!Array.isArray(x) || x.length > 12 || x.some(id => typeof id !== "string" || !ok.has(id)) || new Set(x).size !== x.length) throw new Error("Quick launch can have up to 12 different cards.");
        next[k] = x.slice();
      }
      else if (k === "names") {
        if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("That request is not understood.");
        const shipped = {}, got = {};
        SHIPPED_NAMES.forEach(n => { shipped[n[0]] = n[1]; });
        for (const [n, v] of Object.entries(x)) {
          if (!Object.prototype.hasOwnProperty.call(shipped, n) || typeof v !== "string") throw new Error("That name cannot be changed.");
          const t = v.replace(/\s+/g, " ").trim();
          if (t.length > EDIT_NAME_MAX || EDIT_NAME_BAD.test(t)) throw new Error("A name can have up to 24 letters, without these characters: \" \\ < > { } `");
          got[n] = t === shipped[n] ? "" : t;
        }
        maps.names = got;
      }
      else if (k === "paintAll") { if (x !== "" && !(typeof x === "string" && HEX6.test(x))) throw new Error("A color looks like #8ab4ff."); next[k] = x.toLowerCase(); }
      else if (k === "tabs") maps.tabs = mapOf(x, new Set(S.look.tabNames), c => typeof c === "string" && HEX6.test(c));
      else if (k === "cards") maps.cards = mapOf(x, new Set([...S.paint.cards, ...S.paint.stats, ...S.paint.calendar].map(c => c.id)), colorOrNull);
      else if (k === "links") maps.links = mapOf(x, new Set(S.paint.links.map(l => l.name)), colorOrNull);
      else if (k === "labels") {
        maps.labels = mapOf(x, new Set(S.paint.labels), c => !!c && typeof c === "object" && !Array.isArray(c) && Object.keys(c).every(p => (p === "text" || p === "icon") && colorOrNull(c[p])));
      } else if (k === "background") {
        if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("That request is not understood.");
        bgNext = {};
        for (const [b, y] of Object.entries(x)) {
          if (b === "blur") { if (!BLURS.includes(y)) throw new Error("That value is not allowed."); }
          else if (!EDIT_BG_NUMBERS.includes(b) || typeof y !== "number" || !(y >= 0 && y <= 100)) throw new Error("That value is not allowed.");
          bgNext[b] = y;
        }
      } else throw new Error("That setting is not known.");
    }
    Object.assign(lookW, next);
    for (const name of ["tabs", "cards", "links"]) {
      if (!maps[name]) continue;
      const cur = lookW[name] = Object.assign({}, lookW[name] || {});
      for (const [n, c] of Object.entries(maps[name])) { if (c === null) delete cur[n]; else cur[n] = lower(c); }
    }
    if (maps.names) {
      const cur = lookW.names = Object.assign({}, lookW.names || {});
      for (const [n, t] of Object.entries(maps.names)) { if (!t) delete cur[n]; else cur[n] = t; }
    }
    if (maps.labels) {
      const cur = lookW.labels = Object.assign({}, lookW.labels || {});
      for (const [n, parts] of Object.entries(maps.labels)) {
        const one = Object.assign({}, cur[n]);
        for (const [p, c] of Object.entries(parts)) { if (c === null) delete one[p]; else one[p] = lower(c); }
        if (Object.keys(one).length) cur[n] = one; else delete cur[n];
      }
    }
    if (bgNext) { if (!bgW) bgW = savedBg(); Object.assign(bgW, bgNext); previewBg(); }
    lookChanged();
    return { changed: editLookChanged() };
  },
  "logo-tiles": async d => {
    if (typeof d.color !== "string" || !HEX6.test(d.color)) throw new Error("A color looks like #8ab4ff.");
    return { tiles: LOGO_ART.map((a, i) => ({ name: a[0], img: logoArt(i, d.color, 40) })) };
  },
  "logo-art": async d => {
    if (!Number.isInteger(d.i) || d.i < 0 || d.i >= LOGO_ART.length || typeof d.color !== "string" || !HEX6.test(d.color)) throw new Error("That request is not understood.");
    return { src: await logoPicture(d.i, d.color), name: LOGO_ART[d.i][0] };
  },
  "logo-file": async d => {
    const f = d.file;
    if (!(f instanceof Blob) || !f.size) throw new Error("That file could not be read.");
    if (f.size > EDIT_LOGO_FILE_MAX) throw new Error("That picture is larger than 15 MB. Choose a smaller one.");
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(f.type)) throw new Error("Choose a PNG, JPG, WebP, GIF or SVG picture.");
    return { src: await shrinkLogo(f) };
  },
  "place-search": async d => {
    if (typeof d.q !== "string" || !d.q.trim() || d.q.length > 60) throw new Error("Type the name of a city first.");
    const r = await api("POST", "/api/location/search", { q: d.q.trim() });
    return { places: r.places };
  },
  "place-save": async d => {
    const tz = d.timeZone === undefined ? "" : d.timeZone, p = d.place;
    if (typeof tz !== "string" || tz.length > 60) throw new Error("That is not a valid time zone name. Choose one from the list, for example America/New_York.");
    if (p !== undefined && p !== null && (typeof p !== "object" || typeof p.name !== "string" || typeof p.lat !== "number" || typeof p.lon !== "number")) throw new Error("The city is not valid. Search for it again and choose one from the list.");
    if (!tz && !p) throw new Error("Nothing to save.");
    await api("POST", "/api/location", { timeZone: tz || undefined, place: p ? { name: p.name, lat: p.lat, lon: p.lon } : undefined });
    const st = await api("GET", "/api/state");
    S.location = st.location;
    S.undo = st.undo;
    return editLookReply();
  },
  "bg-url": async d => {
    if (typeof d.url !== "string" || d.url.length > 2000 || !/^https?:\/\/\S+$/.test(d.url)) throw new Error("Type a web address that starts with http:// or https:// first.");
    if (!bgW) bgW = savedBg();
    bgW.url = d.url;
    bgW.theme = "";
    previewBg();
    return editLookReply();
  },
  "bg-defaults": async () => {
    if (!bgW) bgW = savedBg();
    Object.assign(bgW, editBgState().defaults);
    previewBg();
    return editLookReply();
  },
  "bg-upload": async d => {
    if (editLookChanged()) throw new Error("There are changes that are not saved yet. Press Save or Cancel first.");
    const f = d.file;
    if (!(f instanceof Blob) || !f.size) throw new Error("That file could not be read.");
    if (f.size > EDIT_UPLOAD_MAX) throw new Error("That picture is larger than 14 MB. Choose a smaller one.");
    const r = await api("POST", "/api/background/upload", undefined, f);
    await afterChange(false);
    send({ type: "saved", bg: true });
    return Object.assign(editLookReply(), { reload: true, restarting: !!r.restarting });
  },
  "look-reset": async () => {
    await api("POST", "/api/look/reset", {});
    send({ type: "saved" });
    await afterChange(false);
    return editLookReply();
  },
  "look-pic": async d => {
    if (!lookW) lookW = startLook();
    themePic = d.on === true;
    const t = S.look.themes.find(x => x.id === lookW.theme);
    bgW = (themePic && t) ? themeBg(t) : null;
    previewBg();
    return editLookReply();
  },
  "look-sched": async d => {
    const W = scheduleStart();
    if (typeof d.on !== "boolean" || (d.mode !== "sun" && d.mode !== "fixed")) throw new Error("That request is not understood.");
    const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!hm.test(d.dayAt) || !hm.test(d.nightAt)) throw new Error("The times must look like 07:00 and 19:30.");
    editTheme(d.day, S.look.themes); editTheme(d.night, S.look.themes);
    schedOn = d.on;
    Object.assign(W, { mode: d.mode, dayAt: d.dayAt, nightAt: d.nightAt, day: d.day, night: d.night });
    return editLookReply();
  },
  "look-save": async () => {
    if (!lookW) lookW = startLook();
    const sched = schedDirty() ? { on: schedState().on, body: schedulePackage(scheduleStart()) } : null;
    if (lookDirty() || bgDirty()) await saveLookNow();
    if (sched) {
      await api("POST", "/api/schedule", sched.on ? sched.body : { op: "off" });
      await afterChange(false);
    }
    return { undo: S.undo || "" };
  },
  "look-make": async d => {
    if (!lookW) lookW = startLook();
    const chosen = Array.isArray(d.parts) ? d.parts.filter(p => EDIT_LOOK_PARTS.includes(p)) : [];
    if (typeof d.name !== "string" || !d.name.trim() || d.name.length > 30 || typeof d.blurb !== "string" || d.blurb.length > 90) throw new Error("Give the theme a name of up to 30 letters.");
    if (!chosen.length) throw new Error("Select at least one item for the theme to contain.");
    const made = await makeTheme(themeBody(d.name.trim(), d.blurb.trim(), chosen), chosen);
    return Object.assign(editLookReply(), { restarting: !!made.restarting });
  },
  "look-rename": async d => {
    const t = editTheme(d.theme, S.mythemes || []);
    if (typeof d.name !== "string" || !d.name.trim() || d.name.length > 30) throw new Error("Give the theme a name of up to 30 letters.");
    await api("POST", "/api/mytheme", { op: "rename", id: t.id, name: d.name.trim(), blurb: t.blurb });
    await refreshMyThemes();
    return editLookReply();
  },
  "look-delete": async d => {
    const t = editTheme(d.theme, S.mythemes || []);
    await api("POST", "/api/mytheme", { op: "delete", id: t.id });
    await refreshMyThemes();
    return editLookReply();
  }
};
Object.assign(EDIT_OPS, EDIT_LOOK_OPS);
