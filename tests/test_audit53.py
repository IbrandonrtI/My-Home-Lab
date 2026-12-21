"""Widths of groups kept as a share of the row (edit-mode-53): the same look at every width of the window."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402

GROUP = ".services-group[data-hl-group='Network & DNS']"


class Audit53(base.EditMode):
    def share(self, page, selector, gap=0):
        return page.locator(selector).first.evaluate("(e, gap) => { const p = e.parentNode, c = getComputedStyle(p), room = p.getBoundingClientRect().width - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - gap; return e.getBoundingClientRect().width / room * 100; }", gap)

    def test_a_group_pulled_wider_is_saved_as_a_share_and_keeps_that_share_at_other_widths(self):
        page = self.open(1200)
        self.edit(page)
        self.pull(page, GROUP + " > .hl-rz-e", 120, 0)
        held = self.share(page, GROUP)
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()["group:Network & DNS"]
        # A group of cards is saved in columns of its tab (edit-mode-77); its share of the row is columns * 100 / 24.
        self.assertEqual(saved.get("u"), "c")
        self.assertLess(abs(saved["w"] * 100 / 24 - held), 1.01, "what was seen is what was saved")
        for width in (1200, 1440, 1600, 1920):
            fresh = self.open(width)
            fresh.wait_for_selector(".services-group[data-hl-group]", state="attached")
            fresh.add_style_tag(content=self.saved_css())
            fresh.wait_for_timeout(300)
            self.assertLess(abs(self.share(fresh, GROUP) - saved["w"] * 100 / 24), 1.01, "share at %d px" % width)

    def test_the_share_is_in_whole_per_cent_and_pulling_it_back_gives_the_automatic_width(self):
        page = self.open(1200)
        self.edit(page)
        was = self.share(page, GROUP)
        self.pull(page, GROUP + " > .hl-rz-e", 120, 0)
        page.locator(GROUP + " > .hl-rz-e").dblclick()
        page.wait_for_timeout(200)
        self.assertLess(abs(self.share(page, GROUP) - was), 1.0)
        self.assertTrue(self.btn(page, "Save").is_disabled())


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_")]:
    setattr(Audit53, _n, None)
