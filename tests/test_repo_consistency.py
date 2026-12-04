"""Checks that two files stay in agreement, or that something stays true across the whole repository.

These catch the kind of mistake no single-file check can: a number copied into two places, a step that needs a step that does not exist,
a stack file that nothing installs.
"""
import glob
import os
import re
import shutil
import subprocess
import unittest

import helpers

ROOT = helpers.ROOT

# Images allowed to follow a moving tag. Add to this list only on purpose: a pinned version is what makes an update something you choose.
FLOATING_IMAGES = {"henriquesebastiao/downtify:latest", "ghcr.io/alexta69/metube:latest", "netdata/netdata:stable", "redis:alpine",
                   "ghcr.io/immich-app/immich-server:release", "ghcr.io/immich-app/immich-machine-learning:release"}

try:
    import yaml
except ImportError:
    yaml = None


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


class NoDuplicateKeysLoader(yaml.SafeLoader if yaml else object):
    """A YAML loader that refuses a repeated key, which plain YAML would silently accept (the last one wins)."""


if yaml:
    def _construct(loader, node, deep=False):
        seen = set()
        for key_node, _ in node.value:
            key = loader.construct_object(key_node, deep=deep)
            if key in seen:
                raise yaml.YAMLError("repeated key %r on line %d" % (key, key_node.start_mark.line + 1))
            seen.add(key)
        return yaml.SafeLoader.construct_mapping(loader, node, deep)
    NoDuplicateKeysLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _construct)


class DashboardFrameWidth(unittest.TestCase):
    def test_the_jellyfin_box_width_is_the_same_in_the_page_script_and_in_the_installer_css(self):
        js = int(re.search(r"var JF_WIDE = (\d+);", read("homepage-config/custom.js")).group(1))
        m = helpers.installer()
        css = int(re.search(r"width: (\d+)px", m.JELLYFIN_BOX_CSS).group(1))
        self.assertEqual(js, css, "custom.js draws the Jellyfin box at JF_WIDE pixels and the installer's CSS rule hides the slideshow at that exact width")


