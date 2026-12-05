#!/usr/bin/env python3
"""Dựng tài liệu "Toàn tập bài toán hàm hợp, hàm ẩn" – Biên soạn: Nguyễn Hữu Nhân.

Nguồn soạn thảo: src/*.txt (cú pháp mô tả ở src/README.md)
Kết quả: dist/ham-hop-ham-an.html và dist/Ham-hop-ham-an_Nguyen-Huu-Nhan.pdf
"""
import base64, html, math, os, re, subprocess, sys, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
NM = ROOT / "node_modules"

AUTHOR = "Nguyễn Hữu Nhân"
TITLE = "Toàn tập bài toán Hàm hợp – Hàm ẩn"

TAGS = {
    "sdv": ("Sơ đồ V", "t-sdv"),
    "eploi": ("Ép lõi", "t-ep"),
    "tg": ("Tương giao", "t-tg"),
    "dh": ("Đạo hàm hàm hợp", "t-dh"),
    "bt": ("Bảng biến thiên", "t-bt"),
    "tri": ("Trị tuyệt đối", "t-abs"),
    "ts": ("Tham số m", "t-ts"),
    "gtln": ("GTLN – GTNN", "t-gt"),
    "dbt": ("Đơn điệu", "t-db"),
}

# ---------------------------------------------------------------- figures

def esc(s):
    return html.escape(s, quote=False)


def pchip(xs, ys):
    """Nội suy Hermite đơn điệu (PCHIP): cực trị nằm đúng tại các điểm cho trước."""
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0.0
        else:
            w1 = 2 * h[i] + h[i - 1]
            w2 = h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0] = d[0] if n > 1 else 0
    m[-1] = d[-1] if n > 1 else 0

    def f(x):
        i = 0
        while i < n - 2 and x > xs[i + 1]:
            i += 1
        t = (x - xs[i]) / h[i]
        h00 = 2 * t**3 - 3 * t**2 + 1
        h10 = t**3 - 2 * t**2 + t
        h01 = -2 * t**3 + 3 * t**2
        h11 = t**3 - t**2
        return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]

    return f


def fmt_num(v):
    if isinstance(v, str):
        return v
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return str(v).replace(".", ",")


_CLIP_N = 0


def graph_svg(spec):
    """spec: dict(x=(a,b), y=(c,d), w=cm, curves=[...], xt=[...], yt=[...], dash=[...], dots=[...], label=...)"""
    xa, xb = spec["x"]
    ya, yb = spec["y"]
    W = float(spec.get("w", 5.2)) * 37.8  # px
    unit = W / (xb - xa)
    uy = unit * float(spec.get("ry", 1.0))
    H = (yb - ya) * uy
    pad = 14
    global _CLIP_N
    _CLIP_N += 1
    cid = _CLIP_N

    def X(x):
        return pad + (x - xa) * unit

    def Y(y):
        return pad + (yb - y) * uy

    out = []
    tw, th = W + 2 * pad, H + 2 * pad
    out.append(f'<svg class="graph" viewBox="0 0 {tw:.1f} {th:.1f}" width="{tw:.1f}" height="{th:.1f}" xmlns="http://www.w3.org/2000/svg">')
    out.append('<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#1f2a44"/></marker>'
               '<clipPath id="cl%d"><rect x="%f" y="%f" width="%f" height="%f"/></clipPath></defs>' % (cid, pad, pad, W, H))
    # grid (light)
    if spec.get("grid"):
        for gx in range(math.ceil(xa), math.floor(xb) + 1):
            out.append(f'<line x1="{X(gx):.1f}" y1="{Y(yb):.1f}" x2="{X(gx):.1f}" y2="{Y(ya):.1f}" stroke="#e3e8f2" stroke-width="0.7"/>')
        for gy in range(math.ceil(ya), math.floor(yb) + 1):
            out.append(f'<line x1="{X(xa):.1f}" y1="{Y(gy):.1f}" x2="{X(xb):.1f}" y2="{Y(gy):.1f}" stroke="#e3e8f2" stroke-width="0.7"/>')
    # dashed helpers
    for (px, py) in spec.get("dash", []):
        out.append(f'<path d="M{X(px):.1f},{Y(0):.1f} L{X(px):.1f},{Y(py):.1f} L{X(0):.1f},{Y(py):.1f}" fill="none" stroke="#6b7791" stroke-width="0.9" stroke-dasharray="3,2.5"/>')
    for v in spec.get("hl", []):  # horizontal reference lines y=v
        yv, col = (v if isinstance(v, tuple) else (v, "#d9480f"))
        out.append(f'<line x1="{X(xa):.1f}" y1="{Y(yv):.1f}" x2="{X(xb):.1f}" y2="{Y(yv):.1f}" stroke="{col}" stroke-width="1.1" stroke-dasharray="5,3"/>')
    # axes
    out.append(f'<line x1="{X(xa):.1f}" y1="{Y(0):.1f}" x2="{X(xb)+6:.1f}" y2="{Y(0):.1f}" stroke="#1f2a44" stroke-width="1.1" marker-end="url(#ar)"/>')
    out.append(f'<line x1="{X(0):.1f}" y1="{Y(ya):.1f}" x2="{X(0):.1f}" y2="{Y(yb)-6:.1f}" stroke="#1f2a44" stroke-width="1.1" marker-end="url(#ar)"/>')
    out.append(f'<text x="{X(xb)+2:.1f}" y="{Y(0)+15:.1f}" class="ax">x</text>')
    out.append(f'<text x="{X(0)+6:.1f}" y="{Y(yb)+4:.1f}" class="ax">y</text>')
    out.append(f'<text x="{X(0)-11:.1f}" y="{Y(0)+13:.1f}" class="ax">O</text>')
    # curves
    colors = ["#c2255c", "#1c7ed6", "#2b8a3e", "#e8590c"]
    for k, cv in enumerate(spec["curves"]):
        if "pts" in cv:
            pts = cv["pts"]
            f = pchip([p[0] for p in pts], [p[1] for p in pts])
            lo, hi = pts[0][0], pts[-1][0]
        else:
            expr = cv["fn"]
            f = lambda x, e=expr: eval(e, {"math": math, "sqrt": math.sqrt, "abs": abs, "exp": math.exp, "log": math.log}, {"x": x})
            lo, hi = cv.get("dom", (xa, xb))
        N = 400
        seg = []
        for i in range(N + 1):
            x = lo + (hi - lo) * i / N
            try:
                y = f(x)
            except Exception:
                continue
            y = max(min(y, yb + 5), ya - 5)
            seg.append(f"{X(x):.2f},{Y(y):.2f}")
        col = cv.get("color", colors[k % len(colors)])
        dashed = ' stroke-dasharray="5,3"' if cv.get("dashed") else ""
        out.append(f'<polyline clip-path="url(#cl{cid})" points="{" ".join(seg)}" fill="none" stroke="{col}" stroke-width="1.9" stroke-linejoin="round"{dashed}/>')
        if cv.get("label"):
            lx, ly = cv.get("lpos", (xb - 0.2, yb - 0.3))
            out.append(f'<text x="{X(lx):.1f}" y="{Y(ly):.1f}" class="lb" fill="{col}" text-anchor="end">{esc(cv["label"])}</text>')
    # ticks
    for t in spec.get("xt", []):
        if isinstance(t, tuple):
            t, lab = t
        else:
            lab = fmt_num(t)
        below = spec.get("xt_below", True)
        ty = Y(0) + 14 if below else Y(0) - 5
        out.append(f'<line x1="{X(t):.1f}" y1="{Y(0)-2.5:.1f}" x2="{X(t):.1f}" y2="{Y(0)+2.5:.1f}" stroke="#1f2a44"/>')
        out.append(f'<text x="{X(t):.1f}" y="{ty:.1f}" class="tk" text-anchor="middle">{esc(lab.replace("-", "−"))}</text>')
    for t in spec.get("yt", []):
        if isinstance(t, tuple):
            t, lab = t
        else:
            lab = fmt_num(t)
        side = spec.get("yt_side", "left")
        tx = X(0) - 5 if side == "left" else X(0) + 5
        anc = "end" if side == "left" else "start"
        out.append(f'<line x1="{X(0)-2.5:.1f}" y1="{Y(t):.1f}" x2="{X(0)+2.5:.1f}" y2="{Y(t):.1f}" stroke="#1f2a44"/>')
        out.append(f'<text x="{tx:.1f}" y="{Y(t)+4:.1f}" class="tk" text-anchor="{anc}">{esc(lab.replace("-", "−"))}</text>')
    for (px, py) in spec.get("dots", []):
        out.append(f'<circle cx="{X(px):.1f}" cy="{Y(py):.1f}" r="2.3" fill="#1f2a44"/>')
    for (px, py, txt) in spec.get("texts", []):
        out.append(f'<text x="{X(px):.1f}" y="{Y(py):.1f}" class="lb">{esc(txt)}</text>')
    out.append("</svg>")
    return "".join(out)


