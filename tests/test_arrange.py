"""Arranging the dashboard on the page itself: cards inside a group, cards between groups and the order of the groups, saved as one change that Undo takes back in one step."""
import os
import time
import unittest

import helpers

SERVICES = """- Network & DNS:

    - Tailscale:
        id: tailscale-card
        href: http://192.168.1.5:1
    - AdGuard Home:
        id: adguard-card
        href: http://192.168.1.5:2
    - Speedtest:
        id: speedtest-card
        href: http://192.168.1.5:3

- Files & Photos:

    - Immich:
        id: immich-card
        href: http://192.168.1.5:4
    - Nextcloud:
        id: nextcloud-card
        href: http://192.168.1.5:5

- Media & Entertainment:

    - Navidrome:
        id: navidrome-card
        href: http://192.168.1.5:6
    - Jellyfin:
        id: jellyfin-card
        href: http://192.168.1.5:7

- Customize:

    - Control panel:
        id: customize-card
        href: http://192.168.1.5:8
"""

SETTINGS = """title: Home Lab
layout:
  Network & DNS:
    tab: Home
    icon: mdi-lan
  Files & Photos:
    tab: Home
    icon: mdi-folder-multiple-image
  Media & Entertainment:
    tab: Home
    icon: mdi-movie-open
    style: row
    columns: 2
  Customize:
    tab: Customize
    icon: mdi-tune
"""


def g(name, *cards):
    return {"name": name, "cards": list(cards)}


