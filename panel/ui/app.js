"use strict";

const framed = window.parent !== window;
(function () {
  if (framed) return;
  const BANDS = [[1850, 2000, 0.9], [2450, 2650, 1.1]], root = document.documentElement;
  let timer = 0;
  const fit = () => {
    const phys = Math.round(window.innerWidth * window.devicePixelRatio), band = BANDS.find(b => phys >= b[0] && phys <= b[1]), z = band ? band[2] : 1;
    if (z === 1) { root.style.removeProperty("zoom"); root.style.removeProperty("--vh"); return; }
    root.style.zoom = String(z);
    root.style.setProperty("--vh", (1 / z).toFixed(4) + "vh");
  };
  fit();
  window.addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(fit, 150); });
})();
let S = null;
let view = "look";
let stripEl = null;
let lookW = null, bgW = null, layW = null, linkW = null, linkBase = "", schedW = null, schedOn = null;
const root = document.getElementById("app");
const LOOKVIEWS = ["look"];
const BLURS = ["none", "sm", "md", "lg", "xl", "2xl", "3xl"];
const BLUR_NAMES = { none: "None", sm: "Small", md: "Medium", lg: "Large", xl: "Extra Large", "2xl": "Huge", "3xl": "Very Huge" };
const ONLY = new URLSearchParams(location.search).get("only");
const VIEWS = ONLY === "links" ? [["links", "Links"]]
  : [["look", "Look"], ["layout", "Layout"], ["cards", "Cards"], ["drives", "Drives"], ["upload", "Upload"], ["backups", "Backups"], ["updates", "Updates"]];
// Screens whose buttons act at once. They have no Save and no Undo in the header.
const NOSAVE = ["drives", "upload", "backups"];
if (ONLY === "links") view = "links";

try { const v = sessionStorage.getItem("hlp-view"); if (v && VIEWS.some(x => x[0] === v)) view = v; } catch (e) {  }
if (ONLY !== "links" && VIEWS.some(x => x[0] === location.hash.slice(1))) view = location.hash.slice(1);

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked" || k === "disabled" || k === "selected") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
function add(el, ...kids) {
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const put = (el, ...kids) => { el.replaceChildren(); return add(el, ...kids); };
const clone = o => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function send(msg) { if (framed) { try { window.parent.postMessage(Object.assign({ hlp: 1 }, msg), "*"); } catch (e) {  } } }

async function api(method, path, body, raw, undoGroup) {
  noChange = false;
  const opt = { method, credentials: "same-origin", headers: { "X-Panel": "1" } };
  if (undoGroup) opt.headers["X-Undo-Merge"] = undoGroup;
  if (raw) { opt.body = raw; opt.headers["Content-Type"] = "application/octet-stream"; }
  else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  let r;
  try { r = await fetch(path, opt); } catch (e) { throw new Error("The panel is not responding. Check that the server is running."); }
  let js = {};
  try { js = await r.json(); } catch (e) {  }
  if (r.status === 401 && path !== "/api/login") { S = null; showLogin(); throw new Error(js.error || "Please log in again."); }
  if (!r.ok) { const err = new Error(js.error || ("Something went wrong (" + r.status + ").")); err.status = r.status; throw err; }
  noChange = method === "POST" && js.changed === false;
  return js;
}

let toastTimer = null, noChange = false;
function toast(msg, bad, action) {
  if (noChange && !bad && !action && !/^Undone/.test(msg)) msg = "Nothing changed. It was already set that way.";
  noChange = false;
  const t = document.getElementById("toast");
  t.className = "show" + (bad ? " bad" : "");
  put(t, h("span", {}, msg), action ? h("button", { class: "small", onclick: action[1] }, action[0]) : null);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ""; }, bad ? 7000 : 3800);
}
const fail = e => toast(e.message || String(e), true);

// A small label on a card: does a change there wait for the Save button, or is it kept as soon as its own button is pressed?
const SAVE_TAGS = {
  save: ["Needs Save", "Shown on the dashboard as a preview. It is kept only after Save (top right) is pressed."],
  now: ["Saves Now", "Kept as soon as the button on this card is pressed. Save (top right) is not needed."],
  run: ["Runs Now", "The buttons on this card act as soon as they are pressed. Save (top right) is not needed."]
};
function saveTag(kind) { const t = SAVE_TAGS[kind]; return h("span", { class: "stag " + kind, title: t[1] }, t[0]); }
// A card heading with its label.
function cardHead(text, kind) { return h("h2", {}, text, saveTag(kind)); }

function confirmBox(title, text, yes, danger) {
  return new Promise(resolve => {
    const d = h("dialog", {}, h("h2", {}, title), h("p", {}, text),
      h("div", { class: "actions" },
        h("button", { onclick: () => { d.close(); resolve(false); } }, "Cancel"),
        h("button", { class: danger ? "danger" : "primary", onclick: () => { d.close(); resolve(true); } }, yes)));
    d.addEventListener("close", () => { d.remove(); resolve(false); });
    document.body.append(d);
    d.showModal();
  });
}

function askText(title, label, value) {
  return new Promise(resolve => {
    const inp = h("input", { type: "text", value: value || "", maxlength: 40, "aria-label": label });
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } d.close(); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") finish(inp.value.trim()); });
    const d = h("dialog", {}, h("h2", {}, title), h("div", { class: "field" }, h("label", {}, label), inp),
      h("div", { class: "actions" }, h("button", { onclick: () => finish(null) }, "Cancel"), h("button", { class: "primary", onclick: () => finish(inp.value.trim()) }, "OK")));
    d.addEventListener("close", () => { d.remove(); finish(null); });
    document.body.append(d);
    d.showModal();
    inp.focus();
    inp.select();
  });
}

function afterChange(reload) {
  return api("GET", "/api/state").then(s => {
    const y = window.scrollY;
    S = s;
    lookW = bgW = layW = linkW = schedW = schedOn = null;
    clearDraft();
    render();
    window.scrollTo(0, y);
    if (reload && autoReload()) setTimeout(() => send({ type: "reload" }), 900);
  });
}
function autoReload() { try { return localStorage.getItem("hlp-auto") !== "0"; } catch (e) { return true; } }

const MDI = ("home server router lan wifi network web earth cloud database harddisk folder file-document image camera music headphones movie youtube play television " +
  "gamepad-variant steam controller book school briefcase email calendar clock chart-line monitor-dashboard desktop-classic laptop cellphone tablet printer " +
  "shield-lock lock key account-circle cog tune wrench hammer palette brush cart shopping credit-card bank wallet cash heart star bookmark link-variant " +
  "github git code-tags console terminal docker memory chip lightning-bolt fire water weather-sunny moon-waning-crescent food coffee car airplane map-marker " +
  "newspaper rss message chat phone video podcast radio headset download upload sync backup-restore archive trash-can magnify information help alert " +
  "check-circle popcorn robot bug flask lightbulb leaf paw dumbbell run bike stethoscope hospital-box scale-balance gavel briefcase-search account-search " +
  "file-search domain office-building school-outline notebook pencil format-list-bulleted view-dashboard view-grid cube-outline puzzle application").split(" ");

