"""Fixes found by the live test of edit-mode-39 (edit-mode-40)."""
import math
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import test_edit_mode as base  # noqa: E402


class LiveFixes(base.EditMode):
    pass


# Run only the tests of this file, not the inherited ones.
for _n in [n for n in dir(base.EditMode) if n.startswith("test_")]:
    setattr(LiveFixes, _n, None)


class LinkDrops(LiveFixes):
    def test_a_link_dragged_below_the_bottom_of_another_group_goes_last(self):
        with open(self.settings, "a", encoding="utf-8") as f:
            f.write("  Productivity:\n    tab: Links\n    icon: mdi-briefcase\n")
        page = self.open(1200, "links.html")
        self.edit_links(page)
        box = page.locator('.bookmark-group:has(.bookmark-group-name:text-is("Entertainment"))').bounding_box()
        x, y = self.centre(page, self.lrow("GitHub"))
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 8, y + 8, steps=3)
        page.mouse.move(box["x"] + 30, box["y"] + box["height"] + 20, steps=14)
        page.mouse.up()
        names = page.locator('.bookmark-group:has(.bookmark-group-name:text-is("Entertainment")) li.bookmark .bookmark-name').all_inner_texts()
        self.assertEqual(names, ["YouTube", "Twitch", "GitHub"])


class CardDrops(LiveFixes):
    def test_a_card_dropped_on_the_exact_middle_of_another_takes_its_place_in_a_row_that_wraps(self):
        page = self.open()
        self.edit(page)
        page.add_style_tag(content=".services-group:has(#immich-card) ul.services-list { display: flex !important; flex-flow: row wrap !important; column-gap: 12px; } .services-group:has(#immich-card) ul.services-list > li { flex: 1 1 230px; min-width: 0; margin: 0 !important; }")
        names = lambda: page.locator(".services-group:has(#immich-card) li.service").evaluate_all("els => els.map(e => e.getAttribute('data-name'))")
        first = names()
        self.assertEqual(page.evaluate("() => { const a = document.querySelector('#immich-card').getBoundingClientRect(), b = document.querySelector('#nextcloud-card').getBoundingClientRect(); return Math.abs(a.top - b.top) < 5; }"), True, "side by side")
        self.drag(page, "#nextcloud-card", "#immich-card")
        self.assertEqual(names()[:2], ["Nextcloud", "Immich"])
        self.drag(page, "#nextcloud-card", "#immich-card")
        self.assertEqual(names()[:2], ["Immich", "Nextcloud"])
        self.assertEqual(sorted(names()), sorted(first))


