def layout_groups(text):
    """Return [{name, props: {tab, icon, style, columns, ...}, extra: [lines]}] in the order of the file."""
    lines = text.split("\n")
    i, j = layout_span(lines)
    out = []
    if i is None:
        return out
    cur = None
    for l in lines[i + 1:j]:
        m = re.match(r"^  (?! )(.+?):\s*$", l)
        if m and not l.lstrip().startswith("#"):
            cur = {"name": unq(m.group(1)), "props": {}, "extra": []}
            out.append(cur)
            continue
        if cur is None:
            continue
        m = re.match(r"^    ([A-Za-z0-9_]+):\s*(.*?)\s*$", l)
        if m:
            cur["props"][m.group(1)] = unq(m.group(2))
        elif l.strip():
            cur["extra"].append(l)
    return out


def layout_tabs(groups):
    tabs = []
    for g in groups:
        t = g["props"].get("tab") or "Home"
        tab = next((x for x in tabs if x["name"] == t), None)
        if not tab:
            tab = {"name": t, "groups": []}
            tabs.append(tab)
        tab["groups"].append(g)
    return tabs


def layout_write(text, groups):
    lines = text.split("\n")
    i, j = layout_span(lines)
    block = ["layout:"]
    for g in groups:
        block.append("  %s:" % yq(g["name"]))
        p = dict(g["props"])
        for k in ("tab", "icon", "style", "columns"):
            if p.get(k) not in (None, ""):
                block.append("    %s: %s" % (k, p[k] if k in ("style", "columns") else yq(p[k])))
        for k, v in p.items():
            if k not in ("tab", "icon", "style", "columns") and v != "":
                block.append("    %s: %s" % (k, v))
        block.extend(g["extra"])
    if i is None:
        return text.rstrip("\n") + "\n\n" + "\n".join(block) + "\n"
    return "\n".join(lines[:i] + block + lines[j:])


def group_kinds():
    kinds = {}
    for g in services_parse(read(SERVICES).split("\n")):
        kinds.setdefault(g["name"], set()).add("services")
    for g in marks_parse(read(BOOKMARKS))[1]:
        kinds.setdefault(g["name"], set()).add("bookmarks")
    return kinds


ROWS_B1 = "/* >>> homelab groups per row >>> written by the control panel; change it on the Layout screen */"
ROWS_B2 = "/* <<< homelab groups per row <<< */"
ROWS_RULE = 'html[data-tab="%s"] body #inner_wrapper { --hl-cols: %d; }'


DEFAULT_PER_ROW = 2  # groups side by side on a Links tab when nothing is set


def rows_get(css):
    """Read the groups-per-row setting of every tab from the block in custom.css: {tab name: 1 to 4}."""
    a = css.find(ROWS_B1)
    z = css.find(ROWS_B2, a) if a >= 0 else -1
    if a < 0 or z < 0:
        return {}
    return {m.group(1): int(m.group(2)) for m in re.finditer(r'html\[data-tab="([^"]+)"\] body #inner_wrapper \{ --hl-cols: ([1-4]); \}', css[a:z])}


def rows_put(css, rows):
    """Write the groups-per-row block of custom.css (removed when no tab has a setting). Everything else in the file is left as it was."""
    a = css.find(ROWS_B1)
    z = css.find(ROWS_B2, a) if a >= 0 else -1
    if a >= 0 and z >= 0:
        end = z + len(ROWS_B2)
        if css[end:end + 1] == "\n":
            end += 1
        css = css[:a].rstrip("\n") + ("\n" if css[:a].strip() else "") + css[end:]
    if not rows:
        return css
    block = "\n".join([ROWS_B1] + [ROWS_RULE % (n, rows[n]) for n in sorted(rows)] + [ROWS_B2]) + "\n"
    return css.rstrip("\n") + "\n\n" + block


SIZES_B1 = "/* >>> homelab sizes >>> written by the control panel; change it with Edit on the dashboard */"
SIZES_B2 = "/* <<< homelab sizes <<< */"
SIZE_STEP = 20  # the step of the arrow keys on the dashboard; a size pulled with the mouse can be any whole number of pixels
SIZE_LIMITS = {"w": (80, 2400), "h": (40, 2000)}  # a card of the widest size takes the whole row of a list in columns; must match MAXW in the page script
LINK_H_MIN = 20  # a link's height is that of its box inside the list item, which has a padding of its own (12 pixels on the live page), so it can be lower than 40; must match LINK_BOX_MIN in the page script (run 33: 34 was refused)
SIZE_MARK = re.compile(r"/\* ((?:card|group|top|flow|link|bgroup|graph|lflow):[^|*]+)\|(\d*[%c]?)\|(\d*)(?:\|(\d*))? \*/")
SHARE_LIMITS = (5, 100)  # a group of links can be given a share of its row instead of pixels, in per cent
# A group of cards is given its width in columns of its tab (edit-mode-77): every tab has one set of 24 column lines across the row of groups, a group covers a whole number of them, and the cards inside it use those same columns, so a card of one group that sits on a column line lines up with a card of another group on that line. Saved as "12c"; must match SHARE_COLS in the page script.
SHARE_COLS = 24
SHARE_COL_LIMITS = (2, 24)
SHARE_KINDS = ("group", "bgroup")
# Sizes of cards, rows of cards and charts were saved by the classic editor, which is gone (edit-mode-74). Those already in custom.css keep working as they are written until the group (or the row of charts) is saved with the grid, which takes them away; new ones are refused.
OLD_SIZE_KINDS = ("card", "flow", "graph")
SHARE_GAP = 18  # the gap between the groups of links in a row, in pixels; the groups of cards have none
SHARE_REF = 1300  # the width of a row of groups in a window of 1440 pixels, used once to turn an older size in pixels into a share
SIZE_MIN = 1000  # the saved sizes of the classic editor start at the same width as the saved grid layouts (GRID_MIN); below it the page keeps the layout of Homepage (701 pixels before edit-mode-72)
SIZE_LIVE = ":not([data-hl-reset])"  # the dashboard sets this while a size is being reset in Edit mode, so the page can show the unsized look before Save
TOP_RANGE = "(min-width: 1181px) and (max-width: 1479px)"  # must match topCells() in the page script
TOP_WIDGETS = {"datetime": '[class*="information-widget-datetime"]', "weather": '[class*="information-widget-openmeteo"]'}
GRAPHS = ("docker-cpu", "docker-mem", "temp", "plays")  # the charts of the Stats tab, in the order they are drawn
LINK_TAB = '#layout-groups:not(:has(#navidrome-card)):not(:has(#customize-card)):not(:has(li[id^="stat-"]))'  # the tabs that only hold links; must match the grid rule in custom.css
PLAIN_NAME = re.compile(r'[^|"\\*/<>{};\n]+')


def flow_rule(base, key, cols, box=None):
    """The rule that turns a list of cards or links, which is a grid of equal columns, into a row that wraps: every item keeps its own width, an item that does not fit drops to the next row, and an item without a size keeps the width of a column (the header of the Downloaders row and the Continue watching row keep the whole row; `cols` columns from 1024 px, two from 768 px if there were more than one, one below). The dashboard shows the same thing while an item is being resized (the `data-hl-flow` rules in custom.css), so the two must stay alike."""
    def column(c):
        return "100%" if c <= 1 else "calc((100%% - %d * 0.5rem) / %d)" % (c - 1, c)
    return ("@media (min-width: %dpx) { %s { --hl-flow: 1; display: flex !important; flex-flow: row wrap !important; align-items: stretch !important; column-gap: 0.5rem !important; } "
            "%s > li { flex: 0 0 100%% !important; min-width: 0 !important; } "
            "%s > li#watching-card, %s > li#downloaders-card { flex: 0 0 100%% !important; } } "
            "@media (min-width: 768px) { %s > li { flex-basis: %s !important; } } "
            "@media (min-width: 1024px) { %s > li { flex-basis: %s !important; } } /* %s|%d|| */"
            % (SIZE_MIN, box or base, base, base, base, base, column(1 if cols <= 1 else 2), base, column(cols), key, cols))


