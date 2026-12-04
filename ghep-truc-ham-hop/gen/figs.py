#!/usr/bin/env python3
"""Sinh toàn bộ hình cho tài liệu. Chạy: python3 gen/figs.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lib import bbt, graph, sodoV, pchip

INF, NINF = r'$+\infty$', r'$-\infty$'
P = lambda s: '$' + s + '$'


def BBT(name, xs, nodes, between, fv, fh, flab="$f(x)$", dlab="$f'(x)$", W=12.5, **kw):
    opts = kw.pop('opts', {})
    opts.setdefault('H', 1.9)
    rows = [('x', '$x$', xs)]
    if nodes is not None:
        rows.append(('sign', dlab, nodes, between))
    rows.append(('var', flab, fv, fh, opts))
    bbt(name, rows, W=W, lw=kw.pop('lw', 1.7), **kw)


def GT(name, xs, uv, uh, fv, fh, ulab='$u$', flab='$f(u)$', lines=(), circ=(), W=15.5,
       uH=1.7, fH=2.3, more=(), uopts=None, fopts=None, sign=None, **kw):
    rows = [('x', '$x$', xs)]
    if sign:
        rows.append(('sign', sign[0], sign[1], sign[2]))
    uo = dict(H=uH, color='nhnteal')
    uo.update(uopts or {})
    fo = dict(H=fH, lines=list(lines), circ=list(circ))
    fo.update(fopts or {})
    rows.append(('var', ulab, uv, uh, uo))
    rows.append(('var', flab, fv, fh, fo))
    rows.extend(more)
    bbt(name, rows, W=W, lw=kw.pop('lw', 2.1), **kw)


exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'figs_body.py'), encoding='utf-8').read())
print('OK')