def parse_graph(body):
    spec = {"curves": []}
    for line in body.strip().splitlines():
        line = line.strip()
        if not line or ":" not in line:
            continue
        k, v = line.split(":", 1)
        k, v = k.strip(), v.strip()
        if k in ("x", "y"):
            spec[k] = tuple(float(a) for a in v.split(","))
        elif k in ("w", "ry"):
            spec[k] = float(v)
        elif k == "pts":
            pts = [tuple(float(a) for a in p.split(",")) for p in v.split(";") if p.strip()]
            spec["curves"].append({"pts": pts})
        elif k == "fn":
            spec["curves"].append({"fn": v})
        elif k == "dom":
            spec["curves"][-1]["dom"] = tuple(float(a) for a in v.split(","))
        elif k == "label":
            spec["curves"][-1]["label"] = v
        elif k == "lpos":
            spec["curves"][-1]["lpos"] = tuple(float(a) for a in v.split(","))
        elif k == "color":
            spec["curves"][-1]["color"] = v
        elif k == "dashed":
            spec["curves"][-1]["dashed"] = True
        elif k in ("xt", "yt"):
            items = []
            for a in v.split(";"):
                a = a.strip()
                if not a:
                    continue
                if "=" in a:
                    t, lab = a.split("=", 1)
                    items.append((float(t), lab))
                else:
                    items.append(float(a))
            spec[k] = items
        elif k in ("dash", "dots"):
            spec[k] = [tuple(float(a) for a in p.split(",")) for p in v.split(";") if p.strip()]
        elif k == "hl":
            spec[k] = [float(a) for a in v.split(";") if a.strip()]
        elif k == "texts":
            items = []
            for p in v.split(";"):
                if p.strip():
                    a, b, c = p.split(",", 2)
                    items.append((float(a), float(b), c.strip()))
            spec[k] = items
        elif k == "grid":
            spec["grid"] = True
        elif k == "yt_side":
            spec["yt_side"] = v
        elif k == "xt_above":
            spec["xt_below"] = False
    return graph_svg(spec)


