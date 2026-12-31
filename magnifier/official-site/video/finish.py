# -*- coding: utf-8 -*-
"""配音做好以後，把三支影片配上聲音。
用法： python3 finish.py starts.json voice.mp3 [輸出資料夾]
  starts.json：31 個數字，vidiq_voiceover_generate（scriptLines）回傳的每一句 startSeconds，照順序。
  voice.mp3 ：同一次回傳的整段錄音（全部句子接在一起的那個 audioUrl）。
做的事：用每一句真正的長度重排畫面（寫 timings.json、重跑 make_video.py render），再把各支影片的那一段聲音切出來配上去。畫面不重新編碼。"""
import sys, os, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from script_data import VIDEOS
starts = json.load(open(sys.argv[1])); mp3 = sys.argv[2]; outdir = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, 'out')
total = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).decode().strip())
n = sum(len(v['lines']) for v in VIDEOS); assert len(starts) == n, f'要 {n} 個 startSeconds，拿到 {len(starts)} 個'
ends = starts[1:] + [total]; tim = {}; cut = {}; i = 0
for v in VIDEOS:
    k = len(v['lines']); tim[v['id']] = [round(ends[j] - starts[j], 3) for j in range(i, i + k)]; cut[v['id']] = (starts[i], ends[i + k - 1]); i += k
json.dump(tim, open(os.path.join(HERE, 'timings.json'), 'w'), indent=1)
subprocess.check_call([sys.executable, os.path.join(HERE, 'make_video.py'), 'render'])
for v in VIDEOS:
    name = f"擴視機教學-{v['num']}-{v['title'].replace('、', '')}"; silent = os.path.join(HERE, 'out', name + '-無聲草稿.mp4'); a0, a1 = cut[v['id']]
    tmp = os.path.join(outdir, name + '.tmp.mp4'); dst = os.path.join(outdir, name + '.mp4')
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', silent, '-ss', f'{a0:.3f}', '-to', f'{a1:.3f}', '-i', mp3, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', tmp])
    os.replace(tmp, dst); print(dst, '聲音 %.1f 秒' % (a1 - a0))
