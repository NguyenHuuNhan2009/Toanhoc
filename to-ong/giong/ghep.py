# Ghép các câu tốt nhất: cắt lặng đầu/cuối, tăng tốc nhẹ (atempo), chèn khoảng nghỉ theo bảng LOI → giong.wav + moc.json
#   python ghep.py 1.1 "[0.3,0.55,...]"   (16 khoảng nghỉ, lấy từ cột thứ ba của bảng LOI trong ../nguon/kichban.cjs)
import json,subprocess,sys,numpy as np,soundfile as sf,librosa
best=json.load(open('cau/best.json'));TOC=float(sys.argv[1]);gaps=json.loads(sys.argv[2]);START=.35
SR=48000;out=[np.zeros(int(START*SR),np.float32)];t=START;moc=[]
for i in range(16):
    f=best[str(i)]
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-af',f'atempo={TOC}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    y=np.frombuffer(raw,np.float32).copy()
    _,(a,b)=librosa.effects.trim(y,top_db=38);a=max(0,a-int(.03*SR));b=min(len(y),b+int(.06*SR));y=y[a:b]
    ra=int(.012*SR);y[:ra]*=np.linspace(0,1,ra);y[-ra:]*=np.linspace(1,0,ra)
    d=len(y)/SR;moc.append([round(t,3),round(t+d,3)]);out.append(y);t+=d
    g=gaps[i];out.append(np.zeros(int(g*SR),np.float32));t+=g
w=np.concatenate(out);sf.write('giong.wav',w,SR,subtype='PCM_16')
json.dump(moc,open('moc.json','w'))
n=[5,8,9,12,13,12,7,14,18,9,18,8,9,20,13,11]
sp=sum(b-a for a,b in moc);print('giọng dài %.2fs, nói %.2fs, %.2f âm tiết/giây'%(len(w)/SR,sp,sum(n)/sp))
for i,(a,b) in enumerate(moc):print(i,a,b,round(b-a,2))
