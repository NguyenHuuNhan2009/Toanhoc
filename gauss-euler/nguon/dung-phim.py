# Gauss vs Euler · ghép phim từ các cú máy tạo bằng AI (bước 3 → 5 của quy trình).
# Chỉ cần python3 + ffmpeg. Đặt clip AI vào ../canh/ với tên đúng mã cú máy: 1A.mp4, 1B.mp4 … 8B.mp4
# (đuôi .mp4 / .mov / .webm đều được). Cú máy nào chưa có thì lấy tạm đoạn tương ứng của ../ban-dung-tho.mp4.
#
#   python3 dung-phim.py danh-sach            bảng 21 cú máy: mốc, thời lượng cần, đã có clip chưa, nối hay cắt
#   python3 dung-phim.py khung-cuoi 1A        lấy khung CUỐI của đoạn 1A sẽ dùng trong phim → ../canh/khung-cuoi/1A.png
#   python3 dung-phim.py khung-cuoi tat-ca    … cho mọi clip đang có
#   python3 dung-phim.py ghep                 ghép → ../gauss-vs-euler.mp4 (1920×1080, 24 khung/giây, 48,5 s, có lớp toán + âm thanh)
#        --khong-lop-toan   bỏ lớp hiệu ứng toán   · --khong-am-thanh   bỏ tiếng
#        --khong-quay-cham  không tự làm chậm 3 đoạn quay chậm   · --ra <tệp>   đổi tên tệp ra
#   python3 dung-phim.py kiem-tra             tờ kiểm tra mọi chỗ nối: khung cuối cú trước | khung đầu cú sau → ../canh/kiem-tra.jpg
#
# Tinh chỉnh từng clip trong ../canh/cat-canh.json (tùy chọn), ví dụ:
#   { "1A": { "vao": 0.8 }, "4B": { "vao": 0.3, "toc_do": 0.9 }, "5B": { "quay_cham": false }, "7C": { "lat": true } }
#   vao      giây bắt đầu lấy trong clip gốc (bỏ phần đầu hỏng)          (mặc định 0)
#   toc_do   1 = bình thường, < 1 chậm lại; thiếu độ dài thì tự chậm lại cho vừa
#   quay_cham  false nếu clip AI đã tự quay chậm (khỏi làm chậm hai lần)
#   lat      true để lật ngang (khi AI vẽ ngược phía: Gauss phải luôn ở BÊN TRÁI)
import json, os, subprocess, sys, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TL = json.load(open(os.path.join(HERE, 'timeline.json'), encoding='utf-8'))
FPS, WW, HH, DUR = TL['fps'], TL['rong'], TL['cao'], TL['thoi_luong']
CANH = os.path.join(ROOT, 'canh')
TAM = os.path.join(HERE, 'tam')
GUIDE = os.path.join(ROOT, 'ban-dung-tho.mp4')
CLIPS = [dict(c, shot=s['id'], ten=s['ten_vi']) for s in TL['shots'] for c in s['clips']]
SLOW_K = 0.4          # tốc độ trong đoạn quay chậm (0,4× = chậm 2,5 lần)


def run(cmd, quiet=True):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stderr[-3000:])
        raise SystemExit(f'ffmpeg lỗi: {" ".join(cmd[:6])} …')
    return r.stdout


def probe_dur(path):
    out = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path])
    try:
        return float(out.strip())
    except ValueError:
        return 0.0


def find_clip(cid):
    for ext in ('.mp4', '.mov', '.webm', '.mkv', '.m4v'):
        p = os.path.join(CANH, cid + ext)
        if os.path.exists(p):
            return p
    return None