def key_target(key):
    """Where a key of the sizes and colors blocks lives on the page: (the element, the box inside it that is drawn with a background, or "", the smallest window width a size applies to). Everything is written with enough weight to win over the stylesheet of the theme."""
    kind, _, name = key.partition(":")
    pre = "html body #inner_wrapper "
    if kind == "card":
        return pre + "#" + name, pre + "#%s > div:first-child" % name, SIZE_MIN
    if kind == "group":
        return pre + '[data-hl-group="%s"]' % name, "", SIZE_MIN
    if kind == "bgroup":
        return pre + LINK_TAB + ' > .bookmark-group[data-group="%s"][data-group="%s"]' % (name, name), "", SIZE_MIN
    if kind == "link":
        gs, _, bs = name.partition("/")
        el = pre + '.bookmark-group[data-group="%s"] li.bookmark:has(> a[data-bm="%s"])' % (gs, bs)
        return el, el + " > a", SIZE_MIN
    if kind == "graph":
        return pre + '#hl-graphs [data-hl-graph="%s"]' % name, "", SIZE_MIN
    return pre + TOP_WIDGETS[name], "", TOP_RANGE


def row_rule(kind, name):
    """An item with a height of its own does not stretch the other items of its row, and they do not stretch it: the row (the list of cards, the row of groups, the row of charts) lines its items up at the top. The row is found with :has, so a rule for the item that is being reset (the dashboard marks it) steps aside."""
    pre = "html body #inner_wrapper#inner_wrapper "
    live = SIZE_LIVE
    if kind == "card":
        row = pre + "*:has(> #%s%s)" % (name, live)
    elif kind == "group":
        row = pre + '*:has(> [data-hl-group="%s"]%s)' % (name, live)
    elif kind == "bgroup":
        row = pre + '*:has(> .bookmark-group[data-group="%s"]%s)' % (name, live)
    elif kind == "graph":
        row = pre + '#hl-graphs:has([data-hl-graph="%s"]%s)' % (name, live)
    else:
        gs, _, bs = name.partition("/")
        row = pre + '.bookmark-group[data-group="%s"] *:has(> li.bookmark:has(> a[data-bm="%s"])%s)' % (gs, bs, live)
    return "%s { align-items: flex-start !important; } %s > * { align-self: flex-start !important; }" % (row, row)


def size_rule(key, w, h, o=None, u=None):
    """One line of the sizes block for a card, a group, a link, a link group, a chart or a widget of the top bar. Only a window wider than a phone gets it, because a phone stacks everything. The clock and the weather only get it between 1181 and 1479 px, where they sit in their own row; from 1480 px they share one row with the numbers of the bar."""
    kind, _, name = key.partition(":")
    if kind == "flow":
        # The rule for the list repeats the id and the attribute, so it wins over the grid rules of the media group and the calendar; the rules for the cards stay lighter than the rule of a card that has a width.
        return flow_rule('html body #inner_wrapper [data-hl-group="%s"] .services-list' % name, key, w, 'html body #inner_wrapper#inner_wrapper [data-hl-group="%s"][data-hl-group="%s"][data-hl-group="%s"] .services-list' % (name, name, name))
    if kind == "lflow":
        return flow_rule('html body #inner_wrapper .bookmark-group[data-group="%s"] ul' % name, key, w)
    sel, kids, floor = key_target(key)
    raw = sel
    sel = ", ".join(x + SIZE_LIVE for x in sel.split(", "))
    if kids.startswith(raw):
        kids = sel + kids[len(raw):]  # the box inside steps aside too while the size is being reset
    decl = ""
    if w and u == "c":
        # Whole columns of the tab: the group starts and ends on its column lines, and its cards use the same columns (--hl-span, read by the grid of the group in Edit mode).
        decl += "width: calc((100%%) * %d / %d) !important; max-width: 100%% !important; flex: 0 0 auto !important; --hl-span: %d; " % (w, SHARE_COLS, w)
    elif w and u == "%":
        # A share of the row: the same look at every width of the window.
        gap = " - %dpx" % SHARE_GAP if kind == "bgroup" else ""
        decl += "width: calc((100%%%s) * %d / 100) !important; max-width: 100%% !important; flex: 0 0 auto !important; " % (gap, w)
    elif w:
        decl += "width: %dpx !important; max-width: 100%% !important; " % w
        if kind in ("card", "link", "top", "group", "bgroup", "graph"):
            decl += "flex: 0 0 auto !important; "  # in a list or a row that wraps, the item keeps its width
        if kind == "card" and w >= SIZE_LIMITS["w"][1]:
            decl += "grid-column: 1 / -1 !important; "  # the widest size means the whole row of a list laid out in columns
    if h:
        decl += "min-height: %dpx !important; " % h
    if o:
        decl += "order: %d !important; " % o
    rule = "@media %s { %s { %s}" % (floor if kind == "top" else "(min-width: %dpx)" % floor, sel, decl)
    if kids and h:
        rule += " %s { box-sizing: border-box !important; min-height: %dpx !important; }" % (kids, h)
    if h and kind != "top":
        rule += " " + row_rule(kind, name)
    return "%s } /* %s|%s|%s|%s */" % (rule, key, ("%d%s" % (w, u)) if w and u in ("%", "c") else (w or ""), h or "", o or "")


def bflow_rule(names):
    """The tab of links that holds a sized group becomes a row that wraps, like the list of cards above: a group that does not fit drops to the next row, and a group without a size keeps the width of a column of the tab."""
    has = ", ".join('> .bookmark-group[data-group="%s"]' % n for n in names)
    box = "html body #inner_wrapper %s:has(%s)" % (LINK_TAB, has)
    return ("@media (min-width: %dpx) { %s { --hl-flow: 1; display: flex !important; flex-flow: row wrap !important; align-items: flex-start !important; column-gap: 18px !important; row-gap: 8px !important; } "
            "%s > .bookmark-group { flex: 0 0 max(260px, calc((100%% - (var(--hl-cols, 2) - 1) * 18px) / var(--hl-cols, 2) - 1px)) !important; width: auto !important; } } /* bflow */" % (SIZE_MIN, box, box))


def sizes_get(css):
    """Read the saved sizes from the block in custom.css: {key: {"w": width or None, "h": height or None, "o": order or None}}."""
    a = css.find(SIZES_B1)
    z = css.find(SIZES_B2, a) if a >= 0 else -1
    if a < 0 or z < 0:
        return {}
    out = {}
    for m in SIZE_MARK.finditer(css[a:z]):
        out[m.group(1)] = {"w": int(m.group(2).rstrip("%c")) if m.group(2).rstrip("%c") else None, "h": int(m.group(3)) if m.group(3) else None}
        if m.group(2)[-1:] in ("%", "c"):
            out[m.group(1)]["u"] = m.group(2)[-1]
        if m.group(4):
            out[m.group(1)]["o"] = int(m.group(4))
    return out


def sizes_put(css, sizes):
    """Write the sizes block of custom.css (removed when nothing is sized). Everything else in the file is left as it was."""
    a = css.find(SIZES_B1)
    z = css.find(SIZES_B2, a) if a >= 0 else -1
    if a >= 0 and z >= 0:
        end = z + len(SIZES_B2)
        if css[end:end + 1] == "\n":
            end += 1
        css = css[:a].rstrip("\n") + ("\n" if css[:a].strip() else "") + css[end:]
    sizes = {k: v for k, v in sizes.items() if v.get("w") or v.get("h") or v.get("o")}
    if not sizes:
        return css
    lines = [SIZES_B1] + [size_rule(k, sizes[k].get("w"), sizes[k].get("h"), sizes[k].get("o"), sizes[k].get("u")) for k in sorted(sizes)]
    wide = sorted(k[7:] for k in sizes if k.startswith("bgroup:") and sizes[k].get("w"))
    if wide:
        lines.append(bflow_rule(wide))
    block = "\n".join(lines + [SIZES_B2]) + "\n"
    return css.rstrip("\n") + "\n\n" + block