function iconInfo(name) {
  name = (name || "").trim();
  if (!name) return null;
  if (/^https?:\/\//i.test(name)) return { url: name, cls: "" };
  let m = name.match(/^mdi-([a-z0-9-]+?)(?:-?#[0-9a-fA-F]{3,8})?$/);
  if (m) return { url: "https://cdn.jsdelivr.net/npm/@mdi/svg@7.4.47/svg/" + m[1] + ".svg", cls: "mdi" };
  m = name.match(/^si-([a-z0-9-]+?)(?:-?#[0-9a-fA-F]{3,8})?$/);
  if (m) return { url: "https://cdn.jsdelivr.net/npm/simple-icons@11.14.0/icons/" + m[1] + ".svg", cls: "mdi" };
  m = name.match(/^([A-Za-z0-9._-]+)\.(svg|png)$/);
  if (m) return { url: "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/" + m[2] + "/" + m[1] + "." + m[2], cls: "" };
  return null;
}
function iconEl(name) {
  const i = iconInfo(name);
  const box = h("span", { class: "ico" });
  if (i) box.append(h("img", { src: i.url, class: i.cls, alt: "", loading: "lazy", referrerpolicy: "no-referrer", onerror: ev => ev.target.remove() }));
  return box;
}
function siteIcon(href) {
  try { return "https://www.google.com/s2/favicons?domain=" + new URL(href).hostname + "&sz=128"; } catch (e) { return ""; }
}
let iconLib = null;
function loadIcons() {
  if (!iconLib) iconLib = api("GET", "/api/icons").catch(() => ({ apps: [], mdi: [] }));
  return iconLib;
}
const APP_ICON_URL = n => "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/" + n.slice(n.lastIndexOf(".") + 1) + "/" + n;
function pickIcon(current) {
  return new Promise(resolve => {
    let kind = "apps", lib = { apps: [], mdi: [] };
    const grid = h("div", { class: "picker" });
    const note = h("p", { class: "muted small" });
    const q = h("input", { type: "text", placeholder: "Search, for example: portainer, plex, music, server", "aria-label": "Search icons" });
    const tabs = h("div", { class: "chips", style: { margin: "10px 0" } });
    const MAX = 120;
    const choose = v => { d.close(); resolve(v); };
    const draw = () => {
      const t = q.value.trim().toLowerCase();
      const names = kind === "apps" ? (lib.apps.length ? lib.apps : []) : (lib.mdi.length ? lib.mdi : MDI);
      const hits = names.filter(n => !t || n.toLowerCase().includes(t));
      put(grid, hits.slice(0, MAX).map(n => kind === "apps"
        ? h("button", { title: n, onclick: () => choose(n) }, h("img", { src: APP_ICON_URL(n), alt: "", loading: "lazy" }), n.replace(/\.(svg|png)$/, ""))
        : h("button", { title: "mdi-" + n, onclick: () => choose("mdi-" + n) }, h("img", { src: iconInfo("mdi-" + n).url, class: "mdi", alt: "", loading: "lazy" }), n)));
      if (!hits.length) grid.append(h("p", { class: "muted" }, kind === "apps" && !lib.apps.length
        ? "The list of app icons could not be loaded (check that the server is online). An icon name such as plex.svg can still be typed in the icon box."
        : "No icons match. Try a shorter search term."));
      put(note, hits.length > MAX ? "Showing the first " + MAX + " of " + hits.length + ". Type more letters to narrow it down." : hits.length + " icon" + (hits.length === 1 ? "" : "s"));
    };
    const drawTabs = () => put(tabs, [["apps", "Apps and Logos"], ["mdi", "Symbols"]].map(([id, text]) =>
      h("button", { class: "chip", "aria-pressed": String(kind === id), onclick: () => { kind = id; drawTabs(); draw(); } }, text)));
    q.addEventListener("input", draw);
    const d = h("dialog", { class: "wide" }, h("h2", {}, "Choose an Icon"), q, tabs, grid, note,
      h("p", { class: "muted small" }, "Apps and Logos contains icons for thousands of programs (Portainer, Plex, Nextcloud…). Symbols are simple pictures such as a house or a folder. A name can also be typed in the icon box, or the web address of a picture."),
      h("div", { class: "actions" }, h("button", { onclick: () => { d.close(); resolve(current); } }, "Cancel")));
    d.addEventListener("close", () => { d.remove(); resolve(current); });
    document.body.append(d);
    drawTabs();
    put(grid, h("p", { class: "muted" }, "Loading the icon library…"));
    d.showModal();
    q.focus();
    loadIcons().then(l => { lib = l; if (!lib.apps.length && lib.mdi.length) kind = "mdi"; drawTabs(); draw(); });
  });
}
function iconField(initial, getHref) {
  const inp = h("input", { type: "text", value: initial || "", placeholder: "mdi-home, plex.svg or a picture address", "aria-label": "Icon" });
  const prev = h("span", {});
  const redraw = () => put(prev, iconEl(inp.value));
  inp.addEventListener("input", redraw);
  redraw();
  const row = h("div", { class: "row tight" }, prev, h("div", { class: "grow" }, inp),
    h("button", { class: "small", type: "button", onclick: async () => { inp.value = await pickIcon(inp.value); redraw(); } }, "Choose…"),
    getHref ? h("button", { class: "small", type: "button", title: "Use the picture the website itself uses", onclick: () => {
      const u = siteIcon(getHref());
      if (!u) return toast("Type the address first.", true);
      inp.value = u; redraw();
    } }, "Use the Site's Icon") : null);
  const swatch = h("input", { type: "color", value: ((inp.value.match(/#[0-9a-fA-F]{6}$/) || ["#ffffff"])[0]), "aria-label": "Icon color", title: "Color of the icon" });
  const colorRow = h("div", { class: "row tight", style: { marginTop: "6px" } }, h("span", { class: "muted small" }, "Icon color"), swatch,
    h("button", { class: "small", type: "button", onclick: () => { inp.value = inp.value.replace(/-?#[0-9a-fA-F]{3,8}$/, ""); redraw(); } }, "No Color"),
    h("span", { class: "muted small" }, "(for the round icon library: names that start with mdi- or si-)"));
  swatch.addEventListener("input", () => {
    const base = inp.value.trim().replace(/-?#[0-9a-fA-F]{3,8}$/, "");
    if (!/^(mdi|si)-/.test(base)) { toast("Colors work with icons that start with mdi- or si-. Choose one of those first.", true); return; }
    inp.value = base + "-" + swatch.value;
    redraw();
  });
  return { input: inp, el: h("div", { class: "field" }, h("label", {}, "Icon"), row, colorRow, h("div", { class: "hint" }, "Optional. Leave it empty for no icon.")) };
}

function showLogin(passwordSet = true, msg = "") {
  DR = DRhealth = DRcheck = null;
  const err = h("div", { class: "err", role: "alert" }, msg);
  const pw = h("input", { type: "password", autocomplete: "current-password", "aria-label": "Password", placeholder: "Panel password" });
  const go = async () => {
    err.textContent = "";
    try { await api("POST", "/api/login", { password: pw.value }); await start(); }
    catch (e) { err.textContent = e.message; pw.select(); }
  };
  pw.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  put(root, h("div", { class: "login card" },
    h("h1", {}, "Customize Your Dashboard"),
    h("p", { class: "muted" }, "Enter the control panel password. Initially this is the admin password chosen at the start of the installation."),
    passwordSet ? [pw, err, h("button", { class: "primary", onclick: go }, "Log In")] :
      h("p", {}, "No password is set. On the server, open a terminal and run: ", h("b", {}, "homelab panel password")),
    framed ? h("p", { class: "muted small" }, "If the login is not kept, the browser may be blocking it inside the dashboard. ", h("a", { href: location.href, target: "_blank", rel: "noopener" }, "Open the panel in its own tab"), ".") : null));
  if (passwordSet) pw.focus();
  if (ONLY === "edit") send({ type: "edit-login" });
}

window.addEventListener("hashchange", () => {
  const id = location.hash.slice(1);
  if (ONLY === "links" || !S || id === view || !VIEWS.some(x => x[0] === id)) return;
  if (!(LOOKVIEWS.includes(view) && LOOKVIEWS.includes(id))) discardPreview();
  view = id;
  render();
  window.scrollTo(0, 0);
});

function render() {
  if (!S) return;
  if (ONLY === "edit") { applyAccent(); return; }
  try { sessionStorage.setItem("hlp-view", view); } catch (e) {  }
  if (ONLY !== "links" && location.hash.slice(1) !== view) { try { history.replaceState(null, "", "#" + view); } catch (e) {  } }
  const fns = { look: viewLook, layout: viewLayout, cards: viewCards, drives: viewDrives, upload: viewUpload, backups: viewBackups, updates: viewUpdates, links: viewLinks };
  if (ONLY === "links") { put(root, viewLinks()); applyAccent(); return; }
  footEl = h("div", { class: "hactions" });
  drawFoot(false, null, null);
  const auto = h("input", { type: "checkbox", checked: autoReload(), id: "auto", onchange: ev => { try { localStorage.setItem("hlp-auto", ev.target.checked ? "1" : "0"); } catch (e) {  } } });
  stripEl = h("div", { class: "substrip" });
  // On a phone the header already takes much of the screen, so the section menu scrolls with the page there.
  const narrow = window.matchMedia("(max-width: 760px)").matches;
  put(root,
    h("div", { class: "stickytop" },
      h("header", { class: "top" },
        h("h1", {}, "Customize Your Dashboard"),
        h("nav", { class: "tabs", role: "tablist" }, VIEWS.map(([id, label]) =>
          h("button", { role: "tab", "aria-selected": String(view === id), onclick: () => { if (view !== id) { if (!(LOOKVIEWS.includes(view) && LOOKVIEWS.includes(id))) discardPreview(); view = id; render(); window.scrollTo(0, 0); } } }, label))),
        footEl),
      narrow ? null : stripEl),
    narrow ? stripEl : null,
    fns[view](),
    framed ? h("p", { class: "muted small" }, h("label", { for: "auto" }, auto, " Refresh the dashboard automatically after layout, cards or links change")) : null);
  applyAccent();
}
function colorParts(str) {
  str = String(str || "");
  let m = str.match(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (m) {
    let x = m[1];
    if (x.length === 3) x = x.split("").map(c => c + c).join("");
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16), x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : 1];
  }
  m = str.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i);
  if (m) {
    let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [+m[1], +m[2], +m[3], isNaN(a) ? 1 : a];
  }
  return null;
}
function optionColors(ui) {
  const base = colorParts(ui.bg) || colorParts("#0a0f19");
  let c = colorParts(ui.panel2) || colorParts(ui.panel) || colorParts(ui.field) || [23, 32, 51, 1];
  const a = Math.max(0, Math.min(1, c[3]));
  const mix = [0, 1, 2].map(i => Math.round(c[i] * a + base[i] * (1 - a)));
  const lum = (0.2126 * mix[0] + 0.7152 * mix[1] + 0.0722 * mix[2]) / 255;
  return { bg: "rgb(" + mix.join(", ") + ")", fg: lum > 0.55 ? "#101418" : "#f2f5fa", dark: lum <= 0.55 };
}
function allThemes() { return ((S.look && S.look.themes) || []).concat(S.mythemes || []); }
function applyAccent() {
  const v = lookW || S.look.values;
  const [r, g, b] = rgb(v.accent);
  const st = document.documentElement.style;
  st.setProperty("--accent", r + ", " + g + ", " + b);
  const t = allThemes().find(x => x.id === v.theme), ui = (t && t.ui) || {};
  for (const [k, name] of [["bg", "--bg"], ["panel", "--panel"], ["panel2", "--panel2"], ["line", "--line"], ["field", "--field"], ["dialog", "--dialog"], ["blur", "--pblur"]]) {
    if (ui[k]) st.setProperty(name, ui[k]); else st.removeProperty(name);
  }
  const opt = optionColors(ui);
  st.setProperty("--opt-bg", opt.bg); st.setProperty("--opt-fg", opt.fg);
  document.documentElement.classList.toggle("glassy", !!ui.blur);
  if (ui.rim) st.setProperty("--prim", rimShadow(ui.rim)); else st.removeProperty("--prim");
}
async function doUndo() {
  try { const r = await api("POST", "/api/undo", {}); send({ type: "clear" }); toast("Undone: " + r.undone); await afterChange(true); } catch (e) { fail(e); }
}
function discardPreview() { send({ type: "clear" }); lookW = bgW = layW = null; clearDraft(); }

let footEl = null, footSave = null;
function saveButton(off, fn) {
  if (!footSave) footSave = h("button", { class: "primary" }, "Save");
  footSave.disabled = off; footSave.onclick = fn;
  return footSave;
}
function drawFoot(dirty, onSave, onRevert, extra) {
  if (!footEl) return;
  put(footEl,
    onSave ? h("div", { class: "state" + (dirty ? " dirty" : ""), title: dirty ? "There are unsaved changes." : "Everything shown is saved." }, dirty ? "Unsaved Changes" : "Saved") : null,
    onRevert ? h("button", { disabled: !dirty, onclick: onRevert }, "Discard Changes") : null,
    extra || null,
    NOSAVE.includes(view) ? null : h("button", { disabled: !S.undo, onclick: doUndo, title: S.undo ? "Undo: " + S.undo : "Nothing to undo" }, "Undo"),
    NOSAVE.includes(view) ? null : saveButton(!onSave || !dirty, onSave || (() => {})),
    framed ? h("a", { class: "btn", href: location.href, target: "_blank", rel: "noopener" }, "Open in New Tab") : null,
    h("button", { class: "ghost", onclick: async () => { try { await api("POST", "/api/logout", {}); } catch (e) {  } S = null; showLogin(); } }, "Log Out"));
}
function saveBar(dirty, onSave, onRevert, saveLabel, extra) {
  drawFoot(dirty, onSave, onRevert, extra);
  return null;
}


let DRapps = null;
let DR = null, DRerr = "", DRbusy = "", DRhealth = null, DRcheck = null, DRwait = "", DRjob = null, DRpoll = 0;
let drivesBox = null;
const ROLE_TEXT = { main: "Main", backup: "Backup", parity: "Parity", array: "Array", spare: "Spare", system: "System", "plain-data": "Plain Data" };
const STATE_TEXT = { connected: "Connected", "connected (used last)": "Connected", MISSING: "Missing", "NOT MOUNTED": "Not Mounted",
  "not connected to a pool": "Not in a Pool", "boot/system drive (not changed)": "Boot Drive" };
const STATE_HINT = { "connected (used last)": "A backup copy on the boot drive. It is used only when the other backup drives are full.", "boot/system drive (not changed)": "The boot drive. The panel never changes it." };
const JOB_TEXT = { add: "Adding the drive...", wipe: "Erasing the drive...", disconnect: "Taking the drive out of its pool...", move: "Moving the drive...", remount: "Repairing the drives. This can take a minute...", moveboot: "Moving the files from the boot drive to the drive. This can take a while...", movefolders: "Moving the folders to the other drive. This can take a while...", appsfix: "Repairing Immich and Nextcloud. Copying files back from the backup can take a long time...",
  setup: "Building the new setup. This can take a few minutes...", bootadd: "Reserving part of the boot drive...", rename: "Saving the name...", sleep: "Telling the drive to sleep...", wake: "Waking the drive up..." };
// The automatic name of a Boot Drive Space starts with the size of its file. Show the space that can be filled instead, so the name and the pool agree.
function bootSectionName(d) {
  const n = String(d.name || "");
  const auto = /^[\d.]+ (MB|GB|TB) boot drive section$/i.test(n);
  return auto && typeof d.size_bytes === "number" ? humanBytes(d.size_bytes) + " Boot Drive Space" : n.replace(/ boot drive section$/i, " Boot Drive Space");
}
function humanBytes(n) {
  if (typeof n !== "number" || !(n >= 0)) return "-";
  const u = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)) + " " + u[i];
}
function stateText(t) { t = t || ""; return STATE_TEXT[t] || (t ? t[0].toUpperCase() + t.slice(1) : ""); }
function stateClass(t) { t = t || ""; return t.startsWith("connected") ? "ok" : (t.startsWith("MISSING") || t === "NOT MOUNTED") ? "bad" : ""; }
function usageBar(used, size) {
  if (typeof used !== "number" || typeof size !== "number" || !(size > 0)) return null;
  const pct = Math.max(0, Math.min(100, Math.round(used * 100 / size)));
  return h("div", { class: "usebar", role: "img", "aria-label": pct + " percent used" }, h("i", { style: { width: pct + "%" }, class: pct >= 95 ? "full" : pct >= 85 ? "high" : "" }));
}
function diskOf(dev) {
  dev = (dev || "").replace(/^\/dev\//, "");
  return /^(nvme|mmcblk|loop)/.test(dev) ? dev.replace(/p\d+$/, "") : dev.replace(/\d+$/, "");
}
let DRretry = 0, DRhealthRetry = 0;
function loadDrives(tries) {
  if (DRjob && DRjob.running) return Promise.resolve();
  tries = tries || 0;
  clearTimeout(DRretry);
  DRwait = "Looking at the drives...";
  drawDrives();
  const gaveUp = e => { DRerr = e.message; DRwait = ""; drawDrives(); };
  const follow = () => api("GET", "/api/drives/job").then(j => { if (j.running) { DRbusy = j.action; DRjob = j; DRwait = ""; followJob(); drawDrives(); return true; } return false; }).catch(() => false);
  return api("GET", "/api/drives").then(d => {
    DR = d; DRerr = ""; DRwait = "";
    if (d.stale) {
      return follow().then(running => { if (!running && tries < 20) DRretry = setTimeout(() => { if (drivesBox && drivesBox.isConnected) loadDrives(tries + 1); }, 2500); drawDrives(); });
    }
    drawDrives(); if (!DRhealth) quietHealth(); rescanConfig(); quietApps();
  }).catch(e => {
    if (e.status !== 409) return gaveUp(e);
    return api("GET", "/api/drives/job").then(j => {
      if (j.running) { DRbusy = j.action; DRjob = j; DRwait = ""; followJob(); drawDrives(); }
      else if (tries < 20) DRretry = setTimeout(() => { if (drivesBox && drivesBox.isConnected) loadDrives(tries + 1); }, 2500);
      else gaveUp(e);
    }).catch(() => gaveUp(e));
  });
}
function quietHealth(tries) {
  tries = tries || 0;
  clearTimeout(DRhealthRetry);
  api("GET", "/api/drives/health").then(r => { DRhealth = r; drawDrives(); }).catch(e => {
    if (e.status === 409 && tries < 20) { DRhealthRetry = setTimeout(() => { if (drivesBox && drivesBox.isConnected && !DRhealth) quietHealth(tries + 1); }, 3000); return; }
    DRhealth = { drives: [], ok: true }; drawDrives();
  });
}
function quietApps() {
  api("GET", "/api/drives/apps").then(a => { DRapps = a; drawDrives(); }).catch(() => { DRapps = null; });
}
async function appsRestore() {
  const b = (DRapps || {}).backup || {};
  const ok = await confirmBox("Restore From the Backup?",
    "Missing files are copied back from the last backup" + (b.stamp ? " (" + b.stamp + ", result " + (b.result || "unknown") + ")" : "") + ". Existing files are never overwritten, and files added or changed after that backup cannot be restored. Immich and Nextcloud stop while the files copy and restart on their own. Accounts and settings are unchanged. This can take a long time.",
    "Restore From Backup");
  if (ok) startJob("appsfix", { mode: "restore", typed: ["RESTORE"] }, "The files are restored and Immich and Nextcloud are running again.");
}
async function appsFresh() {
  const names = ((DRapps || {}).problems || []).map(a => a === "nextcloud" ? "Nextcloud" : a === "immich" ? "Immich" : a).join(" and ");
  const r = await driveDialog({
    title: "Start on Empty Folders",
    lead: [names + " will start on empty folders. Accounts and settings are unchanged."],
    questions: [],
    warn: () => "Photos and files from the missing drive will not be available. Immich keeps a list of photos it cannot open, and apps that sync with Nextcloud may delete their own copies. Do this only if the old files are gone for good, or after restoring what you can.",
    typed: () => [{ word: "START" }],
    sure: () => "I understand the old files will not be available.",
    ok: () => "Start on Empty Folders", danger: () => true });
  if (!r) return;
  startJob("appsfix", { mode: "fresh", typed: r.typed }, names + " started on empty folders.");
}
async function moveBootFiles() {
  const ok = await confirmBox("Move the Files to the Drive?",
    "Files on the boot drive are copied to the Main pool and checked. The old copies are removed only after every file is verified. A file that exists in both places with different content is never replaced: the boot drive's version is saved in a folder called boot-drive-leftovers on the pool. Services stop briefly.",
    "Move the Files");
  if (ok) startJob("moveboot", {}, "The files are on the Main pool now.");
}
function appsCard() {
  const p = (DRapps && DRapps.problems) || [];
  if (!p.length) return null;
  const names = p.map(a => a === "nextcloud" ? "Nextcloud" : a === "immich" ? "Immich" : a).join(" and ");
  const bk = (DRapps.backup || {}).found;
  return h("div", { class: "card warncard", role: "alert" }, h("h2", {}, names + " Cannot Find Their Files"),
    h("p", {}, "Their files were on a drive that is not in the Main pool now, so " + (p.length > 1 ? "they refuse" : "it refuses") + " to start. This is intentional: if started on an empty folder, they would appear to have lost everything. Their accounts and settings are not lost."),
    h("p", { class: "muted small" }, bk ? "A backup copy of the files was found. Restoring copies back only what is missing." : "No backup copy of the files was found. If the old drive still works, connect it again and press Fix Drives. Otherwise, the apps can be started on empty folders."),
    h("div", { class: "row" },
      bk ? h("button", { class: "primary small", disabled: !!DRbusy, onclick: appsRestore }, "Restore From Backup") : null,
      h("button", { class: "small", disabled: !!DRbusy, onclick: appsFresh }, "Start on Empty Folders")));
}
function drawDrives() {
  if (!(drivesBox && drivesBox.isConnected)) return;
  if (DRdrag) { DRdrawLater = true; return; }
  put(drivesBox, drivesBody());
  refreshCard();
}

function followJob() {
  clearTimeout(DRpoll);
  const tick = () => api("GET", "/api/drives/job").then(j => {
    DRjob = j;
    if (j.running) { drawDrives(); DRpoll = setTimeout(tick, 2000); return; }
    jobFinished(j);
  }).catch(() => { DRpoll = setTimeout(tick, 4000); });
  tick();
}
async function jobFinished(j) {
  const was = DRbusy, okText = DRokText, last = DRlast;
  DRbusy = "";
  DRjob = null;
  DRokText = "";
  DRlast = null;
  DRhealth = DRcheck = null;
  const busy = j.rc !== 0 && /Not safe to continue now/.test(j.message || "") && last && !(last.body.typed || []).includes("NOW");
  if (busy) {
    await loadDrives();
    const why = (j.message || "").replace(/^.*?Not safe to continue now: ?/, "").replace(/\. (Nothing was changed|Stopping the containers).*$/, "").replace(/\.$/, "") || "something is being written to a pool";
    const go = await confirmBox("Not Safe to Continue", why[0].toUpperCase() + why.slice(1) + ". Nothing was changed. Continuing now stops the containers briefly and can interrupt it. Wait for it to finish, or continue anyway?", "Go Ahead Anyway", true);
    if (go) startJob(last.action, Object.assign({}, last.body, { typed: (last.body.typed || []).concat(["NOW"]) }), last.okText);
    return was;
  }
  if (j.rc !== 0 && j.rc !== 4) DRfail = { what: JOB_TEXT[j.action] ? JOB_TEXT[j.action].replace(/\.\.\..*$/, "") : "That change", message: j.message || "That did not work.", lines: (j.lines || []).filter(l => !/\(typed in the panel\)|^Type /.test(l)), time: new Date() };
  else DRfail = null;
  toast(j.rc === 0 ? (okText || "Done.") : (j.message || (j.rc === 4 ? "Stopped." : "That did not work.")), j.rc !== 0 && j.rc !== 4);
  await loadDrives();
  return was;
}
let DRokText = "";
let DRfail = null;
async function startJob(action, body, okText) {
  if (DRbusy) return;
  DRbusy = action;
  DRfail = null;
  DRokText = okText || "";
  DRlast = { action, body, okText };
  const items = (body.ids || [body.id]).filter(Boolean).map(x => String(x).split(":")[0]);
  DRjob = { running: true, action, items, progress: {}, lines: [] };
  DRsel = new Set();
  drawDrives();
  try { await api("POST", "/api/drives/" + action, body); followJob(); } catch (e) { DRbusy = ""; DRjob = null; DRokText = ""; DRlast = null; fail(e); drawDrives(); }
}
async function driveDo(action, body, okReload) {
  if (DRbusy) return;
  DRbusy = action;
  drawDrives();
  try {
    const r = await api("POST", "/api/drives/" + action, body);
    toast(r.message || "Done.");
  } catch (e) { fail(e); }
  DRbusy = "";
  await loadDrives();
}

// A dialog with questions and typed confirmations. cfg: { title, lead: [text], questions: [{ id, label, options: [{ value, label, hint }], value, show(state) }], ... }.
function driveDialog(cfg) {
  return new Promise(resolve => {
    const state = {};
    (cfg.questions || []).forEach(q => { state[q.id] = q.value; });
    const dynamic = h("div", {});
    (cfg.fields || []).forEach(f => { state[f.id] = f.value; });
    const fieldBox = (cfg.fields || []).map(f => h("label", { class: "dfield" }, h("span", {}, h("b", {}, f.label), f.hint ? h("small", {}, f.hint) : null),
      h("input", { type: "number", min: f.min, max: f.max, step: 1, value: f.value, inputmode: "numeric", oninput: ev => { state[f.id] = ev.target.value; refresh(); } })));
    const okBtn = h("button", { class: "primary" }, "OK");
    let sure = false;
    const finish = v => { if (!done) { done = true; resolve(v); } d.close(); };
    let done = false;
    const refresh = () => {
      const qs = (cfg.questions || []).filter(q => !q.show || q.show(state));
      const refuse = cfg.refuse ? cfg.refuse(state) : null;
      const typed = refuse ? [] : (cfg.typed ? cfg.typed(state) : []);
      const needSure = typed.some(t => !t.auto);
      const bad = refuse ? null : (cfg.invalid ? cfg.invalid(state) : null);
      const check = () => { const b = cfg.invalid && !refuse ? cfg.invalid(state) : null; okBtn.disabled = !!b || (!refuse && needSure && !sure); if (invalidBox) { invalidBox.textContent = b || ""; invalidBox.hidden = !b; } };
      const invalidBox = h("p", { class: "dwarn", role: "alert", hidden: !bad }, bad || "");
      put(dynamic, [
        qs.map(q => h("fieldset", { class: "dq" }, h("legend", {}, q.label),
          q.options.map(o => h("label", { class: "dopt" },
            h("input", Object.assign({ type: "radio", name: "dq-" + q.id, value: o.value, onchange: () => { state[q.id] = o.value; sure = false; refresh(); } }, state[q.id] === o.value ? { checked: true } : {})),
            h("span", {}, h("b", {}, o.label), o.hint ? h("small", {}, o.hint) : null))))),
        cfg.note && cfg.note(state) ? h("p", { class: "muted" }, cfg.note(state)) : null,
        cfg.fields && !refuse ? invalidBox : null,
        refuse ? h("p", { class: "dwarn", role: "alert" }, refuse) : (cfg.warn && cfg.warn(state) ? h("p", cfg.danger && cfg.danger(state) ? { class: "dwarn", role: "alert" } : { class: "dnote", role: "status" }, cfg.warn(state)) : null),
        needSure ? h("label", { class: "dopt sure" },
          h("input", { type: "checkbox", checked: sure, onchange: ev => { sure = ev.target.checked; check(); } }),
          h("span", {}, h("b", {}, cfg.sure ? cfg.sure(state) : "I understand this cannot be undone."))) : null]);
      okBtn.textContent = refuse ? "Close" : cfg.ok(state);
      okBtn.className = !refuse && cfg.danger && cfg.danger(state) ? "danger" : "primary";
      okBtn.onclick = () => refuse ? finish(null) : finish({ answers: Object.assign({}, state), typed: typed.map(t => t.word) });
      check();
    };
    const d = h("dialog", { class: "wide" }, h("h2", {}, cfg.title), (cfg.lead || []).map(t => h("p", {}, t)), fieldBox, dynamic,
      h("div", { class: "actions" }, h("button", { onclick: () => finish(null) }, "Cancel"), okBtn));
    d.addEventListener("close", () => { d.remove(); finish(null); });
    refresh();
    document.body.append(d);
    d.showModal();
  });
}
let DRcfg = null;
let DRskip = new Set();
let DRcfgBusy = false;
const setupsUrl = () => "/api/drives/setups" + (DRskip.size ? "?skip=" + encodeURIComponent([...DRskip].join(",")) : "");
async function skipDrive(id, leave) {
  if (leave) DRskip.add(id); else DRskip.delete(id);
  DRcfgBusy = true;
  drawDrives();
  await rescanConfig();
  DRcfgBusy = false;
  drawDrives();
}
async function openConfig() {
  if (DRcfg && !DRcfg.loading) { DRcfg = null; drawDrives(); return; }
  DRcfg = { loading: true };
  DRskip = new Set();
  drawDrives();
  try {
    DRcfg = await api("GET", setupsUrl());
    (DRcfg.options || []).forEach(o => { if (o.id === "pool" && o.fits) { o.can_build = true; o.why = ""; } });
  } catch (e) { DRcfg = { err: String((e && e.message) || e || "The drives could not be scanned.") }; }
  drawDrives();
}
async function rescanConfig() {
  if (!DRcfg || DRcfg.loading || DRcfg.err) return;
  try {
    const c = await api("GET", setupsUrl());
    DRskip = new Set([...DRskip].filter(id => (c.spare || []).some(sp => sp.id === id)));
    (c.options || []).forEach(o => { if (o.id === "pool" && o.fits) { o.can_build = true; o.why = ""; } });
    if (DRcfg && !DRcfg.loading) { DRcfg = c; drawDrives(); }
  } catch (e) {  }
}
const protectText = o => o.tolerates > 0 ? (o.tolerates === 1 ? "1 drive can fail" : o.tolerates + " drives can fail") + (o.nightly ? " (copied every night)" : "") : "no protection";
const setupLine = o => o.title + (o.fits ? "  -  " + humanBytes(o.usable_bytes) + " usable, " + protectText(o) : "  -  needs " + o.min + " drives");
async function buildPlainPool(o) {
  const c = DRcfg || { spare: [] };
  const drives = o.drives.map(id => c.spare.find(sp => sp.id === id)).filter(Boolean);
  const left = c.spare.filter(sp => !o.drives.includes(sp.id));
  const withFiles = drives.filter(sp => !sp.blank);
  const mode = (s, sp) => sp.blank ? "erase" : s["m-" + sp.id];
  const erasing = s => drives.filter(sp => mode(s, sp) === "erase");
  const running = poolOf("main").mounted;
  const r = await driveDialog({
    title: "Build: " + o.title,
    lead: [o.blurb, "Drives used (" + drives.length + " of " + c.spare.length + "): " + drives.map(sp => sp.name + " (" + humanBytes(sp.size_bytes) + ")").join(", "),
      withFiles.length ? "Formatted drives can keep their files, which then appear in the Main pool." : "These drives are empty. They will be formatted for HomeLab.",
      left.length ? "Not used: " + left.map(sp => sp.name + " (" + humanBytes(sp.size_bytes) + ")").join(", ") + ". They stay as spare drives." : "Every spare drive is used."],
    questions: withFiles.map(sp => ({ id: "m-" + sp.id, label: sp.name + "  ·  " + sp.device + "  ·  already formatted", value: sp.keep_ok ? "keep" : "erase", options: sp.keep_ok ? [KEEP_OPT("Main"), ERASE_OPT] : [CANT_KEEP_OPT] })),
    warn: s => {
      const e = erasing(s).filter(sp => !sp.blank);
      if (e.length) return "Everything on " + e.map(sp => sp.device).join(", ") + " will be permanently deleted.";
      if (erasing(s).length) return "Empty drives are formatted for HomeLab. Nothing is lost. " + (withFiles.length ? "The files on the other drives are unchanged. " : "") + (running ? "The Main pool keeps running." : "Containers that use the Main pool stop briefly.");
      return "The files on the drives are unchanged. " + (running ? "The Main pool keeps running." : "Containers that use the Main pool stop briefly.");
    },
    typed: s => erasing(s).length ? erasing(s).map(sp => ({ word: sp.device })).concat([{ word: "ERASE" }]) : [],
    sure: () => "I understand that everything on the drives marked for erasing will be permanently deleted.",
    ok: s => erasing(s).some(sp => !sp.blank) ? "Erase Where Needed and Build" : erasing(s).length ? "Format and Build Pool" : "Build Pool", danger: s => erasing(s).some(sp => !sp.blank) });
  if (!r) return;
  const ids = drives.map(sp => sp.id + ":" + mode(r.answers, sp));
  const body = drives.length === 1 ? { ids: [drives[0].id], role: "main", mode: mode(r.answers, drives[0]), typed: r.typed } : { ids, role: "main", typed: r.typed };
  startJob("add", body, o.title + " is ready: " + nDrives(drives.length).toLowerCase() + " in the Main pool.");
}
// The dialog that builds a ready-made drive setup on the spare drives the person chooses.
async function buildSetup(o) {
  if (o.id === "pool") return buildPlainPool(o);
  const c = DRcfg || { spare: [] };
  const drives = o.drives.map(id => c.spare.find(sp => sp.id === id)).filter(Boolean);
  const left = c.spare.filter(sp => !o.drives.includes(sp.id));
  const withFiles = drives.filter(sp => !sp.blank);
  const par = o.id === "snapraid1" ? 1 : o.id === "snapraid2" ? 2 : 0;
  const keepable = o.can_keep ? withFiles.filter(sp => sp.keep_ok) : [];
  const defKeep = new Set();
  if (o.id === "mirror") { const k = keepable.slice().sort((a, b) => b.size_bytes - a.size_bytes)[0]; if (k) defKeep.add(k.id); }
  else if (par) drives.slice().sort((a, b) => b.size_bytes - a.size_bytes).slice(par).forEach(sp => { if (keepable.includes(sp)) defKeep.add(sp.id); });
  const modeOf = (st, sp) => (keepable.includes(sp) ? st["m-" + sp.id] : "erase");
  const kept = st => drives.filter(sp => modeOf(st, sp) === "keep");
  const erased = st => drives.filter(sp => modeOf(st, sp) !== "keep");
  const withFilesErased = st => erased(st).filter(sp => !sp.blank);
  const r = await driveDialog({
    title: "Build: " + o.title,
    lead: [o.blurb, "Drives used (" + drives.length + " of " + c.spare.length + "): " + drives.map(sp => sp.name + " (" + humanBytes(sp.size_bytes) + ")").join(", "),
      (humanBytes(o.usable_bytes) === humanBytes(o.used_bytes) ? "You get all of the " + humanBytes(o.used_bytes) + " on these drives. " : "You get about " + humanBytes(o.usable_bytes) + " of the " + humanBytes(o.used_bytes) + " on these drives. ") + (o.tolerates > 0 ? cap(protectText(o)) + " without losing files." : "There is no redundancy: if one drive fails, the files are lost."),
      keepable.length ? (o.id === "mirror" ? "One drive can keep its files and becomes Main. The other holds the copy and is erased." : "Drives that hold files can keep them as data drives. The largest drive" + (par > 1 ? "s" : "") + " that " + (par > 1 ? "are" : "is") + " not kept hold" + (par > 1 ? "" : "s") + " the protection data and " + (par > 1 ? "are" : "is") + " erased.") : null,
      o.migrate ? "Your Main pool has " + humanBytes(c.main_used_bytes || 0) + " of files and this setup holds " + humanBytes(o.usable_bytes) + ", so it all fits. The files are copied into the new setup and checked first, then it becomes the Main pool. The old Main drives are released afterwards with their files intact, as spare drives. " + serviceText(c.main_services) + " Large copies can take hours. If you press Abort while it copies, the services restart and nothing changes." : null,
      left.length ? "Not used: " + left.map(sp => sp.name + " (" + humanBytes(sp.size_bytes) + ")").join(", ") + ". They stay as spare drives." : "Every spare drive is used."].filter(Boolean),
    questions: keepable.map(sp => ({ id: "m-" + sp.id, label: sp.name + "  ·  " + sp.device + "  ·  already formatted", value: defKeep.has(sp.id) ? "keep" : "erase", options: [KEEP_OPT("Main"), ERASE_OPT] })),
    invalid: st => o.id === "mirror" && kept(st).length > 1 ? "A mirror can keep the files of only one drive. The other drive becomes the copy." : par && drives.length - kept(st).length < par ? "SnapRAID needs " + par + " drive" + (par > 1 ? "s" : "") + " for the protection data, and " + (par > 1 ? "they are" : "it is") + " erased. Let at least " + par + " of the drives be erased." : null,
    refuse: () => o.can_build ? null : o.why,
    warn: st => (erased(st).length ? "Everything on " + erased(st).map(sp => sp.device).join(", ") + " will be permanently deleted" + (withFilesErased(st).length ? " (" + withFilesErased(st).map(sp => sp.name).join(", ") + " already hold files)" : "") + "." : "") + (kept(st).length ? " The files on " + kept(st).map(sp => sp.device).join(", ") + " stay as they are." : "") + (o.kind !== "pool" && o.id !== "mirror" && !/^snapraid/.test(o.id) ? " The new pool becomes the Main pool." : "") + (o.migrate ? " The files of the current Main pool are copied into it, and the old Main drives are released. Nothing on them is erased." : ""),
    typed: () => [{ word: o.id }, { word: "ERASE" }],
    sure: () => "I understand that everything on the drives marked for erasing will be permanently deleted.",
    ok: st => erased(st).length === drives.length ? "Erase and Build Setup" : "Build Setup", danger: () => true });
  if (!r) return;
  const ids = keepable.length ? o.drives.map(id => id + ":" + (modeOf(r.answers, drives.find(sp => sp.id === id) || {}) || "erase")) : o.drives;
  startJob("setup", { setup: o.id, ids, typed: r.typed }, o.title + " is ready.");
}
function cfgBox() {
  if (!DRcfg) return null;
  const off = !!DRbusy || !!DRwait;
  if (DRcfg.loading) return h("div", { class: "cfg", role: "status" }, h("p", { class: "muted" }, "Scanning the drives..."));
  if (DRcfg.err) return h("div", { class: "cfg", role: "alert" }, h("p", { class: "dwarn" }, DRcfg.err), h("button", { class: "small", onclick: () => { DRcfg = null; openConfig(); } }, "Try Again"));
  const c = DRcfg, rec = (c.options || []).find(o => o.id === c.recommended);
  const spare = c.spare || [], usable = spare.filter(sp => !sp.skipped);
  const sizes = usable.map(sp => humanBytes(sp.size_bytes)).join(", ");
  if (!spare.length) return h("div", { class: "cfg" }, h("p", { class: "muted" }, "There are no spare drives to build a setup on. Connect drives (or remove them from Main and Backup), then press Configure Drives again."));
  const pick = spare.length >= 2 ? h("fieldset", { class: "cfgpick", disabled: off || DRcfgBusy }, h("legend", {}, "Drives to Use"),
    spare.map(sp => h("label", {}, h("input", Object.assign({ type: "checkbox", onchange: ev => skipDrive(sp.id, !ev.target.checked) }, sp.skipped ? {} : { checked: true })),
      h("span", {}, sp.name + "  ·  " + sp.device + "  ·  " + humanBytes(sp.size_bytes)))),
    h("small", { class: "muted" }, "Clear the checkbox of a drive to leave it out. It stays a spare drive and is not changed.")) : null;
  if (!rec) return h("div", { class: "cfg" }, pick, h("p", { class: "muted" }, usable.length ? "No setup can be built on the chosen drives." : "Every spare drive is left out. Select at least one drive to see the setups."));
  const others = c.options.filter(o => o.id !== rec.id);
  return h("div", { class: "cfg" }, pick,
    h("p", { class: "muted small" }, "Scanned " + nDrives(spare.length).toLowerCase() + (spare.length === 1 ? " that is" : " that are") + " not in a pool" + (usable.length < spare.length ? " (using " + usable.length + ": " + sizes + ")" : ": " + sizes) + ". Setups are ranked by redundancy and usable space. Every setup erases the drives it uses, except a plain pool, a mirror and SnapRAID, which can keep a drive's files. A RAID or ZFS setup can also replace a Main pool that has drives: the files are copied first, and the old drives are released without being erased."),
    h("div", { class: "cfgrec" }, h("b", {}, "Recommended: " + rec.title), h("span", { class: "muted small" }, humanBytes(rec.usable_bytes) + " usable, " + protectText(rec) + ", uses " + nDrives(rec.drives.length).toLowerCase()),
      !rec.can_build ? h("span", { class: "dwarn small" }, rec.why) : null),
    h("div", { class: "row tight" },
      h("button", { class: "primary", disabled: off, onclick: () => buildSetup(rec) }, "Build Recommended Setup"),
      h("select", { class: "cfgsel", disabled: off, "aria-label": "Other setups, best to worst", onchange: ev => { const o = others.find(x => x.id === ev.target.value); ev.target.value = ""; if (o && o.fits) buildSetup(o); else if (o) toast(o.title + " needs " + o.min + " drives, and only " + usable.length + " can be used now.", true); } },
        h("option", { value: "" }, "Other setups, best to worst..."),
        others.map(o => h("option", Object.assign({ value: o.id }, o.fits ? {} : { disabled: true }), setupLine(o) + (o.fits && !o.can_build ? "  (not possible yet)" : ""))))));
}
const other = r => (r === "main" ? "backup" : "main");
const cap = t => t[0].toUpperCase() + t.slice(1);

// Move folders between the drives of a pool. The pool shows the folders of all its drives as one, so a folder can live on any of them.
// A folder moved to its own drive stays there for new files too, when "keep new files on their drive" is on.
async function moveFoldersDialog(role) {
  const T = (ROLE_TEXT[role] || role) + " Pool";
  const body = h("div", {});
  const d = h("dialog", { class: "wide fmove" }, h("h2", {}, "Move Folders: " + T), body);
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  const closeBtn = () => h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Close"));
  put(body, [h("p", { class: "muted" }, "Measuring the folders on each drive. This can take a minute on big drives."), closeBtn()]);
  d.showModal();
  let info;
  try { info = await api("GET", "/api/drives/folders?role=" + encodeURIComponent(role)); } catch (e) {
    put(body, [h("p", { class: "dwarn", role: "alert" }, e.message || "The folders could not be read."), closeBtn()]);
    return;
  }
  if (!info.eligible) { put(body, [h("p", {}, info.why || "Folders cannot be moved in this pool."), closeBtn()]); return; }
  const drives = info.drives || [], folders = info.folders || [];
  if (!folders.length) { put(body, [h("p", {}, "There are no folders on these drives yet."), closeBtn()]); return; }
  let target = drives.length ? drives[drives.length - 1].id : "";
  let keep = true;
  const picked = new Set();
  const sizeOn = (f, id) => (f.bytes && typeof f.bytes[id] === "number") ? f.bytes[id] : null;
  const onlyOn = (f, id) => drives.every(x => x.id === id ? sizeOn(f, x.id) !== null : sizeOn(f, x.id) === null);
  const moveBytes = f => drives.reduce((s, x) => s + (x.id !== target && sizeOn(f, x.id) !== null ? sizeOn(f, x.id) : 0), 0);
  const draw = () => {
    const tg = drives.find(x => x.id === target) || drives[0];
    folders.forEach(f => { if (onlyOn(f, target)) picked.delete(f.name); });
    const list = folders.filter(f => picked.has(f.name));
    const need = list.reduce((s, f) => s + moveBytes(f), 0);
    const room = Math.max(0, tg.free_bytes - tg.limit_bytes);
    const tooBig = need > room;
    put(body, [
      info.pinned ? h("div", { class: "dnote", role: "status" }, "New files of moved folders currently stay on the drive that holds their folder. ",
        h("button", { class: "small", onclick: async () => {
          if (!await confirmBox("Turn Off Keeping Files on Their Drive?", "New files then go by the pool's usual fill setting again. Files already on a drive stay where they are.", "Turn Off")) return;
          d.close();
          driveDo("folderpin", { role, on: false });
        } }, "Turn Off")) : null,
      h("p", { class: "muted" }, "Pick the folders to move and the drive they should go to. The pool looks the same afterwards. Every file is copied and checked before the old copy is removed."),
      h("fieldset", { class: "dq" }, h("legend", {}, "Move to"),
        drives.map(x => h("label", { class: "dopt" },
          h("input", Object.assign({ type: "radio", name: "fm-target", value: x.id, onchange: () => { target = x.id; draw(); } }, x.id === target ? { checked: true } : {})),
          h("span", {}, h("b", {}, x.name), h("small", {}, humanBytes(x.used_bytes) + " used, " + humanBytes(x.free_bytes) + " free"))))),
      h("div", { class: "fm-scroll" }, h("table", { class: "fm-table" },
        h("thead", {}, h("tr", {}, h("th", {}, ""), h("th", {}, "Folder"), drives.map(x => h("th", { class: "num" }, x.name)))),
        h("tbody", {}, folders.map(f => {
          const here = onlyOn(f, target);
          return h("tr", { class: here ? "here" : "" },
            h("td", {}, h("input", Object.assign({ type: "checkbox", "aria-label": "Move " + f.name, disabled: here, onchange: ev => { if (ev.target.checked) picked.add(f.name); else picked.delete(f.name); draw(); } }, picked.has(f.name) ? { checked: true } : {}))),
            h("td", {}, f.name, here ? h("small", { class: "muted" }, "  already only on " + tg.name) : null),
            drives.map(x => h("td", { class: "num" }, sizeOn(f, x.id) === null ? "-" : humanBytes(sizeOn(f, x.id)))));
        })))),
      h("label", { class: "dopt" },
        h("input", Object.assign({ type: "checkbox", onchange: ev => { keep = ev.target.checked; draw(); } }, keep ? { checked: true } : {})),
        h("span", {}, h("b", {}, "Keep new files of these folders on their drive"),
          h("small", {}, "On: a new movie put into a folder you moved goes to that folder's drive. Off: new files follow the pool's usual fill setting, so the drives can mix again over time. This setting applies to the whole " + T.toLowerCase() + "."))),
      list.length ? h("p", { class: tooBig ? "dwarn" : "dnote", role: tooBig ? "alert" : "status" },
        tooBig ? humanBytes(need) + " does not fit on " + tg.name + ": it has " + humanBytes(room) + " free above its limit. Choose fewer folders or another drive."
               : "Moving " + list.length + (list.length === 1 ? " folder" : " folders") + " (" + humanBytes(need) + ") to " + tg.name + ". It has " + humanBytes(room) + " free above its limit.") : null,
      h("div", { class: "actions" },
        h("button", { onclick: () => d.close() }, "Cancel"),
        h("button", { class: "primary", disabled: !list.length || tooBig, onclick: async () => {
          if (!await confirmBox("Move " + list.length + (list.length === 1 ? " Folder?" : " Folders?"),
            humanBytes(need) + " is copied to " + tg.name + " and checked, then the old copies are removed. This can take hours for big folders; the page can be closed while it works. Services that use the pool stop for a short time at the end.",
            "Move the Folders")) return;
          d.close();
          startJob("movefolders", { role, id: target, folders: list.map(f => f.hex), keep }, list.length === 1 ? "The folder is on " + tg.name + " now." : "The folders are on " + tg.name + " now.");
        } }, "Move the Folders"))]);
  };
  draw();
}
async function renameDrive(a) {
  const name = await askText("Rename Drive", "New name for " + a.name + " (letters, numbers, spaces and . ( ) + , -)", a.custom ? a.name : "");
  if (name === null) return;
  if (!/^[A-Za-z0-9 .()+,-]{1,40}$/.test(name) || /^[ .-]|[ .-]$/.test(name)) { toast("A name may have up to 40 letters, numbers, spaces and these marks: . ( ) + , -  It cannot start or end with a space, a dot or a dash.", true); return; }
  driveDo("rename", { id: a.id, name }, true);
}
async function autoName(a) {
  if (await confirmBox("Use the Automatic Name?", "The drive goes back to its automatic name (size, make and type) instead of \"" + a.name + "\".", "Use Automatic Name")) driveDo("rename", { id: a.id, name: "auto" }, true);
}
async function remountDrives() {
  const ok = await confirmBox("Fix Drives?",
    "Use this after a drive was disconnected, a power loss or a missing drive. Containers that use the pool stop, every drive and pool is mounted again from the saved setup, and the containers restart. Immich and Nextcloud are then checked for their files. If missing, they stay stopped and you choose the next step. Takes about a minute. Nothing is erased or moved. Refused while a backup or upload is running.",
    "Fix Drives");
  if (ok) driveDo("remount", {}, true);
}

const poolOf = role => ((DR && DR.status && DR.status.pools) || []).find(p => p.role === role) || {};
const devOf = t => "/dev/" + diskOf(t.d.device);
const nDrives = n => n === 0 ? "No Drives" : n + (n === 1 ? " Drive" : " Drives");
const KEEP_OPT = R => ({ value: "keep", label: "Keep the files", hint: "Added as it is. Its files appear in the " + R + " pool." });
const ERASE_OPT = { value: "erase", label: "Erase the drive and format it", hint: "Everything on it is deleted. It is added as a new, empty drive." };
const CANT_KEEP_OPT = { value: "erase", label: "Erase the drive and format it", hint: "HomeLab can keep a drive's files only if it has one Linux (ext4) partition. This one does not (for example exFAT, NTFS or several partitions), so it must be erased and formatted." };

// The dialog that adds spare drives to a pool.
async function addDrives(tiles, role) {
  const R = cap(role), sps = tiles.map(t => t.sp), one = sps.length === 1;
  const modeOf = (s, sp) => one ? s.mode : s["m-" + sp.id];
  const erasing = s => sps.filter(sp => modeOf(s, sp) === "erase");
  const questions = one
    ? [{ id: "mode", label: sps[0].keep_ok ? "What should happen to the files on this drive?" : "This drive has to be erased first", value: sps[0].keep_ok ? "keep" : "erase", options: sps[0].keep_ok ? [KEEP_OPT(R), ERASE_OPT] : [CANT_KEEP_OPT] }]
    : sps.map(sp => ({ id: "m-" + sp.id, label: sp.name + "  ·  " + sp.device, value: sp.keep_ok ? "keep" : "erase", options: sp.keep_ok ? [KEEP_OPT(R), ERASE_OPT] : [CANT_KEEP_OPT] }));
  const running = poolOf(role).mounted;
  const r = await driveDialog({
    title: one ? "Add Drive to " + R + " Pool" : "Add " + sps.length + " Drives to " + R + " Pool",
    lead: sps.map(sp => sp.name + "  ·  " + sp.device + "  ·  " + humanBytes(sp.size_bytes)),
    questions,
    warn: s => {
      const e = erasing(s);
      if (e.length) return "Everything on " + e.map(sp => sp.device).join(", ") + " will be permanently deleted.";
      return "The files on the drive" + (one ? "" : "s") + " stay unchanged and appear in the " + R + " pool. " + (running ? "The pool keeps running." : "Containers that use it stop briefly.");
    },
    typed: s => { const e = erasing(s); return e.length ? e.map(sp => ({ word: sp.device })).concat([{ word: "ERASE" }]) : []; },
    sure: () => "I understand that everything on " + (one ? "this drive" : "the erased drives") + " will be permanently deleted.",
    ok: s => erasing(s).length ? "Erase and Add " + (one ? "Drive" : "Drives") : "Add " + (one ? "Drive" : "Drives"), danger: s => erasing(s).length > 0 });
  if (!r) return;
  const body = one ? { ids: [sps[0].id], role, mode: r.answers.mode, typed: r.typed }
    : { ids: sps.map(sp => sp.id + ":" + r.answers["m-" + sp.id]), role, typed: r.typed };
  startJob("add", body, one ? sps[0].name + " was added to the " + R + " pool." : nDrives(sps.length) + " were added to the " + R + " pool.");
}
async function eraseSpare(sp) {
  const dev = sp.device;
  const r = await driveDialog({
    title: "Erase Spare Drive",
    lead: [sp.name + "  ·  " + dev + "  ·  " + humanBytes(sp.size_bytes), "Only spare drives can be erased here, never a pool drive or the boot drive."],
    questions: [{ id: "mode", label: "What should the drive be afterwards?", value: "format", options: [
      { value: "format", label: "A new, empty drive (formatted)", hint: "Ready to be added to a pool." },
      { value: "empty", label: "Empty, without a file system", hint: "It must be formatted before it can be used." }] }],
    warn: () => "Everything on " + dev + " will be permanently deleted.",
    typed: () => [{ word: dev }, { word: "ERASE" }],
    sure: () => "I understand that everything on this drive will be permanently deleted.",
    ok: () => "Erase Drive", danger: () => true });
  if (r) startJob("wipe", { id: sp.id, mode: r.answers.mode, typed: r.typed }, sp.name + " was erased" + (r.answers.mode === "format" ? " and formatted." : "."));
}
const DRAIN_SPARE = 2147483648;
async function bootAdd(role) {
  const bl = bootLimits(), R = cap(role);
  if (!bl) { toast("The boot drive cannot provide any space right now.", true); return; }
  if (bootIn(role)) { toast("The " + R + " pool already has a Boot Drive Space. Remove it first to create one of a different size.", true); return; }
  const free = (DR.status || {}).boot_free_bytes;
  const r = await driveDialog({
    title: "Use Part of the Boot Drive for the " + R + " Pool",
    lead: ["Free now: " + humanBytes(free) + ". At least " + humanBytes(typeof free === "number" ? free - bl.max_bytes : 0) + " always stays free for the system.",
      "The space is reserved right away, even while empty. The " + role + " pool uses it last, only when its other drives are full."],
    fields: [{ id: "size", label: "Size in " + bl.unit, value: Math.max(bl.lo, Math.min(bl.hi, 100)), min: bl.lo, max: bl.hi, hint: bl.lo + " to " + bl.hi + " " + bl.unit + ". About 2% less is usable (file system overhead)." }],
    questions: [],
    invalid: st => { const n = Number(st.size); return !Number.isInteger(n) || n < bl.lo || n > bl.hi ? "Choose a whole number from " + bl.lo + " to " + bl.hi + " " + bl.unit + "." : null; },
    warn: () => "If the boot drive fails, everything in this space is lost with the system." + (role === "backup" ? " A backup here helps if a Main drive fails, but not if the boot drive fails." : ""),
    typed: () => [{ word: "CONTINUE" }],
    sure: () => "I understand this space is lost if the boot drive fails.",
    ok: () => "Add to " + R + " Pool", danger: () => false });
  if (r) startJob("bootadd", { role, units: Number(r.answers.size), typed: r.typed }, "The Boot Drive Space was added to the " + R + " pool.");
}
function poolFacts(tiles) {
  const rens = tiles.map(t => t.ren), total = rens[0].others + 1, remaining = total - rens.length, role = rens[0].role;
  const copyable = rens.some(a => a.has_data) && remaining > 0;
  const leaving = new Set(tiles.map(t => t.id));
  const stay = tilesNow().filter(t => (t.kind === "pool" || t.kind === "boot") && t.d.role === role && t.ren && t.ren.connected && !leaving.has(t.id));
  const free = stay.reduce((n, t) => n + (t.d.free_bytes || 0), 0), maxFree = stay.reduce((n, t) => Math.max(n, t.d.free_bytes || 0), 0);
  const need = rens.reduce((n, a) => n + (a.used_bytes || 0), 0), maxNeed = rens.reduce((n, a) => Math.max(n, a.used_bytes || 0), 0);
  const noRoom = copyable && (need + DRAIN_SPARE > free || maxNeed + DRAIN_SPARE > maxFree);
  const roomText = "There is not enough free space on the " + role + " drives that stay (" + humanBytes(need) + " to copy, " + humanBytes(free) + " free, and " + humanBytes(DRAIN_SPARE) + " is kept free). A drive whose files do not fit is not removed. Choose fewer drives, or choose not to copy.";
  return { remaining, only: remaining <= 0, copyable, noRoom, roomText };
}
function friendlyService(n) { const w = String(n).split(/[_-]/)[0] || String(n); return w.charAt(0).toUpperCase() + w.slice(1); }
function serviceText(list) {
  const names = [...new Set((list || []).map(friendlyService))];
  if (!names.length) return "No services use the Main pool right now.";
  return "These services use the Main pool and are stopped while the files are copied, then started again: " + names.join(", ") + ". Until the copy is done, they cannot reach their files.";
}
function emptyDriveText(t) { return t.ren.used_bytes > 0 ? "  ·  no files on it (the " + humanBytes(t.ren.used_bytes) + " used is the drive's own format)" : "  ·  holds no files"; }
async function takeOutDrives(tiles) {
  const f = poolFacts(tiles), role = tiles[0].ren.role, R = cap(role), one = tiles.length === 1;
  const names = tiles.map(t => t.d.name).join(", ");
  const held = tiles.reduce((n, t) => n + (t.ren.used_bytes || 0), 0);
  const bootData = tiles.some(t => t.kind === "boot" && t.ren.has_data);
  const r = await driveDialog({
    title: one ? "Take Drive Out of the " + R + " Pool" : "Take " + tiles.length + " Drives Out of the " + R + " Pool",
    lead: [one ? tiles[0].d.name + (tiles[0].ren.has_data ? "  ·  holds " + humanBytes(held) : emptyDriveText(tiles[0])) : names],
    questions: f.copyable && !bootData ? [{ id: "copy", label: (one ? "Its files are" : "Their files are") + " in the " + role + " pool. What should happen to them?", value: "yes", options: [
      { value: "yes", label: "Copy them to another " + role + " drive first (recommended)", hint: "Every file is copied and checked first. Nothing is lost." },
      { value: "no", label: "Do not copy them", hint: "The files stay on the drive only and leave the " + role + " pool." }] }] : [],
    note: () => bootData && !f.only ? "The Boot Drive Space files are copied to the other " + role + " drives first. Removing it returns its space to the boot drive." : null,
    warn: s => bootData && f.only ? "There is no other " + role + " drive to copy the files of the Boot Drive Space to, and removing it deletes it. Every file in it is permanently lost. To keep them, add another " + role + " drive first (or cancel)." : f.only ? "No " + role + " drive stays, so nothing can be copied. The files stay on the " + (one ? "drive" : "drives") + " only (nothing is deleted). " + (role === "main" ? "The Main pool will be empty. The services that use it (such as Immich, Nextcloud and FileBrowser) will keep running and save their files on the boot drive until a Main drive is added again." : "Backups stop until another backup drive is added.") : f.copyable && s.copy === "no" ? "Without copying, the files on " + (one ? "this drive" : "these drives") + " will not show in the " + role + " pool any more. They stay on the drive." : f.noRoom && s.copy === "yes" ? f.roomText : "The drive" + (one ? " is" : "s are") + " taken out of the " + role + " pool. Its data is not changed. Containers that use the pool stop briefly.",
    typed: s => bootData && f.only ? [{ word: "ERASE" }, { word: "REMOVE" }] : f.only ? [{ word: "REMOVE" }] : f.copyable && s.copy === "no" ? [{ word: "CONTINUE" }] : [],
    sure: () => bootData && f.only ? "I understand that the files in the Boot Drive Space will be permanently deleted." : f.only ? (role === "main" ? "I understand that the Main pool will be empty and the services that use it will save their files on the boot drive until a Main drive is added." : "I understand that backups stop until another backup drive is added.") : "I understand that the files on " + (one ? "this drive" : "these drives") + " will no longer show in the " + role + " pool.",
    ok: () => one ? "Take Drive Out" : "Take Drives Out", danger: s => f.only || (f.copyable && s.copy === "no") });
  if (r) startJob("disconnect", { ids: tiles.map(t => t.ren.id), copy: bootData ? "yes" : (r.answers.copy || "no"), typed: r.typed }, one ? tiles[0].d.name + " was taken out of the " + R + " Pool." : nDrives(tiles.length) + " were taken out of the " + R + " Pool.");
}
// The dialog that moves drives from one pool to the other.
async function moveDrives(tiles) {
  const f = poolFacts(tiles), role = tiles[0].ren.role, to = other(role), T = cap(to), R = cap(role), one = tiles.length === 1;
  const keepQ = (id, label, t) => ({ id, label, value: "keep", options: t.kind === "boot" ? [
    { value: "keep", label: "Keep the files in the space", hint: "The space moves as it is, so its files appear in the " + T + " pool." },
    { value: "erase", label: "Start with a new, empty space", hint: "The files in the space are deleted. A new, empty space of the same size joins the " + T + " pool." }] : [
    { value: "keep", label: "Keep the files on the drive", hint: "The drive is added to the " + T + " pool as it is, so its files appear in the " + T + " pool." },
    { value: "erase", label: "Erase the drive and format it", hint: "Everything on the drive is deleted. It joins the " + T + " pool as a new, empty drive." }] });
  const clash = tiles.some(t => t.kind === "boot") && bootIn(to);
  const questions = (one ? [keepQ("keep", "What should happen to the files on this drive?", tiles[0])] : tiles.map(t => keepQ("k-" + t.ren.id, t.d.name, t)))
    .concat([{ id: "copy", label: (one ? "Copy its files" : "Copy their files") + " to the other " + role + " drives first?", value: "yes", show: () => f.copyable, options: [
      { value: "yes", label: "Yes, copy them first (recommended)", hint: "Every file is copied and checked, so the " + role + " pool keeps them." },
      { value: "no", label: "No, do not copy them", hint: "The " + role + " pool loses the files of " + (one ? "this drive" : "these drives") + "." }] }]);
  const keepOf = (s, t) => one ? s.keep : s["k-" + t.ren.id];
  const erasing = s => tiles.filter(t => keepOf(s, t) === "erase");
  const r = await driveDialog({
    title: one ? "Move Drive to the " + T + " Pool" : "Move " + tiles.length + " Drives to the " + T + " Pool",
    lead: [one ? tiles[0].d.name + " moves from the " + R + " pool to the " + T + " pool." + (tiles[0].ren.has_data ? "  It holds " + humanBytes(tiles[0].ren.used_bytes) + "." : tiles[0].ren.used_bytes > 0 ? "  It has no files on it (the " + humanBytes(tiles[0].ren.used_bytes) + " used is the drive's own format)." : "  It holds no files.")
      : tiles.map(t => t.d.name).join(", ") + " move from the " + R + " pool to the " + T + " pool."],
    questions,
    refuse: () => clash ? "The " + T + " pool already has a Boot Drive Space. A pool can have only one." : f.only && role === "main" ? (one ? "This is the only Main drive. Moving it would remove the pool the services use. Add another Main drive first." : "These are all the Main drives. Moving them would remove the pool the services use. Leave at least one Main drive.") : null,
    warn: s => {
      const noCopy = f.copyable && s.copy === "no", e = erasing(s);
      const devs = x => x.map(t => t.kind === "boot" ? "the Boot Drive Space" : devOf(t)).join(", ");
      if (e.length && noCopy) return "The files on " + (one ? "this drive" : "the erased drives") + " will be permanently lost: " + (one ? "the drive is" : "they are") + " erased and the files are not copied anywhere.";
      if (e.length) return "Everything on " + devs(e) + " will be permanently deleted" + (f.copyable ? ", after its files are copied to the other " + role + " drives." : ".");
      if (f.only) return "No " + role + " drive stays, so nothing can be copied. The files stay on the " + (one ? "drive" : "drives") + " and show in the " + T + " pool. The " + R + " pool is empty until another drive is added.";
      if (f.noRoom && s.copy === "yes") return f.roomText;
      if (noCopy) return "The files go with the drive" + (one ? "" : "s") + " to the " + T + " pool. The " + R + " pool loses them.";
      return "The files stay on the drive" + (one ? "" : "s") + " and also show up in the " + T + " pool, while the " + R + " pool keeps its own copy. The two pools then hold some of the same files." + (f.only ? " This is the only Backup drive: backups stop until another backup drive is added." : "");
    },
    typed: s => {
      const t = [];
      erasing(s).forEach(x => { if (x.kind !== "boot") t.push({ word: devOf(x) }); });
      if (erasing(s).length) t.push({ word: "ERASE" });
      if (erasing(s).length < tiles.length) t.push({ word: "KEEP", auto: true });
      if (f.copyable && s.copy === "no") t.push({ word: "CONTINUE" });
      if (f.only) t.push({ word: "REMOVE" });
      return t;
    },
    sure: s => {
      const noCopy = f.copyable && s.copy === "no";
      if (erasing(s).length) return noCopy ? "I understand that everything on the erased drives will be permanently deleted and its files are not copied anywhere." : "I understand that everything on " + (one ? "this drive" : "the erased drives") + " will be permanently deleted.";
      return noCopy ? "I understand that the " + role + " pool will lose the files of " + (one ? "this drive" : "these drives") + "." : "I understand that backups stop until another backup drive is added.";
    },
    ok: s => erasing(s).length ? (one ? "Erase and Move Drive" : "Erase and Move Drives") : (one ? "Move Drive" : "Move Drives"), danger: s => erasing(s).length > 0 || (f.copyable && s.copy === "no") });
  if (!r) return;
  const copy = f.copyable ? r.answers.copy : "no";
  const body = one ? { ids: [tiles[0].ren.id], keep: r.answers.keep, copy, typed: r.typed }
    : { ids: tiles.map(t => t.ren.id + ":" + r.answers["k-" + t.ren.id]), copy, typed: r.typed };
  startJob("move", body, one ? tiles[0].d.name + " was moved to the " + T + " Pool." : nDrives(tiles.length) + " were moved to the " + T + " Pool.");
}

function powerFor(drive, power) {
  const dev = (drive.device || "").replace(/^\/dev\//, "");
  return (power || []).find(p => dev.startsWith(p.id) && /^p?\d*$/.test(dev.slice(p.id.length))) || null;
}
function rowFor(d, rows) {
  rows = rows || [];
  const disk = diskOf(d.device);
  return rows.find(r => r.name === d.name && diskOf(r.device) === disk) || rows.find(r => disk && diskOf(r.device) === disk) || rows.find(r => r.name === d.name) || null;
}
function runLook(kind) {
  return async () => {
    DRwait = kind === "health" ? "Reading the health of the drives..." : "Checking the drives...";
    drawDrives();
    try { const r = await api("GET", "/api/drives/" + kind); if (kind === "health") DRhealth = r; else DRcheck = r; } catch (e) { fail(e); }
    DRwait = "";
    drawDrives();
  };
}
function healthBlock(d) {
  const r = rowFor(d, DRhealth && DRhealth.drives);
  if (!DRhealth) return null;
  if (!r) return h("p", { class: "muted small" }, "Health: this drive did not report anything (a Boot Drive Space has no health reading of its own).");
  const bits = [typeof r.temperature_c === "number" ? r.temperature_c + " °C" : "", typeof r.power_on_hours === "number" ? r.power_on_hours.toLocaleString() + " hours on" : "",
    typeof r.reallocated_sectors === "number" ? r.reallocated_sectors + " moved sectors" : "", typeof r.pending_sectors === "number" ? r.pending_sectors + " waiting sectors" : ""].filter(Boolean);
  const bad = r.health === "FAILED" || r.pending_sectors > 0;
  return h("div", { class: "result" },
    h("div", { class: "row tight" }, h("b", {}, "Health"), h("span", { class: "pill " + (r.health === "PASSED" ? "ok" : bad ? "bad" : "dim") }, r.health === "PASSED" ? "Passed" : r.health === "FAILED" ? "Failing" : r.health === "asleep" ? "Asleep" : r.health === "unsupported" ? "Not Reported" : stateText(r.health))),
    bits.length ? h("p", { class: "muted small" }, bits.join("  ·  ")) : null,
    r.note ? h("p", { class: bad ? "badtext" : "muted small" }, cap(r.note)) : null,
    bad ? h("p", { class: "badtext" }, "Copy its files to another drive soon.") : null);
}
function checkBlock(d, spare) {
  const r = rowFor(d, DRcheck && DRcheck.drives);
  if (!DRcheck) return null;
  if (!r) return h("p", { class: "muted small" }, spare ? "Quick Check: nothing to check yet. It checks the drives in the Main and Backup pools, and this drive is not in a pool. Add it to a pool and check again." : "Quick Check: this drive has no result.");
  return h("div", { class: "result" },
    h("div", { class: "row tight" }, h("b", {}, "Quick Check"), h("span", { class: "pill " + (r.result === "ok" ? "ok" : r.result === "warn" ? "warn" : "bad") }, r.result === "ok" ? "OK" : r.result === "warn" ? "Warning" : "Problem")),
    (r.findings || []).length ? r.findings.map(f => h("p", { class: f.level === "problem" ? "badtext" : "muted small" }, cap(f.text))) : h("p", { class: "muted small" }, "The file system is clean, no errors are recorded and the drive reports no problem."));
}
function hddIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const mk = (tag, at) => { const e = document.createElementNS(ns, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const svg = mk("svg", { viewBox: "0 0 64 48", width: 64, height: 48, class: "hdd", "aria-hidden": "true" });
  svg.append(mk("rect", { x: 3, y: 4, width: 58, height: 40, rx: 7, class: "hdd-body" }), mk("circle", { cx: 26, cy: 24, r: 12, class: "hdd-disc" }), mk("circle", { cx: 26, cy: 24, r: 3.5, class: "hdd-hub" }),
    mk("path", { d: "M26 24 L45 11", class: "hdd-arm" }), mk("circle", { cx: 54, cy: 37, r: 2.2, class: "hdd-led" }));
  return svg;
}
function ring(used, size) {
  const pct = typeof used === "number" && typeof size === "number" && size > 0 ? Math.max(0, Math.min(100, Math.round(used * 100 / size))) : null;
  const R = 26, C = 2 * Math.PI * R, ns = "http://www.w3.org/2000/svg";
  const mk = (tag, at) => { const e = document.createElementNS(ns, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const svg = mk("svg", { viewBox: "0 0 64 64", width: 56, height: 56, class: "ring" + (pct !== null && pct >= 95 ? " full" : pct !== null && pct >= 85 ? " high" : ""), role: "img", "aria-label": pct === null ? "Usage not known" : pct + " percent used" });
  svg.append(mk("circle", { cx: 32, cy: 32, r: R, class: "ring-bg" }));
  if (pct !== null) svg.append(mk("circle", { cx: 32, cy: 32, r: R, class: "ring-fg", "stroke-dasharray": (C * pct / 100).toFixed(1) + " " + C.toFixed(1), transform: "rotate(-90 32 32)" }));
  const t = mk("text", { x: 32, y: 36, "text-anchor": "middle", class: "ring-t" });
  t.textContent = pct === null ? "-" : pct + "%";
  svg.append(t);
  return svg;
}
function tempCell(r, pw) {
  if (!DRhealth) return h("span", { class: "muted" }, "...");
  if (pw && pw.state === "asleep") return h("span", { class: "muted", title: "The drive is asleep, so its temperature is not read." }, "Asleep");
  if (!r || typeof r.temperature_c !== "number") return h("span", { class: "muted", title: r && r.health === "unsupported" ? "This drive does not report a temperature." : null }, "-");
  return h("span", { class: r.temperature_c >= 60 ? "badtext" : r.temperature_c >= 50 ? "warntext" : "" }, r.temperature_c + " °C");
}
function healthCell(r) {
  if (!DRhealth) return h("span", { class: "muted" }, "...");
  if (!r) return h("span", { class: "muted", title: "This drive did not report anything." }, "-");
  const bad = r.health === "FAILED" || r.pending_sectors > 0;
  return h("span", { class: "pill " + (r.health === "PASSED" && !bad ? "ok" : bad ? "bad" : "dim"), title: r.health === "unsupported" ? (cap(r.note) || "This drive does not report its health.") : null },
    bad && r.health !== "FAILED" ? "Warning" : r.health === "PASSED" ? "Passed" : r.health === "FAILED" ? "Failing" : r.health === "asleep" ? "Asleep" : r.health === "unsupported" ? "Not Reported" : stateText(r.health));
}

let DRsel = new Set(), DRselMode = false, DRdrag = null, DRdrawLater = false, DRcard = null, DRlast = null;
function tilesNow() {
  if (!DR) return [];
  const st = DR.status || {}, act = DR.actions || {};
  const lend = bootTile();
  const list = (st.drives || []).filter(d => !(lend.length && /^boot\/system drive/.test(d.state || ""))).map(d0 => {
    const ren = (act.rename || []).find(a => d0.mount && d0.mount.split("/").pop() === a.id) || null;
    const d = ren && ren.boot_section ? Object.assign({}, d0, { name: bootSectionName(d0) }) : d0;
    const sp = ren ? null : (act.spare || []).find(a => diskOf(d.device) === a.id) || null;
    const kind = ren ? (ren.boot_section ? "boot" : "pool") : sp ? "spare" : "other";
    const group = kind === "spare" ? "spare" : (kind === "pool" || kind === "boot") && ren.connected ? ren.role : "";
    return { d, ren, sp, kind, group, id: ren ? ren.id : sp ? sp.id : (d.device && d.device !== "-" ? d.device : d.name) };
  });
  const arr = arrayTile(st, list);
  return list.concat(arr ? [arr] : [], lend);
}
const isMember = t => t.kind === "other" && t.d.role === "array";
function arrayTile(st, list) {
  if (!st.array) return null;
  const p = (st.pools || []).find(x => x.role === "main") || {}, members = list.filter(isMember);
  const ok = /^(online|clean|active|optimal)/i.test(st.array.health || "");
  return { d: { name: st.array.title, device: "-", role: "main", state: ok ? "connected" : (st.array.health || "unknown"), size_bytes: p.size_bytes, used_bytes: p.used_bytes, free_bytes: p.free_bytes, mount: p.path },
    ren: null, sp: null, kind: "array", group: "", id: "ARRAY", members, array: st.array };
}
function bootLimits() {
  const bl = ((DR && DR.status) || {}).boot_limits;
  if (!bl || bl.small || typeof bl.max_bytes !== "number" || bl.max_bytes < bl.min_bytes || (bl.main && bl.backup)) return null;
  return Object.assign({ lo: Math.ceil(bl.min_bytes / bl.unit_bytes), hi: Math.floor(bl.max_bytes / bl.unit_bytes) }, bl);
}
const bootIn = role => ((DR && DR.actions && DR.actions.rename) || []).some(a => a.boot_section && a.role === role);
function bootTile() {
  const bl = bootLimits();
  if (!bl || bl.hi < bl.lo) return [];
  return [{ d: { name: "Boot Drive", device: "-", role: "bootfree", state: "connected", size_bytes: bl.max_bytes, used_bytes: null, free_bytes: null, mount: "" }, ren: null, sp: null, kind: "bootfree", group: "bootfree", id: "BOOTFREE" }];
}
const tileById = id => tilesNow().find(t => t.id === id) || null;
function selTiles() { return tilesNow().filter(t => DRsel.has(t.id)); }
function toggleSel(t) {
  if (!t.group || DRbusy || t.kind === "bootfree") return;
  if (DRsel.has(t.id)) DRsel.delete(t.id);
  else {
    const have = selTiles()[0];
    if (have && have.group !== t.group) { toast("Select drives from one place: the Drives box, or one pool.", true); return; }
    DRsel.add(t.id);
  }
  drawDrives();
}
function dotBad(t) { return stateClass(t.d.state) === "bad"; }
function tile(t) {
  const d = t.d, pw = powerFor(d, (DR.actions || {}).power), hr = rowFor(d, DRhealth && DRhealth.drives);
  const bad = hr && (hr.health === "FAILED" || hr.pending_sectors > 0);
  const prog = DRjob && DRjob.running && (DRjob.items || []).includes(t.id) ? ((DRjob.progress || {})[t.id] || { pct: 0, text: "Waiting" }) : null;
  const dim = DRbusy && !prog;
  const sel = DRsel.has(t.id);
  const used = t.kind === "array" ? (typeof d.used_bytes === "number" ? humanBytes(d.used_bytes) + " of " + humanBytes(d.size_bytes) + " used  ·  " : "") + nDrives(t.members.length).toLowerCase() : t.kind === "bootfree" ? "up to " + humanBytes(d.size_bytes) + " to lend" : typeof d.used_bytes === "number" ? humanBytes(d.used_bytes) + " of " + humanBytes(d.size_bytes) + " used" : typeof d.size_bytes === "number" ? humanBytes(d.size_bytes) + " drive" : "";
  const draggable = !!t.group && !DRbusy;
  const el = h("div", {
    class: "tile" + (sel ? " sel" : "") + (t.group ? "" : " locked") + (dim ? " dim" : "") + (prog ? " working" : "") + (pw && pw.state === "asleep" ? " asleep" : ""),
    role: "button", tabindex: 0, draggable: draggable ? "true" : "false", "data-id": t.id, "data-group": t.group,
    "aria-label": d.name + ", " + stateText(d.state) + (used ? ", " + used : "") + (sel ? ", selected" : ""),
    title: d.name + (d.device && d.device !== "-" ? "  ·  " + d.device : ""),
    onclick: ev => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey || DRselMode) { ev.preventDefault(); toggleSel(t); } else openCard(t.id); },
    onkeydown: ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); if (ev.ctrlKey || ev.metaKey || ev.shiftKey || DRselMode) toggleSel(t); else openCard(t.id); } },
    ondragstart: ev => dragStart(ev, t),
    ondragend: dragEnd },
    h("div", { class: "tname" }, d.name),
    h("div", { class: "ticon" }, hddIcon(),
      h("span", { class: "dot " + (dotBad(t) ? "bad" : "ok"), title: dotBad(t) ? stateText(d.state) : "Connected", role: "img", "aria-label": dotBad(t) ? stateText(d.state) : "Connected" }),
      bad ? h("span", { class: "warnmark", title: "The drive reports a problem. Press it for the health details." }, "!") : null,
      (t.kind === "other" || (t.kind === "boot" && !t.group)) ? h("span", { class: "lock", title: t.kind === "boot" ? "This Boot Drive Space is not connected." : "This drive is managed outside the pools.", "aria-hidden": "true" }, "🔒") : null),
    prog ? h("div", { class: "tprog", role: "progressbar", "aria-valuenow": prog.pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": d.name + ": " + prog.text },
        h("div", { class: "bar" }, h("i", { style: { width: Math.max(4, prog.pct) + "%" } })), h("small", {}, prog.text + (/%$/.test(prog.text) ? "" : "  " + prog.pct + "%")))
      : [usageBar(d.used_bytes, d.size_bytes) || h("div", { class: "usebar ghost" }), h("div", { class: "tused" }, used || "Size unknown")]);
  return el;
}
function dragStart(ev, t) {
  if (DRbusy || !t.group) { ev.preventDefault(); return; }
  const sel = selTiles(), ids = DRsel.has(t.id) ? sel.map(x => x.id) : [t.id];
  if (DRsel.has(t.id) && sel.some(x => x.group !== t.group)) { ev.preventDefault(); toast("Select drives from one place: the Drives box, or one pool.", true); return; }
  DRdrag = { ids, group: t.group };
  try { ev.dataTransfer.setData("text/plain", ids.join(",")); ev.dataTransfer.effectAllowed = "move"; } catch (e) {  }
  if (drivesBox) drivesBox.dataset.drag = t.group;
  document.querySelectorAll(".tile").forEach(x => { if (ids.includes(x.dataset.id)) x.classList.add("dragging"); });
}
function dragEnd() {
  DRdrag = null;
  if (drivesBox) delete drivesBox.dataset.drag;
  document.querySelectorAll(".dzone.over").forEach(z => z.classList.remove("over"));
  document.querySelectorAll(".tile.dragging").forEach(z => z.classList.remove("dragging"));
  if (DRdrawLater) { DRdrawLater = false; drawDrives(); }
}
function zone(kind, accepts, kids, extra) {
  const ok = () => DRdrag && accepts.includes(DRdrag.group) && !(DRdrag.group === kind);
  return h("div", Object.assign({
    class: "dzone zone-" + kind, "data-zone": kind, "data-accepts": accepts.join(" "),
    ondragover: ev => { if (ok()) { ev.preventDefault(); ev.currentTarget.classList.add("over"); } },
    ondragleave: ev => { if (!ev.currentTarget.contains(ev.relatedTarget)) ev.currentTarget.classList.remove("over"); },
    ondrop: ev => { ev.preventDefault(); ev.currentTarget.classList.remove("over"); dropOn(kind); } }, extra || {}), kids);
}
function dropOn(kind) {
  const drag = DRdrag;
  dragEnd();
  if (!drag || DRbusy) return;
  const tiles = drag.ids.map(tileById).filter(Boolean);
  if (!tiles.length) return;
  if (drag.group === "bootfree" && (kind === "main" || kind === "backup")) bootAdd(kind);
  else if (drag.group === "spare" && (kind === "main" || kind === "backup")) addDrives(tiles, kind);
  else if ((drag.group === "main" || drag.group === "backup") && kind === other(drag.group)) moveDrives(tiles);
  else if ((drag.group === "main" || drag.group === "backup") && kind === "drives") takeOutDrives(tiles);
}
function selBar() {
  const sel = selTiles();
  if (!sel.length) return null;
  const g = sel[0].group, n = sel.length;
  const go = f => () => f(selTiles());
  return h("div", { class: "selbar", role: "region", "aria-label": "Selected drives" },
    h("b", {}, nDrives(n) + " selected"),
    g === "spare" ? [h("button", { class: "small", disabled: !!DRbusy, onclick: go(t => addDrives(t, "main")) }, "Add to Main"), h("button", { class: "small", disabled: !!DRbusy, onclick: go(t => addDrives(t, "backup")) }, "Add to Backup")] :
      [h("button", { class: "small", disabled: !!DRbusy, onclick: go(t => moveDrives(t)) }, "Move to " + cap(other(g))), h("button", { class: "small danger", disabled: !!DRbusy, onclick: go(t => takeOutDrives(t)) }, "Take Out")],
    h("button", { class: "small", onclick: () => { DRsel = new Set(); drawDrives(); } }, "Clear"));
}
function poolBox(p, tiles) {
  const T = (ROLE_TEXT[p.role] || p.role) + " Pool";
  return zone(p.role, ["spare", other(p.role)].concat(bootIn(p.role) ? [] : ["bootfree"]), [
    h("div", { class: "ph" },
      h("div", { class: "pt" }, h("h2", {}, T), h("span", { class: "sub" }, p.path + (p.mounted ? "  ·  " + (p.filesystem || "") : ""))),
      p.mounted ? [ring(p.used_bytes, p.size_bytes), h("div", { class: "pu" }, h("b", {}, humanBytes(p.used_bytes) + " used"), h("span", { class: "sub" }, humanBytes(p.free_bytes) + " free of " + humanBytes(p.size_bytes)))] : h("div", { class: "pu" }, h("span", { class: "sub" }, "Not mounted")),
      h("span", { class: "pill " + (p.mounted ? "ok" : "bad") }, p.mounted ? "Online" : "Offline"),
      p.mounted && tiles.filter(t => t.kind === "pool").length >= 2 ? h("button", { class: "small", disabled: !!DRbusy || !!DRwait, onclick: () => moveFoldersDialog(p.role), title: "Move whole folders (for example the movies and shows) from one drive of this pool to another" }, "Move Folders") : null),
    h("div", { class: "tiles" }, tiles.length ? tiles.map(tile) : h("p", { class: "dropnote" }, "Drag a drive here to add it to the " + (ROLE_TEXT[p.role] || p.role) + " pool."))], { class: "dzone card pool zone-" + p.role });
}
function cardStat(label, ...kids) { return h("div", { class: "st" }, h("small", {}, label), h("div", {}, kids)); }
function bootCardBody(t) {
  const bl = bootLimits(), dis = !!DRbusy || !!DRwait, go = f => () => { closeCard(); f(); };
  const btn = (role, label) => h("button", { class: "small", disabled: dis || bootIn(role), title: bootIn(role) ? "The " + cap(role) + " pool already has a Boot Drive Space" : "", onclick: go(() => bootAdd(role)) }, label);
  return [
    h("p", { class: "muted" }, "The drive the system runs from. Part of its free space can be used as a drive of Main or Backup (a Boot Drive Space)."),
    h("div", { class: "stats" },
      cardStat("Free Space", typeof ((DR.status || {}).boot_free_bytes) === "number" ? humanBytes(DR.status.boot_free_bytes) : "-"),
      cardStat("Can Lend", bl ? bl.lo + " to " + bl.hi + " " + bl.unit : "-"),
      cardStat("Always Kept Free", bl ? humanBytes(bl.max_bytes > 0 ? DR.status.boot_free_bytes - bl.max_bytes : 0) : "-")),
    h("div", { class: "row tight cardactions" }, btn("main", "Add to Main"), btn("backup", "Add to Backup")),
    h("p", { class: "muted small" }, "This tile can also be dragged into Main or Backup. A Boot Drive Space is the last drive its pool uses. It can be moved to the other pool or removed at any time.")];
}
function arrayCardBody(t) {
  const d = t.d, a = t.array || {};
  return [
    h("p", { class: "muted" }, "A RAID or ZFS setup: its drives work together as one pool, so the drives cannot be moved or erased individually here."),
    h("div", { class: "stats" },
      cardStat("Health", h("span", { class: "pill " + (t.d.state === "connected" ? "ok" : "bad") }, cap(String(a.health || "unknown").toLowerCase()))),
      cardStat("Size", typeof d.size_bytes === "number" ? humanBytes(d.size_bytes) : "-"),
      cardStat("Used", typeof d.used_bytes === "number" ? humanBytes(d.used_bytes) + " (" + humanBytes(d.free_bytes) + " free)" : "-"),
      cardStat("Pool", "Main Pool")),
    typeof d.used_bytes === "number" ? usageBar(d.used_bytes, d.size_bytes) : null,
    h("div", { class: "stats" }, t.members.map(m => cardStat(m.d.name, humanBytes(m.d.size_bytes), h("span", { class: "devpath" }, m.d.device || "")))),
    h("p", { class: "muted small" }, "To remove this setup, run \"sudo drives release\" on the server. It asks for confirmation because it erases the drives of the setup.")];
}
function cardBody(t) {
  if (t.kind === "array") return arrayCardBody(t);
  if (t.kind === "bootfree") return bootCardBody(t);
  const d = t.d, act = DR.actions || {}, pw = powerFor(d, act.power), hr = rowFor(d, DRhealth && DRhealth.drives);
  const dis = !!DRbusy, ren = t.ren, sp = t.sp, wait = !!DRwait;
  const dev = devOf(t);
  const ident = hr ? [hr.model, hr.serial ? "Serial " + hr.serial : "", hr.filesystem ? hr.filesystem + (hr.label ? ' "' + hr.label + '"' : "") : ""].filter(Boolean).join("  ·  ") : "";
  const used = typeof d.used_bytes === "number" ? d : hr && typeof hr.used_bytes === "number" ? { used_bytes: hr.used_bytes, free_bytes: hr.free_bytes, size_bytes: d.size_bytes } : null;
  const poolName = t.kind === "spare" ? "Not in a pool" : t.kind === "other" ? "Outside the pools" : cap(ren.role) + " Pool";
  const go = f => () => { closeCard(); f(); };
  const btn = (label, f, opt) => h("button", { class: (opt && opt.danger ? "danger " : "") + "small", disabled: dis || wait || (opt && opt.off), onclick: f }, label);
  const connected = (d.state || "").startsWith("connected") || t.kind === "spare";
  const actions = [
    ren && btn("Rename", go(() => renameDrive(ren))),
    ren && ren.custom && btn("Automatic Name", go(() => autoName(ren))),
    pw && pw.state !== "asleep" && btn("Put to Sleep", go(() => driveDo("sleep", { id: pw.id }))),
    pw && pw.state === "asleep" && btn("Wake Up", go(() => driveDo("wake", { id: pw.id }))),
    (t.kind === "pool" || t.kind === "boot") && ren.connected && btn("Move to " + cap(other(ren.role)), go(() => moveDrives([t]))),
    (t.kind === "pool" || t.kind === "boot") && ren.connected && btn("Take Out", go(() => takeOutDrives([t])), { danger: true }),
    sp && btn("Add to Main", go(() => addDrives([t], "main"))),
    sp && btn("Add to Backup", go(() => addDrives([t], "backup"))),
    sp && btn("Erase", go(() => eraseSpare(sp)), { danger: true })].filter(Boolean);
  return [
    h("p", { class: "muted" }, [d.device && d.device !== "-" ? d.device : "", ident].filter(Boolean).join("  ·  ")),
    h("div", { class: "stats" },
      cardStat("Status", h("span", { class: "pill " + stateClass(d.state), title: STATE_HINT[d.state] || null }, stateText(d.state))),
      cardStat("Power", pw ? h("span", { class: "pill " + (pw.state === "asleep" ? "dim" : "") }, pw.state === "asleep" ? "Asleep" : pw.state === "awake" ? "Awake" : "Unknown")
        : hr && hr.removable ? h("span", { class: "pill", title: "A USB stick or memory card has no motor, so it never sleeps." }, "Always On") : h("span", { class: "muted" }, "-")),
      cardStat("Temp", tempCell(hr, pw)),
      cardStat("Health", healthCell(hr)),
      cardStat("Hours On", hr && typeof hr.power_on_hours === "number" ? hr.power_on_hours.toLocaleString() : h("span", { class: "muted" }, DRhealth ? "-" : "...")),
      cardStat("Size", typeof d.size_bytes === "number" ? humanBytes(d.size_bytes) : "-"),
      cardStat("Used", used ? humanBytes(used.used_bytes) + " (" + humanBytes(used.free_bytes) + " free)" : t.kind === "spare" && !DRhealth ? "..." : "-"),
      cardStat("Pool", poolName)),
    used ? usageBar(used.used_bytes, used.size_bytes || (used.used_bytes + used.free_bytes)) : null,
    connected ? h("div", { class: "row tight" },
      btn(DRhealth ? "Check Health Again" : "Check Health", runLook("health")),
      btn(DRcheck ? "Run Quick Check Again" : "Run Quick Check", runLook("check"))) : h("p", { class: "muted small" }, "This drive is not connected. Connect it and press Fix Drives."),
    wait ? h("p", { class: "muted small", role: "status" }, DRwait) : null,
    healthBlock(d), checkBlock(d, !!sp),
    actions.length ? h("div", { class: "row tight cardactions" }, actions) : null,
    h("p", { class: "muted small" }, "Health shows what the drive reports about itself (SMART). A sleeping drive is not woken up. The quick check looks for file system errors and changes nothing." + (dev !== "/dev/" ? "" : ""))];
}
function openCard(id) {
  closeCard();
  const t = tileById(id);
  if (!t) return;
  const body = h("div", {});
  const d = h("dialog", { class: "wide dcard" }, h("h2", {}, t.d.name), body, h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => closeCard() }, "Close")));
  d.addEventListener("close", () => { d.remove(); if (DRcard && DRcard.dlg === d) DRcard = null; });
  DRcard = { id, dlg: d, body, title: d.querySelector("h2") };
  document.body.append(d);
  refreshCard();
  d.showModal();
}
function refreshCard() {
  if (!DRcard) return;
  const t = tileById(DRcard.id);
  if (!t) { closeCard(); return; }
  DRcard.title.textContent = t.d.name;
  put(DRcard.body, cardBody(t));
}
function closeCard() { if (DRcard) { const d = DRcard.dlg; DRcard = null; try { d.close(); } catch (e) {  } d.remove(); } }
async function abortJob() {
  const act = DRbusy;
  if (!/^(add|disconnect|move|setup|appsfix)$/.test(act) || (DRjob && DRjob.stopping)) return;
  if (act === "appsfix") {
    if (!await confirmBox("Cancel the Copy?", "The copy stops now and the files already copied from the backup are removed. Files that were in Main before are not changed. Immich and Nextcloud stay stopped, and the restore can be started again later.", "Cancel the Copy", true)) return;
    try { const r = await api("POST", "/api/drives/abort", {}); if (DRjob) DRjob.stopping = true; toast(r.message || "Stopping."); } catch (e) { fail(e); }
    drawDrives();
    return;
  }
  const text = act === "add"
    ? "Drives that are not yet added are not added. A drive that is already added stays added. A drive that is being erased finishes that step first."
    : act === "setup"
    ? "The copy stops immediately. The Main pool stays exactly as it is, with all of its files. The new setup is removed again and its drives are left empty."
    : "A drive that is still copying stops immediately and stays where it is, with its files. A drive that is already done is returned to the pool it came from. A drive that is being erased finishes that step first. Files already copied to other drives stay there as extra copies.";
  if (!await confirmBox("Abort This Change?", text, "Abort", true)) return;
  try {
    const r = await api("POST", "/api/drives/abort", {});
    if (DRjob) DRjob.stopping = true;
    toast(r.message || "Stopping.");
  } catch (e) { fail(e); }
  drawDrives();
}
let DRlogOpen = false;
function stepsBox(lines) {
  const pre = h("pre", { class: "joblog" }, lines.join("\n"));
  const box = h("details", { class: "joblogbox", open: DRlogOpen }, h("summary", {}, "Show the steps"), pre);
  box.addEventListener("toggle", () => { DRlogOpen = box.open; });
  const keep = DRlogOpen && drivesBox && drivesBox.querySelector("details.joblogbox pre.joblog");
  if (keep) { const atEnd = keep.scrollTop + keep.clientHeight >= keep.scrollHeight - 4; setTimeout(() => { pre.scrollTop = atEnd ? pre.scrollHeight : keep.scrollTop; }, 0); }
  return box;
}
// Build the parts of the Drives tab from the state the server sent.
function drivesParts() {
  const out = [];
  if (DRwait || DRbusy) {
    const lines = DRjob && DRjob.lines ? DRjob.lines.filter(l => !/\(typed in the panel\)|^Type /.test(l)).slice(-60) : [];
    const copying = !!DRjob && Object.values(DRjob.progress || {}).some(p => /^Copying files/.test(p.text || ""));
    const stopping = !!(DRjob && DRjob.stopping), canStop = !!DRbusy && (/^(add|disconnect|move)$/.test(DRbusy) || ((DRbusy === "setup" || DRbusy === "appsfix") && copying));
    const rp = (DRbusy === "appsfix" || DRbusy === "moveboot" || DRbusy === "movefolders") && DRjob && DRjob.progress ? DRjob.progress[DRbusy === "movefolders" ? "folders" : DRbusy] : null;
    out.push(h("div", { class: "card working", role: "status" }, DRbusy ? (stopping ? "Stopping at the next safe moment..." : (JOB_TEXT[DRbusy] || "Working...")) : DRwait,
      canStop ? h("div", { class: "row tight" }, h("button", { class: "danger small", disabled: stopping, onclick: abortJob, title: "Stops what is not finished and returns the drives that are done to their previous pool" }, stopping ? "Stopping..." : (DRbusy === "appsfix" ? "Cancel" : "Abort")),
        stopping ? h("span", { class: "muted small" }, DRbusy === "appsfix" ? "The copy has been told to stop. The files copied so far are being removed. This can take a minute or two." : DRbusy === "setup" ? "The copy has been told to stop. The drives must finish writing what they already received, and then the new setup is removed and the services start again. This can take a few minutes, longer if more was already copied. The Main pool is not changed." : "A copy stops immediately; a step that has started finishes first. Drives that are already done are returned to their previous pool. This can take a few minutes.") : null) : null,
      rp ? h("div", { class: "tprog big", role: "progressbar", "aria-valuenow": rp.pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": rp.text },
        h("div", { class: "bar" }, h("i", { style: { width: Math.max(2, rp.pct) + "%" } })), h("small", {}, rp.text + "  (" + rp.pct + "%)")) : null,
      DRbusy === "appsfix" && !stopping ? h("p", { class: "muted small" }, copying ? "Cancel stops the copy and removes the files copied so far, so Main has none of this restore's data. The page can be left; the work continues." : "The page can be left; the work continues. The Cancel button appears while the files are being copied.") : null,
      DRbusy && /^(add|wipe|disconnect|move|movefolders)$/.test(DRbusy) ? h("p", { class: "muted small" }, "Copying files can take a long time. The page can be left open or closed; the work continues.") : null,
      DRbusy === "setup" && !stopping ? h("p", { class: "muted small" }, copying ? "The process can be stopped while the files are copied, and the Main pool then stays as it is. The page can be left; the work continues." : "A new setup can be stopped only while its files are copied (the Abort button appears then). The page can be left; the work continues.") : null,
      lines.length ? stepsBox(lines) : null));
  }
  if (DRfail && !DRbusy) out.push(h("div", { class: "card failcard", role: "alert" }, h("h2", {}, "What Happened"),
    h("p", {}, h("b", {}, DRfail.what + " did not work. "), DRfail.message),
    h("p", { class: "muted small" }, "Nothing else was changed unless the message above says so. " + DRfail.time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })),
    DRfail.lines.length ? stepsBox(DRfail.lines) : null,
    h("div", { class: "row tight" }, h("button", { class: "small", onclick: () => { DRfail = null; drawDrives(); } }, "Dismiss"))));
  if (DRerr) out.push(h("div", { class: "card", role: "alert" }, h("h2", {}, "The Drives Could Not Be Read"), h("p", { class: "muted" }, DRerr), h("button", { onclick: loadDrives }, "Try Again")));
  if (!DR) return out;
  const st = DR.status || {}, drives = st.drives || [];
  const off = !!DRbusy || !!DRwait;
  const tiles = tilesNow();
  out.push(h("div", { class: "dbar" },
    h("div", { class: "info" },
      st.last_backup ? h("span", {}, "Last backup: " + st.last_backup) : null,
      typeof st.boot_free_bytes === "number" ? h("span", {}, "Free space on the boot drive: " + humanBytes(st.boot_free_bytes)) : null),
    h("button", { class: "small" + (DRselMode ? " on" : ""), "aria-pressed": DRselMode ? "true" : "false", disabled: !!DRbusy, onclick: () => { DRselMode = !DRselMode; if (!DRselMode) DRsel = new Set(); drawDrives(); }, title: "Press drives to select several, then use the buttons that appear" }, DRselMode ? "Done Selecting" : "Select"),
    h("button", { class: "small", disabled: off, onclick: () => { DRhealth = null; loadDrives(); } }, "Refresh"),
    h("button", { class: "small", disabled: !!DRbusy, onclick: remountDrives, title: "Mounts every drive and pool again from the saved setup and checks that Immich and Nextcloud find their files (after a disconnection, a power loss or a missing drive)" }, "Fix Drives")));
  if ((st.main_empty || st.main_on_boot) && !DRbusy) {
    out.push(h("div", { class: "card warncard", role: "alert" }, h("h2", {}, st.main_on_boot ? "A Main Drive Is Missing" : "Main Has No Drive"),
      h("p", {}, st.main_on_boot
        ? "The Main drive was not found, so the services (for example Immich and Nextcloud) are running from the boot drive. Files on the missing drive are not available until it is back."
        : "Nothing is connected to the Main pool, so the services (for example Immich and Nextcloud) are using the boot drive as storage."),
      h("p", { class: "muted small" }, st.main_on_boot
        ? "Connect the drive and press Fix Drives. Files saved on the boot drive in the meantime can then be copied to the drive."
        : "To use a drive instead, drag it into Main, or press Configure Drives and build a setup. Files already saved on the boot drive are copied to the drive first.")));
  }
  if (st.boot_files_waiting && !DRbusy) {
    out.push(h("div", { class: "card warncard", role: "status" }, h("h2", {}, "Files Are Waiting On The Boot Drive"),
      h("p", {}, "Some files were saved on the boot drive while Main had no drive. They are hidden while the Main pool is mounted."),
      h("p", { class: "muted small" }, "This copies them to the Main pool, checks every file, and only then removes the old copies from the boot drive. Photos, videos and documents are not involved: only the small files that kept the services running. The services stop briefly and start again."),
      h("div", { class: "row tight" }, h("button", { class: "primary", onclick: moveBootFiles }, "Move the Files to the Drive"))));
  }
  const ac = appsCard();
  if (ac && !DRbusy) out.push(ac);
  out.push(selBar());
  const inPool = t => t.kind === "pool" || t.kind === "boot" || t.kind === "array" || (t.kind === "other" && (t.d.role === "main" || t.d.role === "backup"));
  const top = tiles.filter(t => !inPool(t) && !isMember(t));
  out.push(zone("drives", ["main", "backup"], [
    h("div", { class: "ph" }, h("div", { class: "pt" }, cardHead("Drives", "run"), h("span", { class: "sub" }, "Connected but not in a pool. Drag a drive into Main or Backup, or select it for its details and buttons (a phone uses the buttons). Hold Ctrl or Shift while selecting, or use Select, to choose several.")),
      h("span", { class: "pill dim" }, nDrives(top.filter(t => t.kind !== "bootfree").length)),
      h("button", { class: "small" + (DRcfg ? " on" : ""), "aria-expanded": DRcfg ? "true" : "false", disabled: off, onclick: openConfig, title: "Scans the spare drives and suggests a setup for them (ZFS, RAID, SnapRAID, a pool)" }, "Configure Drives")),
    cfgBox(),
    h("div", { class: "tiles" }, top.length ? top.map(tile) : h("p", { class: "dropnote" }, "No spare drives. Connect a drive and press Refresh. Drag a drive from a pool here to remove it from the pool."))], { class: "dzone card pool zone-drives" }));
  out.push(h("div", { class: "pools" }, (st.pools || []).map(p => poolBox(p, tiles.filter(t => inPool(t) && t.d.role === p.role)))));
  if (!drives.length && !(st.pools || []).length) out.push(h("p", { class: "muted" }, "No drives were found."));
  if ((DR.actions || {}).can_sleep === false) out.push(h("p", { class: "muted small" }, "Sleep and wake need the hdparm tool, which is not installed on this machine."));
  return out;
}
function drivesBody() { return [drivesParts()]; }
function viewDrives() {
  drivesBox = h("div", {});
  put(drivesBox, drivesBody());
  api("GET", "/api/drives/job").then(j => {
    if (j.running) {
      DRbusy = j.action; DRjob = j; followJob(); drawDrives();
      api("GET", "/api/drives").then(d => { if (!DR) { DR = d; drawDrives(); } }).catch(() => {  });
    } else loadDrives();
  }).catch(() => loadDrives());
  return drivesBox;
}

let UPD = null, UPDerr = "", UPDtimer = 0, UPDjob = null, UPDwas = "", UPDheld = "";
const updBox = h("div", { class: "upd" });
const UPD_WORKING = { check: "Looking for new versions...", containers: "Updating the containers...", "containers-now": "Updating the containers...", system: "Updating the system...", restart: "Restarting the machine..." };

function updAgo(then, now) {
  if (!then) return "never";
  const m = Math.max(0, Math.round((now - then) / 60));
  return m < 2 ? "just now" : m < 120 ? m + " minutes ago" : m < 2880 ? Math.round(m / 60) + " hours ago" : Math.round(m / 1440) + " days ago";
}
async function loadUpdates(fresh) {
  try { UPD = await api("GET", "/api/updates" + (fresh === true ? "?fresh=1" : "")); UPDerr = ""; if (UPD.job && UPD.job.running) { UPDjob = UPD.job; UPDwas = UPD.job.action; followUpdates(); } } catch (e) { UPD = null; UPDerr = e.message; }
  drawUpdates();
}
function followUpdates() {
  clearTimeout(UPDtimer);
  const tick = async () => {
    if (!updBox.isConnected) return;
    let j;
    try { j = await api("GET", "/api/updates/job"); } catch (e) { UPDtimer = setTimeout(tick, 3000); return; }
    if (j.running) { UPDjob = j; drawUpdates(); UPDtimer = setTimeout(tick, 1500); return; }
    UPDjob = null;
    const said = UPDwas;
    UPDwas = "";
    if (said === "containers" || said === "containers-now") UPDheld = j.held ? j.held : "";
    await loadUpdates();
    if (said) toast(j.message || "Done.", !!j.rc);
  };
  tick();
}
async function updStart(what, extra) {
  if (UPDjob && UPDjob.running) return;
  try {
    await api("POST", "/api/updates/start", Object.assign({ what }, extra || {}));
    UPDjob = { running: true, action: what, lines: [], pct: null, stage: "" };
    UPDwas = what;
    drawUpdates();
    followUpdates();
  } catch (e) { fail(e); }
}
async function updAnyway() {
  if (!(await confirmBox("Update anyway?", "The update is held back because " + UPDheld + ". Updating now can slow that down or interrupt it, and each service restarts briefly. Update now?", "Update Anyway", true))) return;
  UPDheld = "";
  updStart("containers-now");
}
async function updRestart() {
  if (!(await confirmBox("Restart the machine?", "Every service stops for a minute or two and restarts on its own. Do not restart during a backup or upload.", "Restart Now", true))) return;
  updStart("restart", { confirm: true });
}
function updRow(title, sub, pill, buttons, prog) {
  return h("div", { class: "bkt" }, h("div", { class: "ph" }, h("div", { class: "pt" }, h("h3", {}, title), h("span", { class: "sub" }, sub)), pill, buttons), prog || null);
}
function updBar(job) {
  const pct = typeof job.pct === "number" ? Math.max(2, Math.min(100, job.pct)) : null;
  const words = job.stage || UPD_WORKING[job.action] || "Working...";
  return h("div", { class: "bkprog updprog" },
    h("div", { class: "bar" + (pct === null ? " wait" : ""), role: "progressbar", "aria-label": words, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": pct === null ? null : String(pct) },
      h("i", { style: { width: (pct === null ? 100 : pct) + "%" } })),
    h("span", { class: "muted small" }, words + (pct === null ? "" : "  (" + pct + "%)")));
}
// Draw the Updates tab: what is waiting, the progress of a running update and its output.
function drawUpdates() {
  const busy = !!(UPDjob && UPDjob.running);
  const body = [h("div", { class: "ph" },
    h("div", { class: "pt" }, cardHead("Updates", "run"), h("span", { class: "sub" }, "What is waiting to be updated. The bell on the dashboard shows the same things.")),
    h("button", { class: "small", disabled: busy, onclick: () => loadUpdates(true) }, "Refresh"))];
  if (UPDerr) body.push(h("p", { class: "badtext", role: "alert" }, UPDerr), h("button", { class: "small", onclick: loadUpdates }, "Try Again"));
  else if (!UPD) body.push(h("p", { class: "muted" }, "Looking at the updates..."));
  else {
    const n = UPD.containers.length;
    const names = UPD.containers.map(c => c.name).join(", ");
    body.push(h("div", { class: "bkl" },
      updRow("Containers", n ? n + " waiting: " + names + ". A quick database dump is made first, then each service is updated one at a time." : "Everything is up to date. Last looked " + updAgo(UPD.checked, UPD.now) + ".",
        h("span", { class: "pill " + (n ? "warn" : "ok") }, n ? n + " waiting" : "Up to date"),
        h("div", { class: "pills" }, h("button", { class: "small", disabled: busy, onclick: () => updStart("check") }, "Check Now"),
          h("button", { class: "small primary", disabled: busy || !n, onclick: () => updStart("containers") }, "Update Containers")),
        busy && ["containers", "containers-now", "check"].includes(UPDjob.action) ? updBar(UPDjob)
          : UPDheld ? h("div", { class: "updheld", role: "status" },
            h("span", { class: "badtext" }, "Nothing was updated: " + UPDheld + "."),
            h("span", { class: "muted small" }, "Wait for it to finish and press Update Containers again, or update now."),
            h("button", { class: "small", onclick: updAnyway }, "Update Anyway")) : null),
      updRow("System", UPD.system === null ? "Not checked yet. Press Update System to check and install." : UPD.system ? UPD.system + " package" + (UPD.system === 1 ? "" : "s") + " waiting (Ubuntu or Mint). Installing can take several minutes." : "Everything that can be installed is installed." + (UPD.kept_back ? " " + UPD.kept_back + " more " + (UPD.kept_back === 1 ? "package is" : "packages are") + " held back by Ubuntu: " + (UPD.kept_back === 1 ? "it needs" : "they need") + " other changes first, or " + (UPD.kept_back === 1 ? "is" : "are") + " being rolled out slowly. " + (UPD.kept_back === 1 ? "It installs" : "They install") + " automatically later. To see the list: apt list --upgradable" : ""),
        h("span", { class: "pill " + (UPD.system ? "warn" : UPD.system === null ? "dim" : "ok") }, UPD.system === null ? "Unknown" : UPD.system ? UPD.system + " waiting" : "Up to date"),
        h("div", { class: "pills" }, h("button", { class: "small primary", disabled: busy || UPD.system === 0, onclick: () => updStart("system") }, "Update System")),
        busy && UPDjob.action === "system" ? updBar(UPDjob) : null),
      updRow("Restart", UPD.restart ? "A system update requires a restart. Restart when nothing important is running." : "No restart is needed.",
        h("span", { class: "pill " + (UPD.restart ? "warn" : "ok") }, UPD.restart ? "Needed" : "Not needed"),
        h("div", { class: "pills" }, h("button", { class: "small" + (UPD.restart ? " primary" : ""), disabled: busy, onclick: updRestart }, "Restart Machine")),
        busy && UPDjob.action === "restart" ? updBar(UPDjob) : null)));
  }
  if (UPDjob && UPDjob.running) {
    if (!UPD || UPDerr) body.push(updBar(UPDjob));
    body.push(h("p", { class: "muted" }, "Keep this page open if possible. The process continues if the page is closed."),
      h("pre", { class: "updlog", "aria-live": "polite" }, (UPDjob.lines || []).join("\n")));
  }
  put(updBox, h("div", { class: "card" }, body));
}
function viewUpdates() {
  drawUpdates();
  loadUpdates();
  return updBox;
}

let UP = null, UPerr = "";
const UPq = { photo: [], song: [] }, UPrun = { photo: false, song: false };
const upBox = h("div", { class: "up" });
const UP_NAMES = { photo: "Photos and Videos", song: "Songs" };
const upBusy = () => UPrun.photo || UPrun.song;
window.addEventListener("beforeunload", e => { if (upBusy()) { e.preventDefault(); e.returnValue = ""; } });

async function loadUploads() {
  try { UP = await api("GET", "/api/upload"); UPerr = ""; } catch (e) { UP = null; UPerr = e.message; }
  drawUploads();
}
const upExt = n => (n.includes(".") ? n.split(".").pop().toLowerCase() : "");
function upAdd(kind, files) {
  const ok = new Set(kind === "photo" ? UP.photo_ext : UP.song_ext), max = UP.limits[kind];
  for (const f of files) {
    const it = { file: f, state: "wait", pct: 0, msg: "" };
    if (!ok.has(upExt(f.name))) { it.state = "fail"; it.msg = upExt(f.name) ? "Not accepted here (." + upExt(f.name) + ")" : "No ending like .mp3 or .jpg"; }
    else if (f.size === 0) { it.state = "fail"; it.msg = "The file is empty"; }
    else if (f.size > max) { it.state = "fail"; it.msg = "Too big (the most is " + humanBytes(max) + ")"; }
    UPq[kind].push(it);
  }
  drawUploads();
  upPump(kind);
}
function upSendOne(kind, it) {
  return new Promise(resolve => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/upload/" + kind + "?name=" + encodeURIComponent(it.file.name) + (kind === "photo" ? "&mtime=" + (it.file.lastModified || Date.now()) : ""));
    x.setRequestHeader("X-Panel", "1");
    it.xhr = x;
    x.upload.onprogress = e => {
      if (!e.lengthComputable) return;
      it.pct = Math.round(e.loaded * 100 / e.total);
      if (it.barEl) it.barEl.style.width = it.pct + "%";
      if (it.pctEl) put(it.pctEl, it.pct + "%");
    };
    x.onload = () => {
      let js = {};
      try { js = JSON.parse(x.responseText); } catch (e) {  }
      if (x.status === 401) { S = null; showLogin(); it.state = "fail"; it.msg = "Please log in again"; }
      else if (x.status >= 200 && x.status < 300) { it.state = kind === "photo" && js.status === "duplicate" ? "dup" : "done"; it.msg = js.saved && js.saved !== it.file.name ? "Saved as " + js.saved : ""; it.pct = 100; }
      else { it.state = "fail"; it.msg = js.error || ("Something went wrong (" + x.status + ")"); if (x.status === 409 && kind === "photo") loadUploads(); }
      resolve();
    };
    x.onerror = () => { it.state = "fail"; it.msg = "The connection was lost"; resolve(); };
    x.onabort = () => { it.state = "fail"; it.msg = "Stopped"; resolve(); };
    x.send(it.file);
  });
}
async function upPump(kind) {
  if (UPrun[kind]) return;
  UPrun[kind] = true;
  let sent = 0, bad = 0;
  try {
    for (;;) {
      const it = UPq[kind].find(x => x.state === "wait");
      if (!it) break;
      it.state = "send";
      drawUploads();
      await upSendOne(kind, it);
      delete it.xhr;
      if (it.state === "fail") bad++; else sent++;
      drawUploads();
    }
  } finally { UPrun[kind] = false; drawUploads(); }
  if (sent || bad) toast((UP_NAMES[kind]) + ": " + sent + " sent" + (bad ? ", " + bad + " failed (see the list)" : "") + ".", !!bad && !sent);
}
function upStop(kind) {
  for (const it of UPq[kind]) { if (it.state === "wait") { it.state = "fail"; it.msg = "Stopped"; } else if (it.xhr) it.xhr.abort(); }
  drawUploads();
}
function upClear(kind) { UPq[kind] = UPq[kind].filter(x => x.state === "wait" || x.state === "send"); drawUploads(); }

function upList(kind) {
  const q = UPq[kind];
  if (!q.length) return null;
  const done = q.filter(x => x.state === "done" || x.state === "dup").length, bad = q.filter(x => x.state === "fail").length, running = UPrun[kind];
  const sumEl = h("span", {}, done + " of " + q.length + " done" + (bad ? ", " + bad + " failed" : ""));
  return h("div", { class: "uplist" },
    h("div", { class: "row tight" }, sumEl, h("span", { class: "grow" }),
      running ? h("button", { class: "small danger", onclick: () => upStop(kind) }, "Stop") : h("button", { class: "small", onclick: () => upClear(kind) }, "Clear the List")),
    h("div", { class: "upitems" }, q.map(it => {
      it.barEl = null; it.pctEl = null;
      const label = { wait: "Waiting", send: "Sending", done: "Sent", dup: "Already in Immich", fail: it.msg }[it.state];
      it.pctEl = it.state === "send" ? h("span", { class: "muted small" }, it.pct + "%") : null;
      it.barEl = it.state === "send" ? h("i", { style: { width: it.pct + "%" } }) : null;
      return h("div", { class: "upit " + it.state },
        h("span", { class: "n" }, it.file.name),
        h("span", { class: "s" + (it.state === "fail" ? " badtext" : " muted") }, it.state === "send" ? it.pctEl : label + (it.state !== "fail" && it.msg ? " (" + it.msg + ")" : "")),
        it.state === "send" ? h("div", { class: "bar" }, it.barEl) : null);
    })));
}
function upZone(kind, accept, title, hint) {
  const input = h("input", { type: "file", multiple: true, accept, hidden: true, "aria-label": title, onchange: e => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) upAdd(kind, fs); } });
  const zone = h("div", { class: "upzone", role: "button", tabindex: "0", onclick: () => input.click(),
    onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } },
    ondragover: e => { e.preventDefault(); zone.classList.add("over"); }, ondragleave: () => zone.classList.remove("over"),
    ondrop: e => { e.preventDefault(); zone.classList.remove("over"); const fs = [...(e.dataTransfer ? e.dataTransfer.files : [])]; if (fs.length) upAdd(kind, fs); } },
  h("b", {}, title), h("span", { class: "muted small" }, hint), input);
  return zone;
}
function upPhotoBox() {
  const im = UP.immich;
  const key = h("input", { type: "password", autocomplete: "new-password", maxlength: 200, "aria-label": "Immich API key", placeholder: "Paste the Immich API key" });
  const msg = h("p", { class: "badtext small", role: "alert" });
  const save = async () => {
    put(msg, "");
    try { const r = await api("POST", "/api/upload/immich-key", { key: key.value }); toast(r.message); await loadUploads(); } catch (e) { put(msg, e.message); }
  };
  const link = "https://" + location.hostname + ":1002/user-settings?isOpen=api-keys";
  return h("div", { class: "upbox" },
    h("div", { class: "ph" }, h("div", { class: "pt" }, h("h3", {}, "Photos and Videos"), h("span", { class: "sub" }, "Go to Immich")),
      h("span", { class: "pill " + (!im.up ? "bad" : im.configured ? "ok" : "warn") }, !im.up ? "Immich is not answering" : im.configured ? "Ready" : "Needs a key")),
    im.configured ? upZone("photo", "image/*,video/*,.heic,.heif,.dng,.arw,.cr2,.cr3,.nef,.orf,.raf,.rw2,.mkv,.mts,.m2ts", "Drop photos and videos here, or press to choose",
      "Any size. Sent one at a time. Photos that Immich already has are skipped.") :
      h("div", { class: "upkey" },
        h("p", { class: "small" }, "Immich needs an API key before the panel can add photos. In Immich, open Account Settings, then API Keys, create a new key with upload permission and paste it here once. It is kept in a private file on the server and never shown again."),
        h("p", { class: "small" }, h("a", { href: link, target: "_blank", rel: "noopener" }, "Open Immich's API Keys page")),
        h("div", { class: "row tight" }, key, h("button", { class: "small primary", onclick: save }, "Save the Key")), msg),
    upList("photo"),
    im.configured ? h("button", { class: "small link", onclick: async () => { if (await confirmBox("Forget the Immich key?", "Uploads to Immich stop until a key is pasted again. The key itself stays in Immich.", "Forget It", true)) { try { await api("POST", "/api/upload/immich-key", { key: "" }); await loadUploads(); } catch (e) { fail(e); } } } }, "Forget the Immich key") : null);
}
function upSongBox() {
  const m = UP.music, usable = m.exists && m.writable;
  return h("div", { class: "upbox" },
    h("div", { class: "ph" }, h("div", { class: "pt" }, h("h3", {}, "Songs"), h("span", { class: "sub" }, "Saved in " + m.dir + " (Navidrome plays them, Downtify saves there too)")),
      h("span", { class: "pill " + (usable ? "ok" : "bad") }, usable ? "Ready" : m.exists ? "Cannot write there" : "Folder not found")),
    usable ? upZone("song", "audio/*,.flac,.m4a,.opus,.ogg,.wma,.alac,.aiff,.ape,.wv", "Drop songs here, or press to choose",
      "Saved as they are. A song with the same name is never replaced. Navidrome adds new songs at its next scan (within the hour).") :
      h("p", { class: "warntext small" }, m.exists ? "The panel is not allowed to write in that folder." : "That folder is not there. Is the music drive connected?"),
    !usable && m.exists ? h("p", { class: "muted small" }, "To allow it, run this once on the server. It only gives this user access to that folder; nothing else changes:") : null,
    !usable && m.exists ? h("code", { class: "upcmd" }, "sudo setfacl -m u:" + (m.user || "USER") + ":rwx " + upQuote(m.dir)) : null,
    typeof m.free === "number" ? h("span", { class: "muted small" }, humanBytes(m.free) + " free there") : null,
    upList("song"));
}
function upQuote(t) { return /^[A-Za-z0-9_\/.@%+=:,-]+$/.test(t) ? t : "'" + t.replace(/'/g, "'\\''") + "'"; }

function drawUploads() {
  const body = [h("div", { class: "ph" }, h("div", { class: "pt" }, cardHead("Upload", "run"), h("span", { class: "sub" }, "Send photos and videos to Immich, and songs to the music folder, from this device. Keep this page open while files are being sent.")),
    h("button", { class: "small", disabled: upBusy(), onclick: loadUploads }, "Refresh"))];
  if (UPerr) body.push(h("p", { class: "badtext", role: "alert" }, UPerr), h("button", { class: "small", onclick: loadUploads }, "Try Again"));
  else if (!UP) body.push(h("p", { class: "muted" }, "Looking at Immich and the music folder..."));
  else body.push(h("div", { class: "upgrid" }, upPhotoBox(), upSongBox()));
  put(upBox, h("div", { class: "card" }, body));
}

let BK = null, BKerr = "", BKjob = null, BKtimer = 0, BKwas = "";
const bkBox = h("div", { class: "bk" });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const BK_KIND = { local: "Drive", ssh: "Another computer", cloud: "Cloud" };
const BK_WORKING = { run: "Backing up...", dry: "Checking what would be copied...", restore: "Restoring..." };
const KEEP_LABELS = [["hourly", "Hourly"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]];

function bkWhen(s, zone) {
  const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)$/.exec(s || "");
  return m ? MONTHS[+m[2] - 1] + " " + (+m[3]) + ", " + m[4] + (zone ? " " + zone : "") : (s || "");
}
function bkDestText(d) {
  if (d.type === "ssh") return d.host + ":" + d.path;
  if (d.type === "cloud") return d.remote + ":" + (d.path || "");
  return d.path;
}
function bkKeepText(t) {
  if (t.dest.type === "cloud" || t.kind === "nightly") return "Files you delete or replace are kept for " + (t.keep.days || 30) + " days";
  const parts = KEEP_LABELS.filter(([k]) => t.keep[k] > 0).map(([k, l]) => t.keep[k] + " " + l.toLowerCase());
  return parts.length ? parts.join(", ") + " (newest version of each)" : "";
}
async function loadBackups() {
  try { BK = await api("GET", "/api/backup"); BKerr = ""; } catch (e) { BK = null; BKerr = e.message; }
  drawBackups();
}
function followBackup() {
  clearTimeout(BKtimer);
  const tick = async () => {
    if (!bkBox.isConnected) return;
    let j;
    try { j = await api("GET", "/api/backup/job"); } catch (e) { BKtimer = setTimeout(tick, 3000); return; }
    if (j.running) { BKjob = j; drawBackups(); BKtimer = setTimeout(tick, 1500); return; }
    BKjob = null;
    const said = BKwas;
    BKwas = "";
    await loadBackups();
    if (said || j.rc) toast(j.message || "Done.", !!j.rc);
  };
  tick();
}
async function bkStart(action, body) {
  if ((BKjob && BKjob.running) || DRbusy) return;
  try {
    await api("POST", "/api/backup/" + action, body);
    BKjob = { running: true, action, task: body.id, lines: [], pct: null };
    BKwas = action;
    drawBackups();
    followBackup();
  } catch (e) { fail(e); }
}
function bkBusy() { return !!(BKjob && BKjob.running) || !!(BK && BK.running) || !!DRbusy; }


// Upload and Backups have a tab of their own.
function viewUpload() {
  loadUploads();
  return h("div", {}, upBox);
}
function viewBackups() {
  loadBackups();
  api("GET", "/api/backup/job").then(j => { if (j.running) { BKjob = j; BKwas = j.action; drawBackups(); followBackup(); } }).catch(() => {  });
  return h("div", {}, bkBox);
}
function bkStatus(t) {
  const mine = BKjob && BKjob.running && BKjob.task === t.id;
  if (mine) return h("span", { class: "pill warn" }, BK_WORKING[BKjob.action] || "Working...");
  if (t.running) return h("span", { class: "pill warn" }, "Running now");
  if (!t.enabled) return h("span", { class: "pill dim" }, "Off");
  if (t.waiting) return h("span", { class: "pill warn" }, "Waiting for a backup drive");
  if (!t.last) return h("span", { class: "pill dim" }, "Never run");
  return t.last.result === "OK" ? h("span", { class: "pill ok" }, "Last run OK, " + bkWhen(t.last.when, t.last.zone)) : h("span", { class: "pill bad" }, "Last run failed, " + bkWhen(t.last.when, t.last.zone));
}
function bkTask(t) {
  const mine = BKjob && BKjob.running && BKjob.task === t.id ? BKjob : null;
  const off = bkBusy();
  const nightly = t.kind === "nightly";
  const last = t.last;
  const rows = [
    h("div", { class: "bkline" }, h("span", { class: "k" }, "From"), h("span", { class: "v" }, t.source)),
    h("div", { class: "bkline" }, h("span", { class: "k" }, "To"), h("span", { class: "v" }, bkDestText(t.dest))),
    h("div", { class: "bkline" }, h("span", { class: "k" }, "When"), h("span", { class: "v" }, t.schedule_text + (t.schedule_zone && t.schedule.kind !== "hourly" ? " (server time, " + t.schedule_zone + ")" : "") + (t.enabled && t.next_run && !t.waiting ? ". Next: " + bkWhen(t.next_run, t.next_zone) : ""))),
    t.waiting ? h("div", { class: "bkline" }, h("span", { class: "k" }, "Status"), h("span", { class: "v" }, "There is no drive in the Backup pool, so nothing is copied. The backup runs on its schedule once a backup drive is added.")) : null,
    bkKeepText(t) ? h("div", { class: "bkline" }, h("span", { class: "k" }, "Keeps"), h("span", { class: "v" }, bkKeepText(t))) : null,
    last && typeof last.size_bytes === "number" ? h("div", { class: "bkline" }, h("span", { class: "k" }, "Space used"), h("span", { class: "v" }, humanBytes(last.size_bytes) + " in all versions together")) : null,
    last && last.message ? h("div", { class: "bkline" }, h("span", { class: "k" }, "Last run"), h("span", { class: "v " + (last.result === "OK" ? "" : "badtext") }, last.message)) : null];
  const prog = mine ? h("div", { class: "bkprog" },
    h("div", { class: "bar" + (typeof mine.pct === "number" ? "" : " wait") }, h("i", { style: { width: (typeof mine.pct === "number" ? mine.pct : 100) + "%" } })),
    h("span", { class: "muted small" }, (mine.lines || []).slice(-1)[0] || BK_WORKING[mine.action])) : null;
  return h("div", { class: "bkt" + (t.enabled ? "" : " isoff") },
    h("div", { class: "ph" },
      h("div", { class: "pt" }, h("h3", {}, t.name), h("span", { class: "sub" }, nightly ? "The nightly backup of your files" : BK_KIND[t.dest.type])),
      bkStatus(t)),
    h("div", { class: "bklines" }, rows),
    prog,
    h("div", { class: "row tight" },
      h("button", { class: "small primary", disabled: off, onclick: () => bkStart("run", { id: t.id }) }, "Run Now"),
      nightly ? null : h("button", { class: "small", disabled: off, onclick: () => bkStart("dry", { id: t.id }), title: "Shows how much would be copied. Nothing is changed" }, "Preview"),
      h("button", { class: "small", disabled: off, onclick: () => bkRestore(t) }, "Restore"),
      t.dest.type === "local" ? h("button", { class: "small", onclick: () => bkDownload(t), title: "Download files or folders of this backup to this device (for when there is no other way to get the files)" }, "Download") : null,
      h("button", { class: "small", onclick: () => bkEdit(t) }, "Edit"),
      h("button", { class: "small", onclick: () => bkToggle(t) }, t.enabled ? "Turn Off" : "Turn On"),
      nightly ? null : h("button", { class: "small danger", disabled: off, onclick: () => bkDelete(t) }, "Delete")));
}
function drawBackups() {
  const off = bkBusy();
  const body = [h("div", { class: "ph" },
    h("div", { class: "pt" }, cardHead("Backups", "now"), h("span", { class: "sub" }, "Copy a folder to a drive, another computer or the cloud on a schedule. Every run keeps a version that can be restored.")),
    h("button", { class: "small", onclick: loadBackups }, "Refresh"),
    h("button", { class: "small primary", disabled: !BK || off, onclick: () => bkEdit(null) }, "New Backup Task"))];
  if (BKerr) body.push(h("p", { class: "badtext", role: "alert" }, BKerr), h("button", { class: "small", onclick: loadBackups }, "Try Again"));
  else if (!BK) body.push(h("p", { class: "muted" }, "Looking at the backups..."));
  else body.push(h("div", { class: "bkl" }, BK.tasks.map(bkTask)));
  put(bkBox, h("div", { class: "card" }, body));
}
async function bkToggle(t) {
  try { await api("POST", "/api/backup/toggle", { id: t.id, enabled: !t.enabled }); await loadBackups(); } catch (e) { fail(e); }
}
function bkDelete(t) {
  const d = h("dialog", {}, h("h2", {}, "Delete " + t.name + "?"),
    h("p", {}, "The task stops running. Choose what happens to the copies it already made."),
    h("p", { class: "muted small" }, "Your original files are never changed."),
    h("div", { class: "actions" },
      h("button", { onclick: () => d.close() }, "Cancel"),
      h("button", { onclick: () => go("keep") }, "Delete Task, Keep Copies"),
      h("button", { class: "danger", onclick: () => go("erase") }, "Delete Task and Erase Copies")));
  const go = async data => {
    d.close();
    try { await api("POST", "/api/backup/delete", { id: t.id, data }); toast("The task was deleted."); await loadBackups(); } catch (e) { fail(e); }
  };
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
}

function bkNew() {
  return { name: "", enabled: true, kind: "versions", source: "", exclude: [], dest: { type: "local", path: "" }, schedule: { kind: "daily", time: "02:00" }, keep: { hourly: 0, daily: 7, weekly: 4, monthly: 6, yearly: 1 } };
}
function bkField(label, input, hint) { return h("div", { class: "field" }, h("label", {}, label), input, hint ? h("span", { class: "hint" }, hint) : null); }
function bkNum(f, k, label) {
  return h("div", { class: "field bknum" }, h("label", {}, label), h("input", { type: "number", min: 0, max: 90, value: f.keep[k] || 0, "aria-label": label + " versions to keep", oninput: e => { f.keep[k] = Math.max(0, parseInt(e.target.value, 10) || 0); } }));
}
// The dialog to create or change a backup task.
function bkEdit(t) {
  const f = t ? clone(t) : bkNew();
  const nightly = f.kind === "nightly";
  const err = h("p", { class: "badtext", role: "alert" });
  const where = h("div", {});
  const when = h("div", {});
  const keep = h("div", {});
  let keyInfo = null;
  const setErr = m => { put(err, m || ""); };
  const drawWhere = () => {
    const d = f.dest;
    const pick = BK.drives.length ? h("div", { class: "field" }, h("select", { "aria-label": "Choose a connected drive", onchange: e => { if (e.target.value) { d.path = e.target.value.replace(/\/$/, "") + "/backups"; drawWhere(); } } },
      h("option", { value: "" }, "Choose a connected drive to fill in the folder..."),
      BK.drives.map(x => h("option", { value: x.path }, x.path + "  (" + humanBytes(x.free) + " free of " + humanBytes(x.size) + ")")))) : null;
    const types = h("select", { "aria-label": "Where the copies go", onchange: e => {
      const ty = e.target.value;
      f.dest = ty === "local" ? { type: "local", path: "" } : ty === "ssh" ? { type: "ssh", host: "", path: "" } : { type: "cloud", remote: (BK.cloud.remotes || [])[0] || "", path: "homelab-backups" };
      f.keep = ty === "cloud" ? { days: 30 } : { hourly: 0, daily: 7, weekly: 4, monthly: 6, yearly: 1 };
      drawWhere(); drawKeep();
    } }, Object.entries(BK_KIND).map(([k, v]) => h("option", { value: k, selected: d.type === k }, k === "local" ? "A drive connected to this machine" : k === "ssh" ? "Another computer (over Tailscale or the network)" : "The cloud (Google Drive, Backblaze, ...)")));
    const kids = [bkField("Where should the copies go?", types)];
    if (d.type === "local") {
      kids.push(pick, bkField("Folder for the copies", h("input", { type: "text", value: d.path, placeholder: "/mnt/backup/homelab-backups", maxlength: 300, oninput: e => { d.path = e.target.value.trim(); } }),
        "Each task gets its own folder here, with one dated folder per version. It must be on a connected drive."));
    } else if (d.type === "ssh") {
      kids.push(bkField("The other computer", h("input", { type: "text", value: d.host, placeholder: "user@computer.your-tailnet.ts.net", maxlength: 300, oninput: e => { d.host = e.target.value.trim(); } }), "The login account. Add :2222 for another port."),
        bkField("Folder on that computer", h("input", { type: "text", value: d.path, placeholder: "/home/user/homelab-backups", maxlength: 300, oninput: e => { d.path = e.target.value.trim(); } })),
        h("div", { class: "row tight" },
          h("button", { class: "small", onclick: showKey }, "Show the Key"),
          h("button", { class: "small", onclick: testSsh }, "Test the Connection")),
        keyInfo || (BK.ssh.key ? null : h("p", { class: "muted small" }, "First press Show the Key, add it on the other computer, then test the connection.")),
        h("p", { class: "muted small" }, "It needs rsync installed and must accept this machine's key."));
    } else {
      const remotes = BK.cloud.remotes || [];
      if (!BK.cloud.installed) kids.push(h("p", { class: "warntext" }, "The cloud tool (rclone) is not installed on this machine. Install it first: sudo apt install rclone"));
      kids.push(remotes.length ? bkField("Cloud account", h("select", { "aria-label": "Cloud account", onchange: e => { d.remote = e.target.value; } }, remotes.map(r => h("option", { value: r, selected: d.remote === r }, r)))) :
        h("p", { class: "muted" }, "No cloud account is set up yet. Add a Backblaze B2 or S3 account below, or set up Google Drive, OneDrive, Dropbox and others once in the Terminal card with: sudo rclone config (it asks you to log in through your browser). Then press Refresh."),
        bkField("Folder in the cloud", h("input", { type: "text", value: d.path, maxlength: 200, oninput: e => { d.path = e.target.value.trim().replace(/^\/+/, ""); } })),
        cloudAdd(),
        h("p", { class: "muted small" }, "The cloud keeps the latest copy plus the older versions of files that changed or were deleted, for the chosen number of days. It does not keep a full copy for every run."));
    }
    put(where, kids);
  };
  const cloudAdd = () => {
    const v = { type: "b2", name: "", key_id: "", key: "", endpoint: "" };
    const note = h("p", { class: "muted small" });
    return h("details", { class: "bkmore" }, h("summary", {}, "Add a Backblaze B2 or S3 account"),
      bkField("Kind", h("select", { "aria-label": "Kind of account", onchange: e => { v.type = e.target.value; } }, h("option", { value: "b2" }, "Backblaze B2"), h("option", { value: "s3" }, "S3 (Amazon or compatible)"))),
      bkField("Name for this account", h("input", { type: "text", maxlength: 32, placeholder: "b2", oninput: e => { v.name = e.target.value.trim(); } })),
      bkField("Key ID", h("input", { type: "text", autocomplete: "off", maxlength: 200, oninput: e => { v.key_id = e.target.value.trim(); } })),
      bkField("Application Key", h("input", { type: "password", autocomplete: "new-password", maxlength: 200, oninput: e => { v.key = e.target.value.trim(); } }), "It is saved in a file only the administrator of this machine can read."),
      bkField("Address of the service (S3 only, optional)", h("input", { type: "text", maxlength: 200, placeholder: "https://s3.example.com", oninput: e => { v.endpoint = e.target.value.trim(); } })),
      note,
      h("button", { class: "small", onclick: async () => {
        try {
          await api("POST", "/api/backup/cloud-add", v);
          await loadBackups();
          f.dest.remote = v.name;
          drawWhere();
        } catch (e) { put(note, e.message); note.className = "badtext small"; }
      } }, "Add the Account"));
  };
  const showKey = async () => {
    try {
      const r = await api("POST", "/api/backup/sshkey", {});
      const line = r.key;
      const box = h("textarea", { readonly: true, rows: 3, "aria-label": "The public key", onfocus: e => e.target.select() }, line);
      keyInfo = h("div", { class: "bkkey" }, h("p", { class: "small" }, "Add this line to the file ~/.ssh/authorized_keys of the account you log in with on the other computer:"), box,
        h("button", { class: "small", onclick: async () => { try { await navigator.clipboard.writeText(line); toast("Copied."); } catch (e) { box.focus(); box.select(); } } }, "Copy"));
      drawWhere();
    } catch (e) { setErr(e.message); }
  };
  const testSsh = async () => {
    setErr("");
    try { const r = await api("POST", "/api/backup/sshtest", { host: f.dest.host }); toast("It works: " + r.message); } catch (e) { setErr(e.message); }
  };
  const drawWhen = () => {
    const s = f.schedule;
    const kind = h("select", { "aria-label": "How often", onchange: e => {
      const k = e.target.value;
      f.schedule = k === "hourly" ? { kind: k, minute: 0 } : k === "weekly" ? { kind: k, dow: 6, time: s.time || "02:00" } : k === "monthly" ? { kind: k, dom: 1, time: s.time || "02:00" } : k === "days" ? { kind: k, every: 3, time: s.time || "02:00" } : { kind: k, time: s.time || "02:00" };
      drawWhen();
    } }, [["hourly", "Every hour"], ["daily", "Every day"], ["days", "Every few days"], ["weekly", "Every week"], ["monthly", "Every month"]].map(([k, l]) => h("option", { value: k, selected: s.kind === k }, l)));
    const kids = [kind];
    if (s.kind === "days") kids.push(h("label", { class: "inl" }, "every ", h("input", { type: "number", min: 2, max: 30, value: s.every || 3, "aria-label": "Number of days between backups",
      oninput: e => { s.every = Math.max(2, Math.min(30, parseInt(e.target.value, 10) || 3)); delete s.from; } }), " days"));
    if (s.kind === "weekly") kids.push(h("select", { "aria-label": "Day of the week", onchange: e => { s.dow = +e.target.value; } }, WEEKDAYS.map((n, i) => h("option", { value: i, selected: s.dow === i }, n))));
    if (s.kind === "monthly") kids.push(h("select", { "aria-label": "Day of the month", onchange: e => { s.dom = +e.target.value; } }, Array.from({ length: 28 }, (_, i) => h("option", { value: i + 1, selected: s.dom === i + 1 }, "Day " + (i + 1)))));
    if (s.kind === "hourly") kids.push(h("label", { class: "inl" }, "at minute ", h("input", { type: "number", min: 0, max: 59, value: s.minute || 0, "aria-label": "Minute of the hour", oninput: e => { s.minute = Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0)); } })));
    else kids.push(h("label", { class: "inl" }, "at ", h("input", { type: "time", value: s.time || "02:00", "aria-label": "Time of day", oninput: e => { s.time = e.target.value || "02:00"; } }), BK && BK.server_zone ? h("span", { class: "muted" }, " (server time, " + BK.server_zone + ")") : ""));
    put(when, h("div", { class: "field" }, h("label", {}, "When should it run?"), h("div", { class: "row tight" }, kids)));
  };
  const drawKeep = () => {
    if (f.dest.type === "cloud") {
      put(keep, bkField("How long to keep older versions of changed files", h("input", { type: "number", min: 1, max: 3650, value: (f.keep.days || 30), "aria-label": "Days", oninput: e => { f.keep = { days: Math.max(1, parseInt(e.target.value, 10) || 30) }; } }), "In days. The latest copy always stays."));
      return;
    }
    put(keep, h("div", { class: "field" }, h("label", {}, "Versions to keep"), h("div", { class: "row tight bkkeep" }, KEEP_LABELS.map(([k, l]) => bkNum(f, k, l))),
      h("span", { class: "hint" }, "For example, Daily 7 keeps the newest version of each of the last 7 days. Older versions are removed automatically. Versions share the files that did not change, so they take little extra space.")));
  };
  const form = [h("h2", {}, t ? "Edit " + t.name : "New Backup Task"),
    bkField("Name", h("input", { type: "text", value: f.name, maxlength: 40, placeholder: "My documents", oninput: e => { f.name = e.target.value; } }))];
  const FOLDER_NAMES = { immich: ["Photos and videos", "Immich"], nextcloud: ["Files and documents", "Nextcloud"], music: ["Music", "Navidrome and Downtify"], videos: ["Videos", "MeTube"], movies: ["Movies", "Jellyfin"], shows: ["TV shows", "Jellyfin"] };
  const folderName = n => (FOLDER_NAMES[n] || [n, ""])[0];
  const folders = h("div", { class: "field bkfolders" });
  const drawFolders = () => {
    const skip = new Set(f.skip || []), names = f.folders || [];
    const left = names.filter(n => skip.has(n));
    const tiles = names.map(n => h("label", { class: "bktile" },
      h("input", { type: "checkbox", checked: !skip.has(n), "aria-label": "Back up " + folderName(n),
        onchange: e => { if (e.target.checked) skip.delete(n); else skip.add(n); f.skip = names.filter(x => skip.has(x)); drawFolders(); } }),
      h("span", { class: "bkfname" }, h("b", {}, folderName(n)), h("small", {}, (FOLDER_NAMES[n] || [])[1] || "Folder"))));
    put(folders, h("label", {}, "What to back up"),
      names.length ? h("div", { class: "bktiles" }, tiles) : h("p", { class: "muted" }, "No folders found. The whole pool is backed up."),
      left.length === names.length && names.length ? h("p", { class: "warntext bknote" }, "Keep at least one folder ticked.") : null,
      left.length ? h("p", { class: "warntext bknote" }, "Not backed up: " + left.map(folderName).join(", ") + ". They cannot be restored if a drive fails.") : null,
      h("span", { class: "hint" }, "Settings and the Nextcloud database are always included."));
  };
  if (nightly) {
    drawFolders();
    form.push(h("p", { class: "muted bkintro" }, "Copies " + f.source + " to " + f.dest.path + "."), folders, when,
      bkField("Keep older versions (days)",
        h("input", { type: "number", min: 1, max: 3650, value: (f.keep && f.keep.days) || 30, "aria-label": "Days to keep deleted or replaced files", oninput: e => { f.keep = { days: Math.max(1, Math.min(3650, parseInt(e.target.value, 10) || 30)) }; } }),
        "Deleted or replaced files are kept this long. More days use more space."));
  } else {
    form.push(bkField("Folder to back up", h("input", { type: "text", value: f.source, placeholder: "/mnt/storage/photos", maxlength: 300, list: "bk-src", oninput: e => { f.source = e.target.value.trim(); } }), "Full path of the folder on this machine."),
      h("datalist", { id: "bk-src" }, BK.drives.map(x => h("option", { value: x.path }))),
      where, when, keep,
      h("details", { class: "bkmore" }, h("summary", {}, "Skip some files (optional)"),
        h("div", { class: "field" }, h("textarea", { rows: 3, "aria-label": "Files and folders to skip, one per line", placeholder: "*.tmp\ncache/", value: (f.exclude || []).join("\n"), oninput: e => { f.exclude = e.target.value.split("\n").map(x => x.trim()).filter(Boolean); } }),
          h("span", { class: "hint" }, "One pattern per line, for example *.tmp or cache/. Skipped files are not copied."))));
  }
  const d = h("dialog", { class: "wide dcard bkdlg" }, form, err,
    h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Cancel"),
      h("button", { class: "primary", onclick: async () => {
        setErr("");
        const out = { id: f.id, name: f.name, enabled: f.enabled, schedule: f.schedule };
        if (!nightly) Object.assign(out, { source: f.source, exclude: f.exclude, dest: f.dest, keep: f.keep });
        else { out.keep = { days: (f.keep && f.keep.days) || 30 }; out.skip = f.skip || []; }
        if (!t) delete out.id;
        try { await api("POST", "/api/backup/save", out); d.close(); toast("Saved."); await loadBackups(); } catch (e) { setErr(e.message); }
      } }, "Save")));
  if (!nightly) { drawWhere(); drawKeep(); }
  drawWhen();
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
}

// The download dialog: look inside a backup and save a file, or a folder as a .zip, to this device.
async function bkDownload(t) {
  let versions;
  try { versions = (await api("GET", "/api/backup/versions?id=" + encodeURIComponent(t.id))).versions; } catch (e) { fail(e); return; }
  if (!versions.length) { toast("There is nothing to download yet. Run the backup first.", true); return; }
  let ver = versions[0], path = [];
  const list = h("div", { class: "bklist" });
  const crumbs = h("div", { class: "bkcrumbs" });
  const note = h("p", { class: "muted small" });
  const err = h("p", { class: "badtext", role: "alert" });
  const rel = () => path.join("/") || ".";
  const go = async p => {
    path = p;
    put(err, "");
    let entries = [];
    try { entries = (await api("GET", "/api/backup/browse?id=" + encodeURIComponent(t.id) + "&v=" + encodeURIComponent(ver.name) + "&rel=" + encodeURIComponent(rel()))).entries; } catch (e) { put(err, e.message); }
    put(crumbs, h("button", { class: "small link", onclick: () => go([]) }, "Top"), path.map((n, i) => [" / ", h("button", { class: "small link", onclick: () => go(path.slice(0, i + 1)) }, n)]));
    put(note, ver.kind === "changes" ? "This version holds only the files that were replaced or deleted at that time." : "");
    put(list, entries.length ? entries.map(e => h("div", { class: "item" },
      h("div", { class: "txt" }, e.type === "dir" ? h("button", { class: "small link", onclick: () => go(path.concat(e.name)) }, "\uD83D\uDCC1 " + e.name) : h("b", {}, e.name), e.type === "file" ? h("span", {}, humanBytes(e.size)) : null),
      h("button", { class: "small", onclick: () => fetchOut(path.concat(e.name).join("/"), e.type === "dir" ? "zip" : "file") }, e.type === "dir" ? "Download .zip" : "Download"))) : h("p", { class: "muted" }, "Nothing in this folder."));
  };
  const fetchOut = async (r, mode) => {
    put(err, "");
    try {
      const j = await api("POST", "/api/backup/dltoken", { id: t.id, v: ver.name, rel: r, mode });
      const a = h("a", { href: j.url, target: "_blank", rel: "noopener" });
      document.body.append(a); a.click(); a.remove();
      toast(mode === "zip" ? "The .zip is being prepared. A large folder takes a while: the download starts immediately and runs until it is done." : "The download has started.");
    } catch (e) { put(err, e.message); }
  };
  const d = h("dialog", { class: "wide dcard bkdlg" }, h("h2", {}, "Download from " + t.name),
    h("p", { class: "muted small" }, "Save a file, or a folder as one .zip, to this device. A large .zip shows no size while it downloads. Keep this page open until the browser says it is done."),
    h("div", { class: "field" }, h("label", {}, "Which version?"),
      h("select", { "aria-label": "Version", onchange: e => { ver = versions.find(v => v.name === e.target.value); go([]); } }, versions.map(v => h("option", { value: v.name }, v.label)))),
    note, crumbs, list, err,
    h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Close"), h("button", { class: "primary", onclick: () => fetchOut(rel(), "zip") }, "Download This Folder as .zip")));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  go([]);
}

// The restore dialog: pick a version, look inside, and bring back a file or a folder.
async function bkRestore(t) {
  let versions;
  try { versions = (await api("GET", "/api/backup/versions?id=" + encodeURIComponent(t.id))).versions; } catch (e) { fail(e); return; }
  if (!versions.length) { toast("There is nothing to restore yet. Run the backup first.", true); return; }
  let ver = versions[0], path = [], target = "folder";
  const list = h("div", { class: "bklist" });
  const crumbs = h("div", { class: "bkcrumbs" });
  const note = h("p", { class: "muted small" });
  const err = h("p", { class: "badtext", role: "alert" });
  const rel = () => path.join("/") || ".";
  const go = async p => {
    path = p;
    put(err, "");
    let entries = [];
    try { entries = (await api("GET", "/api/backup/browse?id=" + encodeURIComponent(t.id) + "&v=" + encodeURIComponent(ver.name) + "&rel=" + encodeURIComponent(rel()))).entries; } catch (e) { put(err, e.message); }
    put(crumbs, h("button", { class: "small link", onclick: () => go([]) }, "Top"), path.map((n, i) => [" / ", h("button", { class: "small link", onclick: () => go(path.slice(0, i + 1)) }, n)]));
    put(note, ver.kind === "changes" ? "This version holds only the files that were replaced or deleted at that time." : "");
    put(list, entries.length ? entries.map(e => h("div", { class: "item" },
      h("div", { class: "txt" }, e.type === "dir" ? h("button", { class: "small link", onclick: () => go(path.concat(e.name)) }, "\uD83D\uDCC1 " + e.name) : h("b", {}, e.name), e.type === "file" ? h("span", {}, humanBytes(e.size)) : null),
      h("button", { class: "small", onclick: () => doRestore(path.concat(e.name).join("/")) }, "Restore"))) : h("p", { class: "muted" }, "Nothing in this folder."));
  };
  const doRestore = async r => {
    if (target === "original" && !(await confirmBox("Replace the originals with the restored files?", "Files with the same name in " + t.source + " are replaced by this version. The replaced files are kept in the _restored folder next to them.", "Replace the Files", true))) return;
    d.close();
    bkStart("restore", { id: t.id, version: ver.name, rel: r, target });
  };
  const d = h("dialog", { class: "wide dcard bkdlg" }, h("h2", {}, "Restore from " + t.name),
    h("div", { class: "field" }, h("label", {}, "Which version?"),
      h("select", { "aria-label": "Version", onchange: e => { ver = versions.find(v => v.name === e.target.value); go([]); } }, versions.map(v => h("option", { value: v.name }, v.label)))),
    note, crumbs, list,
    h("div", { class: "field" }, h("label", {}, "Where should the files go?"),
      h("label", { class: "inl" }, h("input", { type: "radio", name: "bk-target", checked: true, onchange: () => { target = "folder"; } }), " Into a new folder next to the originals (nothing is replaced)"),
      h("label", { class: "inl" }, h("input", { type: "radio", name: "bk-target", onchange: () => { target = "original"; } }), " Over the original files (replaced files are kept)")),
    err,
    h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Close"), h("button", { class: "primary", onclick: () => doRestore(rel()) }, "Restore Everything Shown Here")));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  go([]);
}

function rgb(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
let lookBarEl = null, pvTimer = null, pvSeq = 0;

function cleanOut(look) {
  const out = clone(look);
  out.tabs = {};
  for (const [n, c] of Object.entries(look.tabs)) if (c !== S.look.defaults.tabs[n]) out.tabs[n] = c;
  return out;
}
function lookOut() { return cleanOut(lookW); }
function rimShadow(level, bevel, tone) {
  const r = Math.max(0, Math.min(100, Number(level) || 0)) / 100, bv = Math.max(0, Math.min(100, Number(bevel) || 0)) / 100;
  const n = x => String(Math.round(x * 1000) / 1000), parts = [];
  if (r > 0) parts.push("inset 1px 1px 0 rgba(255,255,255," + n(0.7 * r) + ")", "inset -1px -1px 0 rgba(255,255,255," + n(0.32 * r) + ")", "inset 0 0 " + Math.round(10 + 14 * r) + "px rgba(255,255,255," + n(0.12 * r) + ")", "inset 0 12px 18px -14px rgba(255,255,255," + n(0.3 * r) + ")");
  if (bv > 0) {
    const light = tone === "light", shade = light ? "70,92,126" : "0,0,0";
    parts.push("inset 2px 2px 2px rgba(255,255,255," + n((light ? 0.95 : 0.4) * bv) + ")", "inset -2px -3px 4px rgba(" + shade + "," + n((light ? 0.2 : 0.45) * bv) + ")",
      "inset 0 0 14px rgba(255,255,255," + n((light ? 0.18 : 0.08) * bv) + ")", "0 8px 18px -8px rgba(" + shade + "," + n(0.38 * bv) + ")");
  }
  return parts.length ? parts.join(", ") : "0 0 0 0 transparent";
}
function glassAlpha(v) { if (v.glassTint === false) return 0; return v.glassClear ? 0.4 * (1 - v.glassLevel / 100) : v.glassOpacity / 100; }
function lookPreview(quiet) {
  const p = document.getElementById("mock");
  if (p) {
    p.style.setProperty("--pc", rgb(lookW.accent).join(", "));
    p.style.setProperty("--pg", rgb(lookW.glass).join(", "));
    p.style.setProperty("--pa", glassAlpha(lookW));
    p.style.setProperty("--pr", Math.min(lookW.radius, 30) + "px");
    p.style.setProperty("--pe", lookW.edge / 100);
    p.style.setProperty("--pbl", Math.round(lookW.glassBlur * 0.6) + "px");
    p.style.setProperty("--prm", rimShadow(lookW.glassRim, lookW.glassBevel, lookW.tone));
  }
  applyAccent();
  if (quiet) return;
  send({ type: "names", names: lookW.names || {}, logo: (lookW.logo && !lookW.logo.off) ? lookW.logo : {} });
  clearTimeout(pvTimer);
  pvTimer = setTimeout(async () => {
    const n = ++pvSeq;
    try { const r = await api("POST", "/api/look/css", { look: lookOut() }); if (n === pvSeq) send({ type: "css", css: r.css }); } catch (e) {  }
  }, 120);
}
function lookDirty() { return !same(lookNorm(lookW), lookNorm(S.look.values)); }
function lookNorm(v) { const o = clone(v); o.tabs = o.tabs || {}; o.names = o.names || {}; o.logo = o.logo || {}; return o; }
function bgDirty() {
  const b = S.background, B = bgW;
  return !!B && (B.url !== "" || B.blur !== (b.blur || "none") || B.saturate !== b.saturate || B.brightness !== b.brightness || B.opacity !== b.opacity);
}
function refreshLookBar() {
  if (!lookBarEl) return;
  put(lookBarEl, saveBar(lookDirty() || bgDirty(), saveLook, () => { discardPreview(); render(); }, "Save",
    h("button", { onclick: resetLook }, "Reset All Settings")));
}
function lookChanged() { lookPreview(); refreshLookBar(); if (ONLY === "edit") return; try { sessionStorage.setItem("hlp-draft", JSON.stringify(lookW)); } catch (e) {  } }
function clearDraft() { try { sessionStorage.removeItem("hlp-draft"); } catch (e) {  } }
function startLook() {
  if (ONLY === "edit") return clone(S.look.values);
  try {
    const d = JSON.parse(sessionStorage.getItem("hlp-draft") || "null");
    if (d && typeof d === "object") { const l = Object.assign(clone(S.look.values), d); if (!same(lookNorm(l), lookNorm(S.look.values))) return l; }
  } catch (e) {  }
  return clone(S.look.values);
}
async function saveLook() {
  try { await saveLookNow(); } catch (e) { fail(e); }
}
async function saveLookNow() {
  {
    const both = lookDirty() && bgDirty();
    let restarting = false;
    const bgSaved = bgDirty();
    if (bgSaved) {
      const B = bgW;
      const nums = { blur: B.blur, saturate: B.saturate, brightness: B.brightness, opacity: B.opacity };
      if (B.theme && B.url) { toast("Getting the picture of the theme…"); const r = await api("POST", "/api/background/theme", Object.assign({ theme: B.theme }, nums)); restarting = !!r.restarting; }
      else await api("POST", "/api/background", Object.assign({ url: B.url || undefined }, nums));
    }
    if (lookDirty()) {
      clearTimeout(pvTimer); pvSeq++;
      await api("POST", "/api/look", { look: lookOut(), version: S.look.version }, undefined, bgSaved ? "Look and background changed" : "");
    }
    if (lookDirty() || bgSaved) { clearTimeout(pvTimer); pvSeq++; send({ type: "saved", bg: !!bgSaved }); }
    const what = both ? "Look and background saved." : (bgDirty() ? "Background saved." : "Look saved.");
    toast(restarting ? what + " The dashboard restarts for about 10 seconds…" : what);
    await afterChange(false);
    if (restarting) setTimeout(() => send({ type: "reload", wait: true }), 4000);
  }
}
async function resetLook() {
  if (!await confirmBox("Reset All Settings?", "Colors, glass, shapes, names, logo and card and label colors return to the defaults. The picture, cards and layout are unchanged. Undo restores the previous settings.", "Reset All Settings")) return;
  try { await api("POST", "/api/look/reset", {}); send({ type: "saved" }); toast("All settings are back to the defaults."); await afterChange(false); } catch (e) { fail(e); }
}
function lookSlider(label, key, lo, hi, step, unit, hint) {
  const L = lookW;
  const val = h("span", { class: "val" }, L[key] + unit);
  const inp = h("input", { type: "range", min: lo, max: hi, step, value: L[key], "aria-label": label, oninput: ev => { L[key] = Number(ev.target.value); val.textContent = L[key] + unit; lookChanged(); } });
  return h("div", { class: "field" }, h("div", { class: "slider" }, h("span", { class: "lab" }, label), val, inp), hint ? h("div", { class: "hint" }, hint) : null);
}
function colorField(label, key, hint, swatches) {
  const L = lookW;
  const hex = h("input", { type: "text", value: L[key], maxlength: 7, "aria-label": label + " (hex code)", style: { maxWidth: "120px" } });
  const pick = h("input", { type: "color", value: L[key], "aria-label": label });
  const set = v => { L[key] = v; hex.value = v; pick.value = v; lookChanged(); };
  pick.addEventListener("input", () => set(pick.value));
  hex.addEventListener("input", () => { const v = hex.value.trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v) && v !== L[key]) { L[key] = v; pick.value = v; lookChanged(); } });
  hex.addEventListener("change", () => { const v = hex.value.trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) { if (v !== L[key]) set(v); hex.value = v; } else hex.value = L[key]; });
  return h("div", { class: "field" }, h("div", { class: "lab" }, label),
    h("div", { class: "row" }, pick, hex, h("div", { class: "swatches" }, (swatches || []).map(c => h("button", { class: "swatch", style: { background: c }, title: c, "aria-label": "Use " + c, onclick: () => set(c) })))),
    hint ? h("div", { class: "hint" }, hint) : null);
}

const SHIPPED_NAMES = [
  ["main", "Main Pool", "Main Pool Name", "The first drive: shown on its tile at the top and in the Stats tab."],
  ["backup", "Backup Pool", "Backup Pool Name", "The second drive. When it is not connected, its tile shows “Connect”, then this name, then “Drive”."]];
// Shrink a picture chosen as the logo before it is sent to the panel.
function shrinkLogo(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("That file could not be read."));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That file could not be read as a picture. Choose a PNG, JPG, WebP, GIF or SVG file."));
      img.onload = () => {
        const w = img.naturalWidth || 256, ht = img.naturalHeight || 256, big = Math.max(w, ht);
        let scale = file.type === "image/svg+xml" ? 256 / big : Math.min(1, 256 / big);
        for (let i = 0; i < 8; i++) {
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(ht * scale));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const out = c.toDataURL("image/png");
          if (out.length <= 140000) return resolve(out);
          scale *= 0.7;
        }
        reject(new Error("That picture is too detailed to use as a logo. Use a simpler or smaller one."));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
const LOGO_ART = [
  ["Server", '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M12 6.5h5M12 17.5h5"/><circle cx="7" cy="6.5" r="1" fill="#C"/><circle cx="7" cy="17.5" r="1" fill="#C"/>'],
  ["House", '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5.5h4V20"/>'],
  ["Cloud", '<path d="M7 18.5h10.5a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.4 9.1 4.7 4.7 0 0 0 7 18.5z"/>'],
  ["Shield", '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'],
  ["Bolt", '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>'],
  ["Database", '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13"/><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>'],
  ["Cube", '<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z"/><path d="M4 7.4l8 4.6 8-4.6M12 12v9.2"/>'],
  ["Music", '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
  ["Movie", '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="m10 9 5 3-5 3z"/>'],
  ["Terminal", '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M12.5 15H17"/>'],
];
function logoArt(i, color, px) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + LOGO_ART[i][1].replace(/#C/g, color) + "</svg>";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function logoPicture(i, color) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error("The logo could not be drawn."));
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      c.getContext("2d").drawImage(img, 0, 0, 256, 256);
      resolve(c.toDataURL("image/png"));
    };
    img.src = logoArt(i, color, 256);
  });
}
let logoPick = { i: -1, color: "", src: "" };
// The card on the Look screen where the dashboard's title and other names are set.
function namesCard() {
  const L = lookW;
  L.names = L.names || {}; L.logo = L.logo || {};
  const inputs = SHIPPED_NAMES.map(([key, shipped, label, hint]) => {
    const inp = h("input", { type: "text", maxlength: 24, value: L.names[key] || "", placeholder: shipped, "aria-label": label,
      oninput: ev => { const v = ev.target.value.replace(/\s+/g, " ").trim(); if (v && v !== shipped) L.names[key] = v; else delete L.names[key]; lookChanged(); } });
    return [key, inp, h("div", { class: "field" }, h("div", { class: "lab" }, label), inp, h("div", { class: "hint" }, hint))];
  });
  const now = h("span", { class: "logo-now" }), nowName = h("span", { class: "small muted" });
  const status = h("div", {});
  const tiles = [];
  const file = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/svg+xml", hidden: true, onchange: async () => {
    const f = file.files[0]; file.value = "";
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) return toast("That picture is larger than 15 MB. Choose a smaller one.", true);
    try { L.logo.src = await shrinkLogo(f); delete L.logo.off; logoPick.i = -1; lookChanged(); refresh(); toast("The logo is ready. Press Save to keep it."); } catch (e) { fail(e); }
  } });
  const color = logoPick.color || L.accent;
  LOGO_ART.forEach(([name], i) => tiles.push(h("button", { class: "logo-tile", title: name, "aria-label": "Use the " + name + " logo",
    onclick: async () => {
      try {
        L.logo.src = await logoPicture(i, logoPick.color || L.accent); delete L.logo.off;
        logoPick = { i, color: logoPick.color, src: L.logo.src };
        lookChanged(); refresh(); toast("The logo is ready. Press Save to keep it.");
      } catch (e) { fail(e); }
    } }, h("img", { src: logoArt(i, color, 40), alt: "", width: 40, height: 40 }))));
  const pick = h("input", { type: "color", value: color, "aria-label": "Color of the ready-made logos" });
  pick.addEventListener("input", async () => {
    logoPick.color = pick.value;
    tiles.forEach((t, i) => { t.firstChild.src = logoArt(i, pick.value, 40); });
    if (logoPick.i >= 0 && logoPick.src === L.logo.src) {
      try { L.logo.src = await logoPicture(logoPick.i, pick.value); logoPick.src = L.logo.src; lookChanged(); refresh(); } catch (e) {  }
    }
  });
  const url = h("input", { type: "url", placeholder: "https://…", "aria-label": "Address of a logo picture on the web" });
  const menu = h("details", { class: "logo-menu" },
    h("summary", {}, now, h("b", {}, "Choose a Logo"), nowName),
    h("div", { class: "field" }, h("div", { class: "lab" }, "Ready-Made Logos"),
      h("div", { class: "logo-tiles" }, tiles),
      h("div", { class: "row", style: { marginTop: "8px", alignItems: "center" } }, pick, h("span", { class: "small muted" }, "Color of the ready-made logos"))),
    h("div", { class: "field" }, h("div", { class: "lab" }, "Your Own Picture"),
      h("div", { class: "row" }, h("button", { class: "primary", onclick: () => file.click() }, "Choose a Picture from This Computer…"), file),
      h("div", { class: "row", style: { marginTop: "8px" } }, h("div", { class: "grow" }, url), h("button", { onclick: () => {
        const v = url.value.trim();
        if (!/^https?:\/\/\S+$/.test(v)) return toast("Type a web address that starts with http:// or https:// first.", true);
        L.logo.src = v; delete L.logo.off; logoPick.i = -1; lookChanged(); refresh(); toast("Press Save to keep it.");
      } }, "Use This Address")),
      h("div", { class: "hint" }, "A picture from the web needs an address that starts with http:// or https://.")));
  // What the top left of the page shows: the name, the logo, both, or neither.
  const nameInp = h("input", { type: "text", maxlength: 24, value: L.helloName || "", placeholder: S.look.helloDefault || "Your name", "aria-label": "Name at the top of the page",
    oninput: ev => { L.helloName = ev.target.value.replace(/\s+/g, " ").trim(); lookChanged(); } });
  const top = h("div", { class: "field" });
  function drawTop() {
    const has = !!L.logo.src, logoOn = has && !L.logo.off, nameOn = L.hello !== false;
    nameInp.disabled = !nameOn;
    put(top, h("div", { class: "lab" }, "Top of the Page"),
      h("label", { class: "row check" }, h("input", { type: "checkbox", checked: nameOn, "aria-label": "Show the name at the top of the page",
        onchange: ev => { L.hello = ev.target.checked; lookChanged(); drawTop(); } }), h("span", {}, "Show a Name")),
      nameInp,
      h("label", { class: "row check", style: { marginTop: "8px" } }, h("input", { type: "checkbox", checked: logoOn, disabled: !has, "aria-label": "Show the logo at the top of the page",
        onchange: ev => { if (ev.target.checked) delete L.logo.off; else L.logo.off = true; lookChanged(); refresh(); } }), h("span", {}, "Show the Logo")),
      h("div", { class: "hint" }, has ? "Tick both to show the logo and the name side by side, one of them to show only that, or neither to leave the top of the page empty. Leave the name empty to use the admin name from the installer (or the account the panel runs as)."
        : "Choose a logo below to be able to show it. Leave the name empty to use the admin name from the installer (or the account the panel runs as)."));
  }
  function refresh() {
    drawTop();
    const has = !!L.logo.src, on = has && !L.logo.off;
    const shown = has && logoPick.i >= 0 && logoPick.src === L.logo.src;
    put(now, has ? h("img", { src: L.logo.src, alt: "", style: { opacity: on ? 1 : 0.4 } }) : h("span", { class: "small muted" }, "None"));
    nowName.textContent = !has ? "No logo chosen" : (shown ? LOGO_ART[logoPick.i][0] + (on ? "" : " (off)") : (on ? "Your picture" : "Your picture (off)"));
    tiles.forEach((t, i) => t.setAttribute("aria-pressed", String(on && logoPick.i === i && logoPick.src === L.logo.src)));
    const link = h("input", { type: "url", placeholder: "https://… (optional)", value: L.logo.link || "", "aria-label": "Web address the logo opens",
      oninput: ev => { const v = ev.target.value.trim(); if (v) L.logo.link = v; else delete L.logo.link; lookChanged(); } });
    const val = h("span", { class: "val" }, (L.logo.size || 48) + " px");
    put(status,
      h("div", { class: "lab" }, "Logo"),
      has ? [
        h("p", { class: "small muted" }, on ? "Shown at the top left of the dashboard." : "Hidden. It is kept and can be shown again under Top of the Page."),
        h("div", { class: "field" }, h("div", { class: "lab" }, "Web Address the Logo Opens"), link,
          h("div", { class: "hint" }, "Optional. Leave it empty for a logo that only shows.")),
        h("div", { class: "field" }, h("div", { class: "slider" }, h("span", { class: "lab" }, "Logo Size"), val,
          h("input", { type: "range", min: 24, max: 96, step: 2, value: L.logo.size || 48, "aria-label": "Logo size",
            oninput: ev => { const n = Number(ev.target.value); if (n === 48) delete L.logo.size; else L.logo.size = n; val.textContent = n + " px"; lookChanged(); } })))
      ] : h("p", { class: "muted small" }, "There is no logo yet. Open “Choose a Logo” below to pick one."));
  }
  refresh();
  return h("details", { class: "card" }, h("summary", {}, h("b", {}, "Names and Logo"), saveTag("save"), h("span", { class: "muted small" }, "Name the two drives, the name and logo at the top")),
    h("p", { class: "muted" }, "Set custom names for the two drives, and choose what the top left of the dashboard shows: your name, a logo, both or neither. Nothing is saved until “Save” is pressed."),
    h("div", { class: "grid cols2" },
      h("div", {}, inputs.map(x => x[2]),
        h("div", { class: "row" }, h("button", { class: "small", onclick: () => { L.names = {}; inputs.forEach(x => { x[1].value = ""; }); lookChanged(); } }, "Restore Original Names"))),
      h("div", {}, top, status)),
    menu);
}