def parse_bbt(body):
    """Bảng biến thiên kiểu SGK.
    x: -\\infty | -1 | 1 | +\\infty
    f'(x): + | 0 | - | 0 | +            (dấu – nút – dấu …, nút có thể là 0, || hoặc để trống)
    f(x): b:-\\infty | t:3 | b:-1 | t:+\\infty   (t = trên, b = dưới, m = giữa, '' = bỏ trống)
    Có thể có nhiều dòng dấu/giá trị.
    """
    rows = []
    for line in body.strip().splitlines():
        if not line.strip():
            continue
        lab, rest = line.split("::", 1)
        cells = [c.strip() for c in rest.split("|")]
        rows.append((lab.strip(), cells))
    xs = rows[0][1]
    n = len(xs)
    colw = 100.0 / (n - 1) if n > 1 else 100
    out = ['<div class="bbt"><table>']
    for ri, (lab, cells) in enumerate(rows):
        isval = any(c.strip()[:2] in ("t:", "b:", "m:") for c in cells)
        kind = "x" if ri == 0 else ("s" if not isval and (len(cells) == 2 * n - 1 or len(cells) == 2 * n - 3) else "v")
        out.append('<tr class="r-%s"><th>$%s$</th><td><div class="cellwrap %s">' % (kind, lab, kind))
        if kind == "x":
            for i, c in enumerate(cells):
                left = i * colw
                out.append(f'<span class="node" style="left:{left:.3f}%">${esc(c)}$</span>')
        elif kind == "s":
            if len(cells) == 2 * n - 3:  # without endpoints
                cells = [""] + cells + [""]
            for i, c in enumerate(cells):
                pos = i / 2 * colw
                if i % 2 == 1:  # sign between nodes
                    out.append(f'<span class="node sign" style="left:{pos:.3f}%">${esc(c)}$</span>' if c else "")
                else:
                    if c == "||":
                        out.append(f'<span class="dbar" style="left:{pos:.3f}%"></span>')
                    elif c:
                        out.append(f'<span class="node" style="left:{pos:.3f}%">${esc(c)}$</span>')
        else:
            pts = []
            for i, c in enumerate(cells):
                if not c:
                    continue
                if ":" in c and c.split(":", 1)[0] in ("t", "b", "m"):
                    p, val = c.split(":", 1)
                else:
                    p, val = "m", c
                left = i * colw
                topv = {"t": 17, "m": 50, "b": 83}[p]
                if val.strip():
                    out.append(f'<span class="node val" style="left:{left:.3f}%;top:{topv}%">${esc(val)}$</span>')
                pts.append((left, topv))
            # arrows as svg overlay
            svg = ['<svg class="arrows" viewBox="0 0 100 100" preserveAspectRatio="none">']
            for (a, b) in zip(pts, pts[1:]):
                x0, y0 = a
                x1, y1 = b
                dx = x1 - x0
                sx0 = x0 + min(7, dx * 0.22)
                sx1 = x1 - min(7, dx * 0.22)
                sy0 = y0 + (10 if y1 > y0 else -10 if y1 < y0 else 0)
                sy1 = y1 + (-10 if y1 > y0 else 10 if y1 < y0 else 0)
                svg.append(f'<line x1="{sx0:.2f}" y1="{sy0:.2f}" x2="{sx1:.2f}" y2="{sy1:.2f}" />')
            svg.append("</svg>")
            out.append("".join(svg))
            # arrow heads drawn separately in px space via JS (see page script)
            out.append('<span class="ahdata" data-pts="%s"></span>' % esc(json.dumps(pts)))
        out.append("</div></td></tr>")
    out.append("</table></div>")
    return "".join(out)



def parse_sdv(body):
    """Sơ đồ V: đường đi của biến trong u(x) và các mức ngang t = a_i.
    x: -inf | 1 | +inf            (nhãn hoành độ các đỉnh; dạng chữ thường)
    u: +inf | -1=m-16 | +inf      (giá trị số [=nhãn hiển thị])
    lv: 0=t=0 ; 2=t=2             (mức [=nhãn])
    title: u = x² − 8x + m
    """
    d = {}
    for line in body.strip().splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            d[k.strip()] = v.strip()
    xl = [a.strip() for a in d["x"].split("|")]
    uv = []
    for a in d["u"].split("|"):
        a = a.strip()
        if "=" in a:
            v, lab = a.split("=", 1)
        else:
            v, lab = a, a
        uv.append((v.strip(), lab.strip()))
    lvs = []
    for a in d.get("lv", "").split(";"):
        a = a.strip()
        if not a:
            continue
        if "=" in a:
            v, lab = a.split("=", 1)
        else:
            v, lab = a, "t = " + a
        lvs.append((float(v), lab.strip()))
    fin = [float(v) for v, _ in uv if "inf" not in v] + [l[0] for l in lvs]
    lo, hi = min(fin), max(fin)
    span = (hi - lo) or 2
    lo2, hi2 = lo - 0.45 * span, hi + 0.45 * span

    def val(v):
        if v in ("+inf", "inf"):
            return hi2
        if v == "-inf":
            return lo2
        return float(v)

    n = len(uv)
    W, H, L, R, T, B = 330, 160, 58, 92, 30, 24
    def X(i):
        return L + i * (W - L - R) / max(n - 1, 1)
    def Y(v):
        return T + (hi2 - v) * (H - T - B) / (hi2 - lo2)
    pts = [(X(i), Y(val(v))) for i, (v, _) in enumerate(uv)]
    o = [f'<svg class="sdv" viewBox="0 0 {W} {H}" width="{W*1.08:.0f}" height="{H*1.08:.0f}" xmlns="http://www.w3.org/2000/svg">']
    o.append(f'<rect x="1" y="1" width="{W-2}" height="{H-2}" rx="10" fill="#fff8fb" stroke="#f3a6c1"/>')
    for v, lab in lvs:
        y = Y(v)
        o.append(f'<line x1="{L-18}" y1="{y:.1f}" x2="{W-R+18}" y2="{y:.1f}" stroke="#d9480f" stroke-width="1.1" stroke-dasharray="5,3"/>')
        o.append(f'<text x="{W-R+22}" y="{y+4:.1f}" class="lv">{esc(lab)}</text>')
    o.append('<polyline points="%s" fill="none" stroke="#1864ab" stroke-width="2.2" stroke-linejoin="round"/>' % " ".join(f"{a:.1f},{b:.1f}" for a, b in pts))
    # arrow heads
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        mx, my = x0 + 0.62 * (x1 - x0), y0 + 0.62 * (y1 - y0)
        ang = math.atan2(y1 - y0, x1 - x0)
        a1 = (mx - 7 * math.cos(ang - .45), my - 7 * math.sin(ang - .45))
        a2 = (mx - 7 * math.cos(ang + .45), my - 7 * math.sin(ang + .45))
        o.append(f'<path d="M{mx:.1f},{my:.1f} L{a1[0]:.1f},{a1[1]:.1f} L{a2[0]:.1f},{a2[1]:.1f} Z" fill="#1864ab"/>')
    # intersections
    cnt = 0
    for v, lab in lvs:
        y = Y(v)
        for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
            if (y0 - y) * (y1 - y) < 0:
                xi = x0 + (y - y0) * (x1 - x0) / (y1 - y0)
                o.append(f'<circle cx="{xi:.1f}" cy="{y:.1f}" r="3.6" fill="#e03131" stroke="#fff" stroke-width="1"/>')
                cnt += 1
        for i, (px, py) in enumerate(pts):
            if abs(py - y) < 0.01 and 0 < i < n - 1:
                o.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="5.2" fill="none" stroke="#e03131" stroke-width="1.6"/>')
    for i, ((px, py), (v, lab)) in enumerate(zip(pts, uv)):
        if "inf" in v:
            lab = {"+inf": "+∞", "inf": "+∞", "-inf": "−∞"}[v]
            o.append(f'<text x="{px + (-9 if i == 0 else 9):.1f}" y="{py + (10 if py < H/2 else -2):.1f}" class="uv" text-anchor="middle">{lab}</text>')
        else:
            above = (i > 0 and i < n - 1 and pts[i - 1][1] > py) or (i == 0 and n > 1 and pts[1][1] > py) or (i == n - 1 and pts[i - 1][1] > py)
            o.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="2.6" fill="#1864ab"/>')
            o.append(f'<text x="{px:.1f}" y="{py - 7 if above else py + 15:.1f}" class="uv" text-anchor="middle">{esc(lab)}</text>')
        o.append(f'<text x="{px:.1f}" y="{H-6}" class="xl" text-anchor="middle">{esc(xl[i])}</text>')
    if d.get("title"):
        o.append(f'<text x="{W/2:.0f}" y="17" class="tt" text-anchor="middle">{esc(d["title"])}</text>')
    o.append(f'<text x="10" y="{H-6}" class="xl" font-style="italic">x:</text>')
    o.append("</svg>")
    return '<div class="sdvwrap">' + "".join(o) + "</div>"


