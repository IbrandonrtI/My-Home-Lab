"""The Edit Links box is gone (Edit mode on the dashboard replaced it): an upgrade takes its group out of the layout of settings.yaml once, leaves every other group where it is, and the shipped files no longer have it."""
import os
import re
import unittest

import helpers

SETTINGS = """title: Home Lab
layout:
  Network & DNS:
    tab: Home
    icon: mdi-lan
  Edit Links:
    tab: Links
    icon: mdi-pencil-box-multiple
    style: row
    columns: 1
  Entertainment:
    tab: Links
    icon: mdi-popcorn
  Customize:
    tab: Customize
    icon: mdi-tune
"""


class EditLinksGone(unittest.TestCase):
    def setUp(self):
        self.m = helpers.installer()

    def test_the_group_leaves_the_layout_once_and_the_others_stay(self):
        out, seen = self.m.layout_drop_linkedit(SETTINGS, [])
        self.assertNotIn("Edit Links", out)
        self.assertNotIn("mdi-pencil-box-multiple", out)
        for name in ("Network & DNS", "Entertainment", "Customize"):
            self.assertIn("  %s:\n" % name, out)
        self.assertEqual(out, SETTINGS.replace("  Edit Links:\n    tab: Links\n    icon: mdi-pencil-box-multiple\n    style: row\n    columns: 1\n", ""))
        self.assertIn("~linkedit-gone", seen)

    def test_it_runs_once_so_a_group_with_that_name_made_later_is_left_alone(self):
        out, seen = self.m.layout_drop_linkedit(SETTINGS, ["~linkedit-gone"])
        self.assertEqual(out, SETTINGS)
        self.assertEqual(seen, ["~linkedit-gone"])

    def test_a_layout_without_the_group_only_gets_the_note(self):
        clean = SETTINGS.replace("  Edit Links:\n    tab: Links\n    icon: mdi-pencil-box-multiple\n    style: row\n    columns: 1\n", "")
        out, seen = self.m.layout_drop_linkedit(clean, ["x"])
        self.assertEqual(out, clean)
        self.assertEqual(seen, ["x", "~linkedit-gone"])

    def test_a_settings_file_without_a_layout_is_not_touched(self):
        out, _ = self.m.layout_drop_linkedit("title: Home Lab\n", [])
        self.assertEqual(out, "title: Home Lab\n")

    def test_the_shipped_files_have_no_edit_links_and_no_link_editor_card(self):
        for name in ("services.yaml", "settings.yaml", "custom.css", "custom.js"):
            with open(os.path.join(helpers.ROOT, "homepage-config", name), encoding="utf-8") as f:
                text = f.read()
            self.assertIsNone(re.search(r"Edit Links|linkedit|only=links", text), name)

    def test_the_layout_that_is_completed_never_brings_the_group_back(self):
        out, seen = self.m.layout_complete(SETTINGS, ["Network & DNS", "Edit Links"], ["Entertainment"], ["Edit Links"])
        self.assertEqual(out.count("Edit Links:"), 1, "a group that is known is not added a second time")
        gone, _ = self.m.layout_drop_linkedit(out, seen)
        again, _ = self.m.layout_complete(gone, ["Network & DNS", "Edit Links"], ["Entertainment"], seen)
        self.assertNotIn("Edit Links", again, "it was offered before, so it is not added again")


if __name__ == "__main__":
    unittest.main()
