"""The Customize panel's screens, in a real browser against the real panel server: Upload and Backups have tabs of their own, the panel opens on Layout and has no Look screen. Needs Python Playwright and a Chromium browser, and is
skipped without them."""
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request

import helpers

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None

PASSWORD = "test-password-123"


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


@unittest.skipUnless(sync_playwright, "Python Playwright is not installed")
class PanelScreens(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.mkdtemp(prefix="hlp-screens-")
        hp = os.path.join(cls.dir, "homepage-config")
        shutil.copytree(os.path.join(helpers.ROOT, "homepage-config"), hp, ignore=shutil.ignore_patterns("images", "__pycache__"))
        cls.port = free_port()
        env = dict(os.environ, HLP_HOME=cls.dir, HOMELAB_HOMEPAGE_DIR=hp, HLP_STATE=os.path.join(cls.dir, "state"), HLP_UI=os.path.join(helpers.ROOT, "panel", "ui"),
                   HLP_PORT=str(cls.port), HLP_NO_DOCKER="1", HLP_COOKIE_PLAIN="1", HLP_SHIPPED=os.devnull,
                   HLP_DRIVES=os.path.join(helpers.ROOT, "scripts", "drives"))
        os.makedirs(env["HLP_STATE"], exist_ok=True)
        script = os.path.join(helpers.ROOT, "scripts", "homelab-panel")
        subprocess.run([sys.executable, script, "set-password", "--stdin"], input=PASSWORD + "\n", text=True, env=env, check=True, capture_output=True)
        cls.server = subprocess.Popen([sys.executable, script, "serve"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                urllib.request.urlopen("http://127.0.0.1:%d/api/session" % cls.port, timeout=1).read()
                break
            except OSError:
                time.sleep(0.2)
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
        cls.server.terminate()
        cls.server.wait(10)
        shutil.rmtree(cls.dir, True)

    def open(self, view, width=1300):
        page = self.browser.new_context(viewport={"width": width, "height": 800}).new_page()
        self.addCleanup(page.context.close)
        self.errors = []
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        base = "http://127.0.0.1:%d/" % self.port
        page.goto(base + "#" + view)
        page.fill("input[type=password]", PASSWORD)
        page.keyboard.press("Enter")
        page.wait_for_selector("nav.tabs", timeout=10000)
        page.goto(base + "#" + view)
        page.reload()
        page.wait_for_selector("nav.tabs")
        return page

    def tabs(self, page):
        return page.locator("nav.tabs button").all_inner_texts()

    def test_upload_and_backups_have_their_own_tabs(self):
        page = self.open("drives")
        self.assertEqual(self.tabs(page), ["Layout", "Cards", "Drives", "Upload", "Backups", "Updates"])
        page.wait_for_timeout(800)
        heads = page.locator("h2").all_inner_texts()
        self.assertFalse([t for t in heads if t.startswith("Upload") or t.startswith("Backups")], "the Drives tab no longer holds them: %s" % heads)
        page.get_by_role("tab", name="Upload").click()
        page.wait_for_selector("h2:has-text('Upload')")
        page.get_by_role("tab", name="Backups").click()
        page.wait_for_selector("h2:has-text('Backups')")
        self.assertEqual(page.evaluate("location.hash"), "#backups")
        self.assertEqual(self.errors, [])

    def test_screens_that_act_at_once_have_no_save_or_undo(self):
        page = self.open("upload")
        names = page.locator("header.top button").all_inner_texts()
        self.assertNotIn("Save", names)
        self.assertNotIn("Undo", names)
        page.get_by_role("tab", name="Layout").click()
        names = page.locator("header.top button").all_inner_texts()
        self.assertIn("Save", names)
        self.assertIn("Undo", names)

    def test_the_panel_has_no_look_screen_and_opens_on_layout(self):
        page = self.open("look")
        self.assertEqual(self.tabs(page), ["Layout", "Cards", "Drives", "Upload", "Backups", "Updates"])
        self.assertEqual(page.evaluate("location.hash"), "#layout", "an old #look address falls back to Layout")
        self.assertEqual(page.locator("nav.lookmenu, .substrip, #mock, section.lookpane").count(), 0)
        page.evaluate("sessionStorage.setItem('hlp-view', 'look'); sessionStorage.setItem('hlp-draft', '{}')")
        page.goto("http://127.0.0.1:%d/" % self.port)
        page.wait_for_selector("nav.tabs")
        self.assertEqual(page.locator("nav.tabs button[aria-selected=true]").all_inner_texts(), ["Layout"])
        self.assertEqual(self.errors, [])

    def test_on_a_phone_the_tabs_fit_without_a_look_menu(self):
        page = self.open("layout", width=390)
        self.assertEqual(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), True)
        self.assertEqual(page.locator(".stickytop .substrip").count(), 0)


if __name__ == "__main__":
    unittest.main()
