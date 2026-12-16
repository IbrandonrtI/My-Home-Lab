"""Edit mode on the dashboard page, in a real browser: the page script and the real control panel server talk to each other, cards and groups are dragged, and Save writes the
dashboard files. Needs Python Playwright and a Chromium browser, and is skipped without them."""
import base64
import http.server
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.request

import helpers

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None

PASSWORD = "test-password-123"

SERVICES = """- Network & DNS:

    - Tailscale:
        id: tailscale-card
        href: http://192.168.1.5:1
    - AdGuard Home:
        id: adguard-card
        href: http://192.168.1.5:2

- Files & Photos:

    - Immich:
        id: immich-card
        href: http://192.168.1.5:4
    - Nextcloud:
        id: nextcloud-card
        href: http://192.168.1.5:5

- Media & Entertainment:

    - Navidrome:
        id: navidrome-card
        href: http://192.168.1.5:6
    - Jellyfin:
        id: jellyfin-card
        href: http://192.168.1.5:7

- Customize:

    - Control panel:
        id: customize-card
        href: http://192.168.1.5:8
"""

SETTINGS = """title: Home Lab
layout:
  Network & DNS:
    tab: Home
    icon: mdi-lan
  Files & Photos:
    tab: Home
    icon: mdi-folder-multiple-image
  Media & Entertainment:
    tab: Home
    icon: mdi-movie-open
  Customize:
    tab: Customize
    icon: mdi-tune
"""

BOOKMARKS = """- Entertainment:
    - YouTube:
        - abbr: YT
          href: https://youtube.com/
          icon: si-youtube-#ff0000
          color: red

    - Twitch:
        - abbr: TW
          href: https://twitch.tv/

- Productivity:
    - GitHub:
        - abbr: GH
          href: https://github.com/
"""

LINK_GROUPS = [("Entertainment", [("YouTube", ""), ("Twitch", "Live streams")]), ("Productivity", [("GitHub", "")])]

SHIPPED_LIST = """- Calendar:

    - This Month:
        id: cal-month
        icon: mdi-calendar-month
        description: The days of the month
        href: http://192.168.X.X:1
"""

GROUPS = [("Network & DNS", [("tailscale", "Tailscale"), ("adguard", "AdGuard Home")]),
          ("Files & Photos", [("immich", "Immich"), ("nextcloud", "Nextcloud")]),
          ("Media & Entertainment", [("navidrome", "Navidrome"), ("jellyfin", "Jellyfin")])]


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def bookmarks_html():
    out = []
    for name, links in LINK_GROUPS:
        lis = "".join('<li class="bookmark"><a href="https://%s.test/"><div class="bookmark-icon"></div><div class="bookmark-text"><div class="bookmark-name">%s</div><div class="bookmark-description">%s</div></div></a></li>' % (n.lower(), n, d) for n, d in links)
        out.append('<div class="bookmark-group"><button><h2 class="bookmark-group-name">%s</h2></button><div><ul class="bookmark-list">%s</ul></div></div>' % (name, lis))
    return '<div id="bookmarks" style="display:flex;gap:16px;margin:16px">' + "".join(out) + "</div>"


def link_groups_html():
    out = []
    for name, links in LINK_GROUPS:
        lis = "".join('<li class="bookmark"><a href="https://%s.test/"><div class="bookmark-icon"></div><div class="bookmark-text"><div class="bookmark-name">%s</div><div class="bookmark-description">%s</div></div></a></li>' % (n.lower(), n, d) for n, d in links)
        out.append('<div class="bookmark-group"><button><h2 class="bookmark-group-name">%s</h2></button><div><ul class="bookmark-list">%s</ul></div></div>' % (name, lis))
    return "".join(out)


def docker_trends():
    t0 = 1795600000
    n = 12
    t = [t0 + i * 60 for i in range(n)]
    series = {"plex": [3 + i % 3 for i in range(n)], "immich": [2 for _ in range(n)]}
    return {"updated": t[-1], "cores": 4, "t": t, "charts": {"cpu": {"names": ["plex", "immich"], "series": series}, "mem": {"names": ["plex", "immich"], "series": {k: [v * 1000000 for v in vals] for k, vals in series.items()}}}}


def history_data():
    t0 = 1795600000
    t = [t0 + i * 900 for i in range(30)]
    return {"version": 1, "updated": t[-1], "step": 900, "t": t, "cpu": [50 + i % 7 for i in range(30)], "drives": {"Storage": [36] * 30},
            "plays": [{"day": "2026-11-%02d" % (12 + i), "movies": i % 3, "shows": (i * 2) % 5} for i in range(14)]}


# Since edit-mode-72 the classic editor only works on the groups that the grid editor cannot hold (on the dashboard: the one with the Downloaders row). Its tests are given such groups: every list has a hidden item that is not a card, which keeps the grid from holding it. The grid tests (classic=False) and the tests of what the classic editor keeps away from take it out.
EXTRA_LI = '<li class="hl-test-extra" style="display:none"></li>'


def page_html(links=False, linktab=False, stats=False, classic=False):
    out = []
    for name, cards in GROUPS:
        lis = "".join('<li id="%s-card" class="service" data-name="%s"><div class="service-card"><a class="service-title-text" href="http://x.test/%s">%s</a></div></li>' % (i, n, i, n) for i, n in cards) + (EXTRA_LI if classic else "")
        out.append('<div class="services-group"><button><h2 class="service-group-name">%s</h2></button><div><ul class="services-list">%s</ul></div></div>' % (name.replace("&", "&amp;"), lis))
    return ('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="custom.css"><style>'
            '*{box-sizing:border-box}html,body{height:100%;margin:0}#inner_wrapper{height:100%;overflow:auto;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}#layout-groups{display:flex;flex-wrap:wrap;align-items:flex-start;margin:16px}.services-group,.bookmark-group{flex:1 1 30%;min-width:260px;padding:4px}.bookmark-group{overflow:hidden}'
            '#inner_wrapper #hl-stats{display:flex!important}ul{list-style:none;padding:0;margin:0}li.service{margin:0 0 8px}li.bookmark{margin:0;padding-bottom:12px}li.bookmark a,li.bookmark a *{cursor:pointer}li.bookmark>a{display:flex;align-items:center;gap:8px;padding:8px;height:44px}.bookmark-icon{width:28px;height:28px;flex:none}.service-card{height:54px;padding:8px}</style></head><body><div id="inner_wrapper">'
            '<div id="widgets-wrap"><div id="hl-stats"><div class="hl-g hl-g-cpu"><div class="hl-gt"><span class="hl-gn">CPU</span><span class="hl-gv">12%</span></div></div><div class="hl-g hl-g-mem"><div class="hl-gt"><span class="hl-gn">Memory</span><span class="hl-gv">3 GiB free</span></div></div></div><div class="information-widget-datetime">Nov 28, 2026</div></div>'
            '<div id="tabs"><ul id="myTab"><li><button id="Home-tab" aria-selected="true">Home</button></li><li><button id="Customize-tab" aria-selected="false">Customize</button></li></ul></div>'
            '<div id="layout-groups">' + ("".join(out).replace("</li></ul>", '</li><li id="stat-one" class="service"><div class="service-card">CPU</div></li></ul>', 1) if stats else "".join(out) if not linktab else "") + (link_groups_html() if linktab else "")
            + '</div>' + (bookmarks_html() if links else "") + '<div style="height:1500px"></div></div><script src="custom.js"></script></body></html>')