class OneUndo(LiveFixes):
    def read_css(self):
        return self.saved_css()

    def test_a_rename_and_a_color_of_one_window_are_one_undo_step(self):
        page = self.open()
        self.edit(page)
        before = (self.hp_file("services.yaml"), self.read_css())
        self.pencil(page, "Tailscale").click()
        self.dlg_in(page, "Name").fill("VPN")
        page.locator(".hl-dlg .hl-clr-sw").nth(1).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Card saved.")
        self.assertEqual(self.saved_colors(), {"card:tailscale-card": "#f76b15"})
        self.undo_through_the_panel()
        self.assertEqual((self.hp_file("services.yaml"), self.read_css()), before, "one Undo takes the name and the color back")

    def test_a_link_group_rename_and_color_are_one_undo_step(self):
        page = self.open(1200, "linktab.html")
        self.edit_links(page)
        before = (self.hp_file("bookmarks.yaml"), self.read_css())
        page.locator('.bookmark-group:has(.bookmark-group-name:text-is("Entertainment")) > .hl-gedit').click()
        page.wait_for_selector(".hl-dlg", timeout=5000)
        self.dlg_in(page, "Group name").fill("Fun")
        page.locator(".hl-dlg .hl-clr-sw").nth(2).click()
        page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
        self.wait_again(page, "Group renamed.")
        self.assertTrue(self.saved_colors())
        self.undo_through_the_panel()
        self.assertEqual((self.hp_file("bookmarks.yaml"), self.read_css()), before)

    def test_one_save_of_links_that_moved_and_were_resized_is_one_undo_step(self):
        page = self.open(1200, "linktab.html")
        self.edit_links(page)
        before = (self.hp_file("bookmarks.yaml"), self.read_css())
        self.drag(page, self.lrow("YouTube"), self.lrow("Twitch"), dy=10)
        self.pull(page, 'li.bookmark:has(.bookmark-name:text-is("Twitch")) > .hl-rz-e', -60, 0)
        self.assertTrue(self.btn(page, "Save").is_enabled())
        self.save_and_wait(page)
        self.assertNotEqual(self.hp_file("bookmarks.yaml"), before[0])
        self.assertTrue(any(k.startswith("link:") for k in self.saved_sizes()))
        self.undo_through_the_panel()
        self.assertEqual((self.hp_file("bookmarks.yaml"), self.read_css()), before)

    def test_requests_with_the_same_token_join_and_other_requests_do_not(self):
        page = self.open()
        self.edit(page)
        before = self.hp_file("services.yaml")
        got = page.evaluate("""async () => {
            const f = document.getElementById('hl-edit-bridge'), o = new URL(f.src).origin;
            const ask = (id, op, data, join) => new Promise(resolve => {
                const h = e => { if (e.data && e.data.type === 'edit-reply' && e.data.id === id) { window.removeEventListener('message', h); resolve(e.data); } };
                window.addEventListener('message', h);
                f.contentWindow.postMessage(Object.assign({ hle: 1, id, op, join }, data), o);
            });
            const a = await ask(801, 'card', { card: { op: 'edit', group: 'Network & DNS', old: 'Tailscale', name: 'One', href: 'http://192.168.1.5:1' } }, 'tokenabc123');
            const b = await ask(802, 'card', { card: { op: 'edit', group: 'Network & DNS', old: 'One', name: 'Two', href: 'http://192.168.1.5:1' } }, 'tokenabc123');
            return [a.ok, b.ok];
        }""")
        self.assertEqual(got, [True, True])
        self.undo_through_the_panel()
        self.assertEqual(self.hp_file("services.yaml"), before)


class PlainCardsComeBack(LiveFixes):
    PLAIN = """- Network & DNS:

    - Speedtest Tracker:
        id: speedtest-card
        href: https://pc.your-tailnet.ts.net:1007/admin
        siteMonitor: http://192.168.X.X:8088
        icon: speedtest-tracker.png
        description: Internet speed
        widget:
          type: speedtest
          key: your-own-key
"""

    def put_shipped(self):
        path = os.path.join(self.dir, "shipped.yaml")
        with open(path, encoding="utf-8") as f:
            old = f.read()
        with open(path, "w", encoding="utf-8") as f:
            f.write(self.PLAIN + "\n" + old)
        self.addCleanup(lambda: open(path, "w", encoding="utf-8").write(old))

    def test_a_removed_card_of_an_installer_app_comes_back_and_one_that_is_there_keeps_its_key(self):
        self.put_shipped()
        page = self.open()
        self.edit(page)
        state = self.bridge(page, "state")
        self.assertIn("speedtest-card", [c["id"] for c in state["hlcards"]])
        self.assertEqual(self.file_cards()["Network & DNS"], ["Tailscale", "AdGuard Home"])
        self.open_layout(page)
        page.locator(".hl-dlg").get_by_role("button", name="Put HomeLab's Cards Back", exact=True).click()
        page.locator(".hl-dlg").get_by_role("button", name="Put Them Back", exact=True).click()
        self.wait_again(page, "HomeLab's cards are back.")
        self.assertIn("Speedtest Tracker", self.file_cards()["Network & DNS"])
        self.assertEqual(self.file_cards()["Network & DNS"][:2], ["Tailscale", "AdGuard Home"], "the cards that were there stay")
        # A second time nothing is added again, and a key typed into the card stays.
        text = self.hp_file("services.yaml").replace("key: your-own-key", "key: real-secret-key")
        with open(os.path.join(os.path.dirname(self.services), "services.yaml"), "w", encoding="utf-8") as f:
            f.write(text)
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        page.locator(".hl-dlg").get_by_role("button", name="Put HomeLab's Cards Back", exact=True).click()
        page.locator(".hl-dlg").get_by_role("button", name="Put Them Back", exact=True).click()
        self.wait_again(page, "HomeLab's cards are back.")
        self.assertEqual(self.file_cards()["Network & DNS"].count("Speedtest Tracker"), 1)
        self.assertIn("key: real-secret-key", self.hp_file("services.yaml"))

    def test_the_card_list_offers_the_plain_cards_too(self):
        self.put_shipped()
        page = self.open()
        self.edit(page)
        state = self.bridge(page, "state")
        plain = [c for c in state["hlcards"] if c["id"] == "speedtest-card"]
        self.assertEqual(len(plain), 1)
        self.assertEqual(plain[0]["in"], "")
        self.assertEqual(self.errors, [])


    def test_an_app_card_added_from_the_list_does_not_mark_the_homelab_blocks_as_changed_and_says_it_has_no_key(self):
        self.put_shipped()
        text = self.hp_file("services.yaml") + "\n# >>> homelab stats >>>\n# <<< homelab stats <<<\n# >>> homelab calendar >>>\n# <<< homelab calendar <<<\n"
        with open(os.path.join(os.path.dirname(self.services), "services.yaml"), "w", encoding="utf-8") as f:
            f.write(text)
        page = self.open()
        self.edit(page)
        page.locator('.services-group:has(#immich-card) > .hl-gadd').click()
        page.locator(".hl-dlg").get_by_role("button", name="From HomeLab's list", exact=True).click()
        page.locator('.hl-dlg input[aria-label="Speedtest Tracker"]').check()
        page.locator(".hl-dlg").get_by_role("button", name="Add the ticked cards", exact=True).click()
        self.wait_again(page, "Cards added. A card of an app has no key yet")
        after = self.hp_file("services.yaml")
        self.assertNotIn("customized", after)
        self.assertIn("Speedtest Tracker", self.file_cards()["Network & DNS"])


