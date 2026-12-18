# Nghe lại từng bản bằng PhoWhisper (nhận dạng tiếng Việt) và chọn bản đọc đúng chữ nhất cho mỗi câu → cau/best.json
#   pip install faster-whisper librosa
#   HF_HUB_DISABLE_XET=1 python cham.py
import json,glob,re,difflib,unicodedata,numpy as np,librosa
from faster_whisper import WhisperModel
lines=json.load(open('cau/lines.json',encoding='utf8'))
m=WhisperModel('mad1999/pho-whisper-medium-ct2',device='cpu',compute_type='int8')
SO=set('một hai ba bốn năm sáu bảy tám chín mươi trăm nghìn phẩy xăng ti mét cm'.split())  # số đọc thành chữ: bỏ qua khi so
norm=lambda s:[x for x in re.sub(r'[^\w\s]',' ',s.lower()).split() if x not in SO and not re.search(r'\d',x)]
bd=lambda ws:[unicodedata.normalize('NFD',x).encode('ascii','ignore').decode() for x in ws]
best={}
for i,s in enumerate(lines):
    ref=norm(s);rows=[]
    for f in sorted(glob.glob(f'cau/{i:02d}-*.wav')):
        y,sr=librosa.load(f,sr=16000);yt,_=librosa.effects.trim(y,top_db=35)
        hyp=norm(' '.join(x.text for x in m.transcribe(y.astype(np.float32),language='vi',beam_size=5,condition_on_previous_text=False)[0]))
        sc=difflib.SequenceMatcher(None,ref,hyp).ratio()+difflib.SequenceMatcher(None,bd(ref),bd(hyp)).ratio()
        rows.append((round(sc,3),-len(yt)/sr,f,' '.join(hyp)))
    rows.sort(reverse=True);best[str(i)]=rows[0][2]
    print(f'{i:2d} {rows[0][0]:.2f} {rows[0][2]} | {rows[0][3]}')
json.dump(best,open('cau/best.json','w'))
