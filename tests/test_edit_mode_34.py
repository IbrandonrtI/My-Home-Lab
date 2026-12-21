"""Run 34 (edit-mode-77): one set of 24 column lines per tab. A group of cards is as wide as a whole number of those columns and its cards use the same columns, so a card of one group that sits on a column line lines up with a card of another group on that line (the Jellyfin card of Media & Entertainment was 13 px right of the cards of Monitoring & Management at 1440 px, 18 px at 1920 px)."""
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import helpers  # noqa: E402
import test_edit_mode as base  # noqa: E402

WIDTHS = (1000, 1440, 1920, 2560)

# Every card of the tab against the 24 lines of the row of groups: a card's left edge is 4 px (the inset of a card, zoomed) right of a line, its right edge 4 px left of one.
LINES = r"""() => {
  const lg = document.getElementById('layout-groups'), lr = lg.getBoundingClientRect(), cw = lr.width / 24, z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1, pad = 4 * z;
  const out = {};
  lg.querySelectorAll(':scope > .services-group .services-list > li').forEach(li => {
    const c = li.firstElementChild || li, b = c.getBoundingClientRect(); if (!b.width) return;
    const kl = (b.left - pad - lr.left) / cw, kr = (b.right + pad - lr.left) / cw;
    out[li.id] = {l: b.left, r: b.right, t: b.top - li.closest('.services-group').getBoundingClientRect().top, b: b.bottom - li.closest('.services-group').getBoundingClientRect().top,
      kl: Math.round(kl), kr: Math.round(kr), dl: (kl - Math.round(kl)) * cw, dr: (kr - Math.round(kr)) * cw};
  });
  return out; }"""


def cards(spec):
    return [{"id": cid, "x": x, "y": y, "w": w, "h": h, "lock": False} for cid, (x, y, w, h) in spec.items()]