class Arrange(unittest.TestCase):
    def setUp(self):
        self.p = helpers.panel()
        os.makedirs(os.path.dirname(self.p.SERVICES), exist_ok=True)
        for path, text in ((self.p.SERVICES, SERVICES), (self.p.SETTINGS, SETTINGS), (self.p.CSS, "")):
            with open(path, "w") as f:
                f.write(text)

    def cards(self):
        return {x["name"]: [c["name"] for c in x["cards"]] for x in self.p.services_parse(self.p.read(self.p.SERVICES).split("\n"))}

    def groups(self):
        return [x["name"] for x in self.p.layout_groups(self.p.read(self.p.SETTINGS))]

    def arrange(self, *groups, tab="Home"):
        return self.p.api_arrange({"tab": tab, "groups": list(groups)})

    def test_a_card_moves_to_the_front_of_its_group(self):
        self.arrange(g("Network & DNS", "Speedtest", "Tailscale", "AdGuard Home"), g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin"))
        self.assertEqual(self.cards()["Network & DNS"], ["Speedtest", "Tailscale", "AdGuard Home"])
        self.assertEqual(self.cards()["Files & Photos"], ["Immich", "Nextcloud"])

    def test_a_card_moves_into_another_group_at_the_place_it_was_dropped(self):
        self.arrange(g("Network & DNS", "Tailscale", "Speedtest"), g("Files & Photos", "Immich", "AdGuard Home", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin"))
        self.assertEqual(self.cards()["Network & DNS"], ["Tailscale", "Speedtest"])
        self.assertEqual(self.cards()["Files & Photos"], ["Immich", "AdGuard Home", "Nextcloud"])

    def test_an_arrangement_that_changes_nothing_writes_nothing(self):
        before = (self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS))
        self.arrange(g("Network & DNS", "Tailscale", "AdGuard Home", "Speedtest"), g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin"))
        self.assertEqual((self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS)), before)

    def test_groups_change_order_on_their_own_tab_and_keep_their_settings(self):
        self.arrange(g("Media & Entertainment", "Navidrome", "Jellyfin"), g("Network & DNS", "Tailscale", "AdGuard Home", "Speedtest"), g("Files & Photos", "Immich", "Nextcloud"))
        self.assertEqual(self.groups(), ["Media & Entertainment", "Network & DNS", "Files & Photos", "Customize"])
        by = {x["name"]: x["props"] for x in self.p.layout_groups(self.p.read(self.p.SETTINGS))}
        self.assertEqual(by["Media & Entertainment"], {"tab": "Home", "icon": "mdi-movie-open", "style": "row", "columns": "2"})
        self.assertEqual(by["Customize"]["tab"], "Customize")

    def test_two_groups_can_swap_all_their_cards_without_losing_either_group(self):
        self.arrange(g("Network & DNS", "Immich", "Nextcloud"), g("Files & Photos", "Tailscale", "AdGuard Home", "Speedtest"), g("Media & Entertainment", "Navidrome", "Jellyfin"))
        self.assertEqual(self.cards()["Network & DNS"], ["Immich", "Nextcloud"])
        self.assertEqual(self.cards()["Files & Photos"], ["Tailscale", "AdGuard Home", "Speedtest"])
        by = {x["name"]: x["props"] for x in self.p.layout_groups(self.p.read(self.p.SETTINGS))}
        self.assertEqual(by["Files & Photos"]["icon"], "mdi-folder-multiple-image")

    def test_a_group_left_without_cards_is_removed(self):
        self.arrange(g("Network & DNS", "Tailscale", "AdGuard Home", "Speedtest", "Immich", "Nextcloud"), g("Files & Photos"), g("Media & Entertainment", "Navidrome", "Jellyfin"))
        self.assertNotIn("Files & Photos", self.cards())
        self.assertNotIn("Files & Photos", self.groups())

    def test_one_undo_takes_the_whole_arrangement_back(self):
        before = (self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS))
        self.arrange(g("Media & Entertainment", "Navidrome"), g("Network & DNS", "Speedtest", "Tailscale", "AdGuard Home", "Jellyfin"), g("Files & Photos", "Nextcloud", "Immich"))
        self.assertNotEqual((self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS)), before)
        self.assertEqual(self.p.undo(), "Dashboard arranged")
        self.assertEqual((self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS)), before)

    def refused(self, *groups, tab="Home"):
        before = (self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS))
        with self.assertRaises(self.p.Fail):
            self.arrange(*groups, tab=tab)
        self.assertEqual((self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS)), before)

    def test_a_list_that_does_not_match_the_file_is_refused_and_nothing_is_written(self):
        self.refused(g("Network & DNS", "Tailscale", "AdGuard Home"), g("Files & Photos", "Immich", "Nextcloud"))
        self.refused(g("Network & DNS", "Tailscale", "AdGuard Home", "Speedtest", "Ghost"), g("Files & Photos", "Immich", "Nextcloud"))
        self.refused(g("Network & DNS", "Tailscale", "Tailscale", "AdGuard Home", "Speedtest"), g("Files & Photos", "Immich", "Nextcloud"))

    def test_unknown_and_repeated_groups_are_refused(self):
        self.refused(g("Nowhere", "Tailscale"))
        self.refused(g("Files & Photos", "Immich", "Nextcloud"), g("Files & Photos", "Immich", "Nextcloud"))

    def test_the_panels_own_groups_cannot_be_arranged_here(self):
        self.refused(g("Customize", "Control panel"), tab="Customize")

    def test_the_card_that_belongs_to_the_panel_cannot_be_moved(self):
        self.refused(g("Network & DNS", "Tailscale", "AdGuard Home", "Speedtest", "Control panel"), g("Files & Photos", "Immich", "Nextcloud"), g("Customize"))

    def test_the_route_is_registered(self):
        with open(os.path.join(helpers.ROOT, "src", "homelab-panel", "12_http_handler.py"), encoding="utf-8") as f:
            self.assertIn('"/api/arrange": api_arrange', f.read())


TWO_TABS_SERVICES = """- Library Totals:

    - Jellyfin:
        id: stat-jellyfin
        href: http://192.168.1.5:7

- Music Library:

    - Downtify:
        id: stat-music
        href: http://192.168.1.5:9

- Files & Photos:

    - Immich:
        id: immich-card
        href: http://192.168.1.5:4
    - Nextcloud:
        id: nextcloud-card
        href: http://192.168.1.5:5

- Media & Entertainment:

    - Navidrome:
        id: navidrome-card
        href: http://192.168.1.5:6
    - Jellyfin:
        id: jellyfin-card
        href: http://192.168.1.5:7
    - Downtify:
        id: downtify-card
        href: http://192.168.1.5:9

- Photo Library:

    - Immich:
        id: stat-immich
        href: http://192.168.1.5:4
    - Nextcloud:
        id: stat-nextcloud
        href: http://192.168.1.5:5
"""

