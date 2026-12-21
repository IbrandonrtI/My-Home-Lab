"""Run 33: a group of links missing from the layout (the "Others" group), the sizes of links, Same size on every group, and the browser's list of saved passwords over the sign-in of the control panel."""
import os
import sys
import time
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import helpers  # noqa: E402
import test_edit_mode as base  # noqa: E402
import test_grid as gridbase  # noqa: E402

SETTINGS = """title: Home Lab
layout:
  Network & DNS:
    tab: Home
    icon: mdi-lan
  Entertainment:
    tab: Links
    icon: mdi-popcorn
  Productivity:
    tab: Links
    icon: mdi-briefcase
  Customize:
    tab: Customize
    icon: mdi-tune
"""

# The way the user's own file writes the group: no entry in the layout, a list of links indented by two, and "icon :" with a space before the colon.
BOOKMARKS = """- Entertainment:
    - YouTube:
        - abbr: YT
          href: https://youtube.com/

- Productivity:
    - GitHub:
        - abbr: GH
          href: https://github.com/

- Others:
    - homepage:
      - abbr: HP
        href: https://gethomepage.dev/
        icon : https://example.com/hp.png

    - Indeed:
        - abbr: INDEED
          href: https://www.indeed.com/
"""


class LinksMissingFromTheLayout(unittest.TestCase):
    def setUp(self):
        self.p = helpers.panel()
        os.makedirs(os.path.dirname(self.p.SERVICES), exist_ok=True)
        for path, text in ((self.p.SERVICES, base.SERVICES), (self.p.SETTINGS, SETTINGS), (self.p.BOOKMARKS, BOOKMARKS), (self.p.CSS, "")):
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)

    def layout(self):
        return [(x["name"], x["props"].get("tab"), x["props"].get("icon")) for x in self.p.layout_groups(self.p.read(self.p.SETTINGS))]

    def test_a_key_with_a_space_before_its_colon_is_read_and_kept(self):
        groups = self.p.marks_parse(self.p.read(self.p.BOOKMARKS))[1]
        others = [g for g in groups if g["name"] == "Others"][0]
        self.assertEqual([e["name"] for e in others["links"]], ["homepage", "Indeed"])
        self.assertEqual(others["links"][0]["icon"], "https://example.com/hp.png", "the icon was dropped, and lost at the next Save")
        again = self.p.marks_parse(self.p.marks_write(*self.p.marks_parse(self.p.read(self.p.BOOKMARKS))))[1]
        self.assertEqual(again, groups)

    def test_at_start_a_group_of_links_missing_from_the_layout_goes_on_the_tab_of_the_other_groups_of_links_as_one_undo_step(self):
        before = self.p.read(self.p.SETTINGS)
        self.assertTrue(self.p.links_regen())
        self.assertEqual(self.layout(), [("Network & DNS", "Home", "mdi-lan"), ("Entertainment", "Links", "mdi-popcorn"), ("Productivity", "Links", "mdi-briefcase"),
                                         ("Others", "Links", None), ("Customize", "Customize", "mdi-tune")])
        self.assertEqual(self.p.read(self.p.BOOKMARKS), BOOKMARKS, "the bookmarks are not touched")
        self.assertFalse(self.p.links_regen(), "nothing is written a second time")
        self.assertEqual(self.p.undo(), "Groups of links put on the Links tab: Others")
        self.assertEqual(self.p.read(self.p.SETTINGS), before)

    def test_nothing_is_written_when_every_group_of_links_is_in_the_layout(self):
        with open(self.p.BOOKMARKS, "w", encoding="utf-8") as f:
            f.write(BOOKMARKS.split("- Others:")[0])
        before = self.p.read(self.p.SETTINGS)
        self.assertFalse(self.p.links_regen())
        self.assertEqual(self.p.read(self.p.SETTINGS), before)

    def test_a_save_of_the_links_puts_a_missing_group_in_the_layout_too(self):
        head, groups = self.p.marks_parse(self.p.read(self.p.BOOKMARKS))
        tx = self.p.Tx("Links")
        want = [{"name": g["name"], "was": g["name"], "links": [dict({k: e[k] for k in ("name", "abbr", "href", "icon", "description")}, was=e["name"]) for e in g["links"]]} for g in groups]
        self.p.links_apply(tx, head, groups, want, lambda lb: self.fail("no link was changed"))
        tx.commit()
        self.assertIn(("Others", "Links", None), self.layout())

    def test_a_link_can_have_a_box_lower_than_40_pixels_and_a_card_cannot(self):
        self.p.api_arrange({"tab": "Links", "groups": [], "sizes": {"link:others/homepage": {"h": 34}}})
        self.assertIn("/* link:others/homepage||34| */", self.p.read(self.p.CSS))
        with self.assertRaises(self.p.Fail) as e:
            self.p.api_arrange({"tab": "Links", "groups": [], "sizes": {"link:others/indeed": {"h": 19}}})
        self.assertIn("from 20 to 2000", str(e.exception))
        with self.assertRaises(self.p.Fail) as e:
            self.p.api_arrange({"tab": "Links", "groups": [], "sizes": {"group:Network & DNS": {"h": 34}}})
        self.assertIn("from 40 to 2000", str(e.exception))