class Columns(unittest.TestCase):
    """The panel: widths in columns, layouts on the columns of their group, and the conversion of the layouts saved before."""

    def setUp(self):
        self.p = helpers.panel()

    def test_a_row_of_49_and_51_per_cent_becomes_12_and_12_columns(self):
        sizes = {"group:A": {"w": 100, "h": 756, "u": "%"}, "group:B": {"w": 49, "h": None, "u": "%"}, "group:C": {"w": 51, "h": None, "u": "%"},
                 "group:D": {"w": 49, "h": None, "u": "%"}, "group:E": {"w": 51, "h": 420, "u": "%"}, "bgroup:links": {"w": 100, "h": None, "u": "%"}}
        got = self.p.shares_to_columns(sizes, [["A", "B", "C", "D", "E"]])
        self.assertEqual({k: (v["w"], v.get("u")) for k, v in got.items()},
                         {"group:A": (24, "c"), "group:B": (12, "c"), "group:C": (12, "c"), "group:D": (12, "c"), "group:E": (12, "c"), "bgroup:links": (100, "%")},
                         "the groups of links have no columns and keep their share")
        self.assertEqual((got["group:A"]["h"], got["group:E"]["h"]), (756, 420), "the heights are kept")

    def test_the_groups_of_a_row_keep_the_room_they_had_together(self):
        got = self.p.shares_to_columns({"group:%s" % n: {"w": w, "h": None, "u": "%"} for n, w in (("A", 33), ("B", 33), ("C", 34), ("D", 30), ("E", 70))}, [["A", "B", "C", "D", "E"]])
        self.assertEqual([got["group:" + n]["w"] for n in "ABCDE"], [8, 8, 8, 7, 17])

    def test_a_layout_is_put_on_the_columns_of_its_group_exactly_or_says_how_far_a_card_moved(self):
        items, off = self.p.grid_scale(cards({"a": (0, 0, 24, 31), "b": (12, 31, 12, 10)}), 24, 12)
        self.assertEqual([(i["x"], i["w"]) for i in items], [(0, 12), (6, 6)])
        self.assertEqual(off, [])
        items, off = self.p.grid_scale(cards({"a": (0, 0, 9, 10), "b": (9, 0, 15, 10)}), 24, 12)
        self.assertEqual([(i["x"], i["w"]) for i in items], [(0, 5), (5, 7)], "edges go to the nearest line, half up; cards that touched still touch")
        self.assertEqual(off, [("a", 0.5), ("b", 0.5)])

    def test_a_width_in_columns_is_written_and_read_back(self):
        rule = self.p.size_rule("group:Network & DNS", 12, None, None, "c")
        self.assertIn("width: calc((100%) * 12 / 24) !important;", rule)
        self.assertIn("--hl-span: 12;", rule)
        css = self.p.sizes_put("", {"group:Network & DNS": {"w": 12, "h": None, "u": "c"}})
        self.assertEqual(self.p.sizes_get(css), {"group:Network & DNS": {"w": 12, "h": None, "u": "c"}})

    def test_a_layout_is_written_on_the_columns_its_group_covers(self):
        css = self.p.sizes_put("", {"group:Network & DNS": {"w": 12, "h": None, "u": "c"}})
        css = self.p.grid_put(css, {"Network & DNS": cards({"tailscale-card": (0, 0, 24, 31)}), "Media & Entertainment": cards({"navidrome-card": (0, 0, 12, 154)})})
        self.assertIn("/* grid:Network & DNS|r5;c12;tailscale-card:0,0,12,31,0 */", css)
        self.assertIn("repeat(12, minmax(0, 1fr))", css)
        self.assertIn("/* grid:Media & Entertainment|r5;navidrome-card:0,0,12,154,0 */", css, "a group as wide as the tab keeps the old form")
        self.assertEqual(self.p.grid_cols(css), {"Network & DNS": 12, "Media & Entertainment": 24})

    def test_a_group_made_narrower_takes_its_layout_with_it(self):
        css = self.p.sizes_put("", {"group:Network & DNS": {"w": 12, "h": None, "u": "c"}})
        css = self.p.grid_put(css, {"Network & DNS": cards({"tailscale-card": (0, 0, 12, 31), "adguard-card": (6, 31, 6, 31)})}, {"Network & DNS": 12})
        css = self.p.grid_refit(self.p.sizes_put(css, {"group:Network & DNS": {"w": 6, "h": None, "u": "c"}}))
        self.assertEqual({i["id"]: (i["x"], i["w"]) for i in self.p.grid_get(css)["Network & DNS"]}, {"tailscale-card": (0, 6), "adguard-card": (3, 3)})
        self.assertEqual(self.p.grid_cols(css), {"Network & DNS": 6})

    def write_live_like(self):
        settings = "layout:\n  Media & Entertainment:\n    tab: Home\n  Network & DNS:\n    tab: Home\n  Monitoring & Management:\n    tab: Home\n"
        sizes = {"group:Media & Entertainment": {"w": 100, "h": 756, "u": "%"}, "group:Network & DNS": {"w": 49, "h": None, "u": "%"}, "group:Monitoring & Management": {"w": 51, "h": None, "u": "%"}}
        css = self.p.sizes_put("/* the page */\n", sizes)
        css = self.p.grid_put(css, {"Media & Entertainment": cards({"navidrome-card": (0, 0, 12, 154), "jellyfin-card": (12, 0, 9, 155), "watching-card": (21, 0, 3, 155)}),
                                    "Network & DNS": cards({"tailscale-card": (0, 0, 24, 31)}), "Monitoring & Management": cards({"portainer-card": (0, 0, 24, 31)})})
        os.makedirs(self.p.HP, exist_ok=True)
        mark = os.path.join(self.p.STATE_DIR, "columns-77")
        if os.path.exists(mark):
            os.remove(mark)  # the module is shared by the tests of this class; each starts as a panel that never ran
        with open(self.p.SETTINGS, "w", encoding="utf-8") as f:
            f.write(settings)
        with open(self.p.CSS, "w", encoding="utf-8") as f:
            f.write(css)
        return css

    def test_the_saved_layouts_are_put_on_the_columns_at_start_once_as_one_undo_step(self):
        before = self.write_live_like()
        media = re.search(r"(?s)@media[^\n]*\n[^\n]*\[data-hl-group=\"Media & Entertainment\"\] \.services-list \{.*?/\* grid:Media[^*]*\*/", before).group(0)
        done, off = self.p.columns_regen()
        self.assertTrue(done)
        self.assertEqual(off, [], "every card of this layout falls on a line")
        css = self.p.read(self.p.CSS)
        self.assertIn(media, css, "the layout of Media & Entertainment (as wide as the tab) is not touched")
        self.assertEqual({k: (v["w"], v["u"]) for k, v in self.p.sizes_get(css).items()},
                         {"group:Media & Entertainment": (24, "c"), "group:Network & DNS": (12, "c"), "group:Monitoring & Management": (12, "c")})
        self.assertEqual(self.p.grid_cols(css), {"Media & Entertainment": 24, "Network & DNS": 12, "Monitoring & Management": 12})
        self.assertEqual(self.p.history_last()[1].get("label"), "Groups and cards put on the 24 columns of their tab")
        self.p.undo()
        self.assertEqual(self.p.read(self.p.CSS), before, "one Undo gives back the file as it was")
        self.assertEqual(self.p.columns_regen(), (False, []), "an Undo of the step stays undone")

    def test_a_card_that_does_not_fall_on_a_line_is_named_in_the_undo_step(self):
        self.write_live_like()
        css = self.p.read(self.p.CSS)
        css = self.p.grid_put(css, {"Network & DNS": cards({"tailscale-card": (0, 0, 9, 31), "adguard-card": (9, 0, 15, 31)})})
        with open(self.p.CSS, "w", encoding="utf-8") as f:
            f.write(css)
        done, off = self.p.columns_regen()
        self.assertTrue(done)
        self.assertEqual(sorted(off), [("adguard-card", 0.5), ("tailscale-card", 0.5)])
        label = self.p.history_last()[1].get("label")
        self.assertIn("not exact: ", label)
        self.assertIn("adguard-card 0.5 column", label)
        self.assertIn("tailscale-card 0.5 column", label)

    def test_a_width_in_columns_is_checked_and_a_per_cent_share_of_an_older_page_is_put_on_columns(self):
        self.write_live_like()
        lines = self.p.read(self.p.SERVICES).split("\n") if os.path.exists(self.p.SERVICES) else []
        known = lambda key, lines: True  # noqa: E731
        self.p.size_known, keep = known, self.p.size_known
        try:
            for bad in ({"w": 1, "u": "c"}, {"w": 25, "u": "c"}, {"w": 12.5, "u": "c"}):
                tx = self.p.Tx("test")
                with self.assertRaises(self.p.Fail):
                    self.p.sizes_apply(tx, {"group:Network & DNS": bad}, lines)
            self.p.columns_regen()
            tx = self.p.Tx("test")
            self.p.sizes_apply(tx, {"group:Network & DNS": {"w": 46, "u": "%"}}, lines)
            css = tx.get(self.p.CSS)
            self.assertEqual(self.p.sizes_get(css)["group:Network & DNS"], {"w": 11, "h": None, "u": "c"})
            self.assertEqual(self.p.grid_cols(css)["Network & DNS"], 11, "its layout goes with it")
        finally:
            self.p.size_known = keep

    def test_a_layout_sent_on_the_columns_of_its_group_is_checked_against_them(self):
        self.assertEqual(len(self.p.grid_items("G", cards({"a": (0, 0, 12, 5)}), ["a"], 12)), 1)
        with self.assertRaises(self.p.Fail):
            self.p.grid_items("G", cards({"a": (1, 0, 12, 5)}), ["a"], 12)

    def test_the_closed_player_keeps_8_px_between_its_two_cards_from_1000_px(self):
        with open(os.path.join(helpers.ROOT, "homepage-config", "custom.css"), encoding="utf-8") as f:
            css = f.read()
        self.assertRegex(css, r"@media \(min-width: 1000px\) \{\n  html\.hl-jf-side #inner_wrapper \.services-group:has\(#navidrome-card\) \.services-list \{ column-gap: 8px; \}")