def settings():
    p = os.path.join(CANH, 'cat-canh.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}


def slow_windows(c):
    """Các đoạn quay chậm nằm trong cú máy, tính theo giây trong cú máy."""
    out = []
    for q in TL['quay_cham']:
        a, b = max(q['t0'], c['t0']), min(q['t1'], c['t1'])
        if b - a > 0.05:
            out.append((a - c['t0'], b - c['t0']))
    return out


def plan(c, cfg):
    """Tính đoạn nguồn cần lấy: [vao, vao + cần] và tốc độ, kể cả quay chậm."""
    d = c['t1'] - c['t0']
    src = find_clip(c['id'])
    o = cfg.get(c['id'], {})
    vao, toc = float(o.get('vao', 0)), float(o.get('toc_do', 1))
    slows = slow_windows(c) if o.get('quay_cham', True) and USE_SLOW else []
    # thời gian nguồn tiêu thụ (trước khi nhân tốc độ): phần thường 1×, phần quay chậm SLOW_K×
    need = d - sum(b - a for a, b in slows) * (1 - SLOW_K)
    info = dict(c=c, d=d, src=src, vao=vao, toc=toc, slows=slows, need=need, have=None, warn='')
    if src:
        have = probe_dur(src) - vao
        info['have'] = have
        if have < need * toc - 1e-3:
            info['toc'] = max(.3, have / need)
            info['warn'] = f'clip ngắn ({have:.2f} s < cần {need * toc:.2f} s) → tự chậm lại ×{info["toc"]:.2f}'
    return info


def seg_filter(p):
    """Bộ lọc cho một cú máy: cắt, đổi tốc độ (kể cả đoạn quay chậm), đưa về 1920×1080 · 24 khung/giây."""
    toc, d = p['toc'], p['d']
    norm = f'fps={FPS},scale={WW}:{HH}:force_original_aspect_ratio=increase:flags=lanczos,crop={WW}:{HH},setsar=1'
    if (p['c'].get('lat') or settings().get(p['c']['id'], {}).get('lat')):
        norm += ',hflip'
    if not p['slows']:
        return f'[0:v]trim=start={p["vao"]:.4f}:duration={d * toc:.4f},setpts=(PTS-STARTPTS)/{toc:.5f},{norm},trim=duration={d:.4f}[v]'
    # chia thành các khúc thường / chậm rồi nối lại
    cuts, pos = [], 0.0
    for a, b in p['slows']:
        if a > pos:
            cuts.append((pos, a, 1.0))
        cuts.append((a, b, SLOW_K))
        pos = b
    if pos < d:
        cuts.append((pos, d, 1.0))
    parts, s_in = [], p['vao']
    for i, (a, b, k) in enumerate(cuts):
        L = (b - a) * k * toc
        parts.append(f'[s{i}]trim=start={s_in:.4f}:duration={L:.4f},setpts=(PTS-STARTPTS)/{k * toc:.5f}[q{i}]')
        s_in += L
    n = len(cuts)
    return (f'[0:v]split={n}' + ''.join(f'[s{i}]' for i in range(n)) + ';' + ';'.join(parts) + ';' +
            ''.join(f'[q{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0,{norm},trim=duration={d:.4f}[v]')


def render_seg(p, out):
    d = p['d']; nfr = int(round(d * FPS))
    if p['src']:
        cmd = ['ffmpeg', '-y', '-v', 'error', '-i', p['src'], '-filter_complex', seg_filter(p), '-map', '[v]', '-an',
               '-frames:v', str(nfr), '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', str(FPS), out]
    else:
        if not os.path.exists(GUIDE):
            raise SystemExit('Thiếu ' + GUIDE)
        cmd = ['ffmpeg', '-y', '-v', 'error', '-ss', f'{p["c"]["t0"]:.4f}', '-i', GUIDE, '-t', f'{d:.4f}',
               '-vf', f'fps={FPS},scale={WW}:{HH}:flags=lanczos,setsar=1', '-an', '-frames:v', str(nfr),
               '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', str(FPS), out]
    run(cmd)
    got = int(run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames',
                   '-of', 'default=nw=1:nk=1', out]).strip() or 0)
    if got < nfr:   # bù khung cuối nếu nguồn hụt vài khung
        tmp = out + '.pad.mp4'
        run(['ffmpeg', '-y', '-v', 'error', '-i', out, '-vf', f'tpad=stop_mode=clone:stop={nfr - got}', '-frames:v', str(nfr),
             '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-pix_fmt', 'yuv420p', tmp])
        os.replace(tmp, out)


def cmd_list():
    cfg = settings()
    print(f'{"Cú":4} {"Mốc trong phim":17} {"Dài":>5}  {"Vào":4}  {"Clip":30} Ghi chú')
    for c in CLIPS:
        p = plan(c, cfg)
        have = f'CÓ ({p["have"] + p["vao"]:.1f} s)' if p['src'] else '— chưa có (dùng bản dựng thô)'
        slow = ' · có quay chậm' if p['slows'] else ''
        print(f'{c["id"]:4} {c["t0"]:6.2f} → {c["t1"]:6.2f}   {p["d"]:4.1f}s  {c["vao"]:4}  {have:30} {p["warn"]}{slow}')
    n = sum(1 for c in CLIPS if find_clip(c['id']))
    print(f'\n{n}/{len(CLIPS)} cú máy đã có clip. Thư mục: {CANH}')


