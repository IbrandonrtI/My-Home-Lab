"""Fix from live run 15 (edit-mode-55): with no space at the sides, the handles stay inside the page."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402

SET0 = "() => document.getElementById('inner_wrapper').style.setProperty('--lk-side', '0px', 'important')"


class Audit55(base.EditMode):
    def test_with_no_space_at_the_sides_no_handle_sticks_out_and_the_page_does_not_scroll_sideways_while_editing(self):
        page = self.open(1440)
        self.edit(page)
        page.evaluate(SET0)
        page.wait_for_timeout(300)
        out = page.evaluate("""() => {
            const w = document.documentElement.clientWidth, bad = [];
            document.querySelectorAll('.hl-rz').forEach(h => {
                const r = h.getBoundingClientRect();
                if (r.width && (r.right > w + 0.5 || r.left < -0.5)) bad.push([h.className, Math.round(r.left), Math.round(r.right)]);
            });
            const iw = document.getElementById('inner_wrapper');
            return {bad: bad, over: iw.scrollWidth - iw.clientWidth, page: document.documentElement.scrollWidth - w};
        }""")
        self.assertEqual(out["bad"], [], "no handle is outside the window")
        self.assertLessEqual(out["over"], 0, "the page wrapper has nothing to scroll sideways")
        self.assertLessEqual(out["page"], 0)

    def test_a_group_at_the_right_edge_can_still_be_made_wider_or_narrower_with_its_right_handle_at_zero_space(self):
        page = self.open(1440)
        self.edit(page)
        page.evaluate(SET0)
        page.wait_for_timeout(300)
        n = page.evaluate("""() => [...document.querySelectorAll('.services-group[data-hl-size] > .hl-rz-e')]
            .filter(h => { const r = h.getBoundingClientRect(); return r.width > 0 && r.right <= document.documentElement.clientWidth + 0.5 && r.right > document.documentElement.clientWidth - 10; }).length""")
        self.assertGreaterEqual(n, 1, "a handle at the right edge is inside the window, so it can be taken")

    def test_with_the_normal_space_the_handles_still_sit_outside_the_group(self):
        page = self.open(1440)
        self.edit(page)
        page.wait_for_timeout(200)
        r = page.evaluate("""() => { const g = document.querySelector('.services-group[data-hl-size]'), h = g.querySelector(':scope > .hl-rz-e');
            return h.getBoundingClientRect().right - g.getBoundingClientRect().right; }""")
        self.assertGreaterEqual(r, 6.5, "7 px outside, as before")


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_") and n not in vars(Audit55)]:
    setattr(Audit55, _n, None)
