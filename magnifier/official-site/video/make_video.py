# -*- coding: utf-8 -*-
"""擴視機教學影片：把截圖、字幕排成 1080x1920 的畫面，再用 ffmpeg 接成無聲草稿。
用法： python3 make_video.py frames   只畫畫面（frames/），並做一張總覽 out/overview-*.jpg
       python3 make_video.py render   畫面加上編碼，輸出 out/擴視機教學-*-無聲草稿.mp4
配音好了以後：把每一句實際的秒數寫進 timings.json（{"v1":[秒,秒,...],...}），再跑一次 render。"""
import sys, os, re, json, subprocess, math
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from script_data import VIDEOS, END_SECONDS
HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1080, 1920, 30
YEL, WHITE, BLACK, MAG = (255, 212, 0), (255, 255, 255), (0, 0, 0), (255, 45, 160)
FB = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'; FK = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'
def font(size, black=False): return ImageFont.truetype(FK if black else FB, size, index=3)   # index 3 = 繁體中文字形
PH_W, PH_H, PH_X, PH_Y = 690, 1380, 195, 146        # 手機畫面在影片裡的位置
K = PH_W / 400.0                                     # 擴視機的 CSS 像素 -> 影片像素
BOXES = json.load(open(os.path.join(HERE, 'boxes.json')))
BOXES['note'] = dict(x=8, y=574, width=384, height=104)
ICON = os.path.join('/home/claude/translator/magnifier/icon-512.png'); QR = '/home/claude/translator/magnifier/qr.png'

def tw(d, s, f): return d.textlength(s, font=f)
def center(d, y, s, f, fill, x0=0, x1=W): d.text(((x0 + x1 - tw(d, s, f)) / 2, y), s, font=f, fill=fill)
NO_START = '，。、；：？！」）'; NO_END = '「（'
def wrap(d, text, f, maxw):
    out = []
    for seg in text.split('\n'):
        line = ''
        for ch in seg:
            if tw(d, line + ch, f) > maxw and line and ch not in NO_START and line[-1] not in NO_END: out.append(line); line = ch
            else: line += ch
        out.append(line)
    return out
def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], r, fill=255); return m

def base(v):
    im = Image.new('RGB', (W, H), BLACK); d = ImageDraw.Draw(im)
    f1 = font(40); f2 = font(46)
    d.rounded_rectangle([40, 34, 40 + 262, 34 + 76], 18, fill=YEL); d.text((40 + 131 - tw(d, '擴視機教學 ' + v['num'], f1) / 2, 34 + 8), '擴視機教學 ' + v['num'], font=f1, fill=BLACK)
    d.text((328, 34 + 5), v['title'], font=f2, fill=WHITE)
    return im, d
def caption(d, text):
    if not text: return
    f = font(70); lines = wrap(d, text, f, 1000)
    if len(lines) > 3: f = font(60); lines = wrap(d, text, f, 1000)
    lh = int(f.size * 1.36); y = 1560 + (340 - lh * len(lines)) // 2
    for i, ln in enumerate(lines): center(d, y + i * lh, ln, f, YEL)
def marker_box(d, b, pad=8):
    x0, y0 = PH_X + b['x'] * K - pad, PH_Y + b['y'] * K - pad; x1, y1 = PH_X + (b['x'] + b['width']) * K + pad, PH_Y + (b['y'] + b['height']) * K + pad
    d.rounded_rectangle([x0 - 5, y0 - 5, x1 + 5, y1 + 5], 30, outline=WHITE, width=5); d.rounded_rectangle([x0, y0, x1, y1], 26, outline=MAG, width=14)
def marker_ring(d, fx, fy):
    st = BOXES['stage']; cx, cy = PH_X + st['width'] * fx * K, PH_Y + st['height'] * fy * K; r = 78
    d.ellipse([cx - r - 5, cy - r - 5, cx + r + 5, cy + r + 5], outline=WHITE, width=5); d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=MAG, width=16); d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=MAG, outline=WHITE, width=4)
def marker_tag(d, text, pos):
    f = font(40); w = tw(d, text, f) + 44; h = 76
    if pos == 'tr': x1 = W - 16; x0 = x1 - w; y0 = PH_Y - 6; tip = (PH_X + PH_W - 30, PH_Y + 2)
    else: x0 = (W - w) / 2; x1 = x0 + w; y0 = PH_Y + PH_H - h - 18; tip = None
    d.rounded_rectangle([x0 - 4, y0 - 4, x1 + 4, y0 + h + 4], 22, fill=WHITE); d.rounded_rectangle([x0, y0, x1, y0 + h], 18, fill=MAG); d.text((x0 + 22, y0 + 8), text, font=f, fill=WHITE)
    if pos == 'bc':
        cx = W / 2; yb = y0 + h + 2; d.polygon([(cx - 26, yb), (cx + 26, yb), (cx, yb + 34)], fill=MAG, outline=WHITE)