def cmd_last(arg):
    cfg = settings()
    os.makedirs(os.path.join(CANH, 'khung-cuoi'), exist_ok=True)
    ids = [c['id'] for c in CLIPS if find_clip(c['id'])] if arg == 'tat-ca' else [arg.upper()]
    os.makedirs(TAM, exist_ok=True)
    for cid in ids:
        c = next((k for k in CLIPS if k['id'] == cid), None)
        if not c:
            raise SystemExit(f'Không có cú máy {cid}')
        p = plan(c, cfg)
        if not p['src']:
            print(f'{cid}: chưa có clip trong {CANH}'); continue
        seg = os.path.join(TAM, f'seg_{cid}.mp4')
        render_seg(p, seg)
        out = os.path.join(CANH, 'khung-cuoi', f'{cid}.png')
        run(['ffmpeg', '-y', '-v', 'error', '-sseof', '-0.2', '-i', seg, '-update', '1', '-q:v', '1', out])
        nxt = CLIPS[CLIPS.index(c) + 1] if CLIPS.index(c) + 1 < len(CLIPS) else None
        hint = ''
        if nxt:
            hint = (f' → dùng làm KHUNG ĐẦU (start frame) của {nxt["id"]}' if nxt['vao'] == 'NOI'
                    else f' → dùng làm ẢNH THAM CHIẾU bối cảnh/ánh sáng khi tạo khung đầu {nxt["id"]} (cú sau là CẮT góc mới)')
        print(f'{cid}: {out}{hint}')


def cmd_build(args):
    cfg = settings()
    os.makedirs(TAM, exist_ok=True)
    segs = []
    for c in CLIPS:
        p = plan(c, cfg)
        out = os.path.join(TAM, f'seg_{c["id"]}.mp4')
        render_seg(p, out)
        segs.append(out)
        print(f'{c["id"]}: {"clip AI" if p["src"] else "bản dựng thô"}  {p["warn"]}')
    lst = os.path.join(TAM, 'list.txt')
    with open(lst, 'w') as f:
        f.writelines(f"file '{s}'\n" for s in segs)
    base = os.path.join(TAM, 'hinh.mp4')
    run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', base])
    inputs, fl, last = ['-i', base], [], '[0:v]'
    fl.append(f'[0:v]format=gbrp[b0]'); last = '[b0]'
    if '--khong-lop-toan' not in args:
        ai = [(c['t0'], c['t1']) for c in CLIPS if find_clip(c['id'])]
        for i, o in enumerate(TL['lop_toan']):
            # bản dựng thô đã có sẵn lớp toán: chỉ phủ lớp nào chạm vào ít nhất một clip AI
            if not any(o['t0'] < b1 and o['t1'] > a1 for a1, b1 in ai):
                continue
            tep = os.path.join(ROOT, 'lop-toan', TL['lop_toan_mo_ta'][o['lop']]['tep'])
            if not os.path.exists(tep):
                print('thiếu lớp', tep); continue
            inputs += ['-i', tep]; k = len(inputs) // 2 - 1
            cx, cy, sc = o.get('vi_tri', [.5, .5, 1])
            w, h = int(round(sc * WW / 2)) * 2, int(round(sc * HH / 2)) * 2
            x, y = int(round(cx * WW - w / 2)), int(round(cy * HH - h / 2))
            D, t0, t1, m = o['t1'] - o['t0'], o['t0'], o['t1'], o.get('manh', 1)
            fl.append(f'[{k}:v]trim=start={o.get("vao", 0):.3f}:duration={D:.3f},setpts=PTS-STARTPTS,fps={FPS},scale={w}:{h},format=gbrp,'
                      f'tpad=start_duration={t0:.3f}:stop_duration={DUR:.3f}:color=black,trim=duration={DUR:.3f},setpts=PTS-STARTPTS[s{i}]')
            fl.append(f'color=c=black:s={WW}x{HH}:r={FPS}:d={DUR:.3f},format=gbrp[k{i}]')
            fl.append(f'[k{i}][s{i}]overlay=x={x}:y={y}:shortest=1,fade=t=in:st={t0:.3f}:d=0.12,fade=t=out:st={t1 - .15:.3f}:d=0.15,'
                      f'colorchannelmixer=rr={m}:gg={m}:bb={m}[p{i}]')
            fl.append(f'{last}[p{i}]blend=all_mode=screen[b{i + 1}]'); last = f'[b{i + 1}]'
    fl.append(f'{last}format=yuv420p[v]')
    out = os.path.join(ROOT, 'gauss-vs-euler.mp4')
    if '--ra' in args:
        out = os.path.abspath(args[args.index('--ra') + 1])
    cmd = ['ffmpeg', '-y', '-v', 'error', *inputs]
    audio = os.path.join(ROOT, 'am-thanh', 'am-thanh-tron.m4a')
    amap = []
    if '--khong-am-thanh' not in args and os.path.exists(audio):
        cmd += ['-i', audio]; amap = ['-map', f'{len(inputs) // 2}:a', '-c:a', 'aac', '-b:a', '192k']
    cmd += ['-filter_complex', ';'.join(fl), '-map', '[v]', *amap, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
            '-pix_fmt', 'yuv420p', '-r', str(FPS), '-t', f'{DUR:.3f}', '-movflags', '+faststart', out]
    print('đang nén bản phim …')
    run(cmd)
    print(f'xong: {out} ({probe_dur(out):.2f} s)')