def parse_vtab(body):
    """Bảng xét dấu / bảng tổng hợp đơn giản dạng lưới (dùng cho sơ đồ V gộp)."""
    return parse_bbt(body)


def render_blocks(text):
    """[[bbt ...]] [[graph ...]] [[box ...]]"""

    def rep(m):
        kind = m.group(1)
        body = m.group(2)
        if kind == "bbt":
            return parse_bbt(body)
        if kind == "graph":
            return '<div class="gwrap">' + parse_graph(body) + "</div>"
        if kind == "sdv":
            return parse_sdv(body)
        return m.group(0)

    return re.sub(r"\[\[(bbt|graph|sdv)\b(.*?)\]\]", rep, text, flags=re.S)


# ---------------------------------------------------------------- text → html

def inline(s):
    s = s.replace("=>", "⇒")
    s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    s = s.replace("**", "\x00")
    parts = s.split("\x00")
    s = "".join(p if i % 2 == 0 else f"<b>{p}</b>" for i, p in enumerate(parts))
    s = re.sub(r"__(.+?)__", r'<span class="hl">\1</span>', s)
    return s


def paragraphs(text):
    """Đoạn văn; '- ' gạch đầu dòng; '> ' khung ghi chú; '!! ' khung kết luận."""
    text = render_blocks(text)
    out = []
    buf = []
    lst = []

    def flush():
        nonlocal buf, lst
        if buf:
            out.append("<p>" + inline(" ".join(buf)) + "</p>")
            buf = []
        if lst:
            out.append("<ul>" + "".join(f"<li>{inline(x)}</li>" for x in lst) + "</ul>")
            lst = []

    for line in text.split("\n"):
        st = line.strip()
        if not st:
            flush()
            continue
        if st.startswith("<"):
            flush()
            out.append(st)
            continue
        if st.startswith("- "):
            if buf:
                out.append("<p>" + inline(" ".join(buf)) + "</p>")
                buf = []
            lst.append(st[2:])
            continue
        if st.startswith("> "):
            flush()
            out.append('<div class="note">' + inline(st[2:]) + "</div>")
            continue
        if st.startswith("!! "):
            flush()
            out.append('<div class="concl">' + inline(st[3:]) + "</div>")
            continue
        if st.startswith("## "):
            flush()
            out.append('<h4 class="step">' + inline(st[3:]) + "</h4>")
            continue
        if lst:
            flush()
        buf.append(st)
    flush()
    return "\n".join(out)


def plain_len(s):
    s = re.sub(r"\\[a-zA-Z]+", "x", s)
    s = re.sub(r"[{}$^_\\]", "", s)
    return len(s)


def options_html(opts, ans):
    letters = "ABCD"
    L = max(plain_len(o) for o in opts)
    cls = "o4" if L <= 14 else ("o2" if L <= 38 else "o1")
    items = []
    for i, o in enumerate(opts):
        items.append(f'<div class="opt"><span class="ol">{letters[i]}.</span> {inline(o)}</div>')
    return f'<div class="opts {cls}">' + "".join(items) + "</div>"


def parse_part(path):
    raw = path.read_text(encoding="utf-8")
    meta = {}
    m = re.search(r"^@title:(.*)$", raw, re.M)
    meta["title"] = m.group(1).strip() if m else path.stem
    m = re.search(r"^@intro:(.*?)(?=^#Q|\Z)", raw, re.M | re.S)
    meta["intro"] = m.group(1).strip() if m else ""
    qs = []
    for block in re.split(r"^#Q\s+", raw, flags=re.M)[1:]:
        num, rest = block.split("\n", 1)
        q = {"num": num.strip()}
        fields = re.split(r"^(TAGS|Q|FIG|OPT|ANS|DH|LG|NOTE):\s*", rest, flags=re.M)
        for k, v in zip(fields[1::2], fields[2::2]):
            q[k] = v.strip()
        qs.append(q)
    return meta, qs


def question_html(pi, q):
    num = q["num"]
    tags = [t.strip() for t in q.get("TAGS", "").split(",") if t.strip()]
    badges = "".join(f'<span class="tag {TAGS[t][1]}">{TAGS[t][0]}</span>' for t in tags if t in TAGS)
    fig = q.get("FIG", "")
    fig_html = f'<div class="qfig">{render_blocks(fig)}</div>' if fig else ""
    opts = [o.strip() for o in q.get("OPT", "").split("||")]
    ans = q.get("ANS", "").strip()
    qtext = paragraphs(q.get("Q", ""))
    figpos = "side" if fig and "[[graph" in fig and "wide" not in q.get("NOTE", "") else "below"
    if fig and "[[bbt" in fig:
        figpos = "below"
    if figpos == "side":
        body = f'<div class="qrow"><div class="qtext">{qtext}</div>{fig_html}</div>'
    else:
        body = f'<div class="qtext">{qtext}</div>{fig_html}'
    o = options_html(opts, ans) if len(opts) == 4 and opts[0] else ""
    dh = paragraphs(q.get("DH", ""))
    lg = paragraphs(q.get("LG", ""))
    return f'''
<section class="q" id="p{pi}q{num}">
  <div class="qhead"><span class="qno">Câu {num}</span>{badges}</div>
  {body}
  {o}
  <div class="sol">
    <div class="dh"><div class="lbl"><svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 8.5 13 13l-4.5 2.5L11 11z" fill="currentColor"/></svg>Định hướng</div>{dh}</div>
    <div class="lg"><div class="lbl"><svg viewBox="0 0 24 24" class="ic"><path d="M4 20h4l10-10-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 7l4 4" stroke="currentColor" stroke-width="2"/></svg>Lời giải chi tiết</div>{lg}
      <div class="ans">Chọn <b>{ans}</b></div>
    </div>
  </div>
</section>'''


