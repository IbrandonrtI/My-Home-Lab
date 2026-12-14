"""The grid editor (preview) of Edit mode: GridStack lays out the cards of each group on the Stats tab, and the panel saves the result as plain CSS Grid rules."""
import os
import re
import shutil
import time
import unittest

import test_edit_mode as base


class GridEditor(base.EditMode):
    def grid(self, page):
        self.btn(page, "Edit").click()
        frame = page.frame_locator("#hl-edit-bridge")
        try:
            page.wait_for_selector("html.hl-editing", timeout=2500)
        except Exception:
            frame.locator("input[type=password]").fill(base.PASSWORD)
            frame.locator("input[type=password]").press("Enter")
            page.wait_for_selector("html.hl-editing", timeout=15000)
        if self.btn(page, "Grid editor (preview)").count():
            self.btn(page, "Grid editor (preview)").click()
        page.wait_for_selector("html.hl-gridon", timeout=15000)
        page.wait_for_timeout(500)

    def open(self, width=1200, name="index.html"):
        page = super().open(width, name)
        page.add_init_script("document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.services-list { margin: 8px 0 1px; }'; document.head.appendChild(s); });")
        page.reload()
        page._hl_cdp = page.context.new_cdp_session(page)
        page._hl_cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
        return page

    def boxes(self, page, ids=None):
        return page.evaluate("""(ids) => { const out = {}; for (const e of document.querySelectorAll('li.service[id]')) { if (ids && !ids.includes(e.id)) continue;
            const c = e.firstElementChild.getBoundingClientRect(); out[e.id] = [c.left, c.top + scrollY, c.width, c.height].map(Math.round); } return out; }""", ids)

    def edge(self, page, cid, side):
        box = page.locator("#%s .ui-resizable-%s" % (cid, side)).first.bounding_box()
        return box["x"] + box["width"] / 4, box["y"] + box["height"] / 2

    def pull_edge(self, page, cid, side, dx, dy, steps=10):
        page.evaluate("(i) => document.getElementById(i).scrollIntoView({ block: 'center' })", cid)
        page.wait_for_timeout(100)
        x, y = self.edge(page, cid, side)
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, steps + 1):
            page.mouse.move(x + dx * i / steps, y + dy * i / steps)
            page.wait_for_timeout(15)
        page.mouse.up()
        page.wait_for_timeout(450)

    def rel(self, boxes):
        """The boxes with the top of the first one taken as zero (Edit mode adds a row of buttons above a group, which moves everything down by the same amount)."""
        top = min(b[1] for b in boxes.values())
        return {k: [v[0], v[1] - top, v[2], v[3]] for k, v in boxes.items()}

    def node(self, page, cid):
        return page.evaluate("(i) => { const n = document.getElementById(i).gridstackNode; return [n.x, n.y, n.w, n.h, !!n.locked]; }", cid)

    def move(self, page, src, dx, dy, steps=12):
        x, y = self.centre(page, src)
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, steps + 1):
            page.mouse.move(x + dx * i / steps, y + dy * i / steps)
            page.wait_for_timeout(20)
        page.mouse.up()
        page.mouse.move(2, 2)
        page.wait_for_timeout(450)

    def overlaps(self, page, group):
        r = page.evaluate("(ids) => ids.map(i => { const n = document.getElementById(i).gridstackNode; return [n.x, n.y, n.w, n.h]; })", group)
        return [(a, b) for i, a in enumerate(r) for b in r[i + 1:] if a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]]

    def room(self, page):
        """Both cards of Files & Photos are made narrower, so there is room beside them."""
        self.pull_edge(page, "immich-card", "e", -300, 0)
        self.pull_edge(page, "nextcloud-card", "e", -300, 0)

    def save(self, page):
        self.btn(page, "Save").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-editing')", timeout=15000)

    def publish_css(self):
        """The test page is served from its own copy of custom.css, so the saved file is copied there, and the shipped one is put back afterwards."""
        saved = os.path.join(os.path.dirname(self.services), "custom.css")
        for _ in range(100):
            with open(saved) as f:
                if "homelab grid" in f.read():
                    break
            time.sleep(0.1)
        shutil.copy(saved, os.path.join(self.web, "custom.css"))
        self.addCleanup(shutil.copy, os.path.join(base.helpers.ROOT, "homepage-config", "custom.css"), os.path.join(self.web, "custom.css"))

    def reload(self, page):
        """Reloads the page with the browser cache emptied, so the stylesheet that was just saved is the one that is used."""
        page._hl_cdp.send("Network.clearBrowserCache")
        page.reload()
        page.wait_for_selector("#hl-editbtn", state="attached")
        page.wait_for_timeout(500)

    def grid_marks(self):
        return dict(re.findall(r"/\* grid:([^|*]+)\|([^*]*) \*/", self.saved_css()))

    def test_a_dragged_card_stays_under_the_pointer_when_the_page_is_scrolled(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        page.evaluate("document.getElementById('inner_wrapper').scrollTop = 500")
        page.wait_for_timeout(200)
        x, y = self.centre(page, "#immich-card .hl-cgrip")
        start = self.boxes(page, ["immich-card"])["immich-card"]
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 13):
            page.mouse.move(x + 20 * i, y + 5 * i)
            page.wait_for_timeout(20)
        now = self.boxes(page, ["immich-card"])["immich-card"]
        page.mouse.up()
        page.mouse.move(2, 2)
        self.assertTrue(abs(now[0] - (start[0] + 240)) <= 30 and abs(now[1] - (start[1] + 60)) <= 30, (start, now))

    def test_dragging_a_tall_card_down_does_not_scroll_the_page_away(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        page.evaluate("""() => { const w = document.getElementById('inner_wrapper'), r = document.getElementById('immich-card').getBoundingClientRect(); w.scrollTop += r.bottom - innerHeight + 20; }""")
        page.wait_for_timeout(200)
        top = page.evaluate("document.getElementById('inner_wrapper').scrollTop")
        before = self.node(page, "immich-card")
        x, y = self.centre(page, "#immich-card .hl-cgrip")
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 11):
            page.mouse.move(x, y + 20 * i)
            page.wait_for_timeout(40)
        page.wait_for_timeout(500)
        page.mouse.up()
        page.mouse.move(2, 2)
        page.wait_for_timeout(450)
        after = self.node(page, "immich-card")
        self.assertLessEqual(abs((after[1] - before[1]) - 20), 3, (before, after))
        self.assertLessEqual(abs(page.evaluate("document.getElementById('inner_wrapper').scrollTop") - top), 30)

    def test_the_handle_and_the_buttons_of_every_card_are_on_top_and_the_top_edge_stays_free(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        page.add_style_tag(content=".hl-gtools { display: flex !important; }")
        ids = page.evaluate("[...document.querySelectorAll('ul.grid-stack > li[id]')].filter(l => l.getBoundingClientRect().width > 0).map(l => l.id)")
        self.assertGreaterEqual(len(ids), 4)
        for cid in ids:
            page.evaluate("(i) => document.getElementById(i).scrollIntoView({ block: 'center' })", cid)
            page.wait_for_timeout(80)
            names = page.evaluate("""(i) => { const li = document.getElementById(i), at = (e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); };
                const n = li.querySelector('.ui-resizable-n').getBoundingClientRect(), top = document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2);
                return { grip: at(li.querySelector('.hl-cgrip')), tools: [...li.querySelectorAll('.hl-gtool')].map(at), edge: !!top && top.classList.contains('ui-resizable-n') }; }""", cid)
            self.assertTrue(names["grip"] and all(names["tools"]) and names["edge"], (cid, names))

    def test_a_saved_grid_leaves_the_list_where_homepage_put_it(self):
        page = self.open(1440, "stats.html")
        before = page.evaluate("""() => { const u = document.getElementById('immich-card').parentNode, r = u.getBoundingClientRect(), h = u.closest('.services-group').firstElementChild.getBoundingClientRect(); return [r.top - h.bottom, 0, getComputedStyle(u).marginTop]; }""")
        self.grid(page)
        self.room(page)
        self.move(page, "#nextcloud-card .hl-cgrip", 200, -40)
        self.save(page)
        self.publish_css()
        self.reload(page)
        after = page.evaluate("""() => { const u = document.getElementById('immich-card').parentNode, r = u.getBoundingClientRect(), h = u.closest('.services-group').firstElementChild.getBoundingClientRect();
            const cards = [...u.children].map(l => l.firstElementChild.getBoundingClientRect());
            return [r.top - h.bottom, 0, getComputedStyle(u).marginTop, Math.min(...cards.map(c => c.top)) - r.top, r.bottom - Math.max(...cards.map(c => c.bottom))]; }""")
        self.assertEqual(before[2], after[2])
        self.assertLessEqual(abs(before[0] - after[0]), 1, (before, after))
        self.assertGreaterEqual(after[3], -1, after)
        self.assertLessEqual(abs(after[4]), 1, after)

    def test_the_grid_starts_only_when_it_is_chosen_and_the_classic_editor_comes_back(self):
        page = self.open(1440, "stats.html")
        self.edit(page)
        self.assertFalse(page.evaluate("document.documentElement.classList.contains('hl-gridon')"))
        self.assertGreater(page.locator(".hl-rz").count(), 0)
        before = self.boxes(page)
        self.btn(page, "Grid editor (preview)").click()
        page.wait_for_selector("html.hl-gridon")
        page.wait_for_timeout(500)
        self.assertEqual(page.locator("ul.grid-stack").count(), 2)
        for cid, b in before.items():
            now = self.boxes(page, [cid])[cid]
            if cid != "stat-one":
                self.assertTrue(abs(now[0] - b[0]) <= 8 and abs(now[2] - b[2]) <= 10 and abs(now[1] - b[1]) <= 3, (cid, b, now))
        self.btn(page, "Classic editor").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-gridon')")
        self.assertEqual(page.locator("ul.grid-stack, .ui-resizable-handle, .hl-gtools").count(), 0)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_a_card_is_moved_by_its_handle_only_and_nothing_overlaps(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        grp = ["immich-card", "nextcloud-card"]
        x, y = self.centre(page, "#immich-card .ui-resizable-e")
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 11):
            page.mouse.move(x - 30 * i, y)
        page.mouse.up()
        page.wait_for_timeout(450)
        self.assertLess(self.node(page, "immich-card")[2], 24)
        top = self.node(page, "nextcloud-card")
        # A pull on the card itself (not the handle) does nothing.
        self.move(page, "#nextcloud-card a", 150, -80)
        self.assertEqual(self.node(page, "nextcloud-card"), top)
        self.pull_edge(page, "nextcloud-card", "e", -300, 0)
        self.move(page, "#nextcloud-card .hl-cgrip", 200, -60)
        nx = self.node(page, "nextcloud-card")
        self.assertGreaterEqual(nx[0], 6)
        self.assertEqual(self.overlaps(page, grp), [])
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_height_and_width_of_one_card_are_independent_of_the_others(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        a0, b0 = self.node(page, "immich-card"), self.node(page, "nextcloud-card")
        w0 = self.boxes(page, ["nextcloud-card"])["nextcloud-card"][2]
        self.pull_edge(page, "immich-card", "s", 0, 80)
        a1, b1 = self.node(page, "immich-card"), self.node(page, "nextcloud-card")
        self.assertEqual(a1[2], a0[2])
        self.assertEqual(a1[3], a0[3] + 8)
        self.assertEqual(b1[3], b0[3])
        self.assertEqual(self.boxes(page, ["nextcloud-card"])["nextcloud-card"][2], w0)
        self.assertGreaterEqual(b1[1], a1[1] + a1[3])
        # Smaller again: it can be taken back down to where it was, and the card below is free to come up.
        self.pull_edge(page, "immich-card", "s", 0, -80)
        self.assertEqual(self.node(page, "immich-card")[3], a0[3])
        self.assertEqual(self.errors, [])

    def test_a_saved_grid_shows_the_same_layout_without_the_script_and_keeps_the_cards_in_services_yaml(self):
        page = self.open(1440, "stats.html")
        order = self.file_cards()
        self.grid(page)
        self.room(page)
        self.move(page, "#nextcloud-card .hl-cgrip", 200, -40)
        want = self.boxes(page, ["immich-card", "nextcloud-card"])
        self.save(page)
        marks = self.grid_marks()
        self.assertIn("Files & Photos", marks)
        self.assertIn("immich-card:", marks["Files & Photos"])
        self.assertNotIn("Network & DNS", marks)
        self.assertEqual(self.file_cards(), order)
        css = self.saved_css()
        self.assertIn(">>> homelab grid >>>", css)
        self.assertIn("--hl-grid: 1", css)
        self.publish_css()
        self.reload(page)
        page.wait_for_selector("#hl-editbtn", state="attached")
        page.wait_for_timeout(400)
        got = self.boxes(page, list(want))
        self.assertEqual(self.rel(want), self.rel(got))
        self.assertFalse(page.evaluate("!!window.GridStack"))
        # The grid is read back from the saved page when Edit mode is opened again, and nothing moves.
        self.grid(page)
        again = self.boxes(page, list(want))
        self.assertEqual(self.rel(want), self.rel(again))
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_a_locked_card_cannot_be_moved_or_resized_and_stays_locked_after_saving(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.room(page)
        page.locator("#immich-card").hover()
        page.locator("#immich-card .hl-glockbtn").click()
        self.assertTrue(self.node(page, "immich-card")[4])
        before = self.node(page, "immich-card")
        self.assertEqual(page.locator("#immich-card .ui-resizable-handle:visible").count(), 0)
        self.move(page, "#immich-card a", 100, 80)
        self.assertEqual(self.node(page, "immich-card"), before)
        # Another card cannot push it either.
        self.move(page, "#nextcloud-card .hl-cgrip", -200, -90)
        self.assertEqual(self.node(page, "immich-card"), before)
        self.assertEqual(self.overlaps(page, ["immich-card", "nextcloud-card"]), [])
        self.save(page)
        self.assertRegex(self.grid_marks()["Files & Photos"], r"immich-card:\d+,\d+,\d+,\d+,1")
        self.assertIn("--hl-lock: 1", self.saved_css())
        self.publish_css()
        self.reload(page)
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.grid(page)
        self.assertTrue(self.node(page, "immich-card")[4])
        self.assertEqual(self.errors, [])

    def test_a_card_can_be_reset_to_where_it_was_and_the_whole_layout_can_be_taken_away(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        before = self.node(page, "immich-card")
        self.pull_edge(page, "immich-card", "s", 0, 80)
        self.assertNotEqual(self.node(page, "immich-card"), before)
        page.locator("#immich-card").hover()
        page.locator("#immich-card .hl-gresetbtn").click()
        page.wait_for_timeout(450)
        self.assertEqual(self.node(page, "immich-card"), before)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        # Save a layout, then take it away again.
        self.room(page)
        self.save(page)
        self.assertTrue(self.grid_marks())
        self.publish_css()
        self.reload(page)
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.grid(page)
        self.btn(page, "Reset grid").click()
        self.btn(page, "Reset all cards?").click()
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.save(page)
        self.assertEqual(self.grid_marks(), {})
        self.assertNotIn("homelab grid", self.saved_css())
        self.assertEqual(self.errors, [])

    def test_reset_brings_back_the_cards_that_the_card_had_pushed_away_and_a_gap_stays_empty(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        ids = page.evaluate("[...document.querySelectorAll('#immich-card, #nextcloud-card, #jellyfin-card, #recently-added-card')].map(l => l.id)")
        start = {i: self.node(page, i) for i in ids}
        self.pull_edge(page, "immich-card", "s", 0, 120)
        pushed = {i: self.node(page, i) for i in ids}
        self.assertNotEqual(pushed, start)
        page.locator("#immich-card").hover()
        page.locator("#immich-card .hl-gresetbtn").click()
        page.wait_for_timeout(600)
        self.assertEqual({i: self.node(page, i) for i in ids}, start)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        # Gravity is off: when a card is dragged away its place stays empty.
        self.room(page)
        before = self.node(page, "jellyfin-card")
        self.move(page, "#nextcloud-card .hl-cgrip", 250, 90)
        self.assertEqual(self.node(page, "jellyfin-card"), before)

    def test_cancel_saves_nothing_and_the_old_sizes_of_the_cards_are_replaced_by_the_grid(self):
        page = self.open(1440, "stats.html")
        self.edit(page)
        x, y = self.centre(page, "#immich-card .hl-rz-s")
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 9):
            page.mouse.move(x, y + 10 * i)
        page.mouse.up()
        self.btn(page, "Save").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-editing')", timeout=15000)
        self.assertIn("card:immich-card", self.saved_sizes())
        self.publish_css()
        self.reload(page)
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.grid(page)
        self.room(page)
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.assertEqual(self.grid_marks(), {})
        self.grid(page)
        self.room(page)
        self.save(page)
        self.assertNotIn("card:immich-card", self.saved_sizes())
        self.assertIn("Files & Photos", self.grid_marks())
        self.assertEqual(self.errors, [])

    def test_a_phone_keeps_the_stacked_layout_and_the_grid_waits_for_a_wider_window(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.room(page)
        self.save(page)
        self.publish_css()
        phone = self.browser.new_context(viewport={"width": 390, "height": 800})
        self.addCleanup(phone.close)
        p2 = phone.new_page()
        p2.goto("http://127.0.0.1:%d/stats.html" % self.web_port)
        p2.wait_for_selector("#hl-editbtn", state="attached")
        p2.wait_for_timeout(300)
        self.assertFalse(p2.evaluate("document.documentElement.scrollWidth > innerWidth"))
        w = p2.evaluate("[...document.querySelectorAll('li.service')].map(e => Math.round(e.getBoundingClientRect().width))")
        self.assertTrue(all(x > 300 for x in w), w)
        self.assertEqual(p2.evaluate("getComputedStyle(document.querySelector('[data-hl-group=\"Files & Photos\"] .services-list')).display"), "block")


for _n in dir(base.EditMode):
    if _n.startswith("test_") and _n not in GridEditor.__dict__:
        setattr(GridEditor, _n, None)


if __name__ == "__main__":
    unittest.main()
