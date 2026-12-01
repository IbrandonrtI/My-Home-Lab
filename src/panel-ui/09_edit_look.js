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
const EDIT_LOOK_FLAGS = ["glassTint", "glassClear"];
const EDIT_LOOK_CHOICES = { tone: ["dark", "light"], font: ["default", "apple", "windows", "mono", "rounded"] };
const HEX6 = /^#[0-9a-f]{6}$/i;
function editLookValues() {
  const out = { tabs: Object.assign({}, lookW.tabs || {}) };
  for (const k of [...Object.keys(EDIT_LOOK_NUMBERS), ...EDIT_LOOK_COLORS, ...EDIT_LOOK_FLAGS, ...Object.keys(EDIT_LOOK_CHOICES)]) out[k] = lookW[k];
  return out;
}
function editLookChanged() { return lookDirty() || bgDirty() || schedDirty(); }
function editLookReply() {
  if (!lookW) lookW = startLook();
  const tile = t => themeTileData(t);
  return { themes: S.look.themes.map(tile), mine: (S.mythemes || []).map(t => Object.assign(tile(t), { parts: t.parts })), current: lookW.theme,
    pic: themePic, changed: editLookChanged(), sched: schedState(), values: editLookValues(), tabNames: S.look.tabNames.slice(), undo: S.undo || "" };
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
    const v = d.values, next = {}, tabs = {};
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("That request is not understood.");
    for (const [k, x] of Object.entries(v)) {
      if (EDIT_LOOK_NUMBERS[k]) { if (typeof x !== "number" || !(x >= EDIT_LOOK_NUMBERS[k][0] && x <= EDIT_LOOK_NUMBERS[k][1])) throw new Error("That value is not allowed."); next[k] = x; }
      else if (EDIT_LOOK_COLORS.includes(k)) { if (typeof x !== "string" || !HEX6.test(x)) throw new Error("A color looks like #8ab4ff."); next[k] = x.toLowerCase(); }
      else if (EDIT_LOOK_FLAGS.includes(k)) { if (typeof x !== "boolean") throw new Error("That value is not allowed."); next[k] = x; }
      else if (EDIT_LOOK_CHOICES[k]) { if (!EDIT_LOOK_CHOICES[k].includes(x)) throw new Error("That value is not allowed."); next[k] = x; }
      else if (k === "tabs") {
        if (!x || typeof x !== "object") throw new Error("That request is not understood.");
        for (const [n, c] of Object.entries(x)) { if (!S.look.tabNames.includes(n) || typeof c !== "string" || !HEX6.test(c)) throw new Error("That tab color is not allowed."); tabs[n] = c.toLowerCase(); }
      } else throw new Error("That setting is not known.");
    }
    Object.assign(lookW, next);
    lookW.tabs = Object.assign({}, lookW.tabs || {}, tabs);
    lookChanged();
    return { changed: editLookChanged() };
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