# ---------------------------------------------------------------- assets

def font_face(family, pkg, weight, style="normal", subsets=("vietnamese", "latin", "latin-ext")):
    css = []
    for sub in subsets:
        fn = NM / "@fontsource" / pkg / "files" / f"{pkg}-{sub}-{weight}-{style}.woff2"
        if not fn.exists():
            continue
        b64 = base64.b64encode(fn.read_bytes()).decode()
        css.append(f"@font-face{{font-family:'{family}';font-style:{style};font-weight:{weight};font-display:block;src:url(data:font/woff2;base64,{b64}) format('woff2');}}")
    return "\n".join(css)


def fonts_css():
    css = []
    for w in (400, 600, 700):
        css.append(font_face("Noto Serif", "noto-serif", w))
    css.append(font_face("Noto Serif", "noto-serif", 400, "italic"))
    css.append(font_face("Noto Serif", "noto-serif", 700, "italic"))
    for w in (400, 500, 600, 700, 800):
        css.append(font_face("Be Vietnam Pro", "be-vietnam-pro", w))
    for w in (600, 700, 800, 900):
        css.append(font_face("Montserrat", "montserrat", w))
    return "\n".join(css)


def katex_css():
    css = (NM / "katex/dist/katex.min.css").read_text()
    fdir = NM / "katex/dist/fonts"

    def rep(m):
        name = m.group(1)
        f = fdir / (name + ".woff2")
        b64 = base64.b64encode(f.read_bytes()).decode()
        return f"url(data:font/woff2;base64,{b64}) format(\"woff2\")"

    css = re.sub(r"url\(fonts/([^)]+?)\.woff2\) format\(\"woff2\"\)", rep, css)
    css = re.sub(r",url\(fonts/[^)]+?\.(woff|ttf)\) format\(\"(woff|truetype)\"\)", "", css)
    return css


def logo_svg(size=120, uid="lg"):
    return f'''<svg class="logo" width="{size}" height="{size}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="{uid}g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1f4d"/><stop offset="1" stop-color="#1864ab"/></linearGradient>
 <linearGradient id="{uid}g2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f7c948"/><stop offset="1" stop-color="#e8590c"/></linearGradient>
 <path id="{uid}arc" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"/>
</defs>
<circle cx="100" cy="100" r="97" fill="url(#{uid}g1)"/>
<circle cx="100" cy="100" r="90" fill="none" stroke="url(#{uid}g2)" stroke-width="3"/>
<circle cx="100" cy="100" r="64" fill="#ffffff" fill-opacity="0.06" stroke="#f7c948" stroke-opacity=".55" stroke-width="1.2"/>
<text font-family="Montserrat" font-weight="800" font-size="15.5" letter-spacing="3.2" fill="#f7c948"><textPath href="#{uid}arc" startOffset="50%" text-anchor="middle">NGUYỄN HỮU NHÂN • TOÁN THPT •</textPath></text>
<line x1="52" y1="132" x2="150" y2="132" stroke="#9fb3d9" stroke-width="1.2"/>
<line x1="60" y1="140" x2="60" y2="58" stroke="#9fb3d9" stroke-width="1.2"/>
<path d="M58,128 C72,40 92,42 100,92 C108,142 128,144 144,60" fill="none" stroke="url(#{uid}g2)" stroke-width="6" stroke-linecap="round"/>
<circle cx="78" cy="66" r="5.5" fill="#f7c948"/><circle cx="122" cy="118" r="5.5" fill="#f7c948"/>
<text x="100" y="108" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="34" fill="#ffffff" letter-spacing="1">NHN</text>
<text x="100" y="164" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="11" letter-spacing="2.5" fill="#cfe0ff">f(u(x))</text>
</svg>'''


# ---------------------------------------------------------------- page assembly

