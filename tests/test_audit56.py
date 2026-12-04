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

    def test_the_header_row_of_the_downloaders_keeps_the_whole_row_when_a_card_below_it_gets_a_width(self):
        page = self.open(1440)
        page.evaluate("""() => document.querySelector('#navidrome-card').parentNode.insertAdjacentHTML('afterbegin', '<li id="downloaders-card" class="service" data-name="Downloaders"><div class="service-card"><a href="#">Downloaders</a></div></li><li id="metube-card" class="service" data-name="Metube"><div class="service-card"><a href="#">Metube</a></div></li>')""")
        self.edit(page)
        self.pull(page, NAV + " > .hl-rz-e", -240, 0)
        head, n, j = self.box(page, "#downloaders-card"), self.box(page, NAV), self.box(page, JF)
        row = page.locator(NAV).evaluate("e => e.parentNode.getBoundingClientRect().width")
        self.assertGreater(head["w"], row - 4, "the header still has the whole row")
        self.assertLess(page.locator("#downloaders-card").evaluate("e => e.getBoundingClientRect().top"), page.locator(NAV).evaluate("e => e.getBoundingClientRect().top"))
        self.assertLess(abs(j["l"] - n["r"]), 20, "the two cards below it are side by side")

    def test_the_items_a_taller_item_stretched_keep_their_height_when_one_item_of_the_row_is_given_a_height(self):
        page = self.open(1400)
        self.three_columns(page)
        page.evaluate("() => { const c = document.querySelector('#tailscale-card .service-card'); c.style.minHeight = '160px'; }")
        self.edit(page)
        a0, t0 = self.box(page, "#adguard-card")["h"], self.box(page, "#tailscale-card")["h"]
        self.assertGreater(a0, 120, "the card beside the tall one is stretched")
        self.pull(page, "#tailscale-card > .hl-rz-s", 0, 60)
        self.assertGreater(self.box(page, "#tailscale-card")["h"], t0 + 50)
        self.assertLess(abs(self.box(page, "#adguard-card")["h"] - a0), 2, "the card that was stretched keeps the height it had")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertGreater(self.saved_sizes()["card:adguard-card"]["h"], 120, "and its height is saved with the other")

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

    def test_tiles_with_a_margin_below_their_box_keep_exactly_their_height_beside_a_tile_that_is_given_one(self):
        page = self.open(1400)
        page.add_style_tag(content=".service-card { height: auto !important; margin-bottom: 8px; }")
        page.evaluate("""() => {
          const ul = document.querySelector('.services-group ul.services-list');
          ul.className = 'services-list grid grid-cols-1 md:grid-cols-4';
          ul.setAttribute('style', 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:8px');
          const mk = (id, t, tall) => '<li id="' + id + '" class="service" data-name="' + t + '"><div class="service-card"><div class="service-block"><div class="service-block-value">1</div><div class="service-block-label">' + t + '</div></div>' + (tall ? '<div style="height:120px"></div>' : '') + '</div></li>';
          ul.innerHTML = mk('stat-lastbackup', 'Last', 0) + mk('stat-containers', 'Cont', 0) + mk('stat-updates', 'Upd', 0) + mk('stat-folders', 'Fold', 1);
        }""")
        self.edit(page)
        ids = ["stat-lastbackup", "stat-containers", "stat-updates", "stat-folders"]
        heights = lambda: page.evaluate("(ids) => ids.map(i => document.getElementById(i).getBoundingClientRect().height)", ids)
        h0 = heights()
        page.evaluate("() => document.getElementById('stat-lastbackup').scrollIntoView({block: 'center'})")
        self.pull(page, "#stat-lastbackup > .hl-rz-s", 0, 60)
        h1 = heights()
        self.assertLess(abs(h1[0] - (h0[0] + 60)), 2, "the pulled tile follows the pointer")
        for i in (1, 2, 3):
            self.assertLess(abs(h1[i] - h0[i]), 1.5, "the tiles beside it keep exactly the height they showed")
        self.pull(page, "#stat-lastbackup > .hl-rz-s", 0, -60)
        h2 = heights()
        self.assertLess(abs(h2[0] - h0[0]), 2, "and it can be made as small as it was")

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