let locDraft = null;
// The card on the Look screen where the city and time zone are chosen.
function locationCard() {
  const Lc = S.location || { timeZone: "", city: "", zones: [] };
  if (!locDraft) locDraft = { timeZone: Lc.timeZone, place: null };
  const D = locDraft;
  const zoneList = h("datalist", { id: "zone-list" }, (Lc.zones || []).map(z => h("option", { value: z })));
  const zone = h("input", { type: "text", list: "zone-list", value: D.timeZone, placeholder: "America/New_York", maxlength: 60, "aria-label": "Time zone",
    oninput: ev => { D.timeZone = ev.target.value.trim(); refreshBtn(); } });
  const q = h("input", { type: "text", placeholder: "Type a city, like Chicago", maxlength: 60, "aria-label": "City for the weather card",
    onkeydown: ev => { if (ev.key === "Enter") search(); } });
  const results = h("div", { class: "row", style: { flexWrap: "wrap", gap: "6px", marginTop: "8px" } });
  const now = h("div", { class: "hint" });
  const btn = h("button", { class: "primary", onclick: async () => {
    try {
      await api("POST", "/api/location", { timeZone: D.timeZone && D.timeZone !== Lc.timeZone ? D.timeZone : undefined, place: D.place || undefined });
      locDraft = null; toast("Saved. Reload the dashboard to see the new time and weather."); await afterChange(true);
    } catch (e) { fail(e); }
  } }, "Save Time Zone and City");
  function refreshBtn() {
    const changed = (D.timeZone && D.timeZone !== Lc.timeZone) || !!D.place;
    btn.disabled = !changed;
    put(now, h("span", {}, "Now: " + (Lc.city || "no city set") + (Lc.timeZone ? ", time zone " + Lc.timeZone : ", the clock uses the time zone of the browser"),
      D.place ? "  →  " + D.place.name + (D.place.region ? ", " + D.place.region : "") : ""));
  }
  async function search() {
    const text = q.value.trim();
    if (!text) return toast("Type the name of a city first.", true);
    try {
      const r = await api("POST", "/api/location/search", { q: text });
      put(results, r.places.length ? r.places.map(p => h("button", { class: "chip", onclick: () => { D.place = p; refreshBtn(); put(results, h("span", { class: "small muted" }, "Chosen: " + p.name + (p.region ? ", " + p.region : "") + (p.country ? ", " + p.country : "") + ". Press Save to keep it.")); } },
        p.name + (p.region ? ", " + p.region : "") + (p.country ? ", " + p.country : ""))) : h("span", { class: "small muted" }, "No city with that name was found. Try the name alone, without a state or country."));
    } catch (e) { fail(e); }
  }
  refreshBtn();
  return h("details", { class: "card" }, h("summary", {}, h("b", {}, "Time Zone and City"), saveTag("now"), h("span", { class: "muted small" }, "The dashboard clock and the weather card")),
    h("p", { class: "muted" }, "The installer detected these from the internet connection. Change them here if they are wrong. This changes only the dashboard's clock and its weather card."),
    h("div", { class: "grid cols2" },
      h("div", { class: "field" }, h("div", { class: "lab" }, "Time Zone"), zone, zoneList, h("div", { class: "hint" }, "Start typing a region or city, for example America/Chicago or Europe/London, and choose one from the list.")),
      h("div", { class: "field" }, h("div", { class: "lab" }, "City for the Weather Card"),
        h("div", { class: "row" }, h("div", { class: "grow" }, q), h("button", { onclick: search }, "Search")), results)),
    now, h("div", { class: "row" }, btn));
}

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
async function chooseMyTheme(t) {
  const server = t.parts.filter(p => p === "layout" || p === "cards");
  if (server.length) {
    const what = server.map(p => p === "layout" ? "layout (tabs and groups)" : "cards (their names, icons, groups and order)").join(" and ");
    const draft = t.parts.includes("look") || t.parts.includes("background");
    if (!await confirmBox("Use “" + t.name + "”?", "This also restores the theme's " + what + ". It applies right away, and Undo reverts it. " +
      (draft ? "The colors and the picture are a draft until you press Save." : ""), "Use This Theme")) return;
    try { await api("POST", "/api/mytheme", { op: "apply", id: t.id }); await afterChange(true); } catch (e) { return fail(e); }
    if (framed && autoReload()) await new Promise(r => setTimeout(r, 1400));
  }
  useMyThemeLook(t);
}
// The colors and the picture of one of your own themes become the draft. The layout and the cards of a theme are written by the panel, not here.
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
// The dialog that saves the current look as a new theme.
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
function createThemeDialog() {
  const name = h("input", { type: "text", maxlength: 30, placeholder: "For example: Movie Night", "aria-label": "Theme name" });
  const blurb = h("input", { type: "text", maxlength: 90, placeholder: "Optional: a few words about it", "aria-label": "Theme description" });
  const err = h("div", { class: "err", role: "alert", style: { color: "var(--bad)", minHeight: "20px" } });
  const parts = [
    ["look", "Look", "Colors, glass, shapes, the colors of tabs and cards, names and logo, as they are on this screen now (also what is not saved yet).", true],
    ["background", "Background Picture", "The picture and its sliders (blur, brightness and so on).", true],
    ["layout", "Layout", "The tabs, which groups are on each tab, their order, icons and columns (the Layout screen).", false],
    ["cards", "Cards", "The list of cards with their names, icons, texts, groups and order (the Cards screen). Applying the theme later restores them. Undo restores the previous cards.", false]];
  const boxes = parts.map(([id, label, hint, on]) => ({ id, box: h("input", { type: "checkbox", checked: on, "aria-label": label }), label, hint }));
  const d = h("dialog", {}, h("h2", {}, "Make a Theme"),
    h("p", { class: "muted" }, "The settings on the Look screen are included. Select what else the theme should contain, so that applying it later changes those too."),
    h("div", { class: "field" }, h("label", {}, "Name"), name), h("div", { class: "field" }, h("label", {}, "Description"), blurb),
    boxes.map(b => h("label", { class: "partrow" }, b.box, h("span", {}, h("b", {}, b.label), h("span", { class: "muted small" }, b.hint)))),
    err,
    h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Cancel"), h("button", { class: "primary", onclick: async () => {
      err.textContent = "";
      const chosen = boxes.filter(b => b.box.checked).map(b => b.id);
      if (!name.value.trim()) { err.textContent = "Give the theme a name."; name.focus(); return; }
      if (!chosen.length) { err.textContent = "Select at least one item for the theme to contain."; return; }
      const body = themeBody(name.value.trim(), blurb.value.trim(), chosen);
      try {
        const r = await makeTheme(body, chosen);
        d.close();
        toast("The theme “" + body.name + "” is saved. It is listed under Your Themes." + (r.restarting ? " The dashboard restarts for about 10 seconds to store the picture…" : ""));
        if (r.restarting) setTimeout(() => send({ type: "reload", wait: true }), 4000);
      } catch (e) { err.textContent = e.message; }
    } }, "Save the Theme")));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  name.focus();
}
function myThemeTile(t) {
  const partName = { look: "Look", background: "Picture", layout: "Layout", cards: "Cards" };
  const tile = themeTile(t, lookW.theme, () => chooseMyTheme(t));
  const chips = h("div", { class: "chips2" }, t.parts.map(p => h("span", { class: "badge" }, partName[p])));
  return h("div", { class: "mytheme" }, tile, chips,
    h("div", { class: "row tight" },
      h("button", { class: "small", onclick: async () => {
        const n = await askText("Rename the Theme", "New name for “" + t.name + "”", t.name);
        if (!n || n === t.name) return;
        try { await api("POST", "/api/mytheme", { op: "rename", id: t.id, name: n, blurb: t.blurb }); await refreshMyThemes(); } catch (e) { fail(e); }
      } }, "Rename"),
      h("button", { class: "small danger", onclick: async () => {
        if (!await confirmBox("Delete “" + t.name + "”?", "The theme is removed from the list. The current dashboard is unchanged.", "Delete the Theme", true)) return;
        try { await api("POST", "/api/mytheme", { op: "delete", id: t.id }); await refreshMyThemes(); toast("Deleted."); } catch (e) { fail(e); }
      } }, "Delete")));
}
// What a theme tile shows: the colors, the glass and the three sample cards. The dashboard draws the same tile from this.
function themeTileData(t) {
  const lk = Object.assign({}, S.look.defaults, t.look);
  const cols = (t.palette && t.palette.length) ? t.palette : t.paintAll ? [t.paintAll].concat(t.paintLinks ? [t.paintLinks] : []) : S.paint.cards.slice(0, 3).map(c => c.color);
  return { id: t.id, name: t.name, blurb: t.blurb || "", accent: lk.accent, glass: lk.glass, alpha: glassAlpha(lk),
    radius: Math.round(Math.min(lk.radius, 30) * 0.5), edge: lk.edge / 100, blur: Math.round(lk.glassBlur * 0.5), rim: rimShadow(lk.glassRim, lk.glassBevel, lk.tone),
    cols: [0, 1, 2].map(i => cols[i % cols.length] || lk.accent) };
}
function themeTile(t, now, onpick) {
  const d = themeTileData(t);
  const shot = h("div", { class: "shot" },
    h("div", { class: "tabs" }, h("span", { class: "on" }), h("span", {}), h("span", {})),
    h("div", { class: "cards" }, d.cols.map(c => { const i = h("i", {}); i.style.setProperty("--c", rgb(c).join(", ")); return i; })));
  shot.style.setProperty("--pc", rgb(d.accent).join(", "));
  shot.style.setProperty("--pg", rgb(d.glass).join(", "));
  shot.style.setProperty("--pa", d.alpha);
  shot.style.setProperty("--pr", d.radius + "px");
  shot.style.setProperty("--pe", d.edge);
  shot.style.setProperty("--bl", d.blur + "px");
  shot.style.setProperty("--prm", d.rim);
  return h("button", { class: "theme", "aria-pressed": String(now === t.id), onclick: onpick || (() => chooseTheme(t)) }, shot, h("b", {}, t.name), h("span", { class: "small muted" }, t.blurb));
}
function themesCard() {
  return h("div", { class: "card" }, cardHead("Themes", "save"),
    h("p", { class: "muted" }, "A theme changes the colors, glass and shapes of the dashboard and of this panel together, and gives every card, tile and bookmark a matching color. Choose one to preview it. Nothing is saved until “Save” is pressed."),
    h("div", { class: "themes" }, S.look.themes.map(t => themeTile(t, lookW.theme))),
    (S.mythemes || []).length ? [h("h3", {}, "Your Themes"), h("div", { class: "themes" }, S.mythemes.map(myThemeTile))] : null,
    h("div", { class: "row", style: { marginBottom: "10px" } }, h("button", { onclick: createThemeDialog }, "+ Make a Theme from These Settings…")),
    h("label", { class: "row check" }, h("input", { type: "checkbox", checked: themePic, "aria-label": "Also change the background picture", onchange: ev => {
      themePic = ev.target.checked;
      const t = S.look.themes.find(x => x.id === lookW.theme);
      bgW = (themePic && t) ? themeBg(t) : null;
      render(); previewBg(); refreshLookBar();
    } }), h("span", {}, "Also Change the Background Picture")),
    h("p", { class: "muted small" }, "Each theme has a matching background picture. When the box is selected, the picture and its sliders change when a theme is chosen. Clear the box to keep the current picture. Names and the logo are never changed. Colors set for single cards are replaced by the theme’s colors. Any setting below can still be changed after choosing a theme."));
}

