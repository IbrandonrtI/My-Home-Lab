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

    # ---- The row of charts on a grid ----

    def charts(self, items, **more):
        time.sleep(0.01)  # every save is kept in a folder named after the millisecond
        return self.p.api_arrange({"tab": "Stats", "groups": [], "grids": {"@charts": items}, **more})

    def chart(self, i, x, y, w, h, lock=0):
        return {"id": i, "x": x, "y": y, "w": w, "h": h, "lock": bool(lock)}

    def test_the_charts_are_saved_as_a_grid_and_their_older_sizes_are_taken_away(self):
        # Sizes of charts as the classic editor saved them before it was removed (edit-mode-74).
        self.p.write_atomic(self.p.CSS, self.p.sizes_put(self.p.read(self.p.CSS), {"graph:temp": {"w": 400, "h": 260}, "graph:plays": {"w": None, "h": None, "o": 1}}))
        self.assertIn("graph:temp", self.p.sizes_get(self.p.read(self.p.CSS)))
        self.charts([self.chart("temp", 0, 0, 12, 23), self.chart("plays", 12, 0, 12, 23, 1), self.chart("docker-cpu", 0, 23, 12, 21), self.chart("docker-mem", 12, 23, 12, 21)])
        css = self.p.read(self.p.CSS)
        self.assertEqual({k: len(v) for k, v in self.p.grid_get(css).items()}, {"@charts": 4})
        self.assertFalse([k for k in self.p.sizes_get(css) if k.startswith("graph:")])
        self.assertIn('#hl-graphs [data-hl-graph="plays"] { grid-column: 13 / span 12 !important; grid-row: 1 / span 23 !important; --hl-lock: 1; }', css)
        self.assertIn("#hl-graphs { --hl-grid: 1; display: grid !important;", css)
        self.assertIn("height: 220px !important", css)
        self.assertEqual(self.p.undo(), "Dashboard arranged")
        self.assertIn("graph:temp", self.p.sizes_get(self.p.read(self.p.CSS)))

    def test_a_card_can_end_far_down_a_tall_group_but_no_card_is_taller_than_400_rows(self):
        # At 1440 pixels the cards of the media group are stacked, and its last card ended at row 472; the Save was refused because no card could end below row 400 (run 31).
        low = [{"id": "tailscale-card", "x": 0, "y": 450, "w": 24, "h": 30, "lock": False}]
        self.p.api_arrange({"tab": "Home", "groups": [], "grids": {"Network & DNS": low}})
        self.assertEqual(self.p.grid_get(self.p.read(self.p.CSS))["Network & DNS"], low)
        for bad in ({"y": 0, "h": 401}, {"y": 3990, "h": 20}):
            item = dict(low[0], **bad)
            with self.assertRaises(self.p.Fail):
                self.p.api_arrange({"tab": "Home", "groups": [], "grids": {"Network & DNS": [item]}})

    def test_a_group_with_the_downloaders_row_ends_at_its_last_card_shown(self):
        # The apps of a closed Downloaders row are hidden and stay below every other card, so the list has no fixed height (edit-mode-74).
        items = [{"id": "navidrome-card", "x": 0, "y": 0, "w": 24, "h": 30, "lock": False}, {"id": "downloaders-card", "x": 0, "y": 30, "w": 24, "h": 10, "lock": False},
                 {"id": "metube-card", "x": 0, "y": 40, "w": 12, "h": 14, "lock": False}]
        rule = self.p.grid_rule("Media & Entertainment", items)
        self.assertIn("height: auto !important; margin-bottom: -8px !important;", rule)
        self.assertNotRegex(rule, r"height: \d+px !important")
        other = self.p.grid_rule("Files & Photos", [{"id": "immich-card", "x": 0, "y": 0, "w": 24, "h": 25, "lock": False}])
        self.assertIn("height: 117px !important;", other)

    def test_the_rules_of_the_group_of_the_navidrome_player_apply_only_while_the_player_is_open(self):
        items = [{"id": "navidrome-card", "x": 0, "y": 0, "w": 24, "h": 30, "lock": False}]
        rule = self.p.grid_rule("Media & Entertainment", items)
        sels = [l.strip().split(" {")[0] for l in rule.splitlines() if "{" in l and not l.startswith("@media")]
        self.assertTrue(sels and all(x.startswith("html:not(.hl-player-min) body #inner_wrapper") for x in sels), sels)
        other = self.p.grid_rule("Files & Photos", [{"id": "immich-card", "x": 0, "y": 0, "w": 24, "h": 25, "lock": False}])
        self.assertNotIn("hl-player-min", other)
        self.assertEqual(self.p.grid_get(self.p.grid_put("", {"Media & Entertainment": items})), {"Media & Entertainment": items})

    def test_the_layout_of_the_charts_is_read_back_and_can_be_taken_away(self):
        self.charts([self.chart("temp", 0, 0, 24, 20)])
        time.sleep(0.01)
        self.assertEqual(self.p.grid_get(self.p.read(self.p.CSS))["@charts"][0]["w"], 24)
        time.sleep(0.01)
        self.p.api_arrange({"tab": "Stats", "groups": [], "grids": {"@charts": None}})
        self.assertNotIn("homelab grid", self.p.read(self.p.CSS))

    def test_a_layout_saved_with_rows_of_ten_pixels_is_read_as_rows_of_five(self):
        old = "/* >>> homelab grid >>> written by the control panel; change it with Edit on the dashboard */\n/* grid:@charts|temp:0,2,12,10,0;plays:12,0,12,10,1 */\n/* <<< homelab grid <<< */\n"
        got = self.p.grid_get(old)["@charts"]
        self.assertEqual([(i["id"], i["x"], i["y"], i["w"], i["h"], i["lock"]) for i in got], [("temp", 0, 4, 12, 20, False), ("plays", 12, 0, 12, 20, True)])
        new = self.p.grid_get(self.p.grid_put("", {"@charts": got}))["@charts"]
        self.assertEqual(new, got)

    def test_the_saved_layouts_start_at_1000_pixels(self):
        self.charts([self.chart("temp", 0, 0, 24, 20)])
        css = self.p.read(self.p.CSS)
        block = css[css.index(self.p.GRID_B1):]
        self.assertIn("@media (min-width: 1000px) {", block)
        self.assertNotIn("701px", block)

    def old_block(self, grids):
        """The grid block as the version before edit-mode-71 wrote it: the same rules, from 701 pixels."""
        return self.p.grid_put("", grids).replace("@media (min-width: 1000px) {", "@media (min-width: 701px) {")

    def test_an_old_grid_block_is_written_again_from_its_marks_once_and_every_layout_is_kept(self):
        grids = {"@charts": [self.chart("temp", 0, 0, 12, 20), self.chart("plays", 12, 0, 12, 20, 1)],
                 "Network & DNS": [{"id": "tailscale-card", "x": 0, "y": 0, "w": 12, "h": 30, "lock": False}, {"id": "adguard-card", "x": 12, "y": 0, "w": 12, "h": 41, "lock": True}]}
        before = "/* the user's own rules */\nbody { color: red; }\n\n" + self.old_block(grids)
        with open(self.p.CSS, "w") as f:
            f.write(before)
        self.assertIn("701px", before)
        self.assertTrue(self.p.grid_regen())
        css = self.p.read(self.p.CSS)
        self.assertEqual(self.p.grid_get(css), self.p.grid_get(before))
        self.assertEqual(css, before.replace("@media (min-width: 701px) {", "@media (min-width: 1000px) {"), "written again in its place: only the width changes")
        self.assertNotIn("701px", css)
        self.assertEqual(css.count("@media (min-width: 1000px) {"), 2)
        self.assertTrue(css.startswith("/* the user's own rules */\nbody { color: red; }\n"))
        # The second start finds the new form and writes nothing.
        time.sleep(0.01)
        self.assertFalse(self.p.grid_regen())
        self.assertEqual(self.p.read(self.p.CSS), css)
        self.assertIn("written again", self.p.undo())
        self.assertEqual(self.p.read(self.p.CSS), before)

    def test_a_layout_saved_with_rows_of_ten_pixels_is_written_again_in_rows_of_five(self):
        old = "/* >>> homelab grid >>> written by the control panel; change it with Edit on the dashboard */\n@media (min-width: 701px) { }\n/* grid:@charts|temp:0,2,12,10,0;plays:12,0,12,10,1 */\n/* <<< homelab grid <<< */\n"
        with open(self.p.CSS, "w") as f:
            f.write(old)
        self.assertTrue(self.p.grid_regen())
        css = self.p.read(self.p.CSS)
        self.assertEqual(self.p.grid_get(css), self.p.grid_get(old))
        self.assertIn("|r5;temp:0,4,12,20,0;plays:12,0,12,20,1 */", css)

    def test_an_old_block_that_would_not_read_back_the_same_is_left_as_it_is(self):
        # A mark with no cards cannot be written again (an empty layout is not written), so the block stays and nothing is lost.
        old = self.old_block({"@charts": [self.chart("temp", 0, 0, 12, 20)]}).replace("/* <<< homelab grid", "/* grid:Files & Photos|r5; */\n/* <<< homelab grid")
        with open(self.p.CSS, "w") as f:
            f.write(old)
        self.assertFalse(self.p.grid_regen())
        self.assertEqual(self.p.read(self.p.CSS), old)

    def test_nothing_is_written_when_there_is_no_grid_block(self):
        with open(self.p.CSS, "w") as f:
            f.write("body { color: red; }\n")
        self.assertFalse(self.p.grid_regen())
        self.assertEqual(self.p.read(self.p.CSS), "body { color: red; }\n")

    def test_the_panel_writes_the_grid_block_again_when_it_starts(self):
        with open(os.path.join(helpers.ROOT, "src", "homelab-panel", "14_docker_commands.py"), encoding="utf-8") as f:
            self.assertIn("threading.Thread(target=grid_regen_safe, daemon=True).start()", f.read())

    def test_a_chart_layout_with_an_unknown_chart_or_a_bad_place_is_refused(self):
        for bad in ([self.chart("nope", 0, 0, 12, 20)], [self.chart("temp", 20, 0, 12, 20)], [self.chart("temp", 0, 0, 12, 20), self.chart("plays", 6, 5, 12, 20)], [self.chart("temp", 0, 0, 12, 20), self.chart("temp", 12, 0, 12, 20)], [self.chart("temp", 0, 0, 0, 20)]):
            with self.assertRaises(self.p.Fail):
                self.charts(bad)
        self.assertNotIn("homelab grid", self.p.read(self.p.CSS))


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

    def seed(self, sizes):
        """Sizes as the classic editor saved them before it was removed (edit-mode-74): they are only written this way now, never through the dashboard."""
        self.p.write_atomic(self.p.CSS, self.p.sizes_put(self.p.read(self.p.CSS), sizes))

    def first_start(self):
        """The panel module is shared by the tests: each start-up test starts as a panel that never put its layouts on the columns of their tab (columns_regen runs once)."""
        mark = os.path.join(self.p.STATE_DIR, "columns-77")
        if os.path.exists(mark):
            os.remove(mark)

    def on_columns(self, sizes):
        """The sizes of the block after the first start of edit-mode-77: Files & Photos, alone in its row at 49 %, covers 12 of the 24 columns of its tab."""
        out = dict(sizes)
        out["group:Files & Photos"] = {"w": 12, "h": None, "u": "c"}
        return out

    def old_sizes(self):
        """A sizes block as the version before edit-mode-72 wrote it (from 701 pixels), with a card, a group share, a row that wraps, a chart, a group of links and the clock."""
        sizes = {"card:metube-card": {"w": 726, "h": None}, "card:jellyfin-card": {"w": 758, "h": 413}, "group:Files & Photos": {"w": 49, "h": None, "u": "%"},
                 "flow:Media & Entertainment": {"w": 2, "h": None}, "graph:temp": {"w": None, "h": 301}, "bgroup:work": {"w": 40, "h": None, "u": "%"}, "top:datetime": {"w": 180, "h": None}}
        css = self.p.sizes_put("/* the user's own rules */\nbody { color: red; }\n", sizes)
        return css.replace("(min-width: 1000px)", "(min-width: 701px)")

    def test_an_old_sizes_block_is_written_again_from_its_marks_once_and_every_size_is_kept(self):
        before = self.old_sizes()
        self.assertIn("701px", before)
        with open(self.p.CSS, "w") as f:
            f.write(before)
        self.assertTrue(self.p.sizes_regen())
        css = self.p.read(self.p.CSS)
        self.assertEqual(self.p.sizes_get(css), self.p.sizes_get(before))
        self.assertNotIn("701px", css)
        self.assertIn("@media (min-width: 1000px) { html body #inner_wrapper #metube-card", css)
        self.assertIn("@media (min-width: 1181px) and (max-width: 1479px)", css, "the clock keeps its own range")
        self.assertTrue(css.startswith("/* the user's own rules */\nbody { color: red; }\n"))
        time.sleep(0.01)
        self.assertFalse(self.p.sizes_regen(), "the second start writes nothing")
        self.assertEqual(self.p.read(self.p.CSS), css)
        self.assertIn("Saved sizes written again", self.p.undo())
        self.assertEqual(self.p.read(self.p.CSS), before)

    def test_an_old_sizes_block_that_would_not_read_back_the_same_is_left_as_it_is(self):
        # A mark with no size at all is not written again (an empty size is dropped), so the block stays and nothing is lost.
        old = self.old_sizes().replace("/* <<< homelab sizes", "/* card:nextcloud-card||| */\n/* <<< homelab sizes")
        with open(self.p.CSS, "w") as f:
            f.write(old)
        self.assertFalse(self.p.sizes_regen())
        self.assertEqual(self.p.read(self.p.CSS), old)

    def test_a_start_with_both_blocks_written_again_leaves_them_in_place_and_the_next_start_writes_nothing(self):
        # The grid block before the sizes block, as on the dashboard after run 28, both from 701 pixels.
        grids = {"Network & DNS": [{"id": "tailscale-card", "x": 0, "y": 0, "w": 12, "h": 30, "lock": False}]}
        grid = self.p.grid_put("", grids).replace("(min-width: 1000px)", "(min-width: 701px)").strip("\n")
        sizes = self.old_sizes()
        a = sizes.index(self.p.SIZES_B1)
        before = sizes[:a] + grid + "\n\n" + sizes[a:] + "\n/* the user's rules after the blocks */\n"
        with open(self.p.CSS, "w") as f:
            f.write(before)
        self.first_start()
        self.p.grid_regen_safe()
        css = self.p.read(self.p.CSS)
        self.assertNotIn("701px", css)
        self.assertLess(css.index(self.p.GRID_B1), css.index(self.p.SIZES_B1), "the blocks stay where they were")
        self.assertTrue(css.endswith("/* the user's rules after the blocks */\n"))
        self.assertEqual((self.p.grid_get(css), self.p.sizes_get(css)), (self.p.grid_get(before), self.on_columns(self.p.sizes_get(before))),
                         "every size is kept; the share of a group is put on the columns of its tab (Network & DNS has no width, so its layout keeps its 24 columns)")
        time.sleep(0.01)
        self.assertEqual((self.p.columns_regen(), self.p.grid_regen(), self.p.sizes_regen()), ((False, []), False, False), "the next start writes nothing")
        self.assertEqual(self.p.read(self.p.CSS), css)

    def test_the_panel_writes_the_sizes_block_again_when_it_starts(self):
        before = self.old_sizes()
        with open(self.p.CSS, "w") as f:
            f.write(before)
        self.first_start()
        self.p.grid_regen_safe()
        self.assertNotIn("701px", self.p.read(self.p.CSS))
        self.assertEqual(self.p.sizes_get(self.p.read(self.p.CSS)), self.on_columns(self.p.sizes_get(before)))

    def test_a_size_in_any_whole_number_of_pixels_is_kept_and_a_height_also_writes_the_row_rule(self):
        self.size({"group:Files & Photos": {"h": 133}})
        self.assertEqual(self.saved()["group:Files & Photos"]["h"], 133)
        line = [l for l in self.p.read(self.p.CSS).split("\n") if "group:Files & Photos||133|" in l][0]
        self.assertIn('*:has(> [data-hl-group="Files & Photos"]:not([data-hl-reset])) { align-items: flex-start !important; }', line)
        self.size({"group:Network & DNS": {"w": 10, "u": "c"}})
        wl = [l for l in self.p.read(self.p.CSS).split("\n") if "group:Network & DNS|10c|" in l][0]
        self.assertNotIn("align-items", wl, "a width alone does not change how the row lines its items up")

    def test_old_sizes_of_cards_rows_of_cards_and_charts_keep_working_and_new_ones_are_refused(self):
        # The classic editor that saved them is gone (edit-mode-74): the grid saves cards and charts with the layout of their group.
        self.seed({"card:tailscale-card": {"w": 447, "h": 133}, "graph:temp": {"w": None, "h": 301}, "flow:Network & DNS": {"w": 2, "h": None}})
        css = self.p.read(self.p.CSS)
        line = [l for l in css.split("\n") if "card:tailscale-card|447|133|" in l][0]
        self.assertIn("html body #inner_wrapper#inner_wrapper *:has(> #tailscale-card:not([data-hl-reset])) { align-items: flex-start !important; }", line)
        gl = [l for l in css.split("\n") if "graph:temp||301|" in l][0]
        self.assertIn('#hl-graphs:has([data-hl-graph="temp"]:not([data-hl-reset])) { align-items: flex-start !important; }', gl)
        for key, val in (("card:tailscale-card", {"w": 400}), ("card:adguard-card", {"h": 120}), ("graph:temp", {"h": 260}), ("graph:plays", {"o": 1}), ("flow:Network & DNS", {"w": 3}), ("flow:Files & Photos", {"w": 1})):
            self.refused_size({key: val})
        # Another size saved keeps them as they are, and they can still be taken away.
        self.size({"top:datetime": {"w": 180}})
        self.assertEqual(sorted(self.saved()), ["card:tailscale-card", "flow:Network & DNS", "graph:temp", "top:datetime"])
        self.size({"card:tailscale-card": None, "graph:temp": None})
        self.assertEqual(sorted(self.saved()), ["top:datetime"], "the row that wraps goes with the last card width of its group")

    def refused_size(self, sizes):
        before = (self.p.read(self.p.CSS), self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS))
        with self.assertRaises(self.p.Fail):
            self.size(sizes)
        self.assertEqual((self.p.read(self.p.CSS), self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS)), before)

    def test_a_group_and_a_top_bar_widget_are_saved_and_read_back(self):
        self.size({"group:Network & DNS": {"h": 120}, "group:Files & Photos": {"w": 11, "u": "c"}, "top:datetime": {"w": 180}})
        self.assertEqual(self.saved(), {"group:Network & DNS": {"w": None, "h": 120}, "group:Files & Photos": {"w": 11, "h": None, "u": "c"}, "top:datetime": {"w": 180, "h": None}})
        # A page of an older version sends the share in per cent: it is kept in columns of the tab (46 % of 24 is 11.04).
        self.size({"group:Files & Photos": {"w": 46, "u": "%"}})
        self.assertEqual(self.saved()["group:Files & Photos"], {"w": 11, "h": None, "u": "c"})

    def test_the_rules_only_apply_from_1000_pixels_like_the_saved_grids(self):
        # They started at 701 pixels (wider than a phone) before edit-mode-72; now they start where the saved grid layouts and Edit mode start.
        self.seed({"card:tailscale-card": {"w": 440, "h": 120}})
        self.size({"group:Files & Photos": {"w": 600}, "top:datetime": {"w": 180}})
        css = self.p.read(self.p.CSS)
        self.assertNotIn("701px", css)
        for line in css.split("\n"):
            if line.endswith("*/") and "|" in line:
                self.assertTrue(line.startswith("@media (min-width: 1000px)") or line.startswith("@media (min-width: 1181px)"), line)
            if "datetime" in line:
                self.assertTrue(line.startswith("@media (min-width: 1181px) and (max-width: 1479px)"), "the clock and the weather only change size where they have their own row")
        self.assertIn("#tailscale-card:not([data-hl-reset]) { width: 440px !important; max-width: 100% !important; flex: 0 0 auto !important; min-height: 120px !important; }", css)
        self.assertIn('[data-hl-group="Files & Photos"]:not([data-hl-reset]) { width: calc((100%) * 11 / 24) !important;', css, "600 px of a row of 1300 px is 11.08 of its 24 columns")
        self.assertIn('[class*="information-widget-datetime"]:not([data-hl-reset]) { width: 180px !important;', css)

    def test_a_group_is_saved_as_a_share_of_its_row_and_a_width_in_pixels_from_before_becomes_a_share(self):
        self.size({"group:Files & Photos": {"w": 10, "u": "c"}, "group:Network & DNS": {"w": 520}})
        self.assertEqual(self.saved(), {"group:Files & Photos": {"w": 10, "h": None, "u": "c"}, "group:Network & DNS": {"w": 10, "h": None, "u": "c"}}, "520 px of a row of 1300 px is 9.6 of its 24 columns")
        self.assertIn("/* group:Files & Photos|10c|| */", self.p.read(self.p.CSS))
        self.size({"group:Network & DNS": {"w": None}})
        self.assertEqual(list(self.saved()), ["group:Files & Photos"])

    def test_an_older_width_in_pixels_that_is_not_touched_becomes_a_share_with_the_next_save(self):
        css = self.p.read(self.p.CSS)
        self.p.write_atomic(self.p.CSS, self.p.sizes_put(css, {"group:Network & DNS": {"w": 560, "h": None}, "card:tailscale-card": {"w": 440, "h": None}}))
        self.size({"top:datetime": {"w": 180}})
        saved = self.saved()
        self.assertEqual(saved["group:Network & DNS"], {"w": 10, "h": None, "u": "c"}, "560 px of a row of 1300 px is 10.34 of its 24 columns")
        self.assertEqual(saved["card:tailscale-card"], {"w": 440, "h": None}, "a card stays in pixels")

    def test_a_share_is_refused_for_a_card_and_outside_five_to_a_hundred_per_cent(self):
        self.refused_size({"card:tailscale-card": {"w": 40, "u": "%"}})
        self.refused_size({"group:Files & Photos": {"w": 4, "u": "%"}})
        self.refused_size({"group:Files & Photos": {"w": 101, "u": "%"}})
        self.refused_size({"group:Files & Photos": {"w": 40.5, "u": "%"}})

    def test_the_widest_size_of_a_card_takes_the_whole_row_of_a_list_in_columns(self):
        self.seed({"card:navidrome-card": {"w": 2400, "h": None}, "card:tailscale-card": {"w": 440, "h": None}, "group:Files & Photos": {"w": 2400, "h": None}})
        css = self.p.read(self.p.CSS)
        self.assertIn("#navidrome-card:not([data-hl-reset]) { width: 2400px !important; max-width: 100% !important; flex: 0 0 auto !important; grid-column: 1 / -1 !important; }", css)
        self.assertNotIn("grid-column", [l for l in css.split("\n") if "#tailscale-card:not" in l][0], "a narrower card stays in its column")
        self.assertNotIn("grid-column", [l for l in css.split("\n") if 'data-hl-group="Files & Photos"' in l][0], "only cards get it")

    def test_a_group_with_a_card_of_its_own_width_is_saved_as_a_row_that_wraps(self):
        self.seed({"card:tailscale-card": {"w": 440, "h": None}, "flow:Network & DNS": {"w": 3, "h": None}})
        self.assertEqual(self.saved()["flow:Network & DNS"], {"w": 3, "h": None})
        line = [l for l in self.p.read(self.p.CSS).split("\n") if "flow:Network & DNS|3|" in l][0]
        base = 'html body #inner_wrapper [data-hl-group="Network & DNS"] .services-list'
        box = 'html body #inner_wrapper#inner_wrapper [data-hl-group="Network & DNS"][data-hl-group="Network & DNS"][data-hl-group="Network & DNS"] .services-list'
        self.assertTrue(line.startswith("@media (min-width: 1000px) { " + box + " { --hl-flow: 1; display: flex !important; flex-flow: row wrap !important;"), line)
        self.assertIn("@media (min-width: 768px) { " + base + " > li { flex-basis: calc((100% - 1 * 0.5rem) / 2) !important; } }", line)
        self.assertIn("@media (min-width: 1024px) { " + base + " > li { flex-basis: calc((100% - 2 * 0.5rem) / 3) !important; } }", line)
        self.seed({"flow:Files & Photos": {"w": 1, "h": None}, "card:immich-card": {"w": 300, "h": None}})
        line = [l for l in self.p.read(self.p.CSS).split("\n") if "flow:Files & Photos|1|" in l][0]
        self.assertIn("{ flex-basis: 100% !important; }", line, "one column stays one whole row")

    def test_the_row_that_wraps_goes_when_no_card_of_the_group_has_a_width_any_more(self):
        self.seed({"card:tailscale-card": {"w": 440, "h": 80}, "card:adguard-card": {"w": 300, "h": None}, "flow:Network & DNS": {"w": 2, "h": None}})
        self.size({"card:tailscale-card": None})
        self.assertIn("flow:Network & DNS", self.saved(), "another card still has a width")
        self.size({"card:adguard-card": None})
        self.assertNotIn("flow:Network & DNS", self.saved())

    def test_a_row_that_wraps_is_refused_for_anything(self):
        for bad in ({"flow:Network & DNS": {"w": 0}}, {"flow:Network & DNS": {"w": 2}}, {"flow:Network & DNS": {"w": True}}, {"flow:Network & DNS": {"h": 40}},
                    {"flow:Network & DNS": 3}, {"flow:Nothing": {"w": 2}}, {'flow:a"b': {"w": 2}}, {"flow:": {"w": 2}}):
            self.refused_size(bad)

    def test_a_second_save_changes_only_what_it_sends(self):
        self.size({"group:Files & Photos": {"w": 10, "u": "c", "h": 120}, "top:datetime": {"w": 180}})
        self.size({"group:Files & Photos": {"h": 160}, "top:weather": {"w": 200}})
        self.assertEqual(self.saved(), {"group:Files & Photos": {"w": 10, "h": 160, "u": "c"}, "top:datetime": {"w": 180, "h": None}, "top:weather": {"w": 200, "h": None}})

    def test_none_takes_a_size_away_and_the_block_goes_when_nothing_is_left(self):
        self.size({"group:Files & Photos": {"h": 140}, "top:datetime": {"w": 180}})
        self.size({"group:Files & Photos": None})
        self.assertEqual(list(self.saved()), ["top:datetime"])
        self.size({"top:datetime": None})
        self.assertNotIn("homelab sizes", self.p.read(self.p.CSS))

    def test_a_save_without_sizes_leaves_the_saved_sizes_and_the_css_alone(self):
        self.size({"group:Files & Photos": {"h": 140}})
        before = self.p.read(self.p.CSS)
        self.arrange(*self.ALL)
        self.assertEqual(self.p.read(self.p.CSS), before)

    def test_the_same_sizes_again_write_nothing(self):
        self.size({"group:Files & Photos": {"h": 140}})
        css = self.p.read(self.p.CSS)
        self.size({"group:Files & Photos": {"h": 140}})
        self.assertEqual(self.p.read(self.p.CSS), css)

    def test_the_rest_of_the_css_file_is_not_touched(self):
        with open(self.p.CSS, "w") as f:
            f.write("/* mine */\nbody { color: red; }\n")
        self.size({"group:Files & Photos": {"h": 140}})
        self.assertTrue(self.p.read(self.p.CSS).startswith("/* mine */\nbody { color: red; }\n"))
        self.size({"group:Files & Photos": None})
        self.assertEqual(self.p.read(self.p.CSS), "/* mine */\nbody { color: red; }\n")

    def test_the_groups_per_row_block_and_the_sizes_block_live_side_by_side(self):
        with open(self.p.CSS, "w") as f:
            f.write(self.p.rows_put("", {"Links": 3}))
        self.size({"group:Files & Photos": {"h": 140}})
        self.assertEqual(self.p.rows_get(self.p.read(self.p.CSS)), {"Links": 3})
        self.size({"group:Files & Photos": None})
        self.assertEqual(self.p.rows_get(self.p.read(self.p.CSS)), {"Links": 3})

    def test_one_undo_takes_the_move_and_the_sizes_back_together(self):
        before = (self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS), self.p.read(self.p.CSS))
        self.p.api_arrange({"tab": "Home", "groups": [g("Network & DNS", "Speedtest", "Tailscale", "AdGuard Home"), g("Files & Photos", "Immich", "Nextcloud"), g("Media & Entertainment", "Navidrome", "Jellyfin")], "sizes": {"group:Network & DNS": {"h": 300}}})
        self.assertNotEqual(self.p.read(self.p.CSS), before[2])
        self.assertEqual(self.p.undo(), "Dashboard arranged")
        self.assertEqual((self.p.read(self.p.SERVICES), self.p.read(self.p.SETTINGS), self.p.read(self.p.CSS)), before)

    def test_sizes_that_are_out_of_range_or_not_whole_numbers_are_refused(self):
        for bad in ({"w": 60}, {"w": 2500}, {"w": 440.0}, {"w": "440"}, {"w": True}, {"w": -20}):
            self.refused_size({"top:datetime": bad})
        for bad in ({"h": 20}, {"h": 2020}, {"h": 140.0}, {"h": "140"}):
            self.refused_size({"group:Files & Photos": bad})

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
        self.size({"top:datetime": {"w": 180}})
        live = self.p.read(self.p.CSS)
        with open(os.path.join(helpers.ROOT, "homepage-config", "custom.css"), encoding="utf-8") as f:
            shipped = f.read()
        merged = inst.css_tabs_block(shipped + "\n\n" + live, shipped)
        self.assertEqual(self.p.sizes_get(merged), {"top:datetime": {"w": 180, "h": None}})


