"""Your own themes: a picture of a theme needs a restart of Homepage before it is served, and deleting a theme never takes away the picture the dashboard is using."""
import os
import unittest

import helpers

SETTINGS = """title: Home Lab
layout:
  Customize:
    tab: Customize
"""


class MyThemes(unittest.TestCase):
    def setUp(self):
        self.p = helpers.panel()
        os.makedirs(self.p.IMAGES, exist_ok=True)
        with open(os.path.join(self.p.IMAGES, "mine.jpg"), "wb") as f:
            f.write(b"\xff\xd8\xff")
        self.write_settings(SETTINGS)
        for t in self.p.mythemes_load():
            self.p.api_mytheme({"op": "delete", "id": t["id"]})
        self.restarts = []
        self.p.restart_homepage = lambda: self.restarts.append(1) or True

    def write_settings(self, text):
        with open(self.p.SETTINGS, "w") as f:
            f.write(text)

    def make(self, image):
        self.count = getattr(self, "count", 0) + 1
        bg = {"image": image, "blur": "none", "saturate": 100, "brightness": 100, "opacity": 100}
        return self.p.api_mytheme({"op": "create", "name": "Movie Night %d" % self.count, "parts": ["background"], "background": bg})

    def test_a_theme_with_a_picture_on_this_machine_restarts_homepage_so_the_copy_is_served(self):
        r = self.make("/images/mine.jpg")
        self.assertTrue(r["restarting"])
        self.assertEqual(len(self.restarts), 1)
        self.assertTrue(os.path.isfile(os.path.join(self.p.IMAGES, "theme-%s.jpg" % r["id"])))

    def test_a_theme_with_a_picture_from_the_web_or_without_one_does_not_restart_homepage(self):
        self.assertFalse(self.make("https://example.test/pic.jpg")["restarting"])
        self.assertEqual(self.restarts, [])

    def test_deleting_a_theme_removes_its_picture_unless_the_dashboard_uses_it(self):
        r = self.make("/images/mine.jpg")
        copy = os.path.join(self.p.IMAGES, "theme-%s.jpg" % r["id"])
        self.write_settings(SETTINGS + "\nbackground:\n  image: '/images/theme-%s.jpg'\n" % r["id"])
        self.p.api_mytheme({"op": "delete", "id": r["id"]})
        self.assertTrue(os.path.isfile(copy), "the dashboard still shows it")
        r2 = self.make("/images/mine.jpg")
        copy2 = os.path.join(self.p.IMAGES, "theme-%s.jpg" % r2["id"])
        self.p.api_mytheme({"op": "delete", "id": r2["id"]})
        self.assertFalse(os.path.exists(copy2), "an unused copy is removed")


class LookWithoutATheme(unittest.TestCase):
    def test_the_look_that_a_reset_leaves_is_accepted_so_sliders_and_save_still_work(self):
        p = helpers.panel()
        self.assertEqual(p.look_clean({"theme": p.LOOK_DEFAULT["theme"], "radius": 20})["radius"], 20)
        with self.assertRaises(p.Fail):
            p.look_clean({"theme": "../nothing"})


class DriveNames(unittest.TestCase):
    def test_a_server_name_saved_earlier_is_dropped_and_the_drive_names_are_kept(self):
        p = helpers.panel()
        got = p.names_clean({"homelab": "Basement Box", "main": "Photos", "backup": "Backup Pool"})
        self.assertEqual(got, {"main": "Photos"})
        self.assertEqual(p.names_clean({"homelab": "Basement Box"}), {})
        with self.assertRaises(p.Fail):
            p.names_clean({"nothing": "x"})


if __name__ == "__main__":
    unittest.main()