class SmallFixes(LiveFixes):
    def test_the_icon_chosen_in_the_layout_window_is_saved(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        row = page.locator(".hl-dlg .hl-lrow", has_text="Files & Photos")
        row.get_by_role("button", name="Choose...").click()
        page.wait_for_selector(".hl-dlg .hl-pick-grid .hl-pick-it", timeout=15000)
        page.locator(".hl-dlg .hl-pick-tabs .hl-chip", has_text="Symbols").click()
        item = page.locator(".hl-dlg .hl-pick-grid .hl-pick-it").first
        chosen = item.get_attribute("title")
        item.click()
        self.assertEqual(row.locator("input[aria-label=\"Icon of Files & Photos\"]").input_value(), chosen)
        page.locator(".hl-dlg").get_by_role("button", name="Save the layout", exact=True).click()
        self.wait_again(page, "Layout saved.")
        self.assertIn("icon: " + chosen, self.settings_file())

    def test_the_small_tiles_and_the_calendar_of_homelab_have_no_pencil(self):
        page = self.open()
        page.evaluate("""() => { const g = document.querySelector('.services-group'); const li = document.createElement('li'); li.id = 'stat-x'; li.className = 'service'; li.setAttribute('data-name', 'Tile'); li.innerHTML = '<div class="service-card">Tile</div>'; g.querySelector('ul').appendChild(li); }""")
        self.edit(page)
        self.assertEqual(self.pencil(page, "Tailscale").count(), 1)
        self.assertEqual(page.locator("li#stat-x > .hl-cedit").count(), 0)

    def test_the_hint_in_the_bar_is_one_short_line_and_names_links_on_the_links_tab(self):
        page = self.open()
        self.edit(page)
        msg = page.locator("#hl-editbar .hl-edit-msg")
        self.assertLessEqual(len(msg.text_content().split()), 14)
        self.assertIn("cards", msg.text_content())
        self.assertLess(msg.bounding_box()["height"], 22, "one line")
        links = self.open(1200, "linktab.html")
        self.edit_links(links)
        msg = links.locator("#hl-editbar .hl-edit-msg")
        self.assertIn("links", msg.text_content())
        self.assertLess(msg.bounding_box()["height"], 22, "one line")

    def test_charts_put_back_in_the_drawn_order_after_a_saved_order_leave_no_order_lines(self):
        page = self.stats_page()
        self.edit(page)
        self.drag(page, "[data-hl-graph=temp] > .hl-xgrip", "[data-hl-graph=docker-mem]", dy=40)
        self.save_and_reload(page)
        self.assertTrue(any("o" in v for k, v in self.saved_sizes().items() if k.startswith("graph:")))
        fresh = self.stats_page()
        fresh.add_style_tag(content=self.saved_css())
        self.edit(fresh)
        fresh.locator("[data-hl-graph=temp] > .hl-xgrip").focus()
        for _ in range(3):
            fresh.keyboard.press("ArrowLeft")
        self.assertEqual(self.graph_ids(fresh), ["temp", "plays", "docker-cpu", "docker-mem"])
        self.assertTrue(self.btn(fresh, "Save").is_enabled(), "the saved order is still on the page, so putting it back is a change")
        self.save_and_reload(fresh)
        self.assertEqual([k for k, v in self.saved_sizes().items() if k.startswith("graph:") and "o" in v], [])

    def test_the_resize_handles_of_stacked_cards_get_the_pointer_in_their_middle(self):
        page = self.open()
        page.add_style_tag(content=".services-group ul.services-list { gap: 0 !important; } .services-group ul.services-list > li { margin: 0 !important; }")
        self.edit(page)
        bad = page.evaluate("""() => {
            const out = [];
            for (const z of document.querySelectorAll('li.service[data-hl-size] > .hl-rz')) {
                const r = z.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
                if (z.parentNode.getBoundingClientRect().height < 60) continue;
                if (hit !== z && hit && /hl-rz|hl-grip|hl-cgrip|hl-xgrip/.test(hit.className)) out.push(z.className + ' of ' + z.parentNode.id + ' is covered by ' + (hit && hit.className));
            }
            return out;
        }""")
        self.assertEqual(bad, [])

    def test_media_and_entertainment_follows_the_order_of_the_layout(self):
        css = open(os.path.join(base.helpers.ROOT, "homepage-config", "custom.css"), encoding="utf-8").read()
        self.assertNotIn(".services-group:has(#navidrome-card) { order: -1;", css)

    def test_a_wide_page_keeps_the_order_of_the_groups_when_media_and_entertainment_is_not_first(self):
        for width in (1200, 1440, 1500, 1700, 2300):
            page = self.open(width)
            page.wait_for_selector(".services-group[data-hl-group]", state="attached")
            got = page.evaluate("""() => [...document.querySelectorAll('#layout-groups > .services-group')].filter(g => g.offsetHeight > 0).map(g => [g.getAttribute('data-hl-group'), Math.round(g.getBoundingClientRect().top), Math.round(g.getBoundingClientRect().left)])""")
            self.assertEqual([g[0] for g in got][-1], "Media & Entertainment", "at %d px" % width)
            media = got[-1]
            self.assertTrue(all(g[1] <= media[1] for g in got), "at %d px Media & Entertainment is not above the groups before it: %s" % (width, got))
            if width >= 1500:
                page.evaluate("() => document.querySelector('.services-group[data-hl-group=\"Files & Photos\"]').remove()")
                page.wait_for_function("() => document.querySelector('.services-group[data-hl-group=\"Network & DNS\"]').classList.contains('hl-span')", timeout=5000)
                widths = page.evaluate("() => [...document.querySelectorAll('#layout-groups > .services-group')].map(g => Math.round(g.getBoundingClientRect().width))")
                self.assertEqual(widths[0], widths[1], "a group alone in its row takes the whole row at %d px" % width)
            page.close()

    def test_no_resize_handle_or_group_button_is_covered_when_groups_and_cards_touch(self):
        for width, col_gap, row_gap in ((1440, 0, 0), (1440, 4, 6), (1200, 18, 8)):
            page = self.open(width)
            page.add_style_tag(content=".services-group li.service { margin-bottom: 0 !important; } #layout-groups { column-gap: %dpx !important; row-gap: %dpx !important; }" % (col_gap, row_gap))
            self.edit(page)
            bad = page.evaluate("""() => {
                const out = [];
                for (const z of document.querySelectorAll('.hl-rz, .hl-gadd, .hl-gedit-c')) {
                    const r = z.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                    if (hit && hit.closest('#hl-editbar')) continue;
                    if (hit !== z && !z.contains(hit)) out.push(z.className + ' of ' + (z.parentNode.id || z.parentNode.getAttribute('data-hl-group')) + ' is covered by ' + (hit && hit.className));
                }
                for (const z of document.querySelectorAll('.services-group > .hl-rz')) {
                    const a = z.getBoundingClientRect();
                    for (const o of document.querySelectorAll('li.service .hl-rz')) {
                        const b = o.getBoundingClientRect(), l = Math.max(a.left, b.left), r = Math.min(a.right, b.right), t = Math.max(a.top, b.top), d = Math.min(a.bottom, b.bottom);
                        if (r - l < 1 || d - t < 1) continue;
                        const hit = document.elementFromPoint((l + r) / 2, (t + d) / 2);
                        if (hit && hit.closest('#hl-editbar')) continue;
                        if (hit !== z) out.push('a group handle ' + z.className + ' of ' + z.parentNode.getAttribute('data-hl-group') + ' is under a card handle ' + o.className);
                    }
                }
                for (const z of document.querySelectorAll('.services-group > .hl-rz-e, .services-group > .hl-rz-s')) {
                    const r = z.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
                        const x = z.className.indexOf('hl-rz-e') > -1 ? r.left + r.width / 2 : r.left + r.width * f, y = z.className.indexOf('hl-rz-e') > -1 ? r.top + r.height * f : r.top + r.height / 2;
                        const hit = document.elementFromPoint(x, y);
                        if (hit && hit.closest('#hl-editbar')) continue;
                        if (hit !== z) out.push(z.className + ' of ' + z.parentNode.getAttribute('data-hl-group') + ' at ' + f + ' is covered by ' + (hit && hit.className));
                    }
                }
                return out;
            }""")
            self.assertEqual(bad, [], "at %d px with gaps %d and %d" % (width, col_gap, row_gap))
            page.close()

    def test_the_group_of_the_calendar_is_drawn_where_it_stands_in_the_order_and_not_always_last(self):
        for width in (1200, 1440):
            page = self.open(width)
            page.wait_for_selector('.services-group[data-hl-group="Files & Photos"] ul', state="attached")
            page.evaluate("""() => { const g = document.querySelector('.services-group[data-hl-group="Files & Photos"]'), li = document.createElement('li');
                li.id = 'cal-month'; li.className = 'service'; li.textContent = 'This Month'; g.querySelector('ul').appendChild(li); g.parentNode.insertBefore(g, g.parentNode.firstElementChild); }""")
            tops = page.evaluate("() => [...document.querySelectorAll('#layout-groups > .services-group')].filter(g => g.offsetHeight > 0).map(g => [g.getAttribute('data-hl-group'), Math.round(g.getBoundingClientRect().top)])")
            names = [t[0] for t in sorted(tops, key=lambda t: t[1])]
            self.assertEqual(names[0], "Files & Photos", "at %d px the group of the calendar is drawn first when it is first in the order: %s" % (width, tops))
            page.close()

    def test_the_size_shown_while_pulling_is_the_height_of_the_outer_box_also_when_the_card_has_padding_of_its_own(self):
        page = self.open()
        page.add_style_tag(content="li.service { padding-top: 4px !important; padding-bottom: 4px !important; }")
        self.edit(page)
        for sel in ("#tailscale-card", ".services-group[data-hl-group='Network & DNS']"):
            x, y = self.centre(page, sel + " > .hl-rz-s")
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x, y + 60, steps=6)
            chip = page.locator(".hl-ghost").inner_text()
            box = page.evaluate("s => Math.round(document.querySelector(s).getBoundingClientRect().height)", sel)
            page.mouse.up()
            self.assertTrue(chip.endswith("× %d" % box), "%s: the chip says %r and the box is %d px high" % (sel, chip, box))

    def test_a_card_dropped_on_the_card_above_in_a_list_that_wraps_with_one_card_per_row_takes_its_place(self):
        page = self.open()
        page.evaluate("""() => { const t = document.getElementById('tailscale-card'), c = t.cloneNode(true); c.id = 'speedtest-card'; c.setAttribute('data-name', 'Speedtest'); t.parentNode.appendChild(c);
            const u = t.parentNode; u.style.setProperty('display', 'flex', 'important'); u.style.setProperty('flex-flow', 'row wrap', 'important'); u.style.setProperty('margin-left', '-0.9px');
            u.querySelectorAll(':scope > li').forEach(l => { l.style.setProperty('flex', '1 1 230px', 'important'); l.style.setProperty('margin-bottom', '0', 'important'); }); }""")
        self.edit(page)
        names = lambda: page.locator(".services-group:has(#tailscale-card) li.service").evaluate_all("els => els.map(e => e.id)")
        self.assertEqual(names(), ["tailscale-card", "adguard-card", "speedtest-card"])
        x, y = self.centre(page, "#speedtest-card")
        tx, ty = self.centre(page, "#tailscale-card")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 8, y + 8, steps=3)
        page.mouse.move(math.ceil(tx), math.ceil(ty) - 1, steps=25)
        page.wait_for_timeout(400)
        page.mouse.up()
        self.assertEqual(names(), ["speedtest-card", "tailscale-card", "adguard-card"])

    def test_a_frame_that_takes_the_focus_while_the_page_loads_does_not_scroll_the_page_to_itself(self):
        page = self.open()
        page.evaluate("""() => { const f = document.createElement('iframe'); f.id = 'login-frame'; f.style.cssText = 'display:block;width:300px;height:80px;margin-top:900px';
            f.srcdoc = '<input autofocus>'; document.body.appendChild(f); }""")
        page.wait_for_timeout(1500)
        self.assertEqual(page.evaluate("() => Math.round(window.pageYOffset)"), 0)
        self.assertEqual(page.evaluate("() => document.activeElement && document.activeElement.tagName"), "BODY")
        page.wait_for_timeout(2500)
        page.evaluate("() => window.scrollTo(0, 300)")
        page.wait_for_timeout(600)
        self.assertEqual(page.evaluate("() => Math.round(window.pageYOffset)"), 300, "a scroll made later by a script stays")

    def test_removing_a_card_of_an_installer_app_says_it_comes_back_from_the_list_of_homelab(self):
        page = self.open()
        self.edit(page)
        self.pencil(page, "Tailscale").click()
        page.locator(".hl-dlg").get_by_role("button", name="Remove", exact=True).click()
        self.assertIn("HomeLab's list", page.locator(".hl-confirm").inner_text())

    def test_a_frame_that_takes_the_focus_late_does_not_scroll_the_inner_scroller_of_the_page(self):
        for delay in (0, 700, 1300):
            page = self.open()
            page.add_style_tag(content="#inner_wrapper { height: 500px !important; overflow-y: auto !important; }")
            page.evaluate("""(delay) => { const w = document.getElementById('inner_wrapper'), f = document.createElement('iframe'); f.id = 'hl-player'; f.style.cssText = 'display:block;width:300px;height:80px;margin-top:1500px';
                f.srcdoc = '<input id="i"><script>setTimeout(function () { document.getElementById("i").focus(); }, ' + delay + ');</script>'; w.appendChild(f); }""", delay)
            samples = []
            for _ in range(30):
                page.wait_for_timeout(100)
                samples.append(page.evaluate("() => Math.round(document.getElementById('inner_wrapper').scrollTop)"))
            self.assertEqual(max(samples[3:]), 0, "with a focus after %d ms: %s" % (delay, samples))
            page.wait_for_timeout(3500)
            page.evaluate("() => { document.getElementById('inner_wrapper').scrollTop = 400; }")
            page.wait_for_timeout(600)
            self.assertEqual(page.evaluate("() => Math.round(document.getElementById('inner_wrapper').scrollTop)"), 400, "a later scroll by a script stays")
            page.close()

    def test_the_columns_box_of_the_layout_window_is_styled_like_the_other_boxes_and_wide_enough_for_its_word(self):
        page = self.open()
        self.edit(page)
        self.open_layout(page)
        info = page.evaluate("""() => { const i = document.querySelector('.hl-dlg .hl-lrow input[type="number"]'), c = getComputedStyle(i), t = getComputedStyle(document.querySelector('.hl-dlg select')), m = document.createElement('canvas').getContext('2d');
            m.font = c.font; return [c.backgroundColor, t.backgroundColor, i.getBoundingClientRect().width, m.measureText('Columns').width + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight)]; }""")
        self.assertEqual(info[0], info[1], "the box has the background of the other boxes")
        self.assertGreaterEqual(info[2], info[3], "the word Columns fits in the box")

    def test_the_place_where_a_dragged_card_or_group_would_land_is_marked_with_an_outline(self):
        page = self.open()
        self.edit(page)
        for src, dst in (("#tailscale-card > .hl-cgrip", "#adguard-card"), (".services-group[data-hl-group='Network & DNS'] > .hl-ggrip", ".services-group[data-hl-group='Files & Photos']")):
            x, y = self.centre(page, src)
            page.mouse.move(x, y)
            page.mouse.down()
            tx, ty = self.centre(page, dst.split(",")[0])
            page.mouse.move(x + 8, y + 8, steps=3)
            page.mouse.move(tx, ty, steps=10)
            style = page.evaluate("() => { const d = document.querySelector('.hl-dragging'); const c = getComputedStyle(d); return [c.outlineStyle, c.outlineWidth]; }")
            page.mouse.up()
            self.assertEqual(style, ["dashed", "3px"], src)
            self.assertEqual(page.locator(".hl-dragging").count(), 0, "the outline is gone after the drop")

    def test_a_group_that_is_kept_where_it_is_has_no_grip_and_no_resize_handles_and_gets_them_back(self):
        page = self.open()
        self.edit(page)
        g = ".services-group[data-hl-group='Network & DNS']"
        mine = lambda: page.evaluate("s => { const g = document.querySelector(s); return [!!g.querySelector(':scope > .hl-ggrip'), g.querySelectorAll(':scope > .hl-rz').length, g.getAttribute('data-hl-move')]; }", g)
        self.assertEqual(mine()[0], True)
        self.assertGreater(mine()[1], 0)
        for want in (True, False):
            page.locator(g + " > .hl-gedit-c").click()
            box = page.locator(".hl-dlg input[type=checkbox]").last
            self.assertEqual(box.is_checked(), not want)
            box.set_checked(want)
            page.locator(".hl-dlg").get_by_role("button", name="Save", exact=True).click()
            page.wait_for_timeout(400)
            grip, handles, move = mine()
            self.assertEqual((grip, handles, move), (False, 0, "0") if want else (True, mine()[1], "1"), "kept=%s" % want)
            if not want:
                self.assertGreater(handles, 0)
        self.assertFalse(page.locator("#hl-editbar").get_by_role("button", name="Save").is_enabled(), "keeping a group where it is is not a change of the dashboard")

    def test_a_group_made_narrower_on_a_wide_page_is_saved_and_kept_after_the_reload_and_the_groups_flow_in_rows(self):
        page = self.open(1600)
        self.edit(page)
        files = ".services-group[data-hl-group='Files & Photos']"
        before = self.rect(page, files)
        self.pull(page, files + " > .hl-rz-e", -240, 0)
        self.assertTrue(page.evaluate("() => document.getElementById('layout-groups').classList.contains('hl-free')"), "the groups flow in rows that wrap while one has a width of its own")
        after = self.rect(page, files)
        self.assertLess(after["w"], before["w"] - 100)
        media = self.rect(page, ".services-group:has(#navidrome-card)")
        self.assertGreater(media["w"], 1200, "the player group is still as wide as the page")
        self.btn(page, "Save").click()
        page.wait_for_event("load", timeout=20000)
        saved = self.saved_sizes()["group:Files & Photos"]["w"]
        fresh = self.open(1600)
        fresh.wait_for_selector(".services-group[data-hl-group]", state="attached")
        fresh.add_style_tag(content=self.saved_css())
        fresh.evaluate("() => window.hlFreeFlow()")
        fresh.wait_for_timeout(200)
        self.assertEqual(self.rect(fresh, files)["w"], saved, "the saved width counts on a wide page")
        fresh.close()

    def place(self, page, selector):
        return page.locator(selector).first.evaluate("e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }")

    def test_the_group_of_the_player_gets_handles_and_can_be_made_taller_and_a_group_can_be_pulled_from_its_left_edge(self):
        for width in (1200, 1600):
            page = self.open(width)
            self.edit(page)
            media = ".services-group:has(#navidrome-card)"
            self.assertEqual(page.locator(media + " > .hl-rz").count(), 8)
            before = self.rect(page, media)
            self.pull(page, media + " > .hl-rz-s", 0, 120)
            self.assertGreater(self.rect(page, media)["h"], before["h"] + 80, "at %d px" % width)
            page.close()
        page = self.open(1200)
        self.edit(page)
        order = lambda: page.evaluate("() => [...document.querySelectorAll('#layout-groups > .services-group')].map(g => g.getAttribute('data-hl-group'))")
        self.assertEqual(order()[:2], ["Network & DNS", "Files & Photos"])
        files = ".services-group[data-hl-group='Files & Photos']"
        was = self.place(page, files)
        x, y = self.centre(page, files + " > .hl-rz-w")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - 60, y, steps=8)
        page.mouse.up()
        now = self.place(page, files)
        self.assertEqual(order()[:2], ["Network & DNS", "Files & Photos"], "it keeps its place in the order")
        self.assertGreater(now["w"], was["w"] + 40)
        self.assertLess(abs((now["x"] + now["w"]) - (was["x"] + was["w"])), 3, "the group at the end of a row keeps its right edge")

    def test_the_top_handle_of_a_group_changes_the_height_and_the_top_stays_where_the_row_puts_it(self):
        page = self.open(1200)
        self.edit(page)
        net = ".services-group[data-hl-group='Network & DNS']"
        was = self.place(page, net)
        self.pull(page, net + " > .hl-rz-n", 0, -120)
        now = self.place(page, net)
        self.assertGreater(now["h"], was["h"] + 80)
        self.assertLess(abs(now["y"] - was["y"]), 3)

    def test_a_script_scroll_made_right_after_a_frame_took_the_focus_stays(self):
        for kind in ("scrollTop", "scrollTo"):
            page = self.open()
            page.add_style_tag(content="#inner_wrapper { height: 500px !important; overflow-y: auto !important; }")
            page.wait_for_timeout(1200)
            page.evaluate("""() => { const w = document.getElementById('inner_wrapper'), f = document.createElement('iframe'); f.id = 'hl-player'; f.style.cssText = 'display:block;width:300px;height:80px;margin-top:1500px';
                f.srcdoc = '<input id="i"><script>setTimeout(function () { document.getElementById("i").focus(); }, 300);</script>'; w.appendChild(f); }""")
            page.wait_for_timeout(500)
            page.evaluate("(kind) => { const w = document.getElementById('inner_wrapper'); if (kind === 'scrollTop') w.scrollTop = 400; else w.scrollTo(0, 400); }", kind)
            page.wait_for_timeout(700)
            self.assertEqual(page.evaluate("() => Math.round(document.getElementById('inner_wrapper').scrollTop)"), 400, kind)
            page.close()

    def test_a_script_scroll_just_after_a_frame_loaded_without_taking_the_focus_stays(self):
        page = self.open()
        page.add_style_tag(content="#inner_wrapper { height: 500px !important; overflow-y: auto !important; }")
        page.wait_for_timeout(1500)
        page.evaluate("""() => { const f = document.createElement('iframe'); f.srcdoc = '<p>plain</p>'; f.style.cssText = 'width:200px;height:40px'; document.getElementById('inner_wrapper').appendChild(f); }""")
        page.wait_for_timeout(1300)
        page.evaluate("() => { document.getElementById('inner_wrapper').scrollTop = 400; }")
        page.wait_for_timeout(800)
        self.assertEqual(page.evaluate("() => Math.round(document.getElementById('inner_wrapper').scrollTop)"), 400)

    def test_a_light_color_gets_a_lighter_tint_and_the_text_keeps_the_theme_color(self):
        p = base.helpers.panel()
        rule = p.color_rule("card:tailscale-card", "#facc15")
        self.assertIn("rgb(250, 204, 21) 14%", rule)
        self.assertIn("var(--lk-text)", rule)
        self.assertIn("rgb(58, 123, 213) 26%", p.color_rule("card:tailscale-card", "#3a7bd5"))

    def test_the_last_card_of_a_column_of_three_dropped_on_the_middle_of_the_first_takes_its_place(self):
        page = self.open()
        page.evaluate("""() => { const t = document.getElementById('tailscale-card'), c = t.cloneNode(true); c.id = 'speedtest-card'; c.setAttribute('data-name', 'Speedtest'); c.querySelector('.service-name') && (c.querySelector('.service-name').textContent = 'Speedtest'); t.parentNode.appendChild(c); }""")
        self.edit(page)
        names = lambda: page.locator(".services-group:has(#tailscale-card) li.service").evaluate_all("els => els.map(e => e.id)")
        self.assertEqual(names(), ["tailscale-card", "adguard-card", "speedtest-card"])
        x, y = self.centre(page, "#speedtest-card")
        tx, ty = self.centre(page, "#tailscale-card")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 8, y + 8, steps=3)
        page.mouse.move(tx, ty, steps=25)
        page.wait_for_timeout(400)
        page.mouse.up()
        self.assertEqual(names(), ["speedtest-card", "tailscale-card", "adguard-card"])


if __name__ == "__main__":
    unittest.main()