@unittest.skipUnless(sync_playwright, "Python Playwright is not installed")
class EditMode(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.mkdtemp(prefix="hl-edit-")
        hp = os.path.join(cls.dir, "homepage-config")
        shutil.copytree(os.path.join(helpers.ROOT, "homepage-config"), hp, ignore=shutil.ignore_patterns("images", "__pycache__"))
        cls.services = os.path.join(hp, "services.yaml")
        cls.settings = os.path.join(hp, "settings.yaml")
        cls.bookmarks = os.path.join(hp, "bookmarks.yaml")
        cls.web = os.path.join(cls.dir, "web")
        os.makedirs(cls.web)
        for n in ("custom.css", "custom.js"):
            shutil.copy(os.path.join(helpers.ROOT, "homepage-config", n), cls.web)
        for name, kw in (("index.html", {}), ("links.html", {"links": True}), ("linktab.html", {"linktab": True}), ("stats.html", {"stats": True})):
            with open(os.path.join(cls.web, name), "w", encoding="utf-8") as f:
                f.write(page_html(classic=cls.grid_pref == "0", **kw))
        os.makedirs(os.path.join(cls.web, "images"))
        for name, data in (("docker-trends.json", docker_trends()), ("history.json", history_data())):
            with open(os.path.join(cls.web, "images", name), "w", encoding="utf-8") as f:
                json.dump(data, f)
        cls.panel_port, cls.web_port, cls.geo_port = free_port(), free_port(), free_port()

        class Geocoder(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                found = [{"name": "Chicago", "admin1": "Illinois", "country": "United States", "latitude": 41.85, "longitude": -87.65}] if "Chicago" in self.path else []
                data = json.dumps({"results": found}).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        cls.geo = http.server.ThreadingHTTPServer(("127.0.0.1", cls.geo_port), Geocoder)
        threading.Thread(target=cls.geo.serve_forever, daemon=True).start()
        with open(os.path.join(cls.dir, "shipped.yaml"), "w", encoding="utf-8") as f:
            f.write(SHIPPED_LIST)
        cls.reset()
        env = dict(os.environ, HLP_HOME=cls.dir, HOMELAB_HOMEPAGE_DIR=hp, HLP_STATE=os.path.join(cls.dir, "state"), HLP_UI=os.path.join(helpers.ROOT, "panel", "ui"),
                   HLP_PORT=str(cls.panel_port), HLP_NO_DOCKER="1", HLP_COOKIE_PLAIN="1", HLP_SHIPPED=os.path.join(cls.dir, "shipped.yaml"), HLP_DRIVES=os.path.join(helpers.ROOT, "scripts", "drives"),
                   HLP_FRAME="http://127.0.0.1:%d" % cls.web_port, HLP_GEOCODE_API="http://127.0.0.1:%d" % cls.geo_port)
        os.makedirs(env["HLP_STATE"], exist_ok=True)
        script = os.path.join(helpers.ROOT, "scripts", "homelab-panel")
        subprocess.run([sys.executable, script, "set-password", "--stdin"], input=PASSWORD + "\n", text=True, env=env, check=True, capture_output=True)
        cls.server = subprocess.Popen([sys.executable, script, "serve"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                urllib.request.urlopen("http://127.0.0.1:%d/api/session" % cls.panel_port, timeout=1).read()
                break
            except OSError:
                time.sleep(0.2)
        services = json.dumps([{"name": "Customize", "services": [{"name": "Control panel", "id": "customize-card", "widgets": [{"type": "iframe", "src": "http://127.0.0.1:%d/" % cls.panel_port}]}]}])

        class Quiet(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *a, **k):
                super().__init__(*a, directory=cls.web, **k)

            def log_message(self, *a):
                pass

            def reply(self, code, body):
                data = json.dumps(body).encode() if not isinstance(body, bytes) else body
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                if self.path.startswith("/api/services"):
                    self.reply(200, services.encode())
                elif self.path.startswith("/api/hash"):
                    self.reply(200, {"hash": "current-hash"})
                elif self.path.startswith("/api/revalidate"):
                    cls.events.append("revalidate-start")
                    time.sleep(cls.revalidate_delay)
                    cls.events.append("revalidate-done")
                    self.reply(cls.revalidate_status, {"revalidated": cls.revalidate_status == 200})
                else:
                    if self.path.split("?")[0] in ("/", "/index.html"):
                        cls.events.append("page")
                    super().do_GET()

        cls.httpd = http.server.ThreadingHTTPServer(("127.0.0.1", cls.web_port), Quiet)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.pw = sync_playwright().start()
        try:
            cls.browser = cls.pw.chromium.launch()
        except Exception as e:
            cls.tearDownClass()
            raise unittest.SkipTest("no Chromium browser: %s" % e) from e

    @classmethod
    def tearDownClass(cls):
        if getattr(cls, "browser", None):
            cls.browser.close()
        if getattr(cls, "pw", None):
            cls.pw.stop()
        if getattr(cls, "httpd", None):
            cls.httpd.shutdown()
        cls.geo.shutdown()
        cls.server.terminate()
        cls.server.wait(10)
        shutil.rmtree(cls.dir, True)

    @classmethod
    def reset(cls):
        if not hasattr(cls, "css_text"):
            with open(os.path.join(os.path.dirname(cls.services), "custom.css"), encoding="utf-8") as f:
                cls.css_text = f.read()
        if not hasattr(cls, "widgets_text"):
            with open(os.path.join(os.path.dirname(cls.services), "widgets.yaml"), encoding="utf-8") as f:
                cls.widgets_text = f.read()
        for path, text in ((cls.services, SERVICES), (cls.settings, SETTINGS), (cls.bookmarks, BOOKMARKS), (os.path.join(os.path.dirname(cls.services), "custom.css"), cls.css_text),
                           (os.path.join(os.path.dirname(cls.services), "widgets.yaml"), cls.widgets_text)):
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
        for name in (".panel-themes.json", ".panel-schedule.json"):
            try:
                os.remove(os.path.join(os.path.dirname(cls.services), name))
            except OSError:
                pass
        shutil.rmtree(os.path.join(os.path.dirname(cls.services), "images"), ignore_errors=True)

    def setUp(self):
        self.reset()
        self.errors = []
        type(self).events = []
        type(self).revalidate_delay = 0
        type(self).revalidate_status = 200

    grid_pref = "0"  # the grid editor is the one that opens now; these tests are about the classic editor, which a browser keeps once it has been chosen (the grid tests choose the grid)

    def open(self, width=1200, name="index.html"):
        ctx = self.browser.new_context(viewport={"width": width, "height": 900})
        self.addCleanup(ctx.close)
        if self.grid_pref is not None:
            ctx.add_init_script("try { if (window.localStorage.getItem('hl-grid') === null) window.localStorage.setItem('hl-grid', '%s'); } catch (e) {}" % self.grid_pref)
        page = ctx.new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.goto("http://127.0.0.1:%d/%s" % (self.web_port, name))
        page.wait_for_selector("#hl-editbtn", state="attached")
        return page

    def btn(self, page, name):
        return page.locator("#hl-editbtn, #hl-editbar").get_by_role("button", name=name, exact=True)

    def edit(self, page):
        self.btn(page, "Edit").click()
        frame = page.frame_locator("#hl-edit-bridge")
        frame.locator("input[type=password]").fill(PASSWORD)
        frame.locator("input[type=password]").press("Enter")
        page.wait_for_selector("html.hl-editing", timeout=15000)
        page.evaluate("document.getElementById('inner_wrapper').scrollTop = 0")

    def file_cards(self):
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        out, cur = {}, None
        for line in text.split("\n"):
            if line.startswith("- "):
                cur = line[2:].rstrip(":")
                out[cur] = []
            elif line.startswith("    - ") and cur:
                out[cur].append(line[6:].rstrip(":"))
        return out

    def file_groups(self):
        with open(self.settings, encoding="utf-8") as f:
            return [line.strip()[:-1] for line in f if line.startswith("  ") and not line.startswith("    ") and line.strip().endswith(":")]

    def centre(self, page, selector):
        box = page.locator(selector).first.bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    def drag(self, page, src, dst, grip=False, dy=0):
        x, y = self.centre(page, src)
        page.mouse.move(x, y)
        page.mouse.down()
        tx, ty = self.centre(page, dst)
        ty += dy
        page.mouse.move(x + 8, y + 8, steps=3)
        page.mouse.move(tx, ty, steps=14)
        page.mouse.up()

    def test_the_edit_button_is_there_on_a_desktop_and_gone_on_a_phone(self):
        page = self.open(1200)
        self.assertTrue(page.locator("#hl-editbtn").is_visible())
        self.assertEqual(page.locator("#hl-editbtn button:visible").all_inner_texts(), ["Edit"])
        self.assertFalse(page.locator("#hl-editbar").is_visible(), "the Save and Cancel bar only shows while editing")
        page.set_viewport_size({"width": 600, "height": 900})
        self.assertFalse(page.locator("#hl-editbar").is_visible())

    def where(self, page):
        return page.evaluate("""() => { const b = document.getElementById('hl-editbar').getBoundingClientRect(), w = document.getElementById('inner_wrapper');
            return { top: b.top, right: b.right, bottom: b.bottom, width: window.innerWidth, height: window.innerHeight, scroll: w.scrollTop, host: document.getElementById('hl-editbar').parentNode.tagName }; }""")

    def assert_bottom_right(self, page, note):
        at = self.where(page)
        self.assertEqual(at["host"], "BODY", note)
        self.assertTrue(at["height"] - 40 < at["bottom"] <= at["height"], "%s: %s" % (note, at))
        self.assertTrue(at["width"] - 40 < at["right"] <= at["width"], "%s: %s" % (note, at))

    def test_the_tab_bar_with_the_edit_button_never_makes_the_page_wider_than_the_window(self):
        # Edit mode is offered from 1000 pixels (edit-mode-71); below that the bar has no Edit button and is checked without it.
        for width in (701, 768, 800, 860, 1000, 1024):
            page = self.open(width)
            # The real bar also holds two more tabs, the search and the app icons. Their width is added here so the bar is as wide as on the dashboard.
            page.evaluate("""() => {
                const ul = document.getElementById('myTab');
                for (const n of ['Stats', 'Links']) { const li = document.createElement('li'); li.innerHTML = '<button id="' + n + '-tab" aria-selected="false">' + n + '</button>'; ul.insertBefore(li, ul.lastElementChild); }
                const f = document.createElement('div'); f.style.cssText = 'flex:0 0 auto;width:150px;height:36px';
                document.getElementById('tabs').insertBefore(f, document.getElementById('hl-editbtn'));
            }""")
            for editing in ((False, True) if width >= 1000 else (False,)):
                if editing:
                    self.edit(page)
                got = page.evaluate("() => { const w = document.getElementById('inner_wrapper'), e = document.querySelector('#hl-editbtn > button').getBoundingClientRect(); return [w.scrollWidth - w.clientWidth, e.left, e.right, window.innerWidth]; }")
                self.assertEqual(got[0], 0, "sideways scroll at %d px, editing=%s" % (width, editing))
                self.assertGreaterEqual(got[1], 0)
                self.assertLessEqual(got[2], got[3])

    def test_edit_mode_is_offered_from_1000_pixels_where_the_saved_layouts_start(self):
        for width, shown in ((999, False), (1000, True)):
            page = self.open(width)
            page.wait_for_timeout(300)
            self.assertEqual(page.locator("#hl-editbtn > button").first.is_visible(), shown, width)
            self.assertFalse(page.locator("#hl-editbar").is_visible(), width)
        self.assertEqual(self.errors, [])

    def test_the_edit_button_sits_in_the_tab_bar_and_the_status_pill_is_gone(self):
        page = self.open()
        self.assertEqual(page.evaluate("document.getElementById('hl-editbtn').parentNode.id"), "tabs")
        self.assertEqual(page.evaluate("document.getElementById('hl-status')"), None)
        box = page.locator("#hl-editbtn").bounding_box()
        tab = page.locator("#myTab").bounding_box()
        self.assertGreater(box["x"], tab["x"] + tab["width"] - 1, "it is at the end of the bar, after the tabs")
        self.assertLess(box["y"], 200, "and at the top of the page")

    def test_while_editing_the_bar_stays_in_the_bottom_right_corner_wherever_the_page_is_scrolled(self):
        page = self.open()
        self.edit(page)
        for top in (0, 300, 1e6):
            page.evaluate("t => { document.getElementById('inner_wrapper').scrollTop = t; }", top)
            self.assert_bottom_right(page, "bar, scrolled to %s" % top)

    def test_dragging_near_the_bottom_edge_scrolls_the_page(self):
        page = self.open()
        self.edit(page)
        x, y = self.centre(page, "#tailscale-card")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 8, y + 8, steps=3)
        page.mouse.move(x, 880, steps=6)
        for _ in range(12):
            page.mouse.move(x, 884)
        page.mouse.up()
        self.assertGreater(self.where(page)["scroll"], 100)

    def test_the_page_keeps_scrolling_while_the_pointer_is_held_still_at_the_edge_and_stops_on_release(self):
        page = self.open()
        self.edit(page)
        x, y = self.centre(page, "#tailscale-card")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 8, y + 8, steps=3)
        page.mouse.move(x, 884, steps=6)
        first = self.where(page)["scroll"]
        page.wait_for_timeout(1000)
        later = self.where(page)["scroll"]
        self.assertGreater(later, first + 100, "no mouse movement, the page still scrolls")
        page.mouse.up()
        stopped = self.where(page)["scroll"]
        page.wait_for_timeout(300)
        self.assertEqual(self.where(page)["scroll"], stopped)

    def test_jellyfin_and_navidrome_can_swap_places_while_their_frames_are_on_the_page(self):
        page = self.open(1400)
        page.evaluate("""() => { for (const id of ['navidrome-card', 'jellyfin-card']) { const c = document.getElementById(id).querySelector('.service-card'), d = document.createElement('div');
            d.innerHTML = '<iframe src="/index.html#x" style="height:200px;width:100%"></iframe>'; c.appendChild(d); } }""")
        self.edit(page)
        self.assertGreater(page.locator("#hl-jf-frame iframe").count(), 0, "the Jellyfin library is open over its card, as it is on the real page")
        self.drag(page, "#navidrome-card", "#jellyfin-card")
        self.assertEqual(page.locator(".services-group:has(#navidrome-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))"), ["Jellyfin", "Navidrome"])
        self.btn(page, "Save").click()
        for _ in range(60):
            if self.file_cards()["Media & Entertainment"] == ["Jellyfin", "Navidrome"]:
                break
            time.sleep(0.2)
        self.assertEqual(self.file_cards()["Media & Entertainment"], ["Jellyfin", "Navidrome"])
        self.assertEqual(self.errors, [])

    def test_the_edit_button_appears_when_homepage_draws_the_groups_after_the_script_ran(self):
        page = self.open()
        html = page.evaluate("(() => { const b = document.getElementById('layout-groups'); const h = b.innerHTML; b.innerHTML = ''; return h; })()")
        page.wait_for_function("document.getElementById('hl-editbtn').hidden === false ? false : true")
        self.assertFalse(page.locator("#hl-editbtn").is_visible())
        page.evaluate("h => { document.getElementById('layout-groups').innerHTML = h; }", html)
        self.btn(page, "Edit").wait_for(state="visible", timeout=5000)

    def test_logging_in_starts_edit_mode_and_only_cards_that_can_move_get_a_handle(self):
        page = self.open()
        self.edit(page)
        # No group of this page can be held by the grid (EXTRA_LI), so the Grid editor button is not offered here; test_grid checks the button.
        self.assertEqual(page.locator("#hl-editbar button:visible").all_inner_texts(), ["Layout", "Save", "Cancel"])
        self.assertEqual(page.locator("#hl-editbtn button:visible").all_inner_texts(), ["Editing", "Look"])
        self.assertTrue(page.locator("#hl-editbtn button").first.is_disabled())
        self.assertTrue(self.btn(page, "Save").is_disabled())
        self.assertEqual(page.locator("li.service .hl-cgrip").count(), 6)
        self.assertEqual(page.locator(".services-group > .hl-ggrip").count(), 3, "every open group has a move handle, the one with Navidrome too")
        self.assertEqual(self.errors, [])

    def test_a_group_handle_keeps_a_small_gap_from_the_fold_arrow_and_the_group_name(self):
        page = self.open()
        self.edit(page)
        covered = page.evaluate("""() => {
            const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            const out = [];
            document.querySelectorAll(".services-group").forEach((g) => {
                const grip = g.querySelector(":scope > .hl-ggrip");
                if (!grip) return;
                const r = grip.getBoundingClientRect();
                ["h2", ".hl-gfold", ".hl-gheight"].forEach((sel) => {
                    const el = g.querySelector(sel);
                    if (!el) return;
                    const b = el.getBoundingClientRect();
                    const close = { left: b.left - 2, right: b.right + 2, top: b.top - 2, bottom: b.bottom + 2 };
                    if (hit(r, close)) out.push(g.querySelector("h2").textContent + " " + sel);
                });
            });
            return out;
        }""")
        self.assertEqual(covered, [])

    # ---- Resizing ----

    def rect(self, page, selector):
        return page.locator(selector).first.evaluate("e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; }")

    def pull(self, page, grip, dx, dy):
        """Take hold of a resize handle and pull it by dx, dy pixels. The top and bottom handles are taken a quarter of the way along, because the move handle of a card sits over their middle."""
        x, y = self.centre(page, grip)
        if grip.endswith((".hl-rz-n", ".hl-rz-s")):
            box = page.locator(grip).first.bounding_box()
            x = box["x"] + box["width"] / 4
        # The size is counted from the point where the pull starts (after a few pixels), so the pointer first moves 5 px along the pull and then dx, dy more.
        ax, ay = (5 if dx > 0 else -5 if dx < 0 else 0), (5 if dy > 0 else -5 if dy < 0 else 0)
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + ax, y + ay)
        page.mouse.move(x + ax + dx / 2, y + ay + dy / 2, steps=4)
        page.mouse.move(x + ax + dx, y + ay + dy, steps=4)
        page.mouse.up()

    def saved_css(self):
        with open(os.path.join(os.path.dirname(self.services), "custom.css"), encoding="utf-8") as f:
            return f.read()

    def saved_sizes(self):
        """The sizes block of custom.css as {key: {"w": px (per cent for a group, with "u": "%") or None, "h": px or None}}, read from the marks at the end of each rule."""
        out = {}
        for key, w, h, o in re.findall(r"/\* ((?:card|group|top|flow|link|bgroup|graph|lflow):[^|*]+)\|(\d*%?)\|(\d*)(?:\|(\d*))? \*/", self.saved_css()):
            out[key] = {"w": int(w.rstrip("%")) if w else None, "h": int(h) if h else None}
            if w.endswith("%"):
                out[key]["u"] = "%"
            if o:
                out[key]["o"] = int(o)
        return out

    def row_room(self, page, selector, gap=0):
        """The room of the row a group sits in, as the page works it out, less the gap between groups of links."""
        return page.locator(selector).first.evaluate("e => { const p = e.parentNode, c = getComputedStyle(p); return p.getBoundingClientRect().width - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); }") - gap

    def saved_colors(self):
        return dict(re.findall(r"/\* color:((?:card|group|link|bgroup|graph):[^|*]+)\|(#[0-9a-f]{6}) \*/", self.saved_css()))

    def undo_through_the_panel(self):
        login = urllib.request.Request("http://127.0.0.1:%d/api/login" % self.panel_port, data=json.dumps({"password": PASSWORD}).encode(), method="POST", headers={"X-Panel": "1", "Content-Type": "application/json"})
        with urllib.request.urlopen(login, timeout=10) as r:
            cookie = r.headers.get("Set-Cookie", "").split(";")[0]
        undo = urllib.request.Request("http://127.0.0.1:%d/api/undo" % self.panel_port, data=b"{}", method="POST", headers={"X-Panel": "1", "Content-Type": "application/json", "Cookie": cookie})
        with urllib.request.urlopen(undo, timeout=10) as r:
            return json.loads(r.read())

    def test_cards_groups_and_top_bar_widgets_that_can_move_get_resize_handles(self):
        page = self.open()
        self.edit(page)
        self.assertEqual(page.locator("li.service[data-hl-size^='card:'] > .hl-rz").count(), 30, "the right edge, the bottom edge, the bottom corner and the two left handles on each of the 6 cards")
        self.assertEqual(page.locator(".services-group[data-hl-size^='group:'] > .hl-rz").count(), 15, "the same five handles on each of the 3 groups that can move")
        self.assertEqual(page.locator(".services-group:has(#navidrome-card)[data-hl-size]").count(), 1, "the group of the player can be resized too")
        self.assertEqual(page.locator("[data-hl-size^='top:'] > .hl-rz").count(), 1, "the right edge of the clock; the numbers of the bar share their row and keep their size")
        self.assertEqual(page.locator("#hl-stats .hl-rz").count(), 0)
        self.assertEqual(page.locator("[data-hl-size^='top:'] > .hl-rz-s").count(), 0, "the top bar is resized in width only")
        self.assertEqual(self.errors, [])

    def test_the_downloaders_row_has_no_handles(self):
        page = self.open()
        page.evaluate("document.getElementById('jellyfin-card').id = 'downloaders-card'")
        self.edit(page)
        self.assertEqual(page.locator("#downloaders-card > .hl-rz").count(), 0)
        self.assertEqual(page.locator("#downloaders-card[data-hl-size]").count(), 0)
        self.assertEqual(page.locator("#tailscale-card > .hl-rz").count(), 5)

    def test_the_downloaders_row_and_continue_watching_show_their_move_handle(self):
        # Both hide what Homepage puts in them and show their own box; the handles of Edit mode must stay visible.
        page = self.open()
        page.evaluate("""() => { const a = document.getElementById('jellyfin-card'), b = document.getElementById('navidrome-card');
            a.id = 'downloaders-card'; b.id = 'watching-card';
            a.insertAdjacentHTML('beforeend', '<div id="hl-downloaders">Downloads</div>'); b.insertAdjacentHTML('beforeend', '<div id="hl-watching">Continue watching</div>'); }""")
        self.edit(page)
        # (with nothing to show, the page hides the two cards in this test page, so the handle is checked by its style)
        for cid in ("downloaders-card", "watching-card"):
            self.assertNotEqual(page.locator("#%s > .hl-grip" % cid).evaluate("e => getComputedStyle(e).display"), "none", cid)

    def test_a_card_that_always_takes_a_full_row_gets_only_the_height_handle(self):
        # Continue watching always fills its row, so a width pulled on it would do nothing: only the bottom handle is offered.
        page = self.open()
        page.evaluate("""() => { const b = document.getElementById('navidrome-card'); b.id = 'watching-card';
            b.insertAdjacentHTML('beforeend', '<div id="hl-watching" style="height: 60px">Continue watching</div>'); }""")
        self.edit(page)
        sides = page.locator("#watching-card > .hl-rz").evaluate_all("l => l.map(e => e.getAttribute('data-hl-side'))")
        self.assertEqual(sides, ["s"])
        self.assertEqual(page.locator("#tailscale-card > .hl-rz").count(), 5, "other cards keep all their handles")
        page.evaluate("document.querySelector('#watching-card').style.setProperty('display', 'block', 'important')")
        before = self.rect(page, "#watching-card")
        self.pull(page, "#watching-card > .hl-rz-s", 0, 40)
        after = self.rect(page, "#watching-card")
        self.assertAlmostEqual(after["h"] - before["h"], 40, delta=3)
        self.assertEqual(after["w"], before["w"])
        self.assertEqual(self.errors, [])

    # ---- The classic editor keeps away from the groups that the grid editor holds (edit-mode-72) ----

    def classic_live(self, two_columns=False):
        """The test page as the live page has it for the classic editor: the media group holds the Downloaders row, so the grid cannot hold it and the classic editor keeps it; every other group is one that the grid editor holds."""
        page = self.open(1440)
        page.evaluate("document.querySelectorAll('.hl-test-extra').forEach(e => e.remove())")
        page.evaluate("""(two) => { const a = document.getElementById('jellyfin-card'); a.id = 'downloaders-card'; a.insertAdjacentHTML('beforeend', '<div id="hl-downloaders">Downloads</div>');
            if (two) { const u = document.querySelector('.services-group:has(#immich-card) .services-list'); u.style.setProperty('display', 'grid', 'important'); u.style.setProperty('grid-template-columns', '1fr 1fr', 'important'); } }""", two_columns)
        self.edit(page)
        page.wait_for_timeout(400)
        self.assertFalse(page.evaluate("document.documentElement.classList.contains('hl-gridon')"), "the classic editor is the one chosen")
        return page

    def edges(self, page, cid, pulls):
        """Pull where the classic zones of a card would be (s: the bottom edge, e: the right edge); return its box before and after. Only the sides that are inside the group are pulled: the edges of the group itself can still be pulled, as with the grid editor."""
        before = self.rect(page, "#" + cid)
        for dx, dy, fx, fy in [{"s": (0, 40, 0.25, 1), "e": (40, 0, 1, 0.5)}[k] for k in pulls]:
            b = page.locator("#" + cid).bounding_box()
            x, y = b["x"] + b["width"] * fx - (2 if fx == 1 else 0), b["y"] + b["height"] * fy - 2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + dx / 2 + 3, y + dy / 2 + 3, steps=4)
            page.mouse.move(x + dx + 3, y + dy + 3, steps=4)
            page.mouse.up()
            page.mouse.move(2, 2)
            page.wait_for_timeout(200)
        return before, self.rect(page, "#" + cid)

    def test_with_the_classic_editor_the_groups_of_the_grid_get_no_card_handles_and_the_downloaders_group_keeps_them(self):
        page = self.classic_live()
        for cid in ("tailscale-card", "adguard-card", "immich-card", "nextcloud-card"):
            self.assertEqual(page.locator("#%s > .hl-rz, #%s > .hl-cgrip" % (cid, cid)).count(), 0, cid)
            self.assertEqual(page.locator("#" + cid).get_attribute("data-hl-move"), "0", cid)
            self.assertIsNone(page.locator("#" + cid).get_attribute("data-hl-size"), cid)
        for g in ("Network & DNS", "Files & Photos"):
            self.assertEqual(page.locator(".services-group[data-hl-group='%s']" % g).get_attribute("data-hl-drop"), "0", "no card can be dropped into %s" % g)
            self.assertEqual(page.locator(".services-group[data-hl-group='%s'] > .hl-ggrip" % g).count(), 1, "the group itself still moves")
        self.assertGreater(page.locator("#navidrome-card > .hl-rz").count(), 0, "the group with the Downloaders row keeps the classic editor")
        self.assertEqual(page.locator("#navidrome-card > .hl-cgrip").count(), 1)
        self.assertEqual(page.locator("#downloaders-card > .hl-cgrip").count(), 1)
        self.assertEqual(self.errors, [])

    def test_the_classic_editor_cannot_make_immich_narrower_by_pulling_its_height(self):
        page = self.classic_live()
        before, after = self.edges(page, "immich-card", "s")
        self.assertEqual((round(after["w"]), round(after["h"])), (round(before["w"]), round(before["h"])), (before, after))
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_the_classic_editor_cannot_make_a_card_of_a_two_column_list_shorter_by_pulling_its_width(self):
        # Stats Music on the live page: a list of two columns that became a row that wraps when a width was pulled.
        page = self.classic_live(two_columns=True)
        before, after = self.edges(page, "immich-card", "e")
        self.assertEqual((round(after["w"]), round(after["h"])), (round(before["w"]), round(before["h"])), (before, after))
        self.assertIsNone(page.locator(".services-group:has(#immich-card) .services-list").get_attribute("data-hl-flow"))
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_the_classic_editor_cannot_make_tailscale_taller_over_adguard(self):
        page = self.classic_live()
        before, after = self.edges(page, "tailscale-card", "s")
        self.assertEqual(round(after["h"]), round(before["h"]), (before, after))
        t, a = page.locator("#tailscale-card").bounding_box(), page.locator("#adguard-card").bounding_box()
        self.assertFalse(min(t["x"] + t["width"], a["x"] + a["width"]) - max(t["x"], a["x"]) > 0.5 and min(t["y"] + t["height"], a["y"] + a["height"]) - max(t["y"], a["y"]) > 0.5, ("Tailscale does not reach over AdGuard Home", t, a))
        self.assertFalse(self.btn(page, "Save").is_enabled())
        # Nor with the keyboard: there is no handle to focus.
        self.assertEqual(page.locator("#tailscale-card [tabindex]").count(), 0)
        self.assertEqual(self.errors, [])

    def test_the_edge_handles_are_drawn_so_they_can_be_found(self):
        page = self.open()
        self.edit(page)
        for sel in ("#tailscale-card > .hl-rz-e", "#tailscale-card > .hl-rz-s", ".information-widget-datetime > .hl-rz-e"):
            look = page.locator(sel).evaluate("e => { const s = getComputedStyle(e, '::after'); return { bg: s.backgroundColor, w: parseFloat(s.width), h: parseFloat(s.height) }; }")
            self.assertNotEqual(look["bg"], "rgba(0, 0, 0, 0)", sel)
            self.assertGreater(look["w"], 0, sel)
            self.assertGreater(look["h"], 0, sel)

    def test_the_size_shown_is_the_size_of_the_box_even_when_the_page_does_not_allow_the_size_asked_for(self):
        page = self.open()
        self.edit(page)
        x, y = self.centre(page, ".services-group[data-hl-group='Network & DNS'] > .hl-rz-se")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - 600, y + 20, steps=6)
        shown = int(re.match(r"(\d+) ×", page.locator(".hl-ghost").inner_text()).group(1))
        box = self.rect(page, ".services-group[data-hl-group='Network & DNS']")["w"]
        page.mouse.up()
        self.assertEqual(shown, round(box), "the group stops at the width its cards need, and the chip says so")
        self.assertGreater(shown, 240)

    def test_a_card_made_wider_than_its_group_makes_the_group_wider_and_the_card_ends_level_with_the_others(self):
        page = self.open()
        self.edit(page)
        group0 = self.rect(page, ".services-group[data-hl-group='Network & DNS']")
        self.pull(page, "#tailscale-card > .hl-rz-e", 200, 0)
        group = self.rect(page, ".services-group[data-hl-group='Network & DNS']")
        self.assertGreater(group["w"], group0["w"])
        self.assertEqual(self.rect(page, "#tailscale-card")["w"], self.rect(page, "#adguard-card")["w"], "no ragged edge: the cards of the group end level")
        self.assertGreater(self.rect(page, "#tailscale-card")["w"], group0["w"] - 20)
        self.assertEqual(page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), True)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertEqual(list(self.saved_sizes()), ["group:Network & DNS"], "the card keeps no width of its own, it fills the group")
        fresh = self.open()
        fresh.wait_for_selector(".services-group[data-hl-group]", state="attached")
        fresh.add_style_tag(content=self.saved_css())
        self.assertLess(abs(self.rect(fresh, ".services-group[data-hl-group='Network & DNS']")["w"] - group["w"]), 1.5)
        self.assertEqual(self.rect(fresh, "#tailscale-card")["w"], self.rect(fresh, "#adguard-card")["w"])

    def test_a_card_that_was_made_narrower_still_fills_the_group_when_it_is_then_pulled_past_the_group(self):
        page = self.open()
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-e", -100, 0)
        self.assertLess(self.rect(page, "#tailscale-card")["w"], self.rect(page, "#adguard-card")["w"])
        self.pull(page, "#tailscale-card > .hl-rz-e", 400, 0)
        self.assertEqual(self.rect(page, "#tailscale-card")["w"], self.rect(page, "#adguard-card")["w"])

    def test_the_group_follows_the_card_back_and_is_saved_no_wider_than_the_card_needs(self):
        page = self.open()
        self.edit(page)
        name = ".services-group[data-hl-group='Network & DNS']"
        group0 = self.rect(page, name)
        self.pull(page, "#tailscale-card > .hl-rz-e", 300, 0)
        grown = self.rect(page, name)
        self.assertGreater(grown["w"], group0["w"])
        self.pull(page, "#tailscale-card > .hl-rz-e", -400, 0)
        self.assertEqual(self.rect(page, name)["w"], group0["w"], "the group is back to what it was")
        self.pull(page, "#tailscale-card > .hl-rz-e", 200, 0)
        again = self.rect(page, name)
        self.assertGreater(again["w"], group0["w"])
        self.assertLess(again["w"], grown["w"], "it grew only as far as the card now needs")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        share = self.saved_sizes()["group:Network & DNS"]
        self.assertEqual(share.get("u"), "%", "a group is saved as a share of its row")
        self.assertLess(abs(share["w"] - again["w"] * 100 / self.row_room(page, name)), 1.01)

    def test_the_arrow_keys_on_a_card_that_needs_more_room_move_the_group_by_steps_and_back(self):
        page = self.open()
        self.edit(page)
        name = ".services-group[data-hl-group='Network & DNS']"
        group0 = self.rect(page, name)
        page.locator("#tailscale-card > .hl-rz-e").focus()
        for _ in range(3):
            page.keyboard.press("ArrowRight")
        wide = self.rect(page, name)
        self.assertGreater(wide["w"], group0["w"])
        for _ in range(3):
            page.keyboard.press("ArrowLeft")
        self.assertEqual(self.rect(page, name)["w"], group0["w"], "the same number of presses back gives the old width")

    def test_a_group_resized_by_hand_after_a_card_pull_is_not_put_back(self):
        page = self.open()
        self.edit(page)
        name = ".services-group[data-hl-group='Network & DNS']"
        self.pull(page, "#tailscale-card > .hl-rz-e", 300, 0)
        self.pull(page, name + " > .hl-rz-e", -60, 0)
        by_hand = self.rect(page, name)["w"]
        self.pull(page, "#tailscale-card > .hl-rz-e", -20, 0)
        self.assertEqual(self.rect(page, name)["w"], by_hand, "the width set by hand stays")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertIn("group:Network & DNS", self.saved_sizes())

    def test_the_clock_and_the_weather_lose_their_handles_and_unsaved_width_when_the_window_gets_narrower_and_get_them_back(self):
        page = self.open()
        self.edit(page)
        clock = ".information-widget-datetime"
        before = self.rect(page, clock)["w"]
        self.pull(page, clock + " > .hl-rz-e", 100, 0)
        wide = self.rect(page, clock)["w"]
        self.assertGreater(wide, before)
        page.set_viewport_size({"width": 1100, "height": 900})
        page.wait_for_function("document.querySelectorAll('.information-widget-datetime > .hl-rz').length === 0", timeout=5000)
        self.assertEqual(page.locator(clock).evaluate("e => e.style.width"), "", "the unsaved width steps aside")
        self.assertEqual(page.locator("[data-hl-size^='top:']").count(), 0)
        self.assertTrue(self.btn(page, "Save").is_enabled(), "the change is kept, it applies again in a wide window")
        page.set_viewport_size({"width": 1440, "height": 900})
        page.wait_for_function("document.querySelectorAll('.information-widget-datetime > .hl-rz').length === 1", timeout=5000)
        self.assertEqual(self.rect(page, clock)["w"], wide)

    def test_the_clock_and_the_weather_only_have_handles_from_1181_to_1479_px_where_they_do_not_share_a_row_with_the_numbers(self):
        page = self.open(1600)
        self.edit(page)
        self.assertEqual(page.locator("#widgets-wrap .hl-rz").count(), 0)
        self.assertEqual(page.locator("#widgets-wrap [data-hl-size]").count(), 0)
        for width, handles in ((1479, 1), (1480, 0), (1181, 1), (1180, 0)):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_function("n => document.querySelectorAll('#widgets-wrap .hl-rz').length === n", arg=handles, timeout=5000)

    def test_a_saved_clock_width_applies_up_to_1479_px_and_not_in_the_row_shared_with_the_numbers(self):
        page = self.open(1440)
        self.edit(page)
        self.pull(page, ".information-widget-datetime > .hl-rz-e", 100, 0)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        want = self.saved_sizes()["top:datetime"]["w"]
        css = self.saved_css()
        self.assertIn("@media (min-width: 1181px) and (max-width: 1479px)", css)
        for width, applies in ((1440, True), (1479, True), (1480, False), (1499, False), (1600, False)):
            fresh = self.open(width)
            fresh.wait_for_selector(".services-group[data-hl-group]", state="attached")
            fresh.add_style_tag(content=css)
            got = self.rect(fresh, ".information-widget-datetime")["w"]
            if applies:
                self.assertEqual(got, want, "at %d px" % width)
            else:
                self.assertNotEqual(got, want, "at %d px the clock keeps its automatic width" % width)

    def three_groups(self, page):
        """Network & DNS, a copy of Files & Photos in the middle, and Files & Photos: three groups that share one row."""
        page.wait_for_selector(".services-group[data-hl-group='Files & Photos']", state="attached")
        page.evaluate("""() => { const f = document.querySelector('.services-group[data-hl-group="Files & Photos"]'), g = f.cloneNode(true);
            g.setAttribute('data-hl-group', 'Monitoring'); g.querySelector('.service-group-name').textContent = 'Monitoring';
            g.querySelectorAll('li').forEach(l => l.removeAttribute('id'));
            f.parentNode.insertBefore(g, f); }""")

    def tops(self, page):
        return page.evaluate("""() => Object.fromEntries([...document.querySelectorAll('#layout-groups > .services-group')].map(g => [g.getAttribute('data-hl-group'), Math.round(g.getBoundingClientRect().top)]))""")

    def boxes_of_groups(self, page):
        return page.evaluate("""() => Object.fromEntries([...document.querySelectorAll('#layout-groups > .services-group')].map(g => { const r = g.getBoundingClientRect(); return [g.getAttribute('data-hl-group'), [Math.round(r.left), Math.round(r.top), Math.round(r.width)]]; }))""")

    def test_resizing_a_group_changes_only_that_group_and_a_wider_group_pushes_the_next_one_down(self):
        page = self.open(1400)
        self.edit(page)
        a = self.boxes_of_groups(page)
        self.assertEqual(a["Network & DNS"][1], a["Files & Photos"][1], "side by side at first")
        room = self.row_room(page, ".services-group[data-hl-group='Network & DNS']")
        self.pull(page, ".services-group[data-hl-group='Network & DNS'] > .hl-rz-e", -80, 0)
        b = self.boxes_of_groups(page)
        self.assertLess(b["Network & DNS"][2], a["Network & DNS"][2] - 60)
        # The others keep their width (a kept width is saved as a whole share of the row, so it can be up to 1 % off).
        for g in ("Files & Photos", "Media & Entertainment"):
            self.assertLessEqual(abs(a[g][2] - b[g][2]), room / 100 + 1, (g, a[g], b[g]))
        page.mouse.move(5, 5)
        self.pull(page, ".services-group[data-hl-group='Network & DNS'] > .hl-rz-e", 600, 0)
        c = self.boxes_of_groups(page)
        self.assertGreater(c["Files & Photos"][1], c["Network & DNS"][1], "pushed down to the next row")
        self.assertEqual(c["Files & Photos"][2], b["Files & Photos"][2], "and it keeps its width")
        self.assertEqual(c["Media & Entertainment"][2], b["Media & Entertainment"][2])
        # Every group is saved with its width, so the page looks the same after Save.
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()
        for g in ("Network & DNS", "Files & Photos", "Media & Entertainment"):
            self.assertEqual(saved["group:" + g].get("u"), "%", g)

    def test_edit_mode_keeps_the_groups_where_the_wide_page_has_them(self):
        for width in (1600, 2000):
            page = self.open(width)
            page.wait_for_timeout(400)
            a = self.boxes_of_groups(page)
            self.edit(page)
            page.wait_for_timeout(400)
            b = self.boxes_of_groups(page)
            for g in a:
                self.assertLessEqual(abs(a[g][0] - b[g][0]), 20, (width, g, a[g], b[g]))
                self.assertLessEqual(abs(a[g][2] - b[g][2]), 2, (width, g, a[g], b[g]))
            self.assertFalse(self.btn(page, "Save").is_enabled(), "kept widths are not a change")

    def test_the_rows_of_the_saved_page_are_kept_without_edit_mode(self):
        page = self.open(1400)
        self.three_groups(page)
        page.evaluate("""() => { const g = document.querySelector('.services-group[data-hl-group="Network & DNS"]'); g.style.setProperty('width', '1200px', 'important'); g.style.setProperty('flex', '0 0 auto', 'important'); document.getElementById('hl-x') || window.dispatchEvent(new Event('resize')); }""")
        page.wait_for_timeout(400)
        t = self.tops(page)
        self.assertGreater(t["Monitoring"], t["Network & DNS"])
        self.assertGreater(t["Files & Photos"], t["Monitoring"], "also on the normal dashboard")

    def lists_in_columns(self, page):
        page.evaluate("""() => { const u = document.querySelector('.services-group:has(#navidrome-card) .services-list'); u.style.setProperty('display', 'grid', 'important'); u.style.setProperty('grid-template-columns', '1fr 1fr', 'important'); u.style.setProperty('column-gap', '12px', 'important');
            u.querySelectorAll('li').forEach(l => { l.style.setProperty('flex', 'none', 'important'); }); }""")

    def three_columns(self, page):
        """Network & DNS as the stats groups are laid out: a grid of three equal columns, the way Homepage does it for `columns: 3` (the stand-in page has two cards there)."""
        page.wait_for_selector(".services-group[data-hl-group='Network & DNS'] ul.services-list", state="attached")
        page.add_style_tag(content=".services-group[data-hl-group='Network & DNS'] ul.services-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 0.5rem; }")
        page.evaluate("() => document.querySelector(\".services-group[data-hl-group='Network & DNS'] ul.services-list\").className += ' grid-cols-1 md:grid-cols-2 lg:grid-cols-3'")

    def card_tops(self, page):
        return page.evaluate("() => ['tailscale-card', 'adguard-card'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().top))")

    def card_lefts(self, page):
        return page.evaluate("() => ['tailscale-card', 'adguard-card'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().left))")

    def test_a_card_in_a_row_of_cards_keeps_a_width_of_its_own_and_the_card_to_its_right_drops_down(self):
        page = self.open(1400)
        self.three_columns(page)
        self.edit(page)
        a, b = self.card_tops(page)
        self.assertEqual(a, b, "side by side at first")
        width = page.evaluate("() => Math.round(document.getElementById('adguard-card').getBoundingClientRect().width)")
        self.pull(page, "#tailscale-card > .hl-rz-e", 40, 0)
        self.assertEqual(self.card_tops(page)[0], self.card_tops(page)[1], "still room for both")
        self.assertEqual(page.evaluate("() => Math.round(document.getElementById('adguard-card').getBoundingClientRect().width)"), width, "the other card keeps its width")
        self.pull(page, "#tailscale-card > .hl-rz-e", 400, 0)
        a, b = self.card_tops(page)
        self.assertGreater(b, a, "no room beside it any more, so the card to its right dropped: %s" % [a, b])
        self.assertEqual(self.errors, [])

    def test_a_card_at_the_right_end_that_is_made_wider_drops_below_the_other(self):
        page = self.open(1400)
        self.three_columns(page)
        self.edit(page)
        self.pull(page, "#adguard-card > .hl-rz-e", 400, 0)
        a, b = self.card_tops(page)
        self.assertGreater(b, a, [a, b])
        self.assertEqual(self.card_lefts(page)[1], self.card_lefts(page)[0], "on its own row it starts at the left")

    def test_the_widths_of_a_row_that_wraps_are_saved_with_the_group_and_look_the_same_after_a_reload(self):
        page = self.open(1400)
        self.three_columns(page)
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-e", 300, 0)
        shown = (self.card_tops(page)[1] - self.card_tops(page)[0], self.card_lefts(page))
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()
        self.assertEqual(saved["flow:Network & DNS"]["w"], 3)
        self.assertIsNotNone(saved["card:tailscale-card"]["w"])
        self.assertIn("--hl-flow: 1", self.saved_css())
        fresh = self.open(1400)
        self.three_columns(fresh)
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual((self.card_tops(fresh)[1] - self.card_tops(fresh)[0], self.card_lefts(fresh)), shown, "the saved rule gives the same rows as the preview")

    def test_navidrome_can_take_the_whole_row_and_jellyfin_goes_below_it(self):
        page = self.open(1400)
        self.lists_in_columns(page)
        y = lambda i: page.evaluate("id => Math.round(document.getElementById(id).getBoundingClientRect().top)", i)
        self.assertLess(abs(y("navidrome-card") - y("jellyfin-card")), 30, "side by side at first")
        self.edit(page)
        x, yy = self.centre(page, "#navidrome-card > .hl-rz-e")
        page.mouse.move(x, yy)
        page.mouse.down()
        page.mouse.move(x + 450, yy, steps=6)
        self.assertIn("whole row", page.locator(".hl-ghost").inner_text())
        page.mouse.up()
        self.assertGreater(y("jellyfin-card"), y("navidrome-card"), "Jellyfin moved below")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertEqual(self.saved_sizes()["card:navidrome-card"]["w"], 2400)
        self.assertIn("grid-column: 1 / -1 !important", self.saved_css())

    def test_a_card_pulled_less_than_half_way_stays_in_its_column(self):
        page = self.open(1400)
        self.lists_in_columns(page)
        self.edit(page)
        x, yy = self.centre(page, "#navidrome-card > .hl-rz-e")
        page.mouse.move(x, yy)
        page.mouse.down()
        page.mouse.move(x + 100, yy, steps=5)
        page.mouse.up()
        top = lambda i: page.evaluate("id => Math.round(document.getElementById(id).getBoundingClientRect().top)", i)
        self.assertLess(abs(top("navidrome-card") - top("jellyfin-card")), 30)

    def test_the_label_that_follows_the_pointer_stays_inside_the_window(self):
        page = self.open(1400)
        self.edit(page)
        x, y = self.centre(page, ".services-group[data-hl-group='Network & DNS'] > .hl-rz-e")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(1396, y + 40, steps=6)
        box = page.locator(".hl-ghost").bounding_box()
        self.assertLessEqual(box["x"] + box["width"], 1400)
        self.assertGreaterEqual(box["x"], 0)
        page.mouse.up()

    def real_player(self, page):
        """The player as Homepage builds it: the card holds the title and a service container, and the container holds the box of the frame."""
        page.evaluate("""() => { const c = document.getElementById('navidrome-card').querySelector('.service-card');
            c.insertAdjacentHTML('beforeend', '<div class="relative flex flex-row w-full service-container" style="display:flex;flex-direction:row;width:100%"><div class="m-1 flex-1 flex flex-col" style="margin:4px;flex:1 1 0%;display:flex;flex-direction:column"><iframe src="/index.html#x" class="h-96" style="height:384px"></iframe></div></div>'); document.documentElement.classList.remove('hl-player-min'); }""")

    def test_the_navidrome_player_grows_with_its_card_and_closes_to_nothing(self):
        page = self.open(1400)
        self.real_player(page)
        got = lambda: page.evaluate("""() => { const f = document.querySelector('#navidrome-card iframe'), l = document.getElementById('navidrome-card');
            return { frame: f.getBoundingClientRect().height, card: l.getBoundingClientRect().bottom - f.getBoundingClientRect().bottom, want: parseFloat(getComputedStyle(document.getElementById('inner_wrapper')).getPropertyValue('--lk-player-h')) }; }""")
        a = got()
        self.assertAlmostEqual(a["frame"], a["want"], delta=1, msg="the player keeps its normal height in a card of normal height")
        page.evaluate("""() => { const l = document.getElementById('navidrome-card'); l.style.setProperty('min-height', '1000px', 'important'); l.firstElementChild.style.setProperty('min-height', '1000px', 'important'); }""")
        b = got()
        self.assertGreater(b["frame"], a["frame"] + 250, "a taller card gives a taller player")
        self.assertLess(b["card"], 40, "the player reaches the bottom of the card")
        page.evaluate("document.documentElement.classList.add('hl-player-min')")
        page.wait_for_timeout(700)
        self.assertEqual(page.eval_on_selector("#navidrome-card iframe", "e => Math.round(e.parentElement.getBoundingClientRect().height)"), 0)

    def test_a_busy_page_does_not_keep_a_new_tab_from_counting_moves(self):
        page = self.open(1400)
        page.evaluate("""() => { document.querySelectorAll('#myTab button').forEach(b => b.addEventListener('click', () => {
            document.querySelectorAll('#myTab button').forEach(x => x.setAttribute('aria-selected', String(x === b))); }));
            setInterval(() => { const s = document.createElement('span'); document.body.appendChild(s); s.remove(); }, 40); }""")
        self.edit(page)
        page.locator("#Customize-tab").click()
        page.locator("#Home-tab").click()
        page.wait_for_timeout(1500)
        self.drag(page, "#navidrome-card", "#jellyfin-card")
        self.assertTrue(self.btn(page, "Save").is_enabled(), "the move counts although the page never rests")
        page.locator("#Customize-tab").click()
        self.assertEqual(page.get_attribute("#Home-tab", "aria-selected"), "true", "and it is not dropped by the next tab press")

    def test_the_edit_button_and_bar_do_not_rewrite_themselves_all_the_time(self):
        page = self.open(1400)
        self.edit(page)
        page.wait_for_timeout(500)
        n = page.evaluate("""() => new Promise(done => { let c = 0; const o = new MutationObserver(r => { c += r.length; });
            o.observe(document.getElementById('hl-editbtn'), { childList: true, subtree: true, characterData: true });
            o.observe(document.getElementById('hl-editbar'), { childList: true, subtree: true, characterData: true });
            setTimeout(() => { o.disconnect(); done(c); }, 2000); })""")
        self.assertLess(n, 6, "the button and the bar are quiet while nothing happens")

    def test_a_move_made_while_a_new_tab_is_opening_is_not_lost_without_a_word(self):
        page = self.open(1400)
        page.evaluate("""() => { document.querySelectorAll('#myTab button').forEach(b => b.addEventListener('click', () => {
            document.querySelectorAll('#myTab button').forEach(x => x.setAttribute('aria-selected', String(x === b))); })); }""")
        self.edit(page)
        order = lambda: page.locator(".services-group:has(#navidrome-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))")
        before = order()
        page.locator("#Customize-tab").click()
        page.locator("#Home-tab").click()
        page.locator("#jellyfin-card > .hl-cgrip").focus()
        page.keyboard.press("ArrowUp")
        page.wait_for_timeout(1500)
        self.assertEqual(order() != before, self.btn(page, "Save").is_enabled(), "a move that happened is kept, or it did not happen")
        if order() == before:
            self.assertIn("open now", page.locator("#hl-editbar").inner_text(), "a refused move is answered when the tab is ready, not by the usual hint")
        page.keyboard.press("ArrowUp")
        self.assertEqual(order() != before, self.btn(page, "Save").is_enabled())

    def test_a_closed_player_is_slim_also_after_the_card_was_pulled_taller_and_gets_its_height_back(self):
        page = self.open(1400)
        self.lists_in_columns(page)
        self.real_player(page)
        page.evaluate("""() => { const b = document.createElement('button'); b.className = 'hl-shrink'; b.id = 'sh'; b.addEventListener('click', () => { const on = !document.documentElement.classList.contains('hl-player-min'); localStorage.setItem('hl-player-shrunk', on ? '1' : '0'); document.documentElement.classList.toggle('hl-player-min', on); });
            b.style.cssText = 'position:absolute;top:4px;right:40px;width:28px;height:28px;z-index:9'; document.querySelector('#navidrome-card .service-card').appendChild(b); }""")
        self.edit(page)
        page.evaluate("localStorage.setItem('hl-player-shrunk', '0'); document.documentElement.classList.remove('hl-player-min')")
        page.wait_for_timeout(400)
        h = lambda: page.evaluate("Math.round(document.getElementById('navidrome-card').getBoundingClientRect().height)")
        h0 = h()
        page.locator("#navidrome-card > .hl-rz-s").focus()
        for _ in range(10):
            page.keyboard.press("ArrowDown")
        h1 = h()
        self.assertGreater(h1, h0 + 150)
        page.locator("#sh").click()
        page.wait_for_timeout(700)
        self.assertLess(h(), 200, "slim although it was pulled taller")
        page.locator("#sh").click()
        page.wait_for_timeout(700)
        self.assertAlmostEqual(h(), h1, delta=2)

    def test_a_closed_player_leaves_a_slim_card_and_can_be_closed_and_opened_while_editing(self):
        page = self.open(1400)
        self.lists_in_columns(page)
        page.add_style_tag(content="html body #inner_wrapper #navidrome-card:not([data-hl-reset]) { min-height: 620px !important; } html body #inner_wrapper #navidrome-card:not([data-hl-reset]) > div:first-child { min-height: 620px !important; box-sizing: border-box !important; }")
        self.real_player(page)
        page.evaluate("""() => { const b = document.createElement('button'); b.className = 'hl-shrink'; b.id = 'sh'; b.addEventListener('click', () => { const on = !document.documentElement.classList.contains('hl-player-min'); localStorage.setItem('hl-player-shrunk', on ? '1' : '0'); document.documentElement.classList.toggle('hl-player-min', on); }); document.querySelector('#navidrome-card .service-card').appendChild(b); }""")
        h = lambda: page.evaluate("Math.round(document.getElementById('navidrome-card').getBoundingClientRect().height)")
        self.edit(page)
        page.evaluate("localStorage.setItem('hl-player-shrunk', '0'); document.documentElement.classList.remove('hl-player-min')")
        page.wait_for_timeout(500)
        self.assertGreaterEqual(h(), 620)
        page.evaluate("document.getElementById('sh').style.cssText = 'position:absolute;top:4px;right:40px;width:28px;height:28px;z-index:9'")
        page.locator("#sh").click()
        page.wait_for_timeout(700)
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-player-min')"), "closed while editing")
        self.assertLess(h(), 200, "a slim card")
        page.locator("#sh").click()
        page.wait_for_timeout(700)
        self.assertFalse(page.evaluate("document.documentElement.classList.contains('hl-player-min')"), "opened again")
        self.assertGreaterEqual(h(), 620)

    def test_the_calendar_group_ends_as_low_as_the_other_groups_of_the_home_page(self):
        page = self.open(1400)
        page.wait_for_selector(".services-group[data-hl-group='Network & DNS']", state="attached")
        page.evaluate("""() => { const g = document.querySelector('.services-group[data-hl-group="Network & DNS"]').cloneNode(true);
            g.querySelector('.service-group-name').textContent = 'Calendar'; g.querySelector('li').id = 'cal-agenda'; g.removeAttribute('data-hl-group'); g.classList.add('cal');
            document.getElementById('layout-groups').appendChild(g); }""")
        pads = page.evaluate("""() => [...document.querySelectorAll('#layout-groups > .services-group')].map(g => g.querySelector('li[id^=cal-]') ? ['cal', getComputedStyle(g).paddingBottom] : ['other', getComputedStyle(g).paddingBottom])""")
        cal = [p for k, p in pads if k == "cal"]
        other = [p for k, p in pads if k == "other"]
        self.assertEqual(cal, [other[0]], "same space below the last card")

    def test_a_tab_can_be_opened_while_editing_when_nothing_is_changed_and_not_when_something_is(self):
        page = self.open(1400)
        page.evaluate("""() => { document.querySelectorAll('#myTab button').forEach(b => b.addEventListener('click', () => {
            document.querySelectorAll('#myTab button').forEach(x => x.setAttribute('aria-selected', String(x === b))); })); }""")
        self.edit(page)
        self.drag(page, "#navidrome-card", "#jellyfin-card")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        page.locator("#Customize-tab").click()
        self.assertEqual(page.get_attribute("#Home-tab", "aria-selected"), "true", "blocked while a change is not saved")
        self.assertIn("not saved", page.locator("#hl-editbar").inner_text())
        page = self.open(1400)
        page.evaluate("""() => { document.querySelectorAll('#myTab button').forEach(b => b.addEventListener('click', () => {
            document.querySelectorAll('#myTab button').forEach(x => x.setAttribute('aria-selected', String(x === b))); })); }""")
        self.edit(page)
        page.locator("#Customize-tab").click()
        self.assertEqual(page.get_attribute("#Customize-tab", "aria-selected"), "true", "opened")
        page.wait_for_timeout(900)
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-editing')"), "still editing")
        self.assertFalse(self.btn(page, "Save").is_enabled(), "nothing from the other tab is kept")

    def test_the_navidrome_edge_handle_gets_the_pointer_over_the_player_frame_that_is_cut_off_at_the_card(self):
        page = self.open(1400)
        page.evaluate("""() => { const c = document.getElementById('navidrome-card').querySelector('.service-card'), d = document.createElement('div');
            d.innerHTML = '<iframe src="/index.html#x" style="height:200px;width:100%"></iframe>'; c.appendChild(d); }""")
        self.edit(page)
        box = page.evaluate("""() => { const card = document.getElementById('navidrome-card'), f = card.querySelector('iframe'), w = f.parentElement, h = card.querySelector('.hl-rz-e').getBoundingClientRect(),
            top = document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2);
            return { frameRight: f.getBoundingClientRect().right, wrapperRight: w.getBoundingClientRect().right, cardRight: card.getBoundingClientRect().right, clip: getComputedStyle(w).overflow, handle: top === card.querySelector('.hl-rz-e') }; }""")
        self.assertEqual(box["clip"], "hidden", "the player frame is wider than its card on purpose and is cut off by its wrapper")
        self.assertLessEqual(box["wrapperRight"], box["cardRight"])
        self.assertGreater(box["frameRight"], box["cardRight"], "the frame box is wider than the card, as the stylesheet makes it")
        self.assertTrue(box["handle"], "the edge handle, not the frame, gets the pointer at the card edge")

    def test_pulling_the_card_back_inside_the_group_gives_the_group_its_old_width_back(self):
        page = self.open()
        self.edit(page)
        group0 = self.rect(page, ".services-group[data-hl-group='Network & DNS']")
        x, y = self.centre(page, "#tailscale-card > .hl-rz-e")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 200, y, steps=5)
        self.assertGreater(self.rect(page, ".services-group[data-hl-group='Network & DNS']")["w"], group0["w"])
        page.mouse.move(x - 40, y, steps=5)
        page.mouse.up()
        self.assertEqual(self.rect(page, ".services-group[data-hl-group='Network & DNS']")["w"], group0["w"])
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertEqual(list(self.saved_sizes()), ["card:tailscale-card"])

    def test_a_card_shows_the_size_it_really_has_while_it_is_pulled(self):
        page = self.open()
        self.edit(page)
        x, y = self.centre(page, "#navidrome-card > .hl-rz-e")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 200, y, steps=5)
        box = page.locator("#navidrome-card").bounding_box()
        self.assertIn("%d × " % round(box["width"]), page.locator(".hl-ghost").inner_text())
        page.mouse.up()
        self.assertTrue(self.btn(page, "Save").is_enabled(), "a card in a list of columns can have any width up to the row")

    def test_a_saved_width_taken_back_with_a_double_click_stays_off_when_the_height_is_pulled(self):
        page = self.open()
        self.edit(page)
        w0 = self.rect(page, "#tailscale-card")["w"]
        self.pull(page, "#tailscale-card > .hl-rz-e", -60, 0)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertIn("card:tailscale-card", self.saved_sizes())
        page = self.open()
        page.add_style_tag(content=self.saved_css())
        self.edit(page)
        self.assertLess(self.rect(page, "#tailscale-card")["w"], w0 - 30)
        page.locator("#tailscale-card > .hl-rz-e").dblclick()
        auto = self.rect(page, "#tailscale-card")["w"]
        self.assertAlmostEqual(auto, w0, delta=2)
        h0 = self.rect(page, "#tailscale-card")["h"]
        self.pull(page, "#tailscale-card > .hl-rz-s", 0, 40)
        now = self.rect(page, "#tailscale-card")
        self.assertAlmostEqual(now["w"], auto, delta=2, msg="the width stays as it was taken back")
        self.assertGreater(now["h"], h0 + 20)

    def test_on_a_zoomed_page_a_pulled_card_follows_the_pointer(self):
        # The page fit zooms the page by 1.1 on some screens; the card must grow by what the pointer moved, not jump at the start of the pull.
        page = self.open()
        page.evaluate("document.documentElement.style.zoom = '1.1'")
        self.edit(page)
        w0 = self.rect(page, "#navidrome-card")["w"]
        self.pull(page, "#navidrome-card > .hl-rz-e", 40, 0)
        self.assertLessEqual(abs(self.rect(page, "#navidrome-card")["w"] - (w0 + 40)), 3)

    def test_every_group_carries_its_name_so_a_saved_size_can_find_it(self):
        page = self.open()
        page.wait_for_selector(".services-group[data-hl-group]", state="attached")
        self.assertEqual(page.locator(".services-group").evaluate_all("els => els.map(e => e.getAttribute('data-hl-group'))"), ["Network & DNS", "Files & Photos", "Media & Entertainment"])

    def test_pulling_a_corner_follows_the_pointer_to_the_pixel_and_marks_the_page_as_changed(self):
        page = self.open()
        self.edit(page)
        before = self.rect(page, "#tailscale-card")
        self.assertTrue(self.btn(page, "Save").is_disabled())
        self.pull(page, "#tailscale-card > .hl-rz-se", -97, 43)
        after = self.rect(page, "#tailscale-card")
        self.assertAlmostEqual(after["w"], before["w"] - 97, delta=1.5)
        self.assertAlmostEqual(after["h"], before["h"] + 43, delta=1.5)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.saved_sizes(), {}, "nothing is saved before Save")

    def test_a_card_cannot_be_made_smaller_than_what_it_holds(self):
        page = self.open()
        self.edit(page)
        before = self.rect(page, "#tailscale-card")
        self.pull(page, "#tailscale-card > .hl-rz-se", -900, -500)
        after = self.rect(page, "#tailscale-card")
        self.assertGreaterEqual(after["h"], before["h"] - 1)
        self.assertGreaterEqual(after["w"], 160)

    def test_the_size_is_shown_while_pulling(self):
        page = self.open()
        self.edit(page)
        x, y = self.centre(page, "#tailscale-card > .hl-rz-se")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - 40, y + 30, steps=5)
        self.assertRegex(page.locator(".hl-ghost").inner_text(), r"^\d+ × \d+$")
        page.mouse.up()
        self.assertEqual(page.locator(".hl-ghost").count(), 0)

    def test_saving_a_size_writes_the_block_and_the_saved_rule_gives_the_same_size_as_the_preview(self):
        page = self.open()
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-se", -97, 43)
        preview = self.rect(page, "#tailscale-card")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()
        self.assertEqual(list(saved), ["card:tailscale-card"])
        self.assertEqual((saved["card:tailscale-card"]["w"], saved["card:tailscale-card"]["h"]), (round(preview["w"]), round(preview["h"])))
        fresh = self.open()
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual(self.rect(fresh, "#tailscale-card"), preview)

    def test_a_group_and_the_clock_are_resized_and_saved_in_one_go(self):
        page = self.open()
        self.edit(page)
        group = self.rect(page, ".services-group[data-hl-group='Network & DNS']")
        clock = self.rect(page, ".information-widget-datetime")
        self.pull(page, ".services-group[data-hl-group='Network & DNS'] > .hl-rz-se", -80, 60)
        self.pull(page, ".information-widget-datetime > .hl-rz-e", 100, 0)
        self.assertAlmostEqual(self.rect(page, ".information-widget-datetime")["w"], clock["w"] + 100, delta=1.5)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()
        self.assertIn("group:Network & DNS", saved)
        self.assertIn("top:datetime", saved)
        # The other groups keep their widths, so they are saved with the group that was pulled.
        self.assertEqual([k for k in saved if k not in ("group:Network & DNS", "top:datetime") and not (k.startswith("group:") and saved[k].get("u") == "%")], [])
        self.assertEqual(saved["top:datetime"]["h"], None, "the top bar is resized in width only")
        self.assertEqual(saved["group:Network & DNS"].get("u"), "%")
        self.assertLess(saved["group:Network & DNS"]["w"], group["w"] * 100 / self.row_room(page, ".services-group[data-hl-group='Network & DNS']") + 1)
        fresh = self.open()
        fresh.wait_for_selector(".services-group[data-hl-group]", state="attached")
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual(self.rect(fresh, ".information-widget-datetime")["w"], saved["top:datetime"]["w"])
        name = ".services-group[data-hl-group='Network & DNS']"
        self.assertLess(abs(self.rect(fresh, name)["w"] - saved["group:Network & DNS"]["w"] * self.row_room(fresh, name) / 100), 1.5)

    def test_a_move_and_a_resize_are_saved_together_and_one_undo_takes_both_back(self):
        page = self.open()
        self.edit(page)
        self.drag(page, "#tailscale-card", "#adguard-card")
        self.pull(page, "#immich-card > .hl-rz-s", 0, 40)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertEqual(self.file_cards()["Network & DNS"], ["AdGuard Home", "Tailscale"])
        self.assertEqual(list(self.saved_sizes()), ["card:immich-card"])
        self.undo_through_the_panel()
        self.assertEqual(self.file_cards()["Network & DNS"], ["Tailscale", "AdGuard Home"])
        self.assertEqual(self.saved_sizes(), {})

    def test_cancelling_after_a_resize_saves_nothing(self):
        page = self.open()
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-se", -80, 40)
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        self.btn(page, "Edit").wait_for(state="visible", timeout=10000)
        self.assertEqual(self.saved_sizes(), {})
        self.assertEqual(page.locator("#tailscale-card").evaluate("e => e.getAttribute('style')"), None)

    def test_the_arrow_keys_on_a_handle_change_the_size_by_one_step(self):
        page = self.open()
        self.edit(page)
        before = self.rect(page, "#tailscale-card")
        page.locator("#tailscale-card > .hl-rz-se").focus()
        page.keyboard.press("ArrowDown")
        page.keyboard.press("ArrowDown")
        after = self.rect(page, "#tailscale-card")
        self.assertAlmostEqual(after["h"], before["h"] + 40, delta=1.5)
        page.keyboard.press("ArrowLeft")
        self.assertAlmostEqual(self.rect(page, "#tailscale-card")["w"], before["w"] - 20, delta=1.5)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        page.locator(".information-widget-datetime > .hl-rz-e").focus()
        page.keyboard.press("ArrowDown")
        self.assertEqual(page.locator(".information-widget-datetime").evaluate("e => e.getAttribute('style')"), None, "the top bar has no height to change")
        page.keyboard.press("ArrowLeft")
        self.assertEqual(self.rect(page, ".information-widget-datetime")["w"] % 20, 0)

    def test_a_double_click_on_a_handle_takes_the_saved_size_back_to_automatic(self):
        page = self.open()
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-se", -80, 60)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        again = self.open()
        again.add_style_tag(content=self.saved_css())
        auto = self.rect(self.open(), "#tailscale-card")
        self.assertNotEqual(self.rect(again, "#tailscale-card"), auto)
        self.edit(again)
        again.locator("#tailscale-card > .hl-rz-se").dblclick()
        self.assertEqual(self.rect(again, "#tailscale-card"), auto, "the saved size steps aside at once")
        self.btn(again, "Save").click()
        again.wait_for_event("load", timeout=20000)
        self.assertEqual(self.saved_sizes(), {})
        self.assertNotIn("homelab sizes", self.saved_css())

    def test_a_saved_size_does_not_apply_on_a_phone(self):
        page = self.open()
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-se", -100, 80)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        css = self.saved_css()
        phone = self.open(600)
        natural = self.rect(phone, "#tailscale-card")
        phone.add_style_tag(content=css)
        self.assertEqual(self.rect(phone, "#tailscale-card"), natural)

    def test_a_resize_that_the_panel_refuses_is_shown_and_the_page_stays_in_edit_mode(self):
        page = self.open()
        self.edit(page)
        self.pull(page, "#tailscale-card > .hl-rz-se", -80, 40)
        page.evaluate("document.getElementById('inner_wrapper').scrollTop = 200")
        self.pull(page, "#adguard-card > .hl-rz-se", -40, 20)
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        with open(self.services, "w", encoding="utf-8") as f:
            f.write(text.replace("id: adguard-card", "id: renamed-card"))
        self.btn(page, "Save").click()
        page.wait_for_function("document.querySelector('#hl-editbar .hl-edit-msg').classList.contains('bad')", timeout=15000)
        self.assertIn("Reload the dashboard", page.locator("#hl-editbar .hl-edit-msg").inner_text())
        self.assertEqual(self.saved_sizes(), {})
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-editing')"))

    def test_the_login_box_comes_back_when_edit_is_pressed_again_after_cancelling_it(self):
        page = self.open()
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-edit-login", timeout=15000)
        page.locator(".hl-edit-cancel").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-edit-login')")
        self.btn(page, "Edit").wait_for(state="visible")
        self.assertTrue(self.btn(page, "Edit").is_enabled())
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-edit-login", timeout=5000)
        frame = page.frame_locator("#hl-edit-bridge")
        frame.locator("input[type=password]").fill(PASSWORD)
        frame.locator("input[type=password]").press("Enter")
        page.wait_for_selector("html.hl-editing", timeout=15000)
        self.assertEqual(self.errors, [])

    def test_a_card_dragged_into_another_group_is_saved_there(self):
        page = self.open()
        self.edit(page)
        self.drag(page, "#tailscale-card", "#nextcloud-card")
        self.assertEqual(page.locator(".services-group:has(#immich-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))"), ["Immich", "Tailscale", "Nextcloud"])
        self.assertTrue(self.btn(page, "Save").is_enabled())
        before = self.file_cards()
        self.assertEqual(before["Network & DNS"], ["Tailscale", "AdGuard Home"])
        self.btn(page, "Save").click()
        for _ in range(60):
            if self.file_cards() != before:
                break
            time.sleep(0.2)
        self.assertEqual(self.file_cards()["Network & DNS"], ["AdGuard Home"])
        self.assertEqual(self.file_cards()["Files & Photos"], ["Immich", "Tailscale", "Nextcloud"])
        self.btn(page, "Edit").wait_for(state="visible", timeout=10000)
        self.assertEqual(self.errors, [])

    def test_a_card_dropped_on_the_exact_middle_of_another_takes_its_place(self):
        page = self.open()
        self.edit(page)
        self.drag(page, "#adguard-card", "#tailscale-card")
        names = lambda: page.locator(".services-group:has(#tailscale-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))")
        self.assertEqual(names(), ["AdGuard Home", "Tailscale"])
        self.drag(page, "#adguard-card", "#tailscale-card")
        self.assertEqual(names(), ["Tailscale", "AdGuard Home"])

    def test_a_card_dropped_on_the_exact_middle_of_another_takes_its_place_in_a_two_column_group(self):
        page = self.open()
        self.edit(page)
        page.add_style_tag(content=".services-group:has(#immich-card) ul.services-list { display: grid !important; grid-template-columns: 1fr 1fr; }")
        names = lambda: page.locator(".services-group:has(#immich-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))")
        self.assertEqual(page.evaluate("() => { const c = getComputedStyle(document.querySelector('#immich-card').parentNode); return c.display + ' ' + c.gridTemplateColumns.split(' ').length; }"), "grid 2")
        self.drag(page, "#nextcloud-card", "#immich-card")
        self.assertEqual(names(), ["Nextcloud", "Immich"])
        self.drag(page, "#nextcloud-card", "#immich-card")
        self.assertEqual(names(), ["Immich", "Nextcloud"])

    def save_and_wait_for_the_reload(self, page, seconds=20):
        loads = []
        page.on("load", lambda *_: loads.append(1))
        self.drag(page, "#tailscale-card", "#nextcloud-card")
        self.btn(page, "Save").click()
        for _ in range(seconds * 5):
            if loads:
                break
            page.wait_for_timeout(200)
        self.assertTrue(loads, "the page did not reload")
        return loads

    def test_after_saving_the_page_reloads_only_once_homepage_has_rebuilt_its_saved_copy(self):
        type(self).revalidate_delay = 1.2
        page = self.open()
        self.edit(page)
        before = len(self.events)
        self.save_and_wait_for_the_reload(page)
        self.assertEqual(self.events[before:before + 3], ["revalidate-start", "revalidate-done", "page"])
        self.assertEqual(self.errors, [])

    def test_after_saving_the_new_homepage_hash_is_stored_so_the_page_does_not_reload_a_second_time(self):
        page = self.open()
        self.edit(page)
        self.save_and_wait_for_the_reload(page)
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.assertEqual(page.evaluate("window.localStorage.getItem('hash')"), "current-hash")
        self.assertEqual(self.errors, [])

    def test_after_saving_the_page_still_reloads_when_homepage_cannot_rebuild_its_saved_copy(self):
        type(self).revalidate_status = 500
        page = self.open()
        self.edit(page)
        before = len(self.events)
        self.save_and_wait_for_the_reload(page)
        self.assertEqual(self.events[before:].count("revalidate-start"), 3)
        self.assertEqual(self.errors, [])

    def test_a_group_dragged_past_another_changes_the_order_on_its_tab(self):
        page = self.open()
        self.edit(page)
        self.drag(page, ".services-group:has(#tailscale-card) > .hl-ggrip", ".services-group:has(#nextcloud-card) li.service >> nth=1")
        self.btn(page, "Save").click()
        for _ in range(60):
            if self.file_groups()[0] != "Network & DNS":
                break
            time.sleep(0.2)
        self.assertEqual(self.file_groups(), ["Files & Photos", "Network & DNS", "Media & Entertainment", "Customize"])

    def test_the_arrow_keys_move_a_card_and_cancel_leaves_the_files_alone(self):
        page = self.open()
        self.edit(page)
        page.focus("#tailscale-card .hl-cgrip")
        page.keyboard.press("ArrowDown")
        self.assertEqual(page.locator(".services-group:has(#tailscale-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))"), ["AdGuard Home", "Tailscale"])
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.btn(page, "Cancel").click()
        self.assertEqual(page.locator("#hl-editbar button:visible").all_inner_texts(), ["Layout", "Save", "Discard changes?"])
        self.btn(page, "Discard changes?").click()
        self.btn(page, "Edit").wait_for(state="visible", timeout=10000)
        self.assertEqual(self.file_cards()["Network & DNS"], ["Tailscale", "AdGuard Home"])

    def test_a_click_on_a_card_does_not_open_it_in_edit_mode(self):
        page = self.open()
        self.edit(page)
        page.click("#tailscale-card a", force=True)
        page.wait_for_timeout(500)
        self.assertTrue(page.url.endswith("/index.html"))
        self.assertEqual(len(page.context.pages), 1)

    def test_the_panel_copy_ignores_messages_when_it_is_not_inside_the_dashboard(self):
        ctx = self.browser.new_context()
        self.addCleanup(ctx.close)
        page = ctx.new_page()
        page.goto("http://127.0.0.1:%d/?only=edit" % self.panel_port)
        page.wait_for_selector("input[type=password]")
        got = page.evaluate("""() => new Promise(resolve => {
            let seen = null;
            window.addEventListener("message", e => { if (e.data && e.data.type === "edit-reply") seen = e.data; });
            window.postMessage({ hle: 1, id: 1, op: "state" }, "*");
            setTimeout(() => resolve(seen), 800);
        })""")
        self.assertIsNone(got)

    def pencil(self, page, name):
        return page.locator('li.service[data-name="%s"] > .hl-cedit' % name)

    def dlg_in(self, page, label):
        return page.locator('.hl-dlg input[aria-label="%s"]' % label)

    def wait_again(self, page, note):
        page.wait_for_function("() => document.documentElement.classList.contains('hl-editing') && document.querySelector('#hl-editbar .hl-edit-msg').textContent.indexOf(%s) === 0 && document.querySelector('#hl-editbar .hl-edit-msg').textContent.indexOf('reloads') < 0" % json.dumps(note), timeout=20000)

    def test_every_card_of_an_open_group_has_a_pencil_and_the_customize_card_does_not(self):
        page = self.open()
        page.evaluate("""() => {
            const g = document.querySelector('.services-group').cloneNode(true);
            g.querySelector('.service-group-name').textContent = 'Customize';
            g.querySelector('ul').innerHTML = '<li id="customize-card" class="service" data-name="Control panel"><div class="service-card"><a href="#">Control panel</a></div></li>';
            document.getElementById('layout-groups').appendChild(g);
        }""")
        self.edit(page)
        names = page.locator('li.service[data-name] > .hl-cedit').evaluate_all("els => els.map(e => e.getAttribute('data-card'))")
        self.assertEqual(names, ["Tailscale", "AdGuard Home", "Immich", "Nextcloud", "Navidrome", "Jellyfin"])
        self.assertEqual(page.locator('li.service[data-name="Control panel"] > .hl-cedit').count(), 0, "the Customize card is the panel itself")
        self.assertEqual(page.locator(".services-group > .hl-gadd").count(), 3, "each open group has Add card, the Customize group does not")
        self.assertEqual(page.locator("html:not(.hl-editing) .hl-cedit").count(), 0)

    def test_the_customize_card_gets_no_pencil_even_when_it_was_moved_into_an_open_group(self):
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        card = "    - Control panel:\n        id: customize-card\n        href: http://192.168.1.5:8\n"
        text = text.replace(card, "").replace("- Files & Photos:\n", "- Files & Photos:\n\n" + card, 1)
        with open(self.services, "w", encoding="utf-8") as f:
            f.write(text)
        page = self.open()
        page.evaluate("""() => { const ul = document.querySelector('.services-group:nth-child(2) ul'); ul.insertAdjacentHTML('afterbegin', '<li id="customize-card" class="service" data-name="Control panel"><div class="service-card"><a href="#">Control panel</a></div></li>'); }""")
        self.edit(page)
        self.assertEqual(page.locator('li.service[data-name="Control panel"] > .hl-cedit').count(), 0)
        self.assertEqual(self.pencil(page, "Immich").count(), 1)

    def test_enter_in_a_text_box_of_the_card_window_saves_it(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Immich").click()
        self.dlg_in(page, "Short text").fill("Photos")
        self.dlg_in(page, "Short text").press("Enter")
        self.wait_again(page, "Card saved.")
        with open(self.services, encoding="utf-8") as f:
            self.assertIn("description: Photos", f.read())

    def test_every_pencil_and_add_card_button_gets_the_pointer_in_its_middle_and_none_is_under_a_resize_handle_of_another_card(self):
        for width in (1200, 1024):
            page = self.open(width)
            # On the real dashboard the cards of a column touch each other (the live test found the pencil under the resize handle of the card above), the stand-in page has 8 px.
            page.add_style_tag(content=".services-group li.service { margin-bottom: 0 !important; }")
            self.edit(page)
            bad = page.evaluate("""() => {
                const out = [];
                document.querySelectorAll('.hl-cedit, .hl-gadd').forEach(n => {
                    const r = n.getBoundingClientRect();
                    if (!r.width || !r.height) { out.push(['empty', n.className]); return; }
                    const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                    if (!t || !(t === n || n.contains(t))) out.push([n.className, t && t.className]);
                });
                return out;
            }""")
            self.assertEqual(bad, [], "at %d px" % width)
            page.close()

    def test_the_downloaders_row_has_no_pencil_but_its_app_cards_do(self):
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        extra = "\n    - Downloaders:\n        id: downloaders-card\n        href: http://192.168.1.5:5\n    - Metube:\n        id: metube-card\n        href: http://192.168.1.5:6\n"
        text = text.replace("- Files & Photos:\n", "- Files & Photos:" + extra, 1)
        with open(self.services, "w", encoding="utf-8") as f:
            f.write(text)
        page = self.open()
        page.evaluate("""() => {
            const ul = document.querySelector('.services-group:nth-child(2) ul');
            ul.insertAdjacentHTML('afterbegin', '<li id="downloaders-card" class="service" data-name="Downloaders"><div class="service-card"><a href="#">Downloaders</a></div></li><li id="metube-card" class="service" data-name="Metube"><div class="service-card"><a href="#">Metube</a></div></li>');
        }""")
        self.edit(page)
        self.assertEqual(page.locator("#downloaders-card > .hl-cedit").count(), 0, "the row is a dropdown, not a card")
        self.assertEqual(page.locator("#metube-card > .hl-cedit").count(), 1, "the apps have one")
        self.assertEqual(self.pencil(page, "Immich").count(), 1, "the other cards of the group have one")

    def test_the_pencil_does_not_start_a_drag_and_a_click_on_it_opens_the_window(self):
        page = self.open()
        self.edit(page)
        box = self.pencil(page, "Tailscale").bounding_box()
        page.mouse.move(box["x"] + 5, box["y"] + 5)
        page.mouse.down()
        page.mouse.move(box["x"] + 5, box["y"] + 200, steps=8)
        page.mouse.up()
        self.assertEqual(page.locator(".hl-ghost").count(), 0)
        self.assertEqual(page.locator(".services-group:has(#tailscale-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))"), ["Tailscale", "AdGuard Home"])
        self.assertFalse(self.btn(page, "Save").is_enabled(), "nothing was moved")
        self.pencil(page, "Tailscale").click()
        self.assertEqual(page.locator(".hl-dlg").count(), 1)
        self.assertTrue(page.url.endswith("/index.html"))
        self.assertFalse(self.btn(page, "Save").is_enabled())

    def test_a_card_is_renamed_with_its_icon_and_text_and_edit_mode_opens_again_after_the_reload(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Tailscale").click()
        self.assertEqual(self.dlg_in(page, "Name").input_value(), "Tailscale")
        self.assertTrue(self.dlg_in(page, "Address").is_disabled(), "HomeLab fills in the address of its own cards")
        self.dlg_in(page, "Name").fill("VPN")
        self.dlg_in(page, "Icon").fill("mdi-vpn")
        self.dlg_in(page, "Short text").fill("Private network")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        self.assertEqual(self.file_cards()["Network & DNS"], ["VPN", "AdGuard Home"])
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("icon: mdi-vpn", text)
        self.assertIn("description: Private network", text)
        self.assertIn("id: tailscale-card", text, "the card keeps its id, so its saved size stays")
        self.assertIn("href: http://192.168.1.5:1", text)
        self.assertEqual(self.errors, [])

    def test_the_address_and_the_status_dot_of_a_card_you_made_are_kept_and_changed_together(self):
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        text = text.replace("- Files & Photos:\n", "- Files & Photos:\n\n    - Wiki:\n        href: http://192.168.1.5:9\n        siteMonitor: http://192.168.1.5:9\n", 1)
        with open(self.services, "w", encoding="utf-8") as f:
            f.write(text)
        page = self.open()
        page.evaluate("""() => { const ul = document.querySelector('.services-group:nth-child(2) ul'); ul.insertAdjacentHTML('afterbegin', '<li class="service" data-name="Wiki"><div class="service-card"><a href="#">Wiki</a></div></li>'); }""")
        self.edit(page)
        self.pencil(page, "Wiki").click()
        self.assertFalse(self.dlg_in(page, "Address").is_disabled())
        self.dlg_in(page, "Address").fill("http://192.168.1.5:10")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("href: http://192.168.1.5:10", text)
        self.assertIn("siteMonitor: http://192.168.1.5:10", text)
        self.assertNotIn(":9\n", text)

    def test_a_name_that_is_already_used_is_refused_inside_the_window_and_nothing_is_written(self):
        page = self.open()
        self.edit(page)
        before = open(self.services, encoding="utf-8").read()
        self.pencil(page, "Tailscale").click()
        self.dlg_in(page, "Name").fill("AdGuard Home")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        page.wait_for_function("() => document.querySelector('.hl-dlg .hl-err').textContent.length > 0")
        self.assertIn("already a card called", page.locator(".hl-dlg .hl-err").inner_text())
        self.assertEqual(open(self.services, encoding="utf-8").read(), before)
        self.assertTrue(page.locator(".hl-dlg").is_visible(), "the window stays open so the name can be changed")
        self.assertTrue(page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).is_enabled())

    def test_removing_a_card_asks_again_and_keeping_it_changes_nothing(self):
        page = self.open()
        self.edit(page)
        before = open(self.services, encoding="utf-8").read()
        self.pencil(page, "Jellyfin").click()
        page.locator(".hl-dlg").get_by_role("button", name="Remove", exact=True).click()
        self.assertIn("Remove Jellyfin?", page.locator(".hl-confirm").inner_text())
        page.locator(".hl-dlg").get_by_role("button", name="Keep it", exact=True).click()
        self.assertEqual(open(self.services, encoding="utf-8").read(), before)
        page.locator(".hl-dlg").get_by_role("button", name="Remove", exact=True).click()
        page.locator(".hl-dlg").get_by_role("button", name="Remove it", exact=True).click()
        self.wait_again(page, "Card removed.")
        self.assertEqual(self.file_cards()["Media & Entertainment"], ["Navidrome"])

    def test_removing_the_last_card_of_a_group_says_so_and_takes_the_group_away(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Tailscale").click()
        page.locator(".hl-dlg").get_by_role("button", name="Remove", exact=True).click()
        self.assertNotIn("last card", page.locator(".hl-confirm").inner_text())
        page.locator(".hl-dlg").get_by_role("button", name="Remove it", exact=True).click()
        self.wait_again(page, "Card removed.")
        self.pencil(page, "AdGuard Home").click()
        page.locator(".hl-dlg").get_by_role("button", name="Remove", exact=True).click()
        self.assertIn("last card in the group", page.locator(".hl-confirm").inner_text())
        page.locator(".hl-dlg").get_by_role("button", name="Remove it", exact=True).click()
        self.wait_again(page, "Card removed.")
        self.assertNotIn("Network & DNS", self.file_cards())
        self.assertNotIn("Network & DNS", self.file_groups())

    def test_the_navidrome_card_can_be_edited_but_has_no_remove_button(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Navidrome").click()
        self.assertEqual(page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).count(), 1)
        self.assertEqual(page.locator(".hl-dlg button", has_text="Remove").count(), 0)
        page.keyboard.press("Escape")
        self.pencil(page, "Jellyfin").click()
        self.assertEqual(page.locator(".hl-dlg").get_by_role("button", name="Remove", exact=True).count(), 1, "other cards have it")

    def test_a_card_is_added_to_a_group_with_a_name_an_address_and_an_icon(self):
        page = self.open()
        self.edit(page)
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        self.dlg_in(page, "Name").fill("Wiki")
        self.dlg_in(page, "Address").fill("http://192.168.1.5:9")
        self.dlg_in(page, "Icon").fill("mdi-book")
        page.locator(".hl-dlg").get_by_role("button", name="Add the card", exact=True).click()
        self.wait_again(page, "Card added.")
        self.assertEqual(self.file_cards()["Files & Photos"], ["Immich", "Nextcloud", "Wiki"])
        with open(self.services, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("href: http://192.168.1.5:9", text)
        self.assertIn("icon: mdi-book", text)

    def test_adding_a_card_without_a_name_or_with_a_used_name_is_refused(self):
        page = self.open()
        self.edit(page)
        before = open(self.services, encoding="utf-8").read()
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        page.locator(".hl-dlg").get_by_role("button", name="Add the card", exact=True).click()
        self.assertIn("Type a name", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Name").fill("Jellyfin")
        page.locator(".hl-dlg").get_by_role("button", name="Add the card", exact=True).click()
        page.wait_for_function("() => document.querySelector('.hl-dlg .hl-err').textContent.indexOf('already') >= 0")
        self.assertEqual(open(self.services, encoding="utf-8").read(), before)

    def test_cards_from_the_homelab_list_go_to_the_chosen_group(self):
        page = self.open()
        self.edit(page)
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        page.locator(".hl-dlg").get_by_role("button", name="From HomeLab's list", exact=True).click()
        page.locator('.hl-dlg input[aria-label="This Month"]').check()
        page.locator('.hl-dlg select[aria-label="Put them in"]').select_option("Files & Photos")
        page.locator(".hl-dlg").get_by_role("button", name="Add the ticked cards", exact=True).click()
        self.wait_again(page, "Cards added.")
        self.assertEqual(self.file_cards()["Files & Photos"], ["Immich", "Nextcloud", "This Month"])

    def test_cards_from_the_homelab_list_go_to_their_usual_group_unless_another_is_chosen(self):
        page = self.open()
        self.edit(page)
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        page.locator(".hl-dlg").get_by_role("button", name="From HomeLab's list", exact=True).click()
        page.locator(".hl-dlg").get_by_role("button", name="Add the ticked cards", exact=True).click()
        self.assertIn("Tick at least one", page.locator(".hl-dlg .hl-err").inner_text())
        page.locator('.hl-dlg input[aria-label="This Month"]').check()
        page.locator(".hl-dlg").get_by_role("button", name="Add the ticked cards", exact=True).click()
        self.wait_again(page, "Cards added.")
        self.assertEqual(self.file_cards()["Calendar"], ["This Month"])

    def test_a_card_that_is_already_on_the_dashboard_is_greyed_out_in_the_homelab_list(self):
        page = self.open()
        self.edit(page)
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        page.locator(".hl-dlg").get_by_role("button", name="From HomeLab's list", exact=True).click()
        self.assertFalse(page.locator('.hl-dlg input[aria-label="This Month"]').is_disabled())
        page.keyboard.press("Escape")
        self.assertEqual(page.locator(".hl-dlg").count(), 0)

    def test_the_pencil_and_add_card_ask_for_save_or_cancel_first_when_cards_were_moved(self):
        page = self.open()
        self.edit(page)
        self.drag(page, "#tailscale-card", "#adguard-card")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.pencil(page, "Immich").click()
        self.assertEqual(page.locator(".hl-dlg").count(), 0)
        self.assertIn("Press Save or Cancel first", page.locator("#hl-editbar .hl-edit-msg").inner_text())
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        self.assertEqual(page.locator(".hl-dlg").count(), 0)

    def test_the_card_window_closes_with_escape_and_a_click_outside_and_keeps_focus_inside(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Immich").click()
        self.assertTrue(page.evaluate("document.querySelector('.hl-dlg').contains(document.activeElement)"))
        for _ in range(12):
            page.keyboard.press("Tab")
            self.assertTrue(page.evaluate("document.querySelector('.hl-dlg').contains(document.activeElement)"))
        page.keyboard.press("Escape")
        self.assertEqual(page.locator(".hl-dlg").count(), 0)
        self.pencil(page, "Immich").click()
        page.mouse.click(5, 5)
        self.assertEqual(page.locator(".hl-dlg").count(), 0)
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-editing')"))
        self.assertTrue(page.evaluate("document.activeElement === document.querySelector('li.service[data-name=\"Immich\"] > .hl-cedit')"), "focus goes back to the pencil that opened the window")
        self.pencil(page, "Immich").click()
        box = page.locator(".hl-dlg input[aria-label=\"Name\"]").bounding_box()
        page.mouse.move(box["x"] + 20, box["y"] + 10)
        page.mouse.down()
        page.mouse.move(5, 5, steps=6)
        page.mouse.up()
        self.assertEqual(page.locator(".hl-dlg").count(), 1, "selecting text and letting go outside the window does not close it")

    def test_the_bridge_only_passes_card_actions_from_its_list_and_only_the_fields_of_the_dialogs(self):
        page = self.open()
        self.edit(page)
        got = page.evaluate("""() => new Promise(resolve => {
            const f = document.getElementById('hl-edit-bridge');
            const o = new URL(f.src).origin;
            window.addEventListener('message', e => { if (e.data && e.data.type === 'edit-reply') resolve(e.data); });
            f.contentWindow.postMessage({ hle: 1, id: 901, op: 'card', card: { op: 'explode', group: 'Network & DNS', name: 'Tailscale', to: 'Files & Photos' } }, o);
        })""")
        self.assertFalse(got["ok"])
        self.assertEqual(self.file_cards()["Network & DNS"], ["Tailscale", "AdGuard Home"])

    def test_a_saved_size_stays_with_a_renamed_card(self):
        page = self.open()
        self.edit(page)
        z = page.locator("#tailscale-card > .hl-rz-e").bounding_box()
        page.mouse.move(z["x"] + 3, z["y"] + z["height"] / 2)
        page.mouse.down()
        page.mouse.move(z["x"] + 123, z["y"] + z["height"] / 2, steps=8)
        page.mouse.up()
        self.btn(page, "Save").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing')", timeout=20000)
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-editing", timeout=15000)
        self.pencil(page, "Tailscale").click()
        self.dlg_in(page, "Name").fill("VPN")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        with open(os.path.join(os.path.dirname(self.services), "custom.css"), encoding="utf-8") as f:
            self.assertIn("tailscale-card", f.read())


    # Links of the Links tab: a pencil on every link, Add link and Edit group on every group of links, and Add group in the bar.
    def lpencil(self, page, name):
        return page.locator('li.bookmark:has(.bookmark-name:text-is("%s")) > .hl-bedit' % name)

    def file_links(self):
        with open(self.bookmarks, encoding="utf-8") as f:
            text = f.read()
        out, cur = {}, None
        for line in text.split("\n"):
            if line.startswith("- "):
                cur = line[2:].rstrip(":")
                out[cur] = []
            elif line.startswith("    - ") and cur:
                out[cur].append(line[6:].rstrip(":"))
        return out

    def dlg_button(self, page, name):
        return page.locator(".hl-dlg").get_by_role("button", name=name, exact=True)

    def test_every_link_has_a_pencil_and_every_group_of_links_has_add_link_and_edit_group_and_none_shows_outside_edit_mode(self):
        page = self.open(1200, "links.html")
        self.assertEqual(page.locator(".hl-bedit, .hl-ladd, .hl-gedit").count(), 0)
        self.assertEqual(page.locator("#hl-editbar button", has_text="Add group").count(), 1)
        self.assertFalse(page.locator("#hl-editbar").is_visible())
        self.edit(page)
        self.assertEqual(page.locator("li.bookmark > .hl-bedit").evaluate_all("els => els.map(e => e.getAttribute('data-link'))"), ["YouTube", "Twitch", "GitHub"])
        self.assertEqual(page.locator(".bookmark-group > .hl-ladd").count(), 2)
        self.assertEqual(page.locator(".bookmark-group > .hl-gedit").count(), 2)
        self.assertTrue(self.btn(page, "Add group").is_visible())
        # Each one is inside the page, reachable, and the pointer in its middle lands on it and not on the link underneath.
        for sel in ("li.bookmark > .hl-bedit", ".bookmark-group > .hl-ladd", ".bookmark-group > .hl-gedit"):
            for i in range(page.locator(sel).count()):
                page.locator(sel).nth(i).scroll_into_view_if_needed()
                box = page.locator(sel).nth(i).bounding_box()
                self.assertGreater(box["x"], 0)
                self.assertLess(box["x"] + box["width"], 1200, sel)
                hit = page.evaluate("([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.closest('button') ? e.closest('button').className : ''; }", [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2])
                self.assertIn(sel.split(".")[-1], hit, sel)
        # A group of links clips what is outside it (as Homepage's own class does), so its two buttons are inside it, on the line of its name, and do not touch each other or the name.
        for i in range(2):
            g = page.locator(".bookmark-group").nth(i)
            gb, ab, eb, nb = g.bounding_box(), g.locator(".hl-ladd").bounding_box(), g.locator(".hl-gedit").bounding_box(), g.locator(".bookmark-group-name").bounding_box()
            for b in (ab, eb):
                self.assertTrue(gb["x"] <= b["x"] and b["x"] + b["width"] <= gb["x"] + gb["width"] and gb["y"] <= b["y"] and b["y"] + b["height"] <= gb["y"] + gb["height"], (gb, b))
                self.assertLessEqual(nb["x"] + nb["width"], b["x"], "not over the name")
            self.assertLessEqual(eb["x"] + eb["width"], ab["x"], "the two buttons do not touch")
        # The pencil sits inside its link and clear of the text.
        li, pen = page.locator("li.bookmark").first.bounding_box(), page.locator("li.bookmark > .hl-bedit").first.bounding_box()
        name = page.locator("li.bookmark .bookmark-name").first.bounding_box()
        link = page.locator("li.bookmark > a").first.bounding_box()
        self.assertLess(abs((pen["y"] + pen["height"] / 2) - (link["y"] + link["height"] / 2)), 1.5, "the pencil is level with the middle of the link, not of the space below it")
        self.assertTrue(li["x"] <= pen["x"] and pen["x"] + pen["width"] <= li["x"] + li["width"] and li["y"] <= pen["y"] and pen["y"] + pen["height"] <= li["y"] + li["height"], (li, pen))
        self.assertLessEqual(name["x"] + name["width"], pen["x"] + 1)
        self.assertEqual(self.errors, [])

    def test_the_buttons_of_a_group_of_links_stay_clear_of_its_name_and_get_shorter_when_the_group_is_narrow(self):
        seen = set()
        for width in (1000, 1100, 1200):  # Edit mode starts at 1000 pixels (edit-mode-71); it was 701, 760 and 900
            page = self.open(width, "links.html")
            if width == 1000:
                # The narrow windows that made the groups narrow have no Edit mode any more, so here the groups themselves are made as narrow as they were at 701 pixels (327 pixels).
                page.add_style_tag(content=".bookmark-group { flex: 0 0 327px !important; width: 327px !important; max-width: 327px !important; }")
            self.edit(page)
            got = page.evaluate("""() => [...document.querySelectorAll('.bookmark-group')].map(g => {
                g.scrollIntoView({ block: 'center' });
                const r = document.createRange(); r.selectNodeContents(g.querySelector('.bookmark-group-name'));
                const n = r.getBoundingClientRect(), a = g.querySelector('.hl-ladd').getBoundingClientRect(), e = g.querySelector('.hl-gedit').getBoundingClientRect(), b = g.getBoundingClientRect();
                return { name: n.right, aLeft: a.left, aRight: a.right, eLeft: e.left, eRight: e.right, right: b.right, add: g.querySelector('.hl-ladd').textContent, edit: g.querySelector('.hl-gedit').textContent,
                         hit: [a, e].map(x => { const el = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return el && el.className; }) };
            })""")
            for g in got:
                seen.add(g["add"])
                self.assertGreaterEqual(g["eLeft"], g["name"] + 36, "at %d px: %s" % (width, g))
                self.assertGreaterEqual(g["aLeft"], g["eRight"], "the two buttons do not touch at %d px" % width)
                self.assertLessEqual(g["aRight"], g["right"])
                self.assertIn("hl-gedit", g["hit"][1])
                self.assertIn("hl-ladd", g["hit"][0])
        self.assertIn("+ Add link", seen, "the full words show when there is room")
        self.assertTrue(seen - {"+ Add link"}, "and shorter ones when there is not")

    def test_in_a_group_of_links_260_pixels_wide_the_buttons_go_under_the_name_and_cover_nothing(self):
        page = self.open(1000, "links.html")
        page.add_style_tag(content=".bookmark-group { flex: 0 0 260px !important; width: 260px !important; max-width: 260px !important; }")
        # As on the live Links tab (run 29, round 1): a name with the number of links after it, which together do not fit left of the handle while the name alone does (the live font is larger than this page's, so the size is set here).
        page.evaluate("() => document.querySelector('.bookmark-group-name').style.setProperty('font-size', '1.4rem', 'important')")
        self.edit(page)
        got = page.evaluate("""() => [...document.querySelectorAll('.bookmark-group')].map(g => {
            g.scrollIntoView({ block: 'center' });
            const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
            const h = g.querySelector('.bookmark-group-name'), rg = document.createRange(); rg.selectNodeContents(h);
            // The name as it shows: the box of the name when it is cut with dots (the text inside runs on, hidden), else the text itself.
            const n = h.classList.contains('hl-trim') ? h.getBoundingClientRect() : rg.getBoundingClientRect(), a = g.querySelector('.hl-ladd'), e = g.querySelector('.hl-gedit'), gp = g.querySelector('.hl-ggrip'), l = g.querySelector('li.bookmark');
            const at = x => { const r = x.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === x || x.contains(t)); };
            return { text: h.textContent, count: h.getAttribute('data-count'), badge: getComputedStyle(h, '::after').display, name: [n.left, n.top, n.right, n.bottom], add: R(a), edit: R(e), grip: R(gp), link: l ? R(l) : null, group: R(g), wrap: g.classList.contains('hl-lwrap'), trim: h.classList.contains('hl-trim'),
                     addHit: at(a), editHit: at(e), nameHit: (t => !!t && h.contains(t))(document.elementFromPoint(n.left + 4, (n.top + n.bottom) / 2)) };
        })""")
        def over(a, b):
            return min(a[2], b[2]) - max(a[0], b[0]) > 0.5 and min(a[3], b[3]) - max(a[1], b[1]) > 0.5
        self.assertTrue(got)
        for g in got:
            self.assertTrue(g["wrap"], g)
            self.assertFalse(g["trim"], "on its own line the short name shows in full: %s" % g)
            self.assertLess(g["name"][2], g["grip"][0], "the name ends before the handle: %s" % g)
            for k in ("add", "edit"):
                self.assertFalse(over(g[k], g["name"]), "%s covers the name: %s" % (k, g))
                self.assertFalse(over(g[k], g["grip"]), "%s covers the handle: %s" % (k, g))
                if g["link"]:
                    self.assertFalse(over(g[k], g["link"]), "%s covers the first link: %s" % (k, g))
                self.assertTrue(g["group"][0] <= g[k][0] and g[k][2] <= g["group"][2], "%s inside the group: %s" % (k, g))
            self.assertFalse(over(g["add"], g["edit"]))
            self.assertTrue(g["addHit"] and g["editHit"] and g["nameHit"], g)
        # The number after the long name is left out (the name fits only without it); the short name keeps its number.
        self.assertEqual([(g["text"], g["badge"]) for g in got], [("Entertainment", "none"), ("Productivity", "none" if got[1]["count"] is None else "inline")], got)
        self.assertEqual(self.errors, [])

    def test_a_long_group_name_is_cut_with_dots_before_the_buttons_and_a_short_one_is_left_alone(self):
        long = "Online Shopping and Price Tracking Sites"
        with open(self.bookmarks, encoding="utf-8") as f:
            text = f.read()
        with open(self.bookmarks, "w", encoding="utf-8") as f:
            f.write(text.replace("- Entertainment:", "- %s:" % long))
        for width, trimmed in ((1000, True), (1200, False)):  # the narrowest window with Edit mode (edit-mode-71); it was 701
            page = self.open(width, "links.html")
            page.evaluate("n => { document.querySelector('.bookmark-group-name').textContent = n; }", long)
            self.edit(page)
            got = page.evaluate("""() => [...document.querySelectorAll('.bookmark-group')].map(g => {
                g.scrollIntoView({ block: 'center' });
                const h = g.querySelector('.bookmark-group-name'), n = h.getBoundingClientRect(), e = g.querySelector('.hl-gedit').getBoundingClientRect();
                return { name: h.textContent, right: n.right, height: n.height, e: e.left, trim: h.classList.contains('hl-trim'), title: h.title, cut: h.scrollWidth > h.clientWidth };
            })""")
            self.assertLessEqual(got[0]["right"], got[0]["e"], "at %d px: %s" % (width, got[0]))
            self.assertEqual(got[0]["trim"], trimmed, got[0])
            if trimmed:
                self.assertEqual(got[0]["title"], long, "the full name is the tooltip")
                self.assertTrue(got[0]["cut"])
                self.assertLess(got[0]["height"], 40, "one line, not wrapped")
            self.assertFalse(got[1]["trim"], "the short name of the other group is left alone")

    def test_add_group_is_hidden_when_the_page_has_no_groups_of_links_and_is_not_the_links_tab(self):
        page = self.open()
        self.edit(page)
        self.assertEqual(page.locator("#hl-editbar button", has_text="Add group").count(), 1)
        self.assertFalse(self.btn(page, "Add group").is_visible())
        page.evaluate("document.getElementById('Home-tab').textContent = 'Links'")
        page.wait_for_function("() => { const b = [...document.querySelectorAll('#hl-editbar button')].find(x => x.textContent === 'Add group'); return b && !b.hidden; }")
        self.assertTrue(self.btn(page, "Add group").is_visible(), "on the Links tab a first group can be made even when it has none")

    def test_a_click_on_a_link_does_not_leave_the_page_in_edit_mode(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        before = page.url
        page.locator("li.bookmark > a").first.click()
        page.wait_for_timeout(300)
        self.assertEqual(page.url, before)

    def test_a_link_is_changed_in_all_five_fields_and_the_other_lines_of_it_are_kept(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        self.lpencil(page, "YouTube").click()
        self.assertEqual(self.dlg_in(page, "Name").input_value(), "YouTube")
        self.assertEqual(self.dlg_in(page, "Address").input_value(), "https://youtube.com/")
        self.assertEqual(self.dlg_in(page, "Short label").input_value(), "YT")
        self.assertEqual(self.dlg_in(page, "Icon").input_value(), "si-youtube-#ff0000")
        self.dlg_in(page, "Name").fill("Videos")
        self.dlg_in(page, "Address").fill("https://video.example/")
        self.dlg_in(page, "Short label").fill("VID")
        self.dlg_in(page, "Icon").fill("mdi-video")
        self.dlg_in(page, "Description").fill("Watch")
        self.dlg_button(page, "Save").click()
        self.wait_again(page, "Link saved.")
        self.assertEqual(self.file_links()["Entertainment"], ["Videos", "Twitch"])
        with open(self.bookmarks, encoding="utf-8") as f:
            text = f.read()
        for want in ("abbr: VID", "href: https://video.example/", "icon: mdi-video", "description: Watch", "color: red"):
            self.assertIn(want, text)
        self.assertEqual(self.errors, [])

    def test_a_link_without_a_name_or_an_address_or_with_a_used_name_or_a_long_label_is_refused_and_nothing_is_written(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        before = open(self.bookmarks, encoding="utf-8").read()
        self.lpencil(page, "Twitch").click()
        self.dlg_in(page, "Name").fill("")
        self.dlg_button(page, "Save").click()
        self.assertIn("Type a name", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Name").fill("Twitch")
        self.dlg_in(page, "Address").fill("")
        self.dlg_button(page, "Save").click()
        self.assertIn("Type the address", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Address").fill("https://twitch.tv/")
        self.dlg_in(page, "Name").fill("GitHub")
        self.dlg_button(page, "Save").click()
        page.wait_for_function("() => document.querySelector('.hl-dlg .hl-err').textContent.indexOf('already a link') >= 0")
        self.dlg_in(page, "Name").fill("Twitch")
        self.dlg_in(page, "Short label").fill("SEVENAB")
        self.dlg_button(page, "Save").click()
        self.assertIn("up to 6 letters or digits", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Short label").fill("TW")
        self.assertEqual(self.dlg_in(page, "Description").get_attribute("maxlength"), "120")
        self.assertEqual(open(self.bookmarks, encoding="utf-8").read(), before)
        self.assertEqual(page.locator(".hl-dlg button:disabled").count(), 0, "the window works again after a refusal")

    def test_removing_a_link_asks_again_and_the_last_link_of_a_group_takes_the_group_away(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        self.lpencil(page, "Twitch").click()
        self.dlg_button(page, "Remove").click()
        self.assertNotIn("last link", page.locator(".hl-confirm").inner_text())
        self.dlg_button(page, "Keep it").click()
        self.assertEqual(self.file_links()["Entertainment"], ["YouTube", "Twitch"])
        self.dlg_button(page, "Remove").click()
        self.dlg_button(page, "Remove it").click()
        self.wait_again(page, "Link removed.")
        self.assertEqual(self.file_links()["Entertainment"], ["YouTube"])
        self.lpencil(page, "GitHub").click()
        self.dlg_button(page, "Remove").click()
        self.assertIn("last link in the group", page.locator(".hl-confirm").inner_text())
        self.dlg_button(page, "Remove it").click()
        self.wait_again(page, "Link removed.")
        self.assertNotIn("Productivity", self.file_links())

    def test_a_link_is_added_to_a_group(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        page.locator('.bookmark-group:has(.bookmark-name:text-is("GitHub")) > .hl-ladd').click()
        self.assertEqual(page.locator(".hl-dlg h2, .hl-dlg .hl-dlg-t").first.inner_text(), "Add a link to Productivity")
        self.dlg_button(page, "Add the link").click()
        self.assertIn("Type a name", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Name").fill("Gmail")
        self.dlg_button(page, "Add the link").click()
        self.assertIn("Type the address", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Address").fill("https://mail.example/")
        self.dlg_in(page, "Description").fill("Mail")
        self.dlg_button(page, "Add the link").click()
        self.wait_again(page, "Link added.")
        self.assertEqual(self.file_links()["Productivity"], ["GitHub", "Gmail"])
        with open(self.bookmarks, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("abbr: GM", text, "the short label comes from the name when it is left empty")
        self.assertIn("description: Mail", text)

    def test_a_group_of_links_is_renamed_and_the_rename_of_an_existing_name_is_refused(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        page.locator('.bookmark-group:has(.bookmark-name:text-is("GitHub")) > .hl-gedit').click()
        self.assertEqual(self.dlg_in(page, "Group name").input_value(), "Productivity")
        self.dlg_in(page, "Group name").fill("")
        self.dlg_button(page, "Save").click()
        self.assertIn("Type a name", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Group name").fill("Entertainment")
        self.dlg_button(page, "Save").click()
        page.wait_for_function("() => document.querySelector('.hl-dlg .hl-err').textContent.indexOf('already a group') >= 0")
        self.dlg_in(page, "Group name").fill("Work")
        self.dlg_button(page, "Save").click()
        self.wait_again(page, "Group renamed.")
        self.assertEqual(list(self.file_links()), ["Entertainment", "Work"])
        self.assertEqual(self.file_links()["Work"], ["GitHub"])

    def test_a_group_of_links_is_removed_with_its_links_after_asking_and_says_how_many(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        page.locator('.bookmark-group:has(.bookmark-name:text-is("YouTube")) > .hl-gedit').click()
        self.dlg_button(page, "Remove the group").click()
        self.assertIn("2 links", page.locator(".hl-confirm").inner_text())
        self.dlg_button(page, "Keep it").click()
        self.assertEqual(list(self.file_links()), ["Entertainment", "Productivity"])
        self.dlg_button(page, "Remove the group").first.click()
        page.locator(".hl-confirm").get_by_role("button", name="Remove the group", exact=True).click()
        self.wait_again(page, "Group removed.")
        self.assertEqual(list(self.file_links()), ["Productivity"])

    def test_a_group_of_links_is_added_with_its_first_link_and_a_used_name_is_refused(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        self.btn(page, "Add group").click()
        self.dlg_button(page, "Add the group").click()
        self.assertIn("Type a name for the group", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Group name").fill("Productivity")
        self.dlg_in(page, "Name").fill("Docs")
        self.dlg_in(page, "Address").fill("https://docs.example/")
        self.dlg_button(page, "Add the group").click()
        self.assertIn("already a group", page.locator(".hl-dlg .hl-err").inner_text())
        self.dlg_in(page, "Group name").fill("Reading")
        self.dlg_button(page, "Add the group").click()
        self.wait_again(page, "Group added.")
        self.assertEqual(self.file_links()["Reading"], ["Docs"])

    def test_the_link_buttons_ask_for_save_or_cancel_first_when_cards_were_moved(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        self.drag(page, "#tailscale-card > .hl-cgrip", "#immich-card")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        for click in (lambda: self.lpencil(page, "YouTube").click(), lambda: page.locator(".bookmark-group > .hl-ladd").first.click(),
                      lambda: page.locator(".bookmark-group > .hl-gedit").first.click(), lambda: self.btn(page, "Add group").click()):
            click()
            self.assertEqual(page.locator(".hl-dlg").count(), 0)
            self.assertIn("not saved yet", page.locator("#hl-editbar .hl-edit-msg").inner_text())

    def test_the_bridge_only_passes_link_actions_from_its_list(self):
        page = self.open(1200, "links.html")
        self.edit(page)
        before = open(self.bookmarks, encoding="utf-8").read()
        for link in ({"op": "move", "group": "Entertainment", "name": "YouTube", "to": "Productivity"}, {"op": "save", "version": "x", "groups": []}):
            got = page.evaluate("""l => new Promise(resolve => {
                const f = document.getElementById('hl-edit-bridge');
                const o = new URL(f.src).origin;
                window.addEventListener('message', e => { if (e.data && e.data.type === 'edit-reply') resolve(e.data); });
                f.contentWindow.postMessage({ hle: 1, id: 902, op: 'link', link: l }, o);
            })""", link)
            self.assertFalse(got["ok"])
        self.assertEqual(open(self.bookmarks, encoding="utf-8").read(), before)


    # Moving links and groups of links: dragged on the page, kept with Save as one change of the panel.
    def lrow(self, name):
        return 'li.bookmark:has(.bookmark-name:text-is("%s")) > a' % name

    def lgrip(self, group):
        return '.bookmark-group:has(.bookmark-group-name:text-is("%s")) > .hl-ggrip' % group

    def edit_links(self, page):
        self.edit(page)
        page.evaluate("document.querySelector('.bookmark-group').scrollIntoView({ block: 'center' })")

    def save_and_wait(self, page):
        self.btn(page, "Save").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing')", timeout=20000)

    def test_a_link_dragged_below_another_in_its_group_is_saved_in_that_order_and_keeps_its_other_lines(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.drag(page, self.lrow("YouTube"), self.lrow("Twitch"), dy=10)
        self.assertEqual(page.locator('.bookmark-group:first-of-type li.bookmark .bookmark-name').all_inner_texts(), ["Twitch", "YouTube"])
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.file_links()["Entertainment"], ["YouTube", "Twitch"], "nothing is written before Save")
        self.save_and_wait(page)
        self.assertEqual(self.file_links()["Entertainment"], ["Twitch", "YouTube"])
        with open(self.bookmarks, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("color: red", text)
        self.assertIn("icon: si-youtube-#ff0000", text)
        self.assertEqual(self.errors, [])

    def test_a_link_dragged_into_another_group_is_saved_there_and_the_last_link_of_a_group_takes_the_group_away(self):
        with open(self.settings, "a", encoding="utf-8") as f:
            f.write("  Productivity:\n    tab: Links\n    icon: mdi-briefcase\n")
        page = self.open(1200, "links.html")
        self.edit_links(page)
        self.drag(page, self.lrow("GitHub"), self.lrow("Twitch"))
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.save_and_wait(page)
        self.assertEqual(self.file_links(), {"Entertainment": ["YouTube", "GitHub", "Twitch"]})
        self.assertNotIn("Productivity", self.file_groups(), "the group that has no links left is gone from the layout too")
        self.assertEqual(self.errors, [])

    def test_a_group_of_links_dragged_by_its_handle_is_saved_in_the_new_order_in_the_bookmarks_and_in_the_layout_the_page_follows(self):
        with open(self.settings, "a", encoding="utf-8") as f:
            f.write("  Entertainment:\n    tab: Links\n  Productivity:\n    tab: Links\n")
        page = self.open(1200, "links.html")
        self.edit_links(page)
        self.drag(page, self.lgrip("Productivity"), ".bookmark-group:first-of-type .bookmark-group-name")
        self.assertEqual(page.locator(".bookmark-group .bookmark-group-name").all_inner_texts(), ["Productivity", "Entertainment"])
        self.save_and_wait(page)
        self.assertEqual(list(self.file_links()), ["Productivity", "Entertainment"])
        self.assertEqual(self.file_links()["Entertainment"], ["YouTube", "Twitch"])
        groups = self.file_groups()
        self.assertEqual(groups[-2:], ["Productivity", "Entertainment"], "the page follows the layout, so the order is there too")
        self.assertEqual(groups[:-2], [g for g in groups if g not in ("Productivity", "Entertainment")], "the other groups kept their places")

    def test_the_grab_cursor_shows_over_the_whole_link_but_the_pencil_keeps_the_pointer(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        cur = lambda sel: page.locator(sel).first.evaluate("e => getComputedStyle(e).cursor")
        for sel in ("li.bookmark", "li.bookmark > a", "li.bookmark .bookmark-icon", "li.bookmark .bookmark-name", "li.bookmark .bookmark-description"):
            self.assertEqual(cur(sel), "grab", sel)
        self.assertEqual(cur("li.bookmark > .hl-bedit"), "pointer")

    # The Look drawer (Stage 3c-1)
    def css_file(self):
        with open(os.path.join(os.path.dirname(self.services), "custom.css"), encoding="utf-8") as f:
            return f.read()

    def look_open(self, page):
        self.edit(page)
        self.btn(page, "Look").click()
        page.wait_for_selector("#hl-look .hl-theme", timeout=15000)

    def test_the_look_button_opens_a_drawer_with_the_ten_themes_and_no_changes(self):
        page = self.open()
        look = page.locator("#hl-editbtn button", has_text="Look")
        self.assertEqual(look.count(), 1)
        self.assertFalse(look.is_visible(), "only in Edit mode")
        self.look_open(page)
        self.assertEqual(page.locator("#hl-look .hl-themes").first.locator(".hl-theme").count(), 10)
        colours = page.evaluate("""() => [...document.querySelectorAll('#hl-look .hl-themes:first-of-type .hl-theme')].map(t => {
            const on = getComputedStyle(t.querySelector('.hl-shot-tabs span.on')).backgroundColor, card = getComputedStyle(t.querySelector('.hl-shot-cards i')).backgroundImage;
            return on + "|" + card; })""")
        self.assertNotIn("rgba(0, 0, 0, 0)|none", " ".join(colours), "every small preview shows its colors")
        self.assertGreater(len(set(colours)), 6, "the previews differ from each other")
        self.assertLessEqual(page.locator('#hl-look .hl-theme[aria-pressed="true"]').count(), 1)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.btn(page, "Look").click()
        self.assertEqual(page.locator("#hl-look").count(), 0)

    def test_choosing_a_theme_shows_it_on_the_page_and_cancel_puts_everything_back(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        other = page.locator("#hl-look .hl-theme").nth(1)
        want = other.get_attribute("data-theme")
        other.click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.assertEqual(page.locator("#hl-look .hl-theme[data-theme='%s']" % want).first.get_attribute("aria-pressed"), "true")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.css_file(), before, "nothing is written before Save")
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing') && !document.getElementById('hl-live-look')", timeout=15000)
        self.assertEqual(page.locator("#hl-live-look").count(), 0)
        self.assertEqual(self.css_file(), before)

    def test_saving_a_chosen_theme_writes_it_once_and_it_stays_after_the_reload(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        want = page.locator("#hl-look .hl-theme").nth(1).get_attribute("data-theme")
        page.locator("#hl-look .hl-theme[data-theme='%s']" % want).first.click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.save_and_wait(page)
        self.assertNotEqual(self.css_file(), before)
        page.wait_for_function("() => document.readyState === 'complete'")
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-editing", timeout=15000)
        self.btn(page, "Look").click()
        page.wait_for_selector("#hl-look .hl-theme", timeout=15000)
        self.assertEqual(page.locator("#hl-look .hl-theme[data-theme='%s']" % want).first.get_attribute("aria-pressed"), "true")
        self.assertFalse(self.btn(page, "Save").is_enabled(), "the saved theme is not a change")

    def reopen_look(self, page):
        page.wait_for_function("() => document.readyState === 'complete'")
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-editing", timeout=15000)
        self.btn(page, "Look").click()
        page.wait_for_selector("#hl-look .hl-theme", timeout=15000)

    def hp_file(self, name):
        path = os.path.join(os.path.dirname(self.services), name)
        if not os.path.exists(path):
            return None
        with open(path, encoding="utf-8") as f:
            return f.read()

    def test_the_background_picture_follows_the_theme_only_while_its_box_is_ticked(self):
        page = self.open()
        self.look_open(page)
        box = page.locator("#hl-look input[aria-label='Also change the background picture']")
        self.assertTrue(box.is_checked())
        page.locator("#hl-look .hl-theme").nth(2).click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.assertNotIn("background:", self.hp_file("settings.yaml"), "nothing is written before Save")
        self.save_and_wait(page)
        self.assertRegex(self.hp_file("settings.yaml"), r"background:\s+image: '?https?://[^\n]+theme-pictures/")
        self.reset()
        page = self.open()
        self.look_open(page)
        page.locator("#hl-look input[aria-label='Also change the background picture']").uncheck()
        page.locator("#hl-look .hl-theme").nth(2).click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.save_and_wait(page)
        self.assertNotIn("background:", self.hp_file("settings.yaml"), "the picture stayed as it was")

    def test_a_theme_of_your_own_can_be_made_renamed_and_deleted_from_the_drawer(self):
        page = self.open()
        self.look_open(page)
        self.assertEqual(page.locator("#hl-look h3", has_text="Your Themes").count(), 0)
        page.locator("#hl-look .hl-theme").nth(2).click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        page.get_by_role("button", name="Make a Theme from These Settings...").click()
        page.locator(".hl-dlg input[aria-label='Theme name']").fill("Movie Night")
        page.get_by_role("button", name="Save the Theme", exact=True).click()
        page.wait_for_selector("#hl-look .hl-mine", timeout=10000)
        self.assertEqual(page.locator("#hl-look .hl-mine .hl-theme b").all_inner_texts(), ["Movie Night"])
        self.assertIn("Movie Night", self.hp_file(".panel-themes.json"))
        self.assertTrue(self.btn(page, "Save").is_enabled(), "the colors are still a draft")
        page.locator("#hl-look .hl-mine").get_by_role("button", name="Rename").click()
        page.locator(".hl-dlg input[aria-label='Theme name']").fill("Late Show")
        page.get_by_role("button", name="Rename", exact=True).last.click()
        page.wait_for_function("() => document.querySelector('#hl-look .hl-mine .hl-theme b')?.textContent === 'Late Show'", timeout=10000)
        self.assertNotIn("Movie Night", self.hp_file(".panel-themes.json"))
        page.locator("#hl-look .hl-mine").get_by_role("button", name="Delete").click()
        page.get_by_role("button", name="Delete the Theme").click()
        page.wait_for_function("() => !document.querySelector('#hl-look .hl-mine')", timeout=10000)
        self.assertNotIn("Late Show", self.hp_file(".panel-themes.json"))

    def test_a_theme_name_that_is_taken_is_refused_and_the_message_says_so(self):
        page = self.open()
        self.look_open(page)
        page.locator("#hl-look .hl-theme").nth(2).click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        page.get_by_role("button", name="Make a Theme from These Settings...").click()
        page.locator(".hl-dlg input[aria-label='Theme name']").fill("Deep Teal")
        page.get_by_role("button", name="Save the Theme", exact=True).click()
        page.wait_for_function("() => /already a theme/i.test(document.querySelector('.hl-dlg .hl-err').textContent)", timeout=10000)
        self.assertEqual(page.locator(".hl-dlg input[aria-label='Theme name']").input_value(), "Deep Teal", "the window stays open with what was typed")
        self.assertEqual(page.locator("#hl-look .hl-mine").count(), 0)
        page.locator(".hl-dlg input[aria-label='Theme name']").fill("Quiet Night")
        page.get_by_role("button", name="Save the Theme", exact=True).click()
        page.wait_for_selector("#hl-look .hl-mine", timeout=10000)
        self.assertNotIn("already", page.locator("#hl-editbar .hl-edit-msg").inner_text(), "an old refusal does not stay in the bar")

    def test_day_and_night_is_a_draft_until_save_and_then_the_panel_keeps_it(self):
        page = self.open()
        self.look_open(page)
        box = page.locator("#hl-look input[aria-label='Switch themes by day and night']")
        self.assertFalse(box.is_checked())
        box.check()
        page.get_by_role("button", name="Fixed Times").click()
        page.locator("#hl-look input[aria-label='Day starts at']").fill("06:30")
        page.locator("#hl-look input[aria-label='Night starts at']").fill("20:15")
        page.wait_for_function("() => document.querySelector('#hl-look input[aria-label=\"Night starts at\"]').value === '20:15'")
        page.wait_for_timeout(600)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertNotIn('"enabled": true', self.hp_file(".panel-schedule.json") or "", "nothing is written before Save")
        self.save_and_wait(page)
        saved = json.loads(self.hp_file(".panel-schedule.json"))
        self.assertTrue(saved["enabled"])
        self.assertEqual((saved["mode"], saved["dayAt"], saved["nightAt"]), ("fixed", "06:30", "20:15"))
        self.reopen_look(page)
        self.assertTrue(page.locator("#hl-look input[aria-label='Switch themes by day and night']").is_checked())
        self.assertFalse(self.btn(page, "Save").is_enabled(), "what is saved is not a change")
        page.locator("#hl-look input[aria-label='Switch themes by day and night']").uncheck()
        page.wait_for_function("() => !document.querySelector('#hl-editbar button[class*=main]').disabled")
        self.save_and_wait(page)
        self.assertFalse(json.loads(self.hp_file(".panel-schedule.json"))["enabled"])

    def test_the_bridge_only_passes_look_actions_from_its_list_and_only_known_themes(self):
        page = self.open()
        self.edit(page)
        before = self.css_file()
        for msg in ({"op": "look-evil"}, {"op": "look-theme", "theme": "../../etc"}, {"op": "look-mine", "theme": "nothing"}, {"op": "look-sched", "on": True, "mode": "fixed", "dayAt": "7", "nightAt": "19:00", "day": "mocha", "night": "mocha"},
                    {"op": "look-make", "name": "x" * 40, "blurb": "", "parts": ["look"]}, {"op": "look-make", "name": "Ok", "blurb": "", "parts": ["nothing"]}):
            got = page.evaluate("""m => new Promise(resolve => {
                const f = document.getElementById('hl-edit-bridge');
                const o = new URL(f.src).origin;
                const t = setTimeout(() => resolve({ ok: 'silent' }), 3000);
                window.addEventListener('message', e => { if (e.data && e.data.type === 'edit-reply') { clearTimeout(t); resolve(e.data); } });
                f.contentWindow.postMessage(Object.assign({ hle: 1, id: 903 }, m), o);
            })""", msg)
            self.assertNotEqual(got["ok"], True, msg)
        self.assertEqual(self.css_file(), before)
        self.assertIsNone(self.hp_file(".panel-themes.json"))

    def test_a_theme_chosen_blocks_the_card_pencil_and_one_save_keeps_it_with_a_move_of_cards(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        page.locator("#hl-look .hl-theme").nth(2).click()
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.btn(page, "Look").click()
        self.pencil(page, "Tailscale").click()
        self.assertIn("not saved yet", page.locator("#hl-editbar .hl-edit-msg").inner_text())
        self.assertEqual(page.locator(".hl-dlg").count(), 0)
        self.drag(page, "#tailscale-card > .hl-cgrip", "#immich-card")
        self.save_and_wait(page)
        self.assertNotEqual(self.css_file(), before, "the theme was kept")
        with open(self.services, encoding="utf-8") as f:
            self.assertNotEqual(f.read(), SERVICES, "the move was kept")

    # The Colors and Shape sections of the drawer (Stage 3c-2a)
    def look_data(self):
        m = re.search(r"/\* data: (.*?) \*/", self.css_file())
        return json.loads(m.group(1)) if m else {}

    def look_section(self, page, name):
        page.locator("#hl-look .hl-looknav").get_by_role("button", name=name, exact=True).click()

    def slide(self, page, label, value):
        page.locator("#hl-look input[aria-label='%s']" % label).fill(str(value))
        page.wait_for_timeout(500)

    def test_the_drawer_has_colors_and_shape_sections_with_every_control_of_the_panel(self):
        page = self.open()
        self.look_open(page)
        self.assertEqual(page.locator("#hl-look .hl-looknav button").all_inner_texts(), ["Themes", "Colors", "Shape", "Background", "Card Colors", "Motion and Icons", "Quick Launch", "Names", "Logo", "Time Zone and City"])
        self.look_section(page, "Colors")
        for label in ("Main Color", "Glass Color", "Text Color", "Smaller Text Color"):
            self.assertEqual(page.locator("#hl-look input[aria-label='%s']" % label).count(), 1, label)
        for label in ("How Solid the Glass Is", "Shine on the Glass Edge", "Raised Glass Edge", "Glow Around Cards", "How Strong the Colors Are", "Card Depth"):
            self.assertEqual(page.locator("#hl-look input[type=range][aria-label='%s']" % label).count(), 1, label)
        for name in ("Tint On", "No Tint", "Tinted", "Transparent", "Dark", "Light", "Dashboard Default", "Apple", "Windows", "Monospace", "Rounded"):
            self.assertEqual(page.locator("#hl-look .hl-fld button", has_text=name).count(), 1, name)
        self.assertEqual(page.locator("#hl-look .hl-tabrow").count(), 2, "one row for each tab")
        self.assertIn("after Save", page.locator("#hl-look .hl-note").last.inner_text())
        self.look_section(page, "Shape")
        self.assertEqual(page.locator("#hl-look input[type=range]").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))"),
                         ["How Round the Corners Are", "Brightness of the Card Edge", "Space at the Left and Right", "Darkness Over the Picture"])
        self.assertEqual(page.locator("#hl-look button", has_text="Reset All Settings").count(), 1)

    def test_a_slider_previews_at_once_writes_nothing_and_cancel_puts_the_page_back(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        self.look_section(page, "Shape")
        self.slide(page, "How Round the Corners Are", 33)
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.assertIn("33", page.locator("#hl-live-look").inner_text())
        self.assertEqual(page.locator("#hl-look .hl-val").first.inner_text(), "33 px")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.css_file(), before, "nothing is written before Save")
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing') && !document.getElementById('hl-live-look')", timeout=15000)
        self.assertEqual(self.css_file(), before)

    def test_several_quick_changes_are_kept_by_one_save_as_the_last_values_and_stay_after_the_reload(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Shape")
        for v in (10, 20, 30):
            page.locator("#hl-look input[aria-label='How Round the Corners Are']").fill(str(v))
        page.locator("#hl-look input[aria-label='Space at the Left and Right']").fill("40")
        self.btn(page, "Save").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing')", timeout=20000)
        got = self.look_data()
        self.assertEqual((got["radius"], got["side"]), (30, 40), "Save keeps the last value of each slider, even when it is pressed at once")
        self.reopen_look(page)
        self.look_section(page, "Shape")
        self.assertEqual(page.locator("#hl-look input[aria-label='How Round the Corners Are']").input_value(), "30")
        self.assertFalse(self.btn(page, "Save").is_enabled(), "what is saved is not a change")

    def test_a_slider_put_back_to_its_saved_value_is_no_change_again(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Shape")
        saved = page.locator("#hl-look input[aria-label='How Round the Corners Are']").input_value()
        self.slide(page, "How Round the Corners Are", 3)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.slide(page, "How Round the Corners Are", saved)
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-eb-main').disabled", timeout=5000)

    def test_a_color_typed_or_picked_from_a_swatch_is_previewed_and_saved(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Colors")
        hexbox = page.locator("#hl-look input[aria-label='Main Color (hex code)']")
        hexbox.fill("#ff0000")
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.assertIn("--lk-accent: 255, 0, 0", page.locator("#hl-live-look").inner_text())
        page.locator("#hl-look .hl-fld", has=page.locator("input[aria-label='Text Color']")).locator(".hl-swatch").nth(5).click()
        page.wait_for_timeout(500)
        hexbox.fill("not a color")
        hexbox.blur()
        self.assertEqual(hexbox.input_value(), "#ff0000", "a wrong color goes back to the last good one")
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual((got["accent"], got["text"]), ("#ff0000", "#1a2233"))

    def test_turning_the_card_tint_off_hides_the_glass_style_and_turning_it_on_shows_it_again(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Colors")
        self.assertEqual(page.locator("#hl-look .hl-fld button", has_text="Transparent").count(), 1)
        page.locator("#hl-look .hl-fld button", has_text="No Tint").click()
        page.wait_for_function("() => !document.querySelector('#hl-look .hl-fld-l') || ![...document.querySelectorAll('#hl-look .hl-fld-l')].some(e => e.textContent === 'Glass Style')", timeout=5000)
        page.locator("#hl-look .hl-fld button", has_text="Tint On").click()
        page.wait_for_function("() => [...document.querySelectorAll('#hl-look .hl-fld-l')].some(e => e.textContent === 'Glass Style')", timeout=5000)
        page.locator("#hl-look .hl-fld button", has_text="Transparent").click()
        page.wait_for_function("() => [...document.querySelectorAll('#hl-look .hl-fld-l')].some(e => e.textContent === 'How Transparent')", timeout=5000)

    def test_the_text_style_the_light_look_and_a_tab_color_are_saved(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Colors")
        page.locator("#hl-look .hl-fld button", has_text="Monospace").click()
        page.locator("#hl-look .hl-fld button", has_text="Light").click()
        row = page.locator("#hl-look .hl-tabrow").nth(1)
        row.locator("input[type=color]").fill("#00ff00")
        page.wait_for_timeout(600)
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual((got["font"], got["tone"]), ("mono", "light"))
        self.assertEqual(list(got["tabs"].values()), ["#00ff00"])

    def test_reset_all_settings_asks_first_writes_at_once_and_the_sliders_work_after_it(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Shape")
        self.slide(page, "How Round the Corners Are", 33)
        self.save_and_wait(page)
        self.assertEqual(self.look_data()["radius"], 33)
        self.reopen_look(page)
        self.look_section(page, "Shape")
        page.locator("#hl-look button", has_text="Reset All Settings").click()
        page.locator(".hl-dlg-back").get_by_role("button", name="Cancel").click()
        self.assertEqual(self.look_data()["radius"], 33, "Cancel changes nothing")
        page.locator("#hl-look button", has_text="Reset All Settings").click()
        page.locator(".hl-dlg-back").get_by_role("button", name="Reset All Settings").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('back to the defaults')", timeout=10000)
        self.assertNotIn("radius", self.look_data())
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.slide(page, "How Round the Corners Are", 12)
        page.wait_for_selector("#hl-live-look", state="attached", timeout=10000)
        self.assertTrue(self.btn(page, "Save").is_enabled(), "a slider still previews and can be saved after a reset")

    def test_the_bridge_only_takes_known_settings_with_allowed_values(self):
        page = self.open()
        self.edit(page)
        before = self.css_file()
        bad = ({"foo": 1}, {"radius": 99}, {"radius": "5"}, {"accent": "red"}, {"accent": "#ff00"}, {"glassTint": "yes"}, {"tone": "blue"}, {"font": "comic"}, {"tabs": {"Nothing": "#ffffff"}}, {"tabs": {"Home": "white"}}, {"theme": "mocha"}, {"logo": 5})
        for values in bad:
            got = page.evaluate("""v => new Promise(resolve => {
                const f = document.getElementById('hl-edit-bridge');
                const o = new URL(f.src).origin;
                const t = setTimeout(() => resolve({ ok: 'silent' }), 3000);
                window.addEventListener('message', e => { if (e.data && e.data.type === 'edit-reply') { clearTimeout(t); resolve(e.data); } });
                f.contentWindow.postMessage({ hle: 1, id: 904, op: 'look-set', values: v }, o);
            })""", values)
            self.assertNotEqual(got["ok"], True, values)
        self.assertEqual(self.css_file(), before)

    def test_a_look_change_and_a_card_move_are_kept_by_one_save(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        self.look_section(page, "Shape")
        self.slide(page, "How Round the Corners Are", 25)
        self.btn(page, "Look").click()
        self.drag(page, "#tailscale-card > .hl-cgrip", "#immich-card")
        self.save_and_wait(page)
        self.assertNotEqual(self.css_file(), before)
        self.assertEqual(self.look_data()["radius"], 25)
        with open(self.services, encoding="utf-8") as f:
            self.assertNotEqual(f.read(), SERVICES)

    # The Background and Card Colors sections of the drawer (Stage 3c-2b)
    PIXEL = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")

    def bridge(self, page, op, **fields):
        return page.evaluate("""([op, fields]) => new Promise(resolve => {
            const f = document.getElementById('hl-edit-bridge');
            const o = new URL(f.src).origin;
            const t = setTimeout(() => resolve({ ok: 'silent' }), 4000);
            const on = e => { if (e.data && e.data.type === 'edit-reply' && e.data.id === 905) { clearTimeout(t); window.removeEventListener('message', on); resolve(e.data); } };
            window.addEventListener('message', on);
            f.contentWindow.postMessage(Object.assign({ hle: 1, id: 905, op }, fields), o);
        })""", [op, fields])

    def paint_list(self, page, title):
        sec = page.locator("#hl-look .hl-paint", has=page.locator("summary", has_text=title))
        if not sec.evaluate("e => e.open"):
            sec.locator("summary").click()
        return sec

    def wrap_filter(self, page):
        return page.locator("#inner_wrapper").evaluate("e => e.style.getPropertyValue('backdrop-filter')")

    def test_the_background_section_has_the_picture_the_address_and_four_sliders(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        self.assertEqual(page.locator("#hl-look input[type=range]").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))"),
                         ["Picture Blur", "Picture Brightness", "Picture Color", "How Much Picture Shows"])
        self.assertEqual(page.locator("#hl-look input[type=file]").count(), 1)
        self.assertEqual(page.locator("#hl-look input[aria-label='Picture address']").count(), 1)
        for name in ("Upload a Picture...", "Use This Address", "Restore Default Sliders"):
            self.assertEqual(page.locator("#hl-look button", has_text=name).count(), 1, name)
        self.assertEqual(page.locator("#hl-look input[type=file]").get_attribute("accept"), "image/jpeg,image/png,image/webp,image/gif,image/avif")

    def test_a_picture_slider_previews_at_once_writes_nothing_until_save_and_cancel_puts_it_back(self):
        page = self.open()
        self.look_open(page)
        before, settings = self.css_file(), self.hp_file("settings.yaml")
        self.look_section(page, "Background")
        self.slide(page, "Picture Brightness", 20)
        self.slide(page, "Picture Blur", 5)
        self.assertEqual(page.locator("#hl-look .hl-val").nth(1).inner_text(), "20%")
        self.assertEqual(page.locator("#hl-look .hl-val").first.inner_text(), "Huge")
        self.assertIn("brightness(0.2)", self.wrap_filter(page))
        self.assertIn("blur(", self.wrap_filter(page))
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual((self.css_file(), self.hp_file("settings.yaml")), (before, settings), "nothing is written before Save")
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing')", timeout=15000)
        self.assertEqual(self.hp_file("settings.yaml"), settings)

    def test_save_writes_the_picture_sliders_and_the_web_address_and_look_shows_them_again(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        self.slide(page, "Picture Brightness", 30)
        self.slide(page, "How Much Picture Shows", 55)
        page.locator("#hl-look input[aria-label='Picture address']").fill("https://example.test/wall.jpg")
        page.locator("#hl-look button", has_text="Use This Address").click()
        page.wait_for_function("() => document.querySelector('#hl-look .hl-pic').style.backgroundImage.includes('example.test')", timeout=10000)
        self.save_and_wait(page)
        text = self.hp_file("settings.yaml")
        self.assertIn("image: 'https://example.test/wall.jpg'", text)
        self.assertRegex(text, r"brightness: 30\b")
        self.assertRegex(text, r"opacity: 55\b")
        self.reopen_look(page)
        self.look_section(page, "Background")
        self.assertEqual(page.locator("#hl-look input[aria-label='Picture Brightness']").input_value(), "30")
        self.assertIn("example.test", page.locator("#hl-look .hl-pic").evaluate("e => e.style.backgroundImage"))
        self.assertFalse(self.btn(page, "Save").is_enabled())

    def test_a_web_address_that_is_not_http_is_refused_and_changes_nothing(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        page.locator("#hl-look input[aria-label='Picture address']").fill("javascript:alert(1)")
        page.locator("#hl-look button", has_text="Use This Address").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('http://')", timeout=10000)
        self.assertFalse(self.btn(page, "Save").is_enabled())

    def test_restore_default_sliders_sets_the_four_defaults_and_save_keeps_them(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        self.slide(page, "Picture Brightness", 5)
        page.locator("#hl-look button", has_text="Restore Default Sliders").click()
        page.wait_for_function("() => document.querySelector(\"#hl-look input[aria-label='Picture Brightness']\").value === '42'", timeout=10000)
        self.assertEqual([page.locator("#hl-look input[aria-label='%s']" % x).input_value() for x in ("Picture Color", "How Much Picture Shows")], ["60", "80"])
        self.assertEqual(page.locator("#hl-look .hl-val").first.inner_text(), "Medium")
        self.save_and_wait(page)
        text = self.hp_file("settings.yaml")
        self.assertRegex(text, r"brightness: 42\b")
        self.assertRegex(text, r"blur: md\b")

    def test_an_uploaded_picture_goes_through_the_panels_checks_and_is_written_at_once(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        page.locator("#hl-look input[type=file]").set_input_files({"name": "wall.png", "mimeType": "image/png", "buffer": self.PIXEL})
        page.wait_for_function("() => (window.sessionStorage.getItem('hl-edit-again') || '').length >= 0 && document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('picture is saved')", timeout=20000)
        images = os.path.join(os.path.dirname(self.services), "images")
        names = [n for n in os.listdir(images) if n.startswith("background-")]
        self.assertEqual(len(names), 1)
        with open(os.path.join(images, names[0]), "rb") as f:
            self.assertEqual(f.read(), self.PIXEL)
        self.assertIn("/images/" + names[0], self.hp_file("settings.yaml"))

    def test_an_upload_that_is_not_a_picture_or_is_too_big_is_refused_and_nothing_is_written(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        settings = self.hp_file("settings.yaml")
        page.locator("#hl-look input[type=file]").set_input_files({"name": "wall.png", "mimeType": "image/png", "buffer": b"this is plain text, not a picture"})
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('cannot be used as a picture')", timeout=15000)
        page.locator("#hl-look input[type=file]").set_input_files({"name": "big.png", "mimeType": "image/png", "buffer": b"\x89PNG" + b"0" * (14 * 1024 * 1024 + 10)})
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('larger than 14 MB')", timeout=15000)
        self.assertEqual(self.hp_file("settings.yaml"), settings)
        self.assertFalse(os.path.exists(os.path.join(os.path.dirname(self.services), "images")) and os.listdir(os.path.join(os.path.dirname(self.services), "images")))

    def test_an_upload_waits_for_unsaved_changes_to_be_saved_or_cancelled(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Background")
        self.slide(page, "Picture Brightness", 20)
        page.locator("#hl-look input[type=file]").set_input_files({"name": "wall.png", "mimeType": "image/png", "buffer": self.PIXEL})
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('Press Save or Cancel first')", timeout=10000)
        self.assertFalse(os.path.exists(os.path.join(os.path.dirname(self.services), "images")))
        reply = self.bridge(page, "bg-upload", file=None)
        self.assertNotEqual(reply["ok"], True)

    def test_the_bridge_only_takes_known_picture_and_color_settings_with_allowed_values(self):
        page = self.open()
        self.edit(page)
        before, settings = self.css_file(), self.hp_file("settings.yaml")
        bad = ({"background": {"blur": "huge"}}, {"background": {"brightness": 101}}, {"background": {"opacity": "5"}}, {"background": {"image": "x"}}, {"background": []},
               {"cards": {"nothing": "#ffffff"}}, {"cards": {"tailscale": "white"}}, {"cards": ["tailscale"]}, {"links": {"No Such Link": "#ffffff"}}, {"labels": {"Nothing": {"text": "#ffffff"}}},
               {"labels": {"Customize": {"text": "#ffffff"}}}, {"labels": {"Network & DNS": {"shadow": "#ffffff"}}}, {"labels": {"Network & DNS": {"text": "red"}}}, {"labels": {"Network & DNS": "#ffffff"}},
               {"paintAll": "red"}, {"paintAll": 5}, {"paintStyle": "wavy"}, {"labelIcon": "star"})
        for values in bad:
            self.assertNotEqual(self.bridge(page, "look-set", values=values)["ok"], True, values)
        for fields in ({"url": "javascript:alert(1)"}, {"url": "http://x y"}, {"url": "ftp://x.test/a.png"}, {"url": 5}):
            self.assertNotEqual(self.bridge(page, "bg-url", **fields)["ok"], True, fields)
        self.assertEqual((self.css_file(), self.hp_file("settings.yaml")), (before, settings))

    def test_one_color_for_everything_previews_saves_and_turns_off(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Card Colors")
        pick = page.locator("#hl-look input[aria-label='One color for everything']")
        self.assertEqual(page.locator("#hl-look .hl-colorrow .hl-badge").inner_text(), "Off")
        pick.fill("#00ff88")
        page.wait_for_function("() => document.querySelector('#hl-look .hl-colorrow .hl-badge').textContent === 'On'", timeout=5000)
        page.wait_for_function("() => (document.getElementById('hl-live-look') || {}).textContent && document.getElementById('hl-live-look').textContent.includes('0, 255, 136')", timeout=10000)
        self.assertEqual(self.paint_list(page, "Service Cards").locator(".hl-prow:not(.hl-bulk)").first.locator(".hl-badge").inner_text(), "All Color")
        self.save_and_wait(page)
        self.assertEqual(self.look_data()["paintAll"], "#00ff88")
        self.reopen_look(page)
        self.look_section(page, "Card Colors")
        page.locator("#hl-look button", has_text="Turn Off").click()
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        self.assertNotIn("paintAll", self.look_data())

    def test_turning_on_one_color_offers_to_clear_single_colors_and_cancel_keeps_them(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Card Colors")
        row = self.paint_list(page, "Service Cards").locator(".hl-prow:not(.hl-bulk)").first
        row.locator("input[type=color]").fill("#ff8800")
        page.wait_for_timeout(500)
        pick = page.locator("#hl-look input[aria-label='One color for everything']")
        pick.fill("#00ff88")
        page.locator(".hl-dlg-back").get_by_role("button", name="Cancel").click()
        self.assertEqual(self.paint_list(page, "Service Cards").locator(".hl-prow:not(.hl-bulk)").first.locator(".hl-badge").inner_text(), "Custom")
        pick.fill("#00ff77")
        page.wait_for_timeout(400)
        self.assertEqual(page.locator(".hl-dlg-back").count(), 0, "the question is asked once")
        page.locator("#hl-look button", has_text="Turn Off").click()
        pick.fill("#00ff88")
        page.locator(".hl-dlg-back").get_by_role("button", name="Clear Single Colors").click()
        page.wait_for_function("() => [...document.querySelectorAll('#hl-look .hl-paint')].length > 0", timeout=5000)
        self.assertEqual(self.paint_list(page, "Service Cards").locator(".hl-prow:not(.hl-bulk)").first.locator(".hl-badge").inner_text(), "All Color")
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual(got["paintAll"], "#00ff88")
        self.assertNotIn("cards", got)

    def test_a_single_card_color_can_be_set_reset_and_saved_and_the_style_changes(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Card Colors")
        row = self.paint_list(page, "Service Cards").locator(".hl-prow:not(.hl-bulk)").first
        self.assertEqual(row.locator(".hl-badge").inner_text(), "Default")
        self.assertTrue(row.locator("button", has_text="Reset").is_disabled())
        row.locator("input[type=color]").fill("#ff8800")
        page.wait_for_timeout(500)
        self.assertEqual(row.locator(".hl-badge").inner_text(), "Custom")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        row.locator("button", has_text="Reset").click()
        page.wait_for_timeout(500)
        self.assertEqual(row.locator(".hl-badge").inner_text(), "Default")
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-eb-main').disabled", timeout=5000)
        row.locator("input[type=color]").fill("#ff8800")
        page.locator("#hl-look .hl-fld button", has_text="Solid").click()
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual(list(got["cards"].values()), ["#ff8800"])
        self.assertEqual(got["paintStyle"], "solid")

    def test_one_color_for_a_whole_list_and_set_all_to_default_use_one_request_each(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Card Colors")
        sec = self.paint_list(page, "Service Cards")
        sec.locator(".hl-bulk input[type=color]").fill("#112233")
        sec.locator(".hl-bulk button", has_text="Apply").click()
        page.wait_for_timeout(600)
        badges = sec.locator(".hl-prow:not(.hl-bulk) .hl-badge").all_inner_texts()
        self.assertEqual(set(badges), {"Custom"})
        self.assertEqual(len(badges), 6)
        self.save_and_wait(page)
        self.assertEqual(len(self.look_data()["cards"]), 6)
        self.reopen_look(page)
        self.look_section(page, "Card Colors")
        self.paint_list(page, "Service Cards").locator(".hl-bulk button", has_text="Set All to Default").click()
        page.wait_for_timeout(600)
        self.save_and_wait(page)
        self.assertNotIn("cards", self.look_data())

    def test_label_colors_the_icon_style_and_the_bookmark_colors_are_saved(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Card Colors")
        labels = self.paint_list(page, "Labels")
        first = labels.locator(".hl-prow:not(.hl-bulk)").first
        first.locator("input[type=color]").nth(0).fill("#aa0000")
        first.locator("input[type=color]").nth(1).fill("#00aa00")
        labels.locator("button", has_text="Circle Badge").click()
        page.wait_for_timeout(600)
        self.assertTrue(labels.evaluate("e => e.open"), "a list stays open when the drawer is drawn again")
        links = self.paint_list(page, "Bookmarks")
        links.locator(".hl-prow:not(.hl-bulk)").first.locator("input[type=color]").fill("#0000cc")
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual(list(got["labels"].values()), [{"text": "#aa0000", "icon": "#00aa00"}])
        self.assertEqual(got["labelIcon"], "circle")
        self.assertEqual(list(got["links"].values()), ["#0000cc"])
        self.reopen_look(page)
        self.look_section(page, "Card Colors")
        first = self.paint_list(page, "Labels").locator(".hl-prow:not(.hl-bulk)").first
        first.locator("button", has_text="Reset").first.click()
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        self.assertEqual(list(self.look_data()["labels"].values()), [{"icon": "#00aa00"}])

    # Small fixes of delivery 28
    def downloads_page(self):
        with open(self.services, "a", encoding="utf-8") as f:
            f.write("\n- Downloads:\n\n    - Downloaders:\n        id: downloaders-card\n        href: http://192.168.1.5:9\n    - Metube:\n        id: metube-card\n        href: http://192.168.1.5:10\n    - Downtify:\n        id: downtify-card\n        href: http://192.168.1.5:11\n")
        with open(self.settings, "a", encoding="utf-8") as f:
            f.write("\n")
        text = open(self.settings, encoding="utf-8").read().replace("  Customize:\n    tab: Customize", "  Downloads:\n    tab: Home\n    icon: mdi-download\n  Customize:\n    tab: Customize", 1)
        with open(self.settings, "w", encoding="utf-8") as f:
            f.write(text)
        GROUPS.append(("Downloads", [("downloaders", "Downloaders"), ("metube", "Metube"), ("downtify", "Downtify")]))
        try:
            html = page_html()
        finally:
            GROUPS.pop()
        path = os.path.join(self.web, "downloads.html")
        with open(path, "w", encoding="utf-8") as f:
            f.write(html)
        self.addCleanup(os.remove, path)
        return self.open(name="downloads.html")

    def test_metube_and_downtify_have_a_pencil_once_the_downloaders_row_is_opened_in_edit_mode(self):
        page = self.downloads_page()
        self.edit(page)
        page.wait_for_selector("#hl-downloaders", timeout=10000)
        self.assertFalse(page.locator("#metube-card").is_visible(), "the apps are hidden while the row is closed")
        page.locator("#hl-downloaders").click()
        page.wait_for_function("() => !document.getElementById('metube-card').classList.contains('hl-dl-shut')", timeout=5000)
        self.assertEqual(self.pencil(page, "Metube").count(), 1)
        self.assertEqual(self.pencil(page, "Downtify").count(), 1)
        self.assertEqual(page.locator('#downloaders-card > .hl-cedit').count(), 0, "the row itself has no pencil")
        self.pencil(page, "Metube").click()
        self.assertEqual(self.dlg_in(page, "Name").input_value(), "Metube")

    def test_clicking_the_name_of_a_group_folds_and_opens_it_and_the_arrow_still_works(self):
        page = self.open()
        group = page.locator(".services-group", has_text="Network & DNS")
        self.assertFalse(group.evaluate("e => e.classList.contains('hl-folded')"))
        group.locator(".service-group-name").click()
        page.wait_for_function("() => document.querySelector('.services-group').classList.contains('hl-folded')", timeout=5000)
        group.locator(".service-group-name").click()
        page.wait_for_function("() => !document.querySelector('.services-group').classList.contains('hl-folded')", timeout=5000)
        group.locator(".hl-gfold").click()
        page.wait_for_function("() => document.querySelector('.services-group').classList.contains('hl-folded')", timeout=5000)
        self.assertEqual(group.locator(".service-group-name").evaluate("e => getComputedStyle(e).cursor"), "pointer")

    def test_clicking_the_name_of_a_group_of_links_folds_it_in_edit_mode_too(self):
        page = self.open(name="links.html")
        self.edit(page)
        group = page.locator(".bookmark-group", has_text="Entertainment")
        group.locator(".bookmark-group-name").click()
        page.wait_for_function("() => document.querySelector('.bookmark-group').classList.contains('hl-folded')", timeout=5000)
        self.assertEqual(self.btn(page, "Save").is_enabled(), False, "folding is not a change")

    def test_the_edit_and_look_buttons_have_a_gap_and_the_bar_text_is_short(self):
        page = self.open()
        self.edit(page)
        a, b = page.locator("#hl-editbtn > button").nth(0).bounding_box(), page.locator("#hl-editbtn > .hl-lookbtn").bounding_box()
        self.assertGreaterEqual(b["x"] - (a["x"] + a["width"]), 8)
        self.assertLessEqual(len(page.locator("#hl-editbar .hl-edit-msg").inner_text().split()), 14)
        links = self.open(name="links.html")
        self.edit(links)
        self.assertLessEqual(len(links.locator("#hl-editbar .hl-edit-msg").inner_text().split()), 14)

    def test_the_pop_up_of_a_graph_lies_over_the_groups_below_it(self):
        page = self.open()
        page.evaluate("""() => { const li = document.createElement('li'); li.id = 'stat-x'; li.className = 'service'; li.textContent = 'tile'; document.querySelector('.services-list').appendChild(li); }""")
        page.wait_for_selector("#hl-docker", state="attached", timeout=10000)
        page.wait_for_timeout(1500)
        page.evaluate("""() => {
            const box = document.querySelector('#hl-graphs .hl-dk-card') || (() => { const c = document.createElement('div'); c.className = 'hl-dk-card'; document.getElementById('hl-graphs').appendChild(c); return c; })();
            box.style.cssText = 'height:60px;width:200px;background:#345';
            const tip = document.createElement('div'); tip.id = 'tipx'; tip.className = 'hl-dk-tip'; tip.style.cssText = 'position:absolute;top:40px;left:10px;height:200px;width:150px;background:#a33;pointer-events:auto !important;opacity:1 !important;display:block !important';
            box.appendChild(tip);
        }""")
        r = page.evaluate("() => { const r = document.querySelector('#hl-graphs .hl-dk-card').getBoundingClientRect(); return [r.left, r.top, window.innerHeight]; }")
        self.assertLess(r[1] + 200, r[2], "the graph is on the screen")
        page.mouse.move(r[0] + 5, r[1] + 5)
        self.assertEqual(page.locator("#hl-graphs .hl-dk-card:hover").evaluate("e => getComputedStyle(e).zIndex"), "40")
        top = page.evaluate("() => { const r = document.getElementById('tipx').getBoundingClientRect(); return document.elementFromPoint(r.left + 20, r.top + 150).id; }")
        self.assertEqual(top, "tipx", "nothing below the graph is drawn over the pop-up")

    def test_cancel_after_moving_links_asks_once_and_writes_nothing(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        before = open(self.bookmarks, encoding="utf-8").read()
        self.drag(page, self.lrow("GitHub"), self.lrow("Twitch"))
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-editing')", timeout=20000)
        self.assertEqual(open(self.bookmarks, encoding="utf-8").read(), before)

    def test_a_click_on_a_link_without_moving_it_changes_nothing(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        x, y = self.centre(page, self.lrow("YouTube"))
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.up()
        self.assertFalse(self.btn(page, "Save").is_enabled())

    def test_the_pencil_and_the_add_buttons_ask_for_save_or_cancel_first_after_a_link_was_moved(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        self.drag(page, self.lrow("GitHub"), self.lrow("Twitch"))
        self.lpencil(page, "GitHub").click()
        self.assertEqual(page.locator(".hl-dlg").count(), 0)
        self.assertIn("not saved yet", page.locator("#hl-editbar .hl-edit-msg").inner_text())
        self.assertEqual(page.locator('li.bookmark[data-hl-move="1"]').count(), 3, "a moved link can be dragged again")

    def test_the_keyboard_moves_a_link_with_shift_and_the_arrow_keys_and_a_group_with_the_arrow_keys_on_its_handle(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        self.lpencil(page, "YouTube").focus()
        page.keyboard.press("Shift+ArrowDown")
        self.assertEqual(page.locator('.bookmark-group:first-of-type li.bookmark .bookmark-name').all_inner_texts(), ["Twitch", "YouTube"])
        self.assertTrue(page.evaluate("document.activeElement.classList.contains('hl-bedit')"), "focus stays on the pencil")
        page.keyboard.press("Shift+ArrowDown")
        self.assertEqual(page.locator(".bookmark-group").nth(1).locator(".bookmark-name").all_inner_texts(), ["YouTube", "GitHub"], "past the end it goes into the next group")
        page.keyboard.press("Shift+ArrowUp")
        self.assertEqual(page.locator(".bookmark-group").nth(0).locator(".bookmark-name").all_inner_texts(), ["Twitch", "YouTube"])
        page.locator(self.lgrip("Productivity")).focus()
        page.keyboard.press("ArrowUp")
        self.assertEqual(page.locator(".bookmark-group .bookmark-group-name").all_inner_texts(), ["Productivity", "Entertainment"])
        self.save_and_wait(page)
        self.assertEqual(list(self.file_links()), ["Productivity", "Entertainment"])
        self.assertEqual(self.file_links()["Entertainment"], ["Twitch", "YouTube"])

    def test_a_save_made_after_the_links_were_changed_elsewhere_is_refused_and_nothing_is_lost(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        with open(self.bookmarks, "a", encoding="utf-8") as f:
            f.write("\n    - Reddit:\n        - abbr: RD\n          href: https://reddit.com/\n")
        # The panel keeps what it read at the start, so a change made behind its back is noticed.
        written = open(self.bookmarks, encoding="utf-8").read()
        self.drag(page, self.lrow("GitHub"), self.lrow("Twitch"))
        self.btn(page, "Save").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').classList.contains('bad')", timeout=20000)
        self.assertIn("changed", page.locator("#hl-editbar .hl-edit-msg").inner_text())
        self.assertEqual(open(self.bookmarks, encoding="utf-8").read(), written)
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-editing')"), "the page stays in Edit mode")

    def test_the_group_handle_sits_inside_the_group_clear_of_the_name_and_the_buttons_and_gets_the_pointer(self):
        for width in (1000, 1200):  # the narrowest window with Edit mode (edit-mode-71); it was 701
            page = self.open(width, "links.html")
            self.edit_links(page)
            got = page.evaluate("""() => [...document.querySelectorAll('.bookmark-group')].map(g => {
                g.scrollIntoView({ block: 'center' });
                const r = document.createRange(); r.selectNodeContents(g.querySelector('.bookmark-group-name'));
                const n = r.getBoundingClientRect(), gr = g.querySelector('.hl-ggrip').getBoundingClientRect(), a = g.querySelector('.hl-ladd').getBoundingClientRect(), e = g.querySelector('.hl-gedit').getBoundingClientRect(), b = g.getBoundingClientRect();
                const hit = document.elementFromPoint(gr.left + gr.width / 2, gr.top + gr.height / 2);
                return { grip: [gr.left, gr.right, gr.top, gr.bottom], add: [a.left, a.right], edit: [e.left, e.right], group: [b.left, b.right, b.top, b.bottom], name: n.right, hit: hit && hit.className };
            })""")
            for g in got:
                self.assertIn("hl-ggrip", g["hit"], "at %d px: %s" % (width, g))
                self.assertLessEqual(g["add"][1], g["grip"][0], "the Add link button is left of the handle: %s" % g)
                self.assertLessEqual(g["edit"][1], g["add"][0])
                self.assertLessEqual(g["name"] + 36, g["edit"][0])
                self.assertTrue(g["group"][0] <= g["grip"][0] and g["grip"][1] <= g["group"][1] and g["group"][2] <= g["grip"][2] and g["grip"][3] <= g["group"][3], g)

    def test_the_bridge_passes_the_save_of_links_only_with_the_version_it_gave(self):
        page = self.open(1200, "links.html")
        self.edit_links(page)
        before = open(self.bookmarks, encoding="utf-8").read()
        got = page.evaluate("""() => new Promise(resolve => {
            const f = document.getElementById('hl-edit-bridge');
            const o = new URL(f.src).origin;
            window.addEventListener('message', e => { if (e.data && e.data.type === 'edit-reply') resolve(e.data); });
            f.contentWindow.postMessage({ hle: 1, id: 903, op: 'link', link: { op: 'save', version: 'not-the-version', groups: [] } }, o);
        })""")
        self.assertFalse(got["ok"])
        self.assertEqual(open(self.bookmarks, encoding="utf-8").read(), before)

    # Motion, Icons, Quick Launch and Names in the drawer (Stage 3c-3a)
    def test_the_drawer_has_sections_for_motion_icons_quick_launch_and_names(self):
        page = self.open()
        self.look_open(page)
        self.assertEqual(page.locator("#hl-look .hl-looknav button").all_inner_texts(),
                         ["Themes", "Colors", "Shape", "Background", "Card Colors", "Motion and Icons", "Quick Launch", "Names", "Logo", "Time Zone and City"])
        self.look_section(page, "Motion and Icons")
        for name in ("Off", "Subtle", "Lively", "Glass Plates", "Plain"):
            self.assertEqual(page.locator("#hl-look .hl-chips button", has_text=name).count(), 1, name)
        self.assertEqual(page.locator("#hl-look .hl-chips button[aria-pressed=true]").all_inner_texts(), ["Subtle", "Glass Plates"])
        self.look_section(page, "Quick Launch")
        self.assertEqual(page.locator("#hl-look .hl-chips button").all_inner_texts(), ["Most Visited", "Choose Cards", "Off"])
        self.assertEqual(page.locator("#hl-look input[type=checkbox]").count(), 0, "the cards are listed only for Choose Cards")
        self.look_section(page, "Names")
        for label in ("Main Pool Name", "Backup Pool Name", "Name at the Top of the Page"):
            self.assertEqual(page.locator("#hl-look input[aria-label='%s']" % label).count(), 1, label)
        self.assertEqual(page.locator("#hl-look input[aria-label='Main Pool Name']").get_attribute("placeholder"), "Main Pool")
        self.assertEqual(page.locator("#hl-look input[aria-label='Server Name']").count(), 0, "the server name is shown nowhere, so it is not offered")

    def test_motion_icons_and_quick_launch_are_previewed_and_kept_by_save(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        self.look_section(page, "Motion and Icons")
        page.locator("#hl-look .hl-chips button", has_text="Lively").click()
        page.locator("#hl-look .hl-chips button", has_text="Plain").click()
        page.wait_for_function("() => { const s = document.getElementById('hl-live-look'); return !!s && s.textContent.includes('--lk-mo: 1.3') && s.textContent.includes('--lk-plate: 0'); }", timeout=10000)
        self.assertEqual(self.css_file(), before, "nothing is written before Save")
        self.look_section(page, "Quick Launch")
        page.locator("#hl-look .hl-chips button", has_text="Choose Cards").click()
        page.wait_for_selector("#hl-look input[type=checkbox]", timeout=10000)
        boxes = page.locator("#hl-look input[type=checkbox]")
        self.assertGreater(boxes.count(), 3)
        self.assertEqual(page.locator("#hl-look input[aria-label='Navidrome']").count(), 0, "the music player is not a quick launch card")
        self.assertEqual(page.locator("#hl-look input[aria-label='Downloaders']").count(), 0, "the row never shows Downloaders, so it is not offered")
        first, second = boxes.nth(0).get_attribute("aria-label"), boxes.nth(1).get_attribute("aria-label")
        boxes.nth(1).check()
        boxes.nth(0).check()
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual((got["motion"], got["iconStyle"], got["dockMode"]), ("lively", "none", "custom"))
        self.assertEqual(len(got["dock"]), 2)
        self.reopen_look(page)
        self.look_section(page, "Quick Launch")
        self.assertEqual(sorted(page.locator("#hl-look input[type=checkbox]:checked").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))")), sorted([first, second]))

    def test_quick_launch_set_to_off_or_most_visited_is_kept_and_the_cards_are_listed_only_for_choose_cards(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Quick Launch")
        page.locator("#hl-look .hl-chips button", has_text="Off").click()
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        self.assertEqual(self.look_data()["dockMode"], "off")

    def test_names_are_previewed_kept_and_restored_and_the_name_at_the_top_can_be_turned_off(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Names")
        page.evaluate("() => { window.__names = []; window.addEventListener('hl-names', e => window.__names.push(e.detail)); }")
        page.locator("#hl-look input[aria-label='Main Pool Name']").fill("Photos")
        page.locator("#hl-look input[aria-label='Backup Pool Name']").fill("Basement Box")
        page.wait_for_function("() => window.__names.some(n => n.backup === 'Basement Box' && n.main === 'Photos')", timeout=10000)
        page.locator("#hl-look input[aria-label='Name at the Top of the Page']").fill("Ana")
        page.locator("#hl-look .hl-check", has_text="Show a Name").locator("input").uncheck()
        page.wait_for_function("() => document.querySelector(\"#hl-look input[aria-label='Name at the Top of the Page']\").disabled", timeout=10000)
        page.wait_for_timeout(500)
        self.save_and_wait(page)
        got = self.look_data()
        self.assertEqual(got["names"], {"backup": "Basement Box", "main": "Photos"})
        self.assertEqual((got["hello"], got["helloName"]), (False, "Ana"))
        self.reopen_look(page)
        self.look_section(page, "Names")
        self.assertEqual(page.locator("#hl-look input[aria-label='Backup Pool Name']").input_value(), "Basement Box")
        page.locator("#hl-look button", has_text="Restore Original Names").click()
        page.wait_for_timeout(500)
        self.assertEqual(page.locator("#hl-look input[aria-label='Backup Pool Name']").input_value(), "")
        self.save_and_wait(page)
        self.assertNotIn("names", self.look_data())

    def test_a_name_with_forbidden_characters_is_not_sent_and_a_name_equal_to_the_original_is_not_kept(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Names")
        page.locator("#hl-look input[aria-label='Main Pool Name']").fill("Bad<Name")
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('cannot have these characters')", timeout=10000)
        self.assertFalse(self.btn(page, "Save").is_enabled(), "nothing was sent")
        page.locator("#hl-look input[aria-label='Main Pool Name']").fill("Main Pool")
        page.wait_for_timeout(500)
        self.assertFalse(self.btn(page, "Save").is_enabled(), "the original name is not a change")
        self.assertNotIn("cannot have these characters", page.locator("#hl-editbar .hl-edit-msg").inner_text(), "the warning goes when the name is valid again")

    def test_the_bridge_only_takes_known_names_motion_icons_and_quick_launch_values(self):
        page = self.open()
        self.edit(page)
        before = self.css_file()
        cards = self.bridge(page, "look")["paint"]["cards"]
        ids = [c["id"] for c in cards if c["id"] != "navidrome-card"]
        bad = ({"motion": "wild"}, {"iconStyle": "round"}, {"dockMode": "some"}, {"hello": "yes"}, {"helloName": "a<b"}, {"helloName": "x" * 25}, {"helloName": 5},
               {"names": {"nothing": "x"}}, {"names": {"homelab": "x"}}, {"names": {"main": "x" * 25}}, {"names": {"main": 'a"b'}}, {"names": {"main": 5}}, {"names": ["x"]}, {"names": {"backup": "ok", "main": "{x}"}},
               {"dock": ["nothing"]}, {"dock": "tailscale"}, {"dock": [ids[0], ids[0]]}, {"dock": ["navidrome-card"]}, {"dock": ["downloaders-card"]}, {"dock": ids * 4}, {"dock": [5]})
        for values in bad:
            self.assertNotEqual(self.bridge(page, "look-set", values=values)["ok"], True, values)
        self.assertEqual(self.css_file(), before)
        reply = self.bridge(page, "look-set", values={"names": {"main": "  Two   words "}, "dock": ids[:12], "motion": "off", "helloName": " Ana  B "})
        self.assertTrue(reply["ok"], reply)
        values = self.bridge(page, "look")["values"]
        self.assertEqual((values["names"], values["motion"], values["helloName"]), ({"main": "Two words"}, "off", "Ana B"))

    # Logo, Time Zone and City in the drawer (Stage 3c-3b)
    def widgets_file(self):
        with open(os.path.join(os.path.dirname(self.services), "widgets.yaml"), encoding="utf-8") as f:
            return f.read()

    def test_the_logo_section_has_ready_made_logos_a_picture_a_web_address_and_a_show_box(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look .hl-logo-tile img", timeout=10000)
        self.assertEqual(page.locator("#hl-look .hl-logo-tile").count(), 10)
        self.assertEqual(page.locator("#hl-look .hl-logo-tile").first.get_attribute("aria-label"), "Use the Server logo")
        self.assertTrue(page.locator("#hl-look input[aria-label='Show the logo at the top of the page']").is_disabled(), "nothing to show yet")
        self.assertEqual(page.locator("#hl-look input[type=file]").count(), 1)
        self.assertEqual(page.locator("#hl-look input[aria-label='Address of a logo picture on the web']").count(), 1)
        self.assertEqual(page.locator("#hl-look input[aria-label='Web address the logo opens']").count(), 0, "link and size come with a logo")

    def test_a_ready_made_logo_is_previewed_sized_linked_hidden_and_kept_by_save(self):
        page = self.open()
        self.look_open(page)
        before = self.css_file()
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look .hl-logo-tile img", timeout=10000)
        page.evaluate("() => { window.__names = []; window.addEventListener('hl-names', e => window.__names.push(e.detail)); }")
        page.locator("#hl-look .hl-logo-tile").nth(1).click()
        page.wait_for_function("() => window.__names.some(n => /^data:image\\/png;base64,/.test(n.src))", timeout=10000)
        self.assertEqual(self.css_file(), before, "nothing is written before Save")
        page.wait_for_selector("#hl-look input[aria-label='Web address the logo opens']", timeout=10000)
        self.assertEqual(page.locator("#hl-look .hl-logo-tile[aria-pressed=true]").get_attribute("aria-label"), "Use the House logo")
        page.locator("#hl-look input[aria-label='Web address the logo opens']").fill("https://example.test/home")
        self.slide(page, "Logo Size", 70)
        page.wait_for_function("() => window.__names.some(n => n.size === 70 && n.link === 'https://example.test/home')", timeout=10000)
        self.save_and_wait(page)
        got = self.look_data()["logo"]
        self.assertTrue(got["src"].startswith("data:image/png;base64,"))
        self.assertEqual((got["link"], got["size"]), ("https://example.test/home", 70))
        self.assertNotIn("off", got)
        self.assertEqual(got["art"]["i"], 1, "the saved logo remembers which ready-made one it is")
        self.assertRegex(got["art"]["color"], r"^#[0-9a-f]{6}$")
        self.reopen_look(page)
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look input[aria-label='Web address the logo opens']", timeout=10000)
        self.assertEqual(page.locator("#hl-look input[aria-label='Web address the logo opens']").input_value(), "https://example.test/home")
        page.wait_for_function("() => document.querySelector('#hl-look .hl-logo-now .hl-fld-h').textContent === 'House'", timeout=10000)
        self.assertEqual(page.locator("#hl-look .hl-logo-tile[aria-pressed=true]").get_attribute("aria-label"), "Use the House logo", "after a reload the saved logo still has its name")
        page.locator("#hl-look input[aria-label='Show the logo at the top of the page']").uncheck()
        page.wait_for_timeout(600)
        self.save_and_wait(page)
        self.assertTrue(self.look_data()["logo"]["off"])

    def logo_name(self, page):
        return page.locator("#hl-look .hl-logo-now .hl-fld-h").text_content()

    def test_a_ready_made_logo_keeps_its_name_when_its_color_changes_and_loses_it_for_another_picture(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look .hl-logo-tile img", timeout=10000)
        page.locator("#hl-look .hl-logo-tile").nth(2).click()
        page.wait_for_function("() => document.querySelector('#hl-look .hl-logo-now .hl-fld-h').textContent === 'Cloud'", timeout=10000)
        page.locator("#hl-look input[aria-label='Color of the ready-made logos']").fill("#336699")
        page.wait_for_timeout(1200)
        self.assertEqual(self.logo_name(page), "Cloud")
        self.save_and_wait(page)
        art = self.look_data()["logo"]["art"]
        self.assertEqual(art, {"i": 2, "color": "#336699"})
        self.reopen_look(page)
        self.look_section(page, "Logo")
        page.wait_for_function("() => document.querySelector('#hl-look .hl-logo-now .hl-fld-h').textContent === 'Cloud'", timeout=10000)
        page.locator("#hl-look input[type=file]").set_input_files({"name": "mine.png", "mimeType": "image/png", "buffer": self.PIXEL})
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('The logo is ready')", timeout=10000)
        self.assertEqual(self.logo_name(page), "Your picture")
        self.save_and_wait(page)
        self.assertNotIn("art", self.look_data()["logo"], "a picture of your own is not a ready-made logo")
        self.reopen_look(page)
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look .hl-logo-now img", timeout=10000)
        page.wait_for_timeout(800)
        self.assertEqual(self.logo_name(page), "Your picture")

    def test_a_saved_logo_whose_picture_is_not_the_ready_made_one_is_not_given_its_name(self):
        page = self.open()
        self.edit(page)
        mine = "data:image/png;base64," + base64.b64encode(self.PIXEL).decode()
        reply = self.bridge(page, "look-set", values={"logo": {"src": mine, "art": {"i": 2, "color": "#336699"}}})
        self.assertTrue(reply["ok"], reply)
        self.assertTrue(self.bridge(page, "look-save")["ok"])
        self.assertEqual(self.look_data()["logo"]["art"], {"i": 2, "color": "#336699"})
        page.reload()
        self.reopen_look(page)
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look .hl-logo-now img", timeout=10000)
        page.wait_for_timeout(1200)
        self.assertEqual(self.logo_name(page), "Your picture", "the check draws the logo again and sees a different picture")

    def test_a_web_address_and_a_picture_from_this_computer_become_the_logo(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Logo")
        page.wait_for_selector("#hl-look .hl-logo-tile img", timeout=10000)
        page.locator("#hl-look input[aria-label='Address of a logo picture on the web']").fill("not an address")
        page.locator("#hl-look button", has_text="Use This Address").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('starts with http')", timeout=10000)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        page.locator("#hl-look input[aria-label='Address of a logo picture on the web']").fill("https://example.test/logo.png")
        page.locator("#hl-look button", has_text="Use This Address").click()
        page.wait_for_selector("#hl-look input[aria-label='Web address the logo opens']", timeout=10000)
        self.save_and_wait(page)
        self.assertEqual(self.look_data()["logo"], {"src": "https://example.test/logo.png"})
        self.reopen_look(page)
        self.look_section(page, "Logo")
        page.locator("#hl-look input[type=file]").set_input_files({"name": "mine.png", "mimeType": "image/png", "buffer": self.PIXEL})
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('The logo is ready')", timeout=10000)
        self.save_and_wait(page)
        self.assertTrue(self.look_data()["logo"]["src"].startswith("data:image/png;base64,"))

    def test_a_logo_file_that_is_not_a_picture_is_refused_and_nothing_changes(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Logo")
        page.locator("#hl-look input[type=file]").set_input_files({"name": "notes.txt", "mimeType": "text/plain", "buffer": b"hello"})
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('Choose a PNG, JPG, WebP, GIF or SVG picture')", timeout=10000)
        self.assertFalse(self.btn(page, "Save").is_enabled())

    def test_the_bridge_only_takes_a_logo_the_panel_accepts(self):
        page = self.open()
        self.edit(page)
        before = self.css_file()
        bad = ({"logo": "x"}, {"logo": []}, {"logo": {"src": 5}}, {"logo": {"src": "javascript:alert(1)"}}, {"logo": {"src": "http://x y"}}, {"logo": {"src": "data:text/html;base64,AAAA"}},
               {"logo": {"src": "data:image/svg+xml;base64,AAAA"}}, {"logo": {"src": "data:image/png;base64," + "A" * 150000}}, {"logo": {"src": "https://x.test/a.png", "size": 10}}, {"logo": {"src": "https://x.test/a.png", "size": 97}},
               {"logo": {"src": "https://x.test/a.png", "size": "50"}}, {"logo": {"src": "https://x.test/a.png", "size": 50.5}}, {"logo": {"src": "https://x.test/a.png", "off": "yes"}},
               {"logo": {"src": "https://x.test/a.png", "link": "javascript:alert(1)"}}, {"logo": {"src": "https://x.test/a.png", "link": "https://x.test/a b"}}, {"logo": {"src": "https://x.test/a.png", "extra": 1}},
               {"logo": {"src": "https://x.test/a.png", "art": 3}}, {"logo": {"src": "https://x.test/a.png", "art": {"i": 10, "color": "#112233"}}}, {"logo": {"src": "https://x.test/a.png", "art": {"i": -1, "color": "#112233"}}},
               {"logo": {"src": "https://x.test/a.png", "art": {"i": "1", "color": "#112233"}}}, {"logo": {"src": "https://x.test/a.png", "art": {"i": 1, "color": "red"}}}, {"logo": {"src": "https://x.test/a.png", "art": {"i": 1, "color": "#112233", "x": 1}}})
        for values in bad:
            self.assertNotEqual(self.bridge(page, "look-set", values=values)["ok"], True, str(values)[:80])
        self.assertEqual(self.css_file(), before)
        for fields in ({"op": "logo-tiles", "color": "red"}, {"op": "logo-art", "i": 99, "color": "#112233"}, {"op": "logo-art", "i": "1", "color": "#112233"}, {"op": "logo-art", "i": 1, "color": "red"},
                       {"op": "logo-file", "file": None}, {"op": "place-search", "q": ""}, {"op": "place-search", "q": "x" * 61}, {"op": "place-save"}, {"op": "place-save", "timeZone": "x" * 61}, {"op": "place-save", "place": {"name": "x"}}):
            op = fields.pop("op")
            self.assertNotEqual(self.bridge(page, op, **fields)["ok"], True, (op, fields))
        reply = self.bridge(page, "look-set", values={"logo": {"src": " https://x.test/a.png ", "link": "https://x.test/", "size": 48}})
        self.assertTrue(reply["ok"], reply)
        self.assertEqual(self.bridge(page, "look")["values"]["logo"], {"src": "https://x.test/a.png", "link": "https://x.test/"})
        reply = self.bridge(page, "look-set", values={"logo": {"src": "https://x.test/a.png", "art": {"i": 1, "color": "#ABCDEF"}}})
        self.assertTrue(reply["ok"], reply)
        self.assertEqual(self.bridge(page, "look")["values"]["logo"], {"src": "https://x.test/a.png"}, "a web address is never a ready-made logo")

    def test_the_time_zone_and_city_section_searches_and_saves_at_once_without_save(self):
        page = self.open()
        self.look_open(page)
        before = self.widgets_file()
        self.look_section(page, "Time Zone and City")
        self.assertEqual(page.locator("#hl-look datalist option").count() > 300, True, "the list of zones")
        self.assertTrue(page.locator("#hl-look button", has_text="Save Time Zone and City").is_disabled())
        self.assertIn("New York", page.locator("#hl-look .hl-fld-h", has_text="Now:").inner_text())
        page.locator("#hl-look input[aria-label='Time zone']").fill("America/Chicago")
        page.locator("#hl-look input[aria-label='City for the weather card']").fill("Chicago")
        page.locator("#hl-look button", has_text="Search").click()
        page.locator("#hl-look .hl-chips button", has_text="Chicago, Illinois").click()
        self.assertEqual(self.widgets_file(), before, "nothing is written before the button")
        self.assertFalse(page.locator("#hl-look button", has_text="Save Time Zone and City").is_disabled())
        page.locator("#hl-look button", has_text="Save Time Zone and City").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('Reload the dashboard')", timeout=15000)
        text = self.widgets_file()
        self.assertIn("timeZone: America/Chicago", text)
        self.assertIn('label: "Chicago"', text)
        self.assertIn("latitude: 41.8500", text)
        self.assertFalse(self.btn(page, "Save").is_enabled(), "the page has nothing else to save")
        self.assertIn("Chicago", page.locator("#hl-look .hl-fld-h", has_text="Now:").inner_text())

    def test_a_city_search_without_a_result_and_a_bad_time_zone_are_shown_and_write_nothing(self):
        page = self.open()
        self.look_open(page)
        before = self.widgets_file()
        self.look_section(page, "Time Zone and City")
        page.locator("#hl-look input[aria-label='City for the weather card']").fill("Nowhereville")
        page.locator("#hl-look button", has_text="Search").click()
        page.wait_for_selector("#hl-look .hl-fld-h:text('No city with that name was found')", timeout=10000)
        page.locator("#hl-look input[aria-label='Time zone']").fill("Mars/Olympus")
        page.locator("#hl-look button", has_text="Save Time Zone and City").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('not a valid time zone')", timeout=15000)
        self.assertEqual(self.widgets_file(), before)
        self.assertEqual(self.bridge(page, "place-save", timeZone="Mars/Olympus")["ok"], False)

    def test_a_time_zone_saved_with_unsaved_look_changes_keeps_those_changes(self):
        page = self.open()
        self.look_open(page)
        self.look_section(page, "Shape")
        self.slide(page, "How Round the Corners Are", 31)
        self.look_section(page, "Time Zone and City")
        page.locator("#hl-look input[aria-label='Time zone']").fill("Europe/London")
        page.locator("#hl-look button", has_text="Save Time Zone and City").click()
        page.wait_for_function("() => document.querySelector('#hl-editbar .hl-edit-msg').textContent.includes('Reload the dashboard')", timeout=15000)
        self.assertIn("timeZone: Europe/London", self.widgets_file())
        self.assertTrue(self.btn(page, "Save").is_enabled(), "the corner change is still waiting")
        self.save_and_wait(page)
        self.assertEqual(self.look_data()["radius"], 31)


    # ---- Links, groups of links, charts and colors ----

    def save_and_reload(self, page):
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)

    def link_tops(self, page):
        page.wait_for_selector("a[data-bm=twitch]", state="attached")
        return page.evaluate("() => ['youtube', 'twitch'].map(b => Math.round(document.querySelector('li.bookmark:has(> a[data-bm=' + b + '])').getBoundingClientRect().top))")

    def group_tops(self, page):
        page.wait_for_selector(".bookmark-group[data-group=productivity]", state="attached")
        return page.evaluate("() => ['entertainment', 'productivity'].map(g => Math.round(document.querySelector('.bookmark-group[data-group=' + g + ']').getBoundingClientRect().top))")

    def link_width(self, page, b):
        page.wait_for_selector("a[data-bm=" + b + "]", state="attached")
        return page.evaluate("b => Math.round(document.querySelector('li.bookmark:has(> a[data-bm=' + b + '])').getBoundingClientRect().width)", b)

    def test_links_have_handles_on_every_side_and_a_group_of_links_on_a_tab_of_links_does_too(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        self.assertEqual(page.locator("li.bookmark[data-hl-size^='link:'] > .hl-rz").count(), 9, "the right edge, the bottom edge and the bottom corner on each of the 3 links")
        self.assertEqual(page.locator(".bookmark-group[data-hl-size^='bgroup:'] > .hl-rz").count(), 6, "and on each of the 2 groups")
        keys = page.locator("li.bookmark").evaluate_all("els => els.map(e => e.getAttribute('data-hl-size'))")
        self.assertEqual(keys, ["link:entertainment/youtube", "link:entertainment/twitch", "link:productivity/github"])
        self.assertEqual(page.evaluate("getComputedStyle(document.querySelector('.bookmark-group')).overflow"), "visible", "the group does not clip its handles while it is edited")
        plain = self.open(1200, "links.html")
        self.edit(plain)
        self.assertEqual(plain.locator("li.bookmark > .hl-rz").count(), 9, "links have a width of their own wherever they are")
        self.assertEqual(plain.locator(".bookmark-group > .hl-rz").count(), 0, "a group beside other things has no size of its own")
        self.assertEqual(self.errors, [])

    def test_a_link_made_wider_keeps_its_width_the_next_link_drops_down_and_the_size_is_saved_and_shown_again_after_a_reload(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        before = self.link_width(page, "youtube")
        self.pull(page, "li.bookmark:has(> a[data-bm=youtube]) > .hl-rz-e", -60, 0)
        self.assertLess(self.link_width(page, "youtube"), before - 40, "narrower")
        a, b = self.link_tops(page)
        self.assertGreater(b, a, "the next link stays below, as the list has one column")
        self.assertTrue(page.locator("li.bookmark:has(> a[data-bm=youtube])").evaluate("e => e.parentNode.hasAttribute('data-hl-flow')"))
        shown = (self.link_width(page, "youtube"), self.link_tops(page)[1] - self.link_tops(page)[0])
        self.save_and_reload(page)
        saved = self.saved_sizes()
        self.assertIsNotNone(saved["link:entertainment/youtube"]["w"])
        self.assertEqual(saved["lflow:entertainment"]["w"], 1)
        fresh = self.open(1200, "linktab.html")
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual(self.link_width(fresh, "youtube"), shown[0], "the saved rules give what the preview showed")
        self.assertAlmostEqual(self.link_tops(fresh)[1] - self.link_tops(fresh)[0], shown[1], delta=2)
        self.assertEqual(self.errors, [])

    def test_a_link_pulled_up_from_its_top_edge_gets_a_height_of_its_own(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        h = self.rect(page, "li.bookmark:has(> a[data-bm=twitch])")["h"]
        self.pull(page, "li.bookmark:has(> a[data-bm=twitch]) > .hl-rz-s", 0, 40)
        self.assertGreater(self.rect(page, "li.bookmark:has(> a[data-bm=twitch])")["h"], h + 20)
        self.save_and_reload(page)
        self.assertIsNotNone(self.saved_sizes()["link:entertainment/twitch"]["h"])

    def test_a_group_of_links_made_wider_pushes_the_group_beside_it_down_and_is_saved(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        a, b = self.group_tops(page)
        self.assertEqual(a, b, "side by side at first")
        self.pull(page, ".bookmark-group[data-group=entertainment] > .hl-rz-e", 400, 0)
        a, b = self.group_tops(page)
        self.assertGreater(b, a, "no room beside it any more, so the group beside it dropped down")
        self.assertEqual(page.locator("#layout-groups").evaluate("e => e.hasAttribute('data-hl-flow')"), True)
        self.save_and_reload(page)
        saved = self.saved_sizes()
        self.assertEqual(saved["bgroup:entertainment"].get("u"), "%")
        self.assertGreater(saved["bgroup:entertainment"]["w"], 50)
        self.assertIn("/* bflow */", self.saved_css())
        fresh = self.open(1200, "linktab.html")
        fresh.add_style_tag(content=self.saved_css())
        a, b = self.group_tops(fresh)
        self.assertGreater(b, a, "the saved page keeps the group below")
        self.assertEqual(self.errors, [])

    def test_the_arrow_keys_on_a_link_edge_change_its_width_by_steps(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        w = self.link_width(page, "twitch")
        page.locator("li.bookmark:has(> a[data-bm=twitch]) > .hl-rz-e").focus()
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("ArrowLeft")
        self.assertAlmostEqual(self.link_width(page, "twitch"), w - 40, delta=1)

    def test_a_link_pencil_has_a_color_field_that_is_saved_with_the_link_and_shown_again_after_the_reload(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        self.lpencil(page, "YouTube").click()
        self.assertEqual(page.locator(".hl-dlg .hl-color").count(), 1)
        self.assertEqual(page.locator(".hl-dlg .hl-clr-sw").count(), 8)
        page.locator(".hl-dlg .hl-clr-sw").first.click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Link saved.")
        self.assertEqual(self.saved_colors(), {"link:entertainment/youtube": "#e5484d"})
        with open(self.bookmarks, encoding="utf-8") as f:
            self.assertIn("YouTube", f.read())
        fresh = self.open(1200, "linktab.html")
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual(fresh.locator("li.bookmark:has(> a[data-bm=youtube])").evaluate("e => getComputedStyle(e).getPropertyValue('--lk-accent').trim()"), "229, 72, 77")
        self.assertNotEqual(fresh.locator("li.bookmark:has(> a[data-bm=twitch])").evaluate("e => getComputedStyle(e).getPropertyValue('--lk-accent').trim()"), "229, 72, 77", "the other link is left alone")

    def test_a_color_that_was_set_shows_in_the_window_and_default_takes_it_away(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        self.lpencil(page, "YouTube").click()
        page.locator(".hl-dlg .hl-clr-sw").nth(5).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Link saved.")
        self.assertEqual(self.saved_colors(), {"link:entertainment/youtube": "#3e63dd"})
        page.wait_for_selector("html.hl-editing", timeout=15000)
        self.lpencil(page, "YouTube").click()
        self.assertEqual(page.locator(".hl-dlg .hl-clr-sw[aria-pressed=true]").count(), 1)
        page.locator(".hl-dlg").get_by_role("button", name="Default", exact=True).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Link saved.")
        self.assertEqual(self.saved_colors(), {})

    def test_a_renamed_link_and_a_renamed_group_of_links_keep_their_size_and_color(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        self.lpencil(page, "Twitch").click()
        page.locator(".hl-dlg .hl-clr-sw").nth(2).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Link saved.")
        self.lpencil(page, "Twitch").click()
        self.dlg_in(page, "Name").fill("Twitch TV")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Link saved.")
        self.assertEqual(self.saved_colors(), {"link:entertainment/twitch-tv": "#f5d90a"}, "the color moved with the name")

    def test_a_group_of_links_pencil_has_a_color_field_and_a_rename_changes_nothing_else_about_it(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        page.locator(".bookmark-group[data-group=productivity] > .hl-gedit").click()
        page.locator(".hl-dlg .hl-clr-sw").nth(3).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Color saved.")
        self.assertEqual(self.saved_colors(), {"bgroup:productivity": "#30a46c"})
        page.wait_for_selector("html.hl-editing", timeout=15000)
        page.locator(".bookmark-group[data-group=productivity] > .hl-gedit").click()
        self.dlg_in(page, "Group name").fill("Work")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Group renamed.")
        self.assertEqual(self.saved_colors(), {"bgroup:work": "#30a46c"})

    def test_a_color_for_a_card_is_saved_with_the_card_and_shown_after_the_reload(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Tailscale").click()
        page.locator(".hl-dlg .hl-clr-sw").nth(4).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        self.assertEqual(self.saved_colors(), {"card:tailscale-card": "#12a594"})
        self.assertEqual(self.file_cards()["Network & DNS"], ["Tailscale", "AdGuard Home"], "the card itself was not rewritten")
        fresh = self.open()
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual(fresh.locator("#tailscale-card").evaluate("e => getComputedStyle(e).getPropertyValue('--lk-accent').trim()"), "18, 165, 148")

    def test_a_color_and_a_rename_of_a_card_are_written_together_with_one_reload(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Tailscale").click()
        self.dlg_in(page, "Name").fill("VPN")
        page.locator(".hl-dlg .hl-clr-sw").nth(1).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        self.assertEqual(self.file_cards()["Network & DNS"], ["VPN", "AdGuard Home"])
        self.assertEqual(self.saved_colors(), {"card:tailscale-card": "#f76b15"})

    def test_the_bridge_only_takes_colors_in_the_form_of_the_panel(self):
        page = self.open()
        self.edit(page)
        bad = page.evaluate("""() => new Promise(ok => { const f = document.getElementById('hl-edit-bridge'); const id = 9001;
            window.addEventListener('message', e => { if (e.data && e.data.id === id) ok(e.data); });
            f.contentWindow.postMessage({ hle: 1, id, op: 'colors', colors: { 'card:tailscale-card': 'red' } }, f.src.split('/?')[0]); })""")
        self.assertFalse(bad["ok"])
        self.assertEqual(self.saved_colors(), {})

    # ---- Charts ----

    def graph_ids(self, page):
        return page.evaluate("() => [...document.querySelectorAll('#hl-graphs [data-hl-graph]')].sort((a, b) => (parseInt(getComputedStyle(a).order) || 0) - (parseInt(getComputedStyle(b).order) || 0) || (a.compareDocumentPosition(b) & 4 ? -1 : 1)).map(c => c.getAttribute('data-hl-graph'))")

    def stats_page(self, width=1300):
        page = self.open(width, "stats.html")
        page.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        return page

    def test_the_four_charts_sit_in_one_box_that_wraps_two_to_a_row(self):
        page = self.stats_page()
        self.assertEqual(self.graph_ids(page), ["temp", "plays", "docker-cpu", "docker-mem"])
        tops = page.evaluate("() => [...document.querySelectorAll('#hl-graphs [data-hl-graph]')].map(c => Math.round(c.getBoundingClientRect().top))")
        self.assertEqual(tops[0], tops[1])
        self.assertEqual(tops[2], tops[3])
        self.assertGreater(tops[2], tops[0])
        narrow = self.stats_page(900)
        tops = narrow.evaluate("() => [...document.querySelectorAll('#hl-graphs [data-hl-graph]')].map(c => Math.round(c.getBoundingClientRect().top))")
        self.assertEqual(len(set(tops)), 4, "one to a row in a narrow window")

    def test_with_the_classic_editor_the_charts_keep_their_pencil_and_get_no_handle_or_resize_zones(self):
        # The grid editor holds the charts (edit-mode-72). The classic editor used to move and size them (six tests of it were taken out); it now leaves them alone and only their pencil (the color) is there.
        page = self.stats_page()
        self.assertEqual(page.locator("#hl-graphs .hl-rz, #hl-graphs .hl-xgrip, #hl-graphs .hl-xedit").count(), 0)
        self.edit(page)
        page.wait_for_timeout(400)
        self.assertFalse(page.evaluate("document.documentElement.classList.contains('hl-gridon')"))
        self.assertEqual(page.locator("#hl-graphs [data-hl-graph] > .hl-xedit").count(), 4)
        self.assertEqual(page.locator("#hl-graphs [data-hl-graph] > .hl-xgrip, #hl-graphs [data-hl-graph] > .hl-rz").count(), 0)
        self.assertEqual(page.locator("#hl-graphs [data-hl-graph][data-hl-size]").count(), 0)
        before = self.graph_ids(page)
        w = self.rect(page, "[data-hl-graph=docker-cpu]")
        b = page.locator("[data-hl-graph=docker-cpu]").bounding_box()
        page.mouse.move(b["x"] + b["width"] - 2, b["y"] + b["height"] - 2)
        page.mouse.down()
        page.mouse.move(b["x"] + b["width"] - 200, b["y"] + b["height"] + 60, steps=6)
        page.mouse.up()
        page.wait_for_timeout(200)
        self.assertEqual(self.graph_ids(page), before)
        self.assertEqual(self.rect(page, "[data-hl-graph=docker-cpu]"), w)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_a_chart_pencil_has_a_color_field_only_and_the_color_is_saved_and_shown(self):
        page = self.stats_page()
        self.edit(page)
        page.locator("[data-hl-graph=temp] > .hl-xedit").click()
        self.assertEqual(page.locator(".hl-dlg .hl-color").count(), 1)
        self.assertEqual(page.locator(".hl-dlg input[type=text], .hl-dlg input[type=url]").count(), 0, "a chart has nothing else to edit")
        page.locator(".hl-dlg .hl-clr-sw").nth(6).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        page.wait_for_event("load", timeout=20000)
        self.assertEqual(self.saved_colors(), {"graph:temp": "#8e4ec6"})
        fresh = self.stats_page()
        fresh.add_style_tag(content=self.saved_css())
        self.assertEqual(fresh.locator("[data-hl-graph=temp]").evaluate("e => getComputedStyle(e).getPropertyValue('--lk-accent').trim()"), "142, 78, 198")

    def test_the_charts_box_is_hidden_when_the_page_has_no_stats(self):
        page = self.stats_page()
        page.evaluate("document.querySelector('li[id^=stat-]').remove()")
        page.wait_for_function("() => document.getElementById('hl-graphs').hidden", timeout=5000)

    # ---- Layout window, group window, card extras, restore ----
    def open_layout(self, page):
        self.btn(page, "Layout").click()
        page.wait_for_selector(".hl-dlg .hl-ltab", timeout=10000)

    def settings_file(self):
        with open(self.settings, encoding="utf-8") as f:
            return f.read()

    def lay_tabs(self, page):
        return page.locator(".hl-dlg .hl-ltab").evaluate_all("els => els.map(e => [e.querySelector('.hl-lhead input').value, [...e.querySelectorAll('.hl-lname')].map(n => n.textContent)])")

    def test_the_layout_button_is_in_the_bar_only_while_editing_and_lists_the_tabs_with_their_groups(self):
        page = self.open()
        self.assertFalse(page.locator("#hl-editbar .hl-eb", has_text="Layout").is_visible())
        self.edit(page)
        self.assertTrue(self.btn(page, "Layout").is_visible())
        self.open_layout(page)
        # The stand-in settings do not list the two groups of links, so the panel puts them on the first tab.
        self.assertEqual(self.lay_tabs(page), [["Home", ["Network & DNS", "Files & Photos", "Media & Entertainment", "Entertainment", "Productivity"]], ["Customize", ["Customize"]]])
        self.assertEqual(page.locator('.hl-dlg select[aria-label^="Groups in a row"]').count(), 0, "a tab of cards has no groups-in-a-row choice")
        self.assertEqual(self.errors, [])

    def test_a_group_moved_to_a_new_tab_is_saved_in_the_settings_and_shown_after_the_reload(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator('.hl-dlg input[aria-label="Name of the new tab"]').fill("Media")
        page.locator(".hl-dlg").get_by_role("button", name="Add a tab", exact=True).click()
        page.locator('.hl-dlg select[aria-label="Move Media & Entertainment to a tab"]').select_option("Media")
        self.assertEqual(self.lay_tabs(page)[-1], ["Media", ["Media & Entertainment"]])
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        self.assertRegex(self.settings_file(), r"Media & Entertainment:\s+tab: Media")
        self.assertEqual(self.file_cards()["Media & Entertainment"], ["Navidrome", "Jellyfin"], "the cards were not touched")
        self.open_layout(page)
        self.assertEqual([t[0] for t in self.lay_tabs(page)], ["Home", "Customize", "Media"])

    def test_a_tab_renamed_in_the_layout_window_carries_its_groups_along(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        box = page.locator('.hl-dlg input[aria-label="Name of the tab Home"]')
        box.fill("Main")
        box.press("Tab")
        self.assertEqual(self.lay_tabs(page)[0][0], "Main")
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        text = self.settings_file()
        self.assertEqual(len(re.findall(r"tab: Main", text)), 5, "every group of the tab, the two of links too")
        self.assertNotIn("tab: Home", text)

    def test_the_layout_window_refuses_a_second_tab_with_the_same_name_and_an_empty_name(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator(".hl-dlg").get_by_role("button", name="Add a tab", exact=True).click()
        self.assertIn("Type a name", page.locator(".hl-dlg .hl-err").text_content())
        page.locator('.hl-dlg input[aria-label="Name of the new tab"]').fill("Home")
        page.locator(".hl-dlg").get_by_role("button", name="Add a tab", exact=True).click()
        self.assertIn("already a tab called", page.locator(".hl-dlg .hl-err").text_content())
        self.assertEqual(len(self.lay_tabs(page)), 2)

    def test_the_order_of_groups_and_tabs_is_changed_with_the_buttons_and_saved(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator('.hl-dlg button[aria-label="Move Network & DNS down"]').click()
        self.assertEqual(self.lay_tabs(page)[0][1][:2], ["Files & Photos", "Network & DNS"])
        self.assertTrue(page.locator('.hl-dlg button[aria-label="Move Files & Photos up"]').is_disabled())
        page.locator('.hl-dlg button[aria-label="Move the tab Home to the right"]').click()
        self.assertEqual([t[0] for t in self.lay_tabs(page)], ["Customize", "Home"])
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        text = self.settings_file()
        self.assertLess(text.index("Customize:"), text.index("Files & Photos:"))
        self.assertLess(text.index("Files & Photos:"), text.index("Network & DNS:"))
        self.open_layout(page)
        self.assertEqual(self.lay_tabs(page)[1][1][:2], ["Files & Photos", "Network & DNS"])

    def test_a_group_can_be_shown_as_a_row_with_columns_and_another_icon(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator('.hl-dlg select[aria-label="Shape of Files & Photos"]').select_option("row")
        page.locator('.hl-dlg input[aria-label="Columns of Files & Photos"]').fill("3")
        page.locator('.hl-dlg input[aria-label="Icon of Files & Photos"]').fill("mdi-camera")
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        text = self.settings_file()
        block = text[text.index("Files & Photos:"):text.index("Media & Entertainment:")]
        self.assertIn("style: row", block)
        self.assertIn("columns: 3", block)
        self.assertIn("icon: mdi-camera", block)
        self.assertIn("style: row", block)
        self.assertNotIn("style: row", text[text.index("Network & DNS:"):text.index("Files & Photos:")], "the other groups kept their shape")

    def test_a_tab_of_links_offers_groups_in_a_row_and_keeps_the_choice(self):
        with open(self.settings, "a", encoding="utf-8") as f:
            f.write("  Entertainment:\n    tab: Links\n    icon: mdi-popcorn\n  Productivity:\n    tab: Links\n")
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        self.assertEqual(page.locator('.hl-dlg select[aria-label="Groups in a row on Home"]').count(), 0)
        per = page.locator('.hl-dlg select[aria-label="Groups in a row on Links"]')
        self.assertEqual(per.count(), 1)
        per.select_option("3")
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        self.assertRegex(self.css_file(), r"homelab groups per row[^\n]*\n[^\n]*Links[^\n]*3")
        self.open_layout(page)
        self.assertEqual(page.locator('.hl-dlg select[aria-label="Groups in a row on Links"]').input_value(), "3")

    def test_closing_the_layout_window_or_saving_it_unchanged_writes_nothing(self):
        page = self.open()
        self.edit(page)
        before = self.settings_file()
        self.open_layout(page)
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        page.wait_for_selector(".hl-dlg", state="detached", timeout=5000)
        self.assertEqual(self.settings_file(), before)
        self.open_layout(page)
        page.locator('.hl-dlg button[aria-label="Move Network & DNS down"]').click()
        page.locator(".hl-dlg").get_by_role("button", name="Cancel", exact=True).click()
        self.assertEqual(self.settings_file(), before)
        self.assertFalse(self.btn(page, "Save").is_enabled())

    def test_a_tab_without_a_group_is_not_kept_and_the_window_says_so(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator('.hl-dlg input[aria-label="Name of the new tab"]').fill("Empty")
        page.locator(".hl-dlg").get_by_role("button", name="Add a tab", exact=True).click()
        self.assertIn("not kept", page.locator(".hl-dlg .hl-ltab").last.text_content())
        page.locator('.hl-dlg select[aria-label="Shape of Files & Photos"]').select_option("row")
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        self.assertNotIn("Empty", self.settings_file())

    def test_the_layout_change_is_one_step_that_undo_in_the_panel_takes_back(self):
        page = self.open()
        self.edit(page)
        before = self.settings_file()
        self.open_layout(page)
        page.locator('.hl-dlg select[aria-label="Shape of Files & Photos"]').select_option("row")
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        self.assertNotEqual(self.settings_file(), before)
        self.undo_through_the_panel()
        self.assertEqual(self.settings_file(), before)

    def edit_group(self, page, name):
        page.locator('.hl-gedit-c[data-group="%s"]' % name).click()
        page.wait_for_selector(".hl-dlg", timeout=5000)

    def test_every_open_group_has_an_edit_group_button_and_the_customize_group_has_none(self):
        page = self.open()
        self.assertEqual(page.locator(".hl-gedit-c").count(), 0)
        self.edit(page)
        self.assertEqual(page.locator(".hl-gedit-c").evaluate_all("els => els.map(e => e.getAttribute('data-group'))"), ["Network & DNS", "Files & Photos", "Media & Entertainment"])
        bad = page.evaluate("""() => [...document.querySelectorAll('.hl-gedit-c')].map(b => { const a = b.parentNode.querySelector('.hl-gadd'), x = b.getBoundingClientRect(), y = a.getBoundingClientRect(); return x.right > y.left + 1 || !x.width; })""")
        self.assertEqual(bad, [False, False, False], "the button sits beside Add card, not on it")

    def test_a_group_is_renamed_in_its_window_with_the_cards_and_the_icon_and_color_kept(self):
        page = self.open()
        self.edit(page)
        self.edit_group(page, "Files & Photos")
        self.dlg_in(page, "Group name").fill("Photos")
        page.locator(".hl-dlg .hl-clr-sw").nth(5).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Group renamed.")
        self.assertEqual(self.file_cards()["Photos"], ["Immich", "Nextcloud"])
        self.assertNotIn("Files & Photos", self.file_cards())
        self.assertIn("mdi-folder-multiple-image", self.settings_file()[self.settings_file().index("Photos:"):])
        self.assertEqual(self.saved_colors(), {"group:Photos": "#3e63dd"})

    def test_the_icon_of_a_group_is_changed_in_its_window(self):
        page = self.open()
        self.edit(page)
        self.edit_group(page, "Network & DNS")
        page.locator('.hl-dlg input[aria-label="Icon"]').fill("mdi-router")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Group saved.")
        text = self.settings_file()
        self.assertIn("icon: mdi-router", text[text.index("Network & DNS:"):text.index("Files & Photos:")])

    def test_a_group_is_removed_after_the_question_and_undo_brings_it_back(self):
        page = self.open()
        self.edit(page)
        before = self.file_cards()
        self.edit_group(page, "Media & Entertainment")
        page.locator(".hl-dlg").get_by_role("button", name="Remove the group", exact=True).first.click()
        self.assertIn("2 cards", page.locator(".hl-dlg .hl-confirm").text_content())
        self.assertEqual(self.file_cards(), before, "nothing is removed before the answer")
        page.locator(".hl-dlg .hl-confirm").get_by_role("button", name="Keep it", exact=True).click()
        self.assertEqual(self.file_cards(), before)
        page.locator(".hl-dlg").get_by_role("button", name="Remove the group", exact=True).first.click()
        page.locator(".hl-dlg .hl-confirm").get_by_role("button", name="Remove the group", exact=True).click()
        self.wait_again(page, "Group removed.")
        self.assertNotIn("Media & Entertainment", self.file_cards())
        self.undo_through_the_panel()
        self.assertEqual(self.file_cards(), before)

    def test_a_group_name_that_is_empty_is_refused_and_nothing_is_written(self):
        page = self.open()
        self.edit(page)
        before = self.file_cards()
        self.edit_group(page, "Network & DNS")
        self.dlg_in(page, "Group name").fill("")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.assertIn("Type a name", page.locator(".hl-dlg .hl-err").text_content())
        self.assertEqual(self.file_cards(), before)

    def test_a_group_window_without_changes_closes_without_writing(self):
        page = self.open()
        self.edit(page)
        before = (self.file_cards(), self.settings_file())
        self.edit_group(page, "Network & DNS")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        page.wait_for_selector(".hl-dlg", state="detached", timeout=5000)
        self.assertEqual((self.file_cards(), self.settings_file()), before)

    def test_a_card_is_moved_to_another_group_from_its_window_and_the_group_can_be_new(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Tailscale").click()
        page.locator('.hl-dlg select[aria-label="Group"]').select_option("Files & Photos")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        self.assertEqual(self.file_cards()["Files & Photos"][-1], "Tailscale")
        self.assertEqual(self.file_cards()["Network & DNS"], ["AdGuard Home"])
        self.pencil(page, "Nextcloud").click()
        page.locator('.hl-dlg select[aria-label="Group"]').select_option("__new")
        page.locator('.hl-dlg input[aria-label="New group name"]').fill("Cloud")
        page.locator('.hl-dlg select[aria-label="Tab for the new group"]').select_option("Customize")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        self.assertEqual(self.file_cards()["Cloud"], ["Nextcloud"])
        text = self.settings_file()
        self.assertRegex(text, r"Cloud:\s+tab: Customize")

    def test_a_new_group_needs_a_name_before_the_card_is_moved(self):
        page = self.open()
        self.edit(page)
        before = self.file_cards()
        self.pencil(page, "Tailscale").click()
        page.locator('.hl-dlg select[aria-label="Group"]').select_option("__new")
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.assertIn("Type a name for the new group", page.locator(".hl-dlg .hl-err").text_content())
        self.assertEqual(self.file_cards(), before)

    def test_add_card_can_put_the_new_card_into_a_new_group(self):
        page = self.open()
        self.edit(page)
        page.locator(".services-group:has(#tailscale-card) > .hl-gadd").click()
        page.wait_for_selector(".hl-dlg", timeout=5000)
        page.locator('.hl-dlg select[aria-label="Group"]').select_option("__new")
        page.locator('.hl-dlg input[aria-label="New group name"]').fill("Tools")
        self.dlg_in(page, "Name").fill("Paperless")
        self.dlg_in(page, "Address").fill("http://192.168.1.5:9")
        page.locator(".hl-dlg").get_by_role("button", name="Add the card", exact=True).click()
        self.wait_again(page, "Card added.")
        self.assertEqual(self.file_cards()["Tools"], ["Paperless"])

    def test_the_restore_button_asks_first_and_then_puts_the_cards_back_as_one_step(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator(".hl-dlg").get_by_role("button", name="Put HomeLab's Cards Back", exact=True).click()
        page.wait_for_selector(".hl-dlg", timeout=5000)
        self.assertEqual(page.locator(".hl-dlg h2, .hl-dlg .hl-title").first.text_content().strip(), "Put HomeLab's cards back?")
        before = (self.file_cards(), self.settings_file())
        page.locator(".hl-dlg").get_by_role("button", name="Cancel", exact=True).click()
        self.assertEqual((self.file_cards(), self.settings_file()), before)
        self.open_layout(page)
        page.locator(".hl-dlg").get_by_role("button", name="Put HomeLab's Cards Back", exact=True).click()
        page.locator(".hl-dlg").get_by_role("button", name="Put Them Back", exact=True).click()
        self.wait_again(page, "HomeLab's cards are back.")
        self.assertEqual(self.errors, [])

    def test_the_bridge_passes_the_group_layout_and_restore_actions_and_nothing_else(self):
        page = self.open()
        self.edit(page)
        got = self.bridge(page, "group", group={"op": "rename", "group": "Network & DNS", "to": "X", "evil": "1"})
        self.assertTrue(got.get("ok"), got)
        self.assertEqual(self.file_cards()["X"], ["Tailscale", "AdGuard Home"], "the fields of the dialog are used, an extra one is dropped")
        self.assertNotIn("evil", self.hp_file("services.yaml"))
        refused = self.bridge(page, "group", group={"op": "explode", "group": "Network & DNS"})
        self.assertFalse(refused.get("ok"))
        self.assertEqual(self.bridge(page, "layout", tabs="no").get("ok"), False)
        self.assertNotEqual(self.bridge(page, "nothing").get("ok"), True, "an action that is not on the list gets no go")
        self.assertIn("X", self.file_cards())


if __name__ == "__main__":
    unittest.main()