// Motion, icons and quick launch.
function polishCard() {
  const L = lookW;
  const box = h("div", {});
  const chip = (on, text, set) => h("button", { class: "chip", "aria-pressed": String(on), onclick: () => { set(); lookChanged(); draw(); } }, text);
  function draw() {
    const cards = (S.paint.cards || []).filter(c => !DOCK_SKIP.includes(c.id));
    const mode = L.dockMode || "auto";
    const picked = Array.isArray(L.dock) ? L.dock : [];
    put(box,
      h("div", { class: "field" }, h("div", { class: "lab" }, "Motion"),
        h("div", { class: "chips" }, [["off", "Off"], ["subtle", "Subtle"], ["lively", "Lively"]].map(([k, t]) => chip((L.motion || "subtle") === k, t, () => { L.motion = k; }))),
        h("div", { class: "hint" }, "Cards lift when pointed at, a soft light follows the pointer, a slow glow drifts behind the cards, status dots pulse and numbers count up. Lively makes all of it larger and slower. Off turns all of it off. A device that is set to reduce motion always gets Off.")),
      h("div", { class: "field" }, h("div", { class: "lab" }, "Icons"),
        h("div", { class: "chips" }, chip((L.iconStyle || "plate") === "plate", "Glass Plates", () => { L.iconStyle = "plate"; }), chip(L.iconStyle === "none", "Plain", () => { L.iconStyle = "none"; })),
        h("div", { class: "hint" }, "Glass Plates puts every icon on the same rounded glass tile, so icons of different shapes and colors look like a set. Plain shows the icons as they are.")),
      h("div", { class: "field" }, h("div", { class: "lab" }, "Quick Launch"),
        h("div", { class: "chips" }, [["auto", "Most Visited"], ["custom", "Choose Cards"], ["off", "Off"]].map(([k, t]) => chip(mode === k, t, () => { L.dockMode = k; }))),
        h("div", { class: "hint" }, "A row of icons in the bar next to the search icon that opens a service with one click. Most Visited starts with Jellyfin, Immich, Nextcloud, FileBrowser and Portainer, then moves the services you open most often to the front (counted in this browser only). Choose Cards lets you pick up to 12 (the order is the order you tick them). Off hides the row and its three-dot menu. The three-dot menu at the end of the row lets you add your own links and reorder the icons in this browser. It is not shown on a phone.")),
      mode === "custom" ? h("div", { class: "grid cols2" }, cards.map(c => {
        const on = picked.includes(c.id);
        return h("label", { class: "row check" }, h("input", { type: "checkbox", checked: on, "aria-label": c.name, onchange: ev => {
          const cur = Array.isArray(L.dock) ? L.dock.slice() : [];
          if (ev.target.checked) { if (cur.length >= 12) { ev.target.checked = false; return toast("Up to 12 cards can be in quick launch.", true); } cur.push(c.id); }
          else cur.splice(cur.indexOf(c.id), 1);
          L.dock = cur; lookChanged();
        } }), h("span", {}, c.name, h("span", { class: "muted small" }, "  " + c.group)));
      })) : null);
  }
  draw();
  return h("div", { class: "card" }, cardHead("Motion, Icons and Quick Launch", "save"), box);
}