CSS = r"""
@page { size: A4; margin: 17mm 15mm 16mm 15mm; }
:root{ --navy:#0b1f4d; --blue:#1864ab; --sky:#e7f0ff; --gold:#f2b705; --orange:#e8590c; --ink:#1b2333; --muted:#5b6478; --green:#2b8a3e; --rose:#c2255c;}
*{box-sizing:border-box}
html{ -webkit-print-color-adjust:exact; print-color-adjust:exact;}
body{ margin:0; font-family:'Noto Serif', serif; font-size:10.6pt; line-height:1.5; color:var(--ink);}
.katex{ font-size:1.06em; }
p{ margin:.25em 0; }
b{ font-weight:700; }
h1,h2,h3,h4,.qno,.tag,.lbl,.ans{ font-family:'Be Vietnam Pro', sans-serif; }
.pagebreak{ break-before:page; }

/* ---- part header ---- */
.parthead{ break-before:page; margin:0 0 10px; border-radius:14px; overflow:hidden; background:linear-gradient(120deg,#0b1f4d 0%,#1864ab 70%,#1c7ed6 100%); color:#fff; padding:16px 20px 14px; position:relative;}
.parthead .kicker{ font-family:'Montserrat'; font-weight:700; letter-spacing:3px; font-size:8.5pt; color:#f7c948;}
.parthead h2{ color:#fff !important; border:none !important; padding:0 !important; margin:2px 0 2px; font-size:19pt; font-weight:800; letter-spacing:.3px;}
.parthead .sub{ font-size:9.5pt; color:#cfe0ff; font-family:'Be Vietnam Pro';}
.parthead .num{ position:absolute; right:18px; top:6px; font-family:'Montserrat'; font-weight:900; font-size:52pt; color:rgba(255,255,255,.13);}
.partintro{ background:#fff8e1; border-left:4px solid var(--gold); border-radius:8px; padding:7px 12px; margin:0 0 10px; font-size:10pt;}

/* ---- question ---- */
.q{ border:1px solid #d6e0f5; border-radius:12px; padding:9px 13px 10px; margin:0 0 11px; background:#fff; }
.qhead{ display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px; break-after:avoid;}
.qno{ background:linear-gradient(90deg,#0b1f4d,#1864ab); color:#fff; font-weight:800; font-size:9.5pt; padding:2px 11px; border-radius:20px; letter-spacing:.3px;}
.tag{ font-size:7.6pt; font-weight:700; padding:1.5px 8px; border-radius:20px; border:1px solid; letter-spacing:.2px;}
.t-sdv{ color:#c2255c; border-color:#f3a6c1; background:#fff0f6;}
.t-ep{ color:#5f3dc4; border-color:#c5b6f6; background:#f3f0ff;}
.t-tg{ color:#087f5b; border-color:#96e0c4; background:#e6fcf5;}
.t-dh{ color:#1864ab; border-color:#a5c8f0; background:#e7f5ff;}
.t-bt{ color:#5c940d; border-color:#c0e090; background:#f4fce3;}
.t-abs{ color:#d9480f; border-color:#ffc9a8; background:#fff4e6;}
.t-ts{ color:#862e9c; border-color:#e3b3ef; background:#f8f0fc;}
.t-gt{ color:#a61e4d; border-color:#f5b5c9; background:#fff0f6;}
.t-db{ color:#0b7285; border-color:#99e0ea; background:#e3fafc;}
.qrow{ display:flex; gap:12px; align-items:flex-start;}
.qrow .qtext{ flex:1; }
.qfig{ text-align:center; margin:4px 0; break-inside:avoid;}
.qrow .qfig{ flex:0 0 auto; margin:0; }
.gwrap{ display:inline-block; }
.sdvwrap{ text-align:center; margin:5px 0; break-inside:avoid;}
svg.sdv text.lv{ font-family:'Noto Serif'; font-style:italic; font-size:10.5px; fill:#d9480f;}
svg.sdv text.uv{ font-family:'Noto Serif'; font-size:10.5px; fill:#0b1f4d;}
svg.sdv text.xl{ font-family:'Noto Serif'; font-size:9.5px; fill:#5b6478;}
svg.sdv text.tt{ font-family:'Be Vietnam Pro'; font-weight:700; font-size:9.5px; fill:#c2255c;}
.row2{ display:flex; gap:10px; justify-content:center; align-items:center; flex-wrap:wrap;}
svg.graph text.ax{ font-family:'Noto Serif'; font-style:italic; font-size:12px; fill:#1f2a44;}
svg.graph text.tk{ font-family:'Noto Serif'; font-size:10.5px; fill:#1f2a44;}
svg.graph text.lb{ font-family:'Noto Serif'; font-style:italic; font-size:11px;}
.opts{ display:grid; gap:2px 10px; margin:5px 0 4px; break-inside:avoid;}
.opts.o4{ grid-template-columns:repeat(4,1fr);} .opts.o2{ grid-template-columns:repeat(2,1fr);} .opts.o1{ grid-template-columns:1fr;}
.ol{ font-family:'Be Vietnam Pro'; font-weight:800; color:var(--blue);}

/* ---- solution ---- */
.sol{ margin-top:6px; }
.lbl{ display:inline-flex; align-items:center; gap:5px; font-weight:800; font-size:8.8pt; letter-spacing:.4px; text-transform:uppercase; margin-bottom:2px;}
.ic{ width:13px; height:13px;}
.dh{ background:linear-gradient(90deg,#fff9db,#fffdf3); border:1px dashed #f0c419; border-radius:9px; padding:6px 11px; margin-bottom:6px;}
.dh .lbl{ color:#b07800;}
.lg{ background:#f6f9ff; border-left:4px solid var(--blue); border-radius:0 9px 9px 0; padding:6px 11px 7px;}
.lg .lbl{ color:var(--blue);}
.lg ul,.dh ul{ margin:.2em 0 .2em 1.2em; padding:0;}
.lg li,.dh li{ margin:.12em 0;}
h4.step{ font-family:'Be Vietnam Pro'; font-size:9.6pt; font-weight:700; color:#0b1f4d; margin:.45em 0 .15em; break-after:avoid;}
h4.step::before{ content:"▸ "; color:var(--orange);}
.note{ background:#e6fcf5; border-left:3px solid #12b886; padding:4px 9px; border-radius:0 6px 6px 0; margin:.35em 0; font-size:10pt;}
.concl{ background:#fff0f6; border-left:3px solid #e64980; padding:4px 9px; border-radius:0 6px 6px 0; margin:.35em 0; font-size:10pt;}
.ans{ display:inline-block; margin-top:5px; background:linear-gradient(90deg,#2b8a3e,#40c057); color:#fff; font-weight:700; padding:2px 13px; border-radius:20px; font-size:9.5pt;}
.hl{ background:linear-gradient(transparent 55%,#ffe066 55%); }

/* ---- BBT ---- */
.bbt{ display:flex; justify-content:center; margin:6px 0; break-inside:avoid;}
.bbt table{ border-collapse:collapse; min-width:62%; font-size:10pt;}
.bbt th{ border-right:1.4px solid #1f2a44; padding:2px 10px; font-weight:normal; text-align:center; white-space:nowrap; width:1%;}
.bbt td{ padding:0 22px; }
.bbt tr + tr th, .bbt tr + tr td{ border-top:1.2px solid #1f2a44; }
.bbt table{ border-top:1.4px solid #1f2a44; border-bottom:1.4px solid #1f2a44;}
.cellwrap{ position:relative; }
.cellwrap.x, .cellwrap.s{ height:24px;}
.cellwrap.v{ height:74px;}
.node{ position:absolute; top:50%; transform:translate(-50%,-50%); white-space:nowrap; }
.node.val{ background:#fff; padding:0 1px; }
.dbar{ position:absolute; top:-1px; bottom:-1px; width:4px; transform:translateX(-50%); border-left:1.2px solid #1f2a44; border-right:1.2px solid #1f2a44;}
svg.arrows{ position:absolute; inset:0; width:100%; height:100%; overflow:visible;}
svg.arrows line{ stroke:#1864ab; stroke-width:1.3; vector-effect:non-scaling-stroke;}
.ah{ position:absolute; width:0; height:0; }

/* ---- theory ---- */
.theory h2{ font-family:'Be Vietnam Pro'; color:var(--navy); font-size:15pt; margin:10px 0 6px; padding-bottom:3px; border-bottom:2.5px solid var(--gold);}
.theory h3{ font-family:'Be Vietnam Pro'; color:var(--blue); font-size:12pt; margin:10px 0 4px;}
.mcard{ border-radius:12px; padding:9px 13px; margin:8px 0 10px; border:1px solid; break-inside:avoid;}
.mcard .mt{ font-family:'Be Vietnam Pro'; font-weight:800; font-size:11.5pt; margin-bottom:3px;}
.mcard.sdv{ background:#fff5f9; border-color:#f3a6c1;} .mcard.sdv .mt{ color:#c2255c;}
.mcard.ep{ background:#f7f5ff; border-color:#c5b6f6;} .mcard.ep .mt{ color:#5f3dc4;}
.mcard.tg{ background:#f0fdf8; border-color:#96e0c4;} .mcard.tg .mt{ color:#087f5b;}
.mcard.base{ background:#f3f8ff; border-color:#a5c8f0;} .mcard.base .mt{ color:#1864ab;}
.toc{ columns:2; column-gap:22px; font-family:'Be Vietnam Pro'; font-size:10pt;}
.toc .it{ display:flex; gap:6px; padding:3px 0; border-bottom:1px dotted #b8c4dc; break-inside:avoid;}
.toc .it span.t{ flex:1; } .toc .it span.pg{ font-weight:700; color:var(--blue);}
.keytab{ border-collapse:collapse; width:100%; font-family:'Be Vietnam Pro'; font-size:9pt; margin:6px 0 0; break-inside:avoid;}
.keytab td{ border:1px solid #c9d5ee; text-align:center; padding:2px 0;}
.keytab td.h{ background:#e7f0ff; font-weight:700; color:var(--navy);}
.keytab td.a{ font-weight:800; color:var(--green);}
.keybox{ margin:6px 0 0; }
.keybox .keytab{ break-inside:avoid; }
.keybox .kt{ break-after:avoid; }
.keybox .kt{ font-family:'Be Vietnam Pro'; font-weight:800; color:var(--navy); font-size:10pt;}
"""

