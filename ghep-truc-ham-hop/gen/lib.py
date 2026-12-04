"""Bộ sinh hình TikZ cho tài liệu Ghép trục – Hàm hợp (Biên soạn: Nguyễn Hữu Nhân).

Ba loại hình:
  * bbt(...)   : bảng biến thiên / bảng ghép trục nhiều tầng
  * graph(...) : đồ thị hàm số trên hệ trục Oxy
  * sodoV(...) : sơ đồ chữ V (phân rã vỏ -> lõi -> đếm nghiệm)
"""
import os
import numpy as np

GSCALE = 1.22
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fig')


def _save(name, body):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name + '.tex'), 'w', encoding='utf-8') as fh:
        fh.write(body)


def f2(v):
    return ('%.3f' % v).rstrip('0').rstrip('.') if abs(v) > 1e-9 else '0'


# ----------------------------------------------------------------------------
# BẢNG BIẾN THIÊN / GHÉP TRỤC
# ----------------------------------------------------------------------------
def bbt(name, rows, W=15.0, lw=2.3, pad=0.6, xpos=None, vlines=(), scale=1.0,
        vline_rows=None):
    """rows: danh sách tầng.
    ('x', label, vals)                          -- tầng biến
    ('sign', label, nodes, between)             -- tầng xét dấu
    ('var', label, vals, h, opts)               -- tầng biến thiên (mũi tên)
        vals[i] = None  -> không đặt nhãn tại mốc i (mũi tên đi thẳng qua)
        opts: H (chiều cao), lines=[(mức, nhãn)], circ=[chỉ số khoanh], dots=True,
              color='gtblue', dash=[(i,j)] mũi tên nét đứt, open=[i] (đầu mút mở)
    """
    N = len(rows[0][2])
    if xpos is None:
        x0, x1 = lw + pad, W - pad
        xpos = [x0 + (x1 - x0) * i / (N - 1) for i in range(N)]
    else:  # xpos cho theo tỉ lệ 0..1
        x0, x1 = lw + pad, W - pad
        xpos = [x0 + (x1 - x0) * t for t in xpos]
    heights = []
    for r in rows:
        if r[0] == 'x':
            heights.append(0.8)
        elif r[0] == 'sign':
            heights.append(0.7)
        else:
            heights.append(r[4].get('H', 2.0) if len(r) > 4 else 2.0)
    total = sum(heights)
    out = [r'\begin{tikzpicture}[scale=%s, every node/.style={transform shape}]' % f2(scale)]
    out.append(r'\fill[gthead] (0,0) rectangle (%s,%s);' % (f2(W), f2(-heights[0])))
    out.append(r'\fill[gtlab] (0,%s) rectangle (%s,%s);' % (f2(-heights[0]), f2(lw), f2(-total)))
    out.append(r'\draw[gtframe] (0,0) rectangle (%s,%s);' % (f2(W), f2(-total)))
    out.append(r'\draw[gtframe] (%s,0) -- (%s,%s);' % (f2(lw), f2(lw), f2(-total)))
    ytop = 0.0
    var_extent = []
    for k, r in enumerate(rows):
        H = heights[k]
        ybot = ytop - H
        if k > 0:
            out.append(r'\draw[gtframe] (0,%s) -- (%s,%s);' % (f2(ytop), f2(W), f2(ytop)))
        out.append(r'\node[gtrowlab] at (%s,%s) {%s};' % (f2(lw / 2), f2((ytop + ybot) / 2), r[1]))
        kind = r[0]
        if kind == 'x':
            for i, v in enumerate(r[2]):
                if v:
                    out.append(r'\node[gtx] at (%s,%s) {%s};' % (f2(xpos[i]), f2((ytop + ybot) / 2), v))
        elif kind == 'sign':
            nodes, between = r[2], r[3]
            ym = (ytop + ybot) / 2
            for i, v in enumerate(nodes):
                if v == '||':
                    out.append(r'\draw[gtframe, double, double distance=1.2pt] (%s,%s) -- (%s,%s);' % (
                        f2(xpos[i]), f2(ytop), f2(xpos[i]), f2(ybot)))
                elif v:
                    out.append(r'\node[gtsign] at (%s,%s) {%s};' % (f2(xpos[i]), f2(ym), v))
            for i, v in enumerate(between):
                if v:
                    out.append(r'\node[gtsign] at (%s,%s) {$%s$};' % (
                        f2((xpos[i] + xpos[i + 1]) / 2), f2(ym), v))
        else:  # var
            vals, h = r[2], r[3]
            opts = r[4] if len(r) > 4 else {}
            color = opts.get('color', 'gtblue')
            m = opts.get('m', 0.33)
            hv = [x for x in h if x is not None]
            lines = opts.get('lines', [])
            levels = hv + [L[0] for L in lines]
            hmin, hmax = min(levels), max(levels)
            if hmax - hmin < 1e-9:
                hmax = hmin + 1

            def Y(val):
                return ybot + m + (val - hmin) / (hmax - hmin) * (H - 2 * m)
            pts = []
            for i, v in enumerate(vals):
                if h[i] is None:
                    continue
                pts.append((i, xpos[i], Y(h[i]), v))
            circ = set(opts.get('circ', []))
            for (i, x, y, v) in pts:
                nm = 'r%dn%d' % (k, i)
                st = 'gtval'
                if i in circ:
                    st += ', gtcirc'
                txt = v if v else ''
                if not v:
                    st += ', inner sep=0pt, minimum size=0pt'
                out.append(r'\node[%s] (%s) at (%s,%s) {%s};' % (st, nm, f2(x), f2(y), txt))
            dash = set(tuple(d) for d in opts.get('dash', []))
            for a, b in zip(pts, pts[1:]):
                st = 'gtarrow, draw=%s' % color
                if (a[0], b[0]) in dash:
                    st += ', dashed'
                if abs(a[2] - b[2]) < 1e-6 and not a[3] and not b[3]:
                    pass
                out.append(r'\draw[%s] (r%dn%d) -- (r%dn%d);' % (st, k, a[0], k, b[0]))
            for (lev, lab) in lines:
                yl = Y(lev)
                out.append(r'\draw[gtline] (%s,%s) -- (%s,%s);' % (f2(lw + 0.15), f2(yl), f2(W + 0.05), f2(yl)))
                if lab:
                    out.append(r'\node[gtlinelab, right] at (%s,%s) {%s};' % (f2(W + 0.05), f2(yl), lab))
                if opts.get('dots', True):
                    seen = set()
                    for a, b in zip(pts, pts[1:]):
                        ya, yb = a[2], b[2]
                        for (pp, yy) in ((a, ya), (b, yb)):
                            if abs(yy - yl) < 1e-6 and pp[0] not in seen and pp[0] not in opts.get('open', []):
                                seen.add(pp[0])
                                out.append(r'\fill[gtdot] (%s,%s) circle (1.9pt);' % (f2(pp[1]), f2(yy)))
                        if (ya - yl) * (yb - yl) < -1e-12:
                            t = (yl - ya) / (yb - ya)
                            xx = a[1] + t * (b[1] - a[1])
                            out.append(r'\fill[gtdot] (%s,%s) circle (1.9pt);' % (f2(xx), f2(yl)))
            var_extent.append((ytop, ybot))
        ytop = ybot
    # vạch dọc gióng
    if vlines:
        rr = vline_rows if vline_rows is not None else range(1, len(rows))
        ys = [0.0]
        y = 0.0
        for hh in heights:
            y -= hh
            ys.append(y)
        top = ys[min(rr)]
        bot = ys[max(rr) + 1]
        for i in vlines:
            out.append(r'\draw[gtguide] (%s,%s) -- (%s,%s);' % (f2(xpos[i]), f2(top), f2(xpos[i]), f2(bot)))
    out.append(r'\end{tikzpicture}')
    _save(name, '\n'.join(out) + '\n')