// Day and night: the server changes the theme at sunrise and sunset.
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
function scheduleCard() {
  const sc = S.schedule || {};
  scheduleStart();
  const W = schedW, themes = S.look.themes;
  const box = h("div", {});
  const pick = (label, key) => {
    const sel = h("select", { "aria-label": label, onchange: ev => { W[key] = ev.target.value; } }, themes.map(t => h("option", { value: t.id }, t.name)));
    sel.value = W[key];
    return h("div", { class: "field" }, h("div", { class: "lab" }, label), sel);
  };
  const timeBox = (label, key) => {
    const inp = h("input", { type: "time", value: W[key], "aria-label": label, onchange: ev => { if (ev.target.value) W[key] = ev.target.value; } });
    return h("div", { class: "field" }, h("div", { class: "lab" }, label), inp);
  };
  function draw() {
    const sun = W.mode === "sun";
    const now = sc.now ? (sc.now === "day" ? "daytime" : "night") : "";
    put(box,
      h("div", { class: "grid cols2" }, pick("Theme by Day", "day"), pick("Theme at Night", "night")),
      h("div", { class: "field" }, h("div", { class: "lab" }, "When to Switch"),
        h("div", { class: "chips" }, h("button", { class: "chip", "aria-pressed": String(sun), onclick: () => { W.mode = "sun"; draw(); } }, "Sunrise and Sunset"),
          h("button", { class: "chip", "aria-pressed": String(!sun), onclick: () => { W.mode = "fixed"; draw(); } }, "Fixed Times")),
        sun
          ? h("div", { class: "hint" }, sc.hasPlace
            ? "Uses the city of the weather card" + (sc.city ? " (" + sc.city + ")" : "") + (sc.sunrise ? ". Today: sunrise " + sc.sunrise + ", sunset " + sc.sunset + "." : ".")
            : "No city is set for the weather card yet. Choose one under Location first, or use fixed times.")
          : h("div", { class: "grid cols2" }, timeBox("Day Starts At", "dayAt"), timeBox("Night Starts At", "nightAt"))),
      h("div", { class: "row" },
        h("button", { class: "primary", onclick: save }, sc.enabled ? "Save and Switch Now" : "Turn On and Switch Now"),
        sc.enabled ? h("button", { onclick: off }, "Turn Off") : null),
      h("p", { class: "muted small" }, sc.enabled
        ? "On. It is " + now + " now" + (sc.phase ? ", and the " + (sc.phase === "day" ? "day" : "night") + " theme is in place." : ".") + " A theme you choose yourself stays until the next switch."
        : "Off. Nothing changes by itself."));
  }
  async function save() {
    try {
      await api("POST", "/api/schedule", schedulePackage(W));
      toast("Saved. The dashboard changes theme at " + (W.mode === "sun" ? "sunrise and sunset." : W.dayAt + " and " + W.nightAt + "."));
      await afterChange(true);
    } catch (e) { fail(e); }
  }
  async function off() {
    try { await api("POST", "/api/schedule", { op: "off" }); toast("Day and night switching is off. The current theme stays."); await afterChange(false); } catch (e) { fail(e); }
  }
  draw();
  return h("div", { class: "card" }, cardHead("Day and Night", "now"),
    h("p", { class: "muted" }, "Switch the whole dashboard to one theme by day and another at night. It changes for everyone who has the dashboard open. Names, the logo, motion and quick launch stay as they are. It has its own button and does not wait for Save."),
    box);
}