def slide(v, name, im, d):
    x0, y0, x1, y1 = 60, PH_Y, W - 60, PH_Y + PH_H
    if name == 'title':
        center(d, 430, '擴視機教學', font(64), WHITE); center(d, 540, v['num'], font(210, True), YEL)
        f = font(96, True); lines = wrap(d, v['title'], f, 900)
        for i, ln in enumerate(lines): center(d, 830 + i * 130, ln, f, YEL)
        center(d, 830 + len(lines) * 130 + 40, v['sub'], font(46), WHITE)
        center(d, 1380, '新北市輔具資源中心', font(46), WHITE)
    elif name == 'qr':
        center(d, 250, '用手機的相機', font(70), WHITE); center(d, 345, '掃 QR Code', font(96, True), YEL)
        q = Image.open(QR).convert('RGB').resize((600, 600), Image.NEAREST); d.rounded_rectangle([200, 500, 880, 1180], 36, fill=WHITE); im.paste(q, (240, 540))
        center(d, 1240, '或是點輔具中心給的連結', font(56), WHITE)
        center(d, 1340, '（官網「手機擴視機」那一頁也有）', font(40), WHITE)
    elif name == 'browsers':
        for i, (a, b) in enumerate([('Android 手機', 'Chrome'), ('iPhone、iPad', 'Safari')]):
            yy = 330 + i * 520; d.rounded_rectangle([110, yy, 970, yy + 420], 40, outline=WHITE, width=6)
            center(d, yy + 50, a, font(70), WHITE); center(d, yy + 160, '用', font(52), WHITE); center(d, yy + 235, b + ' 打開', font(100, True), YEL)
    elif name == 'allow':
        d.rounded_rectangle([120, 420, 960, 1140], 44, fill=(34, 34, 34), outline=WHITE, width=5)
        center(d, 500, '手機會問：', font(56), WHITE); center(d, 600, '可以使用相機嗎？', font(84, True), WHITE)
        d.rounded_rectangle([170, 840, 520, 1010], 30, outline=WHITE, width=5); center(d, 878, '不允許', font(64), WHITE, 170, 520)
        d.rounded_rectangle([560, 840, 910, 1010], 30, fill=YEL); center(d, 874, '允許', font(72, True), BLACK, 560, 910)
        d.rounded_rectangle([548, 828, 922, 1022], 36, outline=MAG, width=14)
        center(d, 1190, '（示意圖，每支手機長得不太一樣）', font(40), WHITE)
    elif name == 'home':
        center(d, 330, '手機桌面多了這個圖示', font(64), WHITE)
        ic = Image.open(ICON).convert('RGB').resize((420, 420), Image.LANCZOS); im.paste(ic, (330, 520), rounded(ic, 92))
        d.rounded_rectangle([324, 514, 756, 946], 96, outline=WHITE, width=6)
        center(d, 980, '擴視機', font(84, True), WHITE)
        center(d, 1180, '以後點它就打開', font(56), YEL)
    elif name == 'end':
        center(d, 250, '新北市輔具資源中心', font(60), WHITE); center(d, 345, '手機擴視機', font(110, True), YEL)
        q = Image.open(QR).convert('RGB').resize((560, 560), Image.NEAREST); d.rounded_rectangle([220, 540, 860, 1180], 36, fill=WHITE); im.paste(q, (260, 580))
        center(d, 1230, '掃 QR Code 就能打開', font(56), WHITE); center(d, 1330, '免費　不用安裝　不用註冊', font(50), YEL)

_cache = {}
def frame(v, shot, marks, cap):
    im, d = base(v)
    kind, name = shot.split(':')
    if kind == 'shot':
        if name not in _cache: _cache[name] = Image.open(os.path.join(HERE, 'shots', name + '.png')).convert('RGB').resize((PH_W, PH_H), Image.LANCZOS)
        s = _cache[name]; d.rounded_rectangle([PH_X - 8, PH_Y - 8, PH_X + PH_W + 7, PH_Y + PH_H + 7], 44, fill=WHITE); im.paste(s, (PH_X, PH_Y), rounded(s, 36))
    else: slide(v, name, im, d)
    for m in marks:
        if m[0] == 'box': marker_box(d, BOXES[m[1]])
        elif m[0] == 'ring': marker_ring(d, m[1], m[2])
        elif m[0] == 'tag': marker_tag(d, m[1], m[2])
    caption(d, cap); return im