# ----------------------------------------------------------------------------
# ĐỒ THỊ
# ----------------------------------------------------------------------------
def pchip(xs, ys):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(np.array(xs, float), np.array(ys, float))


def graph(name, f, xr, yr, dom=None, ux=1.0, uy=1.0, xt=(), yt=(), guides=(),
          hlines=(), pts=(), label=None, labpos=None, color='gcurve', extra='',
          samples=400, curves=(), clip=True, xlab='x', ylab='y', Olab=True,
          xtpos='below', ytpos='left', vlines=()):
    """f: hàm python (vector hoá) ; xr, yr: miền khung (xmin,xmax) (ymin,ymax)
    xt, yt: danh sách (giá trị, nhãn) vạch chia ; guides: (x,y) gióng nét đứt
    hlines: (y, nhãn, màu) ; pts: (x,y,nhãn,vị trí) ; curves: thêm [(f, dom, màu)]"""
    xmin, xmax = xr
    ymin, ymax = yr
    ux, uy = ux * GSCALE, uy * GSCALE
    o = [r'\begin{tikzpicture}[x=%scm,y=%scm]' % (f2(ux), f2(uy))]
    # lưới mờ
    o.append(r'\draw[ggrid] (%s,%s) grid (%s,%s);' % (f2(np.ceil(xmin)), f2(np.ceil(ymin)),
                                                      f2(np.floor(xmax)), f2(np.floor(ymax))))
    o.append(r'\draw[gaxis] (%s,0) -- (%s,0) node[below left=-1pt] {$%s$};' % (f2(xmin), f2(xmax), xlab))
    o.append(r'\draw[gaxis] (0,%s) -- (0,%s) node[below left=-1pt] {$%s$};' % (f2(ymin), f2(ymax), ylab))
    if Olab:
        o.append(r'\node[gtick, below left=-1.5pt] at (0,0) {$O$};')
    for (gx, gy) in guides:
        o.append(r'\draw[gguide] (%s,0) -- (%s,%s) -- (0,%s);' % (f2(gx), f2(gx), f2(gy), f2(gy)))
    for v in vlines:
        o.append(r'\draw[gguide] (%s,%s) -- (%s,%s);' % (f2(v[0]), f2(ymin), f2(v[0]), f2(ymax)))
    for item in xt:
        v, lab = item[0], item[1]
        pos = item[2] if len(item) > 2 else xtpos
        o.append(r'\draw[gaxisthin] (%s,0.06) -- (%s,-0.06);' % (f2(v), f2(v)))
        o.append(r'\node[gtick, %s=1pt] at (%s,0) {%s};' % (pos, f2(v), lab))
    for item in yt:
        v, lab = item[0], item[1]
        pos = item[2] if len(item) > 2 else ytpos
        o.append(r'\draw[gaxisthin] (0.06,%s) -- (-0.06,%s);' % (f2(v), f2(v)))
        o.append(r'\node[gtick, %s=1pt] at (0,%s) {%s};' % (pos, f2(v), lab))
    if clip:
        o.append(r'\begin{scope}\clip (%s,%s) rectangle (%s,%s);' % (f2(xmin), f2(ymin - 0.01), f2(xmax), f2(ymax)))
    allc = [(f, dom or xr, color)] + list(curves)
    for (ff, dd, cc) in allc:
        if ff is None:
            continue
        xs = np.linspace(dd[0], dd[1], samples)
        ys = ff(xs)
        # cắt bớt phần vượt quá khung nhiều để tránh toạ độ lớn
        ys = np.clip(ys, ymin - 3, ymax + 3)
        coords = ' '.join('(%s,%s)' % (f2(a), f2(b)) for a, b in zip(xs, ys))
        o.append(r'\draw[%s] plot coordinates {%s};' % (cc, coords))
    if clip:
        o.append(r'\end{scope}')
    for hl in hlines:
        y, lab = hl[0], hl[1]
        col = hl[2] if len(hl) > 2 else 'gline'
        o.append(r'\draw[%s] (%s,%s) -- (%s,%s) node[right, font=\footnotesize] {%s};' % (
            col, f2(xmin), f2(y), f2(xmax - 0.05), f2(y), lab))
    for p in pts:
        x, y = p[0], p[1]
        lab = p[2] if len(p) > 2 else ''
        pos = p[3] if len(p) > 3 else 'above'
        o.append(r'\fill[gpt] (%s,%s) circle (1.6pt) node[%s, font=\scriptsize] {%s};' % (f2(x), f2(y), pos, lab))
    if label:
        lx, ly = labpos
        o.append(r'\node[glab] at (%s,%s) {%s};' % (f2(lx), f2(ly), label))
    o.append(extra)
    o.append(r'\end{tikzpicture}')
    _save(name, '\n'.join(o) + '\n')


