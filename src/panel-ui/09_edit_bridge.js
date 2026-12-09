// Edit mode on the dashboard talks to the panel through a hidden copy of this page (?only=edit). Only the page that framed it can ask, and every call still needs the panel login.
function dashboardOrigin() {
  try { if (location.ancestorOrigins && location.ancestorOrigins.length) return location.ancestorOrigins[0]; } catch (e) {  }
  try { return new URL(document.referrer).origin; } catch (e) { return ""; }
}
// The card dialogs of Edit mode send only these fields to the panel, which checks them again.
const EDIT_CARD_OPS = ["add", "edit", "remove", "add-list", "move"];
const EDIT_CARD_FIELDS = ["op", "group", "old", "name", "href", "icon", "description", "dot", "tab", "ids", "secrets", "to"];
// The window of a group of cards sends only these actions and fields.
const EDIT_GROUP_OPS = ["rename", "remove"];
const EDIT_GROUP_FIELDS = ["op", "group", "to"];
// The link windows send only these actions and fields, which the panel checks again.
const EDIT_LINK_OPS = ["add", "edit", "remove", "group-rename", "group-remove", "save"];
const EDIT_LINK_FIELDS = ["op", "group", "old", "name", "href", "icon", "abbr", "description", "to", "tab", "version", "groups"];
const EDIT_OPS = {
  state: async () => {
    S = await api("GET", "/api/state");
    return {
      services: S.services.map(g => ({ group: g.group, locked: !!g.locked, automatic: !!g.automatic,
        cards: g.cards.map(c => ({ name: c.name, id: c.id || "", href: c.href || "", icon: c.icon || "", description: c.description || "", dot: !!c.siteMonitor,
          managed: !!c.managed, hl: !!c.hl, locked: !!c.locked, fixed: !!c.fixed,
          keys: (c.keys || []).map(k => ({ field: String(k.field || ""), label: String(k.label || ""), set: !!k.set })) })) })),
      layout: ((S.layout && S.layout.tabs) || []).map(t => ({ name: t.name, rowsOk: !!t.rowsOk, perRow: t.perRow === undefined || t.perRow === null ? "" : String(t.perRow),
        groups: t.groups.map(g => ({ name: g.name, icon: g.icon || "", style: g.style || "", columns: g.columns === undefined || g.columns === null ? "" : String(g.columns), automatic: !!g.automatic, locked: !!g.locked, kind: g.kind || "" })) })),
      hlcards: (S.hlcards || []).map(c => ({ id: c.id, name: c.name, group: c.group, icon: c.icon || "", description: c.description || "", extra: !!c.extra, plain: !!c.plain, in: c.in || "" })),
      links: (S.links || []).map(g => ({ group: g.group, links: g.links.map(l => ({ name: l.name, href: l.href || "", icon: l.icon || "", abbr: l.abbr || "", description: l.description || "" })) })),
      linksVersion: S.linksVersion || "",
      colors: S.colors || {},
      undo: S.undo || ""
    };
  },
  icons: async () => { const l = await loadIcons(); return { apps: l.apps || [], mdi: (l.mdi && l.mdi.length) ? l.mdi : MDI }; },
  card: async d => {
    if (!EDIT_CARD_OPS.includes(d.card && d.card.op)) throw new Error("Unknown action.");
    const body = {};
    for (const k of EDIT_CARD_FIELDS) if (d.card[k] !== undefined) body[k] = d.card[k];
    await api("POST", "/api/card", body);
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  },
  link: async d => {
    if (!EDIT_LINK_OPS.includes(d.link && d.link.op)) throw new Error("Unknown action.");
    const body = {};
    for (const k of EDIT_LINK_FIELDS) if (d.link[k] !== undefined) body[k] = d.link[k];
    await api("POST", "/api/link", body);
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  },
  group: async d => {
    if (!EDIT_GROUP_OPS.includes(d.group && d.group.op)) throw new Error("Unknown action.");
    const body = {};
    for (const k of EDIT_GROUP_FIELDS) if (d.group[k] !== undefined) body[k] = d.group[k];
    await api("POST", "/api/group", body);
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  },
  layout: async d => {
    if (!Array.isArray(d.tabs)) throw new Error("The layout is missing.");
    // Only the fields of the Layout window go on: the panel checks them again.
    const tabs = d.tabs.map(t => ({ name: t && t.name, perRow: t && t.perRow, groups: ((t && t.groups) || []).map(g => ({ name: g && g.name, icon: g && g.icon, style: g && g.style, columns: g && g.columns })) }));
    await api("POST", "/api/layout", { tabs });
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  },
  hlrestore: async () => {
    await api("POST", "/api/hlcards/restore", {});
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  },
  colors: async d => {
    await api("POST", "/api/colors", { colors: d.colors });
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  },
  arrange: async d => {
    await api("POST", "/api/arrange", { tab: d.tab, groups: d.groups, sizes: d.sizes, grids: d.grids });
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  }
};
window.addEventListener("message", async e => {
  const home = dashboardOrigin(), d = e.data;
  if (ONLY !== "edit" || !framed || !home || e.source !== window.parent || e.origin !== home) return;
  if (!d || d.hle !== 1 || typeof d.id !== "number" || !Object.prototype.hasOwnProperty.call(EDIT_OPS, d.op)) return;
  let out;
  editJoin = typeof d.join === "string" && /^[A-Za-z0-9]{6,40}$/.test(d.join) ? d.join : "";
  try { out = Object.assign({ ok: true }, await EDIT_OPS[d.op](d)); }
  catch (err) { out = { ok: false, login: /log in/i.test(err.message || ""), error: err.message || "Something went wrong." }; }
  finally { editJoin = ""; }
  window.parent.postMessage(Object.assign({ hlp: 1, type: "edit-reply", id: d.id }, out), home);
});
