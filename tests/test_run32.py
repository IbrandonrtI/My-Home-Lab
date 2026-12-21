"""Run 32 (edit-mode-75): the left edge of a group moves like in a visual builder, the handles of stacked grid cards, folded groups and the page zoom."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402

FILES = ".services-group[data-hl-group='Files & Photos']"
NET = ".services-group[data-hl-group='Network & DNS']"
BOX = "(s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, r: r.right }; }"


class Run32(base.EditMode):
    def groups_now(self, page):
        return page.evaluate("() => [...document.querySelectorAll('#layout-groups > .services-group')].filter(g => g.offsetHeight).map(g => { const r = g.getBoundingClientRect(); return [g.getAttribute('data-hl-group'), Math.round(r.left), Math.round(r.top), Math.round(r.width)]; })")

    def test_pulling_the_left_edge_of_a_group_moves_that_edge_and_the_group_on_its_left_gives_up_the_room(self):
        page = self.open(1200)
        self.edit(page)
        f0, n0 = page.evaluate(BOX, FILES), page.evaluate(BOX, NET)
        self.pull(page, FILES + " > .hl-rz-w", -60, 0)
        f1, n1 = page.evaluate(BOX, FILES), page.evaluate(BOX, NET)
        self.assertLess(abs(f1["y"] - f0["y"]), 1, "it stays in its row")
        self.assertLess(abs(f1["r"] - f0["r"]), 3, "the right edge stays")
        self.assertGreater(f1["w"], f0["w"] + 40, "the left edge moved and the group is wider")
        self.assertLess(abs((n0["w"] - n1["w"]) - (f1["w"] - f0["w"])), 3, "the group on the left gave up the same room")
        self.assertLess(abs(n1["x"] - n0["x"]), 1)
        self.assertLess(abs(n1["r"] - f1["x"]), 2, "no gap and no overlap between them")
        held = self.groups_now(page)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        sizes = self.saved_sizes()
        self.assertEqual((sizes["group:Files & Photos"].get("u"), sizes["group:Network & DNS"].get("u")), ("c", "c"), "in columns of the tab (edit-mode-77)")
        self.assertLessEqual(sizes["group:Files & Photos"]["w"] + sizes["group:Network & DNS"]["w"], 24, "the two shares still fit in one row of 24 columns")
        fresh = self.open(1200)
        fresh.wait_for_selector(".services-group[data-hl-group]", state="attached")
        fresh.add_style_tag(content=self.saved_css())
        fresh.wait_for_timeout(400)
        got = {g[0]: g for g in self.groups_now(fresh)}
        for name in ("Files & Photos", "Network & DNS"):
            want = [g for g in held if g[0] == name][0]
            self.assertLess(abs(got[name][3] - want[3]), 13, "%s keeps its width after a reload (a whole per cent of the row)" % name)
        self.assertEqual(got["Files & Photos"][2], got["Network & DNS"][2], "still in one row after a reload")
        self.assertEqual(self.errors, [])

    def test_the_arrow_keys_on_the_left_edge_of_a_group_move_that_edge(self):
        page = self.open(1200)
        self.edit(page)
        f0, n0 = page.evaluate(BOX, FILES), page.evaluate(BOX, NET)
        page.locator(FILES + " > .hl-rz-w").focus()
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(300)
        f1, n1 = page.evaluate(BOX, FILES), page.evaluate(BOX, NET)
        self.assertLess(abs(f1["y"] - f0["y"]), 1)
        self.assertLess(abs(f1["r"] - f0["r"]), 3, "the right edge stays")
        self.assertGreater(f1["w"], f0["w"] + 5, "the left edge moved left")
        self.assertLess(abs((n0["w"] - n1["w"]) - (f1["w"] - f0["w"])), 3, "the group on the left gave up the same room")

    def test_a_left_edge_pull_that_is_taken_back_with_a_double_click_leaves_nothing_to_save(self):
        page = self.open(1200)
        self.edit(page)
        before = self.groups_now(page)
        self.pull(page, FILES + " > .hl-rz-w", -60, 0)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        page.locator(FILES + " > .hl-rz-w").dblclick()
        page.locator(NET + " > .hl-rz-e").dblclick()
        page.wait_for_timeout(300)
        self.assertTrue(self.btn(page, "Save").is_disabled())
        self.assertEqual(self.groups_now(page), before)

    NODES = "() => Object.fromEntries([...document.querySelectorAll('li.grid-stack-item')].filter(l => l.gridstackNode && l.offsetHeight).map(l => [l.id, [l.gridstackNode.x, l.gridstackNode.y, l.gridstackNode.w, l.gridstackNode.h, l.parentNode.closest('[data-hl-group]').getAttribute('data-hl-group')]]))"

    def grid_page(self, width):
        page = self.open(width)
        self.edit(page)
        page.wait_for_selector("li.grid-stack-item .ui-resizable-s", state="attached")
        page.wait_for_timeout(800)
        return page

    def test_every_handle_of_a_grid_card_stays_inside_its_card(self):
        for width in (1440, 2560):
            page = self.grid_page(width)
            out = page.evaluate("""() => { const bad = [];
              for (const li of document.querySelectorAll('li.grid-stack-item')) { if (!li.offsetHeight) continue;
                const c = li.firstElementChild.getBoundingClientRect();
                for (const h of li.querySelectorAll(':scope > .ui-resizable-handle')) { const r = h.getBoundingClientRect();
                  if (r.left < c.left - 0.5 || r.top < c.top - 0.5 || r.right > c.right + 0.5 || r.bottom > c.bottom + 0.5) bad.push([li.id, h.className.split(' ').pop(), [r.left, r.top, r.right, r.bottom].map(Math.round), [c.left, c.top, c.right, c.bottom].map(Math.round)]); } }
              return bad; }""")
            self.assertEqual(out, [], "at %d px every handle is inside the visible box of its card" % width)
            page.close()

    def test_the_card_under_the_pointer_has_its_handles_on_top(self):
        page = self.grid_page(1440)
        page.locator("#adguard-card").hover()
        z = page.evaluate("() => [getComputedStyle(document.querySelector('#adguard-card > .ui-resizable-n')).zIndex, getComputedStyle(document.querySelector('#tailscale-card > .ui-resizable-s')).zIndex].map(Number)")
        self.assertGreater(z[0], z[1])

    def test_pulling_the_bottom_edge_of_a_card_with_a_card_below_it_changes_only_that_card(self):
        for width in (1440, 2560):
            page = self.grid_page(width)
            nodes = page.evaluate(self.NODES)
            pairs = [(a, b) for a, na in nodes.items() for b, nb in nodes.items() if a != b and na[4] == nb[4] and nb[1] == na[1] + na[3] and nb[0] < na[0] + na[2] and na[0] < nb[0] + nb[2]]
            self.assertGreater(len(pairs), 1, "the test page has cards with a card directly below")
            page.close()
            for upper, _lower in pairs:
                page = self.grid_page(width)
                before = page.evaluate(self.NODES)
                zoom = page.evaluate("() => parseFloat(getComputedStyle(document.documentElement).zoom) || 1")
                h = page.locator("#%s > .ui-resizable-s" % upper)
                h.scroll_into_view_if_needed()
                b = h.bounding_box()
                x, y = b["x"] + b["width"] / 4, b["y"] + b["height"] / 2
                page.mouse.move(x, y)
                page.mouse.down()
                for i in range(1, 9):
                    page.mouse.move(x, y + 3 * 5 * zoom * i / 8)
                page.mouse.up()
                page.wait_for_timeout(900)
                after = page.evaluate(self.NODES)
                bu, au = before[upper], after[upper]
                self.assertEqual(au[:3], bu[:3], "%s at %d px: its top, left and width stay" % (upper, width))
                self.assertGreater(au[3], bu[3], "%s at %d px is taller" % (upper, width))
                for k in before:
                    if k == upper:
                        continue
                    self.assertEqual([after[k][0], after[k][2], after[k][3]], [before[k][0], before[k][2], before[k][3]], "%s keeps its size and column when %s is pulled (%d px)" % (k, upper, width))
                    self.assertTrue(0 <= after[k][1] - before[k][1] <= au[3] - bu[3], "%s only makes room below %s (%d px)" % (k, upper, width))
                page.close()

    def test_a_folded_group_keeps_its_place_in_edit_mode_with_its_handles_on_its_title_bar(self):
        page = self.open(1440)
        page.evaluate("() => localStorage.setItem('hl-folded', JSON.stringify(['Network & DNS']))")
        page.reload()
        page.wait_for_selector("#hl-editbtn", state="attached")
        page.wait_for_timeout(1200)
        tops = "() => [...document.querySelectorAll('#layout-groups > .services-group')].filter(g => g.offsetHeight).map(g => [g.getAttribute('data-hl-group'), Math.round(g.getBoundingClientRect().left), Math.round(g.getBoundingClientRect().width), Math.round(g.getBoundingClientRect().height)])"
        was = page.evaluate(tops)
        self.edit(page)
        page.wait_for_timeout(800)
        now = page.evaluate(tops)
        self.assertEqual([g[0] for g in now], [g[0] for g in was])
        for a, b in zip(now, was):
            # The tolerances of A (run 31): 3 px for places and widths, 5 px for heights; the folded group itself keeps its height exactly.
            self.assertLessEqual(abs(a[1] - b[1]), 3, a[0])
            self.assertLessEqual(abs(a[2] - b[2]), 3, a[0])
            self.assertLessEqual(abs(a[3] - b[3]), 0 if a[0] == "Network & DNS" else 5, "%s: Edit mode does not unfold the group" % a[0])
        g = NET
        self.assertTrue(page.locator(g).first.evaluate("e => e.classList.contains('hl-folded')"))
        on_bar = page.evaluate("""(s) => { const g = document.querySelector(s), t = g.firstElementChild.getBoundingClientRect(), out = {};
          for (const h of g.querySelectorAll(':scope > .hl-ggrip, :scope > .hl-rz-e')) { h.scrollIntoView({ block: 'center' }); const r = h.getBoundingClientRect(), tt = g.firstElementChild.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            out[h.className] = r.width > 0 && r.top + r.height / 2 >= tt.top - 12 && r.top + r.height / 2 <= tt.bottom + 2 && (e === h || h.contains(e)); }
          return out; }""", g)
        self.assertTrue(on_bar and all(on_bar.values()), on_bar)
        for side in ("s", "se"):
            self.assertFalse(page.locator(g + " > .hl-rz-" + side).is_visible(), "no %s handle while folded" % side)
        was_w = page.evaluate(BOX, g)["w"]
        self.pull(page, g + " > .hl-rz-e", -60, 0)
        self.assertLess(page.evaluate(BOX, g)["w"], was_w - 40, "the width can be changed while folded")
        page.locator(g + " .hl-gfold").first.click()
        page.wait_for_timeout(700)
        self.assertTrue(page.locator(g + " > .hl-rz-s").is_visible(), "the height handle is back when the group is opened")

    def test_a_card_moved_by_drag_or_arrow_keys_lands_on_the_aimed_row_on_a_zoomed_page(self):
        for width in (1920, 2560):
            page = self.grid_page(width)
            zoom = page.evaluate("() => parseFloat(getComputedStyle(document.documentElement).zoom) || 1")
            self.assertNotEqual(zoom, 1, "the page is zoomed at %d px" % width)
            before = page.evaluate(self.NODES)["adguard-card"]
            grip = page.locator("#adguard-card > .hl-cgrip")
            grip.focus()
            page.keyboard.press("ArrowDown")
            page.wait_for_timeout(500)
            self.assertEqual(page.evaluate(self.NODES)["adguard-card"][:2], [before[0], before[1] + 6], "arrow key at %d px" % width)
            grip.scroll_into_view_if_needed()
            b = grip.bounding_box()
            x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
            row = 5 * zoom
            page.mouse.move(x, y)
            page.mouse.down()
            for i in range(1, 13):
                page.mouse.move(x, y + 20 * row * i / 12)
                page.wait_for_timeout(20)
            page.wait_for_timeout(200)
            page.mouse.up()
            page.wait_for_timeout(800)
            self.assertEqual(page.evaluate(self.NODES)["adguard-card"][:2], [before[0], before[1] + 26], "drag of 20 rows at %d px" % width)
            page.close()

    def saved_grid_css(self, group, cards):
        """A saved layout, written by the control panel's own rules (grid_rule)."""
        import helpers
        items = [{"id": cid, "x": x, "y": y, "w": w, "h": h, "lock": False} for cid, (x, y, w, h) in cards.items()]
        return helpers.panel().grid_rule(group, items)

    def test_a_card_of_a_saved_layout_opens_in_edit_mode_on_its_saved_row_at_every_zoom(self):
        bad = []
        for width in (1440, 1920, 2560):
            for y in range(146, 156):
                page = self.open(width)
                page.wait_for_selector(".services-group[data-hl-group]", state="attached")
                page.add_style_tag(content=self.saved_grid_css("Network & DNS", {"tailscale-card": (0, 0, 24, 12), "adguard-card": (0, y, 24, 12)}))
                page.wait_for_timeout(300)
                self.edit(page)
                page.wait_for_selector("li.grid-stack-item .ui-resizable-s", state="attached")
                got = page.evaluate(self.NODES)["adguard-card"][:4]
                if got != [0, y, 24, 12]:
                    bad.append((width, y, got))
                page.close()
        self.assertEqual(bad, [], "a saved card opens on its saved place (width, saved row, place in Edit mode)")


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_")]:
    setattr(Run32, _n, None)
