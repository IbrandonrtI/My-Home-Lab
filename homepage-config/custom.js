/* >>> homelab groups >>> */
(function () {
  var queued = false;
  function slug(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function label() {
    queued = false;
    var groups = document.querySelectorAll(".bookmark-group, .services-group");
    for (var i = 0; i < groups.length; i++) {
      var h = groups[i].querySelector(".bookmark-group-name, .service-group-name");
      var s = h ? slug(h.textContent.replace(/\s*\u00b7\s*\d+$/, "")) : "";
      if (s && groups[i].getAttribute("data-group") !== s) groups[i].setAttribute("data-group", s);
    }
    var marks = document.querySelectorAll(".bookmark > a");
    for (var j = 0; j < marks.length; j++) {
      var n = marks[j].querySelector(".bookmark-name");
      var t = n ? slug(n.textContent) : "";
      if (t && marks[j].getAttribute("data-bm") !== t) marks[j].setAttribute("data-bm", t);
    }
  }
  function soon() { if (!queued) { queued = true; window.requestAnimationFrame(label); } }
  soon();
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
})();
/* <<< homelab groups <<< */

/* >>> homelab player >>> */
(function () {
  var box = null, frame = null, src = "", queued = false;
  var style = document.createElement("style");
  style.textContent = "#hl-player-box{position:absolute;z-index:5;overflow:hidden;border-radius:10px;transition:opacity 0.3s ease;}" +
    "#hl-player-box[data-hl-wait]{opacity:0;}" +
    "#hl-player-box.hl-away{left:-10000px !important;pointer-events:none;}" +
    "#hl-player{display:block;width:calc(100% + 32px);height:100%;border:0;}";
  document.head.appendChild(style);

  function cardFrame() { return document.querySelector("#navidrome-card iframe"); }
  function real(u) { return !!u && u.indexOf("about:") !== 0; }

  function address(cf) {
    var u = cf.getAttribute("src") || "";
    if (!real(u)) return src;
    if (location.protocol === "https:" && u.indexOf("http:") === 0) {
      var a = document.querySelector('#navidrome-card a[href^="https:"]');
      if (a) { try { return new URL(a.href).origin; } catch (e) {  } }
    }
    return u;
  }

  function make(u) {
    box = document.createElement("div");
    box.id = "hl-player-box";
    box.className = "hl-away";
    frame = document.createElement("iframe");
    frame.id = "hl-player";
    frame.setAttribute("allow", "autoplay; fullscreen");
    frame.src = u;
    /* The player stays invisible while Navidrome starts up, so its sign-in screen does not flash before the saved sign-in is used. */
    box.setAttribute("data-hl-wait", "");
    var reveal = function () { box.removeAttribute("data-hl-wait"); };
    frame.addEventListener("load", function () { window.setTimeout(reveal, 900); });
    window.setTimeout(reveal, 3500);
    box.appendChild(frame);
    document.body.appendChild(box);
  }

  function scroller(el) {
    for (var e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      var o = window.getComputedStyle(e).overflowY;
      if (o === "auto" || o === "scroll" || e.hasAttribute("data-hl-locked")) return e;
    }
    return null;
  }

  function place() {
    queued = false;
    var cf = cardFrame(), host = null, sc = null;
    if (cf) {
      var u = address(cf);
      if (u) {
        if (!box) make(u); else if (u !== src) frame.src = u;
        src = u;
      }
      if (real(cf.getAttribute("src"))) cf.setAttribute("src", "about:blank");
      if (cf.parentElement && !cf.closest(".hl-folded") && !document.documentElement.classList.contains("hl-sliding")) { host = cf.parentElement.getBoundingClientRect(); sc = scroller(cf.parentElement); }
    }
    if (!box) return;
    if (host && host.width > 0 && host.height > 0) {
      var home = sc || document.body;
      if (box.parentNode !== home) {
        if (sc && window.getComputedStyle(sc).position === "static") sc.style.position = "relative";
        home.appendChild(box);
      }
      box.className = "";
      box.style.left = "0px";
      box.style.top = "0px";
      var o = box.getBoundingClientRect();
      var z = parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1;
      box.style.cssText = "left:" + ((host.left - o.left) / z) + "px;top:" + ((host.top - o.top) / z) + "px;width:" + (host.width / z) + "px;height:" + (host.height / z) + "px;";
    } else if (box.className !== "hl-away") {
      box.className = "hl-away";
    }
  }

  function soon() { if (!queued) { queued = true; window.requestAnimationFrame(place); } }
  soon();
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("resize", soon);
  window.setInterval(soon, 500);
})();
/* <<< homelab player <<< */

/* >>> homelab extras >>> */
(function () {
  var root = document.documentElement, queued = false;
  function store(key, value) { try { if (value === undefined) return window.localStorage.getItem(key); window.localStorage.setItem(key, value); } catch (e) {  } return null; }
  function all(sel, from) { return Array.prototype.slice.call((from || document).querySelectorAll(sel)); }

  function health() {
    all(".service.hl-down").forEach(function (li) { li.classList.remove("hl-down"); });
    all(".service .site-monitor-status > div").forEach(function (d) {
      var li = d.closest(".service");
      if (li && /rose|red/.test(d.className)) li.classList.add("hl-down");
    });
  }

  function moving() {
    var until = Date.now() + 450;
    root.classList.add("hl-sliding");
    (function follow() {
      window.dispatchEvent(new Event("resize"));
      if (Date.now() < until) window.requestAnimationFrame(follow);
      else { root.classList.remove("hl-sliding"); window.dispatchEvent(new Event("resize")); }
    })();
  }

  function shrinkButton() {
    /* The player starts as a slim bar. It is opened with the arrow or by pressing the bar, and the choice is remembered in this browser. The music keeps playing while it is closed. */
    root.classList.toggle("hl-player-min", store("hl-player-shrunk") !== "0");
    var title = document.querySelector("#navidrome-card .service-title");
    if (!title || title.querySelector(".hl-shrink")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "hl-shrink";
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var on = !root.classList.contains("hl-player-min");
      store("hl-player-shrunk", on ? "1" : "0");
      moving();
      root.classList.toggle("hl-player-min", on);
      label(b);
    });
    label(b);
    title.appendChild(b);
    title.addEventListener("click", function (ev) { if (root.classList.contains("hl-player-min") && !ev.target.closest("a, button")) b.click(); });
  }
  function label(b) {
    var min = root.classList.contains("hl-player-min");
    b.setAttribute("aria-label", min ? "Show the player" : "Shrink the player");
    b.setAttribute("title", min ? "Show the player" : "Shrink the player");
    b.setAttribute("aria-expanded", min ? "false" : "true");
  }

  function folded() { try { return JSON.parse(store("hl-folded") || "[]"); } catch (e) { return []; } }
  function opened() { try { return JSON.parse(store("hl-opened") || "[]"); } catch (e) { return []; } }
  var PANEL_GROUPS = ["Customize", "Terminal"];
  var FOLDED_AT_FIRST = ["Terminal"];
  function isFolded(name) { return folded().indexOf(name) >= 0 || (FOLDED_AT_FIRST.indexOf(name) >= 0 && opened().indexOf(name) < 0); }
  function slide(g, fold) {
    var panel = g.querySelector(":scope > div"), still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!panel || still) { g.classList.toggle("hl-folded", fold); window.dispatchEvent(new Event("resize")); return; }
    if (g.querySelector("#navidrome-card")) moving();
    else { var until = Date.now() + 450; (function follow() { window.dispatchEvent(new Event("resize")); if (Date.now() < until) window.requestAnimationFrame(follow); })(); }
    function done() { panel.style.maxHeight = ""; panel.removeEventListener("transitionend", ended); }
    function ended(ev) { if (ev.target === panel && ev.propertyName === "max-height") done(); }
    panel.addEventListener("transitionend", ended);
    window.setTimeout(done, 600);
    if (fold) {
      panel.style.maxHeight = panel.scrollHeight + "px";
      void panel.offsetHeight;
      g.classList.add("hl-folded");
    } else {
      panel.style.maxHeight = "0px";
      g.classList.remove("hl-folded");
      void panel.offsetHeight;
      panel.style.maxHeight = panel.scrollHeight + "px";
    }
  }
  var FRAMES = {
    "Customize": { key: "hl-h-customize", css: "--hl-h-customize", min: 400, max: 1600, vh: 0.88, top: 1200, label: "Customize Height", sel: "#customize-card iframe" },
    "Terminal": { key: "hl-h-terminal", css: "--hl-h-terminal", min: 240, max: 1400, vh: 0.7, top: 720, label: "Terminal Height", sel: "#terminal-card iframe" },
    "Player": { key: "hl-player-h", css: "--lk-player-h", min: 240, max: 1000, vh: 0.54, top: 680, label: "Player Height", sel: "#navidrome-card iframe" }
  };
  function frameHeights() {
    var w = document.getElementById("inner_wrapper");
    if (!w) return;
    Object.keys(FRAMES).forEach(function (n) {
      var f = FRAMES[n], v = parseInt(store(f.key) || "", 10);
      if (v >= f.min && v <= f.max) { if (w.style.getPropertyValue(f.css) !== v + "px") w.style.setProperty(f.css, v + "px"); }
      else if (w.style.getPropertyValue(f.css)) w.style.removeProperty(f.css);
    });
  }
  function groupHeight(g, name) {
    var f = FRAMES[name];
    if (!f || g.querySelector(":scope > .hl-gheight")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "hl-height hl-gheight";
    b.setAttribute("aria-label", "Change the height of " + (name === "Player" ? "the player" : name));
    b.setAttribute("title", "Change the height");
    b.setAttribute("aria-expanded", "false");
    var pop = document.createElement("aside");
    pop.className = "hl-height-pop";
    pop.hidden = true;
    var lab = document.createElement("label");
    lab.textContent = f.label;
    var val = document.createElement("span");
    var rng = document.createElement("input");
    rng.type = "range"; rng.min = String(f.min); rng.max = String(f.max); rng.step = "20";
    rng.setAttribute("aria-label", f.label);
    var back = document.createElement("button");
    back.type = "button";
    back.textContent = "Default";
    function current() {
      var v = parseInt(store(f.key) || "", 10);
      if (v >= f.min && v <= f.max) return v;
      var fr = document.querySelector(f.sel);
      if (fr && fr.offsetHeight > 100) return Math.min(f.max, Math.max(f.min, Math.round(fr.offsetHeight)));
      return Math.min(f.max, Math.max(f.min, Math.round(Math.min(window.innerHeight / (parseFloat(getComputedStyle(document.documentElement).zoom) || 1) * f.vh, f.top))));
    }
    function show() { var v = current(); rng.value = String(v); val.textContent = v + " px"; }
    function changed() { frameHeights(); show(); window.dispatchEvent(new Event("resize")); }
    rng.addEventListener("input", function () { store(f.key, rng.value); changed(); });
    back.addEventListener("click", function () { store(f.key, ""); changed(); });
    ["click", "mousedown", "pointerdown", "touchstart"].forEach(function (t) { pop.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    function close() { pop.hidden = true; b.setAttribute("aria-expanded", "false"); }
    b.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      pop.hidden = !pop.hidden;
      b.setAttribute("aria-expanded", pop.hidden ? "false" : "true");
      if (!pop.hidden) show();
    });
    document.addEventListener("click", function (ev) { if (!pop.hidden && !pop.contains(ev.target) && ev.target !== b) close(); });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !pop.hidden) { close(); b.focus(); } });
    pop.appendChild(lab); pop.appendChild(rng); pop.appendChild(val); pop.appendChild(back);
    g.appendChild(b);
    g.appendChild(pop);
  }

  var LOCKED = "#hl-player-box, #hl-jf-frame iframe, #customize-card iframe, #terminal-card iframe", held = null;
  function scrolling(el) {
    for (var e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      if (e.hasAttribute("data-hl-locked")) return e;
      var o = window.getComputedStyle(e).overflowY;
      if (o === "auto" || o === "scroll") return e;
    }
    return null;
  }
  function lock(el) {
    if (held) return;
    var box = scrolling(el), t = box || root;
    var bar = box ? box.offsetWidth - box.clientWidth - (parseFloat(window.getComputedStyle(box).borderLeftWidth) || 0) - (parseFloat(window.getComputedStyle(box).borderRightWidth) || 0)
                  : window.innerWidth - root.clientWidth;
    held = { el: t, overflow: t.style.overflowY, gutter: t.style.scrollbarGutter };
    t.setAttribute("data-hl-locked", "");
    if (bar > 0) t.style.scrollbarGutter = "stable";
    t.style.overflowY = "hidden";
    root.classList.add("hl-lock");
  }
  function unlock() {
    if (!held) return;
    held.el.style.overflowY = held.overflow;
    held.el.style.scrollbarGutter = held.gutter;
    held.el.removeAttribute("data-hl-locked");
    held = null;
    root.classList.remove("hl-lock");
  }
  var hovered = null;
  /* While the pointer is over one of these frames the page itself stays still, so reaching the top or bottom of the frame never moves the dashboard. */
  function sync() {
    if (hovered && hovered.getClientRects().length) lock(hovered); else unlock();
  }
  if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
    /* A frame keeps the keyboard focus only while the pointer is over it, so the page takes keys and the wheel again when the pointer moves to another part of the page. The frames of the Customize tab are left alone: the control panel holds a sign-in form, and the browser draws its list of saved passwords as a window of its own; moving the pointer onto that list made the page blur the frame, and the list closed at once (run 33, Brave on Windows). The terminal keeps what is typed in it the same way. */
    var KEEP_FOCUS = "#customize-card iframe, #terminal-card iframe";
    function leave(was) {
      if (was && document.activeElement === was && !(was.matches && was.matches(KEEP_FOCUS))) { try { was.blur(); } catch (e) {  } }
    }
    document.addEventListener("mouseover", function (ev) {
      var over = ev.target && ev.target.closest ? ev.target.closest(LOCKED) : null, now = over ? (over.tagName === "IFRAME" ? over : over.querySelector("iframe")) : null, was = hovered;
      hovered = now;
      if (was && was !== now) leave(was);
      sync();
    });
    /* The pointer left the page: onto another window, or onto a list the browser draws over it (saved passwords, a select). No frame is blurred then, or that list would close. */
    root.addEventListener("mouseleave", function () { hovered = null; sync(); });
    window.addEventListener("blur", function () { window.setTimeout(sync, 0); });
    window.addEventListener("focus", function () { window.setTimeout(sync, 0); });
    document.addEventListener("mousedown", function () { window.setTimeout(sync, 0); }, true);
    window.setInterval(sync, 1000);
  }

  function groups() {
    all(".services-group, .bookmark-group").forEach(function (g) {
      var h = g.querySelector(".service-group-name, .bookmark-group-name");
      if (!h) return;
      var name = h.textContent.replace(/\s*·\s*\d+$/, "").trim(), n = g.querySelectorAll("li.service, li.bookmark").length;
      if (PANEL_GROUPS.indexOf(name) >= 0) h.removeAttribute("data-count");
      else if (n && h.getAttribute("data-count") !== String(n)) h.setAttribute("data-count", String(n));
      g.classList.toggle("hl-folded", isFolded(name));
      if (g.getAttribute("data-hl-group") !== name) g.setAttribute("data-hl-group", name);
      groupHeight(g, g.querySelector("#navidrome-card") ? "Player" : name);
      var head = h.closest("button");
      if (head && !head.hasAttribute("data-hl-fold")) {
        // The name is a closed button on this dashboard. Pressing it folds or opens the group like the arrow does, and the page's own handler is kept out of it.
        head.setAttribute("data-hl-fold", "1");
        head.disabled = false;
        head.addEventListener("click", function (e) {
          e.stopPropagation();
          e.preventDefault();
          if (e.target.closest && e.target.closest(".hl-ggrip, .hl-gedit")) return;
          var arrow = g.querySelector(":scope > .hl-gfold");
          if (arrow) arrow.click();
        }, true);
      }
      if (g.querySelector(":scope > .hl-gfold")) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hl-gfold";
      b.setAttribute("aria-label", "Fold or open " + name);
      b.addEventListener("click", function () {
        var fold = !isFolded(name), cur = folded().filter(function (x) { return x !== name; }), op = opened().filter(function (x) { return x !== name; });
        if (fold) { if (FOLDED_AT_FIRST.indexOf(name) < 0) cur.push(name); } else if (FOLDED_AT_FIRST.indexOf(name) >= 0) op.push(name);
        store("hl-folded", JSON.stringify(cur));
        store("hl-opened", JSON.stringify(op));
        b.setAttribute("aria-expanded", fold ? "false" : "true");
        slide(g, fold);
      });
      b.setAttribute("aria-expanded", isFolded(name) ? "false" : "true");
      g.appendChild(b);
    });
  }

  function sharp() {
    var w = document.getElementById("inner_wrapper");
    if (!w) return;
    var f = window.getComputedStyle(w).getPropertyValue("backdrop-filter") || "";
    var m = /blur\(\s*([0-9.]+)/.exec(f);
    root.classList.toggle("hl-sharp", !m || parseFloat(m[1]) === 0);
  }
  window.addEventListener("hl-look-changed", sharp);

  function playerHeight() {
    var w = document.getElementById("inner_wrapper"), v = parseInt(store("hl-player-h") || "", 10);
    if (!w) return;
    if (v >= 240 && v <= 1000) { if (w.style.getPropertyValue("--lk-player-h") !== v + "px") w.style.setProperty("--lk-player-h", v + "px"); }
    else if (w.style.getPropertyValue("--lk-player-h")) w.style.removeProperty("--lk-player-h");
  }
  var namesPreview = null, textWas = new WeakMap(), textSet = new WeakMap(), renamed = false;
  function cssText(name) {
    var w = document.getElementById("inner_wrapper");
    var v = w ? (window.getComputedStyle(w).getPropertyValue(name) || "").trim() : "";
    return v.length >= 2 && v.charAt(0) === '"' && v.charAt(v.length - 1) === '"' ? v.slice(1, -1) : "";
  }
  function theNames() {
    if (namesPreview) return namesPreview;
    var w = document.getElementById("inner_wrapper");
    return { main: cssText("--hl-name-main"), backup: cssText("--hl-name-backup"), src: cssText("--hl-logo-src"), link: cssText("--hl-logo-link"),
             size: w ? parseFloat(window.getComputedStyle(w).getPropertyValue("--hl-logo-size")) || 48 : 48 };
  }
  function nameOf(text, N) {
    var t = text;
    t = t.replace(/^(\s*)connect (main|backup) drive(\s*)$/i, function (all, a, k, z) { var n = N[k.toLowerCase()]; return n ? a + "Connect " + n + " Drive" + z : all; });
    t = t.replace(/\bmain pool\b/gi, function (all) { return N.main || all; });
    t = t.replace(/\bbackup pool\b/gi, function (all) { return N.backup || all; });
    return t;
  }
  var NAMED = /main pool|backup pool|connect (main|backup) drive/i;
  function rename() {
    var N = theNames(), w = document.getElementById("inner_wrapper");
    if (!w || !(N.main || N.backup || renamed)) return;
    var walk = document.createTreeWalker(w, NodeFilter.SHOW_TEXT, null), n;
    while ((n = walk.nextNode())) {
      var cur = n.nodeValue, mine = textWas.has(n);
      if (!mine && !NAMED.test(cur)) continue;
      var orig = mine && textSet.get(n) === cur ? textWas.get(n) : cur;
      var next = nameOf(orig, N);
      if (next !== orig) {
        textWas.set(n, orig); textSet.set(n, next); renamed = true;
        if (cur !== next) n.nodeValue = next;
      } else if (mine) {
        if (cur !== orig && textSet.get(n) === cur) n.nodeValue = orig;
        textWas.delete(n); textSet.delete(n);
      }
    }
  }
  var logoShown = "";
  function logo() {
    var N = theNames(), wrap = document.getElementById("widgets-wrap"), el = document.getElementById("hl-logo");
    var tile = wrap;
    var ok = N.src && /^(https?:\/\/[^\s"'()\\<>]+|data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/]+={0,2})$/.test(N.src);
    var link = N.link && /^https?:\/\/[^\s"'()\\<>]+$/.test(N.link) ? N.link : "";
    if (!tile || !ok) {
      if (el) el.remove();
      logoShown = "";
      all(".hl-has-logo").forEach(function (t) { t.classList.remove("hl-has-logo"); });
      return;
    }
    var key = N.src + "|" + link;
    if (el && (el.tagName === "A") !== !!link) { el.remove(); el = null; }
    if (!el) {
      el = document.createElement(link ? "a" : "span");
      el.id = "hl-logo";
      var img = document.createElement("img");
      img.alt = "";
      img.setAttribute("decoding", "async");
      el.appendChild(img);
      logoShown = "";
    }
    if (link) { el.setAttribute("href", link); el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer"); el.setAttribute("aria-label", "Logo (opens a link)"); }
    if (logoShown !== key) { el.firstChild.src = N.src; logoShown = key; }
    var h = Math.max(24, Math.min(96, N.size || 48)) + "px";
    if (el.firstChild.style.height !== h) el.firstChild.style.height = h;
    if (tile.firstElementChild !== el) tile.insertBefore(el, tile.firstChild);
    if (!tile.classList.contains("hl-has-logo")) tile.classList.add("hl-has-logo");
  }
  window.addEventListener("hl-names", function (e) { namesPreview = e.detail || null; rename(); logo(); });

  function searchButton() {
    var host = document.getElementById("information-widgets-right");
    if (!host || document.getElementById("hl-search-btn")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "hl-search-btn";
    b.setAttribute("aria-label", "Search");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Search</span>';
    b.addEventListener("click", function () {
      var open = root.classList.toggle("hl-search-open");
      var input = document.querySelector("#information-widgets .information-widget-search input");
      if (open && input) input.focus();
    });
    host.appendChild(b);
  }

  function tabName() {
    var t = document.querySelector('#myTab button[aria-selected="true"]');
    var name = t ? t.textContent.trim() : "";
    if (name && root.getAttribute("data-tab") !== name) root.setAttribute("data-tab", name);
  }

  function bars() {
    all('li[id^="stat-"] .service-block').forEach(function (blk) {
      var v = blk.querySelector(".service-block-value, .font-thin");
      var m = v && /^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(v.textContent);
      if (!m) { if (blk.classList.contains("hl-bar")) blk.classList.remove("hl-bar", "hl-amber", "hl-red"); return; }
      var pct = Math.max(0, Math.min(100, parseFloat(m[1])));
      blk.classList.add("hl-bar");
      blk.classList.toggle("hl-amber", pct >= 85 && pct < 95);
      blk.classList.toggle("hl-red", pct >= 95);
      if (blk.style.getPropertyValue("--hl-pct") !== pct + "%") blk.style.setProperty("--hl-pct", pct + "%");
    });
  }

  function night() {
    var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
    var n = Math.max(0, Math.min(1, (Math.abs(h - 13) - 5) / 6));
    root.style.setProperty("--hl-night", n.toFixed(2));
  }

  // A page that is opened with the player group low on the page must not jump down to the login of the player: a frame that takes the focus while it loads scrolls the page to itself. Until the person scrolls, clicks or types, a scroll that a frame causes by taking the focus (made while a frame has the focus, or within three seconds after one took it) is undone and the frame gives the focus back. A scroll that a script asks for stays, whenever it is made.
  function stayAtTop() {
    var touched = false, until = Date.now() + 12000, stolen = 0, asked = 0, last = window.pageYOffset || 0, lastBox = 0, box = null;
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (n) { window.addEventListener(n, function () { touched = true; }, { capture: true, passive: true }); });
    function scroller() { if (!box) box = document.getElementById("inner_wrapper"); return box; }
    function frame() { var a = document.activeElement; return a && a.tagName === "IFRAME" && a.id !== "hl-edit-bridge" ? a : null; }
    function live() { return !touched && Date.now() <= until; }
    // A scroll that a script asks for (scrollTo, scrollBy, scrollTop) is the page's own and is kept; only the jump a frame causes by taking the focus is undone.
    function note() { asked = Date.now(); }
    ["scrollTo", "scroll", "scrollBy"].forEach(function (n) {
      [window, Element.prototype].forEach(function (o) { var f = o[n]; if (typeof f === "function") o[n] = function () { note(); return f.apply(this, arguments); }; });
    });
    var top = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
    if (top && top.set && top.configurable) Object.defineProperty(Element.prototype, "scrollTop", { get: top.get, set: function (v) { note(); top.set.call(this, v); }, configurable: true, enumerable: top.enumerable });
    function restore() {
      var mark = asked, f = frame();
      if (f) { try { f.blur(); } catch (e) {  } }
      if ((window.pageYOffset || 0) !== last) window.scrollTo(0, last);
      var b = scroller();
      if (b && b.scrollTop !== lastBox) b.scrollTop = lastBox;
      asked = mark;
    }
    // A frame that takes the focus while the pointer is over it was clicked by the person (a click inside a frame does not reach this page's listeners), so that counts as touching the page: the sign-in of the control panel kept losing the focus, and the browser's list of saved passwords closed, when it was clicked in the first 12 seconds (run 33).
    window.addEventListener("blur", function () { window.setTimeout(function () { var f = frame(); if (f && f.matches(":hover")) { touched = true; return; } if (f && live()) { stolen = Date.now(); restore(); } }, 0); });
    document.addEventListener("scroll", function (ev) {
      var t = ev.target === document ? window : ev.target, now = Date.now();
      if (now - asked > 150 && live() && (frame() || now - stolen < 3000)) { if (frame()) stolen = now; restore(); return; }
      if (t === window) last = window.pageYOffset || 0; else if (t === scroller()) lastBox = box.scrollTop;
    }, true);
  }
  stayAtTop();

  var calWatch = null, calChrome = 70;
  // Once a group of the Home tab has a width of its own, or while a group is resized in Edit mode (force), the groups flow in rows that wrap on a wide page too (the two-column layout of a wide page cannot place a group that has its own width), and the saved width counts there as well. Opening Edit mode alone keeps the layout the page has (edit-mode-74).
  function freeFlow(force) {
    var lg = document.getElementById("layout-groups");
    if (!lg) return;
    var sized = !!force || Array.prototype.some.call(lg.children, function (g) {
      if (!g.classList || !g.classList.contains("services-group") || !g.offsetHeight) return false;
      var cs = window.getComputedStyle(g);
      return cs.flexGrow === "0" && cs.flexBasis === "auto";
    });
    if (lg.classList.contains("hl-free") !== sized) lg.classList.toggle("hl-free", sized);
    return sized;
  }
  window.hlFreeFlow = freeFlow;
  function calendar() {
    var lg = document.getElementById("layout-groups");
    if (!lg) return;
    var free = freeFlow();
    var cal = lg.querySelector(":scope > .services-group:has(li[id^='cal-'])"), media = lg.querySelector(":scope > .services-group:has(#navidrome-card)");
    var later = !!media && lg.querySelector(":scope > .services-group") !== media;
    lg.classList.toggle("hl-media-later", later);
    // On a wide page the groups before and after the player group sit two to a row; a group that would be alone in its row takes the whole row.
    all(":scope > .services-group", lg).forEach(function (g) { g.classList.remove("hl-span"); });
    if (later) {
      var rest = all(":scope > .services-group", lg).filter(function (g) { return g !== cal && g !== media && g.offsetHeight > 0; });
      var at = rest.filter(function (g) { return media.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_PRECEDING; }), to = rest.filter(function (g) { return at.indexOf(g) < 0; });
      [at, to].forEach(function (part) { if (part.length % 2 === 1) part[part.length - 1].classList.add("hl-span"); });
    }
    var off = free || !cal || !media || !window.matchMedia("(min-width: 1500px)").matches || document.documentElement.classList.contains("hl-jf-side") || lg.querySelector(":scope > .services-group") !== media;
    if (off) {
      if (lg.classList.contains("hl-cal-a") || lg.classList.contains("hl-cal-b")) { lg.classList.remove("hl-cal-a", "hl-cal-b"); lg.style.removeProperty("--hl-cal-h"); lg.style.removeProperty("--hl-cal-cell"); }
      return;
    }
    var others = Array.prototype.filter.call(lg.children, function (g) { return g !== cal && g !== media && g.classList.contains("services-group") && g.offsetHeight > 0; });
    if (calWatch !== lg && window.ResizeObserver) {
      if (calWatch && calWatch.ro) calWatch.ro.disconnect();
      var ro = new ResizeObserver(function () { soon(); });
      ro.observe(media); others.forEach(function (g) { ro.observe(g); });
      lg.ro = ro; calWatch = lg;
    }
    var cols = Math.max(1, getComputedStyle(lg).gridTemplateColumns.split(" ").length - 1), gap = parseFloat(getComputedStyle(lg).rowGap) || 8;
    var rows = [];
    others.forEach(function (g, i) { var r = Math.floor(i / cols); rows[r] = Math.max(rows[r] || 0, g.offsetHeight); });
    var right = rows.reduce(function (a, b) { return a + b; }, 0) + gap * Math.max(0, rows.length - 1);
    var avail = right - media.offsetHeight - gap;
    var state = lg.classList.contains("hl-cal-a") ? "a" : lg.classList.contains("hl-cal-b") ? "b" : "c";
    var toA = state === "a" ? 380 : 392, toB = state === "c" ? 282 : 270;
    var next = avail >= toA ? "a" : avail >= toB ? "b" : "c";
    var ul = cal.querySelector(".services-list"), month = document.getElementById("cal-month");
    if (state !== "b" && ul && cal.offsetHeight > 0) calChrome = cal.offsetHeight - ul.offsetHeight;
    lg.classList.toggle("hl-cal-a", next === "a"); lg.classList.toggle("hl-cal-b", next === "b");
    if (next === "c" || !month) { lg.style.removeProperty("--hl-cal-h"); lg.style.removeProperty("--hl-cal-cell"); return; }
    var h = Math.floor(next === "a" ? avail - calChrome : avail);
    lg.style.setProperty("--hl-cal-h", h + "px");
    var days = month.querySelectorAll("button[style*='14%']"), box = month.querySelector(".service-container");
    if (days.length >= 28 && box) {
      var rowsN = Math.round(days.length / 7), cell = days[0].offsetHeight, title = month.querySelector(".service-title");
      var fixed = (title ? title.offsetHeight : 0) + box.offsetHeight + 8 - rowsN * cell;
      lg.style.setProperty("--hl-cal-cell", Math.max(18, Math.min(44, Math.floor((h - fixed) / rowsN))) + "px");
    }
  }

  function linkRows() {
    var lg = document.getElementById("layout-groups");
    if (!lg) return;
    var items = Array.prototype.filter.call(lg.children, function (g) { return g.classList.contains("bookmark-group"); });
    var on = items.length > 0 && window.matchMedia("(min-width: 1500px)").matches && !lg.querySelector("#navidrome-card, #customize-card, li[id^='stat-']");
    var half = Math.ceil(items.length / 2);
    items.forEach(function (g, k) {
      var want = on ? String(k < half ? 2 * k : 2 * (k - half) + 1) : "";
      if (g.style.order !== want) g.style.order = want;
    });
  }

  function wording() {
    all("#information-widgets .pr-1").forEach(function (e) { if (e.children.length === 0 && e.textContent === "UP") e.textContent = "Uptime"; });
    all("li.service details > summary div").forEach(function (e) {
      var said = e.textContent.replace(/\s+/g, " ").trim();
      if (said !== "API Error Information" && said !== "API Error") return;
      var kids = Array.prototype.slice.call(e.childNodes).filter(function (n) { return n.nodeType === 3; });
      kids.forEach(function (n, i) { n.nodeValue = i === 0 ? "Service Unavailable" : ""; });
    });
    all("#information-widgets span.primary-text").forEach(function (e) {
      if (e.childNodes.length !== 1 || e.firstChild.nodeType !== 3 || e.firstChild.nodeValue.trim() !== "API Error") return;
      var up = e.parentElement, hops = 0;
      while (up && hops < 5 && !/connect .+ drive/i.test(up.textContent)) { up = up.parentElement; hops++; }
      if (up && hops < 5 && /connect .+ drive/i.test(up.textContent) && up.querySelectorAll("span.primary-text").length === 1) e.firstChild.nodeValue = "No Drive";
    });
  }

  var BELL = { data: null, at: 0, busy: false, failed: false, checking: false, note: "" };
  var BELL_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
  function panelUrl(hash) { return "https://" + window.location.hostname + ":1100/" + (hash ? "#" + hash : ""); }
  function ago(sec) {
    var m = Math.max(0, Math.round(sec / 60));
    return m < 2 ? "just now" : m < 120 ? m + " minutes ago" : Math.round(m / 60) + " hours ago";
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function bellLoad() {
    BELL.busy = true;
    fetch("/images/alerts.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (j) { BELL.data = j && Array.isArray(j.items) ? j : null; BELL.failed = !BELL.data; })
      .catch(function () { BELL.failed = true; })
      .then(function () { BELL.busy = false; BELL.at = Date.now(); bellDraw(); });
  }
  function bellRefresh() {
    if (BELL.checking) return;
    BELL.checking = true;
    BELL.note = "";
    bellDraw();
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 70000);
    fetch(panelUrl("") + "api/alerts/refresh", { method: "POST", signal: stop.signal })
      .then(function (r) { if (!r.ok) throw new Error("refused"); })
      .catch(function () { BELL.note = "The control panel did not answer, so this is the last saved list."; })
      .then(function () { clearTimeout(timer); return fetch("/images/alerts.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); }); })
      .then(function (j) { BELL.data = j && Array.isArray(j.items) ? j : null; BELL.failed = !BELL.data; })
      .catch(function () { BELL.failed = true; })
      .then(function () { BELL.checking = false; BELL.at = Date.now(); bellDraw(); });
  }
  function bellDraw() {
    var box = document.getElementById("hl-bell");
    if (!box) return;
    var d = BELL.data, items = d ? d.items : [], worst = items.length ? items[0].level : "";
    var badge = box.querySelector(".hl-bell-n"), btn = box.querySelector("button");
    badge.textContent = items.length > 9 ? "9+" : String(items.length);
    badge.hidden = !items.length;
    badge.className = "hl-bell-n hl-lv-" + (worst || "info");
    btn.setAttribute("aria-label", items.length ? "Notifications: " + items.length + " need attention" : "Notifications: nothing needs attention");
    var pop = box.querySelector(".hl-bellpop");
    while (pop.firstChild) pop.removeChild(pop.firstChild);
    var head = el("div", "hl-bellhead");
    head.appendChild(el("strong", "", "Notifications"));
    var stale = d && d.updated && (Date.now() / 1000 - d.updated) > 1200;
    var side = el("span", "hl-bellside");
    side.appendChild(el("span", "hl-bellsub", BELL.checking ? "Checking..." : !d ? "" : (stale ? "Not updated for a while" : "Checked " + ago(Date.now() / 1000 - (d.updated || 0)))));
    var rb = el("button", "hl-bellrefresh", "Refresh");
    rb.type = "button";
    rb.disabled = BELL.checking;
    rb.setAttribute("aria-label", "Check for new notifications now");
    rb.onclick = function (e) { e.stopPropagation(); bellRefresh(); };
    side.appendChild(rb);
    head.appendChild(side);
    pop.appendChild(head);
    if (BELL.note) pop.appendChild(el("p", "hl-bellempty", BELL.note));
    if (!d) pop.appendChild(el("p", "hl-bellempty", BELL.failed ? "The list is not there yet. It is generated every 5 minutes (run sudo homelab-alerts to generate it now)." : "Looking..."));
    else if (!items.length) pop.appendChild(el("p", "hl-bellempty hl-allgood", "All good. Nothing needs attention."));
    items.forEach(function (it) {
      var row = el("div", "hl-bellrow");
      row.appendChild(el("span", "hl-dot hl-lv-" + (it.level === "bad" || it.level === "warn" ? it.level : "info")));
      var txt = el("div", "hl-belltxt");
      txt.appendChild(el("div", "hl-belltitle", String(it.title || "")));
      if (it.detail) txt.appendChild(el("div", "hl-belldetail", String(it.detail)));
      row.appendChild(txt);
      if (it.action === "update" || it.action === "drives") {
        var a = el("a", "hl-bellbtn", it.action === "update" ? "Update" : "Open Drives");
        a.href = panelUrl(it.action === "update" ? "updates" : "drives");
        a.target = "_blank";
        a.rel = "noopener";
        row.appendChild(a);
      }
      pop.appendChild(row);
    });
  }
  function bell() {
    var tabs = document.getElementById("tabs"), ul = document.getElementById("myTab");
    if (!tabs || !ul) return;
    var box = document.getElementById("hl-bell");
    if (!box) {
      box = el("div", "hl-bellwrap");
      box.id = "hl-bell";
      var btn = el("button", "hl-bellbtn-main");
      btn.type = "button";
      btn.setAttribute("aria-haspopup", "true");
      btn.setAttribute("aria-expanded", "false");
      btn.innerHTML = BELL_ICON;
      btn.appendChild(el("span", "hl-bell-n hl-lv-info", "0"));
      btn.onclick = function () {
        var open = !box.classList.contains("hl-open");
        box.classList.toggle("hl-open", open);
        btn.setAttribute("aria-expanded", String(open));
        if (open && !BELL.busy) bellLoad();
      };
      box.appendChild(btn);
      var pop = el("div", "hl-bellpop");
      pop.setAttribute("role", "region");
      pop.setAttribute("aria-label", "Notifications");
      box.appendChild(pop);
      document.addEventListener("click", function (e) { var b = document.getElementById("hl-bell"); if (b && !b.contains(e.target)) { b.classList.remove("hl-open"); b.querySelector("button").setAttribute("aria-expanded", "false"); } });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var b = document.getElementById("hl-bell"); if (b) b.classList.remove("hl-open"); } });
      bellDraw();
    }
    if (box.parentNode !== tabs || ul.nextSibling !== box) tabs.insertBefore(box, ul.nextSibling);
    if (!BELL.busy && Date.now() - BELL.at > 60000) bellLoad();
  }

  var INSTALL = { data: null, at: 0, busy: false };
  var JOBS = { list: [], at: 0, busy: false, seen: 0, seenAt: 0 };
  var INSTALL_STALE = 1200;
  var JOBS_QUIET = 90000;
  function installLoad() {
    INSTALL.busy = true;
    fetch("/images/install-status.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (j) { INSTALL.data = j && typeof j.total === "number" && typeof j.done === "number" ? j : null; })
      .catch(function () { INSTALL.data = null; })
      .then(function () { INSTALL.busy = false; INSTALL.at = Date.now(); installDraw(); });
  }
  function jobsLoad() {
    JOBS.busy = true;
    fetch("/images/job-status.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (j) {
        var list = j && Array.isArray(j.jobs) ? j.jobs : [], up = j && j.updated || 0, now = Date.now();
        if (up !== JOBS.seen) { JOBS.seen = up; JOBS.seenAt = now; }
        JOBS.list = list.length && now / 1000 - up < INSTALL_STALE && now - JOBS.seenAt < JOBS_QUIET ? list : [];
      })
      .catch(function () { JOBS.list = []; })
      .then(function () { JOBS.busy = false; JOBS.at = Date.now(); installDraw(); });
  }
  function installMode(d) {
    if (!d || d.state === "done" || !(d.total > 0)) return "hidden";
    if (d.state === "failed") return "failed";
    if (d.state === "waiting") return "waiting";
    if (Date.now() / 1000 - (d.updated || 0) > INSTALL_STALE) return "stale";
    return "running";
  }
  function timeLeft(sec) {
    if (typeof sec !== "number" || !(sec > 0)) return "";
    if (sec < 120) return "about a minute left";
    if (sec < 5400) return "about " + Math.round(sec / 60) + " minutes left";
    if (sec < 129600) return "about " + Math.round(sec / 3600) + " hours left";
    return "more than a day left";
  }
  var STEP_MARK = { done: "✓", failed: "✗", now: "●", wait: "○" };
  function jobBlock(pop, jb) {
    var has = typeof jb.pct === "number", box = el("div", "hl-job");
    box.appendChild(el("div", "hl-jobtitle", String(jb.title || "")));
    var line = has ? jb.pct + "%" : "Working";
    var left = timeLeft(jb.eta);
    if (left) line += " \u00b7 " + left;
    box.appendChild(el("div", "hl-jobline", line));
    var bar = el("div", "hl-jobbar" + (has ? "" : " hl-jobwait"));
    var fill = el("i", "");
    fill.style.width = (has ? Math.min(100, Math.max(2, jb.pct)) : 100) + "%";
    bar.appendChild(fill);
    box.appendChild(bar);
    if (jb.step) box.appendChild(el("div", "hl-jobstep", String(jb.step)));
    pop.appendChild(box);
  }
  function installBlock(pop, d, mode) {
    var head = el("div", "hl-bellhead");
    head.appendChild(el("strong", "", mode === "running" ? "Finishing the install" : mode === "failed" ? "A step needs attention" : mode === "waiting" ? "Some steps are waiting" : "No recent progress"));
    head.appendChild(el("span", "hl-bellsub", d.done + " of " + d.total + " steps done"));
    pop.appendChild(head);
    var note = mode === "running" ? ""
      : mode === "stale" ? "The status has not changed for a while. Check it with: sudo homelab-setup status"
      : "Check what is left with: sudo homelab-setup status";
    if (note) pop.appendChild(el("p", "hl-bellempty", note));
    var list = el("div", "hl-steplist");
    (Array.isArray(d.steps) ? d.steps : []).forEach(function (st) {
      var k = st && STEP_MARK[st.s] ? st.s : "wait";
      var row = el("div", "hl-steprow hl-st-" + k);
      row.appendChild(el("span", "hl-stepmark", STEP_MARK[k]));
      row.appendChild(el("span", "hl-steptxt", String(st && st.t || "")));
      list.appendChild(row);
    });
    pop.appendChild(list);
  }
  function installDraw() {
    var box = document.getElementById("hl-install");
    if (!box) return;
    var d = INSTALL.data, mode = installMode(d), jobs = JOBS.list;
    var showInstall = mode !== "hidden";
    box.hidden = !showInstall && !jobs.length;
    if (box.hidden) { box.classList.remove("hl-open"); return; }
    var top = jobs.length ? jobs[0] : null;
    var known = top && typeof top.pct === "number";
    box.classList.toggle("hl-warn", !top && mode !== "running");
    box.classList.toggle("hl-spin", !!top && !known);
    var frac = top ? (known ? Math.min(1, Math.max(0, top.pct / 100)) : 0.25) : Math.min(1, Math.max(0, d.done / d.total));
    box.querySelector(".hl-ring-arc").setAttribute("stroke-dasharray", (frac * 94.25).toFixed(2) + " 94.25");
    box.querySelector(".hl-ring-n").textContent = top ? (known ? top.pct + "%" : "") : Math.ceil(d.done / d.total * 100) + "%";
    box.querySelector("button").setAttribute("aria-label", top ? String(top.title) + (known ? ": " + top.pct + " percent" : "") : "Install progress: " + Math.ceil(d.done / d.total * 100) + " percent, " + d.done + " of " + d.total + " steps done");
    var pop = box.querySelector(".hl-bellpop");
    while (pop.firstChild) pop.removeChild(pop.firstChild);
    if (jobs.length) {
      var head = el("div", "hl-bellhead");
      head.appendChild(el("strong", "", "In progress"));
      head.appendChild(el("span", "hl-bellsub", jobs.length === 1 ? "1 job" : jobs.length + " jobs"));
      pop.appendChild(head);
      jobs.forEach(function (jb) { jobBlock(pop, jb); });
    }
    if (showInstall) installBlock(pop, d, mode);
  }
  function installRing() {
    var tabs = document.getElementById("tabs"), bellBox = document.getElementById("hl-bell");
    if (!tabs || !bellBox) return;
    var box = document.getElementById("hl-install");
    if (!box) {
      box = el("div", "hl-bellwrap");
      box.id = "hl-install";
      box.hidden = true;
      var btn = el("button", "hl-bellbtn-main");
      btn.type = "button";
      btn.setAttribute("aria-haspopup", "true");
      btn.setAttribute("aria-expanded", "false");
      btn.innerHTML = '<svg viewBox="0 0 36 36" width="40" height="40" aria-hidden="true"><circle class="hl-ring-track" cx="18" cy="18" r="15" fill="none" stroke-width="3"/><circle class="hl-ring-arc" cx="18" cy="18" r="15" fill="none" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 94.25" transform="rotate(-90 18 18)"/></svg>';
      btn.appendChild(el("span", "hl-ring-n", ""));
      btn.onclick = function () {
        var open = !box.classList.contains("hl-open");
        box.classList.toggle("hl-open", open);
        btn.setAttribute("aria-expanded", String(open));
        if (open && !INSTALL.busy) installLoad();
        if (open && !JOBS.busy) jobsLoad();
      };
      box.appendChild(btn);
      var pop = el("div", "hl-bellpop");
      pop.setAttribute("role", "region");
      pop.setAttribute("aria-label", "Progress");
      box.appendChild(pop);
      document.addEventListener("click", function (e) { var b = document.getElementById("hl-install"); if (b && !b.contains(e.target)) { b.classList.remove("hl-open"); b.querySelector("button").setAttribute("aria-expanded", "false"); } });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var b = document.getElementById("hl-install"); if (b) b.classList.remove("hl-open"); } });
    }
    var place = document.getElementById("hl-find");
    if (!place || place.parentNode !== tabs) place = bellBox;
    if (box.parentNode !== tabs || place.nextSibling !== box) tabs.insertBefore(box, place.nextSibling);
    var every = box.hidden ? 15000 : 10000;
    if (!INSTALL.busy && Date.now() - INSTALL.at > every) installLoad();
    var jevery = JOBS.list.length ? 5000 : 20000;
    if (!JOBS.busy && Date.now() - JOBS.at > jevery) jobsLoad();
  }

  function run() {
    queued = false;
    wording(); health(); shrinkButton(); playerHeight(); frameHeights(); rename(); logo(); groups(); calendar(); linkRows(); searchButton(); tabName(); bars(); sharp(); bell(); installRing();
  }
  function soon() { if (!queued) { queued = true; window.requestAnimationFrame(run); } }
  night(); soon();
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("resize", soon);
  window.setInterval(soon, 3000);
  window.setInterval(night, 600000);
})();
(function () {
  if (window.parent !== window) return;
  var BANDS = [[1850, 2000, "1080", 0.9], [2450, 2650, "1440", 1.1]];
  var root = document.documentElement, timer = 0;
  function fit() {
    var phys = Math.round(window.innerWidth * window.devicePixelRatio), z = 1, name = "";
    for (var i = 0; i < BANDS.length; i++) if (phys >= BANDS[i][0] && phys <= BANDS[i][1]) { name = BANDS[i][2]; z = BANDS[i][3]; }
    if (z === 1) { root.style.removeProperty("zoom"); root.style.removeProperty("--hl-vh"); root.removeAttribute("data-hl-fit"); return; }
    root.style.zoom = String(z);
    root.style.setProperty("--hl-vh", (1 / z).toFixed(4) + "vh");
    root.setAttribute("data-hl-fit", name);
  }
  fit();
  window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(fit, 150); });
})();
(function () {
  if (window.parent !== window) return;
  var root = document.documentElement, queued = false, T0 = Date.now(), GRACE = 25000;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function all(sel, from) { return Array.prototype.slice.call((from || document).querySelectorAll(sel)); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function inner() { return document.getElementById("inner_wrapper"); }
  function tok(name, node) { var n = node || document.body; return n ? (window.getComputedStyle(n).getPropertyValue(name) || "").trim() : ""; }
  function quoted(name) { var w = inner(), v = w ? tok(name, w) : ""; return v.length >= 2 && v.charAt(0) === '"' && v.charAt(v.length - 1) === '"' ? v.slice(1, -1) : ""; }
  function moving() { var m = parseFloat(tok("--lk-mo")); return !reduce && !(m === 0); }

  /* Soft light that follows the pointer over a card (the card's own CSS draws it from --mx and --my). */
  var SPOT = 'li[id$="-card"]:not(#navidrome-card), li[id^="stat-"], li[id^="cal-"], .bookmark > a', spotLast = null, spotEvent = null, spotRaf = 0;
  function spotClear() { if (spotLast) { spotLast.style.removeProperty("--mx"); spotLast.style.removeProperty("--my"); spotLast = null; } }
  function spotMove() {
    spotRaf = 0;
    var e = spotEvent;
    if (!e || !e.target || !e.target.closest) return;
    var t = e.target.closest(SPOT);
    if (spotLast && spotLast !== t) spotClear();
    if (!t || !moving()) return;
    var r = t.getBoundingClientRect(), z = parseFloat(root.style.zoom) || 1;
    spotLast = t;
    t.style.setProperty("--mx", ((e.clientX - r.left) / z).toFixed(1) + "px");
    t.style.setProperty("--my", ((e.clientY - r.top) / z).toFixed(1) + "px");
  }
  document.addEventListener("mousemove", function (e) { spotEvent = e; if (!spotRaf) spotRaf = window.requestAnimationFrame(spotMove); }, { passive: true });
  document.addEventListener("mouseleave", spotClear);

  /* Status dots pulse: green when the service is up, red when it is down. */
  function dots() {
    all('.service [class*="-status"] > div').forEach(function (d) {
      var c = typeof d.className === "string" ? d.className : "";
      if (d.offsetWidth > 20) return;
      var down = /rose|red/.test(c), up = !down && /emerald|green|lime/.test(c);
      if (d.classList.contains("hl-dot-up") !== up) d.classList.toggle("hl-dot-up", up);
      if (d.classList.contains("hl-dot-down") !== down) d.classList.toggle("hl-dot-down", down);
    });
  }

  /* While the page is new (or Homepage has just restarted) a tile that cannot reach its service yet shows a moving placeholder, not a red error. */
  function waiting() {
    var on = Date.now() - T0 < GRACE;
    all(".service details").forEach(function (d) {
      var s = d.querySelector("summary"), err = !!s && /api error/i.test(s.textContent);
      if (d.classList.contains("hl-wait") !== (on && err)) d.classList.toggle("hl-wait", on && err);
    });
  }

  /* The notification and install popups hang from their button. When the button is not at the edge of the screen (the bell sits in the middle of the bar on a phone)
     a popup that is wider than the room beside it would run off the screen, so it is slid back inside with a small margin. */
  function fitPops() {
    var vw = document.documentElement.clientWidth, gap = 8;
    all("#hl-bell.hl-open, #hl-install.hl-open").forEach(function (b) {
      var pop = b.querySelector(".hl-bellpop");
      if (!pop || pop.offsetWidth === 0) return;
      var was = Number(pop.getAttribute("data-dx")) || 0, r = pop.getBoundingClientRect(), left = r.left - was, right = r.right - was, dx = 0;
      if (left < gap) dx = gap - left; else if (right > vw - gap) dx = vw - gap - right;
      if (right - left > vw - 2 * gap) dx = gap - left;
      dx = Math.round(dx);
      if (dx !== was) { pop.style.transform = dx ? "translateX(" + dx + "px)" : ""; pop.setAttribute("data-dx", String(dx)); }
    });
  }
  document.addEventListener("click", function () { window.setTimeout(fitPops, 0); window.setTimeout(fitPops, 150); });
  /* Greeting above the tabs. */
  function hello() {
    var tabs = document.getElementById("tabs"), wrap = document.getElementById("widgets-wrap"), box = document.getElementById("hl-hello"), raw = quoted("--hl-hello");
    if (!tabs || !tabs.parentNode) return;
    if (raw === "off") { if (box && !box.hidden) box.hidden = true; return; }
    if (!box) { box = el("div"); box.id = "hl-hello"; }
    var inside = !!wrap;
    if (inside) { if (box.parentNode !== wrap) wrap.appendChild(box); }
    else if (box.parentNode !== tabs.parentNode || box.nextSibling !== tabs) tabs.parentNode.insertBefore(box, tabs);
    box.classList.toggle("hl-in-panel", inside);
    var d = new Date();
    var line = raw, date = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }), key = line + "|" + (inside ? "" : date);
    if (!line) { if (!box.hidden) box.hidden = true; return; }
    if (box.getAttribute("data-key") !== key) {
      box.setAttribute("data-key", key);
      box.textContent = line;
      if (!inside) box.appendChild(el("small", "", date));
    }
    if (box.hidden) box.hidden = false;
  }

  /* Quick launch: icons of favorite services in the bar under the header. By default it starts with the list below and moves the services opened most often to the front (counted in this browser). */
  var PREFER = ["jellyfin-card", "immich-card", "nextcloud-card", "filebrowser-card", "portainer-card", "adguard-card", "beszel-card", "tailscale-card"];
  var DOCK_MAX = 5, SKIP = /^(customize|terminal|navidrome|watching|downloaders)-card$/, VKEY = "hl-visits", CKEY = "hl-dock-cache", BKEY = "hl-link-cache", TKEY = "hl-tray", TRAY_MAX = 12;
  function lsGet(k) { try { return JSON.parse(window.localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } }
  var VIS = lsGet(VKEY) || {}, CACHE = lsGet(CKEY) || {}, BM = lsGet(BKEY) || {};
  function countVisit(e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null, id = "";
    if (!a || (e.type === "auxclick" && e.button !== 1)) return;
    var d = a.closest("#hl-dock"), li = a.closest("li[id$='-card']");
    if (d) id = a.getAttribute("data-id") || ""; else if (li && a.closest(".service")) id = li.id;
    if (!id || SKIP.test(id)) return;
    VIS[id] = Math.min(9999, (VIS[id] || 0) + 1);
    lsSet(VKEY, VIS);
  }
  document.addEventListener("click", countVisit, true);
  document.addEventListener("auxclick", countVisit, true);
  function iconRec(node) {
    if (!node) return null;
    if (node.tagName === "IMG" && node.getAttribute("src")) return { t: "img", v: node.getAttribute("src") };
    var h = node.outerHTML || "";
    return h && h.length < 4000 ? { t: "html", v: h } : null;
  }
  function iconNode(rec) {
    if (!rec) return null;
    if (rec.t === "img") { var im = el("img"); im.src = rec.v; im.alt = ""; return im; }
    var doc = new DOMParser().parseFromString(String(rec.v), "text/html"), n = doc.body.firstElementChild;
    if (!n) return null;
    all("script, iframe, object, embed", n).forEach(function (x) { x.remove(); });
    [n].concat(all("*", n)).forEach(function (x) { Array.prototype.slice.call(x.attributes).forEach(function (at) { if (/^on/i.test(at.name)) x.removeAttribute(at.name); }); });
    return document.importNode(n, true);
  }
  function remember() {
    var dirty = false;
    all('.services-list > li[id$="-card"]').forEach(function (li) {
      if (SKIP.test(li.id)) return;
      var a = li.querySelector("a[href]"), nm = li.querySelector(".service-name"), ic = li.querySelector(".service-icon");
      if (!a) return;
      var rec = { href: a.href, name: (nm ? nm.textContent : a.textContent).trim(), target: a.target || "", ic: iconRec(ic && ic.firstElementChild) };
      if (JSON.stringify(CACHE[li.id]) !== JSON.stringify(rec)) { CACHE[li.id] = rec; dirty = true; }
    });
    if (dirty) lsSet(CKEY, CACHE);
    var bd = false;
    all(".bookmark > a[href]").forEach(function (a) {
      var nm = a.querySelector(".bookmark-name"), ic = a.querySelector(".bookmark-icon"), name = (nm ? nm.textContent : a.textContent).trim();
      if (!name || (!BM[a.href] && Object.keys(BM).length >= 100)) return;
      var rec = { name: name, ic: iconRec(ic && ic.firstElementChild) };
      if (JSON.stringify(BM[a.href]) !== JSON.stringify(rec)) { BM[a.href] = rec; bd = true; }
    });
    if (bd) lsSet(BKEY, BM);
  }
  function dockIds() {
    var raw = quoted("--hl-dock");
    if (raw === "off") return null;
    if (raw === "none") return [];
    if (raw) return raw.split(",");
    var ids = Object.keys(CACHE).filter(function (id) { return !SKIP.test(id) && CACHE[id] && CACHE[id].href; });
    ids.sort(function (x, y) {
      var vx = (VIS[x] || 0) >= 3 ? VIS[x] : 0, vy = (VIS[y] || 0) >= 3 ? VIS[y] : 0;
      if (vx !== vy) return vy - vx;
      var px = PREFER.indexOf(x), py = PREFER.indexOf(y);
      return (px < 0 ? 100 : px) - (py < 0 ? 100 : py);
    });
    return ids.slice(0, DOCK_MAX);
  }
  function cardInfo(li) {
    var a = li.querySelector("a[href]"), nm = li.querySelector(".service-name"), ic = li.querySelector(".service-icon");
    if (!a) return null;
    return { a: a, name: (nm ? nm.textContent : a.textContent).trim(), icon: ic && ic.firstElementChild ? ic.firstElementChild : null };
  }
  /* The icon row: services and links in this browser's own order. Until the person edits it, it follows the Look setting (Most Visited, chosen cards or off). */
  function trayList() {
    if (quoted("--hl-dock") === "off") return null;
    var mine = lsGet(TKEY), out = [];
    if (mine && Array.isArray(mine.items)) {
      mine.items.forEach(function (it) {
        if (it && it.id) { var r = CACHE[it.id]; if (r && r.href) out.push({ id: it.id, r: r }); }
        else if (it && it.h) out.push({ link: true, r: { href: it.h, name: it.n || it.h, target: "_blank", ic: it.i || null } });
      });
      return out.slice(0, TRAY_MAX);
    }
    (dockIds() || []).forEach(function (id) { var r = CACHE[id]; if (r && r.href) out.push({ id: id, r: r }); });
    return out;
  }
  function traySave(list) {
    var items = list.slice(0, TRAY_MAX).map(function (x) { return x.link ? { n: x.r.name, h: x.r.href, i: x.r.ic || null } : { id: x.id }; });
    lsSet(TKEY, { items: items });
  }
  function trayReset() { try { window.localStorage.removeItem(TKEY); } catch (e) { /* storage may be blocked */ } }
  function linkAddress(text) {
    var t = String(text || "").trim();
    if (!t) return "";
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) {
      if (/^(javascript|data|vbscript|file|blob):/i.test(t)) return "";
      var host = t.split(/[\/?#]/)[0].replace(/:\d+$/, "").replace(/^.*@/, "");
      t = (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /\.(local|lan|home|internal)$/i.test(host) || host.indexOf(".") < 0 ? "http://" : "https://") + t;
    }
    try { var u = new URL(t); return (u.protocol === "http:" || u.protocol === "https:") && u.hostname ? u.href : ""; } catch (e) { return ""; }
  }
  function letterTile(span, name) { span.textContent = (name || "?").trim().charAt(0).toUpperCase() || "?"; }
  function trayIcon(span, c) {
    var ico = iconNode(c.r.ic);
    if (ico) { span.appendChild(ico); return; }
    if (c.link) {
      var o = ""; try { o = new URL(c.r.href).origin; } catch (e) { o = ""; }
      if (o) {
        var im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer";
        im.onerror = function () { if (im.parentNode) im.parentNode.removeChild(im); letterTile(span, c.r.name); };
        im.src = o + "/favicon.ico";
        span.appendChild(im);
        return;
      }
    }
    letterTile(span, c.r.name);
  }
  function after(box, anchor) {
    if (!anchor || !anchor.parentNode) return;
    if (box.parentNode !== anchor.parentNode || anchor.nextSibling !== box) anchor.parentNode.insertBefore(box, anchor.nextSibling);
  }
  var DOTS_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  var TRAY = { wrap: null, btn: null, pop: null, note: "" };
  function trayOpen() { return !!TRAY.wrap && TRAY.wrap.classList.contains("hl-open"); }
  function trayClose(focus) {
    if (!TRAY.wrap) return;
    TRAY.wrap.classList.remove("hl-open");
    TRAY.pop.hidden = true;
    TRAY.btn.setAttribute("aria-expanded", "false");
    if (focus) TRAY.btn.focus();
  }
  function trayEdit(fn) {
    var list = trayList() || [];
    fn(list);
    traySave(list);
    dock();
    trayDraw();
  }
  function trayBtn(txt, label, fn, off) {
    var b = el("button", "hl-tbtn", txt); b.type = "button"; b.setAttribute("aria-label", label); b.title = label;
    if (off) b.disabled = true; else b.onclick = fn;
    return b;
  }
  /* Drag a row to move an icon. The row follows the pointer, the rows it passes slide out of the way, and the list is saved when it is let go. The grip also takes the up and down arrow keys. */
  function trayDrag(ev, li, ul) {
    if (ev.button > 0 || !li.isConnected) return;
    var grip = ev.target.closest && ev.target.closest(".hl-tgrip");
    if (!grip && (ev.pointerType === "touch" || (ev.target.closest && ev.target.closest("button")))) return;
    var rows = Array.prototype.slice.call(ul.children).filter(function (r) { return r.classList.contains("hl-trow"); });
    var from = rows.indexOf(li), step = li.offsetHeight, y0 = ev.clientY, to = from, moved = false;
    if (from < 0 || rows.length < 2) return;
    ev.preventDefault();
    try { li.setPointerCapture(ev.pointerId); } catch (e) { /* the row still follows through the events below */ }
    function place(dy) {
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / step)));
      rows.forEach(function (r, i) {
        if (r === li) { r.style.transform = "translateY(" + dy + "px)"; return; }
        var shift = (from < to && i > from && i <= to) ? -step : (to < from && i >= to && i < from) ? step : 0;
        r.style.transform = shift ? "translateY(" + shift + "px)" : "";
      });
    }
    function finish(save) {
      li.removeEventListener("pointermove", onMove); li.removeEventListener("pointerup", onUp); li.removeEventListener("pointercancel", onCancel);
      try { li.releasePointerCapture(ev.pointerId); } catch (e) { /* already released */ }
      ul.classList.remove("hl-dragging"); li.classList.remove("hl-drag");
      rows.forEach(function (r) { r.style.transform = ""; });
      if (save && moved && to !== from) trayEdit(function (l) { l.splice(to, 0, l.splice(from, 1)[0]); });
    }
    function onMove(e) {
      var dy = e.clientY - y0;
      if (!moved && Math.abs(dy) < 4) return;
      if (!moved) { moved = true; ul.classList.add("hl-dragging"); li.classList.add("hl-drag"); }
      place(dy);
    }
    function onUp() { finish(true); }
    function onCancel() { finish(false); }
    li.addEventListener("pointermove", onMove); li.addEventListener("pointerup", onUp); li.addEventListener("pointercancel", onCancel);
  }
  function trayDraw() {
    var pop = TRAY.pop;
    if (!pop || !trayOpen()) return;
    var list = trayList() || [], mine = !!lsGet(TKEY);
    while (pop.firstChild) pop.removeChild(pop.firstChild);
    var head = el("div", "hl-thead");
    head.appendChild(el("strong", "", "Quick launch icons"));
    head.appendChild(el("span", "hl-tsub", list.length + " of " + TRAY_MAX));
    pop.appendChild(head);
    var ul = el("ul", "hl-tlist");
    if (!list.length) ul.appendChild(el("li", "hl-tnone", "No icons yet. Add one below."));
    list.forEach(function (c, i) {
      var li = el("li", "hl-trow"), ic = el("span", "hl-di"), grip = el("span", "hl-tgrip", "⋮⋮");
      grip.setAttribute("role", "button"); grip.tabIndex = 0; grip.title = "Drag to move";
      grip.setAttribute("aria-label", "Move " + c.r.name + ". Drag it, or press the up or down arrow key.");
      grip.addEventListener("keydown", function (ev) {
        var d = ev.key === "ArrowUp" ? -1 : ev.key === "ArrowDown" ? 1 : 0, j = i + d;
        if (!d || j < 0 || j >= list.length) return;
        ev.preventDefault();
        trayEdit(function (l) { l.splice(j, 0, l.splice(i, 1)[0]); });
        var g = TRAY.pop && TRAY.pop.querySelectorAll(".hl-tgrip")[j];
        if (g) g.focus();
      });
      li.addEventListener("pointerdown", function (ev) { trayDrag(ev, li, ul); });
      trayIcon(ic, c);
      li.appendChild(grip);
      li.appendChild(ic);
      li.appendChild(el("span", "hl-tname", c.r.name));
      li.appendChild(trayBtn("✕", "Remove " + c.r.name, function () { trayEdit(function (l) { l.splice(i, 1); }); }));
      ul.appendChild(li);
    });
    pop.appendChild(ul);
    var full = list.length >= TRAY_MAX, used = {};
    list.forEach(function (c) { used[c.r.href] = true; });
    var sel = el("select"); sel.setAttribute("aria-label", "Add a service or link from this dashboard");
    var o0 = el("option", "", "Add from this dashboard…"); o0.value = ""; sel.appendChild(o0);
    var gs = el("optgroup"); gs.label = "Services";
    Object.keys(CACHE).filter(function (id) { return !SKIP.test(id) && CACHE[id] && CACHE[id].href && !used[CACHE[id].href]; }).sort(function (x, y) { return CACHE[x].name.localeCompare(CACHE[y].name); }).forEach(function (id) { var o = el("option", "", CACHE[id].name); o.value = "s:" + id; gs.appendChild(o); });
    var gl = el("optgroup"); gl.label = "Links";
    Object.keys(BM).filter(function (h) { return !used[h]; }).sort(function (x, y) { return BM[x].name.localeCompare(BM[y].name); }).forEach(function (h) { var o = el("option", "", BM[h].name); o.value = "b:" + h; gl.appendChild(o); });
    if (gs.children.length) sel.appendChild(gs);
    if (gl.children.length) sel.appendChild(gl);
    sel.disabled = full || sel.children.length < 2;
    sel.onchange = function () {
      var v = sel.value; if (!v) return;
      trayEdit(function (l) {
        if (v.slice(0, 2) === "s:") l.push({ id: v.slice(2), r: CACHE[v.slice(2)] });
        else { var h = v.slice(2), b = BM[h]; if (b) l.push({ link: true, r: { href: h, name: b.name, target: "_blank", ic: b.ic || null } }); }
      });
    };
    var row = el("div", "hl-tadd"); row.appendChild(sel); pop.appendChild(row);
    var form = el("form", "hl-tform");
    var nm = el("input"); nm.type = "text"; nm.maxLength = 24; nm.placeholder = "Name"; nm.setAttribute("aria-label", "Name of the link");
    var ad = el("input"); ad.type = "text"; ad.placeholder = "https://example.com"; ad.setAttribute("aria-label", "Address of the link"); ad.setAttribute("autocapitalize", "off"); ad.spellcheck = false;
    var go = el("button", "hl-tgo", "Add Link"); go.type = "submit"; go.disabled = full;
    var msg = el("div", "hl-tmsg", TRAY.note); msg.setAttribute("role", "status");
    form.appendChild(nm); form.appendChild(ad); form.appendChild(go);
    form.onsubmit = function (ev) {
      ev.preventDefault();
      var name = nm.value.replace(/\s+/g, " ").trim(), href = linkAddress(ad.value);
      if (!name) { msg.textContent = "Enter a name for the link."; nm.focus(); return; }
      if (!href) { msg.textContent = "That address does not work. Use something like https://example.com or http://192.168.1.5:8080."; ad.focus(); return; }
      if (used[href]) { msg.textContent = "That link is already in the row."; return; }
      TRAY.note = "";
      trayEdit(function (l) { l.push({ link: true, r: { href: href, name: name, target: "_blank", ic: null } }); });
    };
    pop.appendChild(form);
    pop.appendChild(msg);
    if (full) pop.appendChild(el("div", "hl-tmsg", "The row can hold up to " + TRAY_MAX + " icons. Remove one to add another."));
    var foot = el("div", "hl-tfoot");
    var rs = el("button", "hl-treset", "Use Most Visited"); rs.type = "button"; rs.disabled = !mine;
    rs.title = "Go back to the icons chosen in Edit mode under Look";
    rs.onclick = function () { trayReset(); TRAY.note = ""; dock(); trayDraw(); };
    foot.appendChild(rs);
    pop.appendChild(foot);
  }
  function trayMenu(tabs) {
    var w = TRAY.wrap;
    if (!w) {
      w = el("div"); w.id = "hl-tray-menu";
      var b = el("button"); b.type = "button"; b.innerHTML = DOTS_ICON;
      b.title = "Edit the quick launch icons"; b.setAttribute("aria-label", "Edit the quick launch icons"); b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false");
      var pop = el("div", "hl-traypop"); pop.hidden = true; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Quick launch icons");
      b.onclick = function () {
        if (trayOpen()) { trayClose(false); return; }
        w.classList.add("hl-open"); pop.hidden = false; b.setAttribute("aria-expanded", "true"); TRAY.note = "";
        trayDraw();
      };
      w.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && trayOpen()) { ev.stopPropagation(); trayClose(true); return; }
        if (pop.contains(ev.target)) ev.stopPropagation();
      });
      document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && trayOpen()) trayClose(false); });
      document.addEventListener("click", function (ev) { var path = ev.composedPath ? ev.composedPath() : []; if (trayOpen() && path.indexOf(w) < 0 && !w.contains(ev.target)) trayClose(false); });
      w.appendChild(b); w.appendChild(pop);
      TRAY.wrap = w; TRAY.btn = b; TRAY.pop = pop;
    }
    return w;
  }
  function dock() {
    var tabs = document.getElementById("tabs"), ul = document.getElementById("myTab");
    if (!tabs || !ul) return;
    remember();
    var list = trayList(), box = document.getElementById("hl-dock"), menu = trayMenu(tabs);
    if (!box) { box = el("nav"); box.id = "hl-dock"; box.setAttribute("aria-label", "Quick launch"); }
    if (!list) {
      box.hidden = true; menu.hidden = true;
      if (trayOpen()) trayClose(false);
      return;
    }
    var sig = list.map(function (c) { return (c.id || "l") + "|" + c.r.href + "|" + c.r.name; }).join("\n");
    if (box.getAttribute("data-sig") !== sig) {
      box.setAttribute("data-sig", sig);
      while (box.firstChild) box.removeChild(box.firstChild);
      list.forEach(function (c) {
        var a = el("a"), span = el("span", "hl-di");
        a.href = c.r.href; a.title = c.r.name; a.setAttribute("aria-label", c.r.name);
        if (c.id) a.setAttribute("data-id", c.id);
        if (c.r.target) a.target = c.r.target;
        a.rel = "noopener";
        trayIcon(span, c);
        a.appendChild(span);
        box.appendChild(a);
      });
    }
    var anchor = document.getElementById("hl-install"), fb = document.getElementById("hl-find"), bell = document.getElementById("hl-bell");
    if (!anchor || anchor.parentNode !== tabs) anchor = fb && fb.parentNode === tabs ? fb : bell && bell.parentNode === tabs ? bell : ul;
    after(box, anchor);
    after(menu, box);
    box.hidden = list.length === 0;
    menu.hidden = false;
  }

  /* Jellyfin card: leave out the Songs count. A small arrow on the card opens Jellyfin's own library inside it, beside Navidrome (and hides the card's numbers while it is open). */
  function jfOpen() { return lsGet("hl-jf-open") !== 0; }
  function jfLabel(b) {
    var on = jfOpen();
    b.setAttribute("aria-label", on ? "Close the Jellyfin library" : "Open the Jellyfin library");
    b.setAttribute("title", on ? "Close the Jellyfin library" : "Open the Jellyfin library");
    b.setAttribute("aria-expanded", on ? "true" : "false");
  }
  function jfButton(card) {
    var title = card.querySelector(".service-title");
    if (!title || title.querySelector(".hl-jf-toggle")) return;
    var b = el("button", "hl-shrink hl-jf-toggle");
    b.type = "button";
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var closing = jfOpen();
      lsSet("hl-jf-open", closing ? 0 : 1);
      if (closing) { var old = document.getElementById("hl-jf-frame"); if (old) old.remove(); }
      jellyfin();
      jfLabel(b);
      window.dispatchEvent(new Event("resize"));
    });
    jfLabel(b);
    title.appendChild(b);
  }
  function jellyfin() {
    var card = document.getElementById("jellyfin-card"), side = !!card && jfOpen(), root = document.documentElement;
    if (root.classList.contains("hl-jf-side") !== side) root.classList.toggle("hl-jf-side", side);
    if (!card) { jfPlace(); return; }
    all(".service-block", card).forEach(function (b) {
      var l = b.querySelector(".service-block-label"), tx = (l ? l.textContent : b.textContent).replace(/[\d.,]+/g, "").trim(), gone = /^songs?$/i.test(tx);
      if (b.classList.contains("hl-gone") !== gone) b.classList.toggle("hl-gone", gone);
    });
    jfButton(card);
    var sc = card.querySelector(".service-card"), fr = document.getElementById("hl-jf-frame");
    if (!side || !sc) { jfPlace(); return; }
    var a = card.querySelector("a[href]"), base = "";
    try { base = a ? new URL(a.href).origin : ""; } catch (e) { base = ""; }
    if (!base) return;
    /* The card is rebuilt each time the dashboard switches tabs, and a frame inside it would load Jellyfin again. So the card only holds an empty slot, and the
       frame itself lives outside the card and is laid over the slot (and moved out of sight while the slot is not there), the way the Navidrome player is kept. */
    var slot = document.getElementById("hl-jf-slot");
    if (!slot || slot.parentNode !== sc) { slot = slot || el("div"); slot.id = "hl-jf-slot"; sc.appendChild(slot); }
    if (!fr) {
      fr = el("div", "hl-away"); fr.id = "hl-jf-frame";
      var view = el("div", "hl-jf-view");
      var f = el("iframe"); f.title = "Jellyfin library"; f.setAttribute("allow", "fullscreen; autoplay"); f.src = base + "/web/index.html";
      var o = el("a", "hl-jf-open", "Open Jellyfin"); o.href = base + "/"; o.target = "_blank"; o.rel = "noopener";
      view.appendChild(f); fr.appendChild(view); fr.appendChild(o);
      document.body.appendChild(fr);
      if (window.ResizeObserver) new ResizeObserver(jfFit).observe(view);
    }
    jfPlace();
    jfFit();
  }
  function jfScroller(node) {
    for (var e = node; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      var o = window.getComputedStyle(e).overflowY;
      if (o === "auto" || o === "scroll" || e.hasAttribute("data-hl-locked")) return e;
    }
    return null;
  }
  /* Lay the frame over the slot, or move it out of sight when there is no slot on the page. Moving an iframe in the page loads it again, so it only changes
     parent when the scrolling box around the card changes. */
  function jfPlace() {
    var fr = document.getElementById("hl-jf-frame"), slot = document.getElementById("hl-jf-slot"), root = document.documentElement;
    if (!fr) return;
    var host = null, sc = null;
    if (slot && jfOpen() && !slot.closest(".hl-folded") && !root.classList.contains("hl-sliding")) {
      var r = slot.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) { host = r; sc = jfScroller(slot.parentElement); }
    }
    if (!host) { if (fr.className !== "hl-away") fr.className = "hl-away"; return; }
    var home = sc || document.body;
    if (fr.parentNode !== home) {
      if (sc && window.getComputedStyle(sc).position === "static") sc.style.position = "relative";
      home.appendChild(fr);
    }
    fr.className = "";
    fr.style.left = "0px";
    fr.style.top = "0px";
    var o = fr.getBoundingClientRect(), z = parseFloat(window.getComputedStyle(root).zoom) || 1;
    fr.style.cssText = "left:" + ((host.left - o.left) / z) + "px;top:" + ((host.top - o.top) / z) + "px;width:" + (host.width / z) + "px;height:" + (host.height / z) + "px;";
  }
  window.addEventListener("resize", jfPlace);
  window.setInterval(jfPlace, 500);
  /* The card is narrower than a desktop window, which makes Jellyfin switch to its small-screen layout. So Jellyfin is drawn at exactly JF_WIDE pixels and scaled to fit the card. The Jellyfin look step uses that width to hide the home slideshow in this box only (see JELLYFIN_BOX_CSS in the installer). */
  var JF_WIDE = 1137;
  function jfFit() {
    var v = document.querySelector("#hl-jf-frame .hl-jf-view"), f = v ? v.firstElementChild : null;
    if (!v || !f || !v.clientWidth || !v.clientHeight) return;
    var k = v.clientWidth / JF_WIDE;
    if (k < 0.6) k = 1;
    var w = Math.round(v.clientWidth / k), h = Math.round(v.clientHeight / k), sig = w + "x" + h;
    if (f.getAttribute("data-fit") === sig) return;
    f.setAttribute("data-fit", sig);
    f.style.width = w + "px";
    f.style.height = h + "px";
    f.style.transform = k !== 1 ? "scale(" + k.toFixed(4) + ")" : "";
  }

  /* Search palette (Ctrl+K). */
  var PAL = { box: null, input: null, list: null, items: [], shown: [], at: 0, from: null };
  var ICON_PAL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  function palItems() {
    var out = [];
    all(".service").forEach(function (li) {
      if (/^(stat|cal)-/.test(li.id) || /^(customize|terminal|watching|downloaders)-card$/.test(li.id)) return;
      var c = cardInfo(li), g = li.closest(".services-group"), gn = g ? g.querySelector(".service-group-name") : null;
      if (c && c.name) out.push({ name: c.name, group: gn ? gn.textContent.trim() : "Services", icon: c.icon, go: function () { c.a.click(); } });
    });
    all(".bookmark > a[href]").forEach(function (a) {
      var nm = a.querySelector(".bookmark-name"), ic = a.querySelector(".bookmark-icon"), g = a.closest(".bookmark-group"), gn = g ? g.querySelector(".bookmark-group-name") : null;
      var name = (nm ? nm.textContent : a.textContent).trim();
      if (name) out.push({ name: name, group: gn ? gn.textContent.trim() : "Links", icon: ic && ic.firstElementChild ? ic.firstElementChild : null, go: function () { a.click(); } });
    });
    all("#myTab button").forEach(function (b) {
      var name = b.textContent.trim();
      if (name) out.push({ name: "Go to " + name, group: "Tab", icon: null, go: function () { b.click(); } });
    });
    var p = el("a"); p.href = "https://" + window.location.hostname + ":1100/"; p.target = "_blank"; p.rel = "noopener";
    out.push({ name: "Open the control panel", group: "Customize", icon: null, go: function () { p.click(); } });
    return out;
  }
  function palScore(q, it) {
    if (!q) return 1;
    var n = it.name.toLowerCase(), i = n.indexOf(q);
    if (i === 0) return 100;
    if (i > 0) return 80 - Math.min(i, 30);
    if (it.group.toLowerCase().indexOf(q) >= 0) return 40;
    var j = 0, k;
    for (k = 0; k < n.length && j < q.length; k++) if (n.charAt(k) === q.charAt(j)) j++;
    return j === q.length ? 20 : 0;
  }
  function palDraw() {
    var q = PAL.input.value.trim().toLowerCase();
    var list = PAL.items.map(function (it) { return { it: it, s: palScore(q, it) }; }).filter(function (x) { return x.s > 0; });
    list.sort(function (a, b) { return b.s - a.s; });
    PAL.shown = list.slice(0, 40).map(function (x) { return x.it; });
    if (PAL.at >= PAL.shown.length) PAL.at = Math.max(0, PAL.shown.length - 1);
    var ul = PAL.list;
    while (ul.firstChild) ul.removeChild(ul.firstChild);
    if (!PAL.shown.length) { var none = el("li", "hl-pnone", "Nothing matches."); none.setAttribute("role", "presentation"); ul.appendChild(none); return; }
    PAL.shown.forEach(function (it, i) {
      var li = el("li"), ic = el("span", "hl-pi");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", i === PAL.at ? "true" : "false");
      if (it.icon) ic.appendChild(it.icon.cloneNode(true)); else ic.innerHTML = ICON_PAL;
      li.appendChild(ic);
      li.appendChild(el("span", "hl-pn", it.name));
      li.appendChild(el("span", "hl-pg", it.group));
      li.onmousemove = function () { if (PAL.at !== i) { PAL.at = i; palMark(); } };
      li.onclick = function () { palGo(i); };
      ul.appendChild(li);
    });
  }
  function palMark() {
    all("li", PAL.list).forEach(function (li, i) { li.setAttribute("aria-selected", i === PAL.at ? "true" : "false"); });
    var cur = PAL.list.children[PAL.at];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
  }
  function palClose() {
    if (!PAL.box || PAL.box.hidden) return;
    PAL.box.hidden = true;
    var f = PAL.from; PAL.from = null;
    if (f && f.focus) try { f.focus(); } catch (e) {  }
  }
  function palGo(i) {
    var it = PAL.shown[i];
    palClose();
    if (it) window.setTimeout(it.go, 0);
  }
  function palOpen() {
    if (!PAL.box) {
      var box = el("div"), card = el("div", "hl-pbox"), input = el("input"), ul = el("ul"), foot = el("div", "hl-pfoot");
      box.id = "hl-palette"; box.hidden = true;
      input.type = "text"; input.placeholder = "Search services, links and tabs"; input.setAttribute("aria-label", "Search"); input.setAttribute("role", "combobox"); input.setAttribute("autocomplete", "off"); input.spellcheck = false;
      ul.setAttribute("role", "listbox");
      foot.appendChild(el("span", "", "↑ ↓ to choose")); foot.appendChild(el("span", "", "Enter to open")); foot.appendChild(el("span", "", "Esc to close"));
      card.appendChild(input); card.appendChild(ul); card.appendChild(foot); box.appendChild(card);
      box.addEventListener("mousedown", function (e) { if (e.target === box) palClose(); });
      input.addEventListener("input", function () { PAL.at = 0; palDraw(); });
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") { e.preventDefault(); if (PAL.shown.length) { PAL.at = (PAL.at + 1) % PAL.shown.length; palMark(); } }
        else if (e.key === "ArrowUp") { e.preventDefault(); if (PAL.shown.length) { PAL.at = (PAL.at + PAL.shown.length - 1) % PAL.shown.length; palMark(); } }
        else if (e.key === "Enter") { e.preventDefault(); palGo(PAL.at); }
        else if (e.key === "Escape") { e.preventDefault(); palClose(); }
      });
      document.body.appendChild(box);
      PAL.box = box; PAL.input = input; PAL.list = ul;
    }
    var w = inner();
    ["--lk-accent", "--lk-ink", "--lk-shadow", "--lk-popbase", "--lk-hi", "--lk-popmuted", "--lk-font"].forEach(function (n) {
      var v = w ? tok(n, w) : "";
      if (v) PAL.box.style.setProperty(n, v); else PAL.box.style.removeProperty(n);
    });
    PAL.from = document.activeElement;
    PAL.items = palItems(); PAL.at = 0; PAL.input.value = "";
    palDraw();
    PAL.box.hidden = false;
    PAL.input.focus();
  }
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === "k") {
      e.preventDefault();
      if (PAL.box && !PAL.box.hidden) palClose(); else palOpen();
    }
  }, true);
  function find() {
    var tabs = document.getElementById("tabs"), box = document.getElementById("hl-find");
    if (!tabs || !document.getElementById("myTab")) return;
    if (!box) {
      box = el("div"); box.id = "hl-find";
      var b = el("button"); b.type = "button"; b.title = "Search (Ctrl+K)"; b.setAttribute("aria-label", "Search services, links and tabs"); b.innerHTML = ICON_PAL;
      b.onclick = function () { palOpen(); };
      box.appendChild(b);
    }
    after(box, document.getElementById("hl-bell") || document.getElementById("myTab"));
  }

  /* History for the small network graph (the control panel keeps the last hour in trends.json). */
  var TR = { data: null, at: 0, busy: false, stamp: 0 };
  function trendsLoad() {
    TR.busy = true;
    fetch("/images/trends.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (d) { TR.data = d; TR.stamp = d && d.updated ? d.updated : Date.now(); TR.busy = false; TR.at = Date.now(); soon(); })
      .catch(function () { TR.busy = false; TR.at = Date.now(); });
  }
  var SVGNS = "http://www.w3.org/2000/svg";
  function sparkPaths(vals, lo, hi) {
    var pts = [], n = vals.length, i;
    for (i = 0; i < n; i++) {
      if (typeof vals[i] !== "number") continue;
      pts.push([n > 1 ? i / (n - 1) * 100 : 0, 38 - (Math.max(lo, Math.min(hi, vals[i])) - lo) / (hi - lo) * 34]);
    }
    if (pts.length < 2) return null;
    var line = pts.map(function (p, k) { return (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    return { line: line, area: line + " L" + pts[pts.length - 1][0].toFixed(1) + " 40 L" + pts[0][0].toFixed(1) + " 40 Z" };
  }
  /* The system numbers in the header, drawn as gauges. The original widgets stay in the page (hidden) and are the source of the values. */
  var RING = 113.1, GT = {};
  function clean(s) { return s.replace(/\s+/g, " ").trim(); }
  function num(s) { var m = /(-?\d+(?:[.,]\d+)?)/.exec(s); return m ? parseFloat(m[1].replace(",", ".")) : NaN; }
  function barPct(item) { var b = item.querySelector('div[style*="width"]'), v = b ? parseFloat(b.style.width) : NaN; return isNaN(v) ? NaN : Math.max(0, Math.min(100, v)); }
  function size(s, word) { var m = new RegExp("([\\d.,]+\\s*[KMGTP]i?B)\\s*" + word, "i").exec(s); return m ? m[1].replace(/\s+/, " ") : ""; }
  function rate(s, arrow) { var m = new RegExp("([\\d.,]+)\\s*([KMGT]?i?B/s)\\s*" + arrow, "i").exec(s); return m ? m[1] + " " + m[2] : ""; }
  function tempColor(c) {
    var stops = [[45, 74, 222, 128], [70, 250, 204, 21], [90, 248, 90, 90]], i, a, b, k;
    if (isNaN(c) || c <= stops[0][0]) return stops[0].slice(1).join(",");
    for (i = 1; i < stops.length; i++) {
      if (c <= stops[i][0]) {
        a = stops[i - 1]; b = stops[i]; k = (c - a[0]) / (b[0] - a[0]);
        return [1, 2, 3].map(function (n) { return Math.round(a[n] + (b[n] - a[n]) * k); }).join(",");
      }
    }
    return stops[stops.length - 1].slice(1).join(",");
  }
  /* The names the person gave the two drives, from the saved look or from a preview in Edit mode. */
  var namesNow = null;
  window.addEventListener("hl-names", function (e) { namesNow = e.detail || null; });
  function driveNames() {
    if (namesNow) return namesNow;
    var w = document.getElementById("inner_wrapper"), cs = w ? window.getComputedStyle(w) : null;
    function one(k) { var v = cs ? (cs.getPropertyValue(k) || "").trim() : ""; return v.length >= 2 && v.charAt(0) === '"' && v.charAt(v.length - 1) === '"' ? v.slice(1, -1) : ""; }
    return { main: one("--hl-name-main"), backup: one("--hl-name-backup") };
  }
  function readStats() {
    var wrap = document.getElementById("widgets-wrap"), out = [];
    if (!wrap) return out;
    var kids = Array.prototype.filter.call(wrap.children, function (c) { return c.classList.contains("widget-container"); });
    kids.forEach(function (c) {
      var items = all(".information-widget-resource", c);
      if (!items.length) return;
      var last = c.lastElementChild, label = last && !last.querySelector(".information-widget-resource") && !last.classList.contains("information-widget-resource") ? clean(last.textContent) : "";
      var whole = clean(c.textContent);
      if (/network/i.test(label) || /B\/s/i.test(whole)) {
        var dn = rate(whole, "↓"), up = rate(whole, "↑");
        if (dn || up) out.push({ key: "net", kind: "net", name: "Network", down: dn, up: up });
        return;
      }
      if (/CPU|°|uptime/i.test(whole)) {
        items.forEach(function (it) {
          var tx = clean(it.textContent), p = barPct(it), v;
          if (/CPU/i.test(tx)) { v = num(tx); out.push({ key: "cpu", kind: "ring", name: "CPU", value: isNaN(v) ? "" : Math.round(v) + "%", pct: isNaN(p) ? v : p }); }
          else if (/°|temp/i.test(tx)) {
            v = num(tx); var f = /°\s*F/i.test(tx), lv = f ? (v - 32) * 5 / 9 : v;
            out.push({ key: "temp", kind: "ring", name: "Temperature", value: isNaN(v) ? "" : Math.round(v) + (f ? "°F" : "°C"), pct: lv, col: tempColor(lv) });
          } else if (/uptime/i.test(tx)) out.push({ key: "up", kind: "text", name: "Uptime", value: clean(tx.replace(/uptime/i, "")).replace(/(\d+[dhm])(?=\d)/g, "$1 ") });
          else { var fr = size(tx, "free") || size(tx, ""); out.push({ key: "mem", kind: "ring", name: "Memory", value: fr ? fr + " free" : clean(tx), pct: p }); }
        });
        return;
      }
      if (/no drive|not mounted|not connected/i.test(whole)) return;
      var free = size(whole, "free"), total = size(whole, "total"), pp = barPct(items[0]), N = driveNames(), was = label;
      /* A drive the person has renamed still counts as the one it was: the label is the name they typed, not the shipped one. */
      if (N.backup && label === N.backup) was = "Backup Pool"; else if (N.main && label === N.main) was = "Main Pool";
      var bak = /backup/i.test(was);
      if (free) out.push({ key: bak ? "bak" : "pool", kind: "ring", name: bak ? (N.backup || "Backup") : (label || "Storage"), value: free + " free", sub: total ? "of " + total : "", pct: pp, warn: pp >= 85, bad: pp >= 95 });
    });
    var order = { cpu: 1, mem: 2, temp: 3, pool: 4, bak: 5, net: 6, up: 7 };
    out.sort(function (x, y) { return (order[x.key] || 9) - (order[y.key] || 9); });
    return out;
  }
  function ringSvg() {
    var s = document.createElementNS(SVGNS, "svg"), t = document.createElementNS(SVGNS, "circle"), a = document.createElementNS(SVGNS, "circle");
    s.setAttribute("class", "hl-ring"); s.setAttribute("viewBox", "0 0 44 44"); s.setAttribute("aria-hidden", "true");
    [t, a].forEach(function (c, i) { c.setAttribute("cx", "22"); c.setAttribute("cy", "22"); c.setAttribute("r", "18"); c.setAttribute("class", i ? "a" : "t"); s.appendChild(c); });
    a.setAttribute("transform", "rotate(-90 22 22)"); a.setAttribute("stroke-dasharray", String(RING)); a.setAttribute("stroke-dashoffset", String(RING));
    return s;
  }
  /* A ring-sized badge for the gauges that have no ring (uptime, network), so every row's text starts in the same place on a phone. */
  var BADGE = { up: ["M22 13v9.5l6 4"], net: ["M16 14v16M16 30l-4.5-4.5M16 30l4.5-4.5", "M28 30V14M28 14l-4.5 4.5M28 14l4.5 4.5"] };
  function badgeSvg(key) {
    var s = document.createElementNS(SVGNS, "svg"), c = document.createElementNS(SVGNS, "circle");
    s.setAttribute("class", "hl-ic"); s.setAttribute("viewBox", "0 0 44 44"); s.setAttribute("aria-hidden", "true");
    c.setAttribute("cx", "22"); c.setAttribute("cy", "22"); c.setAttribute("r", "18"); c.setAttribute("class", "t"); s.appendChild(c);
    BADGE[key].forEach(function (d, i) { var p = document.createElementNS(SVGNS, "path"); p.setAttribute("d", d); p.setAttribute("class", key === "net" ? (i ? "u" : "d") : "g"); s.appendChild(p); });
    return s;
  }
  function netSpark() {
    var D = TR.data;
    if (!D || !D.rx || D.rx.length < 3) return null;
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("class", "hl-gs"); svg.setAttribute("viewBox", "0 0 100 40"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
    var made = 0;
    [[D.rx, "34,211,238"], [D.tx, "167,139,250"]].forEach(function (s) {
      var v = (s[0] || []).filter(function (x) { return typeof x === "number"; });
      if (v.length < 3) return;
      var p = sparkPaths(s[0], 0, Math.max(Math.max.apply(null, v) * 1.2, 1024));
      if (!p) return;
      var l = document.createElementNS(SVGNS, "path");
      l.setAttribute("d", p.line); l.setAttribute("class", "hl-sl"); l.style.stroke = "rgb(" + s[1] + ")";
      svg.appendChild(l); made++;
    });
    return made ? svg : null;
  }
  /* Docker charts on the Stats tab: processor and memory of every container, stacked, for the last hour. The control panel samples docker once a minute into docker-trends.json. */
  var DK = { data: null, at: 0, busy: false }, DK_COLORS = ["#5b8def", "#4fd1b0", "#f2b84b", "#e27d8b", "#9b7bea", "#6ec1e4", "#b5d96b", "#f08a4b", "#d98bd9", "#7fb0a8"], DK_OTHER = "#8892a8";
  function dockerLoad() {
    DK.busy = true;
    fetch("/images/docker-trends.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (d) { if (d && Array.isArray(d.t) && d.charts && d.charts.cpu && d.charts.mem) DK.data = d; })
      .catch(function () { /* keep what is shown */ })
      .then(function () { DK.busy = false; DK.at = Date.now(); soon(); });
  }
  function dkNice(v) { var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function dkPct(v) { return v === 0 ? "0%" : (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + "%"; }
  function dkBytes(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(b >= 10737418240 ? 0 : 1) + " GiB" : Math.round(b / 1048576) + " MiB"; }
  /* A container keeps the same color in both charts: the colors go out in alphabetical order of every name shown. */
  function dkColor(d, name) {
    if (name === "other") return DK_OTHER;
    if (!d.pal) { var all = {}; ["cpu", "mem"].forEach(function (k) { d.charts[k].names.forEach(function (n) { if (n !== "other") all[n] = 1; }); }); d.pal = Object.keys(all).sort(); }
    return DK_COLORS[Math.max(0, d.pal.indexOf(name)) % DK_COLORS.length];
  }
  /* The containers added together as "other" at one reading, biggest first. */
  function dkInside(c, j) {
    var rows = Object.keys(c.rest || {}).map(function (n) { return [n, (c.rest[n] || [])[j] || 0]; }).filter(function (r) { return r[1] > 0; });
    rows.sort(function (a, b) { return b[1] - a[1]; });
    return rows;
  }
  function dkSvg(tag, attrs) { var n = document.createElementNS(SVGNS, tag), k; for (k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function dkCard(d, title, key, fmt, floor, cap, note) {
    var card = el("div", "hl-dk-card"), n = d.t.length, c = d.charts[key], names = c.names, i, k;
    card.setAttribute("data-hl-graph", "docker-" + key);
    var totals = [];
    for (i = 0; i < n; i++) totals.push(names.reduce(function (a, nm) { return a + ((c.series[nm] || [])[i] || 0); }, 0));
    var top = Math.max(floor, Math.max.apply(null, totals) * 1.12), ymax = Math.min(cap || Infinity, dkNice(top));
    var head = el("div", "hl-dk-head"), now = totals[n - 1] || 0;
    head.appendChild(el("b", "", title));
    head.appendChild(el("span", "hl-dk-now", fmt(now)));
    if (note) head.appendChild(el("small", "", note));
    card.appendChild(head);
    var plot = el("div", "hl-dk-plot"), svg = dkSvg("svg", { viewBox: "0 0 1000 100", preserveAspectRatio: "none", "aria-hidden": "true" }), below = [];
    for (i = 0; i < n; i++) below.push(0);
    names.forEach(function (nm) {
      var vals = c.series[nm] || [], up = [], top2 = [], bot = [];
      for (i = 0; i < n; i++) { up.push(below[i] + (vals[i] || 0)); }
      for (i = 0; i < n; i++) { var x = (n > 1 ? i / (n - 1) * 1000 : 0).toFixed(1); top2.push(x + " " + (100 - Math.min(up[i], ymax) / ymax * 100).toFixed(2)); bot.push(x + " " + (100 - Math.min(below[i], ymax) / ymax * 100).toFixed(2)); }
      var path = dkSvg("path", { d: "M" + top2.join(" L") + " L" + bot.reverse().join(" L") + " Z", fill: dkColor(d, nm), "fill-opacity": "0.8", stroke: dkColor(d, nm), "stroke-width": "1.2", "vector-effect": "non-scaling-stroke" });
      svg.appendChild(path);
      below = up;
    });
    [0, 50, 100].forEach(function (y) { svg.appendChild(dkSvg("line", { x1: 0, x2: 1000, y1: y, y2: y, class: "hl-dk-grid", "vector-effect": "non-scaling-stroke" })); });
    plot.appendChild(svg);
    [[0, 0], [50, ymax / 2], [100, ymax]].forEach(function (p) { var l = el("span", "hl-dk-y", fmt(p[1])); l.style.bottom = p[0] + "%"; plot.appendChild(l); });
    var line = el("div", "hl-dk-line"), tip = el("div", "hl-dk-tip");
    line.hidden = tip.hidden = true;
    plot.appendChild(line); plot.appendChild(tip);
    plot.addEventListener("mousemove", function (e) {
      var r = plot.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), j = Math.round(f * (n - 1)), when = new Date(d.t[j] * 1000);
      line.style.left = (n > 1 ? j / (n - 1) * 100 : 0) + "%"; line.hidden = tip.hidden = false;
      tip.textContent = "";
      tip.appendChild(el("b", "", when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + "  ·  " + fmt(totals[j])));
      /* Biggest first, so the list reads from the container using the most down to the least. */
      names.slice().sort(function (x, y) { return ((c.series[y] || [])[j] || 0) - ((c.series[x] || [])[j] || 0); }).forEach(function (nm) {
        var v = (c.series[nm] || [])[j] || 0, row = el("div", "hl-dk-row"), dot = el("i");
        dot.style.background = dkColor(d, nm);
        row.appendChild(dot); row.appendChild(el("span", "", nm)); row.appendChild(el("em", "", fmt(v)));
        tip.appendChild(row);
        if (nm === "other") {
          var ins = dkInside(c, j);
          ins.slice(0, 6).forEach(function (r) { var sub = el("div", "hl-dk-sub"); sub.appendChild(el("span", "", r[0])); sub.appendChild(el("em", "", fmt(r[1]))); tip.appendChild(sub); });
          if (ins.length > 6) tip.appendChild(el("div", "hl-dk-sub", "+ " + (ins.length - 6) + " more"));
        }
      });
      tip.style.left = (f > 0.6 ? "auto" : "calc(" + f * 100 + "% + 14px)"); tip.style.right = (f > 0.6 ? "calc(" + (100 - f * 100) + "% + 14px)" : "auto");
    });
    plot.addEventListener("mouseleave", function () { line.hidden = tip.hidden = true; });
    card.appendChild(plot);
    var ax = el("div", "hl-dk-x"), span = Math.round((d.t[n - 1] - d.t[0]) / 60);
    ax.appendChild(el("span", "", span > 0 ? span + " min ago" : "")); ax.appendChild(el("span", "", "now"));
    card.appendChild(ax);
    return card;
  }
  function dkDraw(box, d) {
    box.textContent = "";
    if (!d || d.t.length < 2) {
      box.appendChild(el("p", "hl-dk-empty", d ? "Collecting data. The Docker charts fill in over the next hour." : DK.at ? "No Docker data yet. The control panel writes it once a minute, a minute after it starts." : "Loading Docker usage…"));
      return;
    }
    var cores = d.cores || 1, ageMin = Math.round((Date.now() / 1000 - d.updated) / 60);
    box.appendChild(dkCard(d, "Docker CPU", "cpu", dkPct, 5, 100, "of all " + cores + " cores" + (ageMin > 5 ? " · last sample " + ageMin + " min ago" : "")));
    box.appendChild(dkCard(d, "Docker memory", "mem", dkBytes, 268435456, 0, ""));
  }
  /* The four charts sit in one box, so each can be moved and sized on its own (Edit mode). The two sections that draw them stay in it as they are, without a box of their own. */
  function graphsBox(lg) {
    var gw = document.getElementById("hl-graphs");
    if (!gw) { gw = el("section"); gw.id = "hl-graphs"; gw.setAttribute("aria-label", "Charts"); }
    if (gw.parentNode !== lg.parentNode || gw.nextSibling !== lg) lg.parentNode.insertBefore(gw, lg);
    return gw;
  }
  /* While the grid editor has the charts in its own list, they are not drawn again: the new cards would be put beside the ones being arranged. The next reading is drawn once Edit mode is closed. */
  function chartsHeld() { return !!document.querySelector("#hl-graphs > .hl-gcharts"); }
  function dockerCharts() {
    var lg = document.getElementById("layout-groups"), box = document.getElementById("hl-docker");
    var on = lg && lg.parentNode && lg.querySelector("li[id^='stat-']");
    if (!on) { if (box && !box.hidden) box.hidden = true; var off = document.getElementById("hl-graphs"); if (off && !off.hidden) off.hidden = true; return; }
    if (!box) { box = el("section"); box.id = "hl-docker"; box.setAttribute("aria-label", "Docker usage"); }
    var gw = graphsBox(lg);
    if (gw.hidden) gw.hidden = false;
    if (box.parentNode !== gw) gw.appendChild(box);
    if (box.hidden) box.hidden = false;
    if (!DK.busy && Date.now() - DK.at > 60000) dockerLoad();
    var key = DK.data ? DK.data.updated + ":" + DK.data.t.length : DK.at ? "none" : "wait";
    if (box.getAttribute("data-key") !== key && !chartsHeld()) { box.setAttribute("data-key", key); dkDraw(box, DK.data); }
  }
  /* Drive and processor temperature, and Jellyfin plays per day, drawn from history.json. homelab-stats writes it every 15 minutes: the temperature chart needs two readings; the plays come from Jellyfin's activity log. */
  var HX = { data: null, at: 0, busy: false }, HX_TEMP = ["#f08a4b", "#5b8def", "#4fd1b0", "#f2b84b", "#9b7bea", "#e27d8b", "#6ec1e4", "#b5d96b"];
  function hxLoad() {
    HX.busy = true;
    fetch("/images/history.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (d) { if (d && Array.isArray(d.t)) HX.data = d; })
      .catch(function () { /* keep what is shown */ })
      .then(function () { HX.busy = false; HX.at = Date.now(); soon(); });
  }
  function hxDeg(v) { return Math.round(v) + "°C"; }
  function hxInt(v) { return String(Math.round(v)); }
  function hxAgo(sec) { var h = sec / 3600; return h < 48 ? Math.max(1, Math.round(h)) + " h ago" : Math.round(h / 24) + " days ago"; }
  function hxDay(s, long) { return new Date(s + "T12:00:00").toLocaleDateString([], long ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric" }); }
  function hxReal(v) { return typeof v === "number" && isFinite(v); }
  function hxCount(a) { return (a || []).filter(hxReal).length; }
  /* One chart card. o.kind is "line", "area" (smooth lines with the area under them) or "bars"; o.series is [{name, color, vals}]; o.title2(j) heads the hover box. */
  function hxCard(o) {
    var card = el("div", "hl-dk-card"), n = o.n, i, span = o.ymax - o.ymin;
    card.setAttribute("data-hl-graph", o.id);
    var head = el("div", "hl-dk-head");
    head.appendChild(el("b", "", o.title)); head.appendChild(el("span", "hl-dk-now", o.now));
    if (o.note) head.appendChild(el("small", "", o.note));
    card.appendChild(head);
    var key = el("div", "hl-hx-key");
    o.series.forEach(function (s) { var k = el("span"), dot = el("i"); dot.style.background = s.color; k.appendChild(dot); k.appendChild(document.createTextNode(s.name)); key.appendChild(k); });
    card.appendChild(key);
    function y(v) { return (100 - (Math.min(Math.max(v, o.ymin), o.ymax) - o.ymin) / span * 100).toFixed(2); }
    var plot = el("div", "hl-dk-plot"), svg = dkSvg("svg", { viewBox: "0 0 1000 100", preserveAspectRatio: "none", "aria-hidden": "true" });
    [0, 50, 100].forEach(function (g) { svg.appendChild(dkSvg("line", { x1: 0, x2: 1000, y1: g, y2: g, class: "hl-dk-grid", "vector-effect": "non-scaling-stroke" })); });
    if (o.kind === "bars") {
      var below = [], bw = 1000 / n * 0.62;
      for (i = 0; i < n; i++) below.push(0);
      o.series.forEach(function (s) {
        for (i = 0; i < n; i++) {
          var v = s.vals[i];
          if (!hxReal(v) || v <= 0) continue;
          var top = below[i] + v, x = (i + 0.5) / n * 1000 - bw / 2;
          svg.appendChild(dkSvg("rect", { x: x.toFixed(1), y: y(top), width: bw.toFixed(1), height: (y(below[i]) - y(top)).toFixed(2), fill: s.color, "fill-opacity": "0.85" }));
          below[i] = top;
        }
      });
    } else if (o.kind === "area") {
      o.series.forEach(function (s) {
        var pts = [];
        for (i = 0; i < n; i++) if (hxReal(s.vals[i])) pts.push([n > 1 ? i / (n - 1) * 1000 : 0, parseFloat(y(s.vals[i]))]);
        if (pts.length < 2) return;
        var d = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(2);
        for (i = 1; i < pts.length; i++) { var mid = (pts[i - 1][0] + pts[i][0]) / 2; d += " C" + mid.toFixed(1) + " " + pts[i - 1][1].toFixed(2) + " " + mid.toFixed(1) + " " + pts[i][1].toFixed(2) + " " + pts[i][0].toFixed(1) + " " + pts[i][1].toFixed(2); }
        svg.appendChild(dkSvg("path", { d: d + " L" + pts[pts.length - 1][0].toFixed(1) + " 100 L" + pts[0][0].toFixed(1) + " 100 Z", fill: s.color, "fill-opacity": "0.16", stroke: "none" }));
        svg.appendChild(dkSvg("path", { d: d, fill: "none", stroke: s.color, "stroke-width": "1.7", "stroke-linejoin": "round", "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }));
      });
    } else {
      o.series.forEach(function (s) {
        var d = "", run = 0;
        for (i = 0; i < n; i++) {
          var v = s.vals[i];
          if (!hxReal(v)) { run = 0; continue; }
          d += (run ? " L" : " M") + (n > 1 ? i / (n - 1) * 1000 : 0).toFixed(1) + " " + y(v); run++;
        }
        if (d) svg.appendChild(dkSvg("path", { d: d, fill: "none", stroke: s.color, "stroke-width": "1.7", "stroke-linejoin": "round", "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }));
      });
    }
    plot.appendChild(svg);
    [0, 50, 100].forEach(function (p) { var l = el("span", "hl-dk-y", o.fmt(o.ymin + span * p / 100)); l.style.bottom = p + "%"; plot.appendChild(l); });
    var line = el("div", "hl-dk-line"), tip = el("div", "hl-dk-tip");
    line.hidden = tip.hidden = true;
    plot.appendChild(line); plot.appendChild(tip);
    plot.addEventListener("mousemove", function (e) {
      var r = plot.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      var j = o.kind === "bars" ? Math.min(n - 1, Math.floor(f * n)) : Math.round(f * (n - 1));
      line.style.left = (o.kind === "bars" ? (j + 0.5) / n : n > 1 ? j / (n - 1) : 0) * 100 + "%"; line.hidden = tip.hidden = false;
      tip.textContent = "";
      tip.appendChild(el("b", "", o.title2(j)));
      o.series.forEach(function (s) {
        var row = el("div", "hl-dk-row"), dot = el("i");
        dot.style.background = s.color;
        row.appendChild(dot); row.appendChild(el("span", "", s.name)); row.appendChild(el("em", "", hxReal(s.vals[j]) ? o.fmt(s.vals[j]) : "–"));
        tip.appendChild(row);
      });
      tip.style.left = (f > 0.6 ? "auto" : "calc(" + f * 100 + "% + 14px)"); tip.style.right = (f > 0.6 ? "calc(" + (100 - f * 100) + "% + 14px)" : "auto");
    });
    plot.addEventListener("mouseleave", function () { line.hidden = tip.hidden = true; });
    card.appendChild(plot);
    var ax = el("div", "hl-dk-x");
    ax.appendChild(el("span", "", o.x0)); ax.appendChild(el("span", "", o.x1));
    card.appendChild(ax);
    return card;
  }
  function hxWait(id, title, text) {
    var card = el("div", "hl-dk-card"), head = el("div", "hl-dk-head");
    card.setAttribute("data-hl-graph", id);
    head.appendChild(el("b", "", title));
    card.appendChild(head); card.appendChild(el("p", "hl-hx-wait", text));
    return card;
  }
  function hxDraw(box, d) {
    box.textContent = "";
    if (!d) { box.appendChild(el("p", "hl-dk-empty", HX.at ? "No history yet. The stats job writes it every 15 minutes (or run sudo homelab-stats)." : "Loading history…")); return; }
    var n = d.t.length;
    /* Temperature: the processor and every drive that gave a reading. */
    var temps = [], hot = 0;
    if (hxCount(d.cpu) > 1) temps.push({ name: "CPU", color: HX_TEMP[0], vals: d.cpu });
    Object.keys(d.drives || {}).sort().forEach(function (nm) { if (hxCount(d.drives[nm]) > 1) temps.push({ name: nm, color: HX_TEMP[1 + hot++ % (HX_TEMP.length - 1)], vals: d.drives[nm] }); });
    if (n < 2 || !temps.length) box.appendChild(hxWait("temp", "Temperature", "Collecting data. A reading is taken every 15 minutes."));
    else {
      var all = [];
      temps.forEach(function (s) { s.vals.forEach(function (v) { if (hxReal(v)) all.push(v); }); });
      var lo = Math.floor((Math.min.apply(null, all) - 2) / 5) * 5, hi = Math.ceil((Math.max.apply(null, all) + 2) / 5) * 5;
      hi = lo + Math.max(20, Math.ceil((hi - lo) / 10) * 10);
      var cpuNow = d.cpu.filter(hxReal).pop();
      box.appendChild(hxCard({ id: "temp", title: "Temperature", now: hxReal(cpuNow) ? "CPU " + hxDeg(cpuNow) : "Drives", note: "", kind: "line", n: n, series: temps, ymin: lo, ymax: hi, fmt: hxDeg,
        title2: function (j) { return new Date(d.t[j] * 1000).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }); }, x0: hxAgo(d.t[n - 1] - d.t[0]), x1: "now" }));
    }
    /* Jellyfin plays per day, from Jellyfin's activity log. */
    var plays = Array.isArray(d.plays) ? d.plays : [], title = "Jellyfin plays per day";
    var keys = [["movies", "Movies", "#f2b84b"], ["shows", "Shows", "#4fd1b0"]];
    if (plays.length < 2) { box.appendChild(hxWait("plays", title, "No Jellyfin data yet. It arrives with the next stats run (sudo homelab-stats shows why if it does not).")); return; }
    var m = plays.length, series = keys.map(function (k) { return { name: k[1], color: k[2], vals: plays.map(function (a) { return a[k[0]]; }) }; });
    var most = Math.max.apply(null, [0].concat.apply([], series.map(function (sr) { return sr.vals.filter(hxReal); })));
    var week = plays.slice(-7).reduce(function (t, a) { return t + keys.reduce(function (u, k) { return u + (hxReal(a[k[0]]) ? a[k[0]] : 0); }, 0); }, 0);
    box.appendChild(hxCard({ id: "plays", title: title, now: week + " this week", note: "last " + m + " days", kind: "area", n: m, series: series, ymin: 0, ymax: Math.max(4, Math.ceil(most / 4) * 4), fmt: hxInt,
      title2: function (j) { return hxDay(plays[j].day, true); }, x0: hxDay(plays[0].day), x1: "today" }));
  }
  function historyCharts() {
    var lg = document.getElementById("layout-groups"), box = document.getElementById("hl-history");
    var on = lg && lg.parentNode && lg.querySelector("li[id^='stat-']");
    if (!on) { if (box && !box.hidden) box.hidden = true; return; }
    if (!box) { box = el("section"); box.id = "hl-history"; box.setAttribute("aria-label", "Temperature and library activity"); }
    var gw = graphsBox(lg), dk = document.getElementById("hl-docker");
    if (box.parentNode !== gw || (dk && dk.parentNode === gw && box.nextSibling !== dk)) gw.insertBefore(box, dk && dk.parentNode === gw ? dk : null);
    if (box.hidden) box.hidden = false;
    if (!HX.busy && Date.now() - HX.at > 60000) hxLoad();
    var key = HX.data ? HX.data.updated + ":" + HX.data.t.length : HX.at ? "none" : "wait";
    if (box.getAttribute("data-key") !== key && !chartsHeld()) { box.setAttribute("data-key", key); hxDraw(box, HX.data); }
  }
  /* On the Stats tab, a tile alone (or with one other) in the last row of its group stretches over the empty places, so no hole is left at the end of a row. */
  function fillRows() {
    all(".services-list").forEach(function (ul) {
      if (!ul.querySelector("li[id^='stat-']")) return;
      /* Take the stretch off first: a tile that spans too far makes the grid add columns of its own, and those must not be counted. */
      Array.prototype.forEach.call(ul.children, function (li) { if (li.getAttribute("data-hl-span")) { li.style.gridColumn = ""; li.removeAttribute("data-hl-span"); } });
      var cs = window.getComputedStyle(ul), cols = cs.display === "grid" ? cs.gridTemplateColumns.split(/\s+/).filter(function (t) { return /^[\d.]/.test(t); }).length : 0;
      var items = Array.prototype.filter.call(ul.children, function (li) { return li.tagName === "LI" && li.offsetParent !== null; }), last = items[items.length - 1];
      var span = last && cols > 1 ? cols - (items.length - 1) % cols : 1;
      if (span > 1) { last.style.gridColumn = "span " + span; last.setAttribute("data-hl-span", "1"); }
    });
  }
  function stats() {
    var wrap = document.getElementById("widgets-wrap");
    if (!wrap) return;
    var model = readStats(), box = document.getElementById("hl-stats");
    if (!model.length) { wrap.classList.remove("hl-stats-on"); if (box) box.hidden = true; return; }
    if (!box) { box = el("div"); box.id = "hl-stats"; }
    if (box.parentNode !== wrap) wrap.appendChild(box);
    box.hidden = false;
    wrap.classList.add("hl-stats-on");
    var seen = {};
    model.forEach(function (m, i) {
      seen[m.key] = true;
      var t = GT[m.key];
      if (!t || !t.node.parentNode) {
        var n = el("div", "hl-g hl-g-" + m.key), tx = el("div", "hl-gt"), nm = el("span", "hl-gn"), vl = el("span", "hl-gv"), sb = el("span", "hl-gs2");
        t = GT[m.key] = { node: n, nm: nm, vl: vl, sb: sb, ring: null, sig: "" };
        if (m.kind === "ring") { t.ring = ringSvg(); n.appendChild(t.ring); }
        else if (BADGE[m.key]) n.appendChild(badgeSvg(m.key));
        tx.appendChild(nm); tx.appendChild(vl); tx.appendChild(sb); n.appendChild(tx);
        if (m.kind === "net") { t.spark = null; t.tx = tx; }
      }
      var sig = JSON.stringify(m) + "|" + (m.kind === "net" ? TR.stamp : "");
      if (t.sig !== sig) {
        t.sig = sig;
        t.nm.textContent = m.name;
        if (m.kind === "net") {
          t.vl.textContent = "";
          t.vl.appendChild(el("i", "", "↓")); t.vl.appendChild(document.createTextNode(" " + (m.down || "0") + "  "));
          var up = el("i", "u", "↑"); t.vl.appendChild(up); t.vl.appendChild(document.createTextNode(" " + (m.up || "0")));
          if (t.spark && t.spark.parentNode) t.spark.parentNode.removeChild(t.spark);
          t.spark = netSpark();
          if (t.spark) t.node.appendChild(t.spark);
        } else { t.vl.textContent = m.value || ""; }
        t.sb.textContent = m.sub || ""; t.sb.hidden = !m.sub;
        t.node.classList.toggle("hl-warn", !!m.warn && !m.bad); t.node.classList.toggle("hl-bad", !!m.bad);
        if (m.col) t.node.style.setProperty("--g", m.col); else t.node.style.removeProperty("--g");
        if (t.ring) {
          var p = typeof m.pct === "number" && !isNaN(m.pct) ? Math.max(0, Math.min(100, m.pct)) : 0;
          t.ring.querySelector(".a").setAttribute("stroke-dashoffset", String((RING * (1 - p / 100)).toFixed(1)));
        }
      }
      if (box.children[i] !== t.node) box.insertBefore(t.node, box.children[i] || null);
    });
    Object.keys(GT).forEach(function (k) { if (!seen[k]) { if (GT[k].node.parentNode) GT[k].node.parentNode.removeChild(GT[k].node); delete GT[k]; } });
    /* The plain header is hidden by the style sheet until the gauges hold real numbers (it shows anyway after 4 seconds). */
    if (!document.documentElement.classList.contains("hl-ready") && /\d/.test(box.textContent)) document.documentElement.classList.add("hl-ready");
  }

  /* Numbers count up to their value when they first show, and glide to a new value when it changes. */
  var NUM = /^(\D*?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(\D*)$/;
  function parseNum(t) {
    var m = NUM.exec(t);
    if (!m || t.length > 24) return null;
    return { pre: m[1], val: parseFloat(m[2].replace(/,/g, "") + (m[3] || "")), dec: m[3] ? m[3].length - 1 : 0, comma: m[2].indexOf(",") >= 0, post: m[4] };
  }
  function fmtNum(p, v) {
    var s = v.toFixed(p.dec);
    if (p.comma) { var a = s.split("."); a[0] = a[0].replace(/\B(?=(\d{3})+(?!\d))/g, ","); s = a.join("."); }
    return p.pre + s + p.post;
  }
  function tween(node, from, p, final, st) {
    var t0 = Date.now(), dur = 700;
    st.run = true;
    (function frame() {
      var k = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      if (!node.parentNode) { st.run = false; return; }
      if (k >= 1) { node.nodeValue = final; st.last = final; st.run = false; return; }
      node.nodeValue = fmtNum(p, from + (p.val - from) * e);
      window.requestAnimationFrame(frame);
    })();
  }
  function counting() {
    var mv = moving();
    all('.service .service-block, #information-widgets .information-widget-resource').forEach(function (b) {
      if (b.closest("#navidrome-card")) return;
      var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) {
        var t = n.nodeValue, st = n.__hl;
        var shown = !!n.parentNode && !!n.parentNode.offsetParent;
        if (!st) st = n.__hl = { last: t, run: false, pending: true, hid: !shown };
        if (st.run) continue;
        var p = parseNum(t);
        if (!p || !mv) { st.last = t; st.pending = false; continue; }
        if (t !== st.last) {
          var old = parseNum(st.last);
          st.last = t; st.pending = false;
          if (old && old.pre === p.pre && old.post === p.post && shown) tween(n, old.val, p, t, st);
        } else if (st.pending && shown) {
          st.pending = false;
          if (p.val !== 0 && (st.hid || Date.now() - T0 < 8000)) tween(n, 0, p, t, st);
        }
      }
    });
  }

  /* Continue watching: what is half-watched in Jellyfin, as a row of posters on the Home tab. homelab-stats writes watching.json every minute and watching-posters.json (small pictures, fetched only when a new title appears). */
  var WT = { data: null, posters: {}, at: 0, busy: false }, WT_STALE = 30 * 60 * 1000;
  function wtLoad() {
    WT.busy = true;
    fetch("/images/watching.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no file"); return r.json(); })
      .then(function (d) {
        if (!d || !Array.isArray(d.items)) return;
        WT.data = d;
        if (!d.items.some(function (i) { return i.poster && !WT.posters[i.poster]; })) return;
        return fetch("/images/watching-posters.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (p) {
          if (p && typeof p === "object") Object.keys(p).forEach(function (k) { if (typeof p[k] === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p[k])) WT.posters[k] = p[k]; });
        });
      })
      .catch(function () { /* keep what is shown */ })
      .then(function () { WT.busy = false; WT.at = Date.now(); soon(); });
  }
  function wtLeft(min) { return min >= 60 ? Math.floor(min / 60) + " h " + (min % 60 ? (min % 60) + " min " : "") + "left" : min + " min left"; }
  function wtLink(d, id) {
    var base = typeof d.link === "string" && /^https?:\/\/[^\s"'<>]+$/.test(d.link) ? d.link.replace(/\/+$/, "") : "";
    if (!base || typeof id !== "string" || !/^[0-9a-fA-F-]{32,36}$/.test(id)) return "";
    return base + "/web/#/details?id=" + id + (typeof d.server === "string" && /^[0-9a-fA-F-]{32,36}$/.test(d.server) ? "&serverId=" + d.server : "");
  }
  function wtDraw(box, d) {
    box.textContent = "";
    var head = el("div", "hl-wt-head");
    head.appendChild(el("b", "", "Continue Watching"));
    if (d.user) head.appendChild(el("span", "hl-wt-user", d.user));
    box.appendChild(head);
    var row = el("div", "hl-wt-row");
    row.setAttribute("role", "list");
    // Nothing to continue: one empty tile of the same size as a poster, so the card keeps its height.
    if (!d.items.length) {
      var none = el("div", "hl-wt-card hl-wt-none"), ph = el("span", "hl-wt-art");
      none.setAttribute("role", "listitem");
      ph.appendChild(el("span", "hl-wt-ph", "-"));
      none.appendChild(ph);
      none.appendChild(el("b", "hl-wt-title", "Nothing to continue"));
      none.appendChild(el("small", "hl-wt-sub", "Titles you start in Jellyfin show here"));
      row.appendChild(none);
    }
    d.items.forEach(function (it) {
      var href = wtLink(d, it.id), card = el(href ? "a" : "div", "hl-wt-card"), art = el("span", "hl-wt-art"), pic = WT.posters[it.poster];
      card.setAttribute("role", "listitem");
      if (href) { card.setAttribute("href", href); card.setAttribute("target", "_blank"); card.setAttribute("rel", "noopener noreferrer"); }
      if (pic) { var img = document.createElement("img"); img.alt = ""; img.src = pic; img.setAttribute("decoding", "async"); art.appendChild(img); }
      else art.appendChild(el("span", "hl-wt-ph", String(it.title || "?").charAt(0).toUpperCase()));
      var pct = Math.max(0, Math.min(100, Number(it.pct) || 0));
      if (pct > 0) { var bar = el("span", "hl-wt-bar"), fill = document.createElement("i"); fill.style.width = pct + "%"; bar.appendChild(fill); art.appendChild(bar); }
      card.appendChild(art);
      card.appendChild(el("b", "hl-wt-title", String(it.title || "")));
      if (it.sub) card.appendChild(el("small", "hl-wt-sub", String(it.sub)));
      if (typeof it.left === "number" && it.left > 0) card.appendChild(el("small", "hl-wt-left", wtLeft(it.left)));
      card.title = String(it.title || "") + (it.sub ? " - " + it.sub : "") + (pct ? " (" + Math.round(pct) + "% watched)" : "");
      row.appendChild(card);
    });
    box.appendChild(row);
  }
  /* The row lives inside the Continue Watching card (id watching-card), so it sits wherever that card was placed in Edit mode. It is the first child of the card, where the box of a card is, so a saved layout gives it the size of the card. With nothing to show, the card stays at its size and shows one empty tile (edit-mode-74: hiding it left a gap in a saved layout). */
  function watching() {
    var li = document.getElementById("watching-card"), box = document.getElementById("hl-watching");
    if (!li) return;
    if (!WT.busy && Date.now() - WT.at > 60000) wtLoad();
    var d = WT.data, fresh = d && d.items.length && typeof d.updated === "number" && Date.now() - d.updated * 1000 < WT_STALE;
    if (li.classList.contains("hl-gone")) li.classList.remove("hl-gone");
    if (!box || box.parentNode !== li) { box = el("div"); box.id = "hl-watching"; box.setAttribute("aria-label", "Continue watching"); }
    if (li.firstChild !== box) li.insertBefore(box, li.firstChild);
    var key = fresh ? JSON.stringify([d.user, d.link, d.server, d.items]) + "|" + d.items.filter(function (i) { return WT.posters[i.poster]; }).length : "none";
    if (box.getAttribute("data-key") !== key) { box.setAttribute("data-key", key); wtDraw(box, fresh ? d : { items: [] }); }
  }

  /* Downloaders: a closed dropdown row (the downloaders-card) in the media list. While it is closed the apps in DL_APPS are hidden. The choice is kept in this browser. */
  var DL_APPS = ["metube-card", "downtify-card"];
  var dlMem = null;
  function dlChoice(v) {
    if (v === undefined) { try { return window.localStorage.getItem("hl-downloaders") || dlMem; } catch (e) { return dlMem; } }
    dlMem = v;
    try { window.localStorage.setItem("hl-downloaders", v); } catch (e) {  }
    return null;
  }
  /* Open or close the dropdown with the row staying where it is, so the apps and everything below them move down or up. The browser would otherwise scroll the page to keep a card further down in place. */
  function dlToggle(box) {
    var root = document.documentElement, top = box.getBoundingClientRect().top;
    root.style.overflowAnchor = "none";
    dlChoice(dlChoice() === "open" ? "closed" : "open");
    downloaders();
    var moved = box.getBoundingClientRect().top - top;
    if (moved) window.scrollBy({ top: moved, left: 0, behavior: "instant" });
    window.requestAnimationFrame(function () { root.style.removeProperty("overflow-anchor"); });
  }
  function downloaders() {
    var li = document.getElementById("downloaders-card"), box = document.getElementById("hl-downloaders");
    var apps = DL_APPS.map(function (id) { return document.getElementById(id); }).filter(function (a) { return a && li && a.parentNode === li.parentNode; });
    var shut = !!li && apps.length > 0 && dlChoice() !== "open";
    DL_APPS.forEach(function (id) {
      var a = document.getElementById(id);
      if (a && a.classList.contains("hl-dl-shut") !== (shut && apps.indexOf(a) >= 0)) a.classList.toggle("hl-dl-shut", shut && apps.indexOf(a) >= 0);
    });
    if (!li) return;
    if (li.classList.contains("hl-gone") === !!apps.length) li.classList.toggle("hl-gone", !apps.length);
    if (!apps.length) return;
    if (!box || box.parentNode !== li) {
      box = el("button", "hl-dl-head"); box.id = "hl-downloaders"; box.type = "button";
      box.appendChild(el("span", "hl-dl-chev")); box.appendChild(el("b", "", "Downloaders")); box.appendChild(el("span", "hl-dl-count"));
      box.addEventListener("click", function () { dlToggle(box); });
    }
    // The row is the first child of its card, where the box of a card is, so a saved layout sizes it like a card.
    if (li.firstChild !== box) li.insertBefore(box, li.firstChild);
    var n = apps.length + (apps.length === 1 ? " app" : " apps");
    if (box.lastChild.textContent !== n) box.lastChild.textContent = n;
    if (box.getAttribute("aria-expanded") !== String(!shut)) box.setAttribute("aria-expanded", String(!shut));
  }

  function run() {
    queued = false;
    dots(); waiting(); hello(); dock(); find(); jellyfin(); stats(); dockerCharts(); historyCharts(); fillRows(); counting(); watching(); downloaders(); fitPops();
    if (!TR.busy && Date.now() - TR.at > 30000) trendsLoad();
  }
  function soon() { if (!queued) { queued = true; window.requestAnimationFrame(run); } }
  soon();
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  window.setInterval(soon, 3000);
})();
/* <<< homelab extras <<< */

/* >>> homelab panel >>> */
(function () {
  var STYLE_ID = "hl-live-look";
  var BLUR_PX = { none: 0, sm: 4, md: 12, lg: 16, xl: 24, "2xl": 40, "3xl": 64 };

  function fromPanel(e) {
    var frames = document.querySelectorAll("iframe");
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) return frames[i].id === "hl-edit-bridge" || !!frames[i].closest("#customize-card");
    }
    return false;
  }
  function inRange(n) { return typeof n === "number" && n >= 0 && n <= 100; }

  var kept = null;
  function keep() {
    if (kept) return;
    var w = document.getElementById("inner_wrapper"), b = document.getElementById("background");
    kept = {
      filter: w ? w.style.getPropertyValue("backdrop-filter") : "",
      webkit: w ? w.style.getPropertyValue("-webkit-backdrop-filter") : "",
      image: b ? b.style.getPropertyValue("background-image") : ""
    };
  }
  function put(el, prop, val) { if (!el) return; if (val) el.style.setProperty(prop, val); else el.style.removeProperty(prop); }
  var SAVED_ID = "hl-saved-sheet", headWatch = null;
  function placePreview(s) {
    var sv = document.getElementById(SAVED_ID);
    if (sv && sv.parentNode && (s.parentNode !== sv.parentNode || !(sv.compareDocumentPosition(s) & 4))) sv.parentNode.appendChild(s);
    else if (!s.parentNode) document.head.appendChild(s);
    return s;
  }
  var pendingCss = null, savedSeq = 0;
  function clearAll() {
    var s = document.getElementById(STYLE_ID);
    if (pendingCss !== null) {
      if (!s) { s = document.createElement("style"); s.id = STYLE_ID; }
      s.textContent = pendingCss;
      placePreview(s);
    } else if (s) s.remove();
    if (kept) {
      var w = document.getElementById("inner_wrapper"), b = document.getElementById("background");
      put(w, "backdrop-filter", kept.filter);
      put(w, "-webkit-backdrop-filter", kept.webkit);
      put(b, "background-image", kept.image);
      kept = null;
    }
    window.dispatchEvent(new CustomEvent("hl-names", { detail: null }));
    window.dispatchEvent(new Event("hl-look-changed"));
  }
  function look(css) {
    if (typeof css !== "string" || css.length > 60000 || /[<\\]|url\s*\(|@import|expression|javascript:/i.test(css) || !/^[A-Za-z0-9 \n#,.:;(){}\[\]="%@&_>*~+!-]*$/.test(css)) return;
    var s = document.getElementById(STYLE_ID);
    if (!s) { s = document.createElement("style"); s.id = STYLE_ID; }
    s.textContent = css;
    placePreview(s);
  }
  function background(d) {
    if (!inRange(d.saturate) || !inRange(d.brightness) || !inRange(d.opacity) || !Object.prototype.hasOwnProperty.call(BLUR_PX, d.blur)) return;
    keep();
    var w = document.getElementById("inner_wrapper");
    if (w) {
      var f = "blur(" + BLUR_PX[d.blur] + "px) saturate(" + d.saturate / 100 + ") brightness(" + d.brightness / 100 + ")";
      w.style.setProperty("backdrop-filter", f);
      w.style.setProperty("-webkit-backdrop-filter", f);
    }
    var b = document.getElementById("background");
    if (b && typeof d.image === "string" && /^(https?:\/\/|\/)[^'"()\\\s]+$/.test(d.image)) {
      var o = 1 - d.opacity / 100;
      b.style.setProperty("background-image", "linear-gradient(rgb(var(--bg-color) / " + o + "), rgb(var(--bg-color) / " + o + ")), url('" + d.image + "')");
    }
    window.dispatchEvent(new Event("hl-look-changed"));
  }
  function names(d) {
    function t(v, n) { return typeof v === "string" && v.length <= n && !/[\u0000-\u001f"\\<>{}`]/.test(v) ? v : ""; }
    var n = d.names || {}, lg = d.logo || {}, size = typeof lg.size === "number" && lg.size >= 24 && lg.size <= 96 ? lg.size : 48;
    window.dispatchEvent(new CustomEvent("hl-names", { detail: { main: t(n.main, 24), backup: t(n.backup, 24), src: t(lg.src, 150000), link: t(lg.link, 600), size: size } }));
  }
  function saved(d) {
    if (d && d.bg === true && kept) {
      var w0 = document.getElementById("inner_wrapper"), b0 = document.getElementById("background");
      kept.image = b0 ? b0.style.getPropertyValue("background-image") : kept.image;
      kept.filter = w0 ? w0.style.getPropertyValue("backdrop-filter") : kept.filter;
      kept.webkit = w0 ? w0.style.getPropertyValue("-webkit-backdrop-filter") : kept.webkit;
    }
    try {
      fetch("/api/hash", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.hash) window.localStorage.setItem("hash", j.hash); }).catch(function () {  });
    } catch (e) {  }
    var prevSheet = document.querySelector('link[rel="stylesheet"][href*="custom.css"]');
    if (!prevSheet) { clearAll(); return; }
    var cur = document.getElementById(STYLE_ID);
    if (cur) pendingCss = cur.textContent;
    var base = prevSheet.getAttribute("href").replace(/[?&]hl=\d+/, "");
    var tries = 0, mine = ++savedSeq;
    (function load() {
      if (mine !== savedSeq) return;
      var fresh = prevSheet.cloneNode();
      fresh.setAttribute("href", base + (base.indexOf("?") < 0 ? "?" : "&") + "hl=" + Date.now());
      fresh.onload = function () {
        if (mine !== savedSeq) { fresh.remove(); return; }
        var all = document.querySelectorAll('link[rel="stylesheet"][href*="custom.css"]');
        for (var i = 0; i < all.length; i++) if (all[i] !== fresh) all[i].remove();
        pendingCss = null; clearAll();
        keepSaved(fresh.getAttribute("href"));
      };
      fresh.onerror = function () {
        fresh.remove();
        if (++tries < 40) setTimeout(load, 1500);
      };
      (prevSheet.parentNode || document.head).insertBefore(fresh, prevSheet.nextSibling);
    })();
  }
  function keepSaved(href) {
    try {
      fetch(href, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("no"); return r.text(); }).then(function (txt) {
        if (!txt || txt.length > 400000) return;
        var s = document.getElementById(SAVED_ID);
        if (!s) { s = document.createElement("style"); s.id = SAVED_ID; (document.body || document.head).appendChild(s); }
        s.textContent = txt;
        var pv = document.getElementById(STYLE_ID); if (pv) placePreview(pv);
        if (!headWatch && window.MutationObserver) {
          headWatch = new MutationObserver(function (list) {
            for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
              var n = list[i].addedNodes[j];
              if (n.nodeType === 1 && n.tagName === "LINK" && /custom\.css/.test(n.getAttribute("href") || "") && !/[?&]hl=\d+/.test(n.getAttribute("href"))) n.setAttribute("media", "not all");
            }
          });
          headWatch.observe(document.head, { childList: true });
        }
        var all = document.querySelectorAll('link[rel="stylesheet"][href*="custom.css"]');
        for (var k = 0; k < all.length; k++) if (!/[?&]hl=\d+/.test(all[k].getAttribute("href"))) all[k].setAttribute("media", "not all");
      }).catch(function () {  });
    } catch (e) {  }
  }
  var waiting = false;
  function reloadWhenUp() {
    if (waiting) return;
    waiting = true;
    var t0 = Date.now(), sawDown = false;
    (function poll() {
      fetch("/api/hash", { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("not yet");
        if (sawDown || Date.now() - t0 >= 10000) window.location.reload(); else setTimeout(poll, 1500);
      }).catch(function () {
        sawDown = true;
        if (Date.now() - t0 > 90000) window.location.reload(); else setTimeout(poll, 1500);
      });
    })();
  }
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.hlp !== 1 || typeof d.type !== "string" || !fromPanel(e)) return;
    if (d.type === "css") look(d.css);
    else if (d.type === "bg") background(d);
    else if (d.type === "names") names(d);
    else if (d.type === "saved") saved(d);
    else if (d.type === "clear") clearAll();
    else if (d.type === "reload") { if (d.wait === true) reloadWhenUp(); else window.location.reload(); }
  });
})();
/* <<< homelab panel <<< */
/* >>> homelab edit >>> */
(function () {
  if (window.parent !== window) return;
  var FRAME_ID = "hl-edit-bridge", NARROW = "(max-width: 999px)";  // Edit mode is offered from 1000 pixels, where the saved grid layouts start (GRID_MIN of the panel)
  var HINT = "Drag cards or pull their edges. Save keeps it.";
  var SNAP = 12, SNAP_OVER = 40;
  var STEP = 20, MAXW = 2400, MAXH = 2000, FLOOR = { group: [240, 80], top: [80, 0], link: [80, 32], bgroup: [240, 80] };
  // The limits of the control panel (SIZE_LIMITS and LINK_H_MIN in 05_layout_cards.py). A link's height is that of its box inside the list item, which has a padding of its own, so it can be lower than 40 (run 33: the panel refused 34 for a link of the Others group).
  var MINW = 80, MINH = 40, LINK_BOX_MIN = 20;
  // The tabs that only hold links: their groups sit in a grid of columns (see custom.css), and become a row that wraps once one of them has a width of its own.
  var LINK_TAB = '#layout-groups:not(:has(#navidrome-card)):not(:has(#customize-card)):not(:has(li[id^="stat-"]))';
  var frame = null, origin = "", ready = false, needLogin = false, waiters = [], pending = {}, seq = 0, connectTimer = 0;
  var mode = false, busy = false, leaving = false, info = null, locked = {}, start = "", dirty = false;
  var sayTimer = 0, bar = null, wrap = null, parts = {}, back = null, watch = null, queued = false, drag = null, discard = 0, sized = {}, rz = null, settling = 0;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function groups() {
    return Array.prototype.slice.call(document.querySelectorAll("#layout-groups > .services-group, #services > .services-group"));
  }
  function gname(g) {
    var h = g.querySelector(".service-group-name");
    return h ? h.textContent.replace(/\s*·\s*\d+$/, "").trim() : "";
  }
  // A group can be kept where it is: it then cannot be dragged or resized. The choice is kept in this browser.
  function pinList() { try { return JSON.parse(window.localStorage.getItem("hl-pinned") || "[]"); } catch (e) { return []; } }
  function isPinned(key) { return pinList().indexOf(key) >= 0; }
  function setPinned(key, on) {
    var list = pinList().filter(function (k) { return k !== key; });
    if (on) list.push(key);
    try { window.localStorage.setItem("hl-pinned", JSON.stringify(list)); } catch (e) {  }
  }
  function pinField(key) {
    var cb = el("input"), row = el("label", "hl-chk");
    cb.type = "checkbox";
    cb.checked = isPinned(key);
    kids(row, [cb, el("span", "", "Keep this group where it is and at its size. Its cards can still be arranged.")]);
    return { el: row, box: cb };
  }
  function listOf(g) { return g.querySelector(".services-list"); }
  function cardsOf(g) {
    var ul = listOf(g), out = [];
    if (!ul) return out;
    for (var i = 0; i < ul.children.length; i++) {
      if (ul.children[i].matches("li.service") && ul.children[i].getAttribute("data-name")) out.push(ul.children[i]);
    }
    return out;
  }
  function activeTab() {
    var b = document.querySelector('#myTab button[aria-selected="true"]');
    return b && b.textContent.trim() ? b.textContent.trim() : "Home";
  }
  function read() {
    var out = [];
    groups().forEach(function (g) {
      var n = gname(g);
      if (n) out.push({ name: n, cards: gridOrder(n) || cardsOf(g).map(function (c) { return c.getAttribute("data-name"); }) });
    });
    return out;
  }
  // A tab has something to edit when it shows a group of cards or a group of links.
  function hasGroups() { return groups().some(function (g) { return !!gname(g); }) || bgroups().length > 0; }
  function groupInfo(n) {
    if (!info) return null;
    for (var i = 0; i < info.services.length; i++) if (info.services[i].group === n) return info.services[i];
    return null;
  }

  // The address of the control panel is the one the Customize tab uses. Homepage only draws the groups of the open tab, so it is read from Homepage's own list of cards.
  function originOf(src) {
    try { return new URL(src, window.location.href).origin; } catch (e) { return ""; }
  }
  function findOrigin() {
    var f = document.querySelector("#customize-card iframe");
    if (f && f.getAttribute("src")) return Promise.resolve(originOf(f.getAttribute("src")));
    return fetch("/api/services", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("no list");
      return r.json();
    }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var items = list[i].services || [];
        for (var j = 0; j < items.length; j++) {
          var w = items[j].id === "customize-card" ? (items[j].widgets || [])[0] : null;
          if (w && w.src) return originOf(w.src);
        }
      }
      return "";
    }).catch(function () { return ""; }).then(function (o) {
      return o || (/\.ts\.net$/.test(window.location.hostname) ? "https://" + window.location.hostname + ":1100" : "");
    });
  }
  function openBridge(o) {
    if (!o) return false;
    origin = o;
    frame = document.createElement("iframe");
    frame.id = FRAME_ID;
    frame.title = "Control panel sign-in";
    frame.src = origin + "/?only=edit";
    document.body.appendChild(frame);
    return true;
  }
  function flush(err) {
    var w = waiters;
    waiters = [];
    clearTimeout(connectTimer);
    w.forEach(function (x) { if (err) x.no(err); else x.ok(); });
  }
  function loginBox(on) {
    document.documentElement.classList.toggle("hl-edit-login", !!on);
    if (on && !back) {
      back = el("div", "hl-edit-back");
      var no = el("button", "hl-edit-cancel", "Cancel");
      no.type = "button";
      no.addEventListener("click", function () { loginBox(false); flush(new Error("Sign-in was cancelled.")); });
      back.appendChild(no);
      document.body.appendChild(back);
    }
    if (back) back.hidden = !on;
  }
  function armTimer() {
    clearTimeout(connectTimer);
    connectTimer = setTimeout(function () {
      if (!ready && !document.documentElement.classList.contains("hl-edit-login")) flush(new Error("The control panel did not answer. Check that it is running."));
    }, 25000);
  }
  function connect() {
    if (ready) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      waiters.push({ ok: resolve, no: reject });
      // The sign-in frame is kept after a cancel. The panel only announces its login once, so it is shown again from here.
      if (frame) {
        if (needLogin) loginBox(true);
        armTimer();
        return;
      }
      if (waiters.length > 1) return;
      findOrigin().then(function (o) {
        if (!openBridge(o)) { flush(new Error("The address of the control panel was not found.")); return; }
        armTimer();
      });
    });
  }
  // The requests of one window or one Save carry the same token, so the panel keeps them as one Undo step.
  var joinToken = "";
  function joinStart() { joinToken = "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function joinEnd() { joinToken = ""; }
  function ask(op, data) {
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      var t = setTimeout(function () { delete pending[id]; reject(new Error("The control panel did not answer.")); }, data && data.file ? 90000 : 20000);
      pending[id] = { t: t, fn: function (d) {
        if (d.ok) { resolve(d); return; }
        var err = new Error(d.error || "Something went wrong.");
        err.login = !!d.login;
        reject(err);
      } };
      frame.contentWindow.postMessage(Object.assign({ hle: 1, id: id, op: op, join: joinToken }, data || {}), origin);
    });
  }
  // A request that fails because the login ran out asks for the password again, once, and then repeats.
  function call(op, data) {
    return connect().then(function () { return ask(op, data); }).catch(function (err) {
      if (!err.login) throw err;
      ready = false;
      return connect().then(function () { return ask(op, data); });
    });
  }
  window.addEventListener("message", function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== origin) return;
    var d = e.data;
    if (!d || d.hlp !== 1) return;
    if (d.type === "edit-ready") { ready = true; needLogin = false; loginBox(false); flush(); }
    else if (d.type === "edit-login") { ready = false; needLogin = true; loginBox(true); }
    else if (d.type === "edit-reply" && pending[d.id]) {
      var p = pending[d.id];
      delete pending[d.id];
      clearTimeout(p.t);
      p.fn(d);
    }
  });

  function say(text, bad) {
    if (!parts.msg) return;
    parts.msg.textContent = text;
    parts.msg.classList.toggle("bad", !!bad);
    window.clearTimeout(sayTimer);
    if (!mode && text) sayTimer = window.setTimeout(function () { if (!mode && !busy) { parts.msg.textContent = ""; draw(); } }, 8000);
  }
  function visible() {
    return mode || (!window.matchMedia(NARROW).matches && hasGroups());
  }
  function draw() {
    if (!bar) return;
    place();
    var shown = visible(), tabs = !!document.getElementById("tabs");
    wrap.hidden = !shown || !tabs;
    wrap.classList.toggle("hl-open", mode);
    var editText = mode ? "Editing" : "Edit";
    if (parts.edit.textContent !== editText) parts.edit.textContent = editText;
    parts.edit.setAttribute("aria-pressed", String(mode));
    bar.hidden = !mode && !busy && !parts.msg.textContent;
    parts.save.hidden = !mode;
    parts.cancel.hidden = !mode;
    parts.edit.disabled = busy || mode;
    parts.save.disabled = !dirty || busy;
    parts.cancel.disabled = busy;
    bar.classList.toggle("hl-unsaved", mode && dirty && !busy);
    var cancelText = discard ? "Discard changes?" : "Cancel";
    if (parts.cancel.textContent !== cancelText) parts.cancel.textContent = cancelText;
    linkDraw();
    lkDrawBar();
    layDraw();
    gridDraw();
  }
  function cardsChanged() { return JSON.stringify(read()) !== start || Object.keys(sized).length > 0 || gridChanged(); }
  function refresh() {
    if (typeof gridSpans === "function") gridSpans();
    dirty = mode && !settling && (cardsChanged() || linksChanged() || lkChanged());
    draw();
    westSync();
  }
  function place() {
    var tabs = document.getElementById("tabs");
    if (tabs && wrap.parentNode !== tabs) tabs.appendChild(wrap);
    if (bar.parentNode !== document.body) document.body.appendChild(bar);
  }
  function buildBar() {
    wrap = el("div", "hl-editbtn");
    wrap.id = "hl-editbtn";
    parts.edit = el("button", "", "Edit");
    parts.edit.type = "button";
    parts.edit.title = "Move, resize and change the cards and groups on this page";
    parts.edit.addEventListener("click", begin);
    wrap.appendChild(parts.edit);
    bar = el("div", "hl-editbar");
    bar.id = "hl-editbar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Edit this page");
    parts.msg = el("span", "hl-edit-msg");
    parts.msg.setAttribute("aria-live", "polite");
    parts.save = el("button", "hl-eb hl-eb-main", "Save");
    parts.cancel = el("button", "hl-eb", "Cancel");
    parts.save.type = parts.cancel.type = "button";
    parts.save.addEventListener("click", save);
    parts.cancel.addEventListener("click", cancel);
    [parts.msg, parts.save, parts.cancel].forEach(function (n) { bar.appendChild(n); });
    linkBar();
    lkBar();
    layBar();
    gridBar();
    place();
    copyVars(bar);
  }

  function begin(note) {
    if (mode || busy) return;
    busy = true;
    say("Connecting to the control panel...");
    draw();
    call("state").then(function (st) {
      info = st;
      locked = {};
      st.services.forEach(function (g) { g.cards.forEach(function (c) { if (c.locked) locked[c.name] = true; }); });
      busy = false;
      mode = true;
      var lg0 = document.getElementById("layout-groups");
      normalFree = !lg0 || lg0.classList.contains("hl-free");
      gkeep = {};
      snapped = {};
      document.documentElement.classList.add("hl-editing");
      if (window.hlFreeFlow) window.hlFreeFlow();
      // The sign-in frame may still hold the keyboard; the keys of edit mode (Escape during a drag, the arrow keys) have to reach the page.
      try { if (document.activeElement && document.activeElement.tagName === "IFRAME") document.activeElement.blur(); window.focus(); } catch (e) { /* the page keeps the focus it has */ }
      start = JSON.stringify(read());
      linkStart();
      dirty = false;
      decorate();
      gridStart(typeof note === "string" && !!note);
      say(typeof note === "string" && note ? note : hintNow());
      draw();
    }).catch(function (err) {
      busy = false;
      say(err.message, true);
      draw();
    });
  }

  function decorate() {
    queued = false;
    if (!mode) return;
    // The cards are moved and resized by the grid editor; only the groups it holds give their cards a move handle (edit-mode-74).
    var held = gridWide() ? gridCandidates().map(function (L) { return L.ul; }) : [];
    groups().forEach(function (g) {
      var n = gname(g), gi = groupInfo(n), open = !!gi && !gi.locked;
      var pin = isPinned("group:" + n), moves = open && !pin, grid = held.indexOf(listOf(g)) >= 0;
      g.setAttribute("data-hl-move", moves ? "1" : "0");
      groupButton(g, n, open, moves);
      var gg = g.querySelector(":scope > .hl-ggrip");
      if (moves && !gg) {
        gg = el("span", "hl-grip hl-ggrip");
        gg.setAttribute("role", "button");
        gg.tabIndex = 0;
        gg.title = "Drag to move the group";
        g.appendChild(gg);
      }
      if (!moves && gg) gg.remove();
      if (gg) gg.setAttribute("aria-label", "Move the group " + n + ". Drag it, or press an arrow key.");
      sizable(g, moves ? "group:" + n : "", "Resize the group " + n, true);
      cardsOf(g).forEach(function (c) {
        var name = c.getAttribute("data-name"), can = open && !locked[name] && grid;
        c.setAttribute("data-hl-move", can ? "1" : "0");
        var cg = c.querySelector(":scope > .hl-cgrip");
        if (can && !cg) {
          cg = el("span", "hl-grip hl-cgrip");
          cg.setAttribute("role", "button");
          cg.tabIndex = 0;
          cg.title = "Drag to move";
          c.appendChild(cg);
        }
        if (!can && cg) cg.remove();
        if (cg) cg.setAttribute("aria-label", "Move " + name + ". Drag it, or press an arrow key.");
        cardButtons(c, n, name, open && editable(n, name));
      });
    });
    var tops = topCells(), keep = tops.map(function (t) { return t.el; });
    Array.prototype.forEach.call(document.querySelectorAll('#widgets-wrap [data-hl-size^="top:"]'), function (n) {
      if (keep.indexOf(n) < 0) { sizable(n, "", "", false); clearSize(n); }
    });
    tops.forEach(function (t) {
      sizable(t.el, t.key, "Resize " + t.label, false);
      var cur = sized[t.key];
      if (cur && cur.w && !t.el.style.getPropertyValue("width")) showSize(t.el, cur.w, 0);
    });
    linkDecorate();
    graphDecorate();
    keepGroups();
    westSync();
  }
  // The clock and the weather of the top bar, in a window from 1181 to 1479 px wide, where they sit in their own row. From 1480 px they share one row with the numbers of the bar, which a fixed size could cut off. The numbers (CPU, memory and the others) share their row equally, so they keep their size.
  function topCells() {
    var out = [];
    if (!window.matchMedia("(min-width: 1181px) and (max-width: 1479px)").matches) return out;
    [["datetime", 'information-widget-datetime', "the clock"], ["weather", 'information-widget-openmeteo', "the weather"]].forEach(function (w) {
      var n = document.querySelector('#widgets-wrap [class*="' + w[1] + '"]');
      if (n) out.push({ el: n, key: "top:" + w[0], label: w[2] });
    });
    return out;
  }
  // The places to take hold of an element for resizing: the right edge, the bottom edge and the bottom right corner. The left edge and the bottom left corner are added where westSync finds that pulling them can keep the right edge in place. There is no top edge: the top of an item is set by what is above it, so no pull could move it.
  var BASE = ["e", "s", "se"], WEST = ["w", "sw"];
  var SIDES = { link: BASE, bgroup: BASE, group: BASE.concat(WEST), top: ["e"] };
  var SIDE_HELP = { e: "Press the left or right arrow key to change the width.", w: "Press the left or right arrow key to change the width.", s: "Press the up or down arrow key to change the height.", se: "Press an arrow key to change the size.", sw: "Press an arrow key to change the size." };
  function sizable(n, key, label, both) {
    var have = n.getAttribute("data-hl-size") || "";
    if (!key) {
      if (have) { n.removeAttribute("data-hl-size"); Array.prototype.forEach.call(n.querySelectorAll(":scope > .hl-rz"), function (z) { z.remove(); }); }
      return;
    }
    if (have !== key) n.setAttribute("data-hl-size", key);
    var sides = SIDES[key.split(":")[0]] || SIDES.top;
    Array.prototype.forEach.call(n.querySelectorAll(":scope > .hl-rz"), function (z) { if (sides.indexOf(z.getAttribute("data-hl-side")) < 0) z.remove(); });
    sides.forEach(function (side) {
      var z = n.querySelector(":scope > .hl-rz-" + side);
      if (!z) {
        z = el("span", "hl-rz hl-rz-" + side);
        z.setAttribute("role", "button");
        z.tabIndex = 0;
        z.setAttribute("data-hl-side", side);
        n.appendChild(z);
      }
      z.setAttribute("aria-label", label + ". " + (SIDE_HELP[side] || "Press an arrow key to change the size."));
    });
  }
  // The left edge of an item can be pulled only where the right edge can stay: the item is the last one of a row that is full, and has another item before it. In a row that is not full, or at the start of a row, a pull to the left could only make the item grow to the right, so those handles are hidden.
  function westOk(n) {
    var k = kindOf(n), p = n.parentNode;
    if (!p || p.nodeType !== 1 || WEST.length === 0 || SIDES[k].indexOf("w") < 0) return false;
    var r = n.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    var cs = window.getComputedStyle(p), pr = p.getBoundingClientRect(), edge = pr.right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);
    if (Math.abs(r.right - edge) > 3) return false;
    var row = Array.prototype.filter.call(p.children, function (c) {
      if (c === n || kindOf(c) !== k) return false;
      var b = c.getBoundingClientRect();
      return b.width > 0 && Math.abs(b.top - r.top) < 4;
    });
    return row.length > 0 && row.every(function (c) { return c.getBoundingClientRect().left < r.left; });
  }
  // A folded group shows only its title bar, so its handles are on the title bar; the handles of its height (the bottom edge and the bottom corners) are hidden while it is folded, since its content is hidden and a height could not be seen.
  function westSync() {
    if (!mode || rz || drag) return;
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-size]"), function (n) {
      var ok = westOk(n), folded = n.classList.contains("hl-folded");
      ["w", "sw", "s", "se"].forEach(function (side) {
        var z = n.querySelector(":scope > .hl-rz-" + side);
        if (!z) return;
        var on = (WEST.indexOf(side) < 0 || ok) && !(folded && side.indexOf("s") === 0);
        z.classList.toggle("hl-rz-off", !on);
        z.tabIndex = on ? 0 : -1;
        if (on) z.removeAttribute("aria-hidden"); else z.setAttribute("aria-hidden", "true");
      });
    });
  }
  // Another tab was opened while editing. Homepage draws the groups of the new tab a moment later, so Edit mode takes that page as the new starting point once the list of groups and cards has stopped changing (two looks, 300 ms apart, that agree; at the latest after 4 seconds), and nothing is saved from the old tab. The wait does not depend on how busy the rest of the page is.
  function settle() {
    window.clearTimeout(settling);
    var t0 = Date.now(), last = "";
    function look() {
      if (!mode) { settling = 0; return; }
      var now = JSON.stringify(read());
      if ((now === last && (groups().length || bgroups().length)) || Date.now() - t0 > 4000) {
        settling = 0;
        start = now;
        linkStart();
        sized = {};
        dirty = false;
        gridStop();
        decorate();
        gridStart(true);
        say(Date.now() - refusedAt < 2500 ? "The tab is open now. Try again." : hintNow());
        draw();
        return;
      }
      last = now;
      settling = window.setTimeout(look, 300);
    }
    look();
  }
  function tabClick(e) {
    var b = mode && e.target.closest && e.target.closest("#myTab button");
    if (!b || b.getAttribute("aria-selected") === "true") return;
    if (busy || dirty || drag || rz) {
      e.preventDefault();
      e.stopPropagation();
      say("There are changes that are not saved yet. Press Save or Cancel first.", true);
      return;
    }
    discard = 0;
    settle();
    refresh();
  }
  // Groups that sit side by side and are given a width of their own: a group that does not fit any more drops to the next row, and the group that follows it stays below it, on a row of its own, instead of moving up beside it. This runs on the saved page too, because the sizes are kept in the stylesheet.
  var rowsBusy = 0;
  function rowFix() {
    rowsBusy = 0;
    if (window.hlFreeFlow) window.hlFreeFlow(!!(rz && rz.w && kindOf(rz.el) === "group"));
    var box = document.getElementById("layout-groups");
    if (!box) return;
    var all = Array.prototype.slice.call(box.children).filter(function (g) { return g.classList && g.classList.contains("services-group"); });
    all.forEach(function (g) { if (g.hasAttribute("data-hl-row")) g.removeAttribute("data-hl-row"); });
    if (window.getComputedStyle(box).display !== "flex") return;
    var seen = all.map(function (g, i) {
      var cs = window.getComputedStyle(g), r = g.getBoundingClientRect();
      return { g: g, i: i, order: parseInt(cs.order, 10) || 0, top: r.top, w: r.width, fixed: cs.flexGrow === "0" && cs.flexBasis === "auto", on: r.height > 0 && cs.display !== "none" };
    }).filter(function (x) { return x.on; });
    if (!seen.some(function (x) { return x.fixed; })) return;
    seen.sort(function (a, b) { return a.order - b.order || a.i - b.i; });
    var hit = [], room = box.getBoundingClientRect().width;
    for (var k = 1; k < seen.length - 1; k++) {
      var p = seen[k - 1], x = seen[k], y = seen[k + 1];
      // A group below a row that is full from edge to edge did not drop because of a width, so it is left alone.
      if (x.top > p.top + 2 && p.w < room - 2 && Math.abs(y.top - x.top) < 2 && (p.fixed || x.fixed) && !y.fixed) hit.push(y.g);
    }
    hit.forEach(function (g) { g.setAttribute("data-hl-row", "1"); });
  }
  function rowsSoon() {
    if (rowsBusy) return;
    rowsBusy = window.requestAnimationFrame(rowFix);
  }
  // While a card or group is dragged, the page does not scan itself again for every change it makes; it does that once when the pointer is let go.
  var scanHeld = false;
  function soon() {
    rowsSoon();
    if (drag && drag.on) { scanHeld = true; return; }
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () { queued = false; decorate(); if (bar) draw(); });
  }

  // `tie` is for a pointer on the middle of a card (within a pixel): the card being dragged takes the place of the card it is dropped on.
  function isBefore(r, x, y, grid, tie) {
    if (!grid) return y < r.top + r.height / 2 || (tie && Math.abs(y - (r.top + r.height / 2)) <= 1);
    return y < r.top || (y <= r.bottom && (x < r.left + r.width / 2 || (tie && Math.abs(x - (r.left + r.width / 2)) <= 1)));
  }
  // A list whose items sit side by side (a grid with columns, or a row that wraps) is read left to right, row by row. A list that wraps but holds one item per row (a narrow group) is a column, so `items` (their boxes) tells which it is.
  function sideBySide(ul, items) {
    var cs = window.getComputedStyle(ul), side;
    if (cs.display === "grid") side = cs.gridTemplateColumns.split(" ").length > 1;
    else side = /flex/.test(cs.display) && /^row/.test(cs.flexDirection) && cs.flexWrap !== "nowrap";
    if (!side || !items) return side;
    var boxes = items.map(function (n) { return n.getBoundingClientRect(); });
    return boxes.some(function (a, i) { return boxes.some(function (b, j) { return j > i && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4; }); });
  }
  // While the pointer is outside the places where the item can land, the page shows the item where it came from, as it will be after the drop.
  function putHome(d) {
    var h = d.home, nx = h.n && h.n.parentNode === h.p ? h.n : null;
    if (h.p && (d.el.parentNode !== h.p || d.el.nextSibling !== nx)) h.p.insertBefore(d.el, nx);
  }
  // Whether the pointer is over the area that holds the items being moved, with a little room around it. Outside it nothing is marked as a landing place, and letting go there puts the item back.
  function inside(box, x, y) {
    var r = box.getBoundingClientRect();
    return x >= r.left - 24 && x <= r.right + 24 && y >= r.top - 24 && y <= r.bottom + 24;
  }
  function placeGroup(d, x, y) {
    var box = d.el.parentNode;
    d.over = inside(box, x, y);
    if (!d.over) { putHome(d); return; }
    var mv = groups().filter(function (g) { return g.parentNode === box && g.getAttribute("data-hl-move") === "1"; });
    var others = mv.filter(function (g) { return g !== d.el; }), ref = null;
    for (var i = 0; i < others.length; i++) {
      if (isBefore(others[i].getBoundingClientRect(), x, y, true)) { ref = others[i]; break; }
    }
    var at = mv.indexOf(d.el);
    if (at >= 0 && (mv[at + 1] || null) === ref) return;
    // Past the last group that can move means right after it, so a group that stays at the top by itself keeps its place in the list.
    box.insertBefore(d.el, ref || (others.length ? others[others.length - 1].nextSibling : null));
  }
  // A size follows the pointer to the pixel; only the arrow keys move in steps of STEP.
  function whole(v) { return Math.round(v); }
  // The page can be zoomed to fit the screen (by 0.9 or 1.1), and the browser then gives boxes and pointer moves in zoomed pixels. Sizes are set and saved in CSS pixels, so every size is read through cssBox and every pointer move is divided by the zoom; otherwise a size would be zoomed twice and jump as soon as the pull starts.
  function pageZoom() { return parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1; }
  function cssBox(n) {
    var r = n.getBoundingClientRect(), z = pageZoom();
    return { left: r.left / z, right: r.right / z, top: r.top / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z };
  }
  function kindOf(n) { return (n.getAttribute("data-hl-size") || "").split(":")[0]; }
  function firstBox(n) { return kindOf(n) === "link" ? n.firstElementChild : null; }
  // A size taken back with a double click in this visit keeps its saved size switched off while the item is pulled again, so only the side that is pulled changes.
  var greset = {};
  // Sets a size on the page the same way the saved rules do (see the sizes block the control panel writes into custom.css).
  function showSize(n, w, h) {
    var s = n.style, k = kindOf(n), f = firstBox(n);
    if (!greset[n.getAttribute("data-hl-size")]) n.removeAttribute("data-hl-reset");
    if (w) {
      s.setProperty("width", w + "px", "important");
      s.setProperty("max-width", "100%", "important");
      if (k !== "link" || isFlow(n.parentNode)) s.setProperty("flex", "0 0 auto", "important");
    }
    if (h) {
      s.setProperty("min-height", h + "px", "important");
      if (f) { f.style.setProperty("box-sizing", "border-box", "important"); f.style.setProperty("min-height", h + "px", "important"); }
      rowTops();
    }
  }
  // Gives an item a height and reads back what the page really gives it. When the item and its box show more than was asked (a margin or padding of the card is added to the height), the height is lowered by that much, so the item has exactly the height asked for, live and after Save. Returns the height that was set.
  function fitHeight(n, h) {
    showSize(n, 0, h);
    var a = cssBox(n).height;
    if (a > h + 0.5 && a < h + 40) {
      h = Math.max(0, Math.floor(h - (a - h)));
      showSize(n, 0, h);
    }
    return h;
  }
  // The box that lays an item out in a row: the nearest ancestor that is not display: contents (the charts sit in such elements).
  function rowBox(n) {
    var p = n.parentNode;
    while (p && p.nodeType === 1 && window.getComputedStyle(p).display === "contents") p = p.parentNode;
    return p && p.nodeType === 1 ? p : null;
  }
  // The items of the same row that the tallest item of the row stretched keep the height they have when one item of the row is given a height, so only that item changes. Each gets that height as its own size, so it is saved with the rest and the page looks the same after a reload. An item that is not stretched, or that has a height of its own already, is left as it is.
  function pinRow(n) {
    var row = rowBox(n), key = n.getAttribute("data-hl-size"), pins = [];
    if (!row) return;
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-size]"), function (s) {
      var k = s.getAttribute("data-hl-size");
      if (s === n || rowBox(s) !== row || kindOf(s) === "top" || s.hasAttribute("data-hl-reset") || s.style.getPropertyValue("min-height") || (sized[k] && sized[k].h)) return;
      var shown = cssBox(s).height, natural = naturalHeight(s);
      if (shown > 0 && shown - natural > 1.5 && /^(0px|auto)$/.test(window.getComputedStyle(s).minHeight)) pins.push([s, Math.ceil(shown)]);
    });
    pins.forEach(function (p) { var m = fitHeight(p[0], p[1]); noteSize(p[0], undefined, m, 0, -1000, 0); });
  }
  // A row where an item has a height of its own does not stretch the others to the tallest item, so every card, group or chart keeps its own height. The attribute is the one the saved rules of the control panel do with :has.
  function rowTops() {
    var on = [];
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-size]"), function (n) {
      var b = n.style.getPropertyValue("min-height") && (!n.hasAttribute("data-hl-reset") || greset[n.getAttribute("data-hl-size")]) ? rowBox(n) : null;
      if (b && on.indexOf(b) < 0) { on.push(b); b.setAttribute("data-hl-top", "1"); }
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-hl-top]"), function (b) { if (on.indexOf(b) < 0) b.removeAttribute("data-hl-top"); });
  }
  function clearSize(n) {
    var f = firstBox(n);
    ["width", "max-width", "flex", "min-height", "grid-column", "--hl-span"].forEach(function (p) { n.style.removeProperty(p); });
    if (f) { f.style.removeProperty("min-height"); f.style.removeProperty("box-sizing"); }
    rowTops();
  }
  // The shortest height the content allows, so a card or group is never made smaller than what it holds.
  function naturalHeight(n) {
    var f = firstBox(n), keep = n.style.getPropertyValue("min-height"), keepKid = f ? f.style.getPropertyValue("min-height") : "";
    // Measured with the row not stretching, so an item that the tallest item of its row stretches can be made smaller than that.
    var row = rowBox(n), marked = !!row && row.hasAttribute("data-hl-top");
    if (row && !marked) row.setAttribute("data-hl-top", "1");
    var keepSelf = n.style.getPropertyValue("align-self");
    n.style.setProperty("align-self", "flex-start", "important");
    n.style.setProperty("min-height", "0", "important");
    if (f) f.style.setProperty("min-height", "0", "important");
    var h = cssBox(n).height;
    if (keepSelf) n.style.setProperty("align-self", keepSelf); else n.style.removeProperty("align-self");
    if (keep) n.style.setProperty("min-height", keep, "important"); else n.style.removeProperty("min-height");
    if (f) { if (keepKid) f.style.setProperty("min-height", keepKid, "important"); else f.style.removeProperty("min-height"); }
    if (row && !marked) row.removeAttribute("data-hl-top");
    return h;
  }
  // Puts a width on an element and reads back what the page really gives it. A width below what the content needs is raised to it, and a width the page cannot give (the window or the group is the limit) is replaced by what is shown (a card then keeps no width of its own, as it fills its group), so a size is never saved that cannot be seen.
  function settleWidth(n, w) {
    showSize(n, w, 0);
    var a = cssBox(n).width;
    if (a > w + 1) { w = Math.ceil(a - 0.01); showSize(n, w, 0); a = cssBox(n).width; }
    return { w: w, full: a < w - 1, shown: a };
  }
  // A list of links laid out in several columns is a grid of equal columns, so the links of a row cannot have widths of their own. The first time a link is given a width, its list becomes a row that wraps: every link keeps the width it has, links that no longer fit drop to the next row, and links without a size keep the width of a column. `--hl-n` is the number of columns the list had, `--hl-m` the number it has in a medium window. The saved rule of the control panel (`lflow:` in the sizes block) does the same after a reload, and marks the list with `--hl-flow`.
  function isFlow(ul) {
    return !!ul && ul.nodeType === 1 && (ul.hasAttribute("data-hl-flow") || window.getComputedStyle(ul).getPropertyValue("--hl-flow").trim() === "1");
  }
  function flowOn(n) {
    var k = kindOf(n), ul = n.parentNode;
    if (!ul || ul.nodeType !== 1) return false;
    if (k === "bgroup") {
      if (isFlow(ul)) return true;
      if (!ul.matches(LINK_TAB)) return false;
      ul.setAttribute("data-hl-flow", "1");
      return true;
    }
    if (k === "group") return window.getComputedStyle(ul).display === "flex";
    if (k !== "link" || !n.closest(".bookmark-group")) return false;
    if (isFlow(ul)) return true;
    var cs = window.getComputedStyle(ul), cols = cs.display === "grid" ? Math.max(1, cs.gridTemplateColumns.split(" ").length) : 1;
    cols = Math.min(8, cols);
    ul.setAttribute("data-hl-flow", "1");
    ul.style.setProperty("--hl-n", String(cols));
    ul.style.setProperty("--hl-m", String(cols > 1 ? 2 : 1));
    return true;
  }
  // What the control panel needs to write the same row that wraps: the group of links and the number of columns.
  function flowKey(n) {
    var ul = n.parentNode, g = n.closest(".bookmark-group"), cols = ul && ul.style.getPropertyValue("--hl-n");
    if (kindOf(n) !== "link" || !ul || !g || !ul.hasAttribute("data-hl-flow") || !cols) return null;
    return { key: "lflow:" + slug(bname(g)), cols: parseInt(cols, 10) };
  }
  function putWidth(n, want) {
    var s = settleWidth(n, want);
    return { w: s.full ? (kindOf(n) === "link" ? null : Math.floor(s.shown)) : s.w, shown: s.shown };
  }
  // The height shown is that of the outer box, the one the handles sit on, so the number matches what is seen even where the item has padding of its own.
  function visibleH(n) { return Math.round(cssBox(n).height); }
  // A group, or a group of links, is saved as a share of its row, so it looks the same at every width of the window. The groups of links have a gap of 18 px between them that is not part of the share.
  // A group of cards is saved in columns of its tab instead (edit-mode-77): the tab has one set of 24 column lines across the row of groups, a group covers a whole number of them, and the grid of its cards uses the same columns (--hl-span, see gridSpan), so cards of different groups that sit on one column line line up. SHARE_COLS must match the panel.
  var SHARE_GAP = 18, SHARE_MIN = 5, SHARE_COLS = 24, SHARE_COL_MIN = 2;
  function shareUnit(n) { return kindOf(n) === "group" ? SHARE_COLS : 100; }
  function rowRoom(n) {
    var p = n.parentNode, cs = window.getComputedStyle(p), room = cssBox(p).width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    return Math.max(100, room - (kindOf(n) === "bgroup" ? SHARE_GAP : 0));
  }
  function shareOf(n, w) { var u = shareUnit(n); return Math.min(u, Math.max(u === SHARE_COLS ? SHARE_COL_MIN : SHARE_MIN, Math.round(w * u / rowRoom(n)))); }
  // The width a share gives, in CSS pixels, and the columns a group of cards then covers (read by its grid).
  function shareWidth(n, share) { return share * rowRoom(n) / shareUnit(n); }
  // A group of cards gets the same width as its saved rule (a share of the row in columns, not a number of pixels), so Edit mode and the saved page put it on the same column lines.
  function showShare(n, share) {
    showSize(n, shareWidth(n, share), 0);
    if (kindOf(n) !== "group") return;
    n.style.setProperty("width", "calc((100%) * " + share + " / " + SHARE_COLS + ")", "important");
    n.style.setProperty("--hl-span", String(share));
  }
  function shareKind(n) { var k = kindOf(n); return k === "group" || k === "bgroup"; }
  // When the groups flow in rows that wrap (on the normal page already, or once a group is resized in Edit mode), a group without a width of its own stretches to fill its row. So that the groups stay where the normal page has them, and only the group that is pulled changes, every group keeps the width it has on the normal page, measured in the layout the normal page has (normalFree). Such a width is not a change until a group is resized; then all of them are saved with it, so the page looks the same after Save.
  // On a page whose groups sit in the two-column layout, the widths are only kept when a group is resized (force), because a width of its own takes a group out of that layout (edit-mode-74).
  // snapped: the groups whose width only became a size because another group was resized (keepSnap); they are taken away again when that resize is undone with a double click.
  var gkeep = {}, normalFree = true, snapped = {};
  function keepGroups(force) {
    var lg = document.getElementById("layout-groups");
    if (!lg || (!normalFree && !force)) return;
    var todo = groups().filter(function (g) {
      var key = g.getAttribute("data-hl-size");
      return g.parentNode === lg && key && !gkeep[key] && !(key in sized) && !g.style.getPropertyValue("width") && g.offsetHeight > 0;
    });
    if (!todo.length) return;
    var off = !normalFree && lg.classList.contains("hl-free");
    if (off) lg.classList.remove("hl-free");
    var widths = todo.map(function (g) { return cssBox(g).width; });
    if (off) lg.classList.add("hl-free");
    todo.forEach(function (g, i) { showSize(g, widths[i], 0); gkeep[g.getAttribute("data-hl-size")] = true; });
  }
  // After a group is resized, every kept width becomes a size to save, as a whole share of the row (the saved form). The nearest share is taken; if that would move a group to another row, the shares are rounded down instead, so the rows stay as they are.
  function keepSnap() {
    var todo = [];
    Object.keys(gkeep).forEach(function (key) {
      var g = null;
      delete gkeep[key];
      groups().some(function (n) { if (n.getAttribute("data-hl-size") === key) { g = n; return true; } return false; });
      if (g && !(key in sized) && g.offsetHeight) { todo.push({ key: key, g: g, room: rowRoom(g), w: cssBox(g).width }); snapped[key] = true; }
    });
    function put(round) {
      todo.forEach(function (t) {
        var u = shareUnit(t.g), share = Math.max(u === SHARE_COLS ? SHARE_COL_MIN : SHARE_MIN, Math.min(u, round(t.w * u / t.room + (round === Math.floor ? 0.01 : 0))));
        showShare(t.g, share);
        sized[t.key] = { w: share * t.room / u };
      });
    }
    var tops = todo.map(function (t) { return Math.round(cssBox(t.g).top); });
    put(Math.round);
    if (todo.some(function (t, i) { return Math.abs(Math.round(cssBox(t.g).top) - tops[i]) > 2; })) put(Math.floor);
    rowFix();
  }
  // After a pull, the group takes exactly the width that will be saved, so what is seen is what a reload shows.
  function shareFix(n) {
    var cur = sized[n.getAttribute("data-hl-size")];
    if (!shareKind(n) || !cur || typeof cur.w !== "number") return;
    // A group of cards takes its width in columns exactly (not rounded to the pixel), so it starts and ends on the column lines of its tab.
    if (kindOf(n) === "group") showShare(n, shareOf(n, cur.w));
    else showSize(n, Math.round(shareOf(n, cur.w) * rowRoom(n) / 100), 0);
  }
  function sizesOut() {
    var out = {};
    Object.keys(sized).forEach(function (key) {
      var v = sized[key], el = null;
      if (v && typeof v === "object" && typeof v.w === "number" && (key.indexOf("group:") === 0 || key.indexOf("bgroup:") === 0)) {
        Array.prototype.some.call(document.querySelectorAll("[data-hl-size]"), function (n) { if (n.getAttribute("data-hl-size") === key) { el = n; return true; } return false; });
        if (el) { v = { w: shareOf(el, v.w), u: kindOf(el) === "group" ? "c" : "%" }; if (sized[key].h !== undefined) v.h = sized[key].h; }
      }
      out[key] = inLimits(key, v);
    });
    return out;
  }
  // Every size sent is a whole number inside the limits of the control panel, so a Save is never refused for a size the page itself made (a fraction, or a link box lower than 40).
  function inLimits(key, v) {
    if (!v || typeof v !== "object" || /^l?flow:/.test(key)) return v;
    var out = {}, link = key.indexOf("link:") === 0;
    Object.keys(v).forEach(function (d) {
      var x = v[d];
      if (typeof x === "number" && d === "w" && v.u !== "%" && v.u !== "c") x = Math.min(MAXW, Math.max(MINW, Math.round(x)));
      else if (typeof x === "number" && d === "h") x = Math.min(MAXH, Math.max(link ? LINK_BOX_MIN : MINH, Math.round(x)));
      out[d] = x;
    });
    return out;
  }
  function noteSize(n, w, h, startW, startH, shownW) {
    var key = n.getAttribute("data-hl-size"), cur = sized[key];
    if (cur === null || (cur && cur.reset)) cur = { w: null, h: null };
    cur = cur || {};
    if (w !== undefined) { if (Math.abs((w === null ? shownW : w) - startW) < 1 && cur.w === undefined) { /* no real change */ } else cur.w = w; }
    if (h !== undefined) { if (Math.abs(h - startH) < 1 && cur.h === undefined) { /* no real change */ } else cur.h = h; }
    if (cur.w === undefined && cur.h === undefined) delete sized[key]; else sized[key] = cur;
  }
  // A card with a width of its own in a list that wraps also needs the list saved as a row that wraps.
  function noteFlow(n) {
    var f = flowKey(n), cur = sized[n.getAttribute("data-hl-size")];
    if (f && cur && cur.w) sized[f.key] = { w: f.cols };
  }
  // The width the label shows is the width of the box on the page now, not the width that was asked for. "Full width" is said only when the item really fills the row or group it sits in.
  function shownW(n, w, k) {
    var real = Math.round(cssBox(n).width);
    if (w === null) {
      var p = n.parentNode, cs = window.getComputedStyle(p), avail = cssBox(p).width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      return real >= avail - 2 ? null : real;
    }
    return real;
  }
  function sizeText(w, h, k) {
    var ws = w === null ? "full width" : w + (k === "top" ? " px wide" : "");
    return k === "top" ? ws : ws + " × " + h;
  }
  function startResize(e, z) {
    var n = z.parentNode, side = z.getAttribute("data-hl-side"), r = cssBox(n), k = kindOf(n), fl = FLOOR[k] || FLOOR.card;
    // +1 grows with the pointer going right or down, -1 with it going left or up.
    var sx = side.indexOf("e") >= 0 ? 1 : side.indexOf("w") >= 0 ? -1 : 0, sy = side.indexOf("s") >= 0 ? 1 : side.indexOf("n") >= 0 ? -1 : 0;
    var flowed = sx !== 0 && flowOn(n);
    var room = 0, kk = kindOf(n);
    if (flowed && kk === "link") {
      // The room from the left edge of the item to the end of its row, so a pull that ends close to the end of the row fills that room instead of dropping the item below the others.
      var pn = n.parentNode, pcs = window.getComputedStyle(pn);
      room = Math.floor(cssBox(pn).right - (parseFloat(pcs.paddingRight) || 0) - r.left);
    }
    rz = { z: pageZoom(), room: room, extra: 0, el: n, id: e.pointerId, x: e.clientX, y: e.clientY, sw: r.width, sh: r.height, sx: sx, sy: sy, w: sx !== 0, h: sy !== 0 && k !== "top", on: false, ghost: null, fh: Math.max(fl[1], Math.ceil(naturalHeight(n))), fw: fl[0], nw: 0, nh: 0, put: null,
      flowed: flowed, nb: sx < 0 && k === "group" ? leftOf(n) : null };
    if (rz.nb) rz.nbw = cssBox(rz.nb).width;
    e.preventDefault();
  }
  // The group just left of a group in the same row. The left edge of a group moves as in a visual builder: the right edge stays and this group gives up (or takes back) the room.
  function leftOf(n) {
    var r = n.getBoundingClientRect(), best = null, bx = -Infinity;
    Array.prototype.forEach.call(n.parentNode.children, function (c) {
      if (c === n || kindOf(c) !== "group") return;
      var b = c.getBoundingClientRect();
      if (b.width > 0 && Math.abs(b.top - r.top) < 4 && b.right <= r.left + 2 && b.right > bx) { best = c; bx = b.right; }
    });
    return best;
  }
  // The label that follows the pointer stays inside the window, also at the right edge.
  function ghostAt(g, e) {
    var x = Math.max(4, Math.min(e.clientX + 14, window.innerWidth - g.offsetWidth - 8)), y = Math.min(e.clientY + 14, window.innerHeight - g.offsetHeight - 4);
    g.style.transform = "translate(" + x + "px," + Math.max(4, y) + "px)";
  }
  function moveResize(e) {
    if (!rz.on) {
      if (Math.abs(e.clientX - rz.x) + Math.abs(e.clientY - rz.y) < 4) return;
      rz.on = true;
      // The size is counted from the point where the pull really starts, so the item does not jump by the few pixels of the first move.
      rz.x = e.clientX;
      rz.y = e.clientY;
      if (rz.h) {
        pinRow(rz.el);
        // What the item shows above the height asked for (a margin of its card) is found once, so a move does not have to measure it again.
        var start = Math.ceil(rz.sh);
        rz.extra = Math.max(0, start - fitHeight(rz.el, start));
      }
      // Only a width needs the rows that wrap; a height pulled on a group leaves the layout of the page as it is.
      if (kindOf(rz.el) === "group" && rz.w) { keepGroups(true); if (window.hlFreeFlow) window.hlFreeFlow(true); }
      rz.ghost = el("div", "hl-ghost", "");
      document.body.appendChild(rz.ghost);
      document.documentElement.classList.add("hl-dragmode");
    }
    var k = kindOf(rz.el);
    if (rz.h) { rz.nh = Math.min(MAXH, Math.max(rz.fh, whole(rz.sh + rz.sy * (e.clientY - rz.y) / rz.z))) - rz.extra; showSize(rz.el, 0, rz.nh); }
    if (rz.w) {
      var asked = Math.min(MAXW, Math.max(rz.fw, whole(rz.sw + rz.sx * (e.clientX - rz.x) / rz.z)));
      if (rz.nb) {
        // The group on the left can give up room only down to its own smallest width.
        asked = Math.min(asked, whole(rz.sw + rz.nbw - (FLOOR.group || FLOOR.card)[0]));
        rz.nbn = rz.nbw - (asked - rz.sw);
        showSize(rz.nb, rz.nbn, 0);
      }
      // Close to the end of the row (a little short of it, or a little past it) the item fills the room that is left beside the others. Past that it takes the whole row and drops below them.
      if (rz.room > rz.fw && asked > rz.room - SNAP && asked <= rz.room + SNAP_OVER) asked = rz.room;
      rz.put = putWidth(rz.el, asked);
      rz.nw = rz.put.w;
      rowsSoon();
    }
    rz.ghost.textContent = sizeText(rz.w ? shownW(rz.el, rz.nw, k) : Math.round(cssBox(rz.el).width), visibleH(rz.el), k);
    ghostAt(rz.ghost, e);
  }
  function endResize() {
    var d = rz;
    rz = null;
    if (!d.on) return;
    d.ghost.remove();
    document.documentElement.classList.remove("hl-dragmode");
    // The height noted is that of the item's box (fitHeight takes away what the item shows above it), so it is compared with the box at the start: a pull that ends where it began is no change (run 33: a link pulled back to its own height was saved as 34 px).
    noteSize(d.el, d.w ? d.nw : undefined, d.h ? d.nh : undefined, d.sw, d.sh - (d.extra || 0), d.put ? d.put.shown : 0);
    if (d.w) shareFix(d.el);
    if (d.nb && d.nbn !== undefined) {
      // The two groups keep the share of the row they had together, so the saved shares add up to the same row and the right edge stays.
      var both = shareOf(d.nb, d.nbw) + shareOf(d.el, d.sw), mine = sized[d.el.getAttribute("data-hl-size")];
      var nbs = mine && typeof mine.w === "number" ? Math.max(SHARE_COL_MIN, both - shareOf(d.el, mine.w)) : null, nbw = nbs !== null ? shareWidth(d.nb, nbs) : d.nbn;
      if (nbs !== null) showShare(d.nb, nbs); else showSize(d.nb, Math.round(nbw), 0);
      noteSize(d.nb, nbs !== null ? nbw : Math.round(nbw), undefined, d.nbw, 0, nbw);
      delete snapped[d.nb.getAttribute("data-hl-size")];
    }
    noteFlow(d.el);
    if (kindOf(d.el) === "group" && d.el.getAttribute("data-hl-size") in sized) keepSnap();
    discard = 0;
    rowFix();
    refresh();
  }
  // A double click on a handle takes the size back to automatic. The saved size stays on the page until Save, so the element is marked and the saved rule steps aside.
  function resetSize(z) {
    var n = z.parentNode, key = n.getAttribute("data-hl-size");
    clearSize(n);
    // A size that was only pulled on this page, and not saved before, has nothing to take away: the item is back to what is saved and Save has nothing to write for it.
    var was = n.getBoundingClientRect();
    n.setAttribute("data-hl-reset", "1");
    var now = n.getBoundingClientRect();
    if (Math.abs(now.width - was.width) < 0.5 && Math.abs(now.height - was.height) < 0.5) {
      n.removeAttribute("data-hl-reset");
      delete sized[key];
      delete greset[key];
    } else { sized[key] = null; greset[key] = true; }
    delete snapped[key];
    unsnap();
    // A list of links that was turned into a row that wraps for this size goes back to its columns when no link in it has a width of its own any more.
    var list = n.parentNode;
    if (list && list.hasAttribute && list.hasAttribute("data-hl-flow") && !Array.prototype.some.call(list.children, function (c) { return c !== n && c.style && c.style.getPropertyValue("width"); })) {
      list.removeAttribute("data-hl-flow");
      list.style.removeProperty("--hl-n");
      list.style.removeProperty("--hl-m");
    }
    rowFix();
    discard = 0;
    refresh();
  }
  // When no group has a size of its own any more apart from the widths that keepSnap kept for the others, those widths are taken away too, so a resize undone with a double click leaves nothing to save and the page in its own layout.
  function unsnap() {
    var keys = Object.keys(snapped);
    if (!keys.length) return;
    var real = Object.keys(sized).some(function (k) { return (k.indexOf("group:") === 0) && !snapped[k] && sized[k] !== null; });
    if (real) return;
    keys.forEach(function (k) {
      groups().forEach(function (g) { if (g.getAttribute("data-hl-size") === k) clearSize(g); });
      delete sized[k];
    });
    snapped = {};
    if (window.hlFreeFlow) window.hlFreeFlow();
  }
  // A move or a resize made while a new tab is still being taken over would become part of its starting point and be lost, so it waits for that moment.
  function waiting() {
    if (!settling) return false;
    refusedAt = Date.now();
    say("The tab is still opening. Try again in a moment.");
    return true;
  }
  function onDown(e) {
    if (!mode || busy || drag || rz || (e.pointerType === "mouse" && e.button !== 0) || !e.target.closest) return;
    if (e.target.closest(".hl-cedit, .hl-gadd")) return;
    if (gridOwns(e.target)) return;
    if (e.target.closest(".hl-rz, .hl-ggrip, li.service, li.bookmark") && waiting()) return;
    var rzone = e.target.closest(".hl-rz");
    if (rzone) { startResize(e, rzone); return; }
    var item = null, kind = "", gg = e.target.closest(".hl-ggrip");
    if (gg) { item = gg.parentNode; kind = item.classList.contains("bookmark-group") ? "bgroup" : "group"; }
    else {
      var lk = e.target.closest("li.bookmark");
      if (lk && lk.getAttribute("data-hl-move") === "1" && e.pointerType !== "touch") { item = lk; kind = "link"; }
    }
    if (!item) return;
    drag = { el: item, kind: kind, id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false, ghost: null, raf: 0, over: true, home: { p: item.parentNode, n: item.nextSibling } };
    e.preventDefault();
  }
  function onMove(e) {
    if (rz && e.pointerId === rz.id) { moveResize(e); return; }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      drag.on = true;
      drag.el.classList.add("hl-dragging");
      drag.ghost = el("div", "hl-ghost", dragLabel(drag));
      document.body.appendChild(drag.ghost);
      document.documentElement.classList.add("hl-dragmode");
    }
    ghostAt(drag.ghost, e);
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    put(drag);
    if (!drag.raf) drag.raf = window.requestAnimationFrame(edgeScroll);
  }
  function put(d) {
    if (d.kind === "group") placeGroup(d, d.cx, d.cy);
    else if (d.kind === "bgroup") placeBGroup(d, d.cx, d.cy);
    else placeLink(d, d.cx, d.cy);
  }
  // Holding the pointer near the top or bottom edge keeps scrolling, even when the mouse is not moving.
  function edgeScroll() {
    if (!drag || !drag.on) return;
    drag.raf = 0;
    var step = drag.cy < 60 ? -12 : drag.cy > window.innerHeight - 60 ? 12 : 0, page = document.getElementById("inner_wrapper");
    if (step) {
      if (page && page.scrollHeight > page.clientHeight) page.scrollTop += step; else window.scrollBy(0, step);
      put(drag);
    }
    drag.raf = window.requestAnimationFrame(edgeScroll);
  }
  // Ends a drag. With `back` the item returns to the place it was taken from: that is what Escape does, and what letting go outside every place for it does.
  function endDrag(back) {
    var d = drag;
    drag = null;
    if (!d || !d.on) return;
    if (d.raf) window.cancelAnimationFrame(d.raf);
    if (back && d.home.p) d.home.p.insertBefore(d.el, d.home.n && d.home.n.parentNode === d.home.p ? d.home.n : null);
    d.el.classList.remove("hl-dragging");
    d.ghost.remove();
    document.documentElement.classList.remove("hl-dragmode");
    discard = 0;
    refresh();
  }
  function onUp(e) {
    if (rz && e.pointerId === rz.id) { endResize(); afterHold(); return; }
    if (!drag || e.pointerId !== drag.id) return;
    endDrag(drag.over === false);
    afterHold();
  }
  function afterHold() {
    if (!scanHeld) return;
    scanHeld = false;
    soon();
  }
  function keySize(e, z) {
    var side = z.getAttribute("data-hl-side"), n = z.parentNode, k = kindOf(n), fl = FLOOR[k] || FLOOR.card, r = cssBox(n);
    var dx = e.key === "ArrowRight" ? STEP : e.key === "ArrowLeft" ? -STEP : 0, dy = e.key === "ArrowDown" ? STEP : e.key === "ArrowUp" ? -STEP : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    var west = side.indexOf("w") >= 0, north = side.indexOf("n") >= 0;
    var useW = dx && (side.indexOf("e") >= 0 || west), useH = dy && (side.indexOf("s") >= 0 || north) && k !== "top";
    if (!useW && !useH) return;
    if (west) dx = -dx;
    if (north) dy = -dy;
    // A group of cards is as wide as a whole number of columns of its tab, so an arrow key on its side makes it one column wider or narrower (a step of 20 px was less than half a column and always rounded back).
    if (useW && k === "group") dx = (dx > 0 ? 1 : -1) * rowRoom(n) / SHARE_COLS;
    var flowed = useW && flowOn(n);
    var w = useW ? Math.min(MAXW, Math.max(fl[0], whole(r.width) + dx)) : undefined;
    var h = useH ? Math.min(MAXH, Math.max(Math.max(fl[1], Math.ceil(naturalHeight(n))), whole(r.height) + dy)) : undefined;
    // An arrow key that should make the item smaller, when it already is as small as its content allows, says so and changes nothing.
    if ((useH && dy < 0 && h > Math.ceil(r.height) + 1) || (useW && dx < 0 && w > Math.ceil(r.width) + 1)) { say("It is already as small as it can be and still show everything."); return; }
    var put = null;
    if (k === "group" && useW) { keepGroups(true); if (window.hlFreeFlow) window.hlFreeFlow(true); }
    var nb = west && useW && k === "group" ? leftOf(n) : null, nbw = nb ? cssBox(nb).width : 0, sw = r.width;
    if (nb) w = Math.min(w, whole(sw + nbw - FLOOR.group[0]));
    if (h) { pinRow(n); h = fitHeight(n, h); }
    if (w) {
      put = putWidth(n, w);
      if (nb) showSize(nb, nbw - (w - sw), 0);
      rowFix();
    }
    noteSize(n, put ? put.w : undefined, h, -1000, -1000, put ? put.shown : 0);
    if (put) shareFix(n);
    if (nb && put) {
      // As with the pointer: the group on the left gives up the room, and the two keep their share of the row together.
      var both = shareOf(nb, nbw) + shareOf(n, sw), mine = sized[n.getAttribute("data-hl-size")];
      var nbs2 = Math.max(SHARE_COL_MIN, both - shareOf(n, mine && typeof mine.w === "number" ? mine.w : w)), nw2 = shareWidth(nb, nbs2);
      showShare(nb, nbs2);
      noteSize(nb, nw2, undefined, nbw, 0, nw2);
      delete snapped[nb.getAttribute("data-hl-size")];
    }
    noteFlow(n);
    if (k === "group" && n.getAttribute("data-hl-size") in sized) keepSnap();
    discard = 0;
    refresh();
    say(sizeText(put ? shownW(n, put.w, k) : Math.round(cssBox(n).width), visibleH(n), k));
  }
  function onKey(e) {
    if (mode && drag && drag.on && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endDrag(true); afterHold(); return; }
    if (!mode || !e.target.closest) return;
    if (e.target.closest(".hl-rz, .hl-grip") && /^Arrow/.test(e.key) && waiting()) { e.preventDefault(); return; }
    var zone = e.target.closest(".hl-rz");
    if (zone) { keySize(e, zone); return; }
    if (gridArrow(e)) return;
    if (linkKey(e)) return;
    var gp = e.target.closest(".hl-ggrip");
    if (!gp || !gp.parentNode.classList.contains("services-group")) return;
    var up = e.key === "ArrowUp" || e.key === "ArrowLeft", down = e.key === "ArrowDown" || e.key === "ArrowRight";
    if (!up && !down) return;
    e.preventDefault();
    var item = gp.parentNode, sibs = groups().filter(function (g) { return g.parentNode === item.parentNode && g.getAttribute("data-hl-move") === "1"; });
    var to = sibs[sibs.indexOf(item) + (up ? -1 : 1)];
    if (!to) { say(up ? "It is already the first one." : "It is already the last one."); return; }
    item.parentNode.insertBefore(item, up ? to : to.nextSibling);
    gp.focus();
    discard = 0;
    refresh();
  }

  // Homepage serves a saved copy of the page until it is told the files changed. The page asks it to rebuild that copy and reloads once it has, or after about six seconds.
  function refreshHomepage(tries) {
    return fetch("/api/revalidate", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("revalidate");
      return fetch("/api/hash", { cache: "no-store" });
    }).then(function (r) { return r.json(); }).then(function (j) {
      try { if (j && j.hash) window.localStorage.setItem("hash", j.hash); } catch (e) {  }
    }).catch(function () {
      if (tries >= 2) return null;
      return new Promise(function (ok) { setTimeout(ok, 500); }).then(function () { return refreshHomepage(tries + 1); });
    });
  }
  function reloadOnFreshPage() {
    var gone = false;
    function go() { if (!gone) { gone = true; window.location.reload(); } }
    setTimeout(go, 6000);
    refreshHomepage(0).then(go, go);
  }
  function save() {
    if (!mode || !dirty || busy) return;
    busy = true;
    say("Saving...");
    draw();
    joinStart();
    var sent = read(), data = { tab: activeTab(), groups: sent };
    if (Object.keys(sized).length) data.sizes = sizesOut();
    if (gridChanged()) data.grids = gridOut();
    // Cards and links are separate files with their own panel changes. Only one of them can change on one tab, because the Links tab has no cards that move.
    // A link that was moved and resized is looked up by its new group, so the links go first.
    (linksChanged() ? saveLinks() : Promise.resolve()).then(function () {
      return cardsChanged() ? call("arrange", data) : null;
    }).then(function () {
      return lkSave();
    }).then(function () {
      joinEnd();
      say("Saved. The page reloads in a moment.");
      leaving = true;
      setTimeout(reloadOnFreshPage, 900);
    }).catch(function (err) {
      joinEnd();
      busy = false;
      say(err.message, true);
      draw();
    });
  }
  function cancel() {
    if (!mode || busy) return;
    if (dirty && !discard) {
      discard = setTimeout(function () { discard = 0; draw(); }, 4000);
      draw();
      return;
    }
    leaving = true;
    window.location.reload();
  }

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
  // Links in Edit mode (the bookmarks of the Links tab). A pencil on every link changes or removes it, every group has Add link and Edit group, and the bar has Add group. Like card changes, each one is written to the control panel at once as a step of its own, and the page reloads and opens Edit mode again.
  var HINT_LINKS = "Drag links or pull their edges. Save keeps it.", addGroupBtn = null, startLinks = "";

  function bgroups() { return Array.prototype.slice.call(document.querySelectorAll(".bookmark-group")).filter(function (g) { return g.getClientRects().length > 0; }); }
  function bname(g) {
    var h = g.querySelector(".bookmark-group-name");
    return h ? h.textContent.replace(/\s*·\s*\d+$/, "").trim() : "";
  }
  function bmarks(g) { return Array.prototype.slice.call(g.querySelectorAll(".bookmark")); }
  function bmName(li) {
    var n = li.querySelector(".bookmark-name");
    return n ? n.textContent.trim() : "";
  }
  function linkGroup(name) {
    var list = (info && info.links) || [];
    for (var i = 0; i < list.length; i++) if (list[i].group === name) return list[i];
    return null;
  }
  function linkInfo(group, name) {
    var g = linkGroup(group);
    if (!g) return null;
    for (var i = 0; i < g.links.length; i++) if (g.links[i].name === name) return g.links[i];
    return null;
  }
  function linkByName(name) {
    var list = (info && info.links) || [];
    for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].links.length; j++) if (list[i].links[j].name === name) return list[i].links[j];
    return null;
  }
  function listOfLinks(g) { return g.querySelector("ul"); }
  // The links as the page shows them now, group by group, and as they were when Edit mode started. A move is the difference.
  function linkState() {
    return bgroups().filter(function (g) { return !!linkGroup(bname(g)); }).map(function (g) { return { name: bname(g), links: bmarks(g).map(bmName) }; });
  }
  function linkStart() { startLinks = JSON.stringify(linkState()); }
  function linksChanged() { return !!info && !!info.links && JSON.stringify(linkState()) !== startLinks; }
  // The whole list in order, as the panel's links save takes it. A group that has no links left is not sent, and the panel does not keep it.
  function saveLinks() {
    var groups = linkState().filter(function (g) { return g.links.length; }).map(function (g) {
      return { name: g.name, was: g.name, links: g.links.map(function (n) {
        var c = linkByName(n) || {};
        return { name: n, href: c.href || "", icon: c.icon || "", abbr: c.abbr || "", description: c.description || "", was: n };
      }) };
    });
    return call("link", { link: { op: "save", version: info.linksVersion || "", groups: groups } });
  }
  function dragLabel(d) {
    return d.kind === "group" ? gname(d.el) : d.kind === "bgroup" ? bname(d.el) : bmName(d.el);
  }
  // Drops a link into the group under the pointer, before the link the pointer is above.
  function placeLink(d, x, y) {
    var under = document.elementsFromPoint(x, y), g = null;
    for (var i = 0; i < under.length && !g; i++) {
      var c = under[i].closest && under[i].closest(".bookmark-group");
      if (c && c.getAttribute("data-hl-drop") === "1" && listOfLinks(c)) g = c;
    }
    // A pointer just below a group, in its column, means the end of that group (the group grows by one row as the link lands, so the last place can be out of reach otherwise).
    if (!g) {
      bgroups().forEach(function (c) {
        var r = c.getBoundingClientRect();
        if (!g && c.getAttribute("data-hl-drop") === "1" && listOfLinks(c) && x >= r.left && x <= r.right && y > r.bottom && y <= r.bottom + 60) g = c;
      });
    }
    d.over = !!g;
    if (!g) { putHome(d); return; }
    var ul = listOfLinks(g), all = bmarks(g), others = all.filter(function (c) { return c !== d.el; }), ref = null, side = sideBySide(ul, all.map(function (n) { return n.querySelector(":scope > a") || n; }));
    for (var j = 0; j < others.length; j++) {
      if (isBefore((others[j].querySelector(":scope > a") || others[j]).getBoundingClientRect(), x, y, side, !!(others[j].compareDocumentPosition(d.el) & Node.DOCUMENT_POSITION_FOLLOWING))) { ref = others[j]; break; }
    }
    var at = all.indexOf(d.el);
    if (at >= 0 && (all[at + 1] || null) === ref) return;
    ul.insertBefore(d.el, ref);
  }
  function placeBGroup(d, x, y) {
    var box = d.el.parentNode, mv = bgroups().filter(function (g) { return g.parentNode === box && g.getAttribute("data-hl-move") === "1"; });
    d.over = inside(box, x, y);
    if (!d.over) { putHome(d); return; }
    var others = mv.filter(function (g) { return g !== d.el; }), ref = null;
    for (var i = 0; i < others.length; i++) {
      if (isBefore(others[i].getBoundingClientRect(), x, y, true)) { ref = others[i]; break; }
    }
    var at = mv.indexOf(d.el);
    if (at >= 0 && (mv[at + 1] || null) === ref) return;
    box.insertBefore(d.el, ref || (others.length ? others[others.length - 1].nextSibling : null));
  }
  // Keyboard: the arrow keys on a group handle move the group. Shift with the up or down arrow on the pencil of a link moves the link, and past the end of a group into the next or the one before.
  function linkKey(e) {
    var gp = e.target.closest(".hl-ggrip"), pen = e.target.closest(".hl-bedit");
    var up = e.key === "ArrowUp" || (!pen && e.key === "ArrowLeft"), down = e.key === "ArrowDown" || (!pen && e.key === "ArrowRight");
    if (gp && gp.parentNode.classList.contains("bookmark-group")) {
      if (!up && !down) return true;
      e.preventDefault();
      var item = gp.parentNode, sibs = bgroups().filter(function (g) { return g.parentNode === item.parentNode && g.getAttribute("data-hl-move") === "1"; }), to = sibs[sibs.indexOf(item) + (up ? -1 : 1)];
      if (!to) { say(up ? "It is already the first one." : "It is already the last one."); return true; }
      item.parentNode.insertBefore(item, up ? to : to.nextSibling);
      gp.focus();
      discard = 0;
      refresh();
      return true;
    }
    if (pen && e.shiftKey && (up || down)) {
      e.preventDefault();
      var li = pen.parentNode, g = li.closest(".bookmark-group"), list = bmarks(g), i = list.indexOf(li), ul = listOfLinks(g);
      if (up && i > 0) ul.insertBefore(li, list[i - 1]);
      else if (down && i < list.length - 1) ul.insertBefore(li, list[i + 1].nextSibling);
      else {
        var gs = bgroups().filter(function (x) { return x.getAttribute("data-hl-drop") === "1"; }), near = gs[gs.indexOf(g) + (up ? -1 : 1)];
        if (!near) return true;
        if (up) listOfLinks(near).appendChild(li); else listOfLinks(near).insertBefore(li, listOfLinks(near).firstChild);
      }
      li.querySelector(".hl-bedit").focus();
      discard = 0;
      refresh();
      return true;
    }
    return false;
  }
  // The text of the bar: the cards and links have their own.
  function hintNow() {
    if (gridActive()) return HINT_GRID;
    var cards = groups().some(function (g) { var gi = groupInfo(gname(g)); return !!gi && !gi.locked; });
    return !cards && bgroups().length ? HINT_LINKS : HINT;
  }

  // The fields of a link. Used by the windows that change a link, add a link and add a group.
  function linkForm(box, c, colorKey) {
    var f = {
      nm: textInput("text", c.name, 60, "Name"), ad: textInput("url", c.href, 0, "Address"), ic: iconField(c.icon),
      ab: textInput("text", c.abbr, 0, "Short label"), ds: textInput("text", c.description, 120, "Description"), cl: colorKey ? colorField(colorKey) : null
    };
    f.ad.placeholder = "https://...";
    kids(box, [field("Name", f.nm), field("Address", f.ad), f.ic.el,
      field("Short label", f.ab, "Up to 6 letters or digits. Shown when the link has no icon. Leave it empty to use the first letters of the name."),
      field("Description", f.ds, "Optional."), f.cl && f.cl.el]);
    f.values = function () {
      return { name: f.nm.value.trim(), href: f.ad.value.trim(), icon: f.ic.input.value.trim(), abbr: f.ab.value.trim(), description: f.ds.value.trim() };
    };
    return f;
  }
  function linkProblem(v) {
    if (!v.name) return "Type a name for the link.";
    if (!v.href) return "Type the address of the link.";
    if (!/^[A-Za-z0-9 ]{0,6}$/.test(v.abbr)) return "The short label can have up to 6 letters or digits.";
    return "";
  }

  function editLink(group, name) {
    if (!mode || busy || unsaved()) return;
    var c = linkInfo(group, name);
    if (!c) return;
    var d = dialog("Edit " + name), f = linkForm(d.box, c, "link:" + slug(group) + "/" + slug(name)), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = button("Remove", "hl-bad");
    var ctl = [save, cancel, rm], actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    save.addEventListener("click", function () {
      var v = f.values(), bad = linkProblem(v);
      if (bad) { err.textContent = bad; return; }
      var same = v.name === c.name && v.href === (c.href || "") && v.icon === (c.icon || "") && v.abbr === (c.abbr || "") && v.description === (c.description || "");
      var colors = f.cl.changes("link:" + slug(group) + "/" + slug(v.name));
      if (same && !colors) { d.close(); return; }
      applyChange({ link: { op: "edit", group: group, old: c.name, name: v.name, href: v.href, icon: v.icon, abbr: v.abbr, description: v.description }, colors: colors, same: same }, "link", "Link saved. Undo is in the control panel.", err, ctl);
    });
    var last = (linkGroup(group) || { links: [] }).links.length === 1;
    var yes = button("Remove it", "hl-bad", function () {
      applyLink({ op: "remove", group: group, name: c.name }, "Link removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
    }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
    kids(ask, [el("p", "", "Remove " + c.name + "? It is removed from the Links tab. Undo in the control panel restores it." + (last ? " It is the last link in the group, so the group goes too." : "")), kids(el("div", "hl-actions"), [no, yes])]);
    rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [err, actions, ask]);
    enterSaves(d.box, save);
    f.nm.focus();
    f.nm.select();
  }

  function addLink(group) {
    if (!mode || busy || unsaved() || !linkGroup(group)) return;
    var d = dialog("Add a link to " + group), f = linkForm(d.box, { name: "", href: "", icon: "", abbr: "", description: "" }), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var add = button("Add the link", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    add.addEventListener("click", function () {
      var v = f.values(), bad = linkProblem(v);
      if (bad) { err.textContent = bad; return; }
      applyLink({ op: "add", group: group, name: v.name, href: v.href, icon: v.icon, abbr: v.abbr, description: v.description, tab: activeTab() }, "Link added. Undo is in the control panel.", err, [add, cancel]);
    });
    kids(d.box, [err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, add])]);
    enterSaves(d.box, add);
    f.nm.focus();
  }

  // A group of links starts with one link, because the panel keeps no empty groups.
  function addGroup() {
    if (!mode || busy || unsaved()) return;
    var d = dialog("Add a group of links"), gn = textInput("text", "", 40, "Group name"), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    kids(d.box, [field("Group name", gn, "The group starts with the link below.")]);
    var f = linkForm(d.box, { name: "", href: "", icon: "", abbr: "", description: "" });
    var add = button("Add the group", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    add.addEventListener("click", function () {
      var v = f.values(), n = gn.value.trim(), bad = !n ? "Type a name for the group." : linkProblem(v);
      if (!bad && linkGroup(n)) bad = "There is already a group called '" + n + "'.";
      if (bad) { err.textContent = bad; return; }
      applyLink({ op: "add", group: n, name: v.name, href: v.href, icon: v.icon, abbr: v.abbr, description: v.description, tab: activeTab() }, "Group added. Undo is in the control panel.", err, [add, cancel]);
    });
    kids(d.box, [err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, add])]);
    enterSaves(d.box, add);
    gn.focus();
  }

  // Rename a group of links, or remove it with all its links.
  function editGroup(group) {
    if (!mode || busy || unsaved()) return;
    var g = linkGroup(group);
    if (!g) return;
    var d = dialog("Edit the group " + group), gn = textInput("text", group, 40, "Group name"), err = el("div", "hl-err"), cl = colorField("bgroup:" + slug(group)), pf = pinField("bgroup:" + slug(group));
    err.setAttribute("role", "alert");
    kids(d.box, [field("Group name", gn), cl.el, pf.el, err]);
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = button("Remove the group", "hl-bad");
    var ctl = [save, cancel, rm], actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    save.addEventListener("click", function () {
      var n = gn.value.trim();
      if (!n) { err.textContent = "Type a name for the group."; return; }
      var colors = cl.changes("bgroup:" + slug(n));
      setPinned("bgroup:" + slug(group), false);
      setPinned("bgroup:" + slug(n), pf.box.checked);
      if (n === group && !colors) { d.close(); refresh(); return; }
      applyChange({ link: { op: "group-rename", group: group, to: n }, colors: colors, same: n === group }, "link", n === group ? "Color saved. Undo is in the control panel." : "Group renamed. Undo is in the control panel.", err, ctl);
    });
    var count = g.links.length;
    var yes = button("Remove the group", "hl-bad", function () {
      applyLink({ op: "group-remove", group: group }, "Group removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
    }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
    kids(ask, [el("p", "", "Remove the whole group " + group + " and its " + count + " link" + (count === 1 ? "" : "s") + "? Undo in the control panel brings them back."), kids(el("div", "hl-actions"), [no, yes])]);
    rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [actions, ask]);
    enterSaves(d.box, save);
    gn.focus();
    gn.select();
  }

  // The pencils and buttons are drawn with the other handles.
  function pill(g, cls, text, fn) {
    var b = g.querySelector(":scope > ." + cls.split(" ").join("."));
    if (!b) {
      b = el("button", cls, text);
      b.type = "button";
      b.addEventListener("click", function () { fn(b.getAttribute("data-group")); });
      g.appendChild(b);
    }
    return b;
  }
  // The three buttons of a group (+ Add link, Same size, Edit group, from the right) stay clear of its name and its count: when the group is narrow they get shorter, first "+ Add", "Same" and "Edit", then "+", "Same" and "Edit". The full words stay in the label for screen readers.
  var TIERS = [["+ Add link", "Same size", "Edit group"], ["+ Add", "Same", "Edit"], ["+", "Same", "Edit"]];
  var NAME_MIN = 100;  // a name cut shorter than this shows only a few letters, so the buttons go to a line of their own instead
  function fit(g, a, e, grip, m) {
    var h = g.querySelector(".bookmark-group-name"), r = document.createRange(), end = 0, i;
    g.classList.remove("hl-lwrap");
    if (h) h.classList.remove("hl-nocount");
    [a, m, e].forEach(function (b) { b.style.removeProperty("top"); });
    if (h) {
      h.classList.remove("hl-trim");
      r.selectNodeContents(h);
      end = r.getBoundingClientRect().right;
    }
    function words(t) { [a, m, e].forEach(function (b, k) { if (b.textContent !== t[k]) b.textContent = t[k]; }); }
    function line(right) {
      a.style.right = right + "px";
      m.style.right = (right + a.offsetWidth + 8) + "px";
      e.style.right = (right + a.offsetWidth + 8 + m.offsetWidth + 8) + "px";
    }
    g.classList.remove("hl-lsame-under");
    var base = 44 + (grip ? grip.offsetWidth + 8 : 0);
    for (i = 0; i < TIERS.length; i++) {
      words(TIERS[i]);
      line(base);
      if (e.getBoundingClientRect().left >= end + 40) break;
    }
    // No room for the three buttons beside the name, but room for + Add link and Edit group: those two stay on the line of the name, as they were before Same size was added (run 33), and Same size goes on a line of its own under the name, at the right.
    if (h && i === TIERS.length) {
      for (i = 0; i < TIERS.length; i++) {
        words(TIERS[i]);
        a.style.right = base + "px";
        e.style.right = (base + a.offsetWidth + 8) + "px";
        if (e.getBoundingClientRect().left >= end + 40) break;
      }
      if (i < TIERS.length) {
        if (m.textContent !== TIERS[0][1]) m.textContent = TIERS[0][1];
        g.classList.add("hl-lsame-under");
        var zz = pageZoom();
        m.style.setProperty("top", (Math.ceil((h.getBoundingClientRect().bottom - g.getBoundingClientRect().top) / zz) + 6) + "px");
        m.style.right = "14px";
        if (h.title) h.removeAttribute("title");
        return;
      }
      words(TIERS[TIERS.length - 1]);
      line(base);
    }
    // In a group so narrow that even the shortest buttons would leave the name less than NAME_MIN, the buttons go on a line of their own under the name, so the name shows in full (edit-mode-72; at 260 pixels it had been cut to a few letters).
    if (h && e.getBoundingClientRect().left < end + 40 && e.getBoundingClientRect().left - h.getBoundingClientRect().left - 12 < NAME_MIN * pageZoom()) {
      g.classList.add("hl-lwrap");
      var z = pageZoom(), gr = g.getBoundingClientRect(), top = Math.ceil((h.getBoundingClientRect().bottom - gr.top) / z) + 6;
      [a, m, e].forEach(function (b) { b.style.setProperty("top", top + "px"); });
      for (i = 0; i < TIERS.length; i++) {
        words(TIERS[i]);
        line(14);
        if (e.getBoundingClientRect().left >= g.getBoundingClientRect().left + 8 * z) break;
      }
      r.selectNodeContents(h);
      // On its own line the name is only cut when it is wider than the group, left of the handle. When the name fits but not the number of links shown after it, the number is left out instead (the cut with dots hid it too).
      var room = ((grip ? grip.getBoundingClientRect().left : gr.right - 44 * z) - h.getBoundingClientRect().left) / z - 12;
      if (h.scrollWidth > room && r.getBoundingClientRect().width <= room * z) {
        h.classList.add("hl-nocount");
        if (h.title) h.removeAttribute("title");
      } else if (h.scrollWidth > room) {
        g.style.setProperty("--hl-name-max", Math.max(60, room) + "px");
        h.classList.add("hl-trim");
        h.title = bname(g);
      } else if (h.title) h.removeAttribute("title");
      return;
    }
    // A name that is still too long is cut with "..." before the buttons. The full name is the tooltip.
    if (h && e.getBoundingClientRect().left < end + 40) {
      g.style.setProperty("--hl-name-max", Math.max(60, e.getBoundingClientRect().left - h.getBoundingClientRect().left - 12) + "px");
      h.classList.add("hl-trim");
      h.title = bname(g);
    } else if (h && h.title) h.removeAttribute("title");
  }
  // Same size for a group of links, the way it works for the cards of a group (gridSame): links that sit side by side share the width of their row equally, which for a list of links means the equal columns of the list, so every width of its own is taken away; and every link takes the height of the tallest link, so none is shorter than its content. It is a change like a pull: Save keeps it, Cancel takes it back, and Undo in the panel takes a Save back.
  function linkSame(name) {
    if (!mode || busy || waiting()) return;
    var g = bgroups().filter(function (x) { return bname(x) === name; })[0];
    var lis = g ? bmarks(g).filter(function (li) { return kindOf(li) === "link"; }) : [];
    if (!lis.length) return;
    // The height to give is that of the tallest link as it is shown now (its own height, pulled or saved, counts), as for the cards.
    var tall = Math.ceil(Math.max.apply(null, lis.map(function (li) { return cssBox(li).height; })) - 0.02);
    // Then every size is taken away, the saved one too (it steps aside, as after a double click), and it is noted which links had one: only those, and the links that get a height, are a change.
    var had = lis.map(function (li) {
      var key = li.getAttribute("data-hl-size"), pulled = !!sized[key];
      clearSize(li);
      var a = cssBox(li);
      li.setAttribute("data-hl-reset", "1");
      greset[key] = true;
      var b = cssBox(li);
      return pulled || Math.abs(a.width - b.width) >= 0.5 || Math.abs(a.height - b.height) >= 0.5;
    });
    var ul = listOfLinks(g);
    if (ul && ul.hasAttribute("data-hl-flow")) { ul.removeAttribute("data-hl-flow"); ul.style.removeProperty("--hl-n"); ul.style.removeProperty("--hl-m"); }
    var nat = lis.map(function (li) { return naturalHeight(li); });
    tall = Math.max(tall, Math.ceil(Math.max.apply(null, nat) - 0.02));
    lis.forEach(function (li, i) {
      var key = li.getAttribute("data-hl-size"), h = tall - nat[i] < 1 ? null : fitHeight(li, tall);
      if (h === null && !had[i]) {
        li.removeAttribute("data-hl-reset");
        delete greset[key];
        delete sized[key];
        return;
      }
      sized[key] = { w: null, h: h };
    });
    rowTops();
    discard = 0;
    refresh();
  }
  function linkDecorate() {
    bgroups().forEach(function (g) {
      var n = bname(g), known = !!linkGroup(n);
      ["hl-gadd hl-gadd-solo hl-ladd", "hl-gadd hl-lsame", "hl-gadd hl-gedit"].forEach(function (cls) {
        var cur = g.querySelector(":scope > ." + cls.split(" ").join("."));
        if (!known && cur) cur.remove();
      });
      if (!known) return;
      var a = pill(g, "hl-gadd hl-gadd-solo hl-ladd", "+ Add link", addLink), e = pill(g, "hl-gadd hl-gedit", "Edit group", editGroup), m = pill(g, "hl-gadd hl-lsame", "Same size", linkSame);
      m.setAttribute("data-group", n);
      m.setAttribute("aria-label", "Give the links of " + n + " the same size");
      m.title = "Give the links of this group the same size: the links of a row share its width, and all take the height of the tallest link";
      a.setAttribute("data-group", n);
      a.setAttribute("aria-label", "Add a link to " + n);
      e.setAttribute("data-group", n);
      e.setAttribute("aria-label", "Edit the group " + n);
      var gg = g.querySelector(":scope > .hl-ggrip");
      if (!gg) {
        gg = el("span", "hl-grip hl-ggrip");
        gg.setAttribute("role", "button");
        gg.tabIndex = 0;
        gg.title = "Drag to move the group";
        g.appendChild(gg);
      }
      gg.setAttribute("aria-label", "Move the group " + n + ". Drag it, or press an arrow key.");
      var pin = isPinned("bgroup:" + slug(n));
      if (pin) gg.remove();
      g.setAttribute("data-hl-drop", "1");
      g.setAttribute("data-hl-move", pin ? "0" : "1");
      // A group of links only has a size of its own on a tab that holds nothing but links (see LINK_TAB); its links have one anywhere.
      sizable(g, g.parentNode && g.parentNode.matches && g.parentNode.matches(LINK_TAB) && !pin ? "bgroup:" + slug(n) : "", "Resize the group " + n, true);
      fit(g, a, e, gg, m);
      bmarks(g).forEach(function (li) {
        var name = bmName(li), can = !!linkByName(name), pen = li.querySelector(":scope > .hl-bedit");
        li.setAttribute("data-hl-move", can ? "1" : "0");
        var lkey = "link:" + slug(n) + "/" + slug(name), was = li.getAttribute("data-hl-size");
        // A link that was dragged into another group, after it was given a size, is known by its new group from then on.
        if (can && was && was !== lkey && sized[was] !== undefined && sized[lkey] === undefined) { sized[lkey] = sized[was]; delete sized[was]; }
        sizable(li, can ? lkey : "", "Resize " + name, true);
        if (can && !pen) {
          pen = el("button", "hl-cedit hl-bedit");
          pen.type = "button";
          pen.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
          pen.addEventListener("click", function () { editLink(pen.getAttribute("data-group"), pen.getAttribute("data-link")); });
          li.appendChild(pen);
        }
        if (!can && pen) pen.remove();
        if (pen) {
          var a = li.querySelector(":scope > a");
          if (a) pen.style.top = (a.offsetTop + a.offsetHeight / 2) + "px";
          pen.setAttribute("data-group", n);
          pen.setAttribute("data-link", name);
          pen.title = "Edit " + name;
          pen.setAttribute("aria-label", "Edit " + name + ". Hold Shift and press the up or down arrow key to move it.");
        }
      });
    });
    linkDraw();
  }
  // Add group is in the bar, on the tab that has groups of links.
  function linkBar() {
    addGroupBtn = el("button", "hl-eb", "Add group");
    addGroupBtn.type = "button";
    addGroupBtn.hidden = true;
    addGroupBtn.addEventListener("click", addGroup);
    bar.insertBefore(addGroupBtn, parts.save);
  }
  function linkDraw() {
    if (addGroupBtn) addGroupBtn.hidden = !(mode && info && info.links && (bgroups().length || /^links$/i.test(activeTab())));
  }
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
  // The colors of single cards, tiles, bookmarks and group labels, as the control panel did before its Look screen was removed.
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
  // The time zone and the city for the clock and the weather. The panel writes them at once.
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
  // Colors and charts in Edit mode. Every pencil window has a Color field (background and accent), written to the control panel at once with the rest of the window. The four charts of the Stats tab are arranged by the grid editor (edit_grid.js).
  var COLORS = ["#e5484d", "#f76b15", "#f5d90a", "#30a46c", "#12a594", "#3e63dd", "#8e4ec6", "#d6409f"];

  // Same rule as the control panel and as 01_groups.js: lower case, every run of other characters becomes one dash.
  function slug(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function colorOf(key) { return (info && info.colors && info.colors[key]) || ""; }

  // The Color field of a window. `value()` is "" for the theme's own look. `changes(key)` is what to send to the panel, or null when nothing changed: the key is the one the item has after the window's other changes (a renamed link has a new key; the panel carries the old color over by itself).
  function colorField(key) {
    var now = colorOf(key), val = now, w = el("div", "hl-fld hl-color"), row = el("div", "hl-clr-row"), chips = [];
    var pick = textInput("color", now || "#3e63dd", 0, "Pick a color"), none = button("Default", "hl-chip"), prev = el("span", "hl-clr-prev");
    pick.className = "hl-clr-pick";
    function paint() {
      none.setAttribute("aria-pressed", String(!val));
      chips.forEach(function (c) { c.b.setAttribute("aria-pressed", String(c.hex === val)); });
      prev.style.setProperty("--c", val || "transparent");
      prev.classList.toggle("hl-none", !val);
    }
    function set(v) { val = v; if (v) pick.value = v; paint(); }
    none.addEventListener("click", function () { set(""); });
    pick.addEventListener("input", function () { set(pick.value.toLowerCase()); });
    kids(row, [prev, none]);
    COLORS.forEach(function (hex) {
      var b = el("button", "hl-clr-sw");
      b.type = "button";
      b.title = hex;
      b.setAttribute("aria-label", "Color " + hex);
      b.style.setProperty("--c", hex);
      b.addEventListener("click", function () { set(hex); });
      chips.push({ b: b, hex: hex });
      row.appendChild(b);
    });
    row.appendChild(pick);
    kids(w, [el("span", "hl-fld-l", "Color"), row, el("span", "hl-fld-h", "Tints the background and sets the accent. Default keeps the look of the theme.")]);
    paint();
    return {
      el: w, key: key, value: function () { return val; }, now: now,
      changes: function (newKey) { return val === now ? null : (function (o) { o[newKey || key] = val || null; return o; })({}); }
    };
  }

  // ---- Charts ----
  var PENCIL_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
  function gcards() { return Array.prototype.slice.call(document.querySelectorAll("#hl-graphs [data-hl-graph]")); }
  function gid(c) { return c.getAttribute("data-hl-graph"); }
  function gcard(id) { return document.querySelector('#hl-graphs [data-hl-graph="' + id + '"]'); }
  function gtitle(c) { var b = c.querySelector(".hl-dk-head b"); return b ? b.textContent.trim() : "chart"; }
  function editGraph(id) {
    if (!mode || busy || unsaved()) return;
    var c = gcard(id);
    if (!c) return;
    var title = gtitle(c), d = dialog("Edit " + title), cl = colorField("graph:" + id), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); });
    save.addEventListener("click", function () {
      var ch = cl.changes();
      if (!ch) { d.close(); return; }
      applyChange({ colors: ch, same: true }, "card", "Color saved. Undo is in the control panel.", err, [save, cancel]);
    });
    kids(d.box, [el("p", "hl-note", "To move or resize the chart, drag the handle at its top or pull its edges and corners."), cl.el, err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), cancel, save])]);
    enterSaves(d.box, save);
    save.focus();
  }
  // The pencil of every chart that the grid editor does not hold (the grid gives the charts it holds their handle, pencil and tools itself, see gridChartTools).
  function graphDecorate() {
    gcards().forEach(function (c) {
      if (c.parentNode && gridHas(c.parentNode)) return;
      var title = gtitle(c), pen = c.querySelector(":scope > .hl-xedit");
      if (!pen) {
        pen = el("button", "hl-cedit hl-xedit");
        pen.type = "button";
        pen.innerHTML = PENCIL_SVG;
        pen.addEventListener("click", function () { editGraph(gid(pen.parentNode)); });
        c.appendChild(pen);
      }
      pen.title = "Edit " + title;
      pen.setAttribute("aria-label", "Edit " + title);
    });
  }
  // What the control panel's Layout and Cards screens used to do, in Edit mode: the tabs and where each group sits (Layout in the bar), a window for every group of cards (name, icon, color, remove), the group a card is in, and putting HomeLab's cards back. Like the other windows, each change is written at once as a step of its own that Undo in the control panel takes back, and the page reloads and opens Edit mode again.
  var layBtn = null, PANEL_GROUPS = ["Customize", "Terminal"];

  function tabsOf() { return (info && info.layout) || []; }
  function layoutGroup(name) {
    var t = tabsOf();
    for (var i = 0; i < t.length; i++) for (var j = 0; j < t[i].groups.length; j++) if (t[i].groups[j].name === name) return t[i].groups[j];
    return null;
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  // Only a tab of links puts groups side by side, so only there is "Groups in a row" offered.
  function takesRows(t) {
    return t.groups.some(function (g) { return /bookmarks/.test(g.kind); }) && t.groups.every(function (g) { return /bookmarks/.test(g.kind) || PANEL_GROUPS.indexOf(g.name) >= 0; });
  }

  // The group a card goes in: one of the open groups, or a new group on a tab. Used by the card window and by Add card.
  function groupPicker(current) {
    var sel = el("select"), gnew = textInput("text", "", 40, "New group name"), tsel = el("select"), w = el("div", "hl-fld");
    sel.setAttribute("aria-label", "Group");
    ((info && info.services) || []).forEach(function (g) { if (!g.locked) sel.appendChild(new Option(g.group, g.group)); });
    sel.appendChild(new Option("A new group...", "__new"));
    sel.value = current;
    if (sel.value !== current) sel.value = "__new";
    gnew.placeholder = "Name of the new group";
    tsel.setAttribute("aria-label", "Tab for the new group");
    tabsOf().forEach(function (t) { tsel.appendChild(new Option("On the tab: " + t.name, t.name)); });
    if (tabsOf().some(function (t) { return t.name === activeTab(); })) tsel.value = activeTab();
    function show() { var nw = sel.value === "__new"; gnew.hidden = tsel.hidden = !nw; }
    sel.addEventListener("change", function () { show(); if (sel.value === "__new") gnew.focus(); });
    show();
    kids(w, [el("span", "hl-fld-l", "Group"), sel, gnew, tsel]);
    return {
      el: w, isNew: function () { return sel.value === "__new"; }, tab: function () { return tsel.value; },
      value: function () { return sel.value === "__new" ? gnew.value.trim() : sel.value; },
      problem: function () { return sel.value === "__new" && !gnew.value.trim() ? "Type a name for the new group." : ""; }
    };
  }

  // A small icon box for a row of the Layout window: the picture, the text and Choose.
  function miniIcon(value, label) {
    var inp = textInput("text", value, 0, label), prev = el("span", "hl-ico-prev"), pane = el("div", "hl-pick"), row = el("div", "hl-row"), w = el("div", "hl-mini");
    inp.placeholder = "mdi-home or plex.svg";
    function redraw() { prev.textContent = ""; prev.appendChild(iconEl(inp.value)); }
    inp.addEventListener("input", redraw);
    redraw();
    pane.hidden = true;
    // An icon chosen from the list counts as typed, so the row that owns the box hears about it.
    function chosen() { redraw(); inp.dispatchEvent(new Event("input", { bubbles: true })); }
    var pick = button("Choose...", "", function () { pane.hidden = !pane.hidden; if (!pane.hidden) openPicker(pane, inp, chosen); });
    kids(row, [prev, inp, pick]);
    kids(w, [row, pane]);
    return { input: inp, el: w };
  }

  // ---- Layout window: tabs, groups, their icons, shapes and columns ----
  function editLayout() {
    if (!mode || busy || unsaved() || !tabsOf().length) return;
    var T = clone(tabsOf()), start = JSON.stringify(T), d = dialog("Tabs and groups"), body = el("div", "hl-lay"), err = el("div", "hl-err"), newTab = textInput("text", "", 24, "Name of the new tab");
    d.box.classList.add("hl-wide");
    err.setAttribute("role", "alert");
    var save = button("Save the layout", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), back = button("Put HomeLab's Cards Back", "", function () { d.close(); restoreHl(); });
    function names() { return T.map(function (t) { return t.name; }); }
    function moveGroup(ti, gi, to) {
      var g = T[ti].groups.splice(gi, 1)[0], dest = T.filter(function (t) { return t.name === to; })[0];
      if (dest) dest.groups.push(g);
      draw();
    }
    function groupRow(t, ti, g, gi) {
      var row = el("div", "hl-lrow"), up = button("Up", "hl-sm"), down = button("Down", "hl-sm"), sel = el("select"), style = el("select"), cols = textInput("number", g.columns, 0, "Columns of " + g.name);
      up.setAttribute("aria-label", "Move " + g.name + " up");
      down.setAttribute("aria-label", "Move " + g.name + " down");
      var locked = isPinned("group:" + g.name);
      up.disabled = locked || gi === 0;
      down.disabled = locked || gi === t.groups.length - 1;
      if (locked) { up.title = down.title = "This group is locked in place. Unlock it in its settings on the page."; }
      up.addEventListener("click", function () { var a = t.groups; a.splice(gi - 1, 0, a.splice(gi, 1)[0]); draw(); });
      down.addEventListener("click", function () { var a = t.groups; a.splice(gi + 1, 0, a.splice(gi, 1)[0]); draw(); });
      sel.setAttribute("aria-label", "Move " + g.name + " to a tab");
      names().forEach(function (n) { sel.appendChild(new Option("Tab: " + n, n)); });
      sel.value = t.name;
      sel.disabled = locked;
      sel.addEventListener("change", function () { if (sel.value !== t.name) moveGroup(ti, gi, sel.value); });
      style.setAttribute("aria-label", "Shape of " + g.name);
      style.appendChild(new Option("Cards in a list", ""));
      style.appendChild(new Option("Cards in a row", "row"));
      style.value = g.style === "row" ? "row" : "";
      style.addEventListener("change", function () { g.style = style.value; });
      cols.min = 1;
      cols.max = 8;
      cols.placeholder = "Columns";
      cols.title = "How many columns (empty = automatic)";
      cols.addEventListener("input", function () {
        var v = cols.value.trim(), n = parseInt(v, 10);
        if (v !== "" && (isNaN(n) || n > 8 || n < 1)) {
          n = isNaN(n) || n < 1 ? 1 : 8;
          cols.value = String(n);
          v = String(n);
          err.textContent = "A group has from 1 to 8 columns. " + g.name + " is set to " + n + ".";
        } else err.textContent = "";
        g.columns = v;
      });
      var ic = miniIcon(g.icon, "Icon of " + g.name);
      ic.input.addEventListener("input", function () { g.icon = ic.input.value.trim(); });
      kids(row, [el("span", "hl-lname", g.name), locked ? el("span", "hl-badge", "locked") : null, g.automatic ? el("span", "hl-badge", "automatic") : null, up, down, sel, style, cols, ic.el]);
      return row;
    }
    function tabBox(t, ti) {
      var box = el("section", "hl-ltab"), head = el("div", "hl-lhead"), nm = textInput("text", t.name, 24, "Name of the tab " + t.name);
      nm.addEventListener("change", function () {
        var v = nm.value.trim();
        if (!v || names().some(function (n, i) { return i !== ti && n === v; })) { nm.value = t.name; err.textContent = v ? "There is already a tab called '" + v + "'." : "A tab needs a name."; return; }
        err.textContent = "";
        t.name = v;
        draw();
      });
      var left = button("Left", "hl-sm"), right = button("Right", "hl-sm");
      left.setAttribute("aria-label", "Move the tab " + t.name + " to the left");
      right.setAttribute("aria-label", "Move the tab " + t.name + " to the right");
      left.disabled = ti === 0;
      right.disabled = ti === T.length - 1;
      left.addEventListener("click", function () { T.splice(ti - 1, 0, T.splice(ti, 1)[0]); draw(); });
      right.addEventListener("click", function () { T.splice(ti + 1, 0, T.splice(ti, 1)[0]); draw(); });
      kids(head, [nm, left, right]);
      box.appendChild(head);
      if (takesRows(t)) {
        var per = el("select"), wrap = el("div", "hl-lper");
        per.setAttribute("aria-label", "Groups in a row on " + t.name);
        per.appendChild(new Option("Standard (2)", ""));
        [1, 2, 3, 4].forEach(function (n) { per.appendChild(new Option(String(n), String(n))); });
        per.value = t.perRow ? String(t.perRow) : "";
        per.addEventListener("change", function () { t.perRow = per.value; });
        kids(wrap, [el("span", "", "Groups in a row"), per]);
        box.appendChild(wrap);
      }
      t.groups.forEach(function (g, gi) { box.appendChild(groupRow(t, ti, g, gi)); });
      if (!t.groups.length) box.appendChild(el("p", "hl-note", "Empty. A tab with no group is not kept."));
      return box;
    }
    function draw() {
      var top = d.box.scrollTop;
      body.textContent = "";
      T.forEach(function (t, ti) { body.appendChild(tabBox(t, ti)); });
      d.box.scrollTop = top;
    }
    var addTab = button("Add a tab", "", function () {
      var v = newTab.value.trim();
      if (!v) { err.textContent = "Type a name for the tab."; newTab.focus(); return; }
      if (names().indexOf(v) >= 0) { err.textContent = "There is already a tab called '" + v + "'."; return; }
      err.textContent = "";
      T.push({ name: v, rowsOk: false, perRow: "", groups: [] });
      newTab.value = "";
      draw();
    });
    save.addEventListener("click", function () {
      if (JSON.stringify(T) === start) { d.close(); return; }
      var tabs = T.filter(function (t) { return t.groups.length; }).map(function (t) {
        return { name: t.name, perRow: takesRows(t) ? t.perRow : "", groups: t.groups.map(function (g) { return { name: g.name, icon: g.icon || "", style: g.style || "", columns: g.columns === "" || g.columns === undefined ? "" : g.columns }; }) };
      });
      applyChange({ more: [{ op: "layout", data: { tabs: tabs } }], same: true }, "card", "Layout saved. Undo is in the control panel.", err, [save, cancel, back, addTab]);
    });
    kids(d.box, [el("p", "hl-note", "Each box is a tab of the dashboard. Move a group to another tab, change the order with Up and Down, and choose how its cards are laid out. Drag cards and groups on the page itself to place them more precisely. The page changes when you save the layout."),
      kids(el("div", "hl-lnew"), [newTab, addTab]), body, err,
      kids(el("div", "hl-actions"), [back, el("span", "hl-grow"), cancel, save])]);
    draw();
    enterSaves(d.box, save);
  }

  // Cards that HomeLab ships, hidden or changed, return to their own name, icon and group.
  function restoreHl() {
    if (!mode || busy || unsaved()) return;
    var d = dialog("Put HomeLab's cards back?"), err = el("div", "hl-err");
    err.setAttribute("role", "alert");
    var no = button("Cancel", "", function () { d.close(); }), yes = button("Put Them Back", "hl-main", function () {
      applyChange({ more: [{ op: "hlrestore", data: {} }], same: true }, "card", "HomeLab's cards are back. Undo is in the control panel.", err, [yes, no]);
    });
    kids(d.box, [el("p", "hl-note", "HomeLab's own cards return to their name, icon and group, and hidden ones show again, the cards of its apps (Speedtest, Immich and the others) included. A card of an app that comes back has no key in it yet: add it with the pencil, or use Undo in the control panel to take the hiding back with its key. Cards you added are kept. Undo takes this whole step back."), err, kids(el("div", "hl-actions"), [el("span", "hl-grow"), no, yes])]);
    yes.focus();
  }

  // ---- A group of cards: name, icon, color, and removing it ----
  function editCardGroup(group) {
    if (!mode || busy || unsaved()) return;
    var gi = groupInfo(group);
    if (!gi || gi.locked) return;
    var lg = layoutGroup(group), d = dialog("Edit the group " + group), err = el("div", "hl-err"), fixed = !!gi.automatic;
    err.setAttribute("role", "alert");
    var nm = textInput("text", group, 40, "Group name"), ic = iconField(lg ? lg.icon : ""), cl = colorField("group:" + group), pf = pinField("group:" + group);
    var save = button("Save", "hl-main"), cancel = button("Cancel", "", function () { d.close(); }), rm = fixed ? null : button("Remove the group", "hl-bad");
    var ctl = [save, cancel, rm], actions = el("div", "hl-actions"), ask = el("div", "hl-confirm");
    ask.hidden = true;
    kids(d.box, [fixed ? el("p", "hl-note", "HomeLab fills in this group, so it keeps its name and its cards. Its icon and color can be changed.") : field("Group name", nm), ic.el, cl.el, pf.el, err]);
    save.addEventListener("click", function () {
      var n = fixed ? group : nm.value.trim();
      if (!n) { err.textContent = "Type a name for the group."; nm.focus(); return; }
      setPinned("group:" + group, false);
      setPinned("group:" + n, pf.box.checked);
      var more = [], icon = ic.input.value.trim();
      if (lg && icon !== (lg.icon || "")) {
        var tabs = clone(tabsOf());
        tabs.forEach(function (t) { t.groups.forEach(function (g) { if (g.name === group) g.icon = icon; }); });
        more.push({ op: "layout", data: { tabs: tabs } });
      }
      if (n !== group) more.push({ op: "group", data: { group: { op: "rename", group: group, to: n } } });
      var colors = cl.changes("group:" + n);
      if (!more.length && !colors) { d.close(); refresh(); return; }
      applyChange({ more: more, colors: colors, same: true }, "card", n !== group ? "Group renamed. Undo is in the control panel." : "Group saved. Undo is in the control panel.", err, ctl);
    });
    if (rm) {
      var count = gi.cards.length;
      var yes = button("Remove the group", "hl-bad", function () {
        applyChange({ more: [{ op: "group", data: { group: { op: "remove", group: group } } }], same: true }, "card", "Group removed. Undo is in the control panel.", err, ctl.concat([yes, no]));
      }), no = button("Keep it", "", function () { ask.hidden = true; actions.hidden = false; save.focus(); });
      kids(ask, [el("p", "", "Remove the whole group " + group + " and its " + count + " card" + (count === 1 ? "" : "s") + "? Undo in the control panel brings them back."), kids(el("div", "hl-actions"), [no, yes])]);
      rm.addEventListener("click", function () { actions.hidden = true; ask.hidden = false; no.focus(); });
    }
    kids(actions, [rm, el("span", "hl-grow"), cancel, save]);
    kids(d.box, [actions, ask]);
    enterSaves(d.box, save);
    if (!fixed) { nm.focus(); nm.select(); } else save.focus();
  }

  // The Layout button of the bar and the Edit group button of every open group of cards.
  function layBar() {
    layBtn = el("button", "hl-eb", "Layout");
    layBtn.type = "button";
    layBtn.title = "Tabs, the tab of each group, icons, shapes and columns";
    layBtn.hidden = true;
    layBtn.addEventListener("click", editLayout);
    bar.insertBefore(layBtn, parts.save);
  }
  function layDraw() { if (layBtn) layBtn.hidden = !(mode && info && tabsOf().length); }
  function groupEditButton(g, group, can) {
    var b = g.querySelector(":scope > .hl-gedit-c"), a = g.querySelector(":scope > .hl-gsame") || g.querySelector(":scope > .hl-gadd");
    if (can && !b) {
      b = el("button", "hl-gbtn hl-gedit-c", "Edit group");
      b.type = "button";
      b.addEventListener("click", function () { editCardGroup(b.getAttribute("data-group")); });
      g.appendChild(b);
    }
    if (!can && b) { b.remove(); return; }
    if (!b) return;
    b.setAttribute("data-group", group);
    b.setAttribute("aria-label", "Edit the group " + group);
    if (a) b.style.right = (parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8) + "px";
  }
  // ---- Grid editor: the cards of every group, and the row of charts on the Stats tab, laid out by GridStack ----
  // GridStack is loaded from the control panel while Edit mode is open, and is never part of the normal page. What it shows is saved by the panel as plain CSS Grid rules (rows of 5 pixels), so the saved layout needs no script.
  // Columns (edit-mode-77): a tab has one set of 24 column lines across its row of groups. A group with a width of its own covers a whole number of them (--hl-span, written by the panel), and its cards are laid out on those same columns, so a card of one group on a column line lines up with a card of another group on that line. A group without a width (and the row of charts) has all 24. L.cols is the number of columns of a list.
  var GRID = { cols: 24, row: 5, gap: 4, min: 80 }, GRID_CHARTS = "@charts", GRID_CHART_IDS = ["docker-cpu", "docker-mem", "temp", "plays"];
  var GRID_ICONS = {
    lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
    unlock: "M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2z",
    reset: "M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"
  };
  var HINT_GRID = "Drag a card by its handle or pull its edges. Save keeps it.";
  var gridLists = [], gridLoad = null, gridTok = 0, gridOff = [], gridAsk = 0, gridMore = null, gridFollowing = null;
  // The Downloaders row and the apps it opens and closes. A closed row hides its apps, so in a saved layout they stay below every other card of their group (edit-mode-74): hiding them then leaves no gap, because nothing is placed under them.
  var GRID_DL = "downloaders-card", GRID_DL_APPS = ["metube-card", "downtify-card"], GRID_PLAYER = "navidrome-card";
  function gridPlayerShut() { return document.documentElement.classList.contains("hl-player-min") && !!document.getElementById(GRID_PLAYER); }
  function gridTab() { return gridCandidates().length > 0; }
  function gridActive() { return gridLists.length > 0; }
  function gridWide() { return !window.matchMedia(NARROW).matches; }
  // The columns of its tab a group covers: its width in columns, or all of them.
  function gridSpan(g) {
    var v = g ? parseInt(window.getComputedStyle(g).getPropertyValue("--hl-span"), 10) : NaN;
    return v >= 1 && v <= GRID.cols ? v : GRID.cols;
  }
  // The columns of a list: those of its saved layout, or those its group covers.
  function gridColsOf(ul) {
    var cs = window.getComputedStyle(ul);
    if (cs.getPropertyValue("--hl-grid").trim() === "1" && cs.display === "grid") {
      var n = cs.gridTemplateColumns.trim().split(/\s+/).length;
      if (n >= 1 && n <= GRID.cols) return n;
    }
    return gridSpan(ul.closest(".services-group"));
  }
  // The cards of a layout of `have` columns on `want` columns: every edge goes to the nearest column line, so cards that touch still touch and none overlap. Must match grid_scale of the panel.
  function gridScale(items, have, want) {
    return items.map(function (it) {
      var x = Math.min(want - 1, Math.round(it.x * want / have)), r = Math.min(want, Math.max(x + 1, Math.round((it.x + it.w) * want / have)));
      var o = {};
      Object.keys(it).forEach(function (k) { o[k] = it[k]; });
      o.x = x;
      o.w = r - x;
      return o;
    });
  }

  // The charts of the Stats tab that can be arranged: the four that are drawn, once there is data for them.
  function gridChartCards() {
    var box = document.getElementById("hl-graphs");
    if (!box || box.hidden || box.querySelector(".hl-dk-empty")) return [];
    return Array.prototype.filter.call(box.querySelectorAll("[data-hl-graph]"), function (c) {
      return GRID_CHART_IDS.indexOf(c.getAttribute("data-hl-graph")) >= 0 && c.getBoundingClientRect().width > 0;
    });
  }

  // The groups whose cards the grid can take over: every card has an id (that is how the panel finds it), and none of them belongs to the panel itself or is locked.
  // While the Navidrome player is closed, its group shows the layout of Homepage (its saved layout only applies with the player open), so the grid leaves that group until the player is opened.
  function gridCandidates() {
    var out = [];
    groups().forEach(function (g) {
      var n = gname(g), gi = groupInfo(n), ul = listOf(g), cards = cardsOf(g);
      if (!n || !gi || gi.locked || !ul || !cards.length || ul.querySelectorAll(":scope > li").length !== cards.length) return;
      if (!cards.every(function (c) { return c.id && /^[A-Za-z0-9_-]+$/.test(c.id) && !locked[c.getAttribute("data-name")]; })) return;
      if (gridPlayerShut() && cards.some(function (c) { return c.id === GRID_PLAYER; })) return;
      out.push({ name: n, ul: ul, cards: cards, cols: gridColsOf(ul) });
    });
    var charts = gridChartCards();
    if (charts.length) out.push({ name: GRID_CHARTS, charts: true, box: document.getElementById("hl-graphs"), cards: charts, cols: GRID.cols });
    return out;
  }

  function gridLib() {
    if (window.GridStack) return Promise.resolve();
    if (gridLoad) return gridLoad;
    gridLoad = new Promise(function (ok, no) {
      var css = document.createElement("link"), js = document.createElement("script");
      css.rel = "stylesheet";
      css.href = origin + "/gridstack.css";
      js.src = origin + "/gridstack.js";
      js.onload = ok;
      js.onerror = function () { gridLoad = null; no(new Error("The grid editor could not be loaded from the control panel. Run: sudo homelab-setup upgrade")); };
      document.head.appendChild(css);
      document.head.appendChild(js);
    });
    return gridLoad;
  }

  // The height a card needs for its own content, measured with the height taken away, in CSS pixels.
  function gridNatural(card) {
    var old = card.getAttribute("style");
    card.style.setProperty("height", "auto", "important");
    card.style.setProperty("min-height", "0", "important");
    var z = pageZoom(), h = card.getBoundingClientRect().height / z;
    if (old === null) card.removeAttribute("style"); else card.setAttribute("style", old);
    // The browser lays boxes out in 1/64 of a screen pixel, so on a zoomed page a box of whole rows can read back a fraction of that step taller (757.0139 px for 757 at 1920 px, run 32), which was rounded up to one more row. That step is taken away; it is far less than a pixel, so nothing is cut.
    return Math.max(0, h - 1 / 64 / z);
  }

  // Where every card is now, in cells of the grid. A list that already has a saved grid is measured from its own box; any other list is measured from the layout Homepage gave it, so the cards do not move when the grid takes over.
  // A saved chart keeps its margin at the top of the box, where a saved card is pulled up by it, so the charts are measured from below that margin.
  // Boxes are read in CSS pixels (cssBox), the unit of the rows: on a page zoomed to fit the screen (0.9 or 1.1) the zoomed boxes had given every card about 10 % fewer or more rows (edit-mode-74).
  function gridMeasure(L) {
    var g = GRID, base = L.box || L.ul, r = cssBox(base), saved = window.getComputedStyle(base).getPropertyValue("--hl-grid").trim() === "1";
    var cw = (saved ? r.width : r.width + 2 * g.gap) / L.cols, ox = saved ? r.left + g.gap : r.left, oy = saved && L.charts ? r.top + g.gap : r.top;
    L.saved = saved;
    // A chart is measured where it is, before it is put into an item of its own; the lock of a chart is on the chart, the lock of a card on its list item.
    var pairs = L.pairs || L.cards.map(function (li) { return { el: li, card: li.firstElementChild }; });
    // The apps of a closed Downloaders row are shown for a moment, so their place (saved, or where Homepage puts them) is measured too.
    var shut = L.cards.filter(function (li) { return li.classList.contains("hl-dl-shut"); });
    shut.forEach(function (li) { li.classList.remove("hl-dl-shut"); });
    try { return gridMeasureItems(L, pairs, g, r, cw, ox, oy); } finally { shut.forEach(function (li) { li.classList.add("hl-dl-shut"); }); }
  }
  function gridMeasureItems(L, pairs, g, r, cw, ox, oy) {
    return pairs.map(function (p) {
      var li = p.el, card = p.card, b = cssBox(card || li);
      var minW = Math.max(1, Math.ceil((g.min + 2 * g.gap) / cw)), minH = Math.max(1, Math.ceil(((card ? gridNatural(card) : b.height) + 2 * g.gap) / g.row));
      var it = { el: li, minW: minW, minH: minH, lock: window.getComputedStyle(L.charts ? card : li).getPropertyValue("--hl-lock").trim() === "1" };
      if (!b.width || !b.height) { it.w = Math.min(L.cols, Math.ceil(L.cols / 2)); it.h = minH; it.auto = true; return it; }
      // A card of a saved layout is put where its saved rule puts it (grid-column and grid-row, in whole columns and rows). Measured in pixels, a card on a zoomed page could come out half a row off and be shown one row lower than saved (Continue Watching at 1920 px, run 31).
      var at = L.saved && !L.charts ? gridSavedPlace(li, L.cols) : null;
      if (at) { it.x = at[0]; it.w = Math.max(minW, at[1]); it.y = at[2]; it.h = Math.max(minH, at[3]); return it; }
      it.w = Math.min(L.cols, Math.max(minW, Math.round((b.width + 2 * g.gap) / cw)));
      it.x = Math.min(L.cols - it.w, Math.max(0, Math.round((b.left - ox) / cw)));
      it.y = Math.max(0, Math.round((b.top - oy) / g.row));
      it.h = Math.max(minH, Math.round((b.height + 2 * g.gap) / g.row));
      return it;
    });
  }

  // The place a saved rule gives a card: [x, w, y, h] from "grid-column: x+1 / span w; grid-row: y+1 / span h", or null when the card has no such rule.
  function gridSavedPlace(li, cols) {
    var cs = window.getComputedStyle(li), num = function (v) { return /^\d+$/.test(v) ? parseInt(v, 10) : NaN; }, span = function (v) { var m = /^span (\d+)$/.exec(v); return m ? parseInt(m[1], 10) : NaN; };
    var c0 = num(cs.gridColumnStart), w = span(cs.gridColumnEnd), r0 = num(cs.gridRowStart), h = span(cs.gridRowEnd);
    if (!(c0 >= 1 && w >= 1 && r0 >= 1 && h >= 1) || c0 - 1 + w > cols) return null;
    return [c0 - 1, w, r0 - 1, h];
  }

  // A small tool of a card: a picture, with its name written for screen readers and shown as a tip.
  function gridButton(cls, text, title, fn, icon) {
    var b = el("button", "hl-gtool " + cls);
    b.type = "button";
    b.title = title;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor"></path></svg><span class="hl-glabel"></span>';
    gridIcon(b, icon, text);
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  }

  function gridIcon(b, icon, text) {
    b.querySelector("path").setAttribute("d", GRID_ICONS[icon]);
    b.querySelector(".hl-glabel").textContent = text;
    b.setAttribute("aria-label", text);
  }

  // The charts sit in two boxes that are not drawn, so for the grid they are put into a list of their own, one item each, and put back when the grid editor stops. Nothing is changed for good: the saved rules place them where they are.
  function gridChartsPrepare(L) {
    L.pairs = L.cards.map(function (c) {
      var li = document.createElement("li");
      li.id = "gc-" + c.getAttribute("data-hl-graph");
      return { el: li, card: c };
    });
    L.measured = gridMeasure(L);
    L.homes = L.cards.map(function (c) { return { card: c, parent: c.parentNode, next: c.nextSibling, reset: c.getAttribute("data-hl-reset") }; });
    var ul = document.createElement("ul");
    ul.className = "hl-gcharts";
    L.pairs.forEach(function (p) {
      var c = p.card;
      Array.prototype.forEach.call(c.querySelectorAll(":scope > .hl-xgrip, :scope > .hl-xedit, :scope > .hl-rz"), function (n) { n.remove(); });
      c.removeAttribute("data-hl-size");
      c.setAttribute("data-hl-reset", "1");
      p.el.appendChild(c);
      ul.appendChild(p.el);
    });
    L.box.appendChild(ul);
    L.ul = ul;
    L.cards = L.pairs.map(function (p) { return p.el; });
  }
  function gridChartTools(li) {
    var c = li.firstElementChild, id = c.getAttribute("data-hl-graph"), title = gtitle(c);
    var gr = el("span", "hl-grip hl-cgrip");
    gr.setAttribute("role", "button");
    gr.tabIndex = 0;
    gr.title = "Drag to move";
    gr.setAttribute("aria-label", "Move " + title + ". Drag it, or press an arrow key.");
    li.appendChild(gr);
    var pen = el("button", "hl-cedit");
    pen.type = "button";
    pen.innerHTML = PENCIL_SVG;
    pen.title = "Edit " + title;
    pen.setAttribute("aria-label", "Edit " + title);
    pen.addEventListener("click", function () { editGraph(id); });
    li.appendChild(pen);
  }
  // The name a card has in the saved layout: its id, or for a chart the id of the chart.
  function gridKey(li) { return li.id.replace(/^gc-/, ""); }

  function gridBuild(L) {
    var g = GRID, items = L.measured || gridMeasure(L);
    var panel = L.ul.parentElement;
    L.keep = { panel: panel.getAttribute("style"), ul: L.ul.getAttribute("style"), li: items.map(function (it) { return it.el.getAttribute("style"); }) };
    L.order = L.cards.map(function (c) { return c.getAttribute("data-name"); });
    // The list starts one gap higher, so each card (inset by the gap) stays where it was.
    var cs = window.getComputedStyle(L.ul), grp = L.charts ? null : L.ul.closest(".services-group"), tail = grp ? gridTail(grp, items) : null;
    L.ul.style.setProperty("--hl-gmt", (parseFloat(cs.marginTop) || 0) - g.gap + "px");
    L.ul.style.setProperty("--hl-gmb", (parseFloat(cs.marginBottom) || 0) - g.gap + "px");
    L.ul.classList.add("grid-stack");
    items.forEach(function (it) {
      var li = it.el, card = li.firstElementChild;
      li.classList.add("grid-stack-item");
      li.setAttribute("data-hl-reset", "1");
      if (card) card.classList.add("grid-stack-item-content");
      if (!it.auto) { li.setAttribute("gs-x", it.x); li.setAttribute("gs-y", it.y); } else li.setAttribute("gs-auto-position", "true");
      li.setAttribute("gs-w", it.w);
      li.setAttribute("gs-h", it.h);
      li.setAttribute("gs-min-w", it.minW);
      li.setAttribute("gs-min-h", it.minH);
      li.setAttribute("gs-max-h", Math.floor(MAXH / g.row));
      if (it.lock) { li.setAttribute("gs-locked", "true"); li.setAttribute("gs-no-move", "true"); li.setAttribute("gs-no-resize", "true"); li.classList.add("hl-glocked"); }
      Array.prototype.forEach.call(li.querySelectorAll(":scope > .hl-rz"), function (z) { z.remove(); });
      li.removeAttribute("data-hl-size");
      if (L.charts) gridChartTools(li);
      var tools = el("span", "hl-gtools");
      tools.appendChild(gridButton("hl-glockbtn", it.lock ? "Unlock" : "Lock", "Lock this card so it cannot be moved or resized", function () { gridLock(L, li); }, it.lock ? "unlock" : "lock"));
      tools.appendChild(gridButton("hl-gresetbtn", "Reset", "Put this card back where it was when Edit mode was opened", function () { gridReset(L, li); }, "reset"));
      li.appendChild(tools);
    });
    if (!L.charts) { panel.style.setProperty("overflow", "clip", "important"); gridSameButton(L); }
    L.gs = window.GridStack.init({
      column: L.cols, cellHeight: g.row, margin: g.gap, float: true, animate: true,
      handle: ".hl-cgrip", draggable: { handle: ".hl-cgrip", appendTo: "body", scroll: false }, resizable: { handles: "n,ne,e,se,s,sw,w,nw" }, alwaysShowResizeHandle: true, acceptWidgets: false
    }, L.ul);
    L.gs.on("dragstart resizestart", function (e, el) {
      gridZoomFix(el);
      gridGrabFix(el);
      gridFollow(el);
      if (el && el.gridstackNode) L.was = { x: el.gridstackNode.x, y: el.gridstackNode.y, w: el.gridstackNode.w, h: el.gridstackNode.h };
      document.documentElement.classList.add("hl-dragmode");
    });
    L.touched = {};
    L.gs.on("dragstop resizestop", function (e, el) {
      if (el && el.id) L.touched[gridKey(el)] = true;
      if (e && e.type === "resizestop") gridFitSoon(L, [el], L.was);
      gridFollow(null);
      document.documentElement.classList.remove("hl-dragmode");
      gridDlKeep(L);
      refresh();
    });
    L.gs.on("change", function () { gridDlKeep(L); refresh(); });
    gridDlKeep(L);
    gridHeightFollow(L.gs);
    // The room between the last card and the bottom of the group stays what the page has (the margin of the last card, the margin of the list), so the group keeps its height (edit-mode-74).
    if (tail !== null) {
      var now = gridTail(grp, items);
      if (now !== null && Math.abs(now - tail) > 0.5) L.ul.style.setProperty("--hl-gmb", (parseFloat(L.ul.style.getPropertyValue("--hl-gmb")) || 0) + tail - now + "px");
    }
  }
  // Keeps the Downloaders row under every other card of its group, and its apps under the row (see GRID_DL). Cards that sit lower are not moved: the row and its apps go down below them.
  function gridDlKeep(L) {
    var dl = gridNodes(L).filter(function (li) { return li.id === GRID_DL; })[0];
    if (!dl || L.dlBusy) return;
    var nodes = gridNodes(L).map(function (li) { return li.gridstackNode; }), row = dl.gridstackNode;
    var apps = nodes.filter(function (n) { return GRID_DL_APPS.indexOf(n.el.id) >= 0; }), rest = nodes.filter(function (n) { return n !== row && apps.indexOf(n) < 0; });
    var floor = rest.reduce(function (m, n) { return Math.max(m, n.y + n.h); }, 0), moves = [];
    if (row.y < floor) moves.push([row.el, floor]);
    var top = Math.max(row.y, floor) + row.h, low = apps.reduce(function (m, n) { return Math.min(m, n.y); }, Infinity);
    if (apps.length && low < top) apps.forEach(function (n) { moves.push([n.el, n.y + top - low]); });
    if (!moves.length) return;
    L.dlBusy = true;
    try {
      L.gs.batchUpdate();
      // The apps first, lowest first, so the row has room to come down above them.
      moves.slice().reverse().forEach(function (m) { L.gs.update(m[0], { y: m[1] }); });
      L.gs.batchUpdate(false);
    } finally { L.dlBusy = false; }
    gridHeightFollow(L.gs);
  }
  // The distance from the bottom of the lowest card to the bottom of its group, in CSS pixels.
  function gridTail(grp, items) {
    var last = null;
    items.forEach(function (it) { var c = it.el.firstElementChild || it.el; if (c.getBoundingClientRect().height) last = Math.max(last === null ? -1e9 : last, cssBox(c).bottom); });
    return last === null ? null : cssBox(grp).bottom - last;
  }

  // GridStack gives the list the height of its rows in its inline style, which a saved layout (a fixed height with !important) would override, so the group ended up to 8 px shorter in Edit mode. Each height GridStack sets is copied into a variable that the rules of the grid editor put first.
  function gridHeightFollow(gs) {
    var p = Object.getPrototypeOf(gs);
    if (p && typeof p._updateContainerHeight === "function" && !p.hlHeight) {
      var orig = p._updateContainerHeight;
      p._updateContainerHeight = function () {
        var out = orig.apply(this, arguments), h = this.el && this.el.style.height;
        // The apps of a closed Downloaders row are hidden and sit below every other card, so the list ends at the last card that is shown, as on the saved page.
        if (h && this.engine && this.engine.nodes.some(function (n) { return n.el && n.el.classList.contains("hl-dl-shut"); })) {
          var rows = this.engine.nodes.reduce(function (m, n) { return n.el && !n.el.classList.contains("hl-dl-shut") ? Math.max(m, n.y + n.h) : m; }, 0);
          h = rows * (this.opts.cellHeight || GRID.row) + "px";
        }
        if (this.el) { if (h) this.el.style.setProperty("--hl-gh", h); else this.el.style.removeProperty("--hl-gh"); }
        return out;
      };
      p.hlHeight = true;
    }
    if (p && p.hlHeight) gs._updateContainerHeight();
  }

  // The Same size button of a group sits between its Add card and Edit group buttons while the grid editor holds the group.
  function gridSameButton(L) { gridSameFor(L.ul.closest(".services-group"), L.name); }
  function gridSameFor(g, name) {
    if (!g || g.querySelector(":scope > .hl-gsame")) return;
    var b = el("button", "hl-gbtn hl-gsame", "Same size"), a = g.querySelector(":scope > .hl-gadd");
    b.type = "button";
    b.title = "Give the cards of this group the same size: the cards of a row share its width, and all take the height of the tallest card";
    b.setAttribute("aria-label", "Give the cards of " + name + " the same size");
    b.addEventListener("click", function () { gridSameClick(name); });
    g.appendChild(b);
    b.style.right = (a ? parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8 : 62) + "px";
    gridEditAfter(g);
  }
  // The group is looked up when the button is pressed, because the grid is built again when a tab or the player changes.
  function gridSameClick(name) {
    var L = gridLists.filter(function (x) { return x.name === name && !x.charts; })[0];
    if (L) { gridSame(L); return; }
    // While the Navidrome player is closed its group keeps the layout of Homepage and the grid leaves it (edit-mode-74), so Same size opens the player first; the grid then takes the group, and Same size is done there. The grid is built again for that, so nothing may be unsaved.
    if (!mode || busy || !gridPlayerShut()) return;
    if (dirty) { say("Save or cancel first: Same size opens the player of this group, and the grid is built again for it.", true); return; }
    // The arrow of the player opens it and remembers the choice, as when it is pressed; a page without the arrow is opened the same way by hand.
    var open = document.querySelector("#" + GRID_PLAYER + " .hl-shrink");
    if (open) open.click();
    else {
      try { window.localStorage.setItem("hl-player-shrunk", "0"); } catch (e) { /* the choice is only not remembered */ }
      document.documentElement.classList.remove("hl-player-min");
    }
    var tries = 0;
    (function look() {
      var M = gridLists.filter(function (x) { return x.name === name && !x.charts; })[0];
      if (M) { gridSame(M); return; }
      if (++tries < 50 && mode) window.setTimeout(look, 100);
    })();
  }
  // Every group has Same size: the group of the player has it while the player is closed too.
  function gridSameShut() {
    if (!mode || !gridWide() || !gridPlayerShut()) return;
    groups().forEach(function (g) {
      if (!g.querySelector("#" + GRID_PLAYER) || gridLists.some(function (L) { return L.ul && L.ul.closest(".services-group") === g; })) return;
      var n = gname(g), gi = groupInfo(n);
      if (n && gi && !gi.locked) gridSameFor(g, n);
    });
  }
  // Edit group moves left of the button next to it.
  function gridEditAfter(g) {
    var e = g.querySelector(":scope > .hl-gedit-c"), a = g.querySelector(":scope > .hl-gsame") || g.querySelector(":scope > .hl-gadd");
    if (e && a) e.style.right = (parseFloat(window.getComputedStyle(a).right) + a.offsetWidth + 8) + "px";
  }
  // Cards that sit side by side form a row and share the 24 columns equally; every card takes the height of the tallest card, so none is shorter than its content. The rows keep their order, one under the other.
  function gridSame(L) {
    if (!mode || busy) return;
    var nodes = gridNodes(L).map(function (li) { return li.gridstackNode; }), rows = [], h = 0, y = 0;
    if (nodes.some(function (n) { return n.locked; })) { say("A card of this group is locked. Unlock it first.", true); return; }
    nodes.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    nodes.forEach(function (n) {
      var row = rows[rows.length - 1];
      if (row && n.y < row.end) { row.items.push(n); row.end = Math.min(row.end, n.y + n.h); } else rows.push({ items: [n], end: n.y + n.h });
      h = Math.max(h, n.h);
    });
    rows.forEach(function (row) {
      var k = row.items.length, x = 0;
      row.items.sort(function (a, b) { return a.x - b.x; }).forEach(function (n, i) {
        var w = Math.floor(L.cols / k) + (i < L.cols % k ? 1 : 0);
        L.gs.update(n.el, { x: x, y: y, w: w, h: h });
        L.touched[gridKey(n.el)] = true;
        x += w;
      });
      y += h;
    });
    gridFitSoon(L, nodes.map(function (n) { return n.el; }));
    refresh();
  }

  // A card made narrower wraps its text onto more lines, so the height it needs grows. Once the card has its new size (after the animation of GridStack), a card whose content does not fit any more is made as large as its content, so no text is cut. It grows on the side that was pulled (`was` is the card before a pull), so the edge that was not touched stays where it is.
  function gridFitSoon(L, lis, was) {
    window.setTimeout(function () {
      if (gridLists.indexOf(L) < 0) return;
      var g = GRID, z = parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1, cw = L.ul.getBoundingClientRect().width / z / L.cols, changed = false;
      lis.forEach(function (li) {
        var card = li && li.firstElementChild, n = li && li.gridstackNode;
        if (!card || !n || n.locked) return;
        // The page can animate a size longer than GridStack does (the motion setting of the Look), so the card is measured with its transitions off: it then has its new size at once. Measured during the animation, a card made narrower still had its old width and got it back (Continue Watching, run 31).
        var still = [li, card].map(function (e) { var v = e.style.getPropertyValue("transition"), pr = e.style.getPropertyPriority("transition"); e.style.setProperty("transition", "none", "important"); return [e, v, pr]; });
        void card.offsetWidth;
        var frameW = card.offsetWidth - card.clientWidth, frameH = card.offsetHeight - card.clientHeight;
        var left = !!was && n.x !== was.x && n.x + n.w === was.x + was.w, up = !!was && n.y !== was.y && n.y + n.h === was.y + was.h;
        // past the edge of the group it grows on the other side as well
        var w = Math.min(L.cols, Math.max(n.w, Math.ceil((card.scrollWidth + frameW + 2 * g.gap) / cw - 0.05)));
        var x = left ? Math.max(0, n.x + n.w - w) : Math.min(n.x, L.cols - w), y0 = n.y, h0 = n.h;
        // The width is given back first, so the height is measured with the text at that width (at the narrow width it wraps more and asks for more height than it needs). GridStack animates the width, so the animation is off while it is measured.
        var tr = li.style.getPropertyValue("transition"), trp = li.style.getPropertyPriority("transition"), wide = w !== n.w;
        if (wide) { li.style.setProperty("transition", "none", "important"); L.gs.update(li, { x: x, w: w }); changed = true; }
        var h = Math.max(h0, Math.ceil((card.scrollHeight + frameH + 2 * g.gap) / g.row - 0.05));
        if (wide) { if (tr) li.style.setProperty("transition", tr, trp); else li.style.removeProperty("transition"); }
        var y = up ? Math.max(0, y0 + h0 - h) : y0;
        still.forEach(function (x) { if (x[1]) x[0].style.setProperty("transition", x[1], x[2]); else x[0].style.removeProperty("transition"); });
        if (h !== n.h || y !== n.y) { L.gs.update(li, { y: y, h: h }); changed = true; }
      });
      if (changed) refresh();
    }, 350);
  }

  // A group with a saved layout gives its cards a top, a width and a height of their own (the saved rules, which work without the script). While a card is dragged or resized GridStack moves it with its inline style and reads its place back at once, so right after GridStack sets that style it is copied into variables that the rules of the grid editor put first; otherwise a dragged card stayed at the top of its group.
  var GRID_FOLLOW = ["top", "left", "width", "height"];
  function gridCopy(el) {
    GRID_FOLLOW.forEach(function (p) {
      var v = el.style.getPropertyValue(p);
      if (v) el.style.setProperty("--hl-d-" + p, v); else el.style.removeProperty("--hl-d-" + p);
    });
  }
  function gridFollow(li) {
    if (gridFollowing) { GRID_FOLLOW.forEach(function (p) { gridFollowing.style.removeProperty("--hl-d-" + p); }); gridFollowing = null; }
    if (!li || !li.ddElement) return;
    [[li.ddElement.ddDraggable, "_dragFollow", "helper"], [li.ddElement.ddResizable, "_applyChange", "el"]].forEach(function (w) {
      var p = w[0] && Object.getPrototypeOf(w[0]), name = w[1], key = w[2];
      if (!p || typeof p[name] !== "function" || p["hl" + name]) return;
      var orig = p[name];
      p[name] = function () {
        var out = orig.apply(this, arguments), el = this[key];
        if (el && el.classList && el.classList.contains("grid-stack-item")) gridCopy(el);
        return out;
      };
      p["hl" + name] = true;
    });
    gridCopy(li);
    gridFollowing = li;
  }

  // GridStack scales the smallest size of a card for a zoomed page, but not the largest, so on a page zoomed above 1 (see the page fit of the extras) a wide card was cut to about 91 % of its group as soon as a pull started. The largest sizes are scaled the same way, once for all cards.
  function gridZoomFix(li) {
    var r = li && li.ddElement && li.ddElement.ddResizable, p = r && Object.getPrototypeOf(r);
    if (!p || p.hlZoomFix || typeof p._constrainSize !== "function") return;
    var keys = ["maxWidth", "maxWidthMoveLeft", "maxHeight", "maxHeightMoveUp"], orig = p._constrainSize;
    p._constrainSize = function () {
      var o = this.option || {}, s = this.rectScale || { x: 1, y: 1 }, keep = keys.map(function (k) { return o[k]; });
      keys.forEach(function (k) { if (o[k]) o[k] = o[k] / (k.indexOf("Width") > 0 ? s.x : s.y); });
      try { return orig.apply(this, arguments); } finally { keys.forEach(function (k, i) { o[k] = keep[i]; }); }
    };
    p.hlZoomFix = true;
  }

  // GridStack starts a drag only after the pointer has moved a little, and takes the grab point from that first move, so the card stayed behind the pointer by the length of that move: a quick drag of 700 px in 12 steps landed 11 rows short (Continue Watching at 2560 px, run 31). The grab point is taken where the button was pressed, so the card stays under the pointer.
  function gridGrabFix(li) {
    var d = li && li.ddElement && li.ddElement.ddDraggable, p = d && Object.getPrototypeOf(d);
    if (!p || p.hlGrabFix || typeof p._getDragOffset !== "function") return;
    var orig = p._getDragOffset;
    p._getDragOffset = function (ev) {
      var args = Array.prototype.slice.call(arguments), down = this.mouseDownEvent;
      // Only once per press: a later call in the same drag (GridStack turns a card with the R key) keeps its own event.
      if (down && this.hlDown !== down && typeof down.clientX === "number") { this.hlDown = down; args[0] = down; }
      return orig.apply(this, args);
    };
    p.hlGrabFix = true;
  }
  // GridStack may make the drag part of a card only when it is first taken hold of, so the fix is also put in place at that moment, before the first move.
  ["pointerdown", "mousedown", "touchstart"].forEach(function (t) {
    document.addEventListener(t, function (e) {
      var g = e.target && e.target.closest && e.target.closest("li.grid-stack-item > .hl-cgrip");
      if (g) gridGrabFix(g.parentNode);
    }, true);
  });

  function gridNodes(L) {
    return Array.prototype.slice.call(L.ul.querySelectorAll(":scope > li.grid-stack-item")).filter(function (n) { return n.gridstackNode; });
  }
  function gridLayout(L) {
    var out = gridNodes(L).map(function (li) {
      var n = li.gridstackNode;
      return { id: gridKey(li), x: n.x, y: n.y, w: n.w, h: n.h, lock: !!n.locked };
    });
    out.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    return out;
  }
  function gridBase() { gridLists.forEach(function (L) { L.start = JSON.stringify(gridLayout(L)); L.startCols = L.cols; }); }
  function gridDiffers(L) { return L.cols !== L.startCols || JSON.stringify(gridLayout(L)) !== L.start; }
  // A group that was made wider or narrower in Edit mode covers another number of columns of its tab: its cards are put on them (gridScale), so they keep their place in the group, as the panel does with a layout it has not been sent. The starting point (for Reset of a card) goes with them. A list without a saved layout shows the layout of Homepage after Save, so for it this is no change.
  function gridSpans() {
    if (!gridActive() || rz) return;
    gridLists.forEach(function (L) {
      if (L.charts || !L.gs) return;
      var want = gridSpan(L.ul.closest(".services-group"));
      if (want === L.cols) return;
      var have = L.cols, at = {};
      gridScale(gridLayout(L), have, want).forEach(function (it) { at[it.id] = it; });
      L.cols = want;
      L.start = JSON.stringify(gridScale(JSON.parse(L.start), have, want));
      if (!L.saved && !L.wiped && L.startCols === have) L.startCols = want;
      if (L.gs.engine) L.gs.engine._layouts = undefined;
      L.gs.column(want, function (column, old, nodes, rest) {
        rest.forEach(function (n) { var it = at[gridKey(n.el)]; if (it) { n.x = it.x; n.w = it.w; } nodes.push(n); });
        rest.length = 0;
      });
      gridNodes(L).forEach(function (li) { var it = at[gridKey(li)], n = li.gridstackNode; if (it && n && (n.x !== it.x || n.w !== it.w)) L.gs.update(li, { x: it.x, w: it.w }); });
      gridDlKeep(L);
      gridHeightFollow(L.gs);
    });
  }
  // A list whose saved layout was taken away with Reset grid (wiped) is a change even when no card was moved after it.
  function gridChanged() { return gridLists.some(function (L) { return L.wiped || gridDiffers(L); }); }

  function gridOrder(name) {
    for (var i = 0; i < gridLists.length; i++) if (gridLists[i].name === name) return gridLists[i].order;
    return null;
  }
  function gridOwns(t) { return gridActive() && !!t.closest && !!t.closest("ul.grid-stack > li.grid-stack-item"); }
  function gridHas(li) { return gridActive() && li.classList.contains("grid-stack-item"); }
  function gridLock(L, li) {
    var on = !li.gridstackNode.locked;
    L.gs.update(li, { locked: on, noMove: on, noResize: on });
    li.classList.toggle("hl-glocked", on);
    var b = li.querySelector(".hl-glockbtn");
    if (b) gridIcon(b, on ? "unlock" : "lock", on ? "Unlock" : "Lock");
    refresh();
  }
  // Puts one card back and then also the cards that were only pushed away by it, where their old place is free.
  function gridReset(L, li) {
    var base = JSON.parse(L.start), key = gridKey(li), was = base.filter(function (n) { return n.id === key; })[0];
    function elOf(id) { return document.getElementById(L.charts ? "gc-" + id : id); }
    if (!was || li.gridstackNode.locked) return;
    delete L.touched[key];
    L.gs.update(li, { x: was.x, y: was.y, w: was.w, h: was.h });
    function free(a, id) {
      return !L.gs.engine.nodes.some(function (n) {
        return gridKey(n.el) !== id && a.x < n.x + n.w && n.x < a.x + a.w && a.y < n.y + n.h && n.y < a.y + a.h;
      });
    }
    for (var pass = 0; pass < base.length; pass++) {
      var moved = false;
      base.forEach(function (b) {
        var el = elOf(b.id), n = el && el.gridstackNode;
        if (!n || n.locked || L.touched[b.id] || (n.x === b.x && n.y === b.y && n.w === b.w && n.h === b.h)) return;
        if (free(b, b.id)) { L.gs.update(el, { x: b.x, y: b.y, w: b.w, h: b.h }); moved = true; }
      });
      if (!moved) break;
    }
    refresh();
  }

  // The arrow keys on the handle of a card move it one column or six rows (30 pixels); with Shift they make it that much wider or taller.
  function gridArrow(e) {
    var gp = e.target.closest && e.target.closest(".hl-cgrip"), li = gp && gp.parentNode;
    if (!gp || !gridActive() || !li || !li.gridstackNode || !gridOwns(li)) return false;
    var step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (!step) return true;
    e.preventDefault();
    var L = gridLists.filter(function (x) { return x.ul === li.parentNode; })[0], n = li.gridstackNode;
    if (!L) return true;
    if (n.locked) { say("This card is locked. Unlock it to move it.", true); return true; }
    if (e.shiftKey) { L.gs.update(li, { w: Math.min(L.cols - n.x, Math.max(n.minW || 1, n.w + step[0])), h: Math.max(n.minH || 1, n.h + step[1]) }); gridFitSoon(L, [li]); }
    else L.gs.update(li, { x: Math.min(L.cols - n.w, Math.max(0, n.x + step[0])), y: Math.max(0, n.y + step[1]) });
    L.touched[gridKey(li)] = true;
    gp.focus();
    say("Now at column " + (li.gridstackNode.x + 1) + ", row " + (li.gridstackNode.y + 1) + ", " + li.gridstackNode.w + " columns wide.");
    refresh();
    return true;
  }

  function gridOut() {
    var out = {};
    gridLists.forEach(function (L) {
      // After Reset grid the saved layout is removed (null); a card moved or resized after it is saved as a new layout.
      // A layout is sent with the number of columns it is laid out on (the row of charts always has 24).
      var lay = L.charts ? gridLayout(L) : { cols: L.cols, items: gridLayout(L) };
      if (L.wiped) out[L.name] = gridDiffers(L) ? lay : null;
      else if (gridDiffers(L)) out[L.name] = lay;
    });
    return out;
  }

  // The charts go back into the boxes they were drawn in, in their old order.
  function gridChartsRestore(L) {
    L.homes.slice().reverse().forEach(function (h) {
      h.parent.insertBefore(h.card, h.next && h.next.parentNode === h.parent ? h.next : null);
      h.card.classList.remove("grid-stack-item-content");
      if (h.reset === null) h.card.removeAttribute("data-hl-reset"); else h.card.setAttribute("data-hl-reset", h.reset);
    });
    L.ul.remove();
    if (L.keep.panel === null) L.box.removeAttribute("style"); else L.box.setAttribute("style", L.keep.panel);
  }

  function gridStop() {
    gridTok++;
    gridLists.forEach(function (L) {
      try {
        L.gs.destroy(false);
        if (L.charts) { gridChartsRestore(L); return; }
        var sb = L.ul.closest(".services-group");
        if (sb) { Array.prototype.forEach.call(sb.querySelectorAll(":scope > .hl-gsame"), function (n) { n.remove(); }); gridEditAfter(sb); }
        L.ul.classList.remove("grid-stack");
        Array.prototype.slice.call(L.ul.classList).forEach(function (c) { if (/^gs-\d+$/.test(c)) L.ul.classList.remove(c); });
        if (L.keep.ul === null) L.ul.removeAttribute("style"); else L.ul.setAttribute("style", L.keep.ul);
        if (L.keep.panel === null) L.ul.parentElement.removeAttribute("style"); else L.ul.parentElement.setAttribute("style", L.keep.panel);
        L.cards.forEach(function (li, i) {
          Array.prototype.slice.call(li.attributes).forEach(function (a) { if (/^gs-/.test(a.name)) li.removeAttribute(a.name); });
          Array.prototype.slice.call(li.classList).forEach(function (c) { if (/^(grid-stack-item|ui-resizable|ui-draggable|hl-glocked)/.test(c)) li.classList.remove(c); });
          li.removeAttribute("data-hl-reset");
          if (li.firstElementChild) li.firstElementChild.classList.remove("grid-stack-item-content");
          Array.prototype.forEach.call(li.querySelectorAll(":scope > .ui-resizable-handle, :scope > .hl-gtools"), function (n) { n.remove(); });
          if (L.keep.li[i] === null) li.removeAttribute("style"); else li.setAttribute("style", L.keep.li[i]);
        });
        L.order.forEach(function (name) {
          var li = L.cards.filter(function (c) { return c.getAttribute("data-name") === name; })[0];
          if (li && li.parentNode === L.ul) L.ul.appendChild(li);
        });
      } catch (e) { /* the page of the tab was replaced; nothing is left to clean up */ }
    });
    gridLists = [];
    gridRulesBack();
    document.documentElement.classList.remove("hl-gridon");
    document.documentElement.classList.remove("hl-dragmode");
    refresh();
  }

  // quiet: a note is shown (after a change was written and Edit mode opened again), so the grid does not replace it with its own hint.
  function gridStart(quiet) {
    if (gridActive()) gridStop();
    gridDraw();
    if (!mode || !gridTab()) return Promise.resolve();
    if (!gridWide()) { say("The cards can be arranged on a window 1000 pixels wide or more."); return Promise.resolve(); }
    var found = gridCandidates(), token = ++gridTok;
    if (!found.length) return Promise.resolve();
    if (!quiet) say("Loading the grid editor...");
    return gridLib().then(function () {
      if (!mode || token !== gridTok) return;
      if (gridOn() && !quiet) say(gridPlayerShut() ? "Drag cards by their handle; open the player to edit media." : hintNow());
    }).catch(function (err) {
      document.documentElement.classList.remove("hl-gridon");
      gridLists = [];
      say(err.message, true);
    }).then(function () { gridDraw(); refresh(); });
  }

  // Builds the grid on every list it can hold, from the layout the page shows now. Returns the lists.
  function gridOn() {
    var lists = gridCandidates();
    if (!lists.length) return null;
    decorate();  // the move handles of the cards, which the grid uses as its own
    document.documentElement.classList.add("hl-gridon");
    lists.forEach(function (L) { if (L.charts) gridChartsPrepare(L); });
    lists.forEach(gridBuild);
    gridLists = lists;
    gridBase();
    start = JSON.stringify(read());
    return lists;
  }

  // Reset grid switches the rules of the saved layouts off on this page only (custom.css is not changed), so the cards show at once the layout Homepage gives them, and the grid is built again from it, with every card free to move and resize. Save removes the saved layouts (or saves the new one, when a card was moved or resized after it); Cancel reloads the page, which brings them back (edit-mode-74).
  function gridRulesOff(names) {
    function walk(list) {
      for (var i = list.cssRules.length - 1; i >= 0; i--) {
        var r = list.cssRules[i], sel = r.selectorText || "";
        if (!sel) { if (r.cssRules) walk(r); continue; }
        if (sel.indexOf("#inner_wrapper#inner_wrapper#inner_wrapper#inner_wrapper") < 0 || sel.indexOf("hl-gridon") >= 0) continue;
        if (names.some(function (n) { return n === GRID_CHARTS ? sel.indexOf("#hl-graphs") >= 0 : sel.indexOf('[data-hl-group="' + n + '"]') >= 0; })) {
          gridOff.push({ list: list, at: i, text: r.cssText });
          list.deleteRule(i);
        }
      }
    }
    Array.prototype.forEach.call(document.styleSheets, function (sh) { try { walk(sh); } catch (e) { /* a stylesheet from another origin cannot be read; it holds no saved layout */ } });
  }
  function gridRulesBack() {
    while (gridOff.length) {
      var o = gridOff.pop();
      try { o.list.insertRule(o.text, Math.min(o.at, o.list.cssRules.length)); } catch (e) { /* the page was replaced */ }
    }
  }

  function gridWipe() {
    if (!gridAsk) {
      gridAsk = window.setTimeout(function () { gridAsk = 0; gridDraw(); }, 4000);
      gridDraw();
      return;
    }
    window.clearTimeout(gridAsk);
    gridAsk = 0;
    var names = gridLists.filter(function (L) { return L.saved; }).map(function (L) { return L.name; });
    if (!names.length || !mode || busy) return;
    gridStop();
    gridRulesOff(names);
    var lists = gridOn() || [];
    lists.forEach(function (L) { if (names.indexOf(L.name) >= 0) L.wiped = true; });
    say("The cards show the layout Homepage gives them. Save keeps it; Cancel brings back the saved layout.");
    gridDraw();
    refresh();
  }

  function gridBar() {
    gridMore = { wipe: el("button", "hl-eb", "Reset grid") };
    gridMore.wipe.type = "button";
    gridMore.wipe.addEventListener("click", gridWipe);
    gridMore.wipe.hidden = true;
    bar.insertBefore(gridMore.wipe, parts.save);
    window.addEventListener("resize", function () { if (mode && !gridActive() && gridTab() && gridWide() && !dirty && !busy) gridStart(); });
    // The Navidrome player opened or closed: its group is taken by the grid, or given back, when nothing is unsaved.
    var shut = gridPlayerShut();
    new MutationObserver(function () {
      var now = gridPlayerShut();
      if (now === shut) return;
      shut = now;
      if (mode && gridActive() && !dirty && !busy) gridStart();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    // Opening or closing the Downloaders row shows or hides its apps; the list then ends at the last card shown.
    document.addEventListener("click", function (e) {
      if (gridActive() && e.target.closest && e.target.closest("#hl-downloaders")) window.setTimeout(function () { gridLists.forEach(function (L) { if (L.gs) gridHeightFollow(L.gs); }); }, 50);
    });
  }
  function gridDraw() {
    gridSameShut();
    if (!gridMore) return;
    var here = mode && gridTab();
    var saved = gridLists.some(function (L) { return L.saved; });
    gridMore.wipe.hidden = !(here && gridActive() && saved);
    gridMore.wipe.textContent = gridAsk ? "Reset all cards?" : "Reset grid";
    gridMore.wipe.title = "Take the saved grid away; the cards go back to the layout Homepage gives them";
  }
  function init() {
    buildBar();
    draw();
    rowsSoon();
    again();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    document.addEventListener("keydown", onKey);
    document.addEventListener("dblclick", function (e) { var z = mode && e.target.closest && e.target.closest(".hl-rz"); if (z && !busy) resetSize(z); });
    document.addEventListener("click", function (e) {
      if (mode && e.target.closest && e.target.closest("li.service, li.bookmark") && !e.target.closest(".hl-cedit, .hl-dl-head, .hl-shrink, .hl-gtool")) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    document.addEventListener("click", tabClick, true);
    document.addEventListener("dragstart", function (e) { if (mode) e.preventDefault(); }, true);
    window.addEventListener("beforeunload", function (e) { if (mode && dirty && !leaving) { e.preventDefault(); e.returnValue = ""; } });
    window.addEventListener("resize", function () { draw(); soon(); });
    // The button and the bar of Edit mode change themselves; that must not start another round.
    watch = new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var t = recs[i].target;
        if (!(t && t.closest && t.closest("#hl-editbtn, #hl-editbar"))) { soon(); return; }
      }
    });
    watch.observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) init(); else document.addEventListener("DOMContentLoaded", init);
})();
/* <<< homelab edit <<< */