class Run33(gridbase.GridEditor):
    pass


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(gridbase.GridEditor) if n.startswith("test_")]:
    setattr(Run33, _n, None)


class LinkSizes(Run33):
    def test_a_link_pulled_back_to_its_own_height_leaves_nothing_to_save(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        li = "li.bookmark:has(> a[data-bm=twitch])"
        page.locator(li).evaluate("e => e.style.setProperty('padding-bottom', '12px', 'important')")  # the live page gives a link 12 px below its box
        self.pull(page, li + " > .hl-rz-s", 0, -60)
        self.assertFalse(self.btn(page, "Save").is_enabled(), "a pull that ends where it began is no change (it was saved as a box of 34 px, which the panel refused)")
        self.assertEqual(self.errors, [])

    def test_a_link_box_lower_than_40_pixels_is_saved_without_the_size_message(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        li = "li.bookmark:has(> a[data-bm=twitch])"
        # The live page gives a link 12 px below its box, and a box of 34 px.
        page.locator(li).evaluate("e => { e.style.setProperty('padding-bottom', '12px', 'important'); e.firstElementChild.style.setProperty('height', '28px', 'important'); }")
        self.pull(page, li + " > .hl-rz-s", 0, 6)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        h = self.saved_sizes()["link:entertainment/twitch"]["h"]
        self.assertLess(h, 40)
        self.assertGreaterEqual(h, 20)
        self.assertEqual(self.errors, [])


class SameSizeEverywhere(Run33):
    def same(self, page, group):
        return page.locator(".bookmark-group:has(.bookmark-group-name:text-is('%s')) > .hl-lsame" % group)

    def heights(self, page):
        return page.evaluate("() => [...document.querySelectorAll('li.bookmark')].map(li => Math.round(li.getBoundingClientRect().height))")

    def test_every_group_of_links_has_same_size_between_add_link_and_edit_group(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        for name in ("Entertainment", "Productivity"):
            b = self.same(page, name)
            self.assertEqual(b.count(), 1, name)
            self.assertEqual(b.get_attribute("aria-label"), "Give the links of %s the same size" % name)
            g = page.locator(".bookmark-group:has(.bookmark-group-name:text-is('%s'))" % name)
            add, edit = g.locator(":scope > .hl-ladd").bounding_box(), g.locator(":scope > .hl-gedit").bounding_box()
            box = b.bounding_box()
            self.assertLessEqual(edit["x"] + edit["width"], box["x"] + 0.5, "Edit group is left of Same size")
            self.assertLessEqual(box["x"] + box["width"], add["x"] + 0.5, "Same size is left of + Add link")
        self.assertEqual(self.errors, [])

    def test_same_size_gives_every_link_the_height_of_the_tallest_and_save_keeps_it(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        self.pull(page, "li.bookmark:has(> a[data-bm=youtube]) > .hl-rz-s", 0, 40)
        tall = self.heights(page)[0]
        self.same(page, "Entertainment").click()
        hs = self.heights(page)
        self.assertEqual(hs[0], tall)
        self.assertLessEqual(abs(hs[1] - tall), 1, "Twitch takes the height of YouTube")
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()
        self.assertIsNotNone(saved["link:entertainment/twitch"]["h"])
        fresh = self.open(1200, "linktab.html")
        fresh.add_style_tag(content=self.saved_css())
        hs2 = self.heights(fresh)
        self.assertLessEqual(abs(hs2[0] - hs2[1]), 1, "the saved page shows the same heights")
        self.assertEqual(self.errors, [])

    def test_same_size_takes_away_link_widths_and_cancel_brings_the_old_layout_back(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        before = self.saved_css()
        w0 = self.link_width(page, "youtube")
        self.pull(page, "li.bookmark:has(> a[data-bm=youtube]) > .hl-rz-e", -80, 0)
        self.assertLess(self.link_width(page, "youtube"), w0 - 40)
        self.same(page, "Entertainment").click()
        self.assertLessEqual(abs(self.link_width(page, "youtube") - w0), 1, "back to the width of the column, as the other links")
        self.btn(page, "Cancel").click()
        with page.expect_event("load", timeout=20000):
            self.btn(page, "Discard changes?").click()
        self.assertEqual(self.saved_css(), before, "nothing was written")
        self.assertEqual(self.errors, [])

    def test_same_size_and_save_then_one_undo_brings_the_files_back(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        before = self.saved_css()
        self.pull(page, "li.bookmark:has(> a[data-bm=twitch]) > .hl-rz-s", 0, 30)
        self.same(page, "Entertainment").click()
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        self.assertNotEqual(self.saved_css(), before)
        self.undo_through_the_panel()
        self.assertEqual(self.saved_css(), before)

    def test_same_size_on_a_group_that_already_is_the_same_leaves_nothing_to_save(self):
        page = self.open(1200, "linktab.html")
        self.edit(page)
        self.same(page, "Productivity").click()
        self.assertFalse(self.btn(page, "Save").is_enabled())
        self.assertEqual(self.errors, [])

    def test_a_new_group_of_links_has_same_size_too(self):
        # A group added with Add group is written by the panel, and Homepage shows it after the reload; here it is written to the file and drawn on the page the same way.
        with open(self.bookmarks, "a", encoding="utf-8") as f:
            f.write("\n- Brand new:\n    - Example:\n        - href: https://example.com/\n    - Example two:\n        - href: https://example.org/\n")
        page = self.open(1200, "linktab.html")
        page.evaluate("""() => { const g = document.querySelector('.bookmark-group').cloneNode(true); g.querySelector('.bookmark-group-name').textContent = 'Brand new';
            const lis = g.querySelectorAll('li.bookmark'); lis[0].querySelector('.bookmark-name').textContent = 'Example'; lis[0].querySelector('a').href = 'https://example.com/';
            lis[1].querySelector('.bookmark-name').textContent = 'Example two'; lis[1].querySelector('a').href = 'https://example.org/';
            document.querySelector('#layout-groups').appendChild(g); }""")
        self.edit(page)
        b = self.same(page, "Brand new")
        self.assertEqual(b.count(), 1)
        self.pull(page, ".bookmark-group:has(.bookmark-group-name:text-is('Brand new')) li.bookmark >> nth=1 >> .hl-rz-s", 0, 40)
        b.click()
        hs = page.evaluate("() => [...[...document.querySelectorAll('.bookmark-group')].pop().querySelectorAll('li.bookmark')].map(li => Math.round(li.getBoundingClientRect().height))")
        self.assertLessEqual(abs(hs[0] - hs[1]), 1)
        self.assertGreater(hs[0], 50)
        self.assertEqual(self.errors, [])


class SameSizeOnTheClosedPlayer(Run33):
    def open(self, width=1200, name="index.html"):
        """The player closed, whatever an earlier test chose (the choice is kept in the browser)."""
        page = super().open(width, name)
        page.evaluate("localStorage.setItem('hl-player-shrunk', '1')")
        page.reload()
        page.wait_for_selector("#hl-editbtn", state="attached")
        return page

    def test_the_group_of_the_closed_player_has_same_size_and_it_opens_the_player_and_applies(self):
        page = self.open(1440, "index.html")
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-player-min')"), "the test page starts with the player closed")
        self.grid(page)
        media = page.locator(".services-group:has(#navidrome-card)")
        b = media.locator(":scope > .hl-gsame")
        self.assertEqual(b.count(), 1, "the group of the closed player has Same size like every other group")
        b.click()
        page.wait_for_function("() => !document.documentElement.classList.contains('hl-player-min')", timeout=5000)
        page.wait_for_function("() => !!document.querySelector('#navidrome-card').gridstackNode", timeout=8000)
        page.wait_for_timeout(500)
        nodes = page.evaluate("() => ['navidrome-card', 'jellyfin-card'].map(id => { const n = document.getElementById(id).gridstackNode; return [n.y, n.w, n.h]; })")
        self.assertEqual(nodes[0][2], nodes[1][2], "both cards take the height of the tallest")
        rows = {}
        for y, w, _h in nodes:
            rows[y] = rows.get(y, 0) + w
        self.assertEqual(set(rows.values()), {24}, "the cards of a row share its 24 columns")
        self.assertEqual(self.errors, [])

    def test_with_unsaved_changes_it_says_so_and_changes_nothing(self):
        page = self.open(1440, "index.html")
        self.grid(page)
        # An unsaved change: a group made narrower with the arrow key on its right edge.
        page.locator(".services-group:not(:has(#navidrome-card))[data-hl-size] > .hl-rz-e").first.focus()
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(300)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        page.locator(".services-group:has(#navidrome-card) > .hl-gsame").click()
        page.wait_for_timeout(600)
        self.assertTrue(page.evaluate("document.documentElement.classList.contains('hl-player-min')"), "the player stays closed")
        self.assertIn("Save or cancel first", page.locator("#hl-editbar .hl-edit-msg").inner_text())


class Plain(base.EditMode):
    pass


for _n in [n for n in dir(base.EditMode) if n.startswith("test_")]:
    setattr(Plain, _n, None)


class SavedPasswordList(Plain):
    """The browser draws its list of saved passwords as a window of its own, which a test cannot see. What closed it is the page: moving the pointer onto that window counts as leaving the page (mouseleave on the root), and the page blurred the frame, so the password field lost the focus. These tests check that, while the sign-in is open, the field keeps the focus and the form is not replaced, for 30 seconds of pointer moves over the box, the page and out of the window."""

    def panel_frame_page(self):
        page = self.open(1440, "index.html")
        page.evaluate("""(src) => { const li = document.createElement('li'); li.id = 'customize-card'; li.className = 'service';
            li.innerHTML = '<div class="service-card"><iframe style="width:600px;height:384px;border:0" src="' + src + '"></iframe></div>';
            document.querySelector('.services-list').appendChild(li); }""", "http://127.0.0.1:%d/" % self.panel_port)
        frame = page.frame_locator("#customize-card iframe")
        frame.locator("input[type=password]").wait_for(timeout=15000)
        return page, frame

    def the_form_is_real(self, frame):
        info = frame.locator("form").evaluate("""f => ({ inputs: [...f.elements].filter(e => e.tagName === 'INPUT').map(e => [e.type, e.name, e.id, e.autocomplete]),
            submit: !!f.querySelector('button[type=submit]') })""")
        self.assertEqual(info["inputs"], [["text", "username", "hlp-username", "username"], ["password", "password", "hlp-password", "current-password"]])
        self.assertTrue(info["submit"])

    def hold_for(self, page, frame_el, frame, seconds):
        """Moves the pointer over the box, the page around it and out of the window for `seconds`, and checks the focus and the form all the time."""
        fr = frame_el.element_handle().content_frame()
        fr.evaluate("() => { const f = document.querySelector('form'); f.__kept = 1; f.querySelector('input[type=password]').__kept = 1; }")
        frame.locator("input[type=password]").click()
        box = frame_el.bounding_box()
        points = [(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2), (box["x"] + 30, box["y"] + box["height"] - 20),
                  (box["x"] + box["width"] / 2, box["y"] + box["height"] + 40), (max(5, box["x"] - 40), box["y"] + 60), (box["x"] + box["width"] + 30, box["y"] + 30)]
        end, i, bad = time.time() + seconds, 0, []
        while time.time() < end:
            x, y = points[i % len(points)]
            page.mouse.move(x, y, steps=5)
            if i % 3 == 2:
                page.evaluate("document.documentElement.dispatchEvent(new MouseEvent('mouseleave'))")  # what the browser sends when the pointer goes onto its list
            i += 1
            s = fr.evaluate("() => { const a = document.activeElement, f = document.querySelector('form'); return [a && a.type, document.hasFocus(), !!(f && f.__kept), !!(a && a.__kept)]; }")
            if s != ["password", True, True, True]:
                bad.append((i, (round(x), round(y)), s))
            page.wait_for_timeout(200)
        self.assertGreater(i, 50)
        self.assertEqual(bad, [], "the password field lost the focus or the form was replaced")

    def test_the_control_panel_card_keeps_the_focus_and_its_form_for_30_seconds_of_pointer_moves(self):
        page, frame = self.panel_frame_page()
        self.the_form_is_real(frame)
        self.hold_for(page, page.locator("#customize-card iframe"), frame, 30)
        self.assertEqual(self.errors, [])

    def test_the_sign_in_of_edit_mode_keeps_the_focus_and_its_form_for_30_seconds_of_pointer_moves(self):
        page = self.open(1440, "index.html")
        self.btn(page, "Edit").click()
        page.wait_for_selector("html.hl-edit-login", timeout=15000)
        frame = page.frame_locator("#hl-edit-bridge")
        frame.locator("input[type=password]").wait_for(timeout=15000)
        self.the_form_is_real(frame)
        self.hold_for(page, page.locator("#hl-edit-bridge"), frame, 30)
        self.assertEqual(self.errors, [])

    def test_a_player_frame_still_gives_the_keys_back_to_the_page_when_the_pointer_moves_to_the_page(self):
        page = self.open(1440, "index.html")
        page.evaluate("""() => { const b = document.createElement('div'); b.id = 'hl-player-box'; b.style.cssText = 'position:absolute;left:10px;top:10px;width:300px;height:200px';
            b.innerHTML = '<iframe style="width:300px;height:200px;border:0" srcdoc="<input id=q>"></iframe>'; document.body.appendChild(b); }""")
        page.wait_for_timeout(300)
        page.frame_locator("#hl-player-box iframe").locator("#q").click()
        self.assertEqual(page.evaluate("document.activeElement.tagName"), "IFRAME")
        page.mouse.move(800, 600, steps=5)
        page.wait_for_timeout(200)
        self.assertEqual(page.evaluate("document.activeElement.tagName"), "BODY", "unchanged for the players: the page takes the keys again")


if __name__ == "__main__":
    unittest.main()