if __name__ == "__main__":
    unittest.main()


BOOKMARKS_TEXT = """---
- Entertainment:
    - YouTube:
        - abbr: YT
          href: https://youtube.com
    - Twitch:
        - abbr: TW
          href: https://twitch.tv
- Online Shopping:
    - Amazon:
        - abbr: AM
          href: https://amazon.com
"""


class Styles(unittest.TestCase):
    """Sizes of links, groups of links and charts, and the colors of everything, travel with the arrangement too, also on a tab that has no cards to arrange."""

    def setUp(self):
        self.p = helpers.panel()
        os.makedirs(os.path.dirname(self.p.SERVICES), exist_ok=True)
        for path, text in ((self.p.SERVICES, SERVICES), (self.p.SETTINGS, SETTINGS), (self.p.CSS, ""), (self.p.BOOKMARKS, BOOKMARKS_TEXT)):
            with open(path, "w") as f:
                f.write(text)

    def style(self, sizes=None, colors=None, tab="Links"):
        time.sleep(0.01)
        if colors is not None:
            self.p.api_colors({"colors": colors})
        if sizes is not None:
            self.p.api_arrange({"tab": tab, "groups": [], "sizes": sizes})

    def css(self):
        return self.p.read(self.p.CSS)

    def test_a_tab_without_cards_can_still_save_sizes(self):
        self.style({"link:entertainment/youtube": {"w": 200, "h": 60}})
        self.assertEqual(self.p.sizes_get(self.css()), {"link:entertainment/youtube": {"w": 200, "h": 60}})

    def test_an_arrangement_with_nothing_in_it_is_still_refused(self):
        with self.assertRaises(self.p.Fail):
            self.p.api_arrange({"tab": "Links", "groups": []})

    def test_a_link_and_a_group_of_links_get_rules_that_name_them_by_their_slugs(self):
        self.style({"link:online-shopping/amazon": {"w": 160}, "bgroup:entertainment": {"w": 420, "h": 200}, "lflow:online-shopping": {"w": 1}})
        css = self.css()
        self.assertIn('.bookmark-group[data-group="online-shopping"] li.bookmark:has(> a[data-bm="amazon"]):not([data-hl-reset]) { width: 160px !important; max-width: 100% !important; flex: 0 0 auto !important; }', css)
        self.assertIn('> .bookmark-group[data-group="entertainment"][data-group="entertainment"]:not([data-hl-reset]) { width: calc((100% - 18px) * 33 / 100) !important; max-width: 100% !important; flex: 0 0 auto !important;', css)
        self.assertIn("min-height: 200px !important;", css)
        self.assertIn('.bookmark-group[data-group="online-shopping"] ul { --hl-flow: 1;', css)
        self.assertIn("/* bflow */", css)

    def test_the_row_that_wraps_goes_when_no_link_or_group_has_a_width_any_more(self):
        self.style({"link:online-shopping/amazon": {"w": 160}, "lflow:online-shopping": {"w": 1}, "bgroup:entertainment": {"w": 420}})
        self.style({"link:online-shopping/amazon": None, "bgroup:entertainment": None})
        self.assertEqual(self.p.sizes_get(self.css()), {})
        self.assertNotIn("homelab sizes", self.css())

    def test_a_link_or_group_that_is_not_there_is_refused(self):
        for key in ("link:entertainment/vimeo", "link:music/youtube", "bgroup:music", "link:entertainment", "link:../x/y", "graph:other"):
            with self.assertRaises(self.p.Fail, msg=key):
                self.style({key: {"w": 200}})

    def test_the_old_places_and_sizes_of_the_charts_are_still_written(self):
        # Saved by the classic editor before it was removed (edit-mode-74); the grid editor arranges the charts now.
        self.p.write_atomic(self.p.CSS, self.p.sizes_put(self.css(), {"graph:temp": {"w": 400, "h": 260, "o": 2}, "graph:plays": {"w": None, "h": None, "o": 1}}))
        self.assertEqual(self.p.sizes_get(self.css()), {"graph:temp": {"w": 400, "h": 260, "o": 2}, "graph:plays": {"w": None, "h": None, "o": 1}})
        css = self.css()
        self.assertIn('#hl-graphs [data-hl-graph="temp"]:not([data-hl-reset]) { width: 400px !important; max-width: 100% !important; flex: 0 0 auto !important; min-height: 260px !important; order: 2 !important; }', css)
        self.assertIn("order: 1 !important;", css)

    def test_only_a_chart_has_a_place(self):
        for key in ("card:tailscale-card", "link:entertainment/youtube"):
            with self.assertRaises(self.p.Fail):
                self.style({key: {"o": 1}})
        for bad in (0, 5, True, "1"):
            with self.assertRaises(self.p.Fail):
                self.style({"graph:temp": {"o": bad}}, tab="Stats")

    def test_a_color_is_written_as_one_marked_line_for_the_item(self):
        self.style(colors={"card:tailscale-card": "#3A7BD5", "bgroup:entertainment": "#d5733a", "graph:docker-cpu": "#22aa66"})
        self.assertEqual(self.p.colors_get(self.css()), {"card:tailscale-card": "#3a7bd5", "bgroup:entertainment": "#d5733a", "graph:docker-cpu": "#22aa66"})
        css = self.css()
        self.assertIn("#tailscale-card:not([data-hl-nocolor]) { --lk-accent: 58, 123, 213 !important; }", css)
        self.assertIn("#tailscale-card > div:first-child:not([data-hl-nocolor]) { background: color-mix(in srgb, rgb(58, 123, 213) 26%", css)
        self.assertIn(':not([data-hl-nocolor]) :is(.service-group-name, .bookmark-group-name) { color: rgb(213, 115, 58) !important; }', css)

    def test_none_takes_a_color_away_and_the_block_goes_when_none_is_left(self):
        self.style(colors={"card:tailscale-card": "#3a7bd5", "link:entertainment/twitch": "#aa33aa"})
        self.style(colors={"card:tailscale-card": None})
        self.assertEqual(list(self.p.colors_get(self.css())), ["link:entertainment/twitch"])
        self.style(colors={"link:entertainment/twitch": None})
        self.assertNotIn("homelab colors", self.css())

    def test_colors_that_are_not_colors_are_refused(self):
        for bad in ("red", "#fff", "#12345g", "rgb(1,2,3)", "#3a7bd5; } body { display: none", 5, True):
            with self.assertRaises(self.p.Fail, msg=repr(bad)):
                self.style(colors={"card:tailscale-card": bad})
        with self.assertRaises(self.p.Fail):
            self.style(colors={"top:datetime": "#3a7bd5"})
        with self.assertRaises(self.p.Fail):
            self.style(colors={"card:nothing": "#3a7bd5"})
        self.assertNotIn("homelab colors", self.css())

    def test_one_undo_takes_a_color_back(self):
        self.style(colors={"link:entertainment/youtube": "#3a7bd5"})
        self.assertEqual(self.p.undo(), "Color changed")
        self.assertNotIn("homelab colors", self.css())