# ----------------------------------------------------------------------------
# SƠ ĐỒ CHỮ V
# ----------------------------------------------------------------------------
def sodoV(name, vo, loi, rows, ketluan, W=15.0, dy=0.78, step=0.62):
    """vo: tiêu đề nhánh trái (tầng vỏ); loi: nội dung đáy chữ V (lõi);
    rows: [(trái, phải)] ; ketluan: dòng kết luận."""
    k = len(rows)
    o = [r'\begin{tikzpicture}[font=\small]']
    cx = W / 2
    L = [(1.9 + step * i, -dy * (i + 1)) for i in range(k)]
    R = [(W - 1.9 - step * i, -dy * (i + 1)) for i in range(k)]
    yb = -dy * (k + 1) - 0.15
    # khung chữ V
    path_l = ' -- '.join('(%s,%s)' % (f2(x), f2(y)) for x, y in [(1.3, 0.05)] + L) + ' -- (%s,%s)' % (f2(cx), f2(yb))
    path_r = '(%s,%s) -- ' % (f2(cx), f2(yb)) + ' -- '.join('(%s,%s)' % (f2(x), f2(y)) for x, y in R[::-1] + [(W - 1.3, 0.05)])
    o.append(r'\draw[vleft] %s;' % path_l)
    o.append(r'\draw[vright] %s;' % path_r)
    o.append(r'\node[vhead, vleftc] at (1.3,0.25) {%s};' % vo)
    o.append(r'\node[vhead, vrightc] at (%s,0.25) {ĐẾM NGHIỆM $x$};' % f2(W - 1.3))
    for i, (a, b) in enumerate(rows):
        o.append(r'\draw[vcount] (%s,%s) -- (%s,%s);' % (f2(L[i][0] + 1.25), f2(L[i][1]), f2(R[i][0] - 1.25), f2(R[i][1])))
        o.append(r'\node[vbox, vleftc] at (%s,%s) {%s};' % (f2(L[i][0]), f2(L[i][1]), a))
        o.append(r'\node[vbox, vrightc] at (%s,%s) {%s};' % (f2(R[i][0]), f2(R[i][1]), b))
    o.append(r'\node[vcore] at (%s,%s) {%s};' % (f2(cx), f2(yb), loi))
    o.append(r'\node[vconc, anchor=north] at (%s,%s) {%s};' % (f2(cx), f2(yb - 0.55), ketluan))
    o.append(r'\end{tikzpicture}')
    _save(name, '\n'.join(o) + '\n')
