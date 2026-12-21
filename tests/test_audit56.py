"""Fixes after the user's report on sizes (edit-mode-56): cards that fill an empty space, heights that do not follow the neighbours, and sizes that follow the pointer to the pixel."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402

NAV, JF = "#navidrome-card", "#jellyfin-card"
GRAPH = "#hl-graphs [data-hl-graph^='%s']"
NET = ".services-group[data-hl-group='Network & DNS']"
FILES = ".services-group[data-hl-group='Files & Photos']"


class Audit56(base.EditMode):
    def box(self, page, selector):
        return page.locator(selector).first.evaluate("e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, h: r.height }; }")

    def test_a_group_given_a_height_leaves_the_group_beside_it_alone(self):
        page = self.open(1440)
        self.edit(page)
        a = self.box(page, FILES)["h"]
        self.pull(page, NET + " > .hl-rz-s", 0, 90)
        self.assertGreater(self.box(page, NET)["h"], 120)
        self.assertLess(abs(self.box(page, FILES)["h"] - a), 1.5)

    def test_the_size_follows_the_pointer_to_the_pixel(self):
        page = self.open(1440)
        self.edit(page)
        before = self.box(page, NET)["w"]
        x, y = self.centre(page, NET + " > .hl-rz-e")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 6, y, steps=2)
        page.mouse.move(x + 6 + 13, y, steps=2)
        held = self.box(page, NET)["w"]
        page.mouse.up()
        self.assertLess(abs(held - (before + 13)), 1.5, "13 px of pull is 13 px of width, not a step of 20")
        page.mouse.move(x, y)
        h0 = self.box(page, FILES)["h"]
        gx, gy = self.centre(page, FILES + " > .hl-rz-s")
        box = page.locator(FILES + " > .hl-rz-s").first.bounding_box()
        gx = box["x"] + box["width"] / 4
        page.mouse.move(gx, gy)
        page.mouse.down()
        page.mouse.move(gx, gy + 7, steps=2)
        page.mouse.move(gx, gy + 7 + 9, steps=2)
        self.assertLess(abs(self.box(page, FILES)["h"] - (h0 + 9)), 1.5)
        page.mouse.up()


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_") and n not in vars(Audit56)]:
    setattr(Audit56, _n, None)