def spoken(s): return len(re.sub(r'[，。、；？！「」： \n]', '', s))
def est(line): return spoken(line['say']) / 3.9 + 0.35          # 配音還沒做以前的估計秒數
def plan(v, durs):
    """每一句切成小段：字幕按字數分配時間，畫面按比重分配；兩邊的切點合在一起。"""
    segs = []
    for line, D in zip(v['lines'], durs):
        cw = [max(1, spoken(c)) for c in line['caps']]; ct = [0]
        for w in cw: ct.append(ct[-1] + D * w / sum(cw))
        sw = [s[1] for s in line['shots']]; stt = [0]
        for w in sw: stt.append(stt[-1] + D * w / sum(sw))
        for i in range(1, len(stt) - 1):                      # 換畫面的時間點，靠近換字幕的時間點就對齊，免得閃一下
            near = min(ct[1:-1], key=lambda c: abs(c - stt[i])) if len(ct) > 2 else None
            if near is not None and abs(near - stt[i]) <= 0.7: stt[i] = near
        cuts = sorted(set(round(t, 3) for t in ct + stt)); cuts = [cuts[0]] + [c for i, c in enumerate(cuts[1:]) if c - cuts[i] > 0.25 or c == cuts[-1]]
        cuts = sorted(set(cuts))
        for a, b in zip(cuts, cuts[1:]):
            mid = (a + b) / 2; ci = max(i for i in range(len(cw)) if ct[i] <= mid + 1e-6); si = max(i for i in range(len(sw)) if stt[i] <= mid + 1e-6)
            segs.append(dict(dur=b - a, shot=line['shots'][si][0], marks=line['shots'][si][2], cap=line['caps'][ci]))
    segs.append(dict(dur=END_SECONDS, shot='slide:end', marks=[], cap=''))
    # 相鄰兩段畫面、字幕都一樣就併起來；每段取整到影格
    out = []
    for s in segs:
        if out and out[-1]['shot'] == s['shot'] and out[-1]['marks'] == s['marks'] and out[-1]['cap'] == s['cap']: out[-1]['dur'] += s['dur']
        else: out.append(dict(s))
    t = 0.0; acc = 0
    for s in out:
        t += s['dur']; n = round(t * FPS) - acc; s['frames'] = max(1, n); acc += s['frames']
    return out

def main(mode):
    tim = json.load(open(os.path.join(HERE, 'timings.json'))) if os.path.exists(os.path.join(HERE, 'timings.json')) else {}
    for v in VIDEOS:
        durs = tim.get(v['id']) or [est(l) for l in v['lines']]
        segs = plan(v, durs); files = []; thumbs = []
        for i, s in enumerate(segs):
            fn = os.path.join(HERE, 'frames', f"{v['id']}-{i:02d}.jpg"); frame(v, s['shot'], s['marks'], s['cap']).save(fn, quality=93, subsampling=0); thumbs.append(fn)
            if mode == 'render':
                tmp = os.path.join(HERE, 'scenes', f"{v['id']}-{i:02d}.tmp.mp4"); dst = tmp.replace('.tmp.mp4', '.mp4')
                r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', fn, '-vf', f"format=yuv420p,loop=-1:1,trim=end_frame={s['frames']}", '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp])
                if r.returncode != 0: raise SystemExit('ffmpeg failed on ' + fn)
                os.replace(tmp, dst); files.append(dst)
        total = sum(s['frames'] for s in segs) / FPS
        print(v['id'], v['title'], '段數', len(segs), '長度 %.1f 秒' % total)
        json.dump([dict(frames=s['frames'], shot=s['shot'], cap=s['cap']) for s in segs], open(os.path.join(HERE, 'out', v['id'] + '-segments.json'), 'w'), ensure_ascii=False, indent=1)
        # 總覽
        cols = 8; tw_, th_ = 270, 480; rows = math.ceil(len(thumbs) / cols); sheet = Image.new('RGB', (cols * (tw_ + 6) + 6, rows * (th_ + 6) + 6), (90, 90, 90))
        for i, fn in enumerate(thumbs): sheet.paste(Image.open(fn).resize((tw_, th_), Image.LANCZOS), (6 + (i % cols) * (tw_ + 6), 6 + (i // cols) * (th_ + 6)))
        sheet.save(os.path.join(HERE, 'out', f"overview-{v['id']}.jpg"), quality=85)
        if mode == 'render':
            lst = os.path.join(HERE, 'scenes', v['id'] + '.txt'); open(lst, 'w').write(''.join(f"file '{f}'\n" for f in files))
            tmp = os.path.join(HERE, 'out', v['id'] + '.tmp.mp4'); dst = os.path.join(HERE, 'out', f"擴視機教學-{v['num']}-{v['title'].replace('、', '')}-無聲草稿.mp4")
            r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', tmp])
            if r.returncode != 0: raise SystemExit('concat failed')
            os.replace(tmp, dst); print('  ->', dst)
if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else 'frames')
