# Tạo giọng đọc từng câu bằng VieNeu-TTS v3 Turbo (mã nguồn mở, Apache-2.0, chạy trên CPU).
#   pip install vieneu "tokenizers<0.23"
#   python tao.py ../loi-dan-tts.txt "Ngọc Linh" 3            → cau/00-0.wav, 00-1.wav, ... (mỗi câu 3 bản)
#   python tao.py ../loi-dan-tts.txt "Ngọc Linh" 6 3,10,14    → chỉ tạo lại vài câu
import sys,os,json
from vieneu import Vieneu
src,voice,N=sys.argv[1],sys.argv[2],int(sys.argv[3])
lines=[p.strip() for p in open(src,encoding='utf8').read().split('\n\n') if p.strip()]
idx=[int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else range(len(lines))
os.makedirs('cau',exist_ok=True);json.dump(lines,open('cau/lines.json','w',encoding='utf8'),ensure_ascii=False)
tts=Vieneu()
for i in idx:
    k0=len([f for f in os.listdir('cau') if f.startswith(f'{i:02d}-')])
    for k in range(k0,k0+N):tts.save(tts.infer(lines[i],voice=voice,temperature=0.8),f'cau/{i:02d}-{k}.wav')
    print(i,lines[i],flush=True)
tts.close()