def link_slugs(text=None):
    """{group slug: set of link slugs} of bookmarks.yaml (or of the text of it that is given). The page puts the same slugs on the groups and links (data-group, data-bm)."""
    out = {}
    for g in marks_parse(read(BOOKMARKS) if text is None else text)[1]:
        out.setdefault(slugify(g["name"]), set()).update(slugify(l["name"]) for l in g["links"])
    return out


def size_known(key, lines):
    """True when the key names a card, a group, a link, a chart or a top bar widget that exists. The key ends up inside a CSS rule, so only plain names pass."""
    kind, _, name = key.partition(":") if isinstance(key, str) else ("", "", "")
    if kind == "card":
        return bool(re.fullmatch(r"[A-Za-z0-9_-]{1,80}", name)) and any(card_fields(lines, c).get("id") == name for g in services_parse(lines) for c in g["cards"])
    if kind in ("group", "flow"):
        if not name or len(name) > 80 or not PLAIN_NAME.fullmatch(name):
            return False
        return name in group_kinds() if kind == "group" else any(g["name"] == name for g in services_parse(lines))
    if kind == "top":
        return name in TOP_WIDGETS
    if kind in ("bgroup", "lflow"):
        return bool(re.fullmatch(r"[a-z0-9-]{1,80}", name)) and name in link_slugs()
    if kind == "link":
        gs, _, bs = name.partition("/")
        return bool(re.fullmatch(r"[a-z0-9-]{1,80}", gs)) and bool(re.fullmatch(r"[a-z0-9-]{1,80}", bs)) and bs in link_slugs().get(gs, ())
    if kind == "graph":
        return name in GRAPHS
    return False


def flow_clean(sizes, lines):
    """A group keeps its row that wraps only while one of its cards or links has a width of its own."""
    wide, lwide = set(), set()
    for g in services_parse(lines):
        ids = {card_fields(lines, c).get("id") for c in g["cards"]}
        if any(k.startswith("card:") and k[5:] in ids and v.get("w") for k, v in sizes.items()):
            wide.add(g["name"])
    for k, v in sizes.items():
        if k.startswith("link:") and v.get("w"):
            lwide.add(k[5:].partition("/")[0])
    return {k: v for k, v in sizes.items() if not (k.startswith("flow:") and k[5:] not in wide) and not (k.startswith("lflow:") and k[6:] not in lwide)}


def shares_from_pixels(sizes):
    """A width in pixels that an older version saved for a group or a group of links becomes a share of the row, the first time sizes are written. It is worked out for a window of 1440 pixels, where such a width was set."""
    out = {}
    for k, v in sizes.items():
        v = dict(v)
        if k.partition(":")[0] in SHARE_KINDS and v.get("w") and v.get("u") not in ("%", "c"):
            row = SHARE_REF - (SHARE_GAP if k.startswith("bgroup:") else 0)
            if k.startswith("group:"):
                v["w"], v["u"] = min(SHARE_COL_LIMITS[1], max(SHARE_COL_LIMITS[0], half_up(v["w"] * SHARE_COLS, row))), "c"
            else:
                v["w"], v["u"] = min(SHARE_LIMITS[1], max(SHARE_LIMITS[0], round(v["w"] * 100 / row))), "%"
        out[k] = v
    return out


def half_up(a, b):
    """a / b rounded to the nearest whole number, a half up, in whole numbers only: the same as Math.round(a / b) of the page script, so the page and the panel round a column the same way."""
    return (2 * a + b) // (2 * b)


def tab_rows(order=None):
    """The groups of cards of every tab in the order the page shows them: [[name, ...], ...], from the layout of settings.yaml."""
    groups = layout_groups(read(SETTINGS)) if order is None else order
    tabs = {}
    for g in groups:
        tabs.setdefault(g["props"].get("tab", ""), []).append(g["name"])
    return list(tabs.values())


