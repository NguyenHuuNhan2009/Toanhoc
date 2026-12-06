# Ghep cac file parts/c*.tex theo thu tu, tu chen \section truoc cau mo dau moi chuong.
import os,glob,re,sys
H=os.path.dirname(os.path.abspath(__file__))
secs=[l.rstrip('\n').split('|',3) for l in open(f'{H}/sections.txt',encoding='utf8') if l.strip()]
start={int(a):(no,t) for no,a,b,t in secs}
files=sorted(glob.glob(f'{H}/parts/c*.tex'))
out=[];seen=[]
for f in files:
    s=open(f,encoding='utf8').read()
    def rep(m):
        n=int(m.group(1)); seen.append(n)
        if n in start:
            no,t=start[n]
            ts=t.replace('$\\mathbb{R}$','\\texorpdfstring{$\\mathbb{R}$}{R}').replace('$m$','\\texorpdfstring{$m$}{m}')
            return f'\\section{{{ts}}}\n'+m.group(0)
        return m.group(0)
    s=re.sub(r'\\begin\{cau\}\{(\d+)\}',rep,s)
    out.append(f'% ---- {os.path.basename(f)} ----\n'+s)
open(f'{H}/body.tex','w',encoding='utf8').write('\n'.join(out))
tpl=open(f'{H}/main-template.tex',encoding='utf8').read()
open(f'{H}/main.tex','w',encoding='utf8').write(tpl.replace('%%BODY%%','\\input{body}'))
miss=[n for n in range(1,551) if n not in seen]; dup=sorted(set(n for n in seen if seen.count(n)>1))
print('so cau:',len(seen),'| thieu:',(miss[:5],'...',len(miss)) if miss else 0,'| trung:',dup)
