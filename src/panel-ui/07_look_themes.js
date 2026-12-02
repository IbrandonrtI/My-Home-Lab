function themeColors(t) {
  const P = S.paint, out = { cards: {}, links: {}, paintAll: t.paintAll || "" };
  if (t.paintLinks) for (const it of P.links) out.links[it.name] = t.paintLinks;
  if (!t.palette || !t.palette.length) return out;
  const groups = [];
  const pick = g => { let i = groups.indexOf(g); if (i < 0) { groups.push(g); i = groups.length - 1; } return t.palette[i % t.palette.length]; };
  for (const list of [P.cards, P.stats, P.calendar]) for (const it of list) out.cards[it.id] = pick(it.group);
  for (const it of P.links) out.links[it.name] = pick(it.group);
  return out;
}
let themePic = true;
function themeBg(t) {
  const g = t && t.background;
  if (!g || !themePic) return null;
  return { url: g.url, blur: g.blur, saturate: g.saturate, brightness: g.brightness, opacity: g.opacity, theme: t.id };
}
function savedBg() { const b = S.background; return { url: "", blur: b.blur || "none", saturate: b.saturate, brightness: b.brightness, opacity: b.opacity }; }
function previewBg() { const B = bgW || savedBg(), b = S.background; send({ type: "bg", image: B.url || b.image, blur: B.blur, saturate: B.saturate, brightness: B.brightness, opacity: B.opacity }); }
// What belongs to the person and not to a theme: a theme never changes these.
const PERSONAL = ["labels", "labelIcon", "names", "logo", "motion", "iconStyle", "hello", "helloName", "dockMode", "dock"];
function themeLook(t) {
  const def = S.look.defaults;
  const base = clone(def); base.tabs = Object.assign({}, def.tabs);
  const pl = clone(t.look); const tabs = Object.assign({}, base.tabs, pl.tabs || {}); delete pl.tabs;
  const col = themeColors(t);
  return Object.assign(base, pl, { tabs, theme: t.id, cards: col.cards, links: col.links, paintAll: col.paintAll });
}
function chooseTheme(t) {
  const next = themeLook(t);
  for (const k of PERSONAL) next[k] = clone(lookW[k]);
  lookW = next;
  bgW = (t.id !== S.look.values.theme && themeBg(t)) || null;
  render(); lookChanged(); previewBg();
  toast(lookDirty() || bgDirty() ? t.name + " is a draft. Press Save to keep it, or Discard Changes to revert." : t.name + " is already in use.");
}
function useMyThemeLook(t) {
  const def = S.look.defaults;
  if (t.parts.includes("look")) {
    const base = clone(def); base.tabs = Object.assign({}, def.tabs);
    const pl = clone(t.look || {}); const tabs = Object.assign({}, base.tabs, pl.tabs || {}); delete pl.tabs;
    lookW = Object.assign(base, pl, { tabs, theme: t.id });
  } else if (!lookW) lookW = startLook();
  if (t.parts.includes("background") && t.background) {
    const g = t.background;
    bgW = { url: g.image || "", blur: g.blur || "none", saturate: g.saturate, brightness: g.brightness, opacity: g.opacity };
  }
  render(); lookChanged(); previewBg();
  toast(t.name + (lookDirty() || bgDirty() ? " is a draft. Press Save to keep it, or Discard Changes to revert." : " is in place."));
}
async function refreshMyThemes() { const s = await api("GET", "/api/state"); S.mythemes = s.mythemes; S.undo = s.undo; render(); }
// What a new theme of your own is saved with: the look and the picture as they are on screen now, also what is not saved yet.
function themeBody(name, blurb, chosen) {
  const cur = allThemes().find(x => x.id === lookW.theme);
  const B = bgW || savedBg(), sb = S.background;
  return { op: "create", name, blurb, parts: chosen, look: lookOut(), ui: cur && cur.ui,
    background: { image: B.url || sb.image || "", blur: B.blur || "none", saturate: B.saturate, brightness: B.brightness, opacity: B.opacity } };
}
async function makeTheme(body, chosen) {
  const r = await api("POST", "/api/mytheme", body);
  await refreshMyThemes();
  if (chosen.includes("look")) { lookW.theme = r.id; lookChanged(); render(); }
  return r;
}
function themeTileData(t) {
  const lk = Object.assign({}, S.look.defaults, t.look);
  const cols = (t.palette && t.palette.length) ? t.palette : t.paintAll ? [t.paintAll].concat(t.paintLinks ? [t.paintLinks] : []) : S.paint.cards.slice(0, 3).map(c => c.color);
  return { id: t.id, name: t.name, blurb: t.blurb || "", accent: lk.accent, glass: lk.glass, alpha: glassAlpha(lk),
    radius: Math.round(Math.min(lk.radius, 30) * 0.5), edge: lk.edge / 100, blur: Math.round(lk.glassBlur * 0.5), rim: rimShadow(lk.glassRim, lk.glassBevel, lk.tone),
    cols: [0, 1, 2].map(i => cols[i % cols.length] || lk.accent) };
}
function scheduleStart() {
  const sc = S.schedule || {};
  if (!schedW) schedW = { mode: sc.mode || "sun", dayAt: sc.dayAt || "07:00", nightAt: sc.nightAt || "19:00", day: sc.dayTheme || "liquid", night: sc.nightTheme || "crystalnight" };
  return schedW;
}
// What the server needs to switch themes by itself: the look and the picture sliders of each theme.
function schedulePackage(W) {
  const themes = S.look.themes, pk = id => {
    const t = themes.find(x => x.id === id), g = t.background || {};
    return { theme: t.id, look: cleanOut(themeLook(t)), bg: g.url ? { blur: g.blur, saturate: g.saturate, brightness: g.brightness, opacity: g.opacity } : {} };
  };
  return { op: "save", mode: W.mode, dayAt: W.dayAt, nightAt: W.nightAt, day: pk(W.day), night: pk(W.night) };
}
