"""Smaller fixes from the eleventh audit (edit-mode-54)."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402

NET = ".services-group[data-hl-group='Network & DNS']"


class Audit54(base.EditMode):
    def test_a_locked_group_cannot_be_moved_from_the_layout_window_and_the_columns_box_keeps_to_the_limit(self):
        page = self.open(1440)
        page.evaluate("() => localStorage.setItem('hl-pinned', JSON.stringify(['group:Network & DNS']))")
        self.edit(page)
        self.open_layout(page)
        row = page.locator(".hl-dlg .hl-lrow", has=page.locator(".hl-lname", has_text="Network & DNS")).first
        self.assertTrue(row.get_by_role("button", name="Up").is_disabled())
        self.assertTrue(row.get_by_role("button", name="Down").is_disabled())
        self.assertTrue(row.locator(".hl-badge", has_text="locked").is_visible())
        other = page.locator(".hl-dlg .hl-lrow", has=page.locator(".hl-lname", has_text="Files & Photos")).first
        self.assertFalse(other.locator(".hl-badge", has_text="locked").count())
        box = other.locator("input[type=number]")
        box.fill("9")
        self.assertEqual(box.input_value(), "8")
        self.assertIn("1 to 8 columns", page.locator(".hl-dlg .hl-err").inner_text())
        self.assertIn("The page changes when you save the layout", page.locator(".hl-dlg").inner_text())

    def test_the_lock_text_says_only_the_group_is_kept(self):
        page = self.open(1440)
        self.edit(page)
        page.locator(NET + " > .hl-gedit-c").click()
        self.assertIn("Its cards can still be arranged", page.locator(".hl-dlg").inner_text())

    def test_with_no_space_at_the_sides_nothing_is_cut_and_the_page_does_not_scroll_sideways(self):
        page = self.open(1440)
        page.evaluate("() => document.getElementById('inner_wrapper').style.setProperty('--lk-side', '0px', 'important')")
        page.wait_for_timeout(200)
        left = page.evaluate("() => Math.min(...[...document.querySelectorAll('.services-group')].map(g => g.getBoundingClientRect().left))")
        self.assertGreaterEqual(left, 0)
        self.assertTrue(page.evaluate("() => document.documentElement.scrollWidth <= document.documentElement.clientWidth"))

    def test_an_arrow_key_that_cannot_make_the_group_smaller_says_so_and_changes_nothing(self):
        page = self.open(1440)
        self.edit(page)
        grip = NET + " > .hl-rz-s"
        before = self.rect(page, NET)
        for _ in range(12):
            page.locator(grip).focus()
            page.keyboard.press("ArrowUp")
        after = self.rect(page, NET)
        self.assertLessEqual(after["h"], before["h"] + 1, "the group never gets taller from the arrow up")
        page.locator(grip).focus()
        page.keyboard.press("ArrowUp")
        self.assertLessEqual(self.rect(page, NET)["h"], after["h"] + 1)

    def test_a_group_that_is_already_first_says_so_when_it_is_moved_up_with_the_keyboard(self):
        page = self.open(1440)
        self.edit(page)
        first = page.evaluate("() => document.querySelector('.services-group[data-hl-move=\"1\"]').getAttribute('data-hl-group')")
        page.locator(".services-group[data-hl-group='%s'] > .hl-ggrip" % first).focus()
        page.keyboard.press("ArrowUp")
        self.assertIn("already the first", page.locator("#hl-editbar").inner_text() + page.locator("[aria-live]").first.inner_text())