def shares_to_columns(sizes, tabs=None):
    """A group of cards that has its width as a share of the row in per cent (saved before edit-mode-77) gets it in columns of its tab. The groups of a row (they follow one another until the shares pass 100) keep the room they had together, rounded to whole columns, and it is shared out by the largest remainder, so a row of 49 % and 51 % becomes 12 and 12 columns. Returns the new sizes."""
    out = {k: dict(v) for k, v in sizes.items()}
    pct = {k[6:]: v["w"] for k, v in out.items() if k.startswith("group:") and v.get("w") and v.get("u") == "%"}
    if not pct:
        return out
    rows, done = [], set()
    for names in (tab_rows() if tabs is None else tabs):
        row, room = [], 0
        for n in names:
            if n not in pct:
                continue
            if row and room + pct[n] > 100:
                rows.append(row)
                row, room = [], 0
            row.append(n)
            room += pct[n]
            done.add(n)
        if row:
            rows.append(row)
    rows += [[n] for n in pct if n not in done]
    for row in rows:
        total = min(SHARE_COLS, half_up(sum(pct[n] for n in row) * SHARE_COLS, 100))
        cols = {n: pct[n] * SHARE_COLS // 100 for n in row}
        rest = sorted(row, key=lambda n: (-(pct[n] * SHARE_COLS % 100), row.index(n)))
        for n in rest[:max(0, total - sum(cols.values()))]:
            cols[n] += 1
        for n in row:
            out["group:" + n]["w"], out["group:" + n]["u"] = min(SHARE_COL_LIMITS[1], max(SHARE_COL_LIMITS[0], cols[n])), "c"
    return out


def sizes_apply(tx, changes, lines):
    """Merge the sizes sent from the dashboard into the sizes block: {key: {"w": px, "h": px, "o": place}} sets the dimensions that are given, and None takes the size of that key away. "o" is the place of a chart among the charts."""
    if not isinstance(changes, dict) or len(changes) > 300:
        raise Fail("The sizes are not valid.")
    css = tx.get(CSS)
    now = sizes_get(css)
    new = {k: dict(v) for k, v in now.items()}
    for key, val in changes.items():
        if not size_known(key, lines):
            raise Fail("Something that was resized is not on the dashboard any more. Reload the dashboard and try again.")
        if val is None:
            new.pop(key, None)
            continue
        if key.partition(":")[0] in OLD_SIZE_KINDS:
            raise Fail("Cards and charts are arranged with the grid in Edit mode, which saves them with the layout of their group.")
        if not isinstance(val, dict):
            raise Fail("The sizes are not valid.")
        if key.startswith(("flow:", "lflow:")):
            cols = val.get("w")
            if set(val) != {"w"} or isinstance(cols, bool) or not isinstance(cols, int) or not 1 <= cols <= 8:
                raise Fail("The sizes are not valid.")
            new[key] = {"w": cols, "h": None}
            continue
        cur = new.setdefault(key, {"w": None, "h": None})
        if "o" in val:
            o = val["o"]
            if o is not None and (key[:6] != "graph:" or isinstance(o, bool) or not isinstance(o, int) or not 1 <= o <= len(GRAPHS)):
                raise Fail("The place of a chart must be a number from 1 to %d." % len(GRAPHS))
            cur["o"] = o
            if o is None:
                del cur["o"]
        if val.get("u") == "c":
            v = val.get("w")
            if not key.startswith("group:") or isinstance(v, bool) or not isinstance(v, int) or not SHARE_COL_LIMITS[0] <= v <= SHARE_COL_LIMITS[1]:
                raise Fail("The width of a group must be a whole number from %d to %d columns." % SHARE_COL_LIMITS)
            cur["w"], cur["u"] = v, "c"
        elif val.get("u") == "%":
            v = val.get("w")
            if key.partition(":")[0] not in SHARE_KINDS or isinstance(v, bool) or not isinstance(v, int) or not SHARE_LIMITS[0] <= v <= SHARE_LIMITS[1]:
                raise Fail("A share of the row must be a whole number from %d to %d per cent." % SHARE_LIMITS)
            cur["w"], cur["u"] = v, "%"
            if key.startswith("group:"):
                # A page of an older version sends a group's share in per cent; it is kept in columns.
                cur["w"], cur["u"] = min(SHARE_COL_LIMITS[1], max(SHARE_COL_LIMITS[0], half_up(v * SHARE_COLS, 100))), "c"
        for dim, (lo, hi) in SIZE_LIMITS.items():
            if dim not in val or (dim == "w" and val.get("u") in ("%", "c")):
                continue
            v = val[dim]
            if dim == "h" and key.startswith("link:"):
                lo = LINK_H_MIN
            if v is None:
                cur[dim] = None
                if dim == "w":
                    cur.pop("u", None)
            elif isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
                raise Fail("A size must be a whole number of pixels from %d to %d." % (lo, hi))
            else:
                cur[dim] = v
                if dim == "w":
                    cur.pop("u", None)
    new = shares_to_columns(shares_from_pixels(new))
    new = flow_clean(new, lines)
    keep = lambda d: {k: v for k, v in d.items() if v.get("w") or v.get("h") or v.get("o")}
    if keep(new) != keep(now):
        tx.put(CSS, grid_refit(sizes_put(css, new)))


GRID_B1 = "/* >>> homelab grid >>> written by the control panel; change it with Edit on the dashboard */"
GRID_B2 = "/* <<< homelab grid <<< */"
GRID_COLS, GRID_ROW, GRID_GAP = 24, 5, 4  # the grid of a group of cards: 24 columns, rows of 5 pixels, and 4 pixels around every card; must match the page script
GRID_OLD_ROW = 10  # layouts saved before the rows were made 5 pixels high carry no "r5;" and count rows of 10
GRID_MAX_ROWS = 400  # the most rows one card can be tall (2000 pixels, as MAXH of the page)
GRID_MAX_BOTTOM = 4000  # how far down a card can end in its group; a tall group (the media group, its cards stacked in a narrower window) went past 400 rows, and its Save was refused (run 31)
GRID_CHARTS = "@charts"  # the key of the row of charts on the Stats tab; a group of cards cannot have this name, so it is never mistaken for one
GRID_DL = "downloaders-card"  # the Downloaders row, which shows and hides its apps; the dashboard keeps them below every other card of the group
GRID_PLAYER = "navidrome-card"  # its player can be closed to a slim bar; while it is closed (html.hl-player-min) its group keeps the layout of Homepage, so the cards below move up as before
GRID_MARK = re.compile(r"/\* grid:([^|*]+)\|(r5;)?(?:c(\d+);)?([^*]*) \*/")  # c12; is the number of columns of a group narrower than its tab (none: 24)
GRID_ITEM = re.compile(r"([A-Za-z0-9_-]{1,80}):(\d+),(\d+),(\d+),(\d+),([01])")
GRID_MIN = 1000  # the saved layouts of the grid start at this width; below it the page keeps the layout of Homepage and Edit mode is not offered (NARROW in 08_edit_mode.js). It was 701 before edit-mode-71, where Tailscale and Speedtest Tracker cut their text at 900 pixels.
GRID_MEDIA = "@media (min-width: %dpx) {" % GRID_MIN
GRID_PRE = "html body #inner_wrapper#inner_wrapper#inner_wrapper#inner_wrapper "  # four ids: heavier than every rule of the sizes block and of the theme


def grid_get(css):
    """Read the saved card layouts from the grid block of custom.css: {group: [{"id", "x", "y", "w", "h", "lock"}]}."""
    a = css.find(GRID_B1)
    z = css.find(GRID_B2, a) if a >= 0 else -1
    if a < 0 or z < 0:
        return {}
    out = {}
    for m in GRID_MARK.finditer(css[a:z]):
        k = 1 if m.group(2) else GRID_OLD_ROW // GRID_ROW
        out[m.group(1)] = [{"id": i[0], "x": int(i[1]), "y": int(i[2]) * k, "w": int(i[3]), "h": int(i[4]) * k, "lock": i[5] == "1"} for i in GRID_ITEM.findall(m.group(4))]
    return out


def grid_cols(css):
    """The number of columns every saved layout of the grid block is written in: {group: columns}. A layout saved before edit-mode-77 has 24, the columns of its group."""
    a = css.find(GRID_B1)
    z = css.find(GRID_B2, a) if a >= 0 else -1
    if a < 0 or z < 0:
        return {}
    return {m.group(1): int(m.group(3)) if m.group(3) else GRID_COLS for m in GRID_MARK.finditer(css[a:z])}


def group_span(sizes, group):
    """The columns of its tab that a group of cards covers: its width in columns, or all 24 for a group without one (and for the row of charts). Its cards are laid out on that many columns."""
    v = sizes.get("group:" + group) if group != GRID_CHARTS else None
    return v["w"] if v and v.get("u") == "c" and v.get("w") else GRID_COLS


def grid_scale(items, have, want):
    """The cards of a layout of `have` columns put on `want` columns: every edge goes to the nearest column line (half up, as the page does), so two cards that touch still touch and no two overlap. Returns (items, [(id, how far an edge moved, in columns of `want`)]) for every card whose edges did not fall on a line exactly."""
    out, off = [], []
    for it in items:
        a, b = it["x"] * want, (it["x"] + it["w"]) * want
        x, r = half_up(a, have), half_up(b, have)
        x = min(x, want - 1)
        r = min(want, max(r, x + 1))
        if a % have or b % have:
            off.append((it["id"], round(max(abs(x - a / have), abs(r - b / have)), 2)))
        out.append(dict(it, x=x, w=r - x))
    return out, off


def grid_refit(css):
    """After the width of a group changed, its saved layout is put on its new number of columns, so the cards keep their place in the group (see grid_scale). Nothing changes when every layout already has the columns of its group."""
    have, sizes = grid_cols(css), sizes_get(css)
    if all(n == group_span(sizes, g) for g, n in have.items()):
        return css
    return grid_put(css, grid_get(css))


def grid_charts_rule(items):
    """The same kind of rules for the row of charts: the box that holds them becomes the grid, and each chart (which sits one level down, in a box that is not drawn) is put on its own columns and rows. A chart has a margin of its own where a card has the padding of its list item, and the box takes the place of the row of Homepage, so the charts stay where they were."""
    box = GRID_PRE + "#hl-graphs"
    item = box + " [data-hl-graph]"
    g = GRID_GAP
    rows = max(it["y"] + it["h"] for it in items)
    rules = [
        "%s { --hl-grid: 1; display: grid !important; grid-template-columns: repeat(%d, minmax(0, 1fr)) !important; grid-auto-rows: %dpx !important; gap: 0 !important; margin: %dpx calc(var(--lk-side) - %dpx) %dpx !important; padding: 0 !important; height: %dpx !important; align-items: stretch !important; }" % (box, GRID_COLS, GRID_ROW, 14 - g, g, 6 - g, rows * GRID_ROW),
        "%s { box-sizing: border-box !important; width: auto !important; max-width: none !important; min-width: 0 !important; height: auto !important; min-height: 0 !important; margin: %dpx !important; flex: none !important; align-self: stretch !important; order: 0 !important; grid-column: 1 / -1; grid-row: span 24; }" % (item, g),
        "%s .hl-dk-empty { grid-column: 1 / -1 !important; }" % box,
    ]
    for it in items:
        rules.append('%s[data-hl-graph="%s"] { grid-column: %d / span %d !important; grid-row: %d / span %d !important;%s }' % (box + " ", it["id"], it["x"] + 1, it["w"], it["y"] + 1, it["h"], " --hl-lock: 1;" if it["lock"] else ""))
    mark = ";".join("%s:%d,%d,%d,%d,%d" % (it["id"], it["x"], it["y"], it["w"], it["h"], 1 if it["lock"] else 0) for it in items)
    return GRID_MEDIA + "\n  " + "\n  ".join(rules) + "\n}\n/* grid:%s|r5;%s */" % (GRID_CHARTS, mark)


def grid_rule(group, items, cols=GRID_COLS):
    """The rules that lay out the cards of one group on the page: the list becomes a grid of as many columns as the group covers of its tab (24 for a group as wide as the tab) with rows of 5 pixels, and every card is put on its own columns and rows. The same rules reproduce, without any script, what the grid editor showed. A window as narrow as a phone keeps the stacked layout of Homepage."""
    if group == GRID_CHARTS:
        return grid_charts_rule(items)
    pre = GRID_PRE.replace("html ", "html:not(.hl-player-min) ", 1) if any(it["id"] == GRID_PLAYER for it in items) else GRID_PRE
    ul = pre + '[data-hl-group="%s"] .services-list' % group
    g = GRID_GAP
    rows = max(it["y"] + it["h"] for it in items)
    # The list has the height of its rows less the two gaps. A group with the Downloaders row (see GRID_DL in edit_grid.js) ends at its last card that is shown instead, so the apps of a closed row, which stay below every other card, leave no gap.
    height = "height: auto !important; margin-bottom: -%dpx !important;" % (2 * g) if any(it["id"] == GRID_DL for it in items) else "height: %dpx !important;" % (rows * GRID_ROW - 2 * g)
    rules = [
        "%s { --hl-grid: 1; display: grid !important; grid-template-columns: repeat(%d, minmax(0, 1fr)) !important; grid-auto-rows: %dpx !important; gap: 0 !important; margin-left: -%dpx !important; margin-right: -%dpx !important; padding: 0 !important; %s align-items: stretch !important; }" % (ul, cols, GRID_ROW, g, g, height),
        "%s > li { box-sizing: border-box !important; width: auto !important; max-width: none !important; min-width: 0 !important; height: auto !important; min-height: 0 !important; margin: 0 !important; position: relative !important; top: -%dpx !important; padding: %dpx !important; flex: none !important; align-self: stretch !important; order: 0 !important; grid-column: 1 / -1; grid-row: span 14; }" % (ul, g, g),
        "%s > li > :first-child { box-sizing: border-box !important; height: 100%% !important; min-height: 0 !important; margin: 0 !important; }" % ul,
        "%s > li::before { top: %dpx !important; left: %dpx !important; right: %dpx !important; bottom: %dpx !important; }" % (ul, g + 2, g + 2, g + 2, g + 2),
    ]
    for it in items:
        rules.append("%s > li#%s { grid-column: %d / span %d !important; grid-row: %d / span %d !important;%s }" % (ul, it["id"], it["x"] + 1, it["w"], it["y"] + 1, it["h"], " --hl-lock: 1;" if it["lock"] else ""))
    mark = ";".join("%s:%d,%d,%d,%d,%d" % (it["id"], it["x"], it["y"], it["w"], it["h"], 1 if it["lock"] else 0) for it in items)
    return GRID_MEDIA + "\n  " + "\n  ".join(rules) + "\n}\n/* grid:%s|r5;%s%s */" % (group, "c%d;" % cols if cols != GRID_COLS else "", mark)


def grid_put(css, grids, cols=None):
    """Write the grid block of custom.css (removed when no group has a layout). Everything else in the file is left as it was. Every layout is written on the columns its group covers (group_span, from the sizes block of css); a layout in another number of columns (`cols` gives it for a layout that is new, otherwise it is the one css has it in) is put on them first (grid_scale)."""
    have, sizes = grid_cols(css), sizes_get(css)
    grids = {k: grid_scale(v, (cols or {}).get(k) or have.get(k, GRID_COLS), group_span(sizes, k))[0] if v and ((cols or {}).get(k) or have.get(k, GRID_COLS)) != group_span(sizes, k) else v for k, v in grids.items()}
    a = css.find(GRID_B1)
    z = css.find(GRID_B2, a) if a >= 0 else -1
    if a >= 0 and z >= 0:
        end = z + len(GRID_B2)
        if css[end:end + 1] == "\n":
            end += 1
        css = css[:a].rstrip("\n") + ("\n" if css[:a].strip() else "") + css[end:]
    grids = {k: v for k, v in grids.items() if v}
    if not grids:
        return css
    block = "\n".join([GRID_B1] + [grid_rule(k, grids[k], group_span(sizes, k)) for k in sorted(grids)] + [GRID_B2]) + "\n"
    return css.rstrip("\n") + "\n\n" + block


def block_again(css, b1, b2, put, data):
    """The text of css with the block between b1 and b2 written again by put (grid_put or sizes_put) from data, in the place where it is now. A Save puts a block at the end of the file; a rewrite at start-up leaves it where it is, so the grid block and the sizes block do not change places at every start."""
    a = css.find(b1)
    z = css.find(b2, a) if a >= 0 else -1
    if a < 0 or z < 0:
        return css
    # put is given css itself, so the grid block is written on the columns of the sizes block of css (grid_put).
    full = put(css, data)
    a2 = full.find(b1)
    z2 = full.find(b2, a2) if a2 >= 0 else -1
    if a2 < 0 or z2 < 0:
        return css
    return css[:a] + full[a2:z2 + len(b2)] + css[z + len(b2):]


def grid_regen():
    """A grid block written by an older version can start at another width (701 pixels before edit-mode-71) or have older rules. The first time the panel starts after an update, it writes the block again from its marks, so the saved layouts keep working without being saved again. Nothing is written when the block is already in the new form, or when a layout would not read back exactly the same (then the old block stays)."""
    with LOCK:
        css = read(CSS)
        old = grid_get(css)
        if not old:
            return False
        new = block_again(css, GRID_B1, GRID_B2, grid_put, old)
        if new == css:
            return False
        if grid_get(new) != old:
            sys.stderr.write("grid: the saved layouts could not be written again without a change; the old block is kept\n")
            return False
        tx = Tx("Saved layouts written again by a new version (they start at %d pixels)" % GRID_MIN)
        tx.put(CSS, new)
        return tx.commit()


def sizes_regen():
    """The sizes block, the same way as the grid block (grid_regen): a block written by an older version (from 701 pixels before edit-mode-72) is written again from its marks the first time the panel starts after an update, only when every size reads back exactly the same, as its own Undo step. Nothing is written when it is already in the new form."""
    with LOCK:
        css = read(CSS)
        old = sizes_get(css)
        if not old:
            return False
        new = block_again(css, SIZES_B1, SIZES_B2, sizes_put, old)
        if new == css:
            return False
        if sizes_get(new) != old:
            sys.stderr.write("sizes: the saved sizes could not be written again without a change; the old block is kept\n")
            return False
        tx = Tx("Saved sizes written again by a new version (they start at %d pixels)" % SIZE_MIN)
        tx.put(CSS, new)
        return tx.commit()


def columns_regen(tabs=None):
    """Before edit-mode-77 a group of cards had its width in per cent of its row and its own 24 columns. The first time the panel starts after the update, every such width is put on the columns of its tab (shares_to_columns) and the layout of the cards of the group on the columns the group covers (grid_scale), as one Undo step, so the cards of all groups of a tab share one set of column lines. Returns (written, [(card, how far an edge moved, in columns)])."""
    # It is done once: an Undo of the step stays undone (the page shows a layout in per cent as before; the next Save of a size puts it on columns).
    mark = os.path.join(STATE_DIR, "columns-77")
    if os.path.exists(mark):
        return False, []
    with LOCK:
        css = read(CSS)
        sizes = sizes_get(css)
        new_sizes = shares_to_columns(sizes, tabs)
        if new_sizes == sizes:
            columns_done(mark)
            return False, []
        grids, have = grid_get(css), grid_cols(css)
        off = []
        for g, items in grids.items():
            off += grid_scale(items, have.get(g, GRID_COLS), group_span(new_sizes, g))[1]
        new = block_again(css, SIZES_B1, SIZES_B2, sizes_put, new_sizes)
        new = block_again(new, GRID_B1, GRID_B2, grid_put, grids)
        if sizes_get(new) != new_sizes or set(grid_get(new)) != set(grids):
            sys.stderr.write("columns: the saved layouts could not be put on the columns of their tab; the old blocks are kept\n")
            return False, []
        label = "Groups and cards put on the 24 columns of their tab"
        if off:
            label += " (not exact: %s)" % ", ".join("%s %s column" % o for o in off)
            sys.stderr.write("columns: %s\n" % label)
        tx = Tx(label)
        tx.put(CSS, new)
        done = tx.commit()
        columns_done(mark)
        return done, off


def columns_done(mark):
    try:
        os.makedirs(os.path.dirname(mark), exist_ok=True)
        with open(mark, "w", encoding="utf-8") as f:
            f.write("The saved layouts were put on the columns of their tab (edit-mode-77). Delete this file to do it again at the next start.\n")
    except OSError as e:
        sys.stderr.write("columns: %r\n" % (e,))


def grid_regen_safe():
    try:
        columns_regen()
    except Exception as e:
        sys.stderr.write("columns: %r\n" % (e,))
    try:
        grid_regen()
    except Exception as e:
        sys.stderr.write("grid: %r\n" % (e,))
    try:
        sizes_regen()
    except Exception as e:
        sys.stderr.write("sizes: %r\n" % (e,))
    try:
        links_regen()
    except Exception as e:
        sys.stderr.write("links: %r\n" % (e,))


def grid_items(group, items, ids, cols=GRID_COLS):
    """Check the layout of one group that the dashboard sent and return it cleaned: known cards of the group only, whole numbers inside the grid, and no two cards on the same cells."""
    if not isinstance(items, list) or not 1 <= len(items) <= 60:
        raise Fail("The layout of the group '%s' is not valid." % group)
    out, seen = [], set()
    for it in items:
        if not isinstance(it, dict) or it.get("id") not in ids or it["id"] in seen:
            raise Fail("A card that was arranged is not in the group '%s' any more. Reload the dashboard and try again." % group)
        seen.add(it["id"])
        nums = [it.get(k) for k in ("x", "y", "w", "h")]
        if any(isinstance(n, bool) or not isinstance(n, int) for n in nums):
            raise Fail("The layout of the group '%s' is not valid." % group)
        x, y, w, h = nums
        if x < 0 or w < 1 or x + w > cols or y < 0 or h < 1 or h > GRID_MAX_ROWS or y + h > GRID_MAX_BOTTOM:
            raise Fail("A card of the group '%s' is outside the grid." % group)
        out.append({"id": it["id"], "x": x, "y": y, "w": w, "h": h, "lock": bool(it.get("lock"))})
    for i, a in enumerate(out):
        for b in out[i + 1:]:
            if a["x"] < b["x"] + b["w"] and b["x"] < a["x"] + a["w"] and a["y"] < b["y"] + b["h"] and b["y"] < a["y"] + a["h"]:
                raise Fail("Two cards of the group '%s' are on the same place. Reload the dashboard and try again." % group)
    return out


def grids_apply(tx, changes, lines):
    """Merge the card layouts sent from the dashboard into the grid block: {group: [cards]} sets the layout of a group of cards and None puts the group back to the layout of Homepage. The sizes that the older editor saved for the cards of a laid out group are taken away, because the grid replaces them."""
    if not isinstance(changes, dict) or len(changes) > 40:
        raise Fail("The layout is not valid.")
    have = {g["name"]: [card_fields(lines, c).get("id") for c in g["cards"]] for g in services_parse(lines)}
    have[GRID_CHARTS] = list(GRAPHS)
    css = tx.get(CSS)
    new = {k: v for k, v in grid_get(css).items() if k in have}
    drop, cols = [], {}
    for group, items in changes.items():
        if not isinstance(group, str) or group not in have or group in PROTECTED or not PLAIN_NAME.fullmatch(group) or len(group) > 80:
            raise Fail("A group that was arranged is not on the dashboard any more. Reload the dashboard and try again.")
        if items is None:
            new.pop(group, None)
            continue
        # A layout comes as a list on 24 columns, or as {"cols": n, "items": [...]} on the n columns its group covers (edit-mode-77).
        n = GRID_COLS
        if isinstance(items, dict):
            n, items = items.get("cols"), items.get("items")
            if isinstance(n, bool) or not isinstance(n, int) or not 1 <= n <= GRID_COLS or (group == GRID_CHARTS and n != GRID_COLS):
                raise Fail("The layout of the group '%s' is not valid." % group)
        cols[group] = n
        new[group] = grid_items(group, items, have[group], n)
        if group == GRID_CHARTS:
            drop.extend("graph:%s" % i["id"] for i in new[group])
            continue
        drop.extend("card:%s" % i["id"] for i in new[group])
        drop.append("flow:%s" % group)
    if drop:
        old = sizes_get(tx.get(CSS))
        gone = {k: None for k in drop if k in old}
        if gone:
            sizes_apply(tx, gone, lines)
    css = tx.get(CSS)
    out = grid_put(css, new, cols)
    if grid_get(css) != grid_get(out) or grid_cols(css) != grid_cols(out):
        tx.put(CSS, out)


COLORS_B1 = "/* >>> homelab colors >>> written by the control panel; change it with Edit on the dashboard */"
COLORS_B2 = "/* <<< homelab colors <<< */"
LIVE_COLOR = ":not([data-hl-nocolor])"  # the dashboard sets this while a color is being taken away in Edit mode
COLOR_MARK = re.compile(r"/\* color:((?:card|group|link|bgroup|graph):[^|*]+)\|(#[0-9a-f]{6}) \*/")


def color_rule(key, value):
    """One line of the colors block: the accent of the item takes the color, and its box a tint of it. A group has no box, so its name takes the color and the cards or links inside it take the accent."""
    sel, box, _ = key_target(key)
    sel, box = (", ".join(x + LIVE_COLOR for x in v.split(", ")) if v else v for v in (sel, box))
    r, g, b = (int(value[i:i + 2], 16) for i in (1, 3, 5))
    rgb = "%d, %d, %d" % (r, g, b)
    kind = key.partition(":")[0]
    lines = ["%s { --lk-accent: %s !important; }" % (sel, rgb)]
    if kind in ("group", "bgroup"):
        lines.append("%s :is(.service-group-name, .bookmark-group-name) { color: rgb(%s) !important; }" % (sel, rgb))
    else:
        edge = box or sel
        # A light color (yellow, say) makes a light box, so it gets less of the tint, and the text of the box always takes the theme's own text color.
        light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6
        lines.append("%s { background: color-mix(in srgb, rgb(%s) %d%%, rgba(var(--lk-glass), var(--lk-glass-a))) !important; border-color: rgba(%s, 0.65) !important; }" % (edge, rgb, 14 if light else 26, rgb))
        lines.append("%s :is(.service-name, .bookmark-name, .service-title-text, .service-block-value, .service-block-label) { color: var(--lk-text) !important; }" % edge)
    return "%s /* color:%s|%s */" % (" ".join(lines), key, value)


def colors_get(css):
    """Read the saved colors from the block in custom.css: {key: "#rrggbb"}."""
    a = css.find(COLORS_B1)
    z = css.find(COLORS_B2, a) if a >= 0 else -1
    if a < 0 or z < 0:
        return {}
    return {m.group(1): m.group(2) for m in COLOR_MARK.finditer(css[a:z])}


def colors_put(css, colors):
    """Write the colors block of custom.css (removed when no item has a color). Everything else in the file is left as it was."""
    a = css.find(COLORS_B1)
    z = css.find(COLORS_B2, a) if a >= 0 else -1
    if a >= 0 and z >= 0:
        end = z + len(COLORS_B2)
        if css[end:end + 1] == "\n":
            end += 1
        css = css[:a].rstrip("\n") + ("\n" if css[:a].strip() else "") + css[end:]
    if not colors:
        return css
    block = "\n".join([COLORS_B1] + [color_rule(k, colors[k]) for k in sorted(colors)] + [COLORS_B2]) + "\n"
    return css.rstrip("\n") + "\n\n" + block


def restyle(tx, fn):
    """Give the sizes and colors of renamed items their new keys: fn(key) returns the new key, or the same one when nothing changed. A card keeps its size because its key is its id; the links and groups of links are named by their names, so a rename has to carry them over."""
    css = tx.get(CSS)
    sizes, colors = sizes_get(css), colors_get(css)
    new_sizes, new_colors = {fn(k): v for k, v in sizes.items()}, {fn(k): v for k, v in colors.items()}
    grids = grid_get(css)
    new_grids = {fn("group:" + k).partition(":")[2]: v for k, v in grids.items()}
    if new_sizes != sizes or new_colors != colors or new_grids != grids:
        # The layouts are in the columns their old keys had in css; a renamed group keeps its own.
        old_cols = grid_cols(css)
        out = grid_put(colors_put(sizes_put(css, new_sizes), new_colors), new_grids, {fn("group:" + k).partition(":")[2]: v for k, v in old_cols.items()})
        tx.put(CSS, out)


def rename_group_keys(old, new):
    """The keys of a group of cards or a group of links that gets a new name."""
    os_, ns = slugify(old), slugify(new)

    def fn(key):
        kind, _, name = key.partition(":")
        if kind in ("group", "flow") and name == old:
            return "%s:%s" % (kind, new)
        if kind in ("bgroup", "lflow") and name == os_:
            return "%s:%s" % (kind, ns)
        if kind == "link" and name.partition("/")[0] == os_:
            return "link:%s/%s" % (ns, name.partition("/")[2])
        return key
    return fn


def rename_link_keys(group, old, new):
    """The keys of a link that gets a new name."""
    old_key = "link:%s/%s" % (slugify(group), slugify(old))
    new_key = "link:%s/%s" % (slugify(group), slugify(new))
    return lambda key: new_key if key == old_key else key


def prune_styles(tx):
    """Take the sizes and colors of links and groups of links that are gone out of custom.css, so they do not pile up. A link is gone after it was removed or moved into another group."""
    slugs = link_slugs(tx.get(BOOKMARKS))

    def known(key):
        kind, _, name = key.partition(":")
        if kind in ("bgroup", "lflow"):
            return name in slugs
        if kind == "link":
            gs, _, bs = name.partition("/")
            return bs in slugs.get(gs, ())
        return True
    css = tx.get(CSS)
    sizes, colors = sizes_get(css), colors_get(css)
    new_sizes, new_colors = {k: v for k, v in sizes.items() if known(k)}, {k: v for k, v in colors.items() if known(k)}
    if new_sizes != sizes or new_colors != colors:
        tx.put(CSS, colors_put(sizes_put(css, new_sizes), new_colors))


def colors_apply(tx, changes, lines):
    """Merge the colors sent from the dashboard into the colors block: {key: "#rrggbb"} sets a color and None takes it away."""
    if not isinstance(changes, dict) or len(changes) > 300:
        raise Fail("The colors are not valid.")
    css = tx.get(CSS)
    now = colors_get(css)
    new = dict(now)
    for key, val in changes.items():
        if not isinstance(key, str) or not key.startswith(("card:", "group:", "link:", "bgroup:", "graph:")) or not size_known(key, lines):
            raise Fail("Something that was colored is not on the dashboard any more. Reload the dashboard and try again.")
        if val is None:
            new.pop(key, None)
        elif isinstance(val, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", val):
            new[key] = val.lower()
        else:
            raise Fail("A color must be written like #3a7bd5.")
    if new != now:
        tx.put(CSS, colors_put(css, new))


def tab_takes_rows(groups, kinds):
    """True for a tab that holds bookmark groups and nothing but bookmark groups (and the Customize and Terminal boxes): the only kind of tab where groups sit side by side."""
    names = [g["name"] for g in groups]
    has = any("bookmarks" in kinds.get(n, ()) for n in names)
    other = any(n not in PROTECTED and "bookmarks" not in kinds.get(n, ()) for n in names)
    return has and not other


def layout_state():
    text = read(SETTINGS)
    groups = layout_groups(text)
    kinds = group_kinds()
    svc = {g["name"]: len(g["cards"]) for g in services_parse(read(SERVICES).split("\n"))}
    bm = {g["name"]: len(g["links"]) for g in marks_parse(read(BOOKMARKS))[1]}
    listed = {g["name"] for g in groups}
    extra = [n for n in list(svc) + list(bm) if n not in listed]
    for n in dict.fromkeys(extra):
        groups.append({"name": n, "props": {"tab": (layout_tabs(groups)[0]["name"] if groups else "Home")}, "extra": [], "unlisted": True})
    tabs = []
    rows = rows_get(read(CSS))
    for t in layout_tabs(groups):
        tabs.append({"name": t["name"], "rowsOk": tab_takes_rows(t["groups"], kinds), "perRow": rows.get(t["name"], ""), "groups": [{
            "name": g["name"], "icon": g["props"].get("icon", ""), "style": g["props"].get("style", ""), "columns": g["props"].get("columns", ""),
            "kind": "+".join(sorted(kinds.get(g["name"], ()))) or "empty", "locked": g["name"] in AUTOMATIC or g["name"] in PROTECTED,
            "automatic": g["name"] in AUTOMATIC, "count": svc.get(g["name"], 0) + bm.get(g["name"], 0)} for g in t["groups"]]})
    return {"tabs": tabs}


def api_layout_save(body):
    """Save the tabs, the order of the groups and their icons, styles and columns."""
    want = body.get("tabs")
    if not isinstance(want, list) or not want or len(want) > 12:
        raise Fail("The layout is missing.")
    tx = Tx("Layout changed")
    text = tx.get(SETTINGS)
    cur = layout_groups(text)
    state = {g["name"]: g for g in cur}
    for n in group_kinds():
        if n not in state:
            state[n] = {"name": n, "props": {}, "extra": []}
    out, seen = [], set()
    names = set()
    rows = {}
    for t in want:
        tname = clean_text(t.get("name"), "A tab name", 24)
        if not re.fullmatch(r"[^\"'\\{};<>/*:#]+", tname):
            raise Fail("The tab name '%s' has characters that are not allowed." % tname)
        if tname in names:
            raise Fail("Two tabs are called '%s'." % tname)
        names.add(tname)
        if t.get("perRow") not in ("", None):
            per = number(t["perRow"], "The number of groups in a row", 1, 4)
            if per != int(per):
                raise Fail("The number of groups in a row must be a whole number from 1 to 4.")
            if per != DEFAULT_PER_ROW and tab_takes_rows([{"name": g.get("name")} for g in t.get("groups") or []], group_kinds()):
                rows[tname] = per  # the default is not written: the line goes away instead
        for g in t.get("groups") or []:
            n = g.get("name")
            if n not in state or n in seen:
                raise Fail("The group '%s' is not known (or is listed twice). Reload the panel and try again." % n)
            seen.add(n)
            o = state[n]
            props = dict(o["props"])
            props["tab"] = tname
            icon = clean_icon(g.get("icon", props.get("icon", "")))
            if icon:
                props["icon"] = icon
            else:
                props.pop("icon", None)
            style = g.get("style", props.get("style", ""))
            if style not in ("", "row", "column"):
                raise Fail("The style must be 'row' or 'column'.")
            if style:
                props["style"] = style
            else:
                props.pop("style", None)
            cols = g.get("columns", props.get("columns", ""))
            if cols in ("", None):
                props.pop("columns", None)
            else:
                props["columns"] = str(number(cols, "The number of columns", 1, 8))
            out.append({"name": n, "props": props, "extra": o["extra"]})
    missing = [n for n in state if n not in seen and (n in {g["name"] for g in cur} or n in group_kinds())]
    if missing:
        raise Fail("These groups are missing from the layout: %s. Reload the panel and try again." % ", ".join(missing))
    def layout_sig(groups):
        return [(t["name"], [(g["name"], dict(g["props"])) for g in t["groups"]]) for t in layout_tabs(groups)]
    if layout_sig(out) != layout_sig(cur):  # only a real change rewrites the file (and takes over Undo)
        tx.put(SETTINGS, layout_write(text, out))
    css = tx.get(CSS)
    if rows_get(css) != rows:
        tx.put(CSS, rows_put(css, rows))
    tx.commit()
    return {}


def services_parse(lines):
    """Return [{name, start, end, cards: [{name, start, end}]}] with line numbers. end is exclusive."""
    heads = [(i, re.match(r"^- (.+?):\s*$", l)) for i, l in enumerate(lines)]
    heads = [(i, unq(m.group(1))) for i, m in heads if m]
    groups = []
    for n, (i, name) in enumerate(heads):
        e = heads[n + 1][0] if n + 1 < len(heads) else len(lines)
        g = {"name": name, "start": i, "end": e, "cards": []}
        cards = [(k, re.match(r"^    - (.+?):\s*$", lines[k])) for k in range(i + 1, e)]
        cards = [(k, unq(m.group(1))) for k, m in cards if m]
        for c, (k, cn) in enumerate(cards):
            ce = cards[c + 1][0] if c + 1 < len(cards) else e
            while ce > k + 1 and (not lines[ce - 1].strip() or lines[ce - 1].lstrip().startswith("#") and indent(lines[ce - 1]) < 8):
                ce -= 1
            g["cards"].append({"name": cn, "start": k, "end": ce})
        while g["end"] > g["start"] + 1 and (not lines[g["end"] - 1].strip() or (lines[g["end"] - 1].lstrip().startswith("#") and indent(lines[g["end"] - 1]) < 4)):
            g["end"] -= 1
        groups.append(g)
    return groups


def card_fields(lines, c):
    """Return the simple lines of a card (id, href, icon, description, siteMonitor) and the type of its widget ('' when it has none)."""
    f = {}
    for k in range(c["start"] + 1, c["end"]):
        m = re.match(r"^        (id|href|icon|description|siteMonitor|target):\s*(.*?)\s*$", lines[k])
        if m:
            f[m.group(1)] = unq(m.group(2))
    w = ""
    for k in range(c["start"] + 1, c["end"]):
        if re.match(r"^        widget:\s*$", lines[k]):
            w = "yes"
            for q in range(k + 1, c["end"]):
                m = re.match(r"^          type:\s*(\S+)\s*$", lines[q])
                if m:
                    w = unq(m.group(1))
                    break
            break
    f["widget"] = w
    return f


def card_public(lines, c, group):
    f = card_fields(lines, c)
    managed = bool(f.get("widget")) or (f.get("id", "").endswith("-card") and f.get("id", "") not in ("watching-card", "downloaders-card"))
    return {"name": c["name"], "id": f.get("id", ""), "href": f.get("href", ""), "icon": f.get("icon", ""), "description": f.get("description", ""),
            "siteMonitor": f.get("siteMonitor", ""), "widget": f.get("widget", ""), "managed": managed,
            "keys": widget_secrets_public(lines, c),
            "hl": bool(HL_ID.match(f.get("id", ""))),
            "locked": f.get("id", "") == "customize-card", "fixed": f.get("id", "") == "navidrome-card"}


def services_state():
    lines = read(SERVICES).split("\n")
    out = []
    for g in services_parse(lines):
        out.append({"group": g["name"], "locked": g["name"] in PROTECTED, "automatic": g["name"] in AUTOMATIC,
                    "cards": [card_public(lines, c, g["name"]) for c in g["cards"]]})
    return out


def find_card(lines, group, name):
    for g in services_parse(lines):
        if g["name"] == group:
            for c in g["cards"]:
                if c["name"] == name:
                    return g, c
    raise Fail("The card '%s' was not found in '%s'. Reload the panel and try again." % (name, group))


def set_line(lines, c, key, value):
    """Set one simple line of a card. A value of None or '' removes it. The widget lines are never touched."""
    ind = " " * 8
    idx = None
    for k in range(c["start"] + 1, c["end"]):
        if re.match(r"^        %s:\s" % re.escape(key), lines[k] + " "):
            idx = k
            break
    if value in (None, ""):
        if idx is not None:
            del lines[idx]
            c["end"] -= 1
        return
    new = "%s%s: %s" % (ind, key, yq(value))
    if idx is not None:
        lines[idx] = new
        return
    at = c["end"]
    for k in range(c["start"] + 1, c["end"]):
        if re.match(r"^        (widget|server|container|stack):", lines[k]):
            at = k
            break
    lines.insert(at, new)
    c["end"] += 1


# The lines inside a card's widget that hold a key or a password, and what the Change window calls them.
SECRET_FIELDS = {"key": "API key", "apikey": "API key", "token": "API key", "password": "Password"}
SECRET_PLACEHOLDER = re.compile(r"your-own-key|your-password|^TOKEN$|^changeme$|^yours?$")


def widget_secret_lines(lines, c):
    """Return [(line number, field, value)] for the key and password lines of the card's widget. The value is for checks only and is never sent to the browser."""
    out = []
    in_widget = False
    for k in range(c["start"] + 1, c["end"]):
        if re.match(r"^        widget:\s*$", lines[k]):
            in_widget = True
            continue
        if not in_widget:
            continue
        if lines[k].strip() and indent(lines[k]) <= 8:
            break
        m = re.match(r"^          (%s):\s*(.*?)\s*$" % "|".join(SECRET_FIELDS), lines[k])
        if m:
            out.append((k, m.group(1), unq(m.group(2))))
    return out


def widget_secrets_public(lines, c):
    """What the Change window may know about a card's keys: which ones exist and whether each is filled in. Never the value."""
    return [{"field": f, "label": SECRET_FIELDS[f], "set": bool(v) and not SECRET_PLACEHOLDER.search(v)} for _k, f, v in widget_secret_lines(lines, c)]


def secret_word(field):
    return "password" if field == "password" else "API key"


def clean_secret(value, field):
    """Check a new key or password. The messages never repeat the value."""
    if not isinstance(value, str):
        raise Fail("The %s is not valid." % secret_word(field))
    value = value.strip()
    if len(value) > 400 or re.search(r"[\x00-\x1f\x7f]", value):
        raise Fail("The %s is too long or has characters that are not allowed." % secret_word(field))
    if field != "password" and re.search(r"\s", value):
        raise Fail("The %s cannot contain spaces. Copy it again, without anything around it." % secret_word(field))
    return value


def set_widget_secrets(lines, c, secrets):
    """Replace the key or password lines named in `secrets` ({field: new value}). An empty value keeps what is there. Only lines that already exist in the card's widget are changed."""
    if secrets in (None, {}):
        return False
    if not isinstance(secrets, dict):
        raise Fail("The key could not be read. Reload the panel and try again.")
    have = {f: k for k, f, _v in widget_secret_lines(lines, c)}
    new = {}
    for field, value in secrets.items():
        if field not in have:
            raise Fail("This card has no %s to change." % (secret_word(field) if field in SECRET_FIELDS else "key"))
        value = clean_secret(value, field)
        if value:
            new[field] = value
    for field, value in new.items():
        # Always in double quotes, so a value such as 0x1F or 1e3 stays text.
        lines[have[field]] = '          %s: "%s"' % (field, value.replace("\\", "\\\\").replace('"', '\\"'))
    return bool(new)