class InstallerSteps(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.m = helpers.installer()

    def test_step_ids_are_unique(self):
        ids = [s.id for s in self.m.STEPS]
        self.assertEqual(len(ids), len(set(ids)), sorted({i for i in ids if ids.count(i) > 1}))

    def test_every_needed_step_exists_and_there_is_no_loop(self):
        by_id = self.m.BY_ID
        for s in self.m.STEPS:
            for n in s.needs:
                self.assertIn(n, by_id, "%s needs %s, which does not exist" % (s.id, n))
        state = {}

        def visit(s, path):
            if state.get(s.id) == 2:
                return
            self.assertNotEqual(state.get(s.id), 1, "a loop of needs: " + " -> ".join(path + [s.id]))
            state[s.id] = 1
            for n in s.needs:
                visit(by_id[n], path + [s.id])
            state[s.id] = 2
        for s in self.m.STEPS:
            visit(s, [])

    def test_every_step_has_a_title_and_a_known_group(self):
        for s in self.m.STEPS:
            self.assertTrue(s.title.strip(), s.id)
            self.assertIn(s.group, self.m.GROUPS, s.id)


class Stacks(unittest.TestCase):
    def files(self):
        return sorted(glob.glob(os.path.join(ROOT, "stacks", "*.yaml")))

    @unittest.skipUnless(yaml, "PyYAML is not installed")
    def test_stack_and_homepage_files_are_valid_yaml_without_repeated_keys(self):
        for path in self.files() + sorted(glob.glob(os.path.join(ROOT, "homepage-config", "*.yaml"))):
            with open(path, encoding="utf-8") as f:
                try:
                    yaml.load(f, NoDuplicateKeysLoader)
                except yaml.YAMLError as e:
                    self.fail("%s: %s" % (os.path.relpath(path, ROOT), e))

    def test_every_stack_file_is_used_by_the_installer(self):
        installer_source = read("installer/homelab-setup")
        for path in self.files():
            self.assertIn(os.path.basename(path), installer_source, "%s is not mentioned by the installer" % os.path.basename(path))

    def test_every_stack_the_installer_names_exists(self):
        for name in set(re.findall(r"stacks/([A-Za-z0-9_.-]+\.yaml)", read("installer/homelab-setup"))):
            self.assertTrue(os.path.exists(os.path.join(ROOT, "stacks", name)), name)

    def test_images_are_pinned_unless_listed(self):
        for path in self.files():
            for image in re.findall(r"^\s*image:\s*(\S+)", read(os.path.relpath(path, ROOT)), flags=re.M):
                image = re.sub(r"\$\{\w+:-([^}]*)\}", r"\1", image)   # a version kept in a variable: its default counts
                if image in FLOATING_IMAGES:
                    continue
                name = image.split("@")[0]
                tag = name.rsplit(":", 1)[1] if ":" in name.rsplit("/", 1)[-1] else ""
                self.assertTrue(re.search(r"\d", tag) and tag != "latest", "%s uses %s without a fixed version (add it to FLOATING_IMAGES only if that is on purpose)" % (os.path.basename(path), image))


class PageScripts(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "Node is not installed")
    def test_continue_watching_files_and_schedule_agree(self):
        """The dashboard reads two files that homelab-stats writes; Homepage only serves a file that existed when it started, so the installer must create both, and cron must run the command every minute."""
        js, setup, stats = read("homepage-config/custom.js"), read("installer/homelab-setup"), read("scripts/homelab-stats")
        for name in ("watching.json", "watching-posters.json"):
            self.assertIn("/images/" + name, js)
            self.assertIn('"%s"' % name, setup, name + " is not among the files created before Homepage starts")
            self.assertIn(name, stats)
        self.assertIn('"watching"', stats)
        self.assertIn('("homelab-stats watching", "* * * * * /usr/local/sbin/homelab-stats watching >/dev/null 2>&1")', setup)

    def test_the_continue_watching_card_id_matches_everywhere(self):
        """The installer writes the card, the dashboard script fills it, and the stylesheet sizes it, all by the same id."""
        js, css, setup = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("installer/homelab-setup")
        self.assertIn('WATCHING_ID = "watching-card"', setup)
        self.assertIn('getElementById("watching-card")', js)
        self.assertRegex(js, r"\(customize\|terminal\|navidrome\|watching\|downloaders\)-card")
        self.assertIn("li#watching-card", css)

    def test_the_downloaders_dropdown_names_the_same_cards_everywhere(self):
        """The installer groups two cards under the Downloaders card; the dashboard script hides and shows the same two by id, and the stylesheet sizes the row by its id."""
        js, css, setup, panel = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("installer/homelab-setup"), read("scripts/homelab-panel")
        installer = re.search(r"DOWNLOADERS_MEMBERS = \(([^)]*)\)", setup).group(1)
        script = re.search(r"var DL_APPS = \[([^\]]*)\]", js).group(1)
        self.assertEqual(re.findall(r'"([^"]+)"', installer), re.findall(r'"([^"]+)"', script))
        self.assertEqual(len(re.findall(r'"([^"]+)"', script)), 2)
        self.assertIn('DOWNLOADERS_ID = "downloaders-card"', setup)
        self.assertIn('getElementById("downloaders-card")', js)
        self.assertIn("li#downloaders-card", css)
        self.assertIn('("watching-card", "downloaders-card")', panel)
        stacks = read("stacks/music-downloader.yaml")
        for card in re.findall(r'"([^"]+)"', script):
            self.assertRegex(stacks, r"container_name:\s*%s\s" % card[:-len("-card")], "the card %s should belong to a container of the same name" % card)

    def test_edit_mode_and_the_panel_agree_on_the_frame_the_messages_and_the_route(self):
        """Edit mode on the dashboard talks to a hidden copy of the panel. The page script, the panel script, the stylesheet and the panel server must use the same names."""
        js, css, ui, panel = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("panel/ui/app.js"), read("scripts/homelab-panel")
        self.assertIn('"hl-edit-bridge"', js)
        self.assertIn("#hl-edit-bridge", css)
        self.assertIn('"/?only=edit"', js)
        self.assertIn('ONLY === "edit"', ui)
        for word in ("edit-ready", "edit-login", "edit-reply"):
            self.assertIn('"%s"' % word, js)
            self.assertIn('"%s"' % word, ui)
        self.assertIn("hle: 1", js)
        self.assertIn("d.hle !== 1", ui)
        for op in ("state", "arrange", "icons", "card", "link"):
            self.assertTrue('call("%s"' % op in js or 'applyChange({ %s: %s }, "%s"' % (op, op, op) in js, "the page calls %s" % op)
            self.assertRegex(ui, r"\b%s: async" % op)
        self.assertIn('"/api/arrange"', ui)
        self.assertIn('"/api/arrange": api_arrange', panel)

    def test_card_editing_on_the_page_uses_the_actions_fields_and_class_names_the_panel_and_the_stylesheet_know(self):
        """The card windows of Edit mode send card actions through the bridge. The bridge only passes the actions and fields of its own list, so a field the page sends but the list lacks would be dropped without an error."""
        js, css, ui, panel = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("panel/ui/app.js"), read("scripts/homelab-panel")
        ops = re.search(r"EDIT_CARD_OPS = \[([^\]]*)\]", ui)
        fields = re.search(r"EDIT_CARD_FIELDS = \[([^\]]*)\]", ui)
        self.assertIsNotNone(ops)
        self.assertIsNotNone(fields)
        ops, fields = re.findall(r'"([^"]+)"', ops.group(1)), re.findall(r'"([^"]+)"', fields.group(1))
        sent_ops = set(re.findall(r'applyCard\(\{ op: "([a-z-]+)"', js)) | set(re.findall(r'\{ op: "(edit|move)", group:', js[js.index("function editCard"):js.index("function addCard")]))
        self.assertEqual(sent_ops, {"add", "edit", "remove", "add-list", "move"})
        self.assertTrue(sent_ops <= set(ops), "every action the page sends is in the bridge list")
        for op in ops:
            self.assertIn('op == "%s"' % op, panel, "the panel knows the action %s" % op)
        sent_fields = set()
        for m in re.finditer(r"applyCard\(\{([^}]*)\}", js):
            sent_fields |= set(re.findall(r"\b([a-z]+):", m.group(1)))
        self.assertTrue(sent_fields <= set(fields), "fields sent by the page but not passed by the bridge: %s" % sorted(sent_fields - set(fields)))
        for field in fields:
            self.assertIn('body.get("%s"' % field, panel, "the panel reads the field %s" % field)
        self.assertIn("secrets", fields, "the key boxes of the card window send the key or password")
        self.assertIn('textInput("password"', js[js.index("function editCard"):js.index("function addCard")], "the key boxes hide what is typed")
        for cls in ("hl-cedit", "hl-gadd", "hl-dlg-back", "hl-dlg", "hl-gadd-solo", "hl-pick-grid", "hl-confirm", "hl-actions", "hl-err", "hl-badge"):
            self.assertIn(cls, js)
            self.assertIn("." + cls, css)
        self.assertIn("sessionStorage", js)
        state = ui[ui.index("const EDIT_OPS"):ui.index("icons: async")]
        for key in re.findall(r"\bc\.([a-z]+)\b", js[js.index("function editCard"):js.index("function addCard")]):
            self.assertIn("%s:" % key, state, "the bridge reports %s of a card, which the card window reads" % key)
        for key in ("locked", "fixed", "managed", "hl", "dot"):
            self.assertIn("%s:" % key, state)

    def test_link_editing_on_the_page_uses_the_actions_fields_and_class_names_the_panel_and_the_stylesheet_know(self):
        """The link windows of Edit mode send link actions through the bridge, which passes only the actions and fields of its own list."""
        js, css, ui, panel = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("panel/ui/app.js"), read("scripts/homelab-panel")
        ops = re.search(r"EDIT_LINK_OPS = \[([^\]]*)\]", ui)
        fields = re.search(r"EDIT_LINK_FIELDS = \[([^\]]*)\]", ui)
        self.assertIsNotNone(ops)
        self.assertIsNotNone(fields)
        ops, fields = re.findall(r'"([^"]+)"', ops.group(1)), re.findall(r'"([^"]+)"', fields.group(1))
        sent_ops = set(re.findall(r'applyLink\(\{ op: "([a-z-]+)"', js)) | set(re.findall(r'applyChange\(\{ link: \{ op: "([a-z-]+)"', js))
        self.assertEqual(sent_ops, {"add", "edit", "remove", "group-rename", "group-remove"})
        self.assertIn('call("link", { link: { op: "save", version: info.linksVersion', js, "Save sends the whole list with the version it was given")
        self.assertEqual(sent_ops | {"save"}, set(ops), "the bridge passes the actions the page sends and no others")
        link_api = panel[panel.index("def api_link"):panel.index("def api_group")]
        for op in ops:
            self.assertIn('op == "%s"' % op, link_api, "the panel knows the action %s" % op)
        sent_fields = {"version", "groups"}
        for m in re.finditer(r"applyLink\(\{([^}]*)\}", js):
            sent_fields |= set(re.findall(r"\b([a-z]+):", m.group(1)))
        self.assertTrue(sent_fields <= set(fields), "fields sent by the page but not passed by the bridge: %s" % sorted(sent_fields - set(fields)))
        for field in fields:
            self.assertIn('.get("%s"' % field, link_api, "the panel reads the field %s" % field)
        self.assertIn("hl-ladd", js)
        for cls in ("hl-bedit", "hl-gedit", "hl-cedit", "hl-gadd"):
            self.assertIn(cls, js)
            self.assertIn("." + cls, css)
        state = ui[ui.index("const EDIT_OPS"):ui.index("icons: async")]
        for key in re.findall(r"\bc\.([a-z]+)\b", js[js.index("function linkForm"):js.index("function linkProblem")]):
            self.assertIn("%s:" % key, state, "the bridge reports %s of a link, which the link window reads" % key)
        self.assertIn("linkGroup", js)
        self.assertIn("links:", state)
        self.assertIn("linksVersion:", state, "the page needs the version of the links to save a move")
        self.assertIn('body.get("version") != marks_version()', link_api)
        for word in ("data-hl-move", "data-hl-drop", "hl-ggrip", "placeLink", "placeBGroup"):
            self.assertIn(word, js)
        for cls in (".hl-ggrip", 'li.bookmark[data-hl-move="1"]', 'li.bookmark[data-hl-move="1"] > a *', '.bookmark-group[data-hl-move="1"]'):
            self.assertIn(cls, css)

    def test_the_look_drawer_on_the_page_uses_the_actions_fields_and_class_names_the_panel_and_the_stylesheet_know(self):
        """The drawer sends actions to the panel's hidden copy, reads the fields of its answer and is drawn by the stylesheet. The preview comes from the panel through the messages the dashboard already accepts."""
        js, css, ui = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("panel/ui/app.js")
        ops = re.search(r"const EDIT_LOOK_OPS = \{(.*?)\n\};\nObject\.assign\(EDIT_OPS, EDIT_LOOK_OPS\)", ui, re.S)
        self.assertTrue(ops, "the panel passes the look actions into the bridge")
        known = set(re.findall(r'^  "?((?:look|bg)[a-z-]*)"?: async', ops.group(1), re.M))
        used = set(re.findall(r'(?:call|lkAsk)\("((?:look|bg)[a-z-]*)"', js))
        self.assertEqual(used, known, "every action the drawer sends is in the panel's list, and every action in the list is used")
        reply = ui[ui.index("function editLookReply"):ui.index("function editTheme")]
        for key in set(re.findall(r"\blk\.([a-z]+)\b", js)) | set(re.findall(r"\br\.([a-z]+)\b", js[js.index("var lk = null"):js.index("function lkBar")])):
            self.assertIn(key + ":", reply + ops.group(1), "the drawer reads %s, which the panel must send" % key)
        for key in set(re.findall(r"\bs\.([a-zA-Z]+)\b", js[js.index("function lkSched"):js.index("function lkDraw")])):
            self.assertIn(key + ":", ui[ui.index("function schedState"):ui.index("function schedDirty")], "the Day and Night part reads %s" % key)
        for key in set(re.findall(r"\bt\.([a-z]+)\b", js[js.index("function lkSwatch"):js.index("function lkTile")])):
            self.assertIn(key + ":", ui[ui.index("function themeTileData"):ui.index("function scheduleStart")], "the tile reads %s" % key)
        self.assertIn('frames[i].id === "hl-edit-bridge"', js, "the dashboard accepts the preview from the hidden copy")
        for cls in (".hl-look", ".hl-themes", ".hl-theme", ".hl-shot", ".hl-shot-tabs", ".hl-shot-cards", ".hl-mine", ".hl-tag", ".hl-check"):
            self.assertIn(cls, css)
            self.assertIn(cls[1:], js, "the page script uses " + cls)

    def test_the_colors_and_shape_controls_of_the_drawer_use_settings_and_limits_the_panel_accepts(self):
        """Every setting the drawer changes must be one the bridge allows and the panel saves, with the same limits. A name or limit that differs makes the Save fail or silently drop the value."""
        js, css, ui, panel = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("panel/ui/app.js"), read("scripts/homelab-panel")
        numbers = {k: (int(a), int(b)) for k, a, b in re.findall(r"(\w+): \[(\d+), (\d+)\]", re.search(r"const EDIT_LOOK_NUMBERS = \{(.*?)\};", ui).group(1))}
        colors = re.findall(r'"(\w+)"', re.search(r"const EDIT_LOOK_COLORS = \[(.*?)\];", ui).group(1))
        flags = re.findall(r'"(\w+)"', re.search(r"const EDIT_LOOK_FLAGS = \[(.*?)\];", ui).group(1))
        choices = re.search(r"const EDIT_LOOK_CHOICES = \{(.*?)\};", ui).group(1)
        clean = panel[panel.index("def look_clean"):panel.index("def look_clean") + 6000]
        for key, (lo, hi) in numbers.items():
            self.assertRegex(clean, r'"%s" in raw:\s+out\["%s"\] = number\(raw\["%s"\], "[^"]+", %d, %d\)' % (key, key, key, lo, hi), "the panel accepts %s from %d to %d" % (key, lo, hi))
        for key in colors:
            self.assertRegex(clean, r'"%s" in raw:\s+out\["%s"\] = rgb_hex' % (key, key), key)
        for key in flags:
            self.assertRegex(clean, r'"%s" in raw:\s+out\["%s"\] = bool' % (key, key), key)
        for key in ("tone", "font"):
            self.assertIn('"%s" in raw' % key, clean)
            self.assertIn(key + ":", choices)
        for key in set(re.findall(r'lk(?:Slider|Color)\("[^"]+", "(\w+)"', js)):
            self.assertTrue(key in numbers or key in colors, "the drawer changes %s, which the bridge must allow" % key)
        for key in set(re.findall(r'lkSet\("(\w+)"', js)):
            self.assertTrue(key in numbers or key in colors or key in flags or key in ("tone", "font", "tabs", "paintAll", "paintStyle", "labelIcon", "background", "cards", "links", "labels", "motion", "iconStyle", "dockMode", "dock", "names", "helloName", "logo"), "the drawer sets %s, which the bridge must allow" % key)
        self.assertIn("tabNames", ui, "the bridge checks tab names")
        self.assertRegex(ui, r'motion: \["off", "subtle", "lively"\], iconStyle: \["plate", "none"\], dockMode: \["auto", "custom", "off"\]')
        self.assertEqual(sorted(re.findall(r'"(\w+)": "--lk-mo', panel)), ["lively", "off", "subtle"])
        self.assertRegex(panel, r'ICON_STYLES = \("plate", "none"\)')
        self.assertRegex(panel, r'DOCK_MODES = \("auto", "custom", "off"\)')
        self.assertRegex(ui, r'EDIT_LOOK_FLAGS = \[[^\]]*"hello"')
        self.assertRegex(clean, r'"hello" in raw:\s+out\["hello"\] = bool')
        self.assertIn("EDIT_NAME_MAX = 24", ui)
        self.assertRegex(panel, r"if len\(val\) > 24:\s+raise Fail\(\"A name can have up to 24 characters")
        self.assertIn(r'/[\x00-\x1f\x7f"\\<>{}`]/', ui, "the bridge refuses the characters the panel refuses in a name")
        self.assertIn(r're.search(r"[\x00-\x1f\x7f\"\\<>{}`]", val)', panel)
        self.assertRegex(panel, r"len\(val\) > 12")
        self.assertIn("x.length > 12", ui)
        self.assertRegex(panel, r"LOGO_DATA_MAX = 150_000")
        self.assertIn("EDIT_LOGO_DATA_MAX = 150000", ui, "the bridge allows the same logo size as the panel")
        self.assertRegex(panel, r"LOGO_SIZE = \(24, 96\)")
        self.assertRegex(panel, r"LOGO_ART_COUNT = 10")
        art = re.search(r"const LOGO_ART = \[(.*?)\n\];", ui, re.S)
        self.assertTrue(art and len(re.findall(r'^  \["', art.group(1), re.M)) == 10, "the panel's count of ready-made logos matches the drawer's")
        self.assertIn("x.size < 24 || x.size > 96", ui)
        self.assertIn("EDIT_LOGO_FILE_MAX = 15 * 1024 * 1024", ui)
        self.assertIn("(png|jpeg|webp|gif);base64", ui)
        self.assertIn("(png|jpeg|webp|gif);base64", panel)
        for route in ("/api/location/search", "/api/location"):
            self.assertIn('"%s"' % route, ui, "the bridge uses the panel's own " + route)
        for key in ("timeZone", "place"):
            self.assertIn('body.get("%s")' % key, panel, "the panel reads " + key)
        for op in ("logo-tiles", "logo-art", "logo-file", "place-search", "place-save"):
            self.assertIn('"%s"' % op, js, "the drawer asks for " + op)
            self.assertIn('"%s": async' % op, ui, "the bridge answers " + op)
        self.assertRegex(js, r"SKIP = /\^\(customize\|terminal\|navidrome\|watching\|downloaders\)-card\$/", "the quick launch row skips these cards")
        self.assertIn('const DOCK_SKIP = ["navidrome-card", "downloaders-card"]', ui, "so the bridge does not offer the cards the row skips")
        for key in ("names", "helloName", "dock"):
            self.assertRegex(clean, r'"%s" in raw|\("names", names_clean\)' % key)
        self.assertEqual(sorted(re.findall(r'"(\w+)"', re.search(r"const EDIT_LOOK_CHOICES = .*?paintStyle: \[(.*?)\]", ui).group(1))), ["gradient", "solid"])
        self.assertRegex(panel, r'PAINT_STYLES = \("gradient", "solid"\)')
        self.assertRegex(panel, r'LABEL_ICONS = \("plain", "circle", "square", "ring"\)')
        self.assertRegex(ui, r'labelIcon: \["plain", "circle", "square", "ring"\]')
        whole = panel[panel.index("def look_clean"):panel.index("def look_clean") + 9000]
        for key in ("paintAll", "paintStyle", "labelIcon", "cards", "links", "labels"):
            self.assertRegex(whole, r'(?:"%s" in raw|raw\.get\("%s"\))' % (key, key), "the panel saves %s" % key)
        state = ui[ui.index("function editBgState"):ui.index("function editLookChanged")]
        for key in set(re.findall(r"\bb\.([a-zA-Z]+)\b", js[js.index("function lkBackground"):js.index("function lkList")])):
            self.assertIn(key + ":", state, "the picture section reads %s, which the panel must send" % key)
        paint = panel[panel.index("def paint_state"):panel.index("def paint_state") + 2200]
        for key in set(re.findall(r"\bP\.([a-z]+)\b", js[js.index("function lkPaint()"):js.index("function lkThemes")])):
            self.assertIn('"%s"' % key, paint, "the card color list reads %s of the panel's list" % key)
        for key in set(re.findall(r"\bit\.([a-z]+)\b", js[js.index("function lkPaintSection"):js.index("function lkPaintLabels")])):
            self.assertIn('"%s"' % key, paint, "the rows read %s of each item" % key)
        self.assertIn("/api/background/upload", ui, "the picture goes to the panel's own upload")
        for cls in (".hl-looknav", ".hl-slider-h", ".hl-val", ".hl-colorrow", ".hl-swatches", ".hl-swatch", ".hl-tabrow", ".hl-pic", ".hl-paint", ".hl-prow", ".hl-ptxt", ".hl-lpart", ".hl-badge", ".hl-dim", ".hl-bulk", ".hl-bad-note"):
            self.assertIn(cls, css)
            self.assertIn(cls[1:], js, "the page script uses " + cls)

    def test_resizing_uses_the_same_names_in_the_page_script_the_stylesheet_and_the_panel(self):
        """The page script marks what can be resized, the panel writes the rules, and the stylesheet draws the handles. A name that differs in one place makes resizing stop without any error."""
        js, css, ui, panel = read("homepage-config/custom.js"), read("homepage-config/custom.css"), read("panel/ui/app.js"), read("scripts/homelab-panel")
        for word in ("data-hl-size", "data-hl-reset", "data-hl-group"):
            self.assertIn(word, js)
        self.assertIn("data-hl-reset", panel, "the saved rules must step aside while a size is being reset")
        self.assertIn("data-hl-group", panel + js, "groups are found by name")
        self.assertIn('"hl-rz hl-rz-" + side', js)
        for handle in ("hl-rz-e", "hl-rz-s", "hl-rz-se"):
            self.assertIn("." + handle, css)
        self.assertIn("[data-hl-size]", css)
        self.assertIn("sizes: d.sizes", ui)
        self.assertIn("data.sizes = sizesOut()", js)
        self.assertIn("homelab sizes", panel)
        step = re.search(r"STEP=(\d+)", js.replace(" ", ""))
        self.assertIsNotNone(step)
        self.assertIn("SIZE_STEP = %s" % step.group(1), panel, "the arrow keys of the page and the panel name the same step")
        rng = "(min-width: 1181px) and (max-width: 1479px)"
        self.assertIn(rng, js, "the page script gives the clock and the weather handles in this range")
        self.assertIn(rng, panel, "the panel writes their rule for this range")
        strip = re.search(r"@media \(min-width: (\d+)px\) \{\s*#inner_wrapper #widgets-wrap\.hl-stats-on \{ display: grid", css)
        self.assertIsNotNone(strip, "the one-row strip of the top bar")
        self.assertEqual(int(strip.group(1)) - 1, 1479, "the clock and the weather share a row with the numbers from the width where the strip starts, so their size range ends one pixel before it")

    def test_the_browser_scripts_parse(self):
        for rel in ("homepage-config/custom.js", "panel/ui/app.js"):
            r = subprocess.run(["node", "--check", os.path.join(ROOT, rel)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, "%s: %s" % (rel, r.stderr))


if __name__ == "__main__":
    unittest.main()
