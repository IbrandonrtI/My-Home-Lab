"""Fixes after the audit of edit mode (edit-mode-51): handles, the wide layout, cancelling a drag, the reset and the size label."""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402


class Audit51(base.EditMode):
    def place(self, page, selector):
        return page.locator(selector).first.evaluate("e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }")

    def order(self, page):
        return page.evaluate("() => [...document.querySelectorAll('#layout-groups > .services-group')].map(g => g.getAttribute('data-hl-group'))")

    def cards(self, page, group):
        return page.evaluate("(g) => [...document.querySelectorAll('.services-group[data-hl-group=\"' + g + '\"] li.service')].map(c => c.id)", group)

    def test_no_item_has_a_top_handle(self):
        for name in ("index.html", "linktab.html", "stats.html"):
            page = self.open(1200, name)
            self.edit(page)
            self.assertGreater(page.locator("[data-hl-size]").count(), 3, name)
            for side in ("n", "ne", "nw"):
                self.assertEqual(page.locator("[data-hl-size] > .hl-rz-" + side).count(), 0, "%s has no %s handle" % (name, side))
            page.close()

    def test_a_left_handle_is_shown_only_on_the_last_group_of_a_full_row(self):
        page = self.open(1200)
        self.edit(page)
        shown = lambda g: page.evaluate("(g) => { const z = document.querySelector('.services-group[data-hl-group=\"' + g + '\"] > .hl-rz-w'); return !!z && !z.classList.contains('hl-rz-off') && z.getBoundingClientRect().width > 0; }", g)
        self.assertFalse(shown("Network & DNS"), "the first group of a row")
        self.assertTrue(shown("Files & Photos"), "the last group of a full row")
        self.assertFalse(shown("Media & Entertainment"), "a group alone in its row")
        page.close()

    def test_a_card_in_a_list_has_no_left_handle_only_the_two_players_can_have_one(self):
        for name in ("index.html", "stats.html"):
            page = self.open(1440, name)
            self.edit(page)
            ids = page.evaluate("() => [...document.querySelectorAll('[data-hl-size^=\"card:\"] > .hl-rz-w:not(.hl-rz-off)')].map(z => z.parentNode.id)")
            for i in ids:
                self.assertIn(i, ("navidrome-card", "jellyfin-card"), "%s shows a left handle on %s" % (name, i))
            page.close()

    def test_pulling_the_left_handle_keeps_the_right_edge(self):
        page = self.open(1200)
        self.edit(page)
        files = ".services-group[data-hl-group='Files & Photos']"
        was = self.place(page, files)
        self.pull(page, files + " > .hl-rz-w", -60, 0)
        now = self.place(page, files)
        self.assertGreater(now["w"], was["w"] + 40)
        self.assertLess(abs((now["x"] + now["w"]) - (was["x"] + was["w"])), 3)
        page.close()

    def test_on_a_wide_page_the_groups_flow_as_soon_as_edit_mode_opens_and_a_pull_of_the_bottom_edge_moves_nothing_else(self):
        page = self.open(1600)
        self.assertFalse(page.evaluate("() => document.getElementById('layout-groups').classList.contains('hl-free')"))
        self.edit(page)
        self.assertTrue(page.evaluate("() => document.getElementById('layout-groups').classList.contains('hl-free')"), "the flowing layout is on")
        self.assertIn("rows that wrap", page.locator("#hl-editbar").inner_text())
        tops = lambda: page.evaluate("() => [...document.querySelectorAll('#layout-groups > .services-group')].filter(g => g.offsetHeight).map(g => [g.getAttribute('data-hl-group'), Math.round(g.getBoundingClientRect().top), Math.round(g.getBoundingClientRect().left)])")
        before = tops()
        self.pull(page, ".services-group[data-hl-group='Network & DNS'] > .hl-rz-s", 0, 60)
        after = tops()
        self.assertEqual([a[0] for a in before], [a[0] for a in after])
        for b, a in zip(before, after):
            if b[0] == "Files & Photos":
                self.assertEqual(b[1:], a[1:], "%s did not move" % b[0])
        page.close()

    def test_escape_puts_a_dragged_card_back_and_nothing_is_changed(self):
        page = self.open(1200)
        self.edit(page)
        was = self.cards(page, "Network & DNS")
        x, y = self.centre(page, "#adguard-card > .hl-cgrip")
        tx, ty = self.centre(page, "#tailscale-card")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(tx, ty - 10, steps=8)
        self.assertEqual(page.locator(".hl-dragging").count(), 1)
        self.assertNotEqual(self.cards(page, "Network & DNS"), was, "the card moved while held")
        page.keyboard.press("Escape")
        page.mouse.up()
        self.assertEqual(self.cards(page, "Network & DNS"), was)
        self.assertEqual(page.locator(".hl-dragging").count(), 0)
        self.assertTrue(self.btn(page, "Save").is_disabled(), "Save stays off")
        page.close()

    def test_letting_go_of_a_group_outside_the_groups_puts_it_back(self):
        page = self.open(1200)
        self.edit(page)
        was = self.order(page)
        grip = ".services-group[data-hl-group='Files & Photos'] > .hl-ggrip"
        x, y = self.centre(page, grip)
        tx, ty = self.centre(page, ".services-group[data-hl-group='Network & DNS']")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(tx - 100, ty, steps=8)
        self.assertNotEqual(self.order(page), was, "the group moved while it was over the groups")
        page.mouse.move(tx, 8, steps=8)
        page.mouse.up()
        self.assertEqual(self.order(page), was)
        self.assertTrue(self.btn(page, "Save").is_disabled())
        page.close()

    def test_while_a_group_is_held_outside_the_groups_the_page_shows_it_at_its_old_place(self):
        page = self.open(1200)
        self.edit(page)
        was = self.order(page)
        grip = ".services-group[data-hl-group='Files & Photos'] > .hl-ggrip"
        x, y = self.centre(page, grip)
        tx, ty = self.centre(page, ".services-group[data-hl-group='Network & DNS']")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(tx - 100, ty, steps=8)
        self.assertNotEqual(self.order(page), was)
        page.mouse.move(tx, 8, steps=8)
        self.assertEqual(self.order(page), was, "shown at its old place while outside")
        page.mouse.up()
        page.close()

    def test_the_reset_of_a_card_gives_back_the_width_of_its_group(self):
        page = self.open(1200)
        self.edit(page)
        card, group = "#tailscale-card", ".services-group[data-hl-group='Network & DNS']"
        was_card, was_group = self.place(page, card), self.place(page, group)
        self.pull(page, card + " > .hl-rz-e", 120, 0)
        self.assertGreater(self.place(page, group)["w"], was_group["w"] + 40, "the group grew with the card")
        page.locator(card + " > .hl-rz-e").dblclick()
        page.wait_for_timeout(150)
        self.assertLess(abs(self.place(page, card)["w"] - was_card["w"]), 2)
        self.assertLess(abs(self.place(page, group)["w"] - was_group["w"]), 2)
        page.close()

    def test_the_size_label_shows_the_real_size_of_the_box(self):
        page = self.open(1200)
        self.edit(page)
        for sel, dx, dy in (("[data-hl-group='Network & DNS']", 60, 0), ("[data-hl-group='Network & DNS']", 0, 60)):
            grip = ".services-group" + sel + " > .hl-rz-" + ("e" if dx else "s")
            x, y = self.centre(page, grip)
            if not dx:
                x = page.locator(grip).first.bounding_box()["x"] + page.locator(grip).first.bounding_box()["width"] / 4
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + dx, y + dy, steps=6)
            text = page.locator(".hl-ghost").inner_text()
            box = self.place(page, ".services-group" + sel)
            m = re.match(r"(\d+) × (\d+)", text)
            self.assertIsNotNone(m, text)
            self.assertLess(abs(int(m.group(1)) - box["w"]), 2, text)
            self.assertLess(abs(int(m.group(2)) - box["h"]), 2, text)
            page.mouse.up()
        page.close()


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_")]:
    setattr(Audit51, _n, None)