def cmd_check():
    cfg = settings()
    os.makedirs(TAM, exist_ok=True)
    pairs = []
    for i in range(len(CLIPS) - 1):
        a, b = CLIPS[i], CLIPS[i + 1]
        for c in (a, b):
            seg = os.path.join(TAM, f'seg_{c["id"]}.mp4')
            if not os.path.exists(seg):
                render_seg(plan(c, cfg), seg)
        fa, fb = os.path.join(TAM, f'cuoi_{a["id"]}.png'), os.path.join(TAM, f'dau_{b["id"]}.png')
        run(['ffmpeg', '-y', '-v', 'error', '-sseof', '-0.2', '-i', os.path.join(TAM, f'seg_{a["id"]}.mp4'), '-update', '1', '-vf', 'scale=480:-2', fa])
        run(['ffmpeg', '-y', '-v', 'error', '-i', os.path.join(TAM, f'seg_{b["id"]}.mp4'), '-frames:v', '1', '-vf', 'scale=480:-2', fb])
        pairs.append((a, b, fa, fb))
    out = os.path.join(CANH, 'kiem-tra.jpg')
    try:
        from PIL import Image, ImageDraw, ImageFont
        cw, ch, pad, lab = 480, 270, 12, 34
        cols = 2
        rows = (len(pairs) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * (2 * cw + 3 * pad), rows * (ch + lab + pad) + pad), (14, 16, 22))
        d = ImageDraw.Draw(sheet)
        try:
            font = ImageFont.load_default(size=20)
        except TypeError:
            font = ImageFont.load_default()
        for n, (a, b, fa, fb) in enumerate(pairs):
            x0, y0 = (n % cols) * (2 * cw + 3 * pad) + pad, (n // cols) * (ch + lab + pad) + pad
            kind = 'NOI (khop tu the, anh sang)' if b['vao'] == 'NOI' else ('MO CANH MOI' if b['vao'] == 'MOI' else 'CAT (cung nhan vat, trang phuc, phia trai/phai)')
            src = lambda c: 'AI' if find_clip(c['id']) else 'tho'
            d.text((x0, y0), f'{a["id"]}[{src(a)}] -> {b["id"]}[{src(b)}]  t={b["t0"]:.1f}s  {kind}', fill=(255, 220, 140) if b['vao'] == 'NOI' else (170, 210, 255), font=font)
            sheet.paste(Image.open(fa).resize((cw, ch)), (x0, y0 + lab))
            sheet.paste(Image.open(fb).resize((cw, ch)), (x0 + cw + pad, y0 + lab))
        sheet.save(out, quality=88)
    except ImportError:
        args, fl = [], []
        for a, b, fa, fb in pairs:
            args += ['-i', fa, '-i', fb]
        n = len(args) // 2
        lay = '|'.join(f'{(k % 4) * 480}_{(k // 4) * 270}' for k in range(n))
        run(['ffmpeg', '-y', '-v', 'error', *args, '-filter_complex', f'xstack=inputs={n}:layout={lay}', '-frames:v', '1', out])
    print(f'tờ kiểm tra: {out}')
    print('Xem từng cặp: NỐI phải khớp tư thế, vị trí tay, ánh sáng; CẮT phải giữ đúng nhân vật, trang phục, Gauss BÊN TRÁI / Euler BÊN PHẢI.')


USE_SLOW = '--khong-quay-cham' not in sys.argv
if __name__ == '__main__':
    if not shutil.which('ffmpeg'):
        raise SystemExit('Cần cài ffmpeg (https://ffmpeg.org) và có trong PATH.')
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'):
        print(__doc__ or open(__file__, encoding='utf-8').read().split('\nimport')[0])
    elif a[0] == 'danh-sach':
        cmd_list()
    elif a[0] == 'khung-cuoi':
        cmd_last(a[1] if len(a) > 1 else 'tat-ca')
    elif a[0] == 'ghep':
        cmd_build(a[1:])
    elif a[0] == 'kiem-tra':
        cmd_check()
    else:
        raise SystemExit('Lệnh: danh-sach | khung-cuoi <mã|tat-ca> | ghep | kiem-tra')