ARROW_JS = r"""
// đầu mũi tên cho bảng biến thiên (tính theo pixel thực)
document.querySelectorAll('.cellwrap.v').forEach(w=>{
  const svg=w.querySelector('svg.arrows'); if(!svg) return;
  const W=w.clientWidth, H=w.clientHeight;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const lines=[...svg.querySelectorAll('line')];
  lines.forEach(l=>{
    const x1=+l.getAttribute('x1')*W/100, y1=+l.getAttribute('y1')*H/100, x2=+l.getAttribute('x2')*W/100, y2=+l.getAttribute('y2')*H/100;
    l.setAttribute('x1',x1);l.setAttribute('y1',y1);l.setAttribute('x2',x2);l.setAttribute('y2',y2);
    const a=Math.atan2(y2-y1,x2-x1), L=7, s=0.42;
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d',`M${x2},${y2} L${x2-L*Math.cos(a-s)},${y2-L*Math.sin(a-s)} L${x2-L*Math.cos(a+s)},${y2-L*Math.sin(a+s)} Z`);
    p.setAttribute('fill','#1864ab'); svg.appendChild(p);
  });
  svg.setAttribute('preserveAspectRatio','none');
});
"""


def cover_html():
    return f'''<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><style>{fonts_css()}
@page{{size:A4;margin:0}} html,body{{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.cv{{width:210mm;height:297mm;position:relative;overflow:hidden;background:radial-gradient(ellipse at 80% 10%,#1c4fa0 0%,#0b1f4d 45%,#06122e 100%);color:#fff;font-family:'Be Vietnam Pro'}}
.grid{{position:absolute;inset:0;opacity:.13}}
.top{{position:absolute;top:22mm;left:20mm;right:20mm;display:flex;justify-content:space-between;align-items:center;font-family:Montserrat;font-weight:700;letter-spacing:3px;font-size:9pt;color:#9fb8e6}}
.top .pill{{border:1px solid #f7c948;color:#f7c948;border-radius:30px;padding:4px 12px}}
.logo-wrap{{position:absolute;top:44mm;left:0;right:0;text-align:center}}
.t1{{position:absolute;top:112mm;left:18mm;right:18mm;text-align:center}}
.t1 .k{{font-family:Montserrat;font-weight:800;letter-spacing:7px;font-size:13pt;color:#f7c948}}
.t1 h1{{font-family:Montserrat;font-weight:900;font-size:39pt;line-height:1.08;margin:8px 0 6px;letter-spacing:.5px;color:#ffffff}}
.t1 h1 .g{{color:#f7c948}}
.t1 .s{{font-size:12.5pt;color:#cfe0ff;margin-top:4px}}
.chips{{position:absolute;top:178mm;left:0;right:0;display:flex;justify-content:center;gap:9px;flex-wrap:wrap}}
.chip{{border-radius:30px;padding:6px 15px;font-weight:700;font-size:10.5pt;border:1.4px solid}}
.c1{{border-color:#ff8cc6;color:#ffc2e2}} .c2{{border-color:#b197fc;color:#d0bfff}} .c3{{border-color:#63e6be;color:#b2f2d8}} .c4{{border-color:#74c0fc;color:#c5e3ff}}
.feat{{position:absolute;top:198mm;left:30mm;right:30mm;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center}}
.feat div{{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:9px 6px;font-size:9.5pt;color:#dbe7ff}}
.feat b{{display:block;font-family:Montserrat;font-size:17pt;color:#f7c948}}
.auth{{position:absolute;bottom:26mm;left:0;right:0;text-align:center}}
.auth .l{{font-family:Montserrat;letter-spacing:6px;font-size:9pt;color:#9fb8e6;font-weight:700}}
.auth .n{{font-family:Montserrat;font-weight:900;font-size:25pt;letter-spacing:2px;margin-top:3px;color:#f7c948;line-height:1.35;padding-top:4px}}
.auth .y{{font-size:9.5pt;color:#9fb8e6;margin-top:2px}}
.band{{position:absolute;bottom:0;left:0;right:0;height:9mm;background:linear-gradient(90deg,#f7c948,#e8590c,#c2255c)}}
</style></head><body><div class="cv">
<svg class="grid" width="100%" height="100%" viewBox="0 0 210 297" preserveAspectRatio="none">
{''.join(f'<line x1="{i}" y1="0" x2="{i}" y2="297" stroke="#9fc3ff" stroke-width=".15"/>' for i in range(0,211,7))}
{''.join(f'<line x1="0" y1="{i}" x2="210" y2="{i}" stroke="#9fc3ff" stroke-width=".15"/>' for i in range(0,298,7))}
<path d="M-5,250 C30,120 60,120 95,200 C130,280 160,270 215,110" stroke="#f7c948" stroke-width=".9" fill="none"/>
<path d="M-5,90 C40,40 70,180 120,120 C160,70 180,40 215,60" stroke="#74c0fc" stroke-width=".7" fill="none"/>
</svg>
<div class="top"><span>CHUYÊN ĐỀ TOÁN 12 · VẬN DỤNG CAO</span><span class="pill">BẢN CÓ LỜI GIẢI</span></div>
<div class="logo-wrap">{logo_svg(225, "cv")}</div>
<div class="t1"><div class="k">TOÀN TẬP</div><h1>BÀI TOÁN<br><span class="g">HÀM HỢP – HÀM ẨN</span></h1>
<div class="s">Vận dụng cao · Phân loại khảo sát hàm số lớp 12 THPT</div></div>
<div class="chips"><span class="chip c1">Sơ đồ V</span><span class="chip c2">Ép lõi</span><span class="chip c3">Tương giao</span><span class="chip c4">Định hướng lời giải</span></div>
<div class="feat"><div><b>{{NP}}</b>phần bài tập</div><div><b>{{NQ}}</b>câu hỏi trắc nghiệm</div><div><b>100%</b>có lời giải chi tiết</div></div>
<div class="auth"><div class="l">BIÊN SOẠN</div><div class="n">NGUYỄN HỮU NHÂN</div><div class="y">Phiên bản 2026</div></div>
<div class="band"></div></div></body></html>'''