TWO_TABS_SETTINGS = """title: Home Lab
layout:
  Library Totals:
    tab: Stats
  Music Library:
    tab: Stats
  Files & Photos:
    tab: Home
  Media & Entertainment:
    tab: Home
  Photo Library:
    tab: Stats
"""


class ArrangeWithSameNamesOnTwoTabs(unittest.TestCase):
    """Jellyfin, Downtify, Immich and Nextcloud each have a card on Home and another one on Stats. Saving one tab must never touch the other."""

    def setUp(self):
        self.p = helpers.panel()
        os.makedirs(os.path.dirname(self.p.SERVICES), exist_ok=True)
        for path, text in ((self.p.SERVICES, TWO_TABS_SERVICES), (self.p.SETTINGS, TWO_TABS_SETTINGS), (self.p.CSS, "")):
            with open(path, "w") as f:
                f.write(text)

    def cards(self):
        out = {}
        for x in self.p.services_parse(self.p.read(self.p.SERVICES).split("\n")):
            lines = self.p.read(self.p.SERVICES).split("\n")
            out[x["name"]] = [(c["name"], self.p.card_fields(lines, c).get("id")) for c in x["cards"]]
        return out

    def test_saving_home_leaves_the_cards_of_the_stats_tab_alone(self):
        self.p.api_arrange({"tab": "Home", "groups": [g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Jellyfin", "Navidrome", "Downtify")]})
        c = self.cards()
        self.assertEqual(c["Library Totals"], [("Jellyfin", "stat-jellyfin")])
        self.assertEqual(c["Photo Library"], [("Immich", "stat-immich"), ("Nextcloud", "stat-nextcloud")])
        self.assertEqual(c["Music Library"], [("Downtify", "stat-music")])
        self.assertEqual(c["Media & Entertainment"], [("Jellyfin", "jellyfin-card"), ("Navidrome", "navidrome-card"), ("Downtify", "downtify-card")])

    def test_saving_the_stats_tab_leaves_the_cards_of_home_alone(self):
        self.p.api_arrange({"tab": "Stats", "groups": [g("Library Totals", "Jellyfin"), g("Music Library", "Downtify"), g("Photo Library", "Nextcloud", "Immich")]})
        c = self.cards()
        self.assertEqual(c["Photo Library"], [("Nextcloud", "stat-nextcloud"), ("Immich", "stat-immich")])
        self.assertEqual(c["Files & Photos"], [("Immich", "immich-card"), ("Nextcloud", "nextcloud-card")])
        self.assertEqual(c["Media & Entertainment"], [("Navidrome", "navidrome-card"), ("Jellyfin", "jellyfin-card"), ("Downtify", "downtify-card")])

    def test_moving_a_group_on_home_changes_only_the_layout_file(self):
        before = self.p.read(self.p.SERVICES)
        self.p.api_arrange({"tab": "Home", "groups": [g("Media & Entertainment", "Navidrome", "Jellyfin", "Downtify"), g("Files & Photos", "Immich", "Nextcloud")]})
        self.assertEqual(self.p.read(self.p.SERVICES), before)
        self.assertEqual([x["name"] for x in self.p.layout_groups(self.p.read(self.p.SETTINGS))], ["Library Totals", "Music Library", "Media & Entertainment", "Files & Photos", "Photo Library"])

    def test_a_same_named_card_moves_between_groups_of_the_same_tab_only(self):
        self.p.api_arrange({"tab": "Home", "groups": [g("Files & Photos", "Immich", "Nextcloud", "Jellyfin"), g("Media & Entertainment", "Navidrome", "Downtify")]})
        c = self.cards()
        self.assertEqual(c["Files & Photos"], [("Immich", "immich-card"), ("Nextcloud", "nextcloud-card"), ("Jellyfin", "jellyfin-card")])
        self.assertEqual(c["Library Totals"][0], ("Jellyfin", "stat-jellyfin"))

    def test_only_the_lines_of_the_moved_cards_change(self):
        before = self.p.read(self.p.SERVICES).split("\n")
        self.p.api_arrange({"tab": "Home", "groups": [g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Jellyfin", "Navidrome", "Downtify")]})
        after = self.p.read(self.p.SERVICES).split("\n")
        self.assertEqual(sorted(l for l in before if l.strip()), sorted(l for l in after if l.strip()))


class Sizes(unittest.TestCase):
    """Sizes of cards, groups and top bar widgets travel with the arrangement. They are kept in one marked block of custom.css, and one Undo takes the whole save back."""

    setUp = Arrange.setUp
    arrange = Arrange.arrange
    ALL = (g("Network & DNS", "Tailscale", "AdGuard Home", "Speedtest"), g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin"))

    def size(self, sizes):
        time.sleep(0.01)  # every save is kept in a folder named after the millisecond
        return self.p.api_arrange({"tab": "Home", "groups": list(self.ALL), "sizes": sizes})

    def saved(self):
        return self.p.sizes_get(self.p.read(self.p.CSS))

    def refused_size(self, sizes):
        before = (self.p.read(self.p.CSS), self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS))
        with self.assertRaises(self.p.Fail):
            self.size(sizes)
        self.assertEqual((self.p.read(self.p.CSS), self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS)), before)

    def test_a_card_a_group_and_a_top_bar_widget_are_saved_and_read_back(self):
        self.size({"card:tailscale-card": {"w": 440, "h": 120}, "group:Files & Photos": {"w": 600}, "top:datetime": {"w": 180}})
        self.assertEqual(self.saved(), {"card:tailscale-card": {"w": 440, "h": 120}, "group:Files & Photos": {"w": 600, "h": None}, "top:datetime": {"w": 180, "h": None}})

    def test_the_rules_only_apply_to_a_window_wider_than_a_phone(self):
        self.size({"card:tailscale-card": {"w": 440, "h": 120}, "group:Files & Photos": {"w": 600}, "top:datetime": {"w": 180}})
        css = self.p.read(self.p.CSS)
        for line in css.split("\n"):
            if line.endswith("*/") and "|" in line:
                self.assertTrue(line.startswith("@media (min-width: 701px)") or line.startswith("@media (min-width: 1181px)"), line)
            if "datetime" in line:
                self.assertTrue(line.startswith("@media (min-width: 1181px) and (max-width: 1479px)"), "the clock and the weather only change size where they have their own row")
        self.assertIn("#tailscale-card:not([data-hl-reset]) { width: 440px !important; max-width: 100% !important; flex: 0 0 auto !important; min-height: 120px !important; }", css)
        self.assertIn('[data-hl-group="Files & Photos"]:not([data-hl-reset]) { width: 600px !important;', css)
        self.assertIn('[class*="information-widget-datetime"]:not([data-hl-reset]) { width: 180px !important;', css)

    def test_the_widest_size_of_a_card_takes_the_whole_row_of_a_list_in_columns(self):
        self.size({"card:navidrome-card": {"w": 2400}, "card:tailscale-card": {"w": 440}, "group:Files & Photos": {"w": 2400}})
        css = self.p.read(self.p.CSS)
        self.assertIn("#navidrome-card:not([data-hl-reset]) { width: 2400px !important; max-width: 100% !important; flex: 0 0 auto !important; grid-column: 1 / -1 !important; }", css)
        self.assertNotIn("grid-column", [l for l in css.split("\n") if "#tailscale-card:not" in l][0], "a narrower card stays in its column")
        self.assertNotIn("grid-column", [l for l in css.split("\n") if 'data-hl-group="Files & Photos"' in l][0], "only cards get it")

    def test_a_group_with_a_card_of_its_own_width_is_saved_as_a_row_that_wraps(self):
        self.size({"card:tailscale-card": {"w": 440}, "flow:Network & DNS": {"w": 3}})
        self.assertEqual(self.saved()["flow:Network & DNS"], {"w": 3, "h": None})
        line = [l for l in self.p.read(self.p.CSS).split("\n") if "flow:Network & DNS|3|" in l][0]
        base = 'html body #inner_wrapper [data-hl-group="Network & DNS"] .services-list'
        self.assertTrue(line.startswith("@media (min-width: 701px) { " + base + " { --hl-flow: 1; display: flex !important; flex-flow: row wrap !important;"), line)
        self.assertIn("@media (min-width: 768px) { " + base + " > li { flex-basis: calc((100% - 1 * 0.5rem) / 2) !important; } }", line)
        self.assertIn("@media (min-width: 1024px) { " + base + " > li { flex-basis: calc((100% - 2 * 0.5rem) / 3) !important; } }", line)
        self.size({"flow:Files & Photos": {"w": 1}, "card:immich-card": {"w": 300}})
        line = [l for l in self.p.read(self.p.CSS).split("\n") if "flow:Files & Photos|1|" in l][0]
        self.assertIn("{ flex-basis: 100% !important; }", line, "one column stays one whole row")

    def test_the_row_that_wraps_goes_when_no_card_of_the_group_has_a_width_any_more(self):
        self.size({"card:tailscale-card": {"w": 440, "h": 80}, "card:adguard-card": {"w": 300}, "flow:Network & DNS": {"w": 2}})
        self.size({"card:tailscale-card": {"w": None}})
        self.assertIn("flow:Network & DNS", self.saved(), "another card still has a width")
        self.size({"card:adguard-card": None})
        self.assertNotIn("flow:Network & DNS", self.saved())
        self.assertEqual(list(self.saved()), ["card:tailscale-card"], "the height of one card is kept")

    def test_a_row_that_wraps_is_refused_for_anything_but_a_group_and_a_number_of_columns(self):
        self.size({"card:tailscale-card": {"w": 440}})
        for bad in ({"flow:Network & DNS": {"w": 0}}, {"flow:Network & DNS": {"w": 9}}, {"flow:Network & DNS": {"w": True}}, {"flow:Network & DNS": {"w": 2, "h": 40}},
                    {"flow:Network & DNS": {"h": 40}}, {"flow:Network & DNS": 3}, {"flow:Nothing": {"w": 2}}, {'flow:a"b': {"w": 2}}, {"flow:": {"w": 2}}):
            self.refused_size(bad)

    def test_a_second_save_changes_only_what_it_sends(self):
        self.size({"card:tailscale-card": {"w": 440, "h": 120}, "top:datetime": {"w": 180}})
        self.size({"card:tailscale-card": {"h": 160}, "top:weather": {"w": 200}})
        self.assertEqual(self.saved(), {"card:tailscale-card": {"w": 440, "h": 160}, "top:datetime": {"w": 180, "h": None}, "top:weather": {"w": 200, "h": None}})

    def test_none_takes_a_size_away_and_the_block_goes_when_nothing_is_left(self):
        self.size({"card:tailscale-card": {"w": 440}, "top:datetime": {"w": 180}})
        self.size({"card:tailscale-card": None})
        self.assertEqual(list(self.saved()), ["top:datetime"])
        self.size({"top:datetime": None})
        self.assertNotIn("homelab sizes", self.p.read(self.p.CSS))

    def test_a_save_without_sizes_leaves_the_saved_sizes_and_the_css_alone(self):
        self.size({"card:tailscale-card": {"w": 440}})
        before = self.p.read(self.p.CSS)
        self.arrange(*self.ALL)
        self.assertEqual(self.p.read(self.p.CSS), before)

    def test_the_same_sizes_again_write_nothing(self):
        self.size({"card:tailscale-card": {"w": 440}})
        css = self.p.read(self.p.CSS)
        self.size({"card:tailscale-card": {"w": 440}})
        self.assertEqual(self.p.read(self.p.CSS), css)

    def test_the_rest_of_the_css_file_is_not_touched(self):
        with open(self.p.CSS, "w") as f:
            f.write("/* mine */\nbody { color: red; }\n")
        self.size({"card:tailscale-card": {"w": 440}})
        self.assertTrue(self.p.read(self.p.CSS).startswith("/* mine */\nbody { color: red; }\n"))
        self.size({"card:tailscale-card": None})
        self.assertEqual(self.p.read(self.p.CSS), "/* mine */\nbody { color: red; }\n")

    def test_the_groups_per_row_block_and_the_sizes_block_live_side_by_side(self):
        with open(self.p.CSS, "w") as f:
            f.write(self.p.rows_put("", {"Links": 3}))
        self.size({"card:tailscale-card": {"w": 440}})
        self.assertEqual(self.p.rows_get(self.p.read(self.p.CSS)), {"Links": 3})
        self.size({"card:tailscale-card": None})
        self.assertEqual(self.p.rows_get(self.p.read(self.p.CSS)), {"Links": 3})

    def test_one_undo_takes_the_move_and_the_sizes_back_together(self):
        before = (self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS), self.p.read(self.p.CSS))
        self.p.api_arrange({"tab": "Home", "groups": [g("Network & DNS", "Speedtest", "Tailscale", "AdGuard Home"), g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin")], "sizes": {"card:speedtest-card": {"h": 100}}})
        self.assertNotEqual(self.p.read(self.p.CSS), before[2])
        self.assertEqual(self.p.undo(), "Dashboard arranged")
        self.assertEqual((self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS), self.p.read(self.p.CSS)), before)

    def test_sizes_that_are_not_on_the_grid_or_out_of_range_are_refused(self):
        for bad in ({"w": 450}, {"w": 60}, {"w": 2500}, {"h": 20}, {"h": 2020}, {"w": 440.0}, {"w": "440"}, {"w": True}, {"w": -20}):
            self.refused_size({"card:tailscale-card": bad})

    def test_unknown_keys_and_keys_that_could_break_the_css_are_refused(self):
        for key in ("card:ghost-card", "card:tailscale-card}", "card:", "group:Nowhere", 'group:Files & Photos"]{}', "group:a|b", "top:", "top:CPU", "top:a b", "top:cpu{}", "page:x", "tailscale-card", 7):
            self.refused_size({key: {"w": 200}})
        self.refused_size("card:tailscale-card")
        self.refused_size({"card:tailscale-card": 5})

    def test_a_refused_size_does_not_move_the_cards(self):
        before = self.p.read(self.p.SERVICES)
        with self.assertRaises(self.p.Fail):
            self.p.api_arrange({"tab": "Home", "groups": [g("Network & DNS", "Speedtest", "Tailscale", "AdGuard Home"), g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin")], "sizes": {"card:ghost-card": {"w": 200}}})
        self.assertEqual(self.p.read(self.p.SERVICES), before)

    def test_the_panel_copy_passes_the_sizes_on(self):
        with open(os.path.join(helpers.ROOT, "src", "panel-ui", "09_edit_bridge.js"), encoding="utf-8") as f:
            self.assertIn("sizes: d.sizes", f.read())

    def test_a_refresh_of_the_installer_keeps_the_sizes_block(self):
        inst = helpers.installer()
        self.size({"card:tailscale-card": {"w": 440}})
        live = self.p.read(self.p.CSS)
        with open(os.path.join(helpers.ROOT, "homepage-config", "custom.css"), encoding="utf-8") as f:
            shipped = f.read()
        merged = inst.css_tabs_block(shipped + "\n\n" + live, shipped)
        self.assertEqual(self.p.sizes_get(merged), {"card:tailscale-card": {"w": 440, "h": None}})


if __name__ == "__main__":
    unittest.main()
