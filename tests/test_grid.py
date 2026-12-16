"""The grid editor of Edit mode: GridStack lays out the cards of each group, and the charts of the Stats tab, and the panel saves the result as plain CSS Grid rules."""
import os
import re
import shutil
import time
import unittest

import test_edit_mode as base


class GridEditor(base.EditMode):
    grid_pref = None  # nothing is chosen: the grid editor is what opens

    def grid(self, page):
        self.btn(page, "Edit").click()
        frame = page.frame_locator("#hl-edit-bridge")
        try:
            page.wait_for_selector("html.hl-editing", timeout=2500)
        except Exception:
            frame.locator("input[type=password]").fill(base.PASSWORD)
            frame.locator("input[type=password]").press("Enter")
            page.wait_for_selector("html.hl-editing", timeout=15000)
        if self.btn(page, "Grid editor").count():
            self.btn(page, "Grid editor").click()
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
        self.assertLessEqual(abs((after[1] - before[1]) - 40), 6, (before, after))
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

    def test_the_grid_opens_by_default_the_classic_editor_comes_back_and_is_remembered(self):
        page = self.open(1440, "stats.html")
        self.edit(page)
        page.wait_for_selector("html.hl-gridon", timeout=15000)
        page.wait_for_timeout(500)
        self.assertEqual(page.locator("ul.grid-stack").count(), 3)  # two groups of cards and the charts
        self.btn(page, "Classic editor").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-gridon')")
        self.assertGreater(page.locator(".hl-rz").count(), 0)
        self.assertEqual(page.locator("ul.grid-stack, .ui-resizable-handle, .hl-gtools, .hl-gcharts").count(), 0)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        page.wait_for_timeout(500)
        before = self.boxes(page)
        self.btn(page, "Grid editor").click()
        page.wait_for_selector("html.hl-gridon")
        page.wait_for_timeout(500)
        for cid, b in before.items():
            now = self.boxes(page, [cid])[cid]
            if cid != "stat-one":
                # Cards below the charts move by the rounding of the chart rows to rows of 10 pixels.
                self.assertTrue(abs(now[0] - b[0]) <= 8 and abs(now[2] - b[2]) <= 10 and abs(now[1] - b[1]) <= 6, (cid, b, now))
        self.btn(page, "Classic editor").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-gridon')")
        # The choice is kept in this browser: the next visit opens the classic editor.
        self.btn(page, "Cancel").click()
        page.reload()
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-editing", timeout=15000)
        page.wait_for_timeout(600)
        self.assertFalse(page.evaluate("document.documentElement.classList.contains('hl-gridon')"))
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
        self.assertEqual(a1[3], a0[3] + 16)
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

    def test_the_edge_of_a_group_is_not_covered_by_the_cards_of_the_group_beside_it(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        hits = page.evaluate("""() => [...document.querySelectorAll('.services-group[data-hl-size] > .hl-rz-e, .services-group[data-hl-size] > .hl-rz-se')].filter(z => z.getBoundingClientRect().width > 0).map(z => {
            z.scrollIntoView({ block: 'center' }); const r = z.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [z.parentNode.getAttribute('data-hl-group'), z.className, t === z]; })""")
        self.assertGreater(len(hits), 0)
        self.assertEqual([h for h in hits if not h[2]], [])

    def test_the_bottom_handle_of_every_card_is_on_top(self):
        # The bottom edge of a group lies over the bottom handle of its last card; the handle of the card must win there.
        page = self.open(1440, "stats.html")
        self.grid(page)
        # (a card shorter than 80 px has its move handle over its bottom edge; no card of the dashboard is that short)
        hits = page.evaluate("""() => [...document.querySelectorAll('ul.grid-stack > li.grid-stack-item > .ui-resizable-s')].filter(h => h.parentNode.getBoundingClientRect().height >= 80).map(h => {
            h.scrollIntoView({ block: 'center' }); const r = h.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [h.parentNode.id, t === h]; })""")
        self.assertGreater(len(hits), 2)
        self.assertEqual([h for h in hits if not h[1]], [])
        # The bottom edge of a group is below the handles of the cards, also where a page has the two over each other.
        z = page.evaluate("() => [...document.querySelectorAll('.services-group[data-hl-size] > .hl-rz-s')].map(e => parseInt(getComputedStyle(e).zIndex, 10))")
        self.assertTrue(z and all(v < 110 for v in z), z)

    def test_a_card_made_narrow_grows_so_its_text_is_not_cut(self):
        for name, cid in (("index.html", "adguard-card"), ("stats.html", "gc-plays")):
            page = self.open(1440, name)
            self.grid(page)
            # At its smallest height first, so the extra lines of a narrower card have no room left.
            self.pull_edge(page, cid, "s", 0, -400)
            self.pull_edge(page, cid, "e", -900, 0)
            page.wait_for_timeout(500)
            cut = page.evaluate("(i) => { const c = document.getElementById(i).firstElementChild; return [c.scrollHeight - c.clientHeight, c.scrollWidth - c.clientWidth]; }", cid)
            self.assertLessEqual(cut[0], 2, (cid, cut))
            self.assertLessEqual(cut[1], 2, (cid, cut))
            ids = page.evaluate("(i) => [...document.getElementById(i).parentElement.children].filter(l => l.gridstackNode).map(l => l.id)", cid)
            self.assertEqual(self.overlaps(page, ids), [])
        self.assertEqual(self.errors, [])

    def test_a_card_pulled_narrow_from_its_left_edge_keeps_its_right_edge_and_its_text(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.pull_edge(page, "gc-plays", "s", 0, -400)
        a = self.node(page, "gc-plays")
        self.pull_edge(page, "gc-plays", "w", 900, 0)
        page.wait_for_timeout(500)
        b = self.node(page, "gc-plays")
        self.assertEqual(b[0] + b[2], a[0] + a[2], (a, b))
        self.assertLess(b[2], a[2])
        cut = page.evaluate("() => { const c = document.getElementById('gc-plays').firstElementChild; return [c.scrollHeight - c.clientHeight, c.scrollWidth - c.clientWidth]; }")
        self.assertLessEqual(max(cut), 2, cut)
        self.assertEqual(self.errors, [])

    def test_a_card_at_the_top_pulled_in_from_its_top_left_corner_still_shows_all_its_text(self):
        # It grows back upwards to fit; at the top of the group it grows downwards for the rest.
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.pull_edge(page, "gc-plays", "s", 0, 20)  # a little taller than its content, so its top can come down
        page.wait_for_timeout(500)
        x, y = self.edge(page, "gc-plays", "nw")
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 11):
            page.mouse.move(x + 90 * i, y + 40 * i)
            page.wait_for_timeout(15)
        page.mouse.up()
        page.wait_for_timeout(900)
        cut = page.evaluate("() => { const c = document.getElementById('gc-plays').firstElementChild; return [c.scrollHeight - c.clientHeight, c.scrollWidth - c.clientWidth]; }")
        self.assertLessEqual(max(cut), 2, cut)
        ids = page.evaluate("() => [...document.getElementById('gc-plays').parentElement.children].filter(l => l.gridstackNode).map(l => l.id)")
        self.assertEqual(self.overlaps(page, ids), [])
        self.assertEqual(self.errors, [])

    def test_a_card_pulled_in_by_a_top_corner_that_keeps_its_width_is_not_taller_than_its_content(self):
        # Like Folder Sizes: a table that needs its width, and text that wraps. The card grows back to the width of the table; its height must be what the text needs at that width, not at the narrow width it was pulled to.
        page = self.open(1440, "stats.html")
        page.wait_for_selector("[data-hl-graph='plays']", state="attached")
        page.evaluate("""() => { const c = document.querySelector("[data-hl-graph='plays']");
            c.insertAdjacentHTML('beforeend', '<div style="min-width: 520px; height: 24px"></div><p style="margin: 0">' + 'Folder sizes of every share on the pool. '.repeat(12) + '</p>'); }""")
        self.grid(page)
        self.pull_edge(page, "gc-plays", "s", 0, -400)
        a = self.node(page, "gc-plays")
        self.pull_edge(page, "gc-plays", "ne", -900, 20)
        page.wait_for_timeout(500)
        b = self.node(page, "gc-plays")
        self.assertEqual(b[1] + b[3], a[1] + a[3], "the bottom edge, which was not pulled, stays")
        cut = page.evaluate("() => { const c = document.getElementById('gc-plays').firstElementChild; return [c.scrollHeight - c.clientHeight, c.scrollWidth - c.clientWidth]; }")
        self.assertLessEqual(max(cut), 2, cut)
        # It was at the smallest height its text needs at its width, and it got its width back (within a column), so it needs no more height than before.
        self.assertGreaterEqual(b[2], a[2] - 1, (a, b))
        self.assertEqual(b[3], a[3], (a, b))
        self.assertEqual(self.errors, [])

    def test_same_size_shares_the_row_and_gives_every_card_the_tallest_height(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        # Both cards narrow, side by side, and Immich taller than Nextcloud.
        self.pull_edge(page, "immich-card", "e", -420, 0)
        self.pull_edge(page, "nextcloud-card", "e", -420, 0)
        self.move(page, "#nextcloud-card .hl-cgrip", 420, -66)
        self.pull_edge(page, "immich-card", "s", 0, 60)
        a, b = self.node(page, "immich-card"), self.node(page, "nextcloud-card")
        self.assertEqual(a[1], b[1], "the two cards sit side by side")
        tall = max(a[3], b[3])
        page.locator("[data-hl-group='Files & Photos'] > .hl-gsame").click()
        page.wait_for_timeout(450)
        a, b = self.node(page, "immich-card"), self.node(page, "nextcloud-card")
        self.assertEqual((a[0], a[2], b[0], b[2]), (0, 12, 12, 12))
        self.assertEqual((a[1], a[3], b[1], b[3]), (0, tall, 0, tall))
        self.assertEqual(self.overlaps(page, ["immich-card", "nextcloud-card"]), [])
        self.assertTrue(self.btn(page, "Save").is_enabled())
        # The button sits between Add card and Edit group, and does not cover either.
        boxes = page.evaluate("""() => ['.hl-gadd', '.hl-gsame', '.hl-gedit-c'].map(s => { const r = document.querySelector("[data-hl-group='Files & Photos'] > " + s).getBoundingClientRect(); return [r.left, r.right]; })""")
        self.assertLess(boxes[1][1], boxes[0][0])
        self.assertLess(boxes[2][1], boxes[1][0])
        self.btn(page, "Cancel").click()
        self.btn(page, "Discard changes?").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-editing')", timeout=15000)
        self.assertEqual(page.locator(".hl-gsame").count(), 0)
        self.assertEqual(self.errors, [])

    def test_same_size_leaves_a_group_with_a_locked_card_as_it_is(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        page.locator("#immich-card").hover()
        page.locator("#immich-card .hl-glockbtn").click()
        before = [self.node(page, "immich-card"), self.node(page, "nextcloud-card")]
        page.locator("[data-hl-group='Files & Photos'] > .hl-gsame").click()
        page.wait_for_timeout(300)
        self.assertEqual([self.node(page, "immich-card"), self.node(page, "nextcloud-card")], before)
        self.assertIn("locked", page.locator("#hl-editbar").inner_text())

    def test_on_a_zoomed_page_a_small_pull_does_not_make_a_card_jump(self):
        # The page fit zooms the page by 1.1 on some screens. GridStack scaled only the smallest size for that, so a wide card was cut to 22 of 24 columns at the first pixel.
        page = self.open(1440, "stats.html")
        page.evaluate("document.documentElement.style.zoom = '1.1'")
        self.grid(page)
        w0 = self.node(page, "immich-card")[2]
        self.pull_edge(page, "immich-card", "e", -6, 0, steps=3)
        self.assertEqual(self.node(page, "immich-card")[2], w0)
        self.pull_edge(page, "immich-card", "e", -120, 0)
        self.assertLess(self.node(page, "immich-card")[2], w0)
        self.assertEqual(self.errors, [])

    def test_a_card_of_a_saved_layout_follows_the_pointer_when_it_is_dragged_or_resized(self):
        # The saved rules give every card of a saved group a top, width and height of their own; they must not hold a card that is dragged or resized.
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.room(page)
        self.save(page)
        self.publish_css()
        self.reload(page)
        page.wait_for_selector("#hl-editbtn", state="attached")
        self.grid(page)
        a = self.node(page, "nextcloud-card")
        # The card is put in the middle of the window first: at the bottom the Edit bar (wider again with the Classic editor button) covered its handle.
        page.evaluate("document.getElementById('nextcloud-card').scrollIntoView({ block: 'center' })")
        page.wait_for_timeout(100)
        x, y = self.centre(page, "#nextcloud-card .hl-cgrip")
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 11):
            page.mouse.move(x, y + 8 * i)
            page.wait_for_timeout(20)
        grip = page.evaluate("() => { const r = document.querySelector('#nextcloud-card .hl-cgrip').getBoundingClientRect(); return r.top + r.height / 2; }")
        self.assertLessEqual(abs(grip - (y + 80)), 12, "the card follows the pointer")
        page.mouse.up()
        page.mouse.move(2, 2)
        page.wait_for_timeout(450)
        b = self.node(page, "nextcloud-card")
        self.assertLessEqual(abs((b[1] - a[1]) - 16), 3, (a, b))  # 80 px down is 16 rows of 5 px
        # A resize follows the pointer too.
        w0 = self.boxes(page, ["immich-card"])["immich-card"][2]
        ex, ey = self.edge(page, "immich-card", "e")
        page.mouse.move(ex, ey)
        page.mouse.down()
        page.mouse.move(ex + 30, ey, steps=4)
        page.mouse.move(ex + 60, ey, steps=4)
        mid = self.boxes(page, ["immich-card"])["immich-card"][2]
        page.mouse.up()
        self.assertLessEqual(abs(mid - (w0 + 60)), 12, (w0, mid))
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
        # Since edit-mode-72 the classic editor only sizes cards in groups that the grid cannot hold, so the size of an older page is made in such a group: an item that is not a card keeps the grid from holding Files & Photos until the reload below.
        page.evaluate("document.querySelector('.services-group:has(#immich-card) .services-list').insertAdjacentHTML('beforeend', '<li class=\\'hl-test-extra\\' style=\\'display:none\\'></li>')")
        self.edit(page)
        self.btn(page, "Classic editor").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-gridon')")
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
        # Wait for the list of the group to be drawn (it had been read after a fixed 300 ms, before it was there now and then).
        p2.wait_for_selector('[data-hl-group="Files & Photos"] .services-list li.service', state="attached")
        self.assertFalse(p2.evaluate("document.documentElement.scrollWidth > innerWidth"))
        w = p2.evaluate("[...document.querySelectorAll('li.service')].map(e => Math.round(e.getBoundingClientRect().width))")
        self.assertTrue(all(x > 300 for x in w), w)
        self.assertEqual(p2.evaluate("getComputedStyle(document.querySelector('[data-hl-group=\"Files & Photos\"] .services-list')).display"), "block")


    def test_a_saved_layout_starts_at_1000_pixels_and_a_narrower_window_keeps_the_layout_of_homepage(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.room(page)
        self.save(page)
        self.publish_css()
        self.assertIn("@media (min-width: 1000px) {", self.saved_css())
        got = {}
        for width in (999, 1000):
            ctx = self.browser.new_context(viewport={"width": width, "height": 800})
            self.addCleanup(ctx.close)
            p2 = ctx.new_page()
            p2.goto("http://127.0.0.1:%d/stats.html" % self.web_port)
            p2.wait_for_selector('[data-hl-group="Files & Photos"] .services-list li.service', state="attached")
            got[width] = p2.evaluate("""() => { const ul = document.querySelector('[data-hl-group="Files & Photos"] .services-list'), g = ul.getBoundingClientRect().width;
                return { grid: getComputedStyle(ul).getPropertyValue('--hl-grid').trim(), share: document.getElementById('immich-card').getBoundingClientRect().width / g }; }""")
        self.assertEqual(got[999]["grid"], "", got)
        self.assertEqual(got[1000]["grid"], "1", got)
        self.assertLess(got[1000]["share"], got[999]["share"] - 0.1, "at 1000 pixels the card has the narrower width it was saved with: %s" % got)

    # ---- Every tab with cards, and the row of charts ----

    def test_the_home_tab_opens_on_the_grid_and_a_card_moved_there_is_saved_and_shown_again(self):
        page = self.open(1440, "index.html")
        page.wait_for_timeout(800)
        before = self.boxes(page)
        self.grid(page)
        self.assertEqual(page.locator("ul.grid-stack").count(), 3)
        for cid, b in before.items():
            now = self.boxes(page, [cid])[cid]
            self.assertTrue(abs(now[0] - b[0]) <= 8 and abs(now[2] - b[2]) <= 10, (cid, b, now))
            if cid != "jellyfin-card":
                self.assertLessEqual(abs(now[3] - b[3]), 6, (cid, b, now))  # rows of 5 pixels: a card is off by 3 pixels at most, not 5
        for top, low in (("tailscale-card", "adguard-card"), ("immich-card", "nextcloud-card")):
            now = self.boxes(page, [top, low])
            self.assertLessEqual(abs((now[low][1] - now[top][1]) - (before[low][1] - before[top][1])), 6, (top, low, before, now))
        self.pull_edge(page, "immich-card", "e", -300, 0)
        self.pull_edge(page, "nextcloud-card", "e", -300, 0)
        self.move(page, "#nextcloud-card .hl-cgrip", 200, -40)
        want = self.boxes(page, ["immich-card", "nextcloud-card"])
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.save(page)
        self.assertIn("Files & Photos", self.grid_marks())
        self.assertNotIn("Network & DNS", self.grid_marks())
        self.publish_css()
        self.reload(page)
        self.assertEqual(self.rel(want), self.rel(self.boxes(page, list(want))))
        self.assertEqual(self.errors, [])

    def test_the_handle_the_pencil_and_the_tools_sit_side_by_side_inside_the_card(self):
        page = self.open(1440, "index.html")
        self.grid(page)
        page.add_style_tag(content=".hl-gtools { display: flex !important; }")
        got = page.evaluate("""() => [...document.querySelectorAll('ul.grid-stack > li[id]')].map(li => {
            const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
            const c = li.firstElementChild.getBoundingClientRect(), g = r(li.querySelector('.hl-cgrip')), p = li.querySelector('.hl-cedit'), t = r(li.querySelector('.hl-gtools'));
            return { id: li.id, card: [c.left, c.top, c.right, c.bottom], grip: g, pencil: p ? r(p) : null, tools: t, centre: (c.left + c.right) / 2 }; })""")
        self.assertGreaterEqual(len(got), 4)
        self.assertTrue(any(c["pencil"] for c in got), "the cards of the Home tab have a pencil")
        for c in got:
            self.assertLessEqual(abs((c["grip"][0] + c["grip"][2]) / 2 - c["centre"] - 8), 2, c)
            row = [c["grip"]] + ([c["pencil"]] if c["pencil"] else []) + [c["tools"]]
            for a, b in zip(row, row[1:]):
                self.assertLessEqual(a[2], b[0] + 0.5, c)
            self.assertGreaterEqual(row[0][0], c["card"][0], c)
            self.assertLessEqual(row[-1][2], c["card"][2] - 4, c)

    def test_no_text_is_picked_up_while_the_grid_is_open(self):
        page = self.open(1440, "stats.html")
        self.assertNotEqual(page.evaluate("getComputedStyle(document.getElementById('inner_wrapper')).userSelect"), "none")
        self.grid(page)
        self.assertEqual(page.evaluate("getComputedStyle(document.getElementById('inner_wrapper')).userSelect"), "none")

    def test_a_group_with_the_downloaders_row_stays_on_the_classic_editor(self):
        page = self.open(1440, "index.html")
        page.evaluate("document.getElementById('jellyfin-card').id = 'downloaders-card'")
        self.grid(page)
        self.assertEqual(page.locator("ul.grid-stack").count(), 2)
        self.assertEqual(page.locator("#navidrome-card").evaluate("e => e.parentNode.classList.contains('grid-stack')"), False)
        self.assertGreater(page.locator("#navidrome-card .hl-rz").count(), 0)

    def test_the_arrow_keys_on_the_handle_move_a_card_and_shift_resizes_it(self):
        page = self.open(1440, "stats.html")
        self.grid(page)
        self.room(page)
        a = self.node(page, "immich-card")
        page.locator("#immich-card .hl-cgrip").focus()
        page.keyboard.press("ArrowRight")
        page.keyboard.press("ArrowDown")
        b = self.node(page, "immich-card")
        self.assertEqual((b[0], b[1]), (a[0] + 1, a[1] + 6))
        page.keyboard.press("Shift+ArrowDown")
        page.keyboard.press("Shift+ArrowRight")
        c = self.node(page, "immich-card")
        self.assertEqual((c[2], c[3]), (b[2] + 1, b[3] + 6))
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("ArrowLeft")
        self.assertEqual(self.node(page, "immich-card")[0], 0)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.overlaps(page, ["immich-card", "nextcloud-card"]), [])
        self.assertEqual(self.errors, [])

    def chart_boxes(self, page):
        return page.evaluate("""() => { const out = {}; for (const c of document.querySelectorAll('#hl-graphs [data-hl-graph]')) { const r = c.getBoundingClientRect(); out[c.getAttribute('data-hl-graph')] = [r.left, r.top, r.width, r.height].map(Math.round); } return out; }""")

    def chart_page(self, width=1440):
        page = self.open(width, "stats.html")
        page.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        return page

    def test_the_charts_are_arranged_on_the_grid_where_they_are_and_go_back_when_it_stops(self):
        page = self.chart_page()
        order = page.evaluate("[...document.querySelectorAll('#hl-graphs [data-hl-graph]')].map(c => c.parentNode.id + ':' + c.getAttribute('data-hl-graph'))")
        before = self.chart_boxes(page)
        self.grid(page)
        self.assertEqual(page.locator("#hl-graphs > ul.hl-gcharts.grid-stack > li").count(), 4)
        self.assertEqual(page.locator("#hl-graphs li > .hl-cgrip").count(), 4)
        self.assertEqual(page.locator("#hl-graphs li > .hl-cedit").count(), 4)
        self.assertEqual(page.locator("#hl-graphs .hl-xgrip, #hl-graphs .hl-rz").count(), 0)
        now = self.chart_boxes(page)
        for k, b in before.items():
            self.assertTrue(abs(now[k][0] - b[0]) <= 8 and abs(now[k][2] - b[2]) <= 12 and abs(now[k][1] - b[1]) <= 6, (k, b, now[k]))
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.btn(page, "Cancel").click()
        page.wait_for_function("!document.documentElement.classList.contains('hl-editing')", timeout=15000)
        page.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        page.wait_for_timeout(400)
        self.assertEqual(page.locator("#hl-graphs .hl-gcharts, #hl-graphs .grid-stack-item-content, #hl-graphs [data-hl-reset]").count(), 0)
        self.assertEqual(page.evaluate("[...document.querySelectorAll('#hl-graphs [data-hl-graph]')].map(c => c.parentNode.id + ':' + c.getAttribute('data-hl-graph'))"), order)
        self.assertEqual(self.chart_boxes(page), before)
        self.assertEqual(self.errors, [])

    def test_a_chart_resized_and_moved_on_the_grid_is_saved_and_shown_again_without_the_script(self):
        page = self.chart_page()
        self.grid(page)
        n0 = page.evaluate("(i) => { const n = document.getElementById(i).gridstackNode; return [n.x, n.y, n.w, n.h]; }", "gc-docker-mem")
        self.pull_edge(page, "gc-docker-mem", "w", 200, 0)
        n1 = page.evaluate("(i) => { const n = document.getElementById(i).gridstackNode; return [n.x, n.y, n.w, n.h]; }", "gc-docker-mem")
        self.assertGreater(n1[0], n0[0])
        self.assertLess(n1[2], n0[2])
        self.move(page, "#gc-docker-cpu .hl-cgrip", 0, 40)
        want = self.chart_boxes(page)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.save(page)
        self.assertIn("@charts", self.grid_marks())
        self.assertFalse([k for k in self.saved_sizes() if k.startswith("graph:")])
        self.publish_css()
        self.reload(page)
        page.wait_for_function("() => document.querySelectorAll('#hl-graphs [data-hl-graph]').length === 4", timeout=15000)
        got = self.chart_boxes(page)
        top = min(b[1] for b in want.values())
        self.assertEqual({k: [v[0], v[1] - top, v[2], v[3]] for k, v in want.items()}, {k: [v[0], v[1] - min(b[1] for b in got.values()), v[2], v[3]] for k, v in got.items()})
        self.assertFalse(page.evaluate("!!window.GridStack"))
        # Opened again, the charts start from the saved layout, nothing moves and nothing counts as a change.
        self.grid(page)
        again = self.chart_boxes(page)
        self.assertLessEqual(max(abs(a - b) for k in got for a, b in zip(got[k], again[k])), 1)
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_the_charts_are_not_drawn_again_under_the_grid_and_a_color_can_still_be_set(self):
        page = self.chart_page()
        self.grid(page)
        page.evaluate("() => { const b = document.getElementById('hl-docker'); b.setAttribute('data-key', 'x'); }")
        page.wait_for_timeout(1500)
        self.assertEqual(page.locator("#hl-graphs [data-hl-graph]").count(), 4)
        page.locator("#gc-temp").hover()
        page.locator("#gc-temp .hl-cedit").click()
        page.wait_for_selector("text=Edit Temperature")
        self.assertEqual(self.errors, [])


for _n in dir(base.EditMode):
    if _n.startswith("test_") and _n not in GridEditor.__dict__:
        setattr(GridEditor, _n, None)


if __name__ == "__main__":
    unittest.main()