def theory_html():
    p = SRC / "00_lythuyet.txt"
    return paragraphs(p.read_text(encoding="utf-8")) if p.exists() else ""


def body_html(parts, toc_pages=None):
    pieces = []
    nq = 0
    # lời nói đầu + mục lục
    pre = (SRC / "00_loinoidau.txt")
    pieces.append('<div class="theory">')
    if pre.exists():
        pieces.append(paragraphs(pre.read_text(encoding="utf-8")))
    pieces.append('<h2>Mục lục</h2><div class="toc">')
    entries = [("Các phương pháp giải: Sơ đồ V – Ép lõi – Tương giao", "theory")]
    for i, (meta, qs) in enumerate(parts, 1):
        entries.append((f"Phần {i}. {meta['title']}", f"part{i}"))
    for t, key in entries:
        pg = (toc_pages or {}).get(key, "")
        pieces.append(f'<div class="it"><span class="t">{esc(t)}</span><span class="pg">{pg}</span></div>')
    pieces.append("</div></div>")
    pieces.append('<div class="theory pagebreak" id="theory"><span class="mk">@@MARK:theory@@</span>' + theory_html() + "</div>")
    for i, (meta, qs) in enumerate(parts, 1):
        nq += len(qs)
        pieces.append(f'''<div class="parthead"><span class="mk">@@MARK:part{i}@@</span><div class="kicker">VẬN DỤNG CAO · HÀM HỢP – HÀM ẨN</div>
<h2>Phần {i}</h2><div class="sub">{esc(meta["title"])} · {len(qs)} câu</div><div class="num">{i:02d}</div></div>''')
        if meta.get("intro"):
            pieces.append('<div class="partintro">' + paragraphs(meta["intro"]) + "</div>")
        for q in qs:
            pieces.append(question_html(i, q))
        # bảng đáp án
        cells = [(q["num"], q.get("ANS", "")) for q in qs]
        rows = []
        for k in range(0, len(cells), 10):
            ch = cells[k:k + 10]
            rows.append("<tr>" + "".join(f'<td class="h">{c[0]}</td>' for c in ch) + "</tr>")
            rows.append("<tr>" + "".join(f'<td class="a">{c[1]}</td>' for c in ch) + "</tr>")
        pieces.append(f'<div class="keybox"><div class="kt">Bảng đáp án – Phần {i}</div><table class="keytab">{"".join(rows)}</table></div>')
    return "\n".join(pieces), nq


def page_html(content):
    return f'''<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>{TITLE} – {AUTHOR}</title>
<style>{fonts_css()}
{katex_css()}
{CSS}
.mk{{position:absolute;font-size:1px;color:#fff;opacity:.01}}
</style></head><body>
{content}
</body></html>'''


def render_math_and_pdf(html_path, pdf_path, header=True):
    js = (ROOT / "render.js")
    subprocess.run(["node", str(js), str(html_path), str(pdf_path), "1" if header else "0"], check=True, cwd=ROOT)


def main():
    DIST.mkdir(exist_ok=True)
    only = sys.argv[1:] if len(sys.argv) > 1 else None
    files = sorted(SRC.glob("p[0-9][0-9].txt"))
    if only:
        files = [f for f in files if f.stem in only]
    parts = [parse_part(f) for f in files]
    content, nq = body_html(parts)
    hp = DIST / "body.html"
    hp.write_text(page_html(content), encoding="utf-8")
    render_math_and_pdf(hp, DIST / "body.pdf")
    # tìm trang cho mục lục
    from pypdf import PdfReader
    rd = PdfReader(str(DIST / "body.pdf"))
    toc = {}
    for pno, page in enumerate(rd.pages, 1):
        txt = page.extract_text() or ""
        for mk in re.findall(r"@@MARK:(\w+)@@", txt):
            toc.setdefault(mk, pno)  # số trang in ở chân trang
    content, nq = body_html(parts, toc)
    hp.write_text(page_html(content), encoding="utf-8")
    render_math_and_pdf(hp, DIST / "body.pdf")
    cv = DIST / "cover.html"
    cv.write_text(cover_html().replace("{NQ}", str(nq)).replace("{NP}", str(len(parts))), encoding="utf-8")
    render_math_and_pdf(cv, DIST / "cover.pdf", header=False)
    from pypdf import PdfWriter
    w = PdfWriter()
    for f in ("cover.pdf", "body.pdf"):
        w.append(str(DIST / f))
    w.add_metadata({"/Title": TITLE, "/Author": AUTHOR, "/Subject": "Hàm hợp – Hàm ẩn, có định hướng và lời giải chi tiết"})
    out = DIST / "Ham-hop-ham-an_Nguyen-Huu-Nhan.pdf"
    with open(out, "wb") as fh:
        w.write(fh)
    print("OK", out, "câu hỏi:", nq, "trang:", len(PdfReader(str(out)).pages))


if __name__ == "__main__":
    main()
