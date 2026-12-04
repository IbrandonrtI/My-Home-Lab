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

    def test_the_card_beside_a_narrowed_card_moves_next_to_it_and_either_card_can_fill_the_room(self):
        page = self.open(1440)
        self.edit(page)
        start = self.box(page, NAV)
        self.pull(page, NAV + " > .hl-rz-e", -240, 0)
        n = self.box(page, NAV)
        j = self.box(page, JF)
        self.assertLess(n["w"], start["w"] - 200)
        self.assertLess(abs(j["l"] - n["r"]), 20, "no empty space is left between the two cards")
        # The second card is pulled wider: it takes the room.
        self.pull(page, JF + " > .hl-rz-e", 200, 0)
        self.assertGreater(self.box(page, JF)["w"], j["w"] + 150)
        # The first card is pulled wider again, as far as the row allows.
        self.pull(page, NAV + " > .hl-rz-e", 120, 0)
        self.assertGreater(self.box(page, NAV)["w"], n["w"] + 100)

    def test_the_same_holds_after_the_sizes_are_saved(self):
        page = self.open(1440)
        self.edit(page)
        self.pull(page, NAV + " > .hl-rz-e", -240, 0)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        fresh = self.open(1440)
        fresh.wait_for_selector(NAV, state="attached")
        fresh.add_style_tag(content=self.saved_css())
        fresh.wait_for_timeout(300)
        self.assertLess(abs(self.box(fresh, JF)["l"] - self.box(fresh, NAV)["r"]), 20)

    def test_a_chart_given_a_height_leaves_the_chart_beside_it_alone_and_can_be_made_smaller_again(self):
        page = self.open(1440, "stats.html")
        page.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        self.edit(page)
        before = {k: self.box(page, GRAPH % k)["h"] for k in ("temp", "plays")}
        self.pull(page, GRAPH % "temp" + " > .hl-rz-s", 0, 120)
        self.assertGreater(self.box(page, GRAPH % "temp")["h"], before["temp"] + 100)
        self.assertLess(abs(self.box(page, GRAPH % "plays")["h"] - before["plays"]), 1.5, "the chart beside it keeps its height")
        self.pull(page, GRAPH % "temp" + " > .hl-rz-s", 0, -200)
        self.assertLess(abs(self.box(page, GRAPH % "temp")["h"] - before["temp"]), 1.5, "it can be pulled back to its own size")

    def test_a_saved_height_also_leaves_the_chart_beside_it_alone(self):
        page = self.open(1440, "stats.html")
        page.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        self.edit(page)
        before = self.box(page, GRAPH % "plays")["h"]
        self.pull(page, GRAPH % "temp" + " > .hl-rz-s", 0, 120)
        tall = self.box(page, GRAPH % "temp")["h"]
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        fresh = self.open(1440, "stats.html")
        fresh.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        fresh.add_style_tag(content=self.saved_css())
        fresh.wait_for_timeout(300)
        self.assertLess(abs(self.box(fresh, GRAPH % "temp")["h"] - tall), 1.5)
        self.assertLess(abs(self.box(fresh, GRAPH % "plays")["h"] - before), 1.5)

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