// The Look screen: colors, background, logo and names.
let lookSec = "themes";
try { lookSec = sessionStorage.getItem("hlp-lsec") || "themes"; } catch (e) {  }
function viewLook() {
  if (!lookW) lookW = startLook();
  const L = lookW;
  lookBarEl = h("div", {});
  const glass = h("div", {});
  function drawGlass() {
    const chip = (on, text, set) => h("button", { class: "chip", "aria-pressed": String(on), onclick: () => { set(); lookChanged(); drawGlass(); } }, text);
    const tint = L.glassTint !== false;
    put(glass,
      h("div", { class: "field" }, h("div", { class: "lab" }, "Card Tint"),
        h("div", { class: "chips" }, chip(tint, "Tint On", () => { L.glassTint = true; }), chip(!tint, "No Tint", () => { L.glassTint = false; })),
        h("div", { class: "hint" }, "No Tint removes the colored glass layer from the cards, so only the blur remains. Colors set for individual cards are kept (see Color Strength below). The text gets a thin shadow so that it stays readable over a bright picture.")),
      tint ? [h("div", { class: "field" }, h("div", { class: "lab" }, "Glass Style"),
        h("div", { class: "chips" }, chip(!L.glassClear, "Tinted", () => { L.glassClear = false; }), chip(L.glassClear, "Transparent", () => { L.glassClear = true; })),
        h("div", { class: "hint" }, "Transparent glass lets the picture and the colors of the cards show through, which makes them look more vivid.")),
      L.glassClear
        ? [lookSlider("How Transparent", "glassLevel", 0, 100, 1, "%", "A higher value is clearer. 100% is plain frosted glass with no tint."),
           h("div", { class: "chips", style: { marginBottom: "12px" } }, [["A Little", 30], ["Medium", 55], ["Very", 80], ["Clear", 100]].map(([t, n]) =>
             h("button", { class: "chip", onclick: () => { L.glassLevel = n; lookChanged(); render(); } }, t)))]
        : lookSlider("How Solid the Glass Is", "glassOpacity", 0, 100, 1, "%", "A low value shows the picture through the cards. A high value makes them solid.")] : null,
      lookSlider("Shine on the Glass Edge", "glassRim", 0, 100, 1, "%", "A thin bright line around the glass and a soft glow just inside it. 0% turns it off."),
      lookSlider("Raised Glass Edge", "glassBevel", 0, 100, 1, "%", "A rounded, raised edge with a soft shadow, like thick glass. It looks best on light glass. 0% turns it off."),
      lookSlider("Glow Around Cards", "glow", 0, 100, 1, "%", "A soft glow in the color of each card. 0% turns it off."),
      h("div", { class: "field" }, h("div", { class: "lab" }, "Light or Dark Look"),
        h("div", { class: "chips" }, chip(L.tone !== "light", "Dark", () => { L.tone = "dark"; }), chip(L.tone === "light", "Light", () => { L.tone = "light"; })),
        h("div", { class: "hint" }, "Light changes the shadows, the lines and the layer over the picture to suit light glass. Also set the text colors below to dark colors.")),
      h("div", { class: "field" }, h("div", { class: "lab" }, "Text Style"),
        h("div", { class: "chips" }, [["default", "Dashboard Default"], ["apple", "Apple"], ["windows", "Windows"], ["mono", "Monospace"], ["rounded", "Rounded"]].map(([k, t]) => chip((L.font || "default") === k, t, () => { L.font = k; }))),
        h("div", { class: "hint" }, "Uses a font that is already on the device that shows the dashboard, so it can look different on another device.")));
  }
  drawGlass();
  const tabRows = S.look.tabNames.map(name => {
    const cur = () => L.tabs[name] || L.accent;
    const pick = h("input", { type: "color", value: cur(), "aria-label": "Color of the tab " + name });
    pick.addEventListener("input", () => { L.tabs[name] = pick.value; lookChanged(); });
    return h("div", { class: "row", style: { marginBottom: "6px" } }, pick, h("span", { class: "grow" }, name),
      h("button", { class: "small", onclick: () => { L.tabs[name] = L.accent; pick.value = L.accent; lookChanged(); } }, "Use Main Color"));
  });
  const mock = h("div", { class: "preview", id: "mock" },
    h("div", { class: "mini-tabs" }, h("span", { class: "on" }, "Home"), h("span", {}, "Stats"), h("span", {}, "Links")),
    h("div", { class: "mini-cards" }, ["Navidrome", "Immich", "Beszel"].map(n => h("div", { class: "mini-card" }, h("b", {}, n), h("span", { class: "small muted" }, "Sample Card"), h("i", {})))));
  setTimeout(() => { lookPreview(!lookDirty()); refreshLookBar(); }, 0);
  const shapeCard =
h("div", { class: "card" }, cardHead("Shape", "save"),
  h("p", { class: "muted" }, framed ? "The dashboard around this panel changes while the sliders are moved. The small preview at the top stays in view while this page scrolls." : "The small preview at the top shows the result while this page scrolls."),
  h("div", { class: "grid cols2" },
    h("div", {},
      lookSlider("How Round the Corners Are", "radius", 0, 40, 1, " px"),
      lookSlider("Brightness of the Card Edge", "edge", 0, 60, 0.5, "%")),
    h("div", {},
      lookSlider("Space at the Left and Right", "side", 0, 120, 2, " px"),
      lookSlider("Darkness Over the Picture", "veil", 0, 100, 1, "%", "A dark layer between the picture and the cards that keeps the text readable. 0% shows the picture as it is."))),
  h("p", { class: "muted small" }, "The height of the music player is changed on the dashboard itself, with the small arrows button next to the shrink button on the player."));
  const colorsCard =
h("div", { class: "card" }, cardHead("Colors and Glass", "save"),
      h("div", { class: "grid cols2" },
        h("div", {},
          colorField("Main Color", "accent", "The color of the active tab, bars and icons, and of the edge of a card you point at when the card has no color of its own.", ["#8ab4ff", "#5ec8ff", "#7ee0a0", "#ffa66b", "#ff8fb5", "#c9a0ff", "#ffd36b", "#c3cad6"]),
          colorField("Glass Color", "glass", "The tint of every card and tile (only when Card Tint is on).", ["#0d121e", "#06141f", "#07150d", "#1c0f12", "#1a0c16", "#111214"]),
          colorField("Text Color", "text", "The names and numbers on cards, tiles and bookmarks. Choose a light color on a dark picture and a dark color on a bright one.", ["#eef2f9", "#ffffff", "#fff6ee", "#f2fcff", "#fff2f7", "#1a2233"]),
          colorField("Smaller Text Color", "muted", "The descriptions and labels under the names.", ["#a9b4c7", "#dde8f8", "#ecd0bf", "#bcdbe8", "#efcadb", "#4a5568"])),
        glass),
      h("div", { class: "field" }, h("div", { class: "lab" }, "Color of Each Tab"), h("div", { class: "hint", style: { marginBottom: "8px" } }, "Each tab can have its own accent color."),
        h("div", { class: "grid cols2 tabcolors" }, tabRows)),
      h("p", { class: "muted small" }, "Further down, single cards, tiles, bookmarks and labels can be given their own colors."));
  const strengthCard =
h("div", { class: "card" }, cardHead("Color Strength", "save"),
  lookSlider("How Strong the Colors Are", "paintStrength", 0, 100, 1, "%", "How strong the colors of the cards, tiles and bookmarks are. A higher value makes the color, the edge and the glow stronger."),
  lookSlider("Card Depth", "cardDepth", 0, 100, 1, "%", "A darker shade of each card's own color under the bright color. A higher value makes the text stand out more and the colors look fuller. 0% turns it off."));
  const SECTIONS = [
    ["themes", "Themes", [themesCard(), scheduleCard()]],
    ["colors", "Colors", [colorsCard, strengthCard]],
    ["shape", "Shape", [shapeCard]],
    ["background", "Background", [backgroundCards()]],
    ["motion", "Motion and Icons", [polishCard()]],
    ["names", "Names and Place", [namesCard(), locationCard()]],
    ["cards", "Card Colors", [colorOptions()]]
  ];
  if (!SECTIONS.some(x => x[0] === lookSec)) lookSec = "themes";
  const panes = SECTIONS.map(([id, , kids]) => h("section", { class: "lookpane", id: "look-" + id, hidden: id !== lookSec }, kids));
  const menu = h("nav", { class: "lookmenu", "aria-label": "Look sections" });
  const drawMenu = () => put(menu, SECTIONS.map(([id, label]) => h("button", { class: "chip", "aria-pressed": String(id === lookSec), onclick: () => {
    lookSec = id;
    try { sessionStorage.setItem("hlp-lsec", id); } catch (e) {  }
    panes.forEach((p, i) => { p.hidden = SECTIONS[i][0] !== id; });
    drawMenu();
    window.scrollTo(0, 0);
  } }, label)));
  drawMenu();
  put(stripEl, menu, mock);
  return h("div", {},
    h("p", { class: "legend muted small" }, saveTag("save"), " is shown on the dashboard as a preview and kept when Save is pressed. ", saveTag("now"), " is kept as soon as the button on its card is pressed."),
    panes,
    lookBarEl);
}
function labelIconSample(style) {
  return h("span", { class: "lis lis-" + style }, h("img", { src: iconInfo("mdi-movie-open").url, class: "mdi", alt: "" }));
}