class StylesFollowTheirItems(unittest.TestCase):
    """A link or a group of links is named by its name in the sizes and colors blocks, so a rename carries them over and a removal clears them."""

    setUp = Styles.setUp
    css = Styles.css
    style = Styles.style

    def both(self):
        self.style({"link:entertainment/youtube": {"w": 200}, "bgroup:entertainment": {"w": 420}, "lflow:entertainment": {"w": 1}, "link:online-shopping/amazon": {"h": 60}})
        self.style(colors={"link:entertainment/youtube": "#3a7bd5", "bgroup:entertainment": "#d5733a"})

    def test_renaming_a_link_carries_its_size_and_color_over(self):
        self.both()
        self.p.api_link({"op": "edit", "group": "Entertainment", "old": "YouTube", "name": "Videos", "href": "https://youtube.com", "abbr": "YT"})
        self.assertIn("link:entertainment/videos", self.p.sizes_get(self.css()))
        self.assertNotIn("link:entertainment/youtube", self.p.sizes_get(self.css()))
        self.assertEqual(self.p.colors_get(self.css())["link:entertainment/videos"], "#3a7bd5")

    def test_renaming_a_group_of_links_carries_everything_in_it_over(self):
        self.both()
        self.p.api_link({"op": "group-rename", "group": "Entertainment", "to": "Fun Stuff"})
        sizes = self.p.sizes_get(self.css())
        self.assertEqual(sorted(sizes), ["bgroup:fun-stuff", "lflow:fun-stuff", "link:fun-stuff/youtube", "link:online-shopping/amazon"])
        self.assertEqual(sorted(self.p.colors_get(self.css())), ["bgroup:fun-stuff", "link:fun-stuff/youtube"])

    def test_removing_a_link_or_a_group_clears_what_was_set_on_it(self):
        self.both()
        self.p.api_link({"op": "remove", "group": "Entertainment", "name": "YouTube"})
        self.assertNotIn("link:entertainment/youtube", self.p.sizes_get(self.css()))
        self.assertEqual(list(self.p.colors_get(self.css())), ["bgroup:entertainment"])
        self.p.api_link({"op": "group-remove", "group": "Entertainment"})
        self.assertEqual(list(self.p.sizes_get(self.css())), ["link:online-shopping/amazon"])
        self.assertNotIn("homelab colors", self.css())

    def test_one_undo_takes_a_rename_and_what_followed_it_back(self):
        self.both()
        before = self.css()
        self.p.api_link({"op": "group-rename", "group": "Entertainment", "to": "Fun Stuff"})
        self.assertEqual(self.p.undo(), "Link group renamed")
        self.assertEqual(self.css(), before)

    def test_renaming_a_group_of_cards_carries_its_size_and_color_over(self):
        # The card and its row as the classic editor saved them before it was removed (edit-mode-74), and a group width saved now.
        self.p.write_atomic(self.p.CSS, self.p.sizes_put(self.p.read(self.p.CSS), {"flow:Files & Photos": {"w": 2, "h": None}, "card:immich-card": {"w": 300, "h": None}}))
        self.p.api_arrange({"tab": "Home", "groups": [], "sizes": {"group:Files & Photos": {"w": 600}}})
        time.sleep(0.01)
        self.p.api_colors({"colors": {"group:Files & Photos": "#3a7bd5"}})
        time.sleep(0.01)
        self.p.api_group({"op": "rename", "group": "Files & Photos", "to": "Pictures"})
        self.assertEqual(sorted(self.p.sizes_get(self.css())), ["card:immich-card", "flow:Pictures", "group:Pictures"])
        self.assertEqual(list(self.p.colors_get(self.css())), ["group:Pictures"])
