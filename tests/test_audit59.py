"""Fixes after the video of run 19 (edit-mode-59): the side by side media group on the real page does not hold its cards to one height, and a card pulled to the end of its row fills the room that is left."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402

NAV, JF = "#navidrome-card", "#jellyfin-card"


class Audit59(base.EditMode):
    def side(self, page):
        # The class the real page has while Jellyfin sits beside Navidrome; its rules make both cards stretch to one height.
        page.evaluate("() => document.documentElement.classList.add('hl-jf-side')")

    def box(self, page, selector):
        return page.locator(selector).first.evaluate("e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, h: r.height }; }")

    def test_a_taller_player_card_does_not_stretch_the_card_beside_it(self):
        page = self.open(1440)
        self.side(page)
        self.edit(page)
        j0 = self.box(page, JF)["h"]
        self.pull(page, NAV + " > .hl-rz-s", 0, 500)
        self.assertGreater(self.box(page, NAV)["h"], j0 + 50)
        self.assertLess(abs(self.box(page, JF)["h"] - j0), 2, "Jellyfin keeps its own height")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.side(page)
        self.assertLess(abs(self.box(page, JF)["h"] - j0), 2, "and after Save")

    def test_a_card_pulled_to_the_end_of_its_row_fills_the_room_beside_the_other_card(self):
        page = self.open(1440)
        self.side(page)
        self.edit(page)
        self.pull(page, NAV + " > .hl-rz-e", -240, 0)
        n = self.box(page, NAV)
        j = self.box(page, JF)
        row_right = page.locator(JF).first.evaluate("e => e.parentNode.getBoundingClientRect().right")
        # The pointer ends a few pixels past the end of the row: the card fills the room and stays beside the other.
        self.pull(page, JF + " > .hl-rz-e", row_right - j["r"] + 6, 0)
        j2 = self.box(page, JF)
        self.assertLess(abs(j2["r"] - row_right), 2, "it reaches the end of the row")
        self.assertLess(abs(j2["l"] - n["r"]), 20, "and stays next to the first card")
        # Far past the end it takes the whole row and drops below.
        self.pull(page, JF + " > .hl-rz-e", 120, 0)
        self.assertLess(abs(self.box(page, JF)["l"] - n["l"]), 4, "a long pull takes the whole row")


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_") and n not in vars(Audit59)]:
    setattr(Audit59, _n, None)