// The color choices of the Look screen: the accent colors of cards, tiles, bookmarks and group labels.
function colorOptions() {
  const L = lookW, P = S.paint;

  function colorInput(value, label, onset) {
    const inp = h("input", { type: "color", value: value || "#8ab4ff", "aria-label": label });
    inp.addEventListener("input", () => onset(inp.value));
    return inp;
  }
  const followers = [];
  function itemRow(map, key, name, sub, def) {
    const badge = h("span", { class: "badge" }), reset = h("button", { class: "small" }, "Reset");
    const base = () => L.paintAll || def || "#8ab4ff";
    const inp = colorInput(map[key] || base(), "Color of " + name, v => { map[key] = v; lookChanged(); refresh(); });
    function refresh() {
      const set = !!map[key];
      badge.textContent = set ? "Custom" : (L.paintAll ? "All Color" : "Default");
      badge.className = "badge" + (set ? "" : " dim");
      reset.disabled = !set;
      if (!set && inp.value !== base()) inp.value = base();
    }
    reset.addEventListener("click", () => { delete map[key]; lookChanged(); refresh(); });
    refresh();
    return h("div", { class: "prow" }, h("div", { class: "txt" }, h("b", {}, name), sub ? h("span", {}, sub) : null), badge, inp, reset);
  }
  function section(title, hint, items, map, keyOf, subOf, open) {
    if (!items.length) return null;
    let bulk = "#8ab4ff";
    const rows = h("div", {});
    const draw = () => put(rows, items.map(it => itemRow(map, keyOf(it), it.name, subOf(it), it.color)));
    draw();
    const bulkInp = colorInput(bulk, "One color for all in " + title, v => { bulk = v; });
    followers.push(draw, () => { if (L.paintAll) { bulk = L.paintAll; bulkInp.value = bulk; } });
    return h("details", { class: "card", open: open }, h("summary", {}, h("b", {}, title), h("span", { class: "badge" }, String(items.length)), saveTag("save")),
      h("p", { class: "muted small" }, hint),
      h("div", { class: "row bulk" }, h("span", { class: "lab" }, "One Color for All Below:"), bulkInp,
        h("button", { class: "small", onclick: () => { for (const it of items) map[keyOf(it)] = bulk; lookChanged(); draw(); } }, "Apply"),
        h("button", { class: "small", onclick: () => { for (const it of items) delete map[keyOf(it)]; lookChanged(); draw(); } }, "Set All to Default")),
      rows);
  }

  const labelRows = h("div", {});
  function drawLabels() {
    put(labelRows, P.labels.map(name => {
      const part = (key, text, def) => {
        const reset = h("button", { class: "small", "aria-label": "Reset " + text.toLowerCase() + " of " + name }, "Reset");
        const inp = colorInput((L.labels[name] || {})[key] || def, text + " of " + name, v => { (L.labels[name] = L.labels[name] || {})[key] = v; lookChanged(); refresh(); });
        const refresh = () => { reset.disabled = !(L.labels[name] || {})[key]; };
        reset.addEventListener("click", () => {
          if (L.labels[name]) { delete L.labels[name][key]; if (!Object.keys(L.labels[name]).length) delete L.labels[name]; }
          inp.value = def; lookChanged(); refresh();
        });
        refresh();
        return h("span", { class: "lpart" }, h("span", { class: "small muted" }, text), inp, reset);
      };
      return h("div", { class: "prow" }, h("div", { class: "txt" }, h("b", {}, name)), part("text", "Text", "#eef2f9"), part("icon", "Icon", "#c9d6f2"));
    }));
  }
  drawLabels();
  let bulkText = "#eef2f9", bulkIcon = "#c9d6f2";
  const styles = h("div", { class: "chips" });
  function drawStyles() {
    put(styles, [["plain", "Plain Icon"], ["circle", "Circle Badge"], ["square", "Rounded Square Badge"], ["ring", "Glowing Ring"]].map(([id, text]) =>
      h("button", { class: "chip styl", "aria-pressed": String(L.labelIcon === id), onclick: () => { L.labelIcon = id; lookChanged(); drawStyles(); } }, labelIconSample(id), text)));
  }
  drawStyles();

  const allBadge = h("span", { class: "badge" }), allOff = h("button", { class: "small" }, "Turn Off");
  const allInp = colorInput(L.paintAll || "#8ab4ff", "One color for everything", v => { L.paintAll = v; lookChanged(); refreshAll(); });
  function refreshAll() {
    allBadge.textContent = L.paintAll ? "On" : "Off";
    allBadge.className = "badge" + (L.paintAll ? "" : " dim");
    allOff.disabled = !L.paintAll;
    for (const f of followers) f();
  }
  allOff.addEventListener("click", () => { L.paintAll = ""; lookChanged(); refreshAll(); });
  refreshAll();
  const paintAll = h("div", {},
    h("div", { class: "row" }, allInp, allBadge, allOff),
    h("div", { class: "hint" }, "Choose a color to give every card, tile and bookmark the same color. A color chosen for a single item below takes precedence."));

  const styleChips = h("div", { class: "chips" });
  function drawPaintStyle() {
    put(styleChips, [["gradient", "Gradient"], ["solid", "Solid"]].map(([id, text]) =>
      h("button", { class: "chip", "aria-pressed": String(L.paintStyle === id), onclick: () => { L.paintStyle = id; lookChanged(); drawPaintStyle(); } }, text)));
  }
  drawPaintStyle();

  return h("div", {},
    h("details", { class: "card" }, h("summary", {}, h("b", {}, "Colors of Cards, Tiles and Bookmarks"), saveTag("save"), h("span", { class: "muted small" }, "Advanced: a theme already sets these")),
      h("p", { class: "muted" }, "Set a color for single service cards, the calendar, the tiles of the Stats tab and the bookmarks of the Links tab: a tint, a colored edge and a soft glow. It works best with Transparent glass (set under Colors and Glass)."),
      h("p", { class: "muted small" }, "To see a color on the dashboard, open the tab that has it (Home, Stats or Links). The preview stays there. Return here and press Save to keep it."),
      h("div", { class: "field" }, h("div", { class: "lab" }, "Color Style"), styleChips,
        h("div", { class: "hint" }, "Gradient: the color is strong on one side and fades out across the card. Solid: the same color across the whole card.")),
      h("div", { class: "field" }, h("div", { class: "lab" }, "One Color for Everything"), paintAll)),
    section("Service Cards", "The cards of the Home tab, such as Portainer or Downtify.", P.cards, L.cards, it => it.id, it => it.group, false),
    section("Stats Tiles", "The tiles of the Stats tab.", P.stats, L.cards, it => it.id, it => it.group, false),
    section("Calendar", "The calendar and the list of coming events.", P.calendar, L.cards, it => it.id, it => it.group, false),
    section("Bookmarks", "The bookmarks of the Links tab.", P.links, L.links, it => it.name, it => it.group, false),
    h("details", { class: "card" }, h("summary", {}, h("b", {}, "Labels"), h("span", { class: "badge" }, String(P.labels.length)), saveTag("save")),
      h("p", { class: "muted small" }, "The names above each row of cards, such as Media & Entertainment. Choose a color for the text and for the small icon next to it."),
      h("div", { class: "row bulk" }, h("span", { class: "lab" }, "One Color for All Labels:"),
        h("span", { class: "lpart" }, h("span", { class: "small muted" }, "Text"), colorInput(bulkText, "Text color for all labels", v => { bulkText = v; })),
        h("span", { class: "lpart" }, h("span", { class: "small muted" }, "Icon"), colorInput(bulkIcon, "Icon color for all labels", v => { bulkIcon = v; })),
        h("button", { class: "small", onclick: () => { for (const n of P.labels) L.labels[n] = { text: bulkText, icon: bulkIcon }; lookChanged(); drawLabels(); } }, "Apply"),
        h("button", { class: "small", onclick: () => { L.labels = {}; lookChanged(); drawLabels(); } }, "Set All to Default")),
      labelRows,
      h("div", { class: "field", style: { marginTop: "14px" } }, h("div", { class: "lab" }, "Icon Style"), h("div", { class: "hint", style: { marginBottom: "8px" } }, "How the small icon next to every label looks."), styles)));
}

function bgUrl(img) { return !img ? "" : (img.startsWith("/") && S.background.homepageUrl ? S.background.homepageUrl + img : (img.startsWith("/") ? "" : img)); }
// The cards of the Look screen that set the background picture.
function backgroundCards() {
  const b = S.background;
  if (!bgW) bgW = savedBg();
  const B = bgW;
  const pic = h("div", { class: "pic" });
  const drawPic = () => { const u = B.url || bgUrl(b.image); pic.style.backgroundImage = u ? 'url("' + u.replace(/"/g, "%22") + '")' : "none"; };
  drawPic();
  const preview = () => { send({ type: "bg", image: B.url || b.image, blur: B.blur, saturate: B.saturate, brightness: B.brightness, opacity: B.opacity }); refreshLookBar(); };
  function reset() {
    const d = b.defaults || { blur: "md", saturate: 60, brightness: 42, opacity: 80 };
    B.blur = d.blur; B.saturate = d.saturate; B.brightness = d.brightness; B.opacity = d.opacity;
    preview();
    render();
    toast("The sliders are reset to their default values. Press Save to keep the change.");
  }
  function slider(label, key, hint) {
    const val = h("span", { class: "val" }, B[key] + "%");
    return h("div", { class: "field" }, h("div", { class: "slider" }, h("span", { class: "lab" }, label), val,
      h("input", { type: "range", min: 0, max: 100, step: 1, value: B[key], "aria-label": label, oninput: ev => { B[key] = Number(ev.target.value); val.textContent = B[key] + "%"; preview(); } })),
      h("div", { class: "hint" }, hint));
  }
  const blurVal = h("span", { class: "val" }, BLUR_NAMES[B.blur] || B.blur);
  const url = h("input", { type: "url", placeholder: "https://…", "aria-label": "Picture address" });
  const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif,image/avif", hidden: true, onchange: upload });
  async function upload() {
    const f = file.files[0];
    if (!f) return;
    if (f.size > 14 * 1024 * 1024) return toast("That picture is larger than 14 MB. Choose a smaller one.", true);
    toast("Sending the picture…");
    try {
      const r = await api("POST", "/api/background/upload", undefined, f);
      toast(r.restarting ? "Picture saved. The dashboard restarts for about 10 seconds…" : "Picture saved.");
      await afterChange(false);
      if (r.restarting) setTimeout(() => send({ type: "reload" }), 12000);
    } catch (e) { fail(e); }
  }
  return h("div", { class: "grid cols2" },
    h("div", { class: "card" }, cardHead("Background Picture", "save"), pic,
      h("div", { class: "row", style: { marginTop: "12px" } }, file, h("button", { class: "primary", onclick: () => file.click() }, "Upload a Picture…")),
      h("p", { class: "hint muted small" }, "JPG, PNG, WebP, GIF or AVIF, up to 14 MB. After a new picture the dashboard restarts for about 10 seconds."),
      b.mounted === false ? h("p", { class: "small", style: { color: "var(--bad)" } }, "The dashboard cannot see its pictures folder yet, so an uploaded picture will not show. Run: sudo homelab-setup upgrade") : null,
      h("div", { class: "field", style: { marginTop: "12px" } }, h("label", {}, "Or Use a Picture from the Web"), h("div", { class: "row" }, h("div", { class: "grow" }, url),
        h("button", { onclick: () => { const v = url.value.trim(); if (!/^https?:\/\/\S+$/.test(v)) return toast("Type a web address that starts with http:// or https:// first.", true); B.url = v; B.theme = ""; drawPic(); preview(); toast("Press Save to keep it."); } }, "Use This Address")))),
    h("div", { class: "card" }, cardHead("How the Background Looks Behind the Cards", "save"),
      h("div", { class: "field" }, h("div", { class: "slider" }, h("span", { class: "lab" }, "Picture Blur"), blurVal,
        h("input", { type: "range", min: 0, max: 6, step: 1, value: BLURS.indexOf(B.blur) < 0 ? 2 : BLURS.indexOf(B.blur), "aria-label": "Picture Blur",
          oninput: ev => { B.blur = BLURS[Number(ev.target.value)]; blurVal.textContent = BLUR_NAMES[B.blur] || B.blur; preview(); } })), h("div", { class: "hint" }, "None keeps the picture sharp. Very Huge makes it very soft.")),
      slider("Picture Brightness", "brightness", "A low value makes the picture darker, so the text is easier to read."),
      slider("Picture Color", "saturate", "Low turns the picture toward gray."),
      slider("How Much Picture Shows", "opacity", "A higher value shows more of the picture. A lower value covers it with the dark layer."),
      h("div", { class: "row" }, h("button", { class: "small", onclick: reset }, "Restore Default Sliders"))));
}

// The Layout screen: tabs, the order of groups and their icons, styles and columns.
function viewLayout() {
  if (!layW) layW = clone(S.layout.tabs);
  const T = layW;
  const dirty = () => !same(T, S.layout.tabs);
  const bar = h("div", {});
  const refreshBar = () => put(bar, saveBar(dirty(), save, () => { layW = null; render(); }, "Save"));
  async function save() {
    try { await api("POST", "/api/layout", { tabs: T.filter(t => t.groups.length) }); toast("Layout saved."); await afterChange(true); } catch (e) { fail(e); }
  }
  const tabNames = () => T.map(t => t.name);
  // Only a tab of links (with the Edit Links box) puts groups side by side, so only there is "Groups in a row" offered.
  const takesRows = t => t.groups.some(g => /bookmarks/.test(g.kind)) && t.groups.every(g => /bookmarks/.test(g.kind) || ["Customize", "Edit Links", "Terminal"].includes(g.name));
  function moveTo(gi, ti, name) {
    const g = T[ti].groups.splice(gi, 1)[0];
    let dest = T.find(t => t.name === name);
    if (!dest) { dest = { name, groups: [] }; T.push(dest); }
    dest.groups.push(g);
    redraw();
  }
  function redraw() { const y = window.scrollY; put(board, T.map(tabCol)); window.scrollTo(0, y); refreshBar(); }
  let dragging = null;
  function drop(ti, at) {
    if (!dragging) return;
    const [fti, fgi] = dragging;
    const g = T[fti].groups.splice(fgi, 1)[0];
    let idx = at;
    if (fti === ti && fgi < at) idx -= 1;
    T[ti].groups.splice(Math.max(0, idx), 0, g);
    dragging = null;
    redraw();
  }
  let draggingTab = null;
  function dropTab(to) {
    const from = draggingTab;
    draggingTab = null;
    if (from === null || from === to) return;
    T.splice(to, 0, T.splice(from, 1)[0]);
    redraw();
  }
  function groupRow(g, ti, gi) {
    const row = h("div", { class: "grp", draggable: "true",
      ondragstart: ev => { dragging = [ti, gi]; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", g.name); row.classList.add("drag"); },
      ondragend: () => row.classList.remove("drag"),
      ondragover: ev => { if (!dragging) return; ev.preventDefault(); const b = ev.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2; row.classList.toggle("over-b", b); row.classList.toggle("over-t", !b); },
      ondragleave: () => row.classList.remove("over-t", "over-b"),
      ondrop: ev => { if (!dragging) return; ev.preventDefault(); const b = ev.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2; row.classList.remove("over-t", "over-b"); drop(ti, gi + (b ? 1 : 0)); } });
    const move = (d) => { const arr = T[ti].groups; const j = gi + d; if (j < 0 || j >= arr.length) return; [arr[gi], arr[j]] = [arr[j], arr[gi]]; redraw(); };
    const handle = h("span", { class: "handle", tabindex: "0", role: "button", title: "Drag to move", "aria-label": "Move " + g.name + ". Drag it, or press the up or down arrow key.",
      onkeydown: ev => { if (ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); move(ev.key === "ArrowUp" ? -1 : 1); } } }, "⠿");
    const sel = h("select", { "aria-label": "Move " + g.name + " to a tab", onchange: async ev => {
      let v = ev.target.value;
      if (v === "__new") { v = (await askText("New tab", "Name of the new tab", "")) || ""; if (!v) return redraw(); if (tabNames().includes(v)) return moveTo(gi, ti, v); }
      if (v && v !== T[ti].name) moveTo(gi, ti, v);
    } }, tabNames().map(n => h("option", { value: n, selected: n === T[ti].name }, "Tab: " + n)), h("option", { value: "__new" }, "New tab…"));
    const icon = h("button", { class: "small", "aria-label": "Choose the icon of " + g.name, onclick: async () => { const pick = await pickIcon(g.icon || ""); if (typeof pick === "string" && pick !== (g.icon || "")) { g.icon = pick; redraw(); } } }, "Icon…");
    const style = h("select", { "aria-label": "Shape of " + g.name, onchange: ev => { g.style = ev.target.value; redraw(); } },
      h("option", { value: "", selected: !g.style }, "Cards in a list"), h("option", { value: "row", selected: g.style === "row" }, "Cards in a row"));
    const cols = h("input", { class: "cols-in", type: "number", min: 1, max: 8, value: g.columns || "", placeholder: "Columns", title: "How many columns (empty = automatic)", "aria-label": "Columns of " + g.name, onchange: ev => { g.columns = ev.target.value; redraw(); } });
    add(row, handle, iconEl(g.icon), h("span", { class: "name" }, g.name),
      g.automatic ? h("span", { class: "badge", title: "HomeLab fills this group automatically" }, "automatic") : null,
      sel, icon, style, cols);
    return row;
  }
  function tabCol(t, ti) {
    const col = h("div", { class: "tabcol",
      ondragover: ev => { ev.preventDefault(); if (draggingTab !== null) col.classList.add("over"); },
      ondragleave: ev => { if (!col.contains(ev.relatedTarget)) col.classList.remove("over"); },
      ondrop: ev => {
        col.classList.remove("over");
        if (draggingTab !== null) { ev.preventDefault(); dropTab(ti); return; }
        if (ev.target === col || !ev.target.closest(".grp")) { ev.preventDefault(); drop(ti, t.groups.length); }
      } });
    const mvT = d => { const j = ti + d; if (j < 0 || j >= T.length) return; [T[ti], T[j]] = [T[j], T[ti]]; redraw(); };
    const head = h("header", { draggable: "true",
      ondragstart: ev => { draggingTab = ti; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", t.name); setTimeout(() => col.classList.add("drag"), 0); },
      ondragend: () => { draggingTab = null; col.classList.remove("drag", "over"); } },
      h("span", { class: "handle", tabindex: "0", role: "button", title: "Drag to move the tab", "aria-label": "Move the tab " + t.name + ". Drag it, or press the left or right arrow key.",
        onkeydown: ev => { if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); mvT(ev.key === "ArrowLeft" ? -1 : 1); } } }, "⠿"),
      h("h3", {}, t.name),
      h("button", { class: "small", onclick: async () => {
        const n = (await askText("Rename the tab", "New name for the tab “" + t.name + "”", t.name)) || "";
        if (!n || n === t.name) return;
        if (T.some(x => x.name === n)) return toast("There is already a tab with that name.", true);
        t.name = n; redraw();
      } }, "Rename"));
    add(col, head,
    takesRows(t) ? h("div", { class: "row", style: { margin: "4px 0 10px" } }, h("label", { for: "per-row-" + ti, class: "muted small" }, "Groups in a row"),
      h("select", { id: "per-row-" + ti, title: "How many groups sit side by side on this tab. More groups start a new row. A narrow window shows fewer.", onchange: ev => { t.perRow = ev.target.value; redraw(); } },
        h("option", { value: "", selected: !t.perRow }, "Standard (2)"), [1, 2, 3, 4].map(n => h("option", { value: String(n), selected: String(t.perRow) === String(n) }, String(n))))) : null,
    t.groups.map((g, gi) => groupRow(g, ti, gi)),
    t.groups.length ? null : h("p", { class: "muted small" }, "Empty. A tab with no group is not kept."));
    return col;
  }
  const board = h("div", { class: "grid" }, T.map(tabCol));
  setTimeout(refreshBar, 0);
  return h("div", {},
    h("div", { class: "card" }, cardHead("Tabs and Groups", "save"),
      h("p", { class: "muted" }, "Each box is a tab of the dashboard. Drag a group by its handle to change the order, or drag a tab by the handle in its title. Choose another tab to move a group there, and choose how its cards are laid out. “Cards in a row” places the cards side by side."),
      h("div", { class: "row", style: { marginBottom: "12px" } }, h("button", { onclick: async () => {
        const n = (await askText("Add a tab", "Name of the new tab", "")) || "";
        if (!n) return;
        if (T.some(x => x.name === n)) return toast("There is already a tab with that name.", true);
        T.push({ name: n, groups: [] }); redraw();
      } }, "+ Add a Tab"), h("span", { class: "muted small" }, "Then move a group into it.")),
      board),
    bar);
}