class Run34(base.EditMode):
    """The page: the cards of different groups line up on the column lines of the tab, in the normal view and in Edit mode, and after Save and a reload."""

    def layout(self):
        p = helpers.panel()
        css = p.sizes_put("", {"group:Network & DNS": {"w": 12, "h": None, "u": "c"}, "group:Files & Photos": {"w": 12, "h": None, "u": "c"},
                               "group:Media & Entertainment": {"w": 24, "h": None, "u": "c"}})
        return p.grid_put(css, {"Network & DNS": cards({"tailscale-card": (0, 0, 6, 14), "adguard-card": (6, 0, 6, 14)}),
                                "Media & Entertainment": cards({"navidrome-card": (0, 0, 12, 14), "jellyfin-card": (12, 0, 12, 14)})},
                          {"Network & DNS": 12, "Media & Entertainment": 24})

    def open_with(self, width, css):
        ctx = self.browser.new_context(viewport={"width": width, "height": 900})
        self.addCleanup(ctx.close)
        ctx.add_init_script("try { localStorage.setItem('hl-player-shrunk', '0'); } catch (e) {}")
        page = ctx.new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.goto("http://127.0.0.1:%d/index.html" % self.web_port)
        page.wait_for_selector(".services-group[data-hl-group]", state="attached")
        page.add_style_tag(content=css)
        page.wait_for_timeout(400)
        return page

    def write_saved(self, css):
        path = os.path.join(os.path.dirname(self.services), "custom.css")
        with open(path, encoding="utf-8") as f:
            text = f.read()
        with open(path, "w", encoding="utf-8") as f:
            f.write(text.rstrip("\n") + "\n\n" + css)

    def off_lines(self, got):
        return {k: (round(v["dl"], 2), round(v["dr"], 2)) for k, v in got.items() if abs(v["dl"]) > 1 or abs(v["dr"]) > 1}

    def check_lines(self, got, where):
        self.assertEqual(self.off_lines(got), {}, "every card on a column line of the tab (%s)" % where)
        self.assertLessEqual(abs(got["jellyfin-card"]["l"] - got["immich-card"]["l"]), 1, "Jellyfin (Media, column 13) and the cards of Files & Photos start on one line (%s)" % where)
        self.assertLessEqual(abs(got["navidrome-card"]["r"] - got["adguard-card"]["r"]), 1, "Navidrome and the right card of Network & DNS end on one line (%s)" % where)
        self.assertLessEqual(abs(got["navidrome-card"]["l"] - got["tailscale-card"]["l"]), 1, "%s" % where)
        self.assertLessEqual(abs(got["jellyfin-card"]["r"] - got["nextcloud-card"]["r"]), 1, "%s" % where)

    def test_cards_of_different_groups_line_up_on_the_column_lines_at_every_width(self):
        for width in WIDTHS:
            page = self.open_with(width, self.layout())
            self.check_lines(page.evaluate(LINES), "%d px" % width)
            self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0, "no horizontal scrolling at %d px" % width)
            page.close()
        self.assertEqual(self.errors, [])

    def test_edit_mode_shows_the_same_lines_without_a_jump_and_gives_each_grid_the_columns_of_its_group(self):
        self.write_saved(self.layout())
        for width in WIDTHS:
            page = self.open_with(width, self.layout())
            before = page.evaluate(LINES)
            self.edit(page)
            page.wait_for_selector("html.hl-gridon", timeout=15000)
            page.wait_for_timeout(600)
            got = page.evaluate(LINES)
            self.check_lines(got, "Edit mode at %d px" % width)
            moved = {k: round(got[k]["l"] - v["l"], 2) for k, v in before.items() if abs(got[k]["l"] - v["l"]) > 1 or abs(got[k]["r"] - v["r"]) > 1}
            self.assertEqual(moved, {}, "no card moves sideways when Edit mode opens at %d px" % width)
            cols = page.evaluate("() => Object.fromEntries([...document.querySelectorAll('ul.grid-stack')].map(u => [u.closest('[data-hl-group]').getAttribute('data-hl-group'), u.style.getPropertyValue('--gs-columns')]))")
            self.assertEqual(cols, {"Network & DNS": "12", "Files & Photos": "12", "Media & Entertainment": "24"})
            page.close()
        self.assertEqual(self.errors, [])

    def test_an_arrow_key_on_the_side_of_a_group_moves_it_one_column_and_save_keeps_the_lines(self):
        self.write_saved(self.layout())
        before = self.saved_css()
        page = self.open_with(1440, self.layout())
        self.edit(page)
        page.wait_for_selector("html.hl-gridon", timeout=15000)
        z = page.locator(".services-group[data-hl-group='Network & DNS'] > .hl-rz-e")
        z.focus()
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(800)
        spans = page.evaluate("() => Object.fromEntries([...document.querySelectorAll('.services-group[data-hl-group]')].map(g => [g.getAttribute('data-hl-group'), getComputedStyle(g).getPropertyValue('--hl-span').trim()]))")
        self.assertEqual((spans["Network & DNS"], spans["Files & Photos"]), ("11", "12"), "one column narrower; the group beside it keeps its width and moves left with its edge")
        got = page.evaluate(LINES)
        self.assertEqual(self.off_lines(got), {}, "the cards of the narrower group are put on its 11 columns")
        self.assertEqual(page.evaluate("document.querySelector(\"[data-hl-group='Network & DNS'] ul.grid-stack\").style.getPropertyValue('--gs-columns')"), "11")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_css()
        self.assertIn("/* group:Network & DNS|11c|| */", saved)
        self.assertRegex(saved, r"/\* grid:Network & DNS\|r5;c11;")
        fresh = self.open_with(1440, saved[saved.find("/* >>> homelab sizes"):])
        after = fresh.evaluate(LINES)
        self.assertEqual(self.off_lines(after), {}, "after Save and a reload")
        self.assertEqual({k: (round(v["l"]), round(v["r"])) for k, v in after.items()}, {k: (round(v["l"]), round(v["r"])) for k, v in got.items()}, "the reload shows what Edit mode showed")
        self.undo_through_the_panel()
        self.assertEqual(self.saved_css(), before, "one Undo for the one Save")
        self.assertEqual(self.errors, [])


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_")]:
    setattr(Run34, _n, None)

if __name__ == "__main__":
    unittest.main()
