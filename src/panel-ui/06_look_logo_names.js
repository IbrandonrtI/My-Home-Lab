function rgb(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
let pvTimer = null, pvSeq = 0;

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
function lookChanged() { lookPreview(); }
function startLook() { return clone(S.look.values); }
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