function viewCards() { return viewItems("cards"); }
function viewLinks() { return viewItems("links"); }

// The Cards and Links screens share this editor: add, edit, move and remove cards, bookmarks and groups.
function viewItems(kind) {
  const isCards = kind === "cards";
  if (!isCards && !linkW) startLinks();
  // The Links screen works on a draft. Nothing is sent until Save, and then the whole list goes at once, so the dashboard reloads once.
  const groups = (isCards ? S.services.filter(g => !g.locked) : linkW);
  const path = isCards ? "/api/card" : "/api/link";
  const items = g => isCards ? g.cards : g.links;
  const tabsList = S.layout.tabs.map(t => t.name);
  const word = isCards ? "card" : "link";

  async function op(body, okMsg) { try { await api("POST", path, body); toast(okMsg); await afterChange(true); } catch (e) { fail(e); } }
  async function reorder(g, i, d) {
    if (!isCards) { const a = g.links, j = i + d; if (j >= 0 && j < a.length) { [a[i], a[j]] = [a[j], a[i]]; redraw(); } return; }
    const arr = items(g);
    const it = arr[i];
    const before = d < 0 ? arr[i - 1] : arr[i + 2];
    await op({ op: "move", group: g.group, name: it.name, to: g.group, before: before ? before.name : undefined }, "Order saved.");
  }
  async function dropCard(f, to, at) {
    const it = items(f.g)[f.i];
    if (!it || (f.g === to && (at === f.i || at === f.i + 1))) return;
    const next = items(to)[at];
    await op({ op: "move", group: f.g.group, name: it.name, to: to.group, before: next ? next.name : undefined }, f.g === to ? "Order saved." : "Moved to " + to.group + ".");
  }
  async function quickIcon(g, it) {
    const pick = await pickIcon(it.icon);
    if (pick === it.icon) return;
    await op({ op: "edit", group: g.group, old: it.name, name: it.name, href: it.href, icon: pick, description: it.description, dot: !!it.siteMonitor }, "Icon saved.");
  }
  async function remove(g, it) {
    if (!isCards) { g.links.splice(g.links.indexOf(it), 1); redraw(); return; }
    if (it.hl) {
      if (!await confirmBox("Hide “" + it.name + "”?", "It is removed from the dashboard. Restore it any time with Add From HomeLab's List, or with Undo.", "Hide It", true)) return;
      return op({ op: "remove", group: g.group, name: it.name }, "Hidden.");
    }
    if (!await confirmBox("Remove “" + it.name + "”?", "It is removed from the dashboard. Undo restores it.", "Remove It", true)) return;
    await op({ op: "remove", group: g.group, name: it.name }, "Removed.");
  }
  function hlList() {
    const list = S.hlcards || [];
    if (!list.length) { toast("The list of HomeLab's cards is not on this machine yet. On the server run: sudo homelab-setup upgrade", true); return; }
    const picks = new Set();
    const err = h("div", { class: "err", role: "alert", style: { color: "var(--bad)", minHeight: "20px" } });
    const gsel = h("select", { "aria-label": "Put them in" }, h("option", { value: "" }, "Each in its usual group"), groups.map(x => h("option", { value: x.group }, x.group)));
    const names = [...new Set(list.map(c => c.group))];
    const rows = names.map(n => h("div", { class: "card", style: { margin: "8px 0" } }, h("h3", {}, n),
      list.filter(c => c.group === n).map(c => {
        const on = !!c.in;
        const box = h("input", { type: "checkbox", disabled: on, "aria-label": c.name + (on ? " (already on the dashboard)" : ""), onchange: ev => { ev.target.checked ? picks.add(c.id) : picks.delete(c.id); } });
        return h("label", { class: "item", style: { cursor: on ? "default" : "pointer" } }, box, iconEl(c.icon),
          h("div", { class: "txt" }, h("b", {}, c.name), h("span", {}, c.description || "")),
          on ? h("span", { class: "badge" }, "On the dashboard" + (c.in !== n ? " (in " + c.in + ")" : "")) : (c.extra ? h("span", { class: "badge" }, "Extra") : null));
      })));
    const d = h("dialog", {}, h("h2", {}, "Add From HomeLab's List"),
      h("p", { class: "muted" }, "Cards that HomeLab fills in with numbers. Select the ones to add. Cards already on the dashboard are greyed out. “Extra” cards show a single number."),
      h("div", { style: { maxHeight: "50vh", overflow: "auto" } }, rows),
      h("div", { class: "field" }, h("label", {}, "Put them in"), gsel), err,
      h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Cancel"), h("button", { class: "primary", onclick: async () => {
        err.textContent = "";
        if (!picks.size) { err.textContent = "Tick at least one card."; return; }
        try {
          await api("POST", "/api/card", { op: "add-list", ids: [...picks], group: gsel.value || undefined });
          d.close(); toast("Added."); await afterChange(true);
        } catch (e) { err.textContent = e.message; }
      } }, "Add the Ticked Cards")));
    d.addEventListener("close", () => d.remove());
    document.body.append(d);
    d.showModal();
  }
  async function hlRestore() {
    if (!await confirmBox("Put HomeLab's Cards Back?", "HomeLab's own cards return to their name, icon and group, and hidden cards show again. Cards you added are kept. Undo reverts this.", "Put Them Back", true)) return;
    try { await api("POST", "/api/hlcards/restore", {}); toast("Put back."); await afterChange(true); } catch (e) { fail(e); }
  }

  function editor(g, it) {
    const adding = !it;
    const v = it || { name: "", href: "", icon: "", description: "", abbr: "", siteMonitor: "" };
    const managed = isCards && it && it.managed;
    const name = h("input", { type: "text", value: v.name, maxlength: 60, "aria-label": "Name" });
    const href = h("input", { type: "url", value: v.href, placeholder: "https://…", disabled: managed, "aria-label": "Address" });
    const desc = h("input", { type: "text", value: v.description || "", maxlength: isCards ? 160 : 120, "aria-label": "Description" });
    const abbr = h("input", { type: "text", value: v.abbr || "", maxlength: 6, placeholder: "automatic", "aria-label": "Short label" });
    const dot = h("input", { type: "checkbox", id: "dot", checked: !!v.siteMonitor });
    const ic = iconField(v.icon, v.hl ? null : () => href.value);
    const names = groups.map(x => x.group);
    const gsel = h("select", { "aria-label": "Group" }, names.map(n => h("option", { value: n, selected: g && n === g.group }, n)), h("option", { value: "__new" }, "A new group…"));
    const gnew = h("input", { type: "text", placeholder: "Name of the new group", maxlength: 40, hidden: true, "aria-label": "New group name" });
    const tsel = h("select", { "aria-label": "Tab for the new group", hidden: true }, tabsList.map(n => h("option", { value: n, selected: n === (isCards ? "Home" : "Links") }, "On the tab: " + n)));
    gsel.addEventListener("change", () => { const nw = gsel.value === "__new"; gnew.hidden = !nw; tsel.hidden = !nw; if (nw) gnew.focus(); });
    if (!names.length) { gsel.value = "__new"; gnew.hidden = false; tsel.hidden = false; }
    // The key or password a card's widget uses. The panel only says whether one is saved, never what it is, so the box starts empty and an empty box keeps the saved one.
    const keyBoxes = {};
    const keysEl = isCards && it && !v.hl && Array.isArray(it.keys) && it.keys.length ? h("div", {}, it.keys.map(k => {
      const box = h("input", { type: "password", autocomplete: "new-password", spellcheck: "false", maxlength: 400, "aria-label": k.label,
        placeholder: k.set ? "Saved. Type a new one to replace it." : "Not set yet. Paste it here." });
      keyBoxes[k.field] = box;
      const showId = "show-" + k.field;
      const show = h("input", { type: "checkbox", id: showId, onchange: ev => { box.type = ev.target.checked ? "text" : "password"; } });
      return h("div", { class: "field" }, h("label", {}, k.label), box,
        h("label", { for: showId, class: "row" }, show, "Show what I type"),
        h("div", { class: "hint" }, (k.set ? (k.field === "password" ? "A password is saved. " : "An API key is saved. ") : (k.field === "password" ? "No password is saved yet. " : "No API key is saved yet. "))
          + "The card uses it to read its live numbers. It is never shown again after you save. Leave the box empty to keep the one that is saved."));
    })) : null;
    const err = h("div", { class: "err", role: "alert", style: { color: "var(--bad)", minHeight: "20px" } });
    const d = h("dialog", {}, h("h2", {}, adding ? "Add a " + word : "Change “" + v.name + "”"),
      h("div", { class: "field" }, h("label", {}, "Name"), name),
      v.hl ? h("p", { class: "muted small" }, "HomeLab fills in the numbers of this card automatically, so only its name, icon, color, text and group can be changed here.") :
        h("div", { class: "field" }, h("label", {}, "Web address"), href, managed ? h("div", { class: "hint" }, "HomeLab keeps this address up to date (the Tailscale name and ports), so it cannot be changed here.") : null),
      keysEl,
      ic.el,
      h("div", { class: "field" }, h("label", {}, "Short text"), desc, h("div", { class: "hint" }, isCards ? "Shown under the name." : "Optional.")),
      isCards ? (managed ? null : h("div", { class: "field" }, h("label", { for: "dot", class: "row" }, dot, "Show a green or red dot to indicate whether it is running"))) : h("div", { class: "field" }, h("label", {}, "Short label"), abbr, h("div", { class: "hint" }, "Up to 6 letters, shown when there is no icon.")),
      h("div", { class: "field" }, h("label", {}, adding ? "Put it in" : "Group"), gsel, gnew, tsel),
      isCards ? null : h("p", { class: "muted small" }, "Nothing is saved until you press Save at the top."),
      err,
      h("div", { class: "actions" }, h("button", { onclick: () => d.close() }, "Cancel"), h("button", { class: "primary", onclick: async () => {
        err.textContent = "";
        const target = gsel.value === "__new" ? gnew.value.trim() : gsel.value;
        if (!isCards) {
          const bad = draftLink(g, it, { name: name.value.trim(), href: href.value.trim(), icon: ic.input.value.trim(), description: desc.value.trim(), abbr: abbr.value.trim() }, target, tsel.value);
          if (bad) { err.textContent = bad; return; }
          d.close(); redraw(); return;
        }
        const body = { name: name.value.trim(), href: href.value.trim(), icon: ic.input.value.trim(), description: desc.value.trim(), dot: dot.checked, abbr: abbr.value.trim() };
        const secrets = {};
        for (const f of Object.keys(keyBoxes)) if (keyBoxes[f].value.trim()) secrets[f] = keyBoxes[f].value.trim();
        const newKey = Object.keys(secrets).length > 0;
        if (newKey) body.secrets = secrets;
        try {
          if (adding) { await api("POST", path, Object.assign(body, { op: "add", group: target, tab: tsel.value })); }
          else {
            await api("POST", path, Object.assign(body, { op: "edit", group: g.group, old: v.name }));
            if (target !== g.group) await api("POST", path, { op: "move", group: g.group, name: body.name, to: target, tab: tsel.value });
          }
          d.close(); toast(adding ? "Added." : (newKey ? "Saved. The card picks up the change the next time it refreshes." : "Saved.")); await afterChange(true);
        } catch (e) { err.textContent = e.message; }
      } }, adding ? "Add" : "Save")));
    d.addEventListener("close", () => d.remove());
    document.body.append(d);
    d.showModal();
    name.focus();
  }

  async function groupMenu(g) {
    const n = (await askText("Rename the Group", "New name for the group “" + g.group + "”", g.group)) || "";
    if (!n || n === g.group) return;
    if (!isCards) {
      if (!NAME_OK.test(n)) return toast("The group name has characters that are not allowed.", true);
      if (groups.some(x => x.group === n)) return toast("There is already a group called “" + n + "”.", true);
      g.group = n; redraw(); return;
    }
    try {
      await api("POST", isCards ? "/api/group" : "/api/link", isCards ? { op: "rename", group: g.group, to: n } : { op: "group-rename", group: g.group, to: n });
      toast("Renamed."); await afterChange(true);
    } catch (e) { fail(e); }
  }
  async function groupRemove(g) {
    if (!isCards) {
      if (!await confirmBox("Remove the Whole Group “" + g.group + "”?", "This removes the group and its " + g.links.length + " link" + (g.links.length === 1 ? "" : "s") + " from the list. The dashboard changes when you press Save.", "Remove the Group", true)) return;
      groups.splice(groups.indexOf(g), 1); redraw(); return;
    }
    if (!await confirmBox("Remove the Whole Group “" + g.group + "”?", "This removes the group and its " + items(g).length + " " + word + (items(g).length === 1 ? "" : "s") + ". Undo can bring them back.", "Remove the Group", true)) return;
    try {
      await api("POST", isCards ? "/api/group" : "/api/link", isCards ? { op: "remove", group: g.group } : { op: "group-remove", group: g.group });
      toast("Removed."); await afterChange(true);
    } catch (e) { fail(e); }
  }

  // Dragging a link: where it comes from, and the group and position it is dropped on.
  let dragFrom = null, listEl = null, barEl = null;
  function dropAt(to, at) {
    const f = dragFrom;
    dragFrom = null;
    if (!f) return;
    if (isCards) { dropCard(f, to, at); return; }
    const it = f.g.links.splice(f.i, 1)[0];
    if (f.g === to && f.i < at) at -= 1;
    to.links.splice(Math.max(0, Math.min(at, to.links.length)), 0, it);
    redraw();
  }
  function itemRow(g, it, i) {
    const row = h("div", { class: "item" });
    const movable = !(isCards && it.locked);
    if (movable) {
      const after = ev => { const r = row.getBoundingClientRect(); return ev.clientY > r.top + r.height / 2; };
      const clear = () => row.classList.remove("over-t", "over-b");
      row.draggable = true;
      row.addEventListener("dragstart", ev => { dragFrom = { g, i }; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", it.name); setTimeout(() => row.classList.add("drag"), 0); });
      row.addEventListener("dragend", () => { dragFrom = null; row.classList.remove("drag"); clear(); });
      row.addEventListener("dragover", ev => { if (!dragFrom) return; ev.preventDefault(); ev.stopPropagation(); const b = after(ev); row.classList.toggle("over-b", b); row.classList.toggle("over-t", !b); });
      row.addEventListener("dragleave", clear);
      row.addEventListener("drop", ev => { if (!dragFrom) return; ev.preventDefault(); ev.stopPropagation(); const b = after(ev); clear(); dropAt(g, i + (b ? 1 : 0)); });
    }
    const grip = movable ? h("span", { class: "handle", tabindex: "0", role: "button", title: "Drag to move", "aria-label": "Move " + it.name + ". Drag it, or press the up or down arrow key.",
      onkeydown: ev => { if (ev.key === "ArrowUp" && i > 0) { ev.preventDefault(); reorder(g, i, -1); } else if (ev.key === "ArrowDown" && i < items(g).length - 1) { ev.preventDefault(); reorder(g, i, 1); } } }, "⠿")
      : h("span", { class: "handle off", "aria-hidden": "true" }, "⠿");
    add(row, grip, iconEl(it.icon),
      h("div", { class: "txt" }, h("b", {}, it.name), h("span", {}, [it.description, it.href].filter(Boolean).join("  ·  ") || "No address")),
      isCards && !it.locked ? h("button", { class: "small", onclick: () => quickIcon(g, it) }, "Icon…") : null,
      h("button", { class: "small", onclick: () => editor(g, it) }, "Change"),
      isCards && it.fixed ? null : h("button", { class: "small danger", onclick: () => remove(g, it) }, it.hl ? "Hide" : "Remove"));
    return row;
  }
  function groupCards() {
    if (!groups.length) return [h("p", { class: "muted" }, "There is nothing here yet.")];
    return groups.map(g => {
      const box = h("div", { class: "card group-card" },
        h("header", {}, h("h2", {}, g.group), h("span", { class: "badge" }, items(g).length + (items(g).length === 1 ? " " + word : " " + word + "s")),
          isCards && g.automatic ? h("span", { class: "badge", title: "HomeLab fills in the numbers of these cards" }, "Filled in by HomeLab") : null,
          isCards && g.automatic ? null : [h("button", { class: "small", onclick: () => groupMenu(g) }, "Rename"), h("button", { class: "small danger", onclick: () => groupRemove(g) }, "Remove Group")]),
        items(g).map((it, i) => itemRow(g, it, i)),
        !isCards && !items(g).length ? h("p", { class: "muted small" }, "Empty. Drag a link here or add one. A group with no links is not kept when you save.") : null,
        h("div", { style: { marginTop: "10px" } }, h("button", { class: "small", onclick: () => editor(g, null) }, "+ Add a " + (word === "card" ? "Card" : "Link") + " here")));
      box.addEventListener("dragover", ev => { if (!dragFrom) return; ev.preventDefault(); box.classList.add("over"); });
      box.addEventListener("dragleave", ev => { if (!box.contains(ev.relatedTarget)) box.classList.remove("over"); });
      box.addEventListener("drop", ev => { if (!dragFrom) return; ev.preventDefault(); box.classList.remove("over"); dropAt(g, items(g).length); });
      return box;
    });
  }
  function redraw() { const y = window.scrollY; put(listEl, groupCards()); window.scrollTo(0, y); drawLinkBar(barEl); }
  listEl = h("div", {}, groupCards());
  barEl = isCards ? null : h("div", { class: "stickytop linkbar" }, h("div", { class: "hactions" }));
  drawLinkBar(barEl);

  return h("div", {},
    barEl,
    h("div", { class: "card" }, cardHead(isCards ? "Cards on the Dashboard" : "Links (Bookmarks)", isCards ? "now" : "save"),
      h("p", { class: "muted" }, isCards ? "The cards of the Home tab. Add cards for any web page, change a name or text, or remove cards. Drag a card by its handle to change the order, or drop it on another group to move it."
        : "The bookmarks of the Links tab, in groups. Add your own sites with icons. Drag a link by its handle to change the order, or drop it on another group to move it. Nothing changes on the dashboard until you press Save."),
      h("div", { class: "row" }, h("button", { class: "primary", onclick: () => editor(groups[0] || null, null) }, "+ Add a " + (word === "card" ? "Card" : "Link")),
        isCards ? [h("button", { onclick: hlList }, "Add From HomeLab's List…"), h("button", { onclick: hlRestore, title: "Restore the cards that HomeLab fills in to their defaults" }, "Put HomeLab's Cards Back…")] : null),
      isCards ? h("p", { class: "muted small" }, "The groups marked “Filled in by HomeLab” hold the numbers and the calendar. Their cards can be renamed, given another icon or color, moved, reordered, hidden and restored like any other card.") : null),
    listEl);
}

// Edit mode on the dashboard talks to the panel through a hidden copy of this page (?only=edit). Only the page that framed it can ask, and every call still needs the panel login.
function dashboardOrigin() {
  try { if (location.ancestorOrigins && location.ancestorOrigins.length) return location.ancestorOrigins[0]; } catch (e) {  }
  try { return new URL(document.referrer).origin; } catch (e) { return ""; }
}
// The card dialogs of Edit mode send only these fields to the panel, which checks them again.
const EDIT_CARD_OPS = ["add", "edit", "remove", "add-list"];
const EDIT_CARD_FIELDS = ["op", "group", "old", "name", "href", "icon", "description", "dot", "tab", "ids"];
// The link windows send only these actions and fields, which the panel checks again.
const EDIT_LINK_OPS = ["add", "edit", "remove", "group-rename", "group-remove", "save"];
const EDIT_LINK_FIELDS = ["op", "group", "old", "name", "href", "icon", "abbr", "description", "to", "tab", "version", "groups"];
const EDIT_OPS = {
  state: async () => {
    S = await api("GET", "/api/state");
    return {
      services: S.services.map(g => ({ group: g.group, locked: !!g.locked, automatic: !!g.automatic,
        cards: g.cards.map(c => ({ name: c.name, id: c.id || "", href: c.href || "", icon: c.icon || "", description: c.description || "", dot: !!c.siteMonitor,
          managed: !!c.managed, hl: !!c.hl, locked: !!c.locked, fixed: !!c.fixed })) })),
      hlcards: (S.hlcards || []).map(c => ({ id: c.id, name: c.name, group: c.group, icon: c.icon || "", description: c.description || "", extra: !!c.extra, in: c.in || "" })),
      links: (S.links || []).map(g => ({ group: g.group, links: g.links.map(l => ({ name: l.name, href: l.href || "", icon: l.icon || "", abbr: l.abbr || "", description: l.description || "" })) })),
      linksVersion: S.linksVersion || "",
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
  arrange: async d => {
    await api("POST", "/api/arrange", { tab: d.tab, groups: d.groups, sizes: d.sizes });
    S = await api("GET", "/api/state");
    return { undo: S.undo || "" };
  }
};
window.addEventListener("message", async e => {
  const home = dashboardOrigin(), d = e.data;
  if (ONLY !== "edit" || !framed || !home || e.source !== window.parent || e.origin !== home) return;
  if (!d || d.hle !== 1 || typeof d.id !== "number" || !Object.prototype.hasOwnProperty.call(EDIT_OPS, d.op)) return;
  let out;
  try { out = Object.assign({ ok: true }, await EDIT_OPS[d.op](d)); }
  catch (err) { out = { ok: false, login: /log in/i.test(err.message || ""), error: err.message || "Something went wrong." }; }
  window.parent.postMessage(Object.assign({ hlp: 1, type: "edit-reply", id: d.id }, out), home);
});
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
// The draft of the Links screen. It is the saved list plus the changes made since, and only Save sends it (all at once).
const NAME_OK = /^[^"'\\{};<>/*:#\[\]|`]+$/;
function startLinks() {
  linkW = S.links.map(g => ({ group: g.group, was: g.group, links: g.links.map(l => Object.assign({}, l, { was: l.name })) }));
  linkBase = JSON.stringify(linkPayload());
}
function linkPayload() {
  return (linkW || []).filter(g => g.links.length).map(g => ({ name: g.group, was: g.was || "", tab: g.tab || "",
    links: g.links.map(l => ({ name: l.name, was: l.was || "", href: l.href || "", icon: l.icon || "", description: l.description || "", abbr: l.abbr || "" })) }));
}
function linkDirty() { return linkW !== null && JSON.stringify(linkPayload()) !== linkBase; }
// Puts the values of the Add or Change window into the draft. Returns a sentence when something is wrong, and changes nothing then.
function draftLink(g, it, v, target, tab) {
  if (!v.name) return "The name cannot be empty.";
  if (!NAME_OK.test(v.name)) return "The name has characters that are not allowed.";
  if (linkW.some(x => x.links.some(l => l !== it && l.name === v.name))) return "There is already a link called “" + v.name + "”. Choose another name.";
  if (!/^https?:\/\/[^\s"'<>]+$/.test(v.href)) return v.href ? "The address must start with http:// or https:// and have no spaces." : "The address cannot be empty.";
  if (!target) return "Choose a group, or give the new group a name.";
  if (!NAME_OK.test(target)) return "The group name has characters that are not allowed.";
  let to = linkW.find(x => x.group === target);
  if (!to) { to = { group: target, was: "", tab: tab || "Links", links: [] }; linkW.push(to); }
  if (it) { Object.assign(it, v); if (to !== g) { g.links.splice(g.links.indexOf(it), 1); to.links.push(it); } }
  else to.links.push(Object.assign({ was: "" }, v));
  return "";
}
async function saveLinks() {
  try { await api("POST", "/api/link", { op: "save", version: S.linksVersion, groups: linkPayload() }); toast("Saved."); await afterChange(true); } catch (e) { fail(e); }
}
// The Save bar of the Edit Links box on the dashboard. It stays in view while the list scrolls.
function drawLinkBar(own) {
  if (!own) return;
  const dirty = linkDirty();
  const back = () => { linkW = null; render(); };
  put(own.firstChild,
    h("div", { class: "state" + (dirty ? " dirty" : ""), title: dirty ? "There are unsaved changes." : "Everything shown is saved." }, dirty ? "Unsaved Changes" : "Saved"),
    h("button", { disabled: !dirty, onclick: back }, "Discard Changes"),
    h("button", { class: "primary", disabled: !dirty, onclick: saveLinks }, "Save"));
}
window.addEventListener("beforeunload", ev => { if (linkDirty()) { ev.preventDefault(); ev.returnValue = ""; } });

async function start() {
  let s;
  try { s = await api("GET", "/api/session"); } catch (e) { root.replaceChildren(h("p", { class: "loading" }, e.message)); return; }
  if (!s.loggedIn) return showLogin(s.passwordSet);
  try { S = await api("GET", "/api/state"); } catch (e) { return; }
  if (ONLY === "edit") { put(root, h("p", { class: "loading" }, "Ready.")); send({ type: "edit-ready" }); return; }
  render();
}
start();
