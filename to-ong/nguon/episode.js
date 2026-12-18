// VÌ SAO TỔ ONG LÀ HÌNH LỤC GIÁC? · phim dọc 1080×1920, 30 khung/giây.
// Mọi mốc (cảnh, chữ, tiếng) lấy từ loi.js do kichban.cjs sinh ra: đổi lời hay ghép giọng Vbee thật thì hình tự khớp.
// Đơn vị toán: 1 ô có diện tích 1 cm². Cạnh tam giác đều 1,5197 · hình vuông 1 · lục giác đều 0,6204 · bán kính tròn 0,5642.
const VI='Be Vietnam Pro'
const P={
  sap0:'#fff3c4',sap1:'#ffd56e',sap2:'#f2a52e',sap3:'#b9641b',sap4:'#6e2d14',
  mat0:'#fff7cf',mat1:'#ffc933',mat2:'#ff9a0a',mat3:'#d4580b',mat4:'#7c2608',
  tim:'#3b1640',tim2:'#5e2b70',hong:'#ff7d95',doo:'#ff5a4a',bac:'#7ef2cf',kem:'#fff4d8',toi:'#22091f'
}
const SL=LOI.lines,ST=Object.fromEntries(LOI.shots.map(([t,n])=>[n,t])),L0=i=>SL[i].t0,L1=i=>SL[i].t1
const fmt=(v,d=2)=>v.toFixed(d).replace('.',',')
const hexRGB=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
function mau(a,b,u){const A=hexRGB(a),B=hexRGB(b);u=sat(u);return 'rgb('+A.map((v,i)=>round(mix(v,B[i],u))).join(',')+')'}
const SIDE={tri:sqrt(4/sqrt(3)),sq:1,hex:sqrt(2/(3*sqrt(3))),r:1/sqrt(pi)}
const PER={tri:3*SIDE.tri,sq:4,hex:6*SIDE.hex,tron:2*pi*SIDE.r}

// ───────────────────────── chữ ─────────────────────────
function vt(s,x,y,size,col=P.kem,align='center',weight=800,vien=0){
  c.font=weight+' '+size+'px "'+VI+'",Arial,sans-serif';c.textAlign=align
  if(vien){c.lineJoin='round';c.lineWidth=vien;c.strokeStyle=P.toi;c.strokeText(s,x,y)}
  c.fillStyle=col;c.fillText(s,x,y)
}
function doRong(s,size,weight=800){c.font=weight+' '+size+'px "'+VI+'",Arial,sans-serif';return c.measureText(s).width}
function nhan(x,y,s,u,col=P.sap1,sz=50,nen='#26091fee'){
  if(u<=0)return
  save(x,y+(1-out(u))*22,0,.84+.16*out(u));fade(u)
  const w=doRong(s,sz)+sz*1.2,h=sz*1.62
  rect(-w/2+5,-h/2+9,w,h,'#0c0310aa',h/2)
  rect(-w/2,-h/2,w,h,nen,h/2);c.beginPath();c.roundRect(-w/2,-h/2,w,h,h/2);pen(col,4)
  vt(s,0,sz*.36,sz,col);end()
}
function tieuDe(dong,x,y,size,u,col=P.kem,nhan2=P.sap1){
  if(u<=0)return
  dong.forEach((s,i)=>{
    const v=sat(u*1.6-i*.35)
    if(v<=0)return
    save(x,y+i*size*1.16+(1-out(v))*30);fade(v)
    vt(s,0,0,size,i?nhan2:col,'center',900,size*.2)
    end()
  })
}

// ───────────────────────── hiệu ứng chung (học theo bản mẫu) ─────────────────────────
let TT=0 // thời điểm khung đang vẽ, cho các chi tiết nhỏ cần nhúc nhích (mặt mật gợn)
const easeBack=u=>{u=sat(u);return 1+2.9*(u-1)**3+1.9*(u-1)**2}
// Nét phát sáng kiểu neon: vài lớp nét to và mờ cộng sáng, rồi lõi sáng ở giữa
function neon(build,col,w,k=1,loi='#fffdf0'){
  if(k<=0)return
  save();fade(k);c.globalCompositeOperation='lighter'
  for(const [m,a] of [[6,.05],[3.4,.11],[1.9,.26]]){save();fade(a);build();pen(col,w*m);end()}
  build();pen(col,w);save();fade(.8);build();pen(loi,w*.36);end()
  end()
}
// Ngôi sao bốn cánh lấp lánh
function lapLanh(x,y,r,u,col='#fffbe0'){
  if(u<=0||r<=.5)return
  save(x,y);fade(u);glow(0,0,r*2.4,'#ffe9a0',.55);shine(0,0,r,col);save(0,0,pi/4,.42);shine(0,0,r,col);end();end()
}
// Bầu trời sao lấp lánh cho các nền tối
function troiSao(t,n=60,seed=9,am=1){
  let R=rnd(seed)
  for(let i=0;i<n;i++){
    const x=R()*(W+240)-120,y=R()*(H+240)-120,z=R(),f=1.2+3*R(),nh=.5+.5*sin(t*f+i*2.3),a=am*(.2+.8*nh)*(.35+.65*z)
    if(z>.94)lapLanh(x,y,7+12*z*nh,a)
    else dot(x,y,1.2+2.4*z,'rgba(255,238,205,'+a.toFixed(3)+')')
  }
}
// Vòng sóng xung kích (ry<1: nằm nghiêng theo mặt phẳng)
function xungKich(x,y,u,col,R,w=14,ry=1){
  if(u<=0||u>=1)return
  for(const [d,k] of [[0,1],[.14,.55],[.28,.3]]){const v=sat((u-d)/(1-d));if(v<=0||v>=1)continue;save(x,y,0,1,ry);fade((1-v)*k);ring(0,0,R*out(v),col,w*(1-v)+1.5);end()}
}
// Bung hạt: giọt, bụi, sao văng ra rồi rơi (g = trọng lực, tính bằng px ở cuối)
function noTung(x,y,u,seed,o={}){
  const {n=18,R=230,cols=['#fff3b0','#ffd34a','#ff9a2e'],g=0,ry=1,co=1,sao=4}=o
  if(u<=0||u>=1)return
  let r=rnd(seed)
  save();fade(1-u*u)
  for(let i=0;i<n;i++){
    const a=r()*tau,sp=(.4+.6*r())*R,d=out(u)*sp,px=x+cos(a)*d,py=y+sin(a)*d*ry+g*u*u,sz=(3+8*r())*co*(1-.6*u)
    if(sao&&i%sao===0)lapLanh(px,py,sz*2,1)
    else{dot(px,py,sz,cols[i%cols.length]);dot(px-sz*.3,py-sz*.3,sz*.35,'#fffbe8cc')}
  }
  end()
}
// Nhãn có khung, hiện theo đường dẫn: chấm sáng ở vật → đường mảnh vẽ dần → khung bật ra
function nhanDan(t,t0,t1,px,py,lx,ly,s,col=P.kem,sz=38){
  const k=t-t0,ra=S(t1,t1+.3,t)
  if(k<0||ra>=1)return
  save();fade(1-ra)
  ly+=5*sin(t*2.1+lx*.01)
  const d=out(sat(k/.18)),vl=sat(k/.6)
  glow(px,py,46,col,.45*d);dot(px,py,9*d,col);dot(px,py,4*d,'#ffffff');if(vl<1)ring(px,py,10+40*vl,col,3.5*(1-vl))
  const lp=out(sat((k-.06)/.3))
  if(lp>0){c.beginPath();c.moveTo(px,py);c.lineTo(mix(px,lx,lp),mix(py,ly,lp));pen(col,3.2)}
  const bu=sat((k-.26)/.3)
  if(bu>0){
    c.font='800 '+sz+'px "'+VI+'",Arial,sans-serif';c.letterSpacing=round(sz*.07)+'px'
    const w=c.measureText(s).width+sz*1.05,h=sz*1.72
    save(lx,ly,0,easeBack(bu));fade(sat(bu*3))
    rect(-w/2+4,-h/2+8,w,h,'#07020c99',h*.32)
    rect(-w/2,-h/2,w,h,'#1c0b2ef2',h*.32);c.beginPath();c.roundRect(-w/2,-h/2,w,h,h*.32);pen(col,3.2)
    c.fillStyle=col;c.textAlign='center';c.fillText(s,sz*.035,sz*.36)
    end()
    c.letterSpacing='0px'
  }
  end()
}

// ───────────────────────── hình học ─────────────────────────
function hexPts(x,y,r,rot=0){let p=[];for(let k=0;k<6;k++){const a=rot+k*pi/3;p.push([x+r*cos(a),y+r*sin(a)])}return p}
function ngPts(n,x,y,r,rot=0){let p=[];for(let k=0;k<n;k++){const a=rot+k*tau/n;p.push([x+r*cos(a),y+r*sin(a)])}return p}
const duongDa=pts=>()=>{c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(const q of pts.slice(1))c.lineTo(q[0],q[1]);c.closePath()}
const duongTron=(x,y,r)=>()=>{c.beginPath();c.arc(x,y,max(.1,r),0,tau)}
// Một ô sáp nhìn từ trên xuống: bóng, bề dày, mật bên trong, tường sáp có viền sáng.
function oSap(build,o={}){
  const {ww=14,mat=0,day=9,cx=540,cy=960,r=100,sang=0,tuong=1,matCol=null,bong=.32}=o
  if(bong>0){save(9,16);fade(bong);build();fill('#0b020f');end()}
  if(tuong>0){save(0,day);fade(tuong);build();pen(P.sap4,ww);end()}
  if(mat>0){
    save();fade(mat);build();fill(matCol||radial(cx-r*.35,cy-r*.4,r*1.6,P.mat0,P.mat1,P.mat2,P.mat3));end()
    save();fade(mat*.75);c.save();build();c.clip();dot(cx-r*.28,cy-r*.34,r*.32,'#fffbe0aa',r*.13,-.6);dot(cx+r*.35,cy+r*.38,r*.55,'#b0430644',r*.3,-.6)
    // mặt mật gợn nhẹ: một đường sáng lượn sóng chạy ngang
    const ph=cx*.013+cy*.007;c.beginPath()
    for(let i=0;i<=14;i++){const x=cx-r*.75+i*r*1.5/14,y=cy+r*.12+r*.06*sin(i*.85+TT*3.2+ph);i?c.lineTo(x,y):c.moveTo(x,y)}
    pen('#fff4c060',max(1.5,r*.05));c.restore();end()
  }
  if(sang>0)glow(cx,cy,r*2.2,'#ffcf4a',sang*.6)
  if(tuong>0){
    save();fade(tuong);build();pen(P.sap3,ww+3);build();pen(P.sap2,ww)
    save(-1.4,-2.4);build();pen(P.sap1,ww*.5);build();pen('#fff6d2cc',ww*.16);end();end()
  }
}
function nen2D(t,am=1,toi=0){
  rect(-500,-500,W+1000,H+1000,grad(0,0,0,H,mau('#34143d','#120818',toi),mau('#4a1b3d','#1a0b22',toi),mau('#1d0a23','#09040c',toi)))
  glow(540,880,1050,'#ff9a2e',.17*am*(1-.6*toi))
  // vân lục giác rất mờ trôi chậm
  save(540,960,.06*sin(t*.07),1);fade(.055*(1-.4*toi))
  for(let i=-5;i<=5;i++)for(let j=-7;j<=7;j++){const x=i*240,y=(j+(i&1)/2)*277;if(abs(x)<760&&abs(y)<1150)poly(hexPts(x+12*sin(t*.2),y-t*9%277,150).flat(),P.sap1,2)}
  end()
  let R=rnd(511)
  for(let i=0;i<22;i++){const x=R()*W,y=mod(R()*H-t*(6+R()*14),H+200)-100,r=20+R()*70;dot(x,y,r,i%3?'#ffb44a14':'#ff7d9512')}
  troiSao(t,64,9,.55+.45*toi)
  rect(-500,-500,W+1000,H+1000,radial(540,960,1250,'#00000000','#00000000','#07020b99'))
}

// ───────────────────────── tổ ong 3D ─────────────────────────
// Lưới lục giác cạnh phẳng ở trên (flat-top), bán kính ô R=1, ô sâu 2. Mặt tổ là mặt z=0, lòng ô đi xuống z<0.
const RO=.915,SAU=2.05,DEN=[-.58,.81]
function mayQuay(o){
  const sp=sin(o.p),cq=cos(o.p),cy=cos(o.yaw),sy=sin(o.yaw),cr=cos(o.roll||0),sr=sin(o.roll||0)
  const pr=(x,y,z)=>{const X=x-o.tx,Y=y-o.ty,x1=X*cy+Y*sy,y1=-X*sy+Y*cy,qy=y1+o.D*sp,qz=z-o.D*cq,d=qy*sp-qz*cq,u=qy*cq+qz*sp,a=o.F*x1/d,b=-o.F*u/d;return [o.cx+a*cr-b*sr,o.cy+a*sr+b*cr,d]}
  return {pr,o,cw:[o.tx+o.D*sp*sy,o.ty-o.D*sp*cy,o.D*cq]}
}
const tamO=(q,r)=>[1.5*q,sqrt(3)*(r+(q&1)/2)]
function trangThaiO(q,r){
  if(q===0&&r===0)return {f:0,cap:0}
  const R=rnd((q+60)*1009+(r+60)*31+7),a=R(),b=R()
  if(a<.36)return {f:1,cap:1,b}
  if(a<.74)return {f:.38+.5*b,cap:0,b}
  return {f:0,cap:0,b}
}
function toOng3D(cam,t,o={}){
  const {pr,cw}=cam,{matGiua=0,canh=0,sangGiua=0,toi=0}=o
  rect(-500,-500,W+1000,H+1000,grad(0,0,0,H,'#ffd98c','#f3a640','#8a3d17'))
  // mặt sáp phía trên các ô
  let big=[[-60,-60],[60,-60],[60,60],[-60,60]].map(([x,y])=>pr(cam.o.tx+x,cam.o.ty+y,0))
  if(big.every(p=>p[2]>0))poly(big.flatMap(p=>p.slice(0,2)),grad(0,0,0,H,'#ffe39a','#f6b84c','#d27f22'))
  const q0=round(cam.o.tx/1.5),r0=round(cam.o.ty/sqrt(3)),N=Math.ceil(cam.o.D*1.2)+4
  const ds=[]
  for(let q=q0-N;q<=q0+N;q++)for(let r=r0-N;r<=r0+N*2;r++){
    const [x,y]=tamO(q,r),p=pr(x,y,0)
    if(p[2]<.4||p[0]<-400||p[0]>W+400||p[1]<-400||p[1]>H+400)continue
    ds.push([q,r,x,y,p])
  }
  for(const [q,r,x,y,p] of ds){
    const st=trangThaiO(q,r),giua=q===0&&r===0,f=giua?matGiua:st.f
    const top=[],bot=[]
    for(let k=0;k<6;k++){const a=k*pi/3;top.push(pr(x+RO*cos(a),y+RO*sin(a),0));bot.push(pr(x+RO*cos(a),y+RO*sin(a),-SAU))}
    const sc=cam.o.F/p[2]
    c.save();c.beginPath();top.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1]));c.closePath();c.clip()
    rect(p[0]-sc*2,p[1]-sc*2,sc*4,sc*4,'#4a1a0e')
    if(!st.cap||giua){
      poly(bot.flatMap(v=>v.slice(0,2)),'#6e2a10')
      for(let k=0;k<6;k++){
        const am=(k+.5)*pi/3,n=[-cos(am),-sin(am)],mx=x+RO*cos(pi/6)*cos(am),my=y+RO*cos(pi/6)*sin(am)
        if(n[0]*(cw[0]-mx)+n[1]*(cw[1]-my)<=0)continue
        const lit=.22+.78*max(0,n[0]*DEN[0]+n[1]*DEN[1]),a=top[k],b=top[(k+1)%6],a2=bot[k],b2=bot[(k+1)%6]
        const col=mau('#8c3f14','#ffd064',lit)
        poly([a[0],a[1],b[0],b[1],b2[0],b2[1],a2[0],a2[1]],grad((a[0]+b[0])/2,(a[1]+b[1])/2,(a2[0]+b2[0])/2,(a2[1]+b2[1])/2,col,'#3c1209'))
      }
      if(f>0){
        const z=-SAU*(1-.94*f),hs=[];for(let k=0;k<6;k++){const a=k*pi/3;hs.push(pr(x+RO*cos(a),y+RO*sin(a),z))}
        const hc=pr(x,y,z)
        poly(hs.flatMap(v=>v.slice(0,2)),radial(hc[0]-sc*.3,hc[1]-sc*.25,sc*1.3,giua?'#fffbd8':P.mat0,P.mat1,P.mat2,P.mat3))
        dot(hc[0]-sc*.32,hc[1]-sc*.18,sc*.2,'#fffbe6bb',sc*.06,-.25)
        if(giua&&sangGiua>0)glow(hc[0],hc[1],sc*1.6,'#ffd34a',sangGiua)
        if(!giua&&st.b>.62){const nh=sin(t*(1.3+st.b*2)+q*1.7+r*2.9);if(nh>.55)lapLanh(hc[0]-sc*.28,hc[1]-sc*.2,sc*.22*(nh-.55)/.45,1)}
      }
    }else{
      const cc=pr(x,y,-.06),cap=[];for(let k=0;k<6;k++){const a=k*pi/3;cap.push(pr(x+RO*cos(a),y+RO*sin(a),-.07))}
      poly(cap.flatMap(v=>v.slice(0,2)),radial(cc[0]-sc*.25,cc[1]-sc*.3,sc*1.1,'#fff1c0','#f5cf7c','#d99a43'))
      dot(cc[0]+sc*.1,cc[1]+sc*.08,sc*.28,'#c9853522',sc*.16)
    }
    c.restore()
    c.beginPath();top.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1]));c.closePath();pen('#fff4c6aa',max(1,sc*.035))
    if(giua&&canh>0){
      for(let k=0;k<6;k++){
        const u=sat(canh-k);if(u<=0)continue
        const a=top[(k+4)%6],b=top[(k+5)%6]
        save();fade(u);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);pen('#fff3b0',sc*.11);end()
        glow((a[0]+b[0])/2,(a[1]+b[1])/2,sc*.7,'#ffe066',.8*u)
      }
    }
  }
  // ánh nắng chéo và bụi phấn hoa
  save();c.globalCompositeOperation='lighter'
  for(let i=0;i<4;i++){const x=-300+i*330+40*sin(t*.3+i);poly([x,-400,x+190,-400,x+1000,H+400,x+620,H+400],grad(0,0,W,H,'#ffd98a1c','#ffd98a00'))}
  end()
  rect(-500,-500,W+1000,H*.55+500,grad(0,0,0,H*.55,'#ffe7b0aa','#ffe7b000'))
  if(toi>0){save();fade(toi);rect(-500,-500,W+1000,H+1000,'#12061a');end()}
  rect(-500,-500,W+1000,H+1000,radial(540,1000,1200,'#00000000','#00000000','#2a0a1a88'))
}
function phanHoa(t,n=40,seed=3,am=1){
  let R=rnd(seed)
  for(let i=0;i<n;i++){
    const z=R(),x=mod(R()*1300+t*(10+40*z)+18*sin(t*.7+i),1300)-110,y=mod(R()*2100-t*(14+30*z),2100)-90,r=(1.5+6*z*z)*(1+.15*sin(t*3+i))
    if(z>.88){glow(x,y,r*7,'#ffe9a0',.28*am);dot(x,y,r*1.4,'#fff2c060')}else dot(x,y,r,i%4?'#fff2c0b0':'#ffd36eb0')
  }
}

// ───────────────────────── chú ong ─────────────────────────
// Gốc toạ độ ở giữa ngực, quay mặt sang phải, chân chạm đất ở y≈+96. Dài chừng 340 đơn vị.
function canhOng(x,y,goc,dai,anh){
  save(x,y,goc);fade(anh)
  el(-dai*.5,0,dai*.5,dai*.24);fill('#effcff77');pen('#ffffffcc',3.5)
  c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(-dai*.45,-dai*.07,-dai*.9,-dai*.02);c.moveTo(-dai*.3,-dai*.03);c.quadraticCurveTo(-dai*.55,dai*.12,-dai*.8,dai*.1);pen('#c9ecff88',2.2)
  dot(-dai*.62,-dai*.1,dai*.12,'#ffffff55',dai*.04,-.2)
  end()
}
function ong(x,y,s,o={}){
  // Diễn xuất: may = lông mày (−1 lo lắng … 1 nhướn), cuoi = cười (âm là mếu), ngac = há miệng chữ O,
  // vui = mắt cười híp, chi = tay chỉ lên, reo = hai tay giơ reo, dau = nghiêng đầu, ma = má hồng
  const {t=0,bay=0,nhin=[.3,0],chop=0,giot=0,lat=1,goc=0,bep=0,mieng=0,phat=0,nhay=0,tay=0,
    may=0,cuoi=0,ngac=0,vui=0,chi=0,reo=0,dau=0,ma=.45}=o
  save(x,y,goc,s*lat*(1+bep*.07),s*(1-bep*.1))
  const ct=tay,vay=reo*sin(t*13)
  // cánh xa
  if(bay>.02){for(let k=0;k<4;k++)canhOng(-20,-58,.5+1.3*(.5+.5*sin(t*95+k*1.3)),150,.2*bay)}
  if(bay<.98)canhOng(-20,-58,.3+.05*sin(t*2)+.25*reo*abs(sin(t*9)),150,.55*(1-bay))
  // chân phía xa
  for(const [a,b] of [[-30,30],[10,40]]){c.beginPath();c.moveTo(a,b);c.lineTo(a-14,b+34);c.lineTo(a-4,96);pen('#2a0f2d',8)}
  // tay xa: chỉ hiện khi reo
  if(reo>.02){const hx=mix(20,40+10*vay,reo),hy=mix(40,-150+12*vay,reo);c.beginPath();c.moveTo(20,30);c.quadraticCurveTo(mix(40,70,reo),mix(60,-40,reo),hx,hy);pen('#2a0f2d',9);dot(hx,hy,11,'#2a0f2d')}
  // bụng
  save(-92,20,-.34)
  el(0,0,102,76);fill(grad(0,-70,0,70,'#ffe07a','#f7aa2a','#c9671b'))
  c.save();el(0,0,102,76);c.clip()
  for(const k of [-58,-12,34])dot(k,0,17,P.tim,96)
  dot(-22,52,120,'#5e2b7055',36)
  if(phat>0)glow(10,10,120,'#ffd23f',phat*.8)
  c.restore()
  arc(0,0,98,3.5,5.4,'#fff4c7',6,72)
  end()
  poly([-178,38,-206,56,-176,54],'#2a0f2d')
  // ngực có lông tơ
  dot(0,0,66,'#e0871d')
  let R=rnd(41);for(let i=0;i<34;i++){const a=i/34*tau,r=60+4*R();dot(r*cos(a),r*sin(a),9+4*R(),i%2?'#ffcf55':'#f2a52e')}
  dot(-6,-10,52,radial(-20,-28,70,'#ffe48a','#f7b23a','#e08a22'))
  arc(0,0,64,3.6,5.2,'#fff4c7',5)
  // chân phía gần
  for(const [a,b] of [[-24,44],[16,50]]){c.beginPath();c.moveTo(a,b);c.lineTo(a+10,b+30);c.lineTo(a+2,96);pen('#3b1640',9)}
  // tay trước: cầm giọt mật / chỉ lên / giơ reo
  let hx=138+20*ct,hy=58-30*ct,kx=100,ky=70-20*ct
  hx=mix(hx,150,chi);hy=mix(hy,-70,chi);kx=mix(kx,120,chi);ky=mix(ky,30,chi)
  hx=mix(hx,118-8*vay,reo);hy=mix(hy,-150+10*vay,reo);kx=mix(kx,110,reo);ky=mix(ky,-30,reo)
  c.beginPath();c.moveTo(48,38);c.quadraticCurveTo(kx,ky,hx,hy);pen('#3b1640',9);dot(hx,hy,11,'#3b1640')
  if(chi>.5){save(hx,hy,-.5);fade((chi-.5)*2);c.beginPath();c.moveTo(0,0);c.lineTo(10,-22);pen('#3b1640',8);end()}
  // đầu
  save(96,-16,dau)
  dot(0,0,60,radial(-18,-22,84,'#ffe58a','#ffc43c','#e48c1f'))
  arc(0,0,58,3.7,5.3,'#fff6cf',5)
  dot(36,30,13+4*cuoi,'#ff8aa0'+(round(sat(ma+.35*sat(cuoi))*200)+16).toString(16).padStart(2,'0'),9+3*cuoi)
  const mo=1-sat(chop),to=1+.12*ngac,nho=1-.3*ngac
  if(vui>.5){
    arc(-14,-2,13,pi+.35,tau-.35,'#1f0a24',6,11);arc(26,-2,17,pi+.35,tau-.35,'#1f0a24',7,14)
  }else{
    // mắt xa
    dot(-14,-10,20*to,'#fffdf2',26*mo*to+.5);if(mo>.25){dot(-14+6*nhin[0],-8+8*nhin[1],11*nho,'#1f0a24',15*mo*nho);dot(-17+6*nhin[0],-14+8*nhin[1],4,'#ffffff')}
    // mắt gần
    if(nhay>.5){arc(26,-8,20,.2,pi-.2,'#1f0a24',6,10)}
    else{dot(26,-10,26*to,'#fffdf2',31*mo*to+.5);if(mo>.25){dot(26+8*nhin[0],-8+10*nhin[1],14*nho,'#1f0a24',19*mo*nho);dot(21+8*nhin[0],-16+10*nhin[1],5.5,'#ffffff');dot(31+8*nhin[0],-1+10*nhin[1],2.5,'#ffffffaa')}}
  }
  // lông mày
  const lo=max(0,-may),nh=max(0,may)
  c.beginPath();c.moveTo(-32,-36-12*nh+4*lo);c.quadraticCurveTo(-18,-44-14*nh,-4,-40-12*nh-9*lo);pen('#2a0f2d',6.5)
  c.beginPath();c.moveTo(10,-46-12*nh-9*lo);c.quadraticCurveTo(26,-52-14*nh,44,-44-12*nh+5*lo);pen('#2a0f2d',7)
  // miệng
  if(ngac>.15){el(40,30,6+7*ngac,8+10*ngac);fill('#5a1530');dot(40,34+6*ngac,4+4*ngac,'#ff7d95',2+3*ngac)}
  else if(mieng>.3){c.beginPath();c.ellipse(40,21,12+2*cuoi,3+11*mieng,0,0,pi);c.closePath();fill('#5a1530');dot(40,24+7*mieng,6,'#ff7d95',2+2*mieng)}
  else if(cuoi>.55){c.beginPath();c.ellipse(39,19,15,13*cuoi,0,0,pi);c.closePath();fill('#5a1530');dot(39,26+5*cuoi,7,'#ff7d95',3);arc(39,19,15,.05,pi-.05,'#5a1530',3,13*cuoi)}
  else if(cuoi<-.1){arc(38,34,10,pi+.4,tau-.4,'#5a1530',4.5,6-6*cuoi)}
  else arc(38,20,10+4*sat(cuoi),.3,pi-.4,'#5a1530',4.5,7+5*sat(cuoi))
  // râu
  for(const [ax,bx,ph] of [[-12,-40,0],[14,30,1.7]]){
    const sw=6*sin(t*3.1+ph)+8*ngac,tx=bx+sw,ty=-118-10*nh+3*sin(t*2.3+ph)
    c.beginPath();c.moveTo(ax,-50);c.quadraticCurveTo(ax+(tx-ax)*.2,-100,tx,ty);pen('#2a0f2d',6);dot(tx,ty,10,'#2a0f2d');dot(tx-3,ty-3,3.5,'#ffffff88')
  }
  end()
  // cánh gần
  if(bay>.02){for(let k=0;k<4;k++)canhOng(-4,-54,.45+1.4*(.5+.5*sin(t*95+k*1.3+.4)),190,.22*bay)}
  if(bay<.98)canhOng(-4,-54,.22+.05*sin(t*2+1)+.3*reo*abs(sin(t*9+.5)),190,.7*(1-bay))
  // giọt mật trong tay
  if(giot>0){
    const gx=hx+8,gy=hy+8,gr=26*giot
    glow(gx,gy,gr*3.2,'#ffc22e',.55)
    dot(gx,gy,gr,radial(gx-gr*.35,gy-gr*.4,gr*1.5,P.mat0,P.mat1,P.mat2,P.mat3))
    dot(gx-gr*.32,gy-gr*.36,gr*.26,'#fffbe8',gr*.14,-.6)
    if(sin(t*2.3)>.7)lapLanh(gx-gr*.4,gy-gr*.45,gr*.35*(sin(t*2.3)-.7)/.3,1)
  }
  end()
}
// Ong ló vào góc khung để phản ứng (giống nhân vật trong bản mẫu), rồi lui ra
function ongLo(t,t0,t1,x,y,s,lat,dien){
  const v=out(sat((t-t0)/.35)),ra=S(t1-.3,t1,t)
  if(t<t0||ra>=1)return
  const len=(1-v)*360+ra*420,bob=8*sin(t*5)
  ong(x,y+len+bob,s,{t,lat,...dien(t-t0)})
}
function bongOng(x,y,s,a=.4){save(x,y,0,s,s*.28);fade(a);dot(0,0,150,radial(0,0,150,'#2a0a12aa','#2a0a1200'));end()}

// ───────────────────────── cảnh 1 · Tổ ong ─────────────────────────
const XUONG=1.62
function viTriOng(cam){const p=cam.pr(0,RO*cos(pi/6),0);return [p[0],p[1],cam.o.F/p[2]*.0043]}
function canhToOng(t){
  const s2=ST['Sáp'],day=S(s2-.65,s2,t),vi=moc(1,'vì'),e0=moc(1,'sáu')-.3
  const camO={tx:0,ty:.45+.55*day,D:mix(mix(8.4,6.9,S(0,s2,t)),2.4,day),p:.8+.2*day,yaw:-.1+.04*sin(t*.5),F:1500,cx:540,cy:1130}
  // đường bay của ong, tính so với chỗ đáp
  const u=S(.05,XUONG,t),uu=1-(1-u)*(1-u),lo=1-S(XUONG-.25,XUONG,t)
  const rx=(1-uu)*(1-uu)*760+2*(1-uu)*uu*620+26*sin(t*5.3)*lo,ry=(1-uu)*(1-uu)*-900+2*(1-uu)*uu*-90-30*abs(sin(t*4.1))*lo
  // máy quay bám theo ong (đi theo 40% quãng bay) và nghiêng theo cú lượn, rồi nghiêng nhẹ khi hỏi "Vì sao?"
  const roll=-.07*(1-out(u))+.012*bell(t,XUONG+.1,.15)+.035*S(vi-.15,vi+.35,t)*(1-day)
  const cam=mayQuay({...camO,cx:540-.4*rx,cy:1130-.4*ry,roll})
  const canh=sat((t-e0)/.12)*S(L1(1)+.9,L1(1)+.4,t)
  toOng3D(cam,t,{canh,sangGiua:.35*bell(t,e0+.75,.35)})
  // tia sáng chạy theo từng cạnh vừa sáng lên + số thứ tự
  if(t>e0){
    const top=[],dinh=[];for(let k=0;k<6;k++){const a=(k+.5)*pi/3;top.push(cam.pr(1.32*cos(a),1.32*sin(a),0));const b=k*pi/3;dinh.push(cam.pr(RO*cos(b),RO*sin(b),0))}
    for(let k=0;k<6;k++){
      const tk=e0+k*.12,u2=ramp(t,tk,tk+.15,L1(1)+.3,L1(1)+.6)
      const A=dinh[(k+4)%6],B=dinh[(k+5)%6],v=sat((t-tk)/.15)
      if(v>0&&v<1)lapLanh(mix(A[0],B[0],v),mix(A[1],B[1],v),26,1)
      if(t>tk+.15&&t<tk+.6)lapLanh((A[0]+B[0])/2,(A[1]+B[1])/2,34*(1-sat((t-tk-.15)/.45)),1)
      if(u2>0){const p=top[(k+4)%6];save(p[0],p[1],0,.6+.4*easeBack(u2));fade(u2);glow(0,0,60,'#ffd34a',.35);dot(0,0,30,'#26091fdd');ring(0,0,30,P.sap1,3);vt(String(k+1),0,13,36,P.sap1);end()}
    }
  }
  const [lx,ly,bs]=viTriOng(cam)
  const bx=lx+rx,by=ly+ry
  const bay=1-S(XUONG-.05,XUONG+.3,t),bep=bell(t,XUONG+.05,.07)
  bongOng(lx-10,ly+6,bs*(.6+.4*u),.35*u)
  // bụi phấn bung ra khi đáp
  noTung(lx,ly+4,sat((t-XUONG)/.8),21,{n:16,R:170*bs/.6,ry:.32,g:-30,cols:['#fff2c0','#ffe08a','#ffd36e'],co:.8})
  xungKich(lx,ly+6,sat((t-XUONG)/.6),'#fff3c0',160*bs/.6,8,.3)
  const nhin=t<XUONG?[.6,.5]:t<e0?[.2,.9]:t<vi-.1?[-.5+1.1*sat((t-e0)/.8),.95]:[.3,-.9]
  const hoi=S(vi-.1,vi+.2,t)
  ong(bx,by-96*bs,bs*(1+.25*(1-u)),{t,bay,nhin,chop:bell(t,2.5,.05),giot:1,goc:-.18*lo+roll,bep,
    cuoi:.6*(1-hoi),ngac:.35*bell(t,e0+.5,.35)+.45*hoi*(1-day),may:.5*bell(t,e0+.5,.4)+.9*hoi,dau:.14*hoi,chi:0})
  // dấu hỏi
  const hq=ramp(t,vi,vi+.2,s2-.5,s2-.2)
  if(hq>0){save(bx+150*bs,by-300*bs,.15*sin(t*6),.7+.3*easeBack(hq));fade(hq);glow(0,0,110,'#fff3c0',.35);dot(0,0,52,'#fff6dc');poly([-20,40,-38,74,8,46],'#fff6dc');vt('?',0,26,74,P.tim,'center',900);end()}
  phanHoa(t,46,7)
  tieuDe(['Vì sao tổ ong','là hình lục giác?'],540,300,96,S(.25,1,t)*S(s2-.2,s2-.6,t))
}

// ───────────────────────── cảnh 2 · Sáp ─────────────────────────
function canhSap(t){
  const s2=ST['Sáp'],s3=ST['Bài toán'],l=t-s2
  const vao=1-out(sat(l/.6)),ra=S(s3-.45,s3,t)
  const an=moc(3,'ăn'),chut=moc(3,'chút'),bong=chut,dat=moc(2,'đắt')
  // máy quay: lắc nhẹ, nghiêng, rồi bám theo vảy sáp rơi xuống
  const theo=S(bong,bong+1,t)
  save(540+30*sin(l*.5),960+ra*900-150*theo,.03*sin(l*.6)-.02*theo,1.08+.5*vao-.05*sat(l/5)+.1*theo);c.translate(-540,-960)
  // nền: tổ ong nhoè phía sau
  rect(-500,-500,W+1000,H+1000,grad(0,0,0,H,'#ffcf7f','#e88a2e','#5a2318'))
  let R=rnd(88)
  for(let i=0;i<26;i++){const x=R()*1400-160+t*8*(R()-.5),y=R()*1300-120,r=90+R()*120;save();fade(.13+.1*R());poly(hexPts(x,y,r,0).flat(),i%3?'#ffd06a':'#ff9a2e');end()}
  for(let i=0;i<14;i++){const x=R()*1300-100,y=R()*1100,r=40+R()*120;glow(x,y,r*1.6,'#fff1b0',.18)}
  // gờ tường sáp ô bên dưới
  const gy=1250
  poly([-300,gy-25,1400,gy-65,1400,gy+40,-300,gy+75],grad(0,gy-60,0,gy+70,'#fff2b8','#f7c25a','#e39a35'))
  poly([-300,gy+75,1400,gy+40,1400,H+700,-300,H+700],grad(0,gy+40,0,H,'#d98a2c','#8a3d16','#3a120b'))
  R=rnd(5);for(let i=0;i<40;i++){const x=R()*1200-60;c.beginPath();c.moveTo(x,gy+60+R()*20);c.lineTo(x+R()*30-15,gy+260+R()*400);pen('#ffd88a22',3+R()*6)}
  // mật nhỏ giọt từ mép gờ: chảy dài ra, phình giọt, rơi
  R=rnd(77)
  for(let i=0;i<5;i++){
    const x=80+i*230+40*R(),chuky=2.2+R(),ph=R()*chuky,v=mod(t+ph,chuky)/chuky,y0=gy+62-x*.03
    const dai=v<.75?20+150*ss(v/.75):170,roi=v<.75?0:(v-.75)/.25
    c.beginPath();c.moveTo(x-9,y0);c.quadraticCurveTo(x-4,y0+dai*.6,x,y0+dai);c.quadraticCurveTo(x+4,y0+dai*.6,x+9,y0);c.closePath();fill(grad(x,y0,x,y0+dai,'#ffc93380','#ff9a0aee'))
    const gyy=y0+dai+(v<.75?0:roi*roi*500),gr=13+5*ss(sat(v/.75))
    dot(x,gyy,gr,radial(x-gr*.3,gyy-gr*.3,gr*1.5,P.mat0,P.mat1,P.mat2));dot(x-gr*.3,gyy-gr*.35,gr*.28,'#fffbe8cc')
  }
  const quet=ramp(t,L0(2),L0(2)+.3,L0(2)+1.1,L0(2)+1.5),qx=mix(-100,1200,sat((t-L0(2))/1.4))
  if(quet>0){save();fade(quet);c.globalCompositeOperation='lighter';poly([qx-160,gy-60,qx+40,gy-70,qx-20,gy+80,qx-220,gy+90],'#fff3c055');end()}
  // chú ong cận cảnh
  const bx=470,by=gy-20-96*1.7
  const hut=sat((t-an+.1)/(chut-an-.4)),nhai=t>an&&t<chut-.15?1:0
  // dòng giọt mật bay vào miệng, mỗi giọt có vệt đuôi và giọt con
  const mx=bx+140*1.7,my=by+20*1.7
  const viTri=(i,tt)=>{const ti=an-.15+i*(chut-an-.5)/22,v=sat((tt-ti)/.55),sx=-70,sy=430+(i*67)%380
    return [mix(sx+sat((tt-ti+1.2)/1.2)*220,mx,out(v)),mix(sy+40*sin(i),my,out(v))+(1-v)*20*sin(tt*4+i),v,ti]}
  for(let i=0;i<22;i++){
    const [gx,gyy,v,ti]=viTri(i,t)
    if(t<ti-1.2||v>=1)continue
    const r=(i%3?24:34)*(1-.6*v)
    for(let j=4;j>=1;j--){const [ox,oy]=viTri(i,t-j*.035);dot(ox,oy,r*(1-j*.2),'rgba(255,190,40,'+(.22-j*.04).toFixed(2)+')')}
    glow(gx,gyy,r*3,'#ffc22e',.4);dot(gx,gyy,r,radial(gx-r*.3,gyy-r*.4,r*1.5,P.mat0,P.mat1,P.mat2,P.mat3));dot(gx-r*.3,gyy-r*.35,r*.25,'#fffbe8',r*.13,-.6)
    if(i%2)dot(gx-r*1.6,gyy+r*.9,r*.28,P.mat1)
  }
  // diễn xuất: nhìn tường → lo lắng vì sáp đắt → ăn ngon lành → rặn → thất vọng nhìn vảy sáp tí xíu
  const loLang=ramp(t,dat-.2,dat+.1,an-.1,an+.1),thatVong=S(bong+.35,bong+.7,t),ran=ramp(t,chut-.45,chut-.3,chut,chut+.1)
  ong(bx,by+5*sin(t*2.4),1.7*(1+.01*sin(t*2.4)),{t,bay:0,
    nhin:t<dat-.2?[.3,.9]:t<an?[.75,.05]:t<bong?[.9,.1]:[-.3,1],
    mieng:nhai*(.5+.5*abs(sin(t*9))),phat:.9*hut*(1-S(bong+.3,bong+1.2,t)),giot:0,
    chop:max(bell(t,L0(2)+.9,.05),.85*ran),tay:0,bep:.6*bell(t,chut+.02,.07),
    may:-.9*loLang-.6*ran-.8*thatVong,vui:nhai&&t>an+.35?1:0,cuoi:.4*(1-loLang)*(1-thatVong)-.7*thatVong,ma:.45+.4*nhai,dau:-.1*thatVong})
  // vảy sáp nhỏ xíu rơi ra từ bụng
  const vs=sat((t-bong)/.9)
  let fx=0,fy=0
  if(t>bong-.05){
    fx=bx-120*1.7+60*vs;fy=by+70*1.7+mix(0,150,out(vs))
    noTung(fx,fy,sat((t-bong)/.6),61,{n:10,R:110,cols:['#fffbe8','#fff3c0'],co:.6})
    glow(fx,fy,70,'#fff6d0',.55*(1-.5*vs));save(fx,fy,t*1.5,1.2);poly(ngPts(5,0,0,15,.3).flat(),'#fff8dde6');poly(ngPts(5,-2,-2,8,.3).flat(),'#ffffff');end()
    lapLanh(fx+14,fy-14,16+6*sin(t*7),.9)
  }
  end()
  // các nhãn: chữ to ở trên, nhãn có đường dẫn gắn vào vật
  const hx=(x,y)=>{const k=1.08+.5*vao-.05*sat(l/5)+.1*theo,a=.03*sin(l*.6)-.02*theo,X=(x-540)*k,Y=(y-960)*k;return [540+30*sin(l*.5)+X*cos(a)-Y*sin(a),960+ra*900-150*theo+X*sin(a)+Y*cos(a)]}
  nhan(540,330,'Tường tổ = SÁP ONG',ramp(t,L0(2)+.15,L0(2)+.45,dat-.3,dat),P.sap1,54)
  nhan(540,330,'SÁP RẤT ĐẮT',ramp(t,dat-.1,dat+.2,s3-.6,s3-.3),P.doo,64)
  {const [px,py]=hx(930,gy-50);nhanDan(t,L0(2)+.35,dat+.2,px,py,760,1560,'TƯỜNG SÁP',P.sap0)}
  {const [px,py]=hx(250,700);nhanDan(t,an+.1,bong,px,py,300,520,'RẤT NHIỀU MẬT',P.mat1)}
  if(t>bong){const [px,py]=hx(fx,fy);nhanDan(t,bong+.25,s3-.35,px,py,300,1640,'MỘT CHÚT SÁP',P.sap0)}
  phanHoa(t,30,11,.8)
}

// ───────────────────────── cảnh 3–5 · Bài toán, ô tròn, bỏ phí ─────────────────────────
function oMeo(n,m,phase){ // ô méo diện tích 1 cm², m=0 thành hình tròn
  let p=[]
  for(let i=0;i<n;i++){const a=i/n*tau;p.push([a,1+m*(.24*sin(2*a+phase)+.15*sin(3*a+1.3+phase*.6)+.07*sin(5*a+.4))])}
  let A=0;for(let i=0;i<n;i++){const [a,r]=p[i],[,r2]=p[(i+1)%n];A+=.5*r*r2*sin(tau/n)}
  const k=1/sqrt(A),pts=p.map(([a,r])=>[r*k*cos(a),r*k*sin(a)])
  let per=0;for(let i=0;i<n;i++){const [x,y]=pts[i],[x2,y2]=pts[(i+1)%n];per+=hypot(x2-x,y2-y)}
  return {pts,per}
}
function canhTron(t){
  const s3=ST['Bài toán'],s4=ST['Ô tròn'],imp=LOI.impact,s6=ST['Ghép góc']
  const xep=moc(5,'xếp'),thu=L0(5)
  const k=mix(260,120,S(xep-.15,xep+.7,t))*(1+.6*(1-out(sat((t-s3)/.45))))*(1+.09*S(imp,s6,t))
  const lac=imp<t?16*exp(-(t-imp)*7)*sin((t-imp)*70):0
  nen2D(t)
  save(540+lac,900+lac*.5)
  const ra=S(s6-.3,s6,t);fade(1-ra);c.scale(1-.3*ra,1-.3*ra)
  // vùng hở: hiện bằng màu san hô phía sau các ô tròn
  const d=2*SIDE.r
  const pos=[];for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++){if(abs(q)<=2&&abs(r)<=2&&abs(q+r)<=2)pos.push([q,r])}
  const hoP=sat((t-imp)/.12)
  if(hoP>0)glow(0,0,2.8*d*k,'#ff5a4a',hoP*.4*(.5+.5*bell(t,imp+.2,.4)))
  const m=1-S(thu-.1,moc(5,'tròn')+.35,t),blob=oMeo(96,m,t*.6)
  for(const [q,r] of pos){
    const giua=q===0&&r===0,ring=max(abs(q),abs(r),abs(q+r))
    const ti=giua?s3:xep+(ring-1)*.36+(q*3+r*7&7)*.035
    const v=sat((t-ti)/.3);if(v<=0)continue
    const x=d*(q+r/2)*k,y=d*r*sqrt(3)/2*k,rr=SIDE.r*k
    const roi=(1-out(v))*.45,sc=(giua?1+roi:.55+.45*easeBack(v))+(giua?0:.012*sin(t*3.2+q*1.3+r*2.1)*(1-hoP))
    const pts=giua?blob.pts.map(([px,py])=>[x+px*k*sc,y+py*k*sc]):null
    const ve=giua?sat((t-s3)/.3):1
    const ww=mix(8,14,k/260)
    oSap(giua?duongDa(pts):duongTron(x,y,rr*sc-ww*.55),{bong:.32*(1-hoP),ww,mat:giua?sat((t-s3-.25)/.8)*1:v,cx:x,cy:y,r:rr,day:giua?6:2.5,tuong:ve,sang:giua?.6*bell(t,moc(4,'chứa')+.3,.45):0})
    if(!giua&&v>0&&v<1)lapLanh(x+rr*.5,y-rr*.5,22*sin(pi*v),1)
    // ô tròn vừa thành hình: viền phát sáng xanh bạc hà trong lúc đếm độ dài tường
    if(giua)neon(duongTron(x,y,rr*sc+ww*.9),P.bac,4,ramp(t,moc(5,'tròn')+.1,moc(5,'tròn')+.4,xep,xep+.3)*(m<.05?1:0))
  }
  if(hoP>0){
    // khe hở = (lục giác bao ngoài) trừ (các ô tròn)
    const hex=hexPts(0,0,2*d*k,pi/6),rr=SIDE.r*k,nhay=.88+.12*sin((t-imp)*9)
    c.save();c.beginPath();hex.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.clip()
    c.beginPath();c.rect(-W,-H,2*W,2*H);for(const [q,r] of pos){const x=d*(q+r/2)*k,y=d*r*sqrt(3)/2*k;c.moveTo(x+rr,y);c.arc(x,y,rr,0,tau)}c.clip('evenodd')
    save();fade(hoP*nhay);rect(-W,-H,2*W,2*H,'#ff3424');end()
    for(let i=-40;i<40;i++){c.beginPath();c.moveTo(i*26-900,-900);c.lineTo(i*26+900,900);pen('#ff9c8840',5)}
    c.restore()
    // các khe đỏ nhấp nháy lần lượt
    for(const [q,r] of pos){const x=d*(q+r/2)*k,y=d*r*sqrt(3)/2*k;for(const sg of [1,-1]){const gx=x+d*k/2,gy=y+sg*d*k*sqrt(3)/6,f=.5+.5*sin((t-imp)*6-q*1.3-r*.9+sg);if(max(abs(gx),abs(gy))<2*d*k*.8)glow(gx,gy,d*k*.35,'#ff5a4a',hoP*.45*f)}}
  }
  // va chạm: sóng xung kích, mảnh văng
  xungKich(0,0,sat((t-imp)/.7),'#ff8a6a',900,20)
  noTung(0,0,sat((t-imp)/1.1),99,{n:26,R:620,cols:['#ff5a4a','#ff9a6a','#ffd0a0'],g:260,co:.9,sao:5})
  end()
  if(t>imp&&t<imp+.4){save();fade(.5*(1-(t-imp)/.4));c.globalCompositeOperation='lighter';rect(-500,-500,W+1000,H+1000,'#ffe2c8');end()}
  // chữ
  const per=m>0||t<thu?blob.per:PER.tron
  nhan(540,330,'CHỨA NHIỀU MẬT NHẤT',ramp(t,moc(4,'chứa')-.1,moc(4,'chứa')+.2,thu-.3,thu),P.mat1,52)
  const tu=ramp(t,moc(4,'tốn')-.1,moc(4,'tốn')+.2,xep,xep+.3)
  nhan(540,1360,'TỐN ÍT TƯỜNG NHẤT',tu*(t<thu?1:0),P.hong,52)
  if(tu>0){save();fade(tu);vt('Tường: '+fmt(per)+' cm',540,1480,60,m<.02?P.bac:P.kem,'center',800,10);end()}
  nhan(540,1360,'Ô TRÒN: TƯỜNG NGẮN NHẤT',ramp(t,moc(5,'ngắn')-.1,moc(5,'ngắn')+.2,xep,xep+.3),P.bac,48)
  nhan(540,330,'XẾP CẠNH NHAU…',ramp(t,xep,xep+.3,imp-.15,imp),P.kem,52)
  const bo=ramp(t,imp+.05,imp+.25,s6-.4,s6-.1)
  if(bo>0){save(540,1450+lac,0,.85+.15*easeBack(bo)+.08*bell(t,imp+.15,.1));fade(bo);glow(0,-60,300,'#ff5a4a',.35);vt('≈ 9%',0,0,170,P.doo,'center',900,24);vt('diện tích bị bỏ phí',0,82,52,P.kem,'center',800,10);end()}
  // nhãn chỉ vào một khe hở
  {const kk=k*(1-.3*ra),dk=d*kk;nhanDan(t,imp+.45,s6-.45,540+lac+dk/2,900+lac*.5-dk*sqrt(3)/6,860,500,'KHE HỞ',P.doo)}
  // chú ong ló vào, sửng sốt rồi tiếc rẻ
  ongLo(t,imp+.1,s6-.25,900,1700,.95,-1,l=>({nhin:[.55,-.7],ngac:1-S(1.2,1.6,l),may:1-1.8*S(1.2,1.6,l),cuoi:-.7*S(1.2,1.6,l),bep:.5*bell(l,.15,.08),reo:.35*(1-S(.8,1.2,l))}))
}

// ───────────────────────── cảnh 6 · Ghép góc ─────────────────────────
function hinhQuanhDinh(n,canh,soManh,x,y,tg,t,vao=.18){
  const goc=(n-2)*pi/n,Rn=canh/(2*sin(pi/n))
  for(let j=0;j<soManh;j++){
    const v=sat((t-tg-j*.07)/vao);if(v<=0)continue
    const b=-pi/2+j*goc+goc/2,xa=(1-out(v))*260,cx=x+(Rn+xa)*cos(b),cy=y+(Rn+xa)*sin(b)
    const pts=ngPts(n,cx,cy,Rn,b+pi)
    oSap(duongDa(pts),{ww:9,mat:.95*v,cx,cy,r:Rn,day:5,tuong:v})
  }
}
function dongHo(x,y,r,gocDu,u,thieu=0){
  if(u<=0)return
  save(x,y);fade(u)
  arc(0,0,r,0,tau,'#ffffff22',12)
  for(let i=0;i<36;i++){const a=i*tau/36,L=i%9?10:22;c.beginPath();c.moveTo((r+16)*cos(a),(r+16)*sin(a));c.lineTo((r+16+L)*cos(a),(r+16+L)*sin(a));pen('#ffffff44',3)}
  if(gocDu>.01){neon(()=>{c.beginPath();c.arc(0,0,r,-pi/2,-pi/2+gocDu)},P.bac,9);const e=-pi/2+gocDu;lapLanh(r*cos(e),r*sin(e),22,1)}
  if(thieu>0){neon(()=>{c.beginPath();c.arc(0,0,r,-pi/2+gocDu,3*pi/2)},P.doo,8+4*thieu,.6+.4*sin(TT*12));glow(r*cos(-pi/2+gocDu+.3),r*sin(-pi/2+gocDu+.3),80,'#ff5a4a',.6*thieu)}
  end()
}
function canhGoc(t){
  const s6=ST['Ghép góc'],s7=ST['So tường'],l8=L0(8)
  nen2D(t)
  // phần A · ba ngũ giác không khít
  const tA=L0(7),so=moc(7,'360'),vo=so+.75,roi=S(vo,vo+.9,t),hetA=S(l8-.2,l8+.2,t)
  if(hetA<1){
    save(0,0);fade(1-hetA)
    const x=540,y=900
    save(x,y+roi*roi*900,roi*.5);c.translate(-x,-y)
    for(let j=0;j<3;j++){
      const ti=tA+.15+j*.42,v=sat((t-ti)/.3);if(v<=0)continue
      const goc=.6*pi,Rn=170/(2*sin(pi/5)),b=-pi/2+j*goc+goc/2,xa=(1-out(v))*300,cx=x+(Rn+xa)*cos(b),cy=y+(Rn+xa)*sin(b)
      const run=t>vo?6*sin(t*60)*exp(-(t-vo)*3):0
      oSap(duongDa(ngPts(5,cx+run,cy,Rn,b+pi)),{ww:10,mat:.95*v,cx,cy,r:Rn,day:6})
    }
    end()
    const du=sat((t-tA-.15)/.42)*.6*pi+sat((t-tA-.57)/.42)*.6*pi+sat((t-tA-.99)/.42)*.6*pi
    dongHo(x,y,330,du,ramp(t,s6,s6+.3,vo,vo+.4),sat((t-so+.1)/.3))
    // khe 36° giữa hai ngũ giác: tô đỏ nhấp nháy, rồi vỡ vụn
    const kh=ramp(t,so-.05,so+.2,vo,vo+.15)
    if(kh>0){const a1=-pi/2+1.8*pi,a2=1.5*pi;save();fade(kh*(.55+.45*sin(t*14)));c.beginPath();c.moveTo(x,y);c.arc(x,y,300,a1,a2);c.closePath();fill('#ff3424aa');end();neon(()=>{c.beginPath();c.moveTo(x+300*cos(a1),y+300*sin(a1));c.lineTo(x,y);c.lineTo(x+300*cos(a2),y+300*sin(a2))},P.doo,5,kh)}
    noTung(x,y,sat((t-vo)/1.2),17,{n:22,R:520,cols:['#ffd56e','#f2a52e','#b9641b'],g:700,co:1.3,sao:6})
    xungKich(x,y,sat((t-vo)/.6),'#ffd56e',520,14)
    nhan(540,330,'3 × 108° = 324°',ramp(t,so-.2,so+.1,vo+.3,vo+.6),P.kem,56)
    nhanDan(t,so+.1,l8-.3,x-.31*170,y-.95*170,300,500,'HỞ 36°',P.doo,44)
    nhan(540,1400,'Không khít!',ramp(t,vo,vo+.3,l8-.3,l8),P.doo,54)
    nhan(540,330,'Góc quanh một điểm = 360°',ramp(t,tA+.2,tA+.5,so-.3,so-.1),P.bac,50)
    end()
  }
  // phần B · ba đa giác đều lát kín
  const B=S(l8-.1,l8+.3,t)
  if(B>0){
    const mo=S(s7-.7,s7,t)
    save();fade(B*(1-S(s7-.15,s7,t)))
    nhan(540,300,'CHỈ BA HÌNH LÁT KÍN ĐƯỢC',ramp(t,l8+.1,l8+.4,s7-.5,s7-.2),P.sap1,50)
    // dàn đa giác đều 3→8 cạnh; ngũ, thất, bát giác bị gạch
    const pv=ramp(t,l8+.05,l8+.35,moc(8,'tam')-.55,moc(8,'tam')-.3),loai=sat((t-moc(8,'ba'))/.25)
    if(pv>0)[3,4,5,6,7,8].forEach((n,i)=>{
      const x=[240,540,840][i%3],y=(i<3?760:1120)+7*sin(t*2.2+i*1.1),v=sat(pv*1.5-i*.08),ok=n===3||n===4||n===6
      if(v<=0)return
      save(x,y,0,.6+.4*easeBack(v));fade(v*(ok?1:1-.55*loai))
      oSap(duongDa(ngPts(n,0,0,92,-pi/2)),{ww:9,mat:.9,cx:0,cy:0,r:92,day:5})
      end()
      save(x,y);fade(v)
      vt(['tam giác','hình vuông','ngũ giác','lục giác','thất giác','bát giác'][i],0,150,38,ok?P.kem:'#ffffff88','center',700)
      fade(loai)
      if(ok){neon(()=>{c.beginPath();c.arc(0,0,118,-pi/2,-pi/2+tau*out(loai))},P.bac,6);if(loai<1)lapLanh(118*cos(-pi/2+tau*loai),118*sin(-pi/2+tau*loai),20,1)}
      else neon(()=>{const k=out(loai);c.beginPath();c.moveTo(-62,-62);c.lineTo(-62+124*k,-62+124*k);c.moveTo(62,-62);c.lineTo(62-124*k,-62+124*k)},P.doo,11)
      end()
    })
    const rows=[[3,6,'6 × 60°',moc(8,'tam')-.25,600],[4,4,'4 × 90°',moc(8,'vuông')-.3,1000],[6,3,'3 × 120°',moc(8,'lục')-.25,1400]]
    for(const [n,so,nhanS,tg,y] of rows){
      const lat=sat((t-tg-.25)/.25)
      c.save();c.beginPath();c.rect(0,y-190,W,380);c.clip()
      if(mo>0)ludoLat(n,y,mo,t)
      hinhQuanhDinh(n,n===3?120:n===4?112:104,so,300,y,tg,t)
      const qv=sat((t-tg-.3)/.6);if(qv>0&&qv<1){save();c.globalCompositeOperation='lighter';fade(sin(pi*qv)*.35);const qx=mix(0,900,qv);poly([qx-50,y-200,qx+20,y-200,qx-60,y+200,qx-130,y+200],'#fff3c0');end()}
      if(lat>0&&lat<1)lapLanh(300,y,40*sin(pi*lat),1)
      c.restore()
      if(lat>0){save(780,y,0,.8+.2*out(lat));fade(lat*(1-mo));vt(nhanS,0,-6,72,P.kem,'center',900,12);vt('= 360° ✓',0,66,48,P.bac,'center',800,8);end()}
    }
    end()
  }
}
function ludoLat(n,y,u,t){
  // trải rộng mẫu lát quanh đỉnh thành cả một dải
  save();fade(u)
  const cx=300,sc=1
  if(n===4){const a=112;for(let i=-6;i<=6;i++)for(let j=-2;j<=1;j++){const x=cx+i*a,yy=y+j*a;if(abs(x-cx)>u*900)continue;oSap(duongDa([[x,yy],[x+a,yy],[x+a,yy+a],[x,yy+a]]),{ww:8,mat:.9,cx:x+a/2,cy:yy+a/2,r:a/2,day:4})}}
  else if(n===3){const a=120,h=a*sqrt(3)/2;for(let i=-10;i<=10;i++)for(let j=-2;j<=1;j++){const x=cx+i*a/2,yy=y+j*h,up=(i+j)&1;if(abs(x-cx)>u*900)continue;const p=up?[[x,yy],[x+a/2,yy+h],[x-a/2,yy+h]]:[[x-a/2,yy],[x+a/2,yy],[x,yy+h]];oSap(duongDa(p),{ww:8,mat:.9,cx:x,cy:yy+h/2,r:a/2,day:4})}}
  else{const s=104;for(let q=-6;q<=6;q++)for(let r=-2;r<=2;r++){const x=cx+1.5*s*q,yy=y+sqrt(3)*s*(r+(q&1)/2)-sqrt(3)*s/2;if(abs(x-cx)>u*900)continue;oSap(duongDa(hexPts(x,yy,s)),{ww:8,mat:.9,cx:x,cy:yy,r:s,day:4})}}
  end()
}

// ───────────────────────── cảnh 7–8 · So tường ─────────────────────────
const KS=200,KB=100,Y0=620,YB=880
function hinhSo(i){
  const xs=[190,540,890][i]
  if(i===0){const a=SIDE.tri*KS,h=a*sqrt(3)/2;return {x:xs,pts:[[xs,Y0-h*2/3],[xs+a/2,Y0+h/3],[xs-a/2,Y0+h/3]]}}
  if(i===1){const a=KS/2;return {x:xs,pts:[[xs-a,Y0-a],[xs+a,Y0-a],[xs+a,Y0+a],[xs-a,Y0+a]]}}
  return {x:xs,pts:hexPts(xs,Y0,SIDE.hex*KS)}
}
function chuVi(pts){ // điểm bắt đầu: giữa cạnh dưới cùng, đi vòng
  let ys=pts.map(p=>p[1]),ymax=max(...ys),idx=pts.findIndex((p,i)=>abs(p[1]-ymax)<1&&abs(pts[(i+1)%pts.length][1]-ymax)<1)
  if(idx<0)idx=pts.findIndex(p=>p[1]===ymax)
  const n=pts.length,a=pts[idx],b=pts[(idx+1)%n],start=[(a[0]+b[0])/2,(a[1]+b[1])/2]
  const seq=[start];for(let k=1;k<=n;k++)seq.push(pts[(idx+k)%n]);seq.push(start)
  const out=[[...seq[0],0]];let s=0
  for(let k=1;k<seq.length;k++){const [x1,y1]=seq[k-1],[x2,y2]=seq[k],L=hypot(x2-x1,y2-y1),m=Math.ceil(L/6);for(let j=1;j<=m;j++){s+=L/m;out.push([x1+(x2-x1)*j/m,y1+(y2-y1)*j/m,s])}}
  return out
}
function canhSo(t){
  const s7=ST['So tường'],s9=ST['Dùng chung'],a1=moc(9,'cùng')
  const tu=[moc(10,'4,56')-.3,moc(10,'cần',1)-.25,moc(11,'3,72')-.35],ten=[PER.tri,PER.sq,PER.hex],chu=['4,56 cm','4 cm','3,72 cm']
  const thang=moc(11,'3,72')+.35,ra=S(s9-.45,s9,t)
  nen2D(t)
  save(540,960,0,(1-.15*ra)*(1+.035*S(s7,s9,t)));c.translate(-540,-960);fade(1-ra)
  const hexLen=PER.hex*KB
  for(let i=0;i<3;i++){
    const {x,pts}=hinhSo(i),v=sat((t-s7-i*.08)/.28);if(v<=0)continue
    const pr=sat((t-tu[i])/.85)
    // mật giữ nguyên, tường bóc ra thành thanh thẳng
    oSap(duongDa(pts),{ww:12,mat:.95*out(v),cx:x,cy:Y0,r:110,day:7,tuong:1-sat(pr*3),sang:i===2?.5*bell(t,thang,.4):0})
    if(pr>0){
      const pc=chuVi(pts),P0=pc.at(-1)[2]
      c.beginPath()
      pc.forEach(([px,py,s],j)=>{const w=S(0,1,pr*1.5-s/P0*.5),tx=x,ty=YB+s/P0*ten[i]*KB;const X=mix(px,tx,w),Y=mix(py,ty,w);j?c.lineTo(X,Y):c.moveTo(X,Y)})
      pen(P.sap3,18);c.stroke();c.strokeStyle=i===2&&t>thang?P.sap1:P.sap2;c.lineWidth=13;c.stroke();c.strokeStyle='#fff6d2aa';c.lineWidth=3;c.stroke()
      if(i===2&&t>thang)glow(x,YB+hexLen/2,260,'#ffd34a',.35+.2*sin(t*5))
      const lu=sat((pr-.8)/.2),ye=YB+ten[i]*KB
      if(lu>0){
        neon(()=>{c.beginPath();c.moveTo(x,YB);c.lineTo(x,ye)},i===2&&t>thang?P.bac:P.sap1,5,lu*(i===2&&t>thang?.9+.1*sin(t*6):.55))
        glow(x,ye,60,i===2?'#7ef2cf':'#ffd34a',.7*lu);dot(x,ye,10*lu,'#fffdf0')
        if(lu<1)lapLanh(x,ye,30*sin(pi*lu),1)
      }
      if(pr>0&&pr<.95){const pc2=chuVi(pts),j=round(sat(pr*1.15)*(pc2.length-1));if(pc2[j])lapLanh(pc2[j][0],pc2[j][1],18,.8)}
      if(lu>0){save(x,YB+ten[i]*KB+66,0,.8+.2*out(lu));fade(lu);vt(chu[i],0,0,54,i===2?P.bac:P.kem,'center',900,10);end()}
    }
    if(v>0){save(x,Y0+18);fade(ramp(t,moc(9,'1')-.1,moc(9,'1')+.2,tu[i],tu[i]+.3));vt('1 cm²',0,0,44,P.toi,'center',900);end()}
  }
  // thước đo bên trái: vạch từng cm
  const th=ramp(t,tu[0]-.2,tu[0]+.2,s9-.4,s9)
  if(th>0){save();fade(th);c.beginPath();c.moveTo(62,YB);c.lineTo(62,YB+4.8*KB);pen('#ffffff55',3)
    for(let j=0;j<=4;j++){const y=YB+j*KB;c.beginPath();c.moveTo(48,y);c.lineTo(80,y);pen('#ffffff99',4);vt(String(j),30,y+12,30,'#ffffffaa','center',700)}
    for(let j=0;j<9;j++){const y=YB+(j+.5)*KB/2;c.beginPath();c.moveTo(56,y);c.lineTo(70,y);pen('#ffffff55',3)}
    vt('cm',62,YB-24,28,'#ffffffaa','center',700);end()}
  // đường so: mức của lục giác, phần tường tốn thêm tô đỏ
  const so=ramp(t,thang,thang+.3,s9-.4,s9)
  if(so>0){
    save();fade(so);c.setLineDash([18,14]);c.beginPath();c.moveTo(80,YB+hexLen);c.lineTo(1000,YB+hexLen);pen('#ffffffaa',4);c.setLineDash([])
    end()
    // phần tường tốn thêm: vạch đỏ đặc (vẽ thường, không cộng sáng, để không bị ánh vàng nuốt mất)
    for(const i of [0,1]){const x=[190,540][i],k=out(sat((t-thang-.15-.15*i)/.35)),y2=YB+hexLen+(ten[i]-PER.hex)*KB*k;if(k>0){save();fade(so);glow(x,(YB+hexLen+y2)/2,70,'#ff3b2e',.6);c.beginPath();c.moveTo(x,YB+hexLen);c.lineTo(x,y2);pen('#7a0d1a',20);pen('#ff3b2e',14);pen('#ffc0b0',4);end()}}
  }
  end()
  // dấu đóng: sóng xung kích và sao bung
  xungKich(540,280,sat((t-thang)/.6),'#7ef2cf',620,14)
  noTung(540,280,sat((t-thang)/1),23,{n:20,R:460,cols:['#7ef2cf','#fff3b0','#ffd34a'],co:.9,sao:3})
  nhan(540,300,'CÙNG DIỆN TÍCH 1 cm²',ramp(t,a1-.1,a1+.2,tu[0]+.6,tu[0]+.9),P.mat1,52)
  nhan(540,300,'TƯỜNG CẦN BAO NHIÊU?',ramp(t,tu[0]+.7,tu[0]+1,thang-.3,thang),P.kem,50)
  const st=ramp(t,thang-.05,thang+.15,s9-.45,s9-.15)
  if(st>0){save(540,300,-.04,1+.25*(1-out(sat((t-thang)/.2))));fade(st);vt('LỤC GIÁC',0,0,104,P.sap1,'center',900,16);vt('ít tường nhất',0,78,58,P.kem,'center',800,10);end()}
  nhan(540,1500,'−7% so với hình vuông · −18% so với tam giác',ramp(t,thang+.4,thang+.7,s9-.45,s9-.15),P.bac,38)
  // chú ong ló vào reo mừng
  ongLo(t,thang-.05,s9,175,1700,.9,1,l=>({vui:1,cuoi:1,reo:1,may:.7,bep:.4*bell(l,.12,.08),ma:.8}))
  if(t>thang+.4&&t<s9-.3)for(let i=0;i<4;i++){const v=mod(t*1.3+i*.25,1);lapLanh(120+90*cos(i*1.9),1470-160*v-30*i,20*sin(pi*v),1)}
}

// ───────────────────────── cảnh 9 · Dùng chung ─────────────────────────
function canhChung(t){
  const s9=ST['Dùng chung'],s10=ST['Chứng minh'],l=t-s9,R0=92,tw=moc(12,'tường'),hai=moc(12,'hai')
  nen2D(t)
  const sc=1.12-.2*S(s9,s10,t)
  save(540,930,.05*sin(l*.4),sc)
  const cells=[];for(let q=-6;q<=6;q++)for(let r=-6;r<=6;r++){const s=-q-r,ring=max(abs(q),abs(r),abs(s));if(ring<=5)cells.push([q,r,ring])}
  for(const [q,r,ring] of cells){
    const v=sat((l-.05-ring*.26)/.3);if(v<=0)continue
    const x=1.5*R0*q,y=sqrt(3)*R0*(r+q/2),ss=.6+.4*easeBack(v)
    const chon=(q===0&&r===0)||(q===1&&r===0)
    oSap(duongDa(hexPts(x,y,R0*ss)),{ww:9,mat:.92*v,cx:x,cy:y,r:R0,day:5,sang:chon?.9*bell(t,hai+.25,.35):0})
  }
  // xung sáng chạy dọc mạng tường
  {let R=rnd(57);const am=sat((l-1.2)/.5)*(1-ramp(t,tw-.2,tw+.1,s10-.4,s10))
  if(am>0)for(let i=0;i<16;i++){const q=floor(R()*9)-4,r=floor(R()*9)-4,k=floor(R()*6),sp=.7+R(),ph=R();if(abs(q+r)>4)continue
    const pts=hexPts(1.5*R0*q,sqrt(3)*R0*(r+q/2),R0),a=pts[k],b=pts[(k+1)%6],v=mod(t*sp+ph,1)
    save();fade(am*sin(pi*v));glow(mix(a[0],b[0],v),mix(a[1],b[1],v),36,'#fff3b0',.9);dot(mix(a[0],b[0],v),mix(a[1],b[1],v),5,'#ffffff');end()}}
  // bức tường chung giữa hai ô: làm tối phần còn lại, chỉ sáng hai ô kề nhau
  const g=ramp(t,tw-.2,tw+.1,s10-.4,s10)
  if(g>0){
    save();fade(g*.6);rect(-2400,-2400,4800,4800,'#14061a');end()
    for(const [q,r] of [[0,0],[1,0]]){const x=1.5*R0*q,y=sqrt(3)*R0*(r+q/2);save();fade(g);oSap(duongDa(hexPts(x,y,R0)),{ww:9,mat:.95,cx:x,cy:y,r:R0,day:5,sang:.9*bell(t,hai+.25,.35)});end()}
    const p1=hexPts(0,0,R0)[0],p2=hexPts(0,0,R0)[1],mx=(p1[0]+p2[0])/2,my=(p1[1]+p2[1])/2,nx=cos(pi/6),ny=sin(pi/6)
    save();fade(g);neon(()=>{c.beginPath();c.moveTo(p1[0],p1[1]);c.lineTo(p2[0],p2[1])},'#ffe066',9+2*sin(t*8));glow(mx,my,150,'#ffe066',.7)
    for(let i=0;i<3;i++){const v=mod(t*.9+i/3,1);lapLanh(mix(p1[0],p2[0],v),mix(p1[1],p2[1],v),16*sin(pi*v),1)}
    const v=sat((t-hai)/.3)
    if(v>0)for(const d of [-1,1]){const a=24,b=24+46*out(v),tx=mx+d*nx*b,ty=my+d*ny*b,ax=d*nx,ay=d*ny;c.beginPath();c.moveTo(mx+d*nx*a,my+d*ny*a);c.lineTo(tx,ty);pen(P.bac,9);poly([tx+ax*18,ty+ay*18,tx-ay*13,ty+ax*13,tx+ay*13,ty-ax*13],P.bac)}
    end()
  }
  end()
  nhan(540,330,'1 BỨC TƯỜNG = 2 Ô',ramp(t,tw-.1,tw+.2,s10-.45,s10-.15),P.bac,58)
  {const a=.05*sin(l*.4),X=69*sc,Y=39.8*sc;nhanDan(t,tw+.15,s10-.45,540+X*cos(a)-Y*sin(a),930+X*sin(a)+Y*cos(a),800,1290,'TƯỜNG CHUNG','#ffe066')}
}

// ───────────────────────── cảnh 10 · Chứng minh ─────────────────────────
function doanCong(x1,y1,x2,y2,A){
  // cạnh hình chữ S: lồi bên này bao nhiêu thì lõm bên kia bấy nhiêu, nên các ô vẫn bằng diện tích
  const dx=x2-x1,dy=y2-y1,L=hypot(dx,dy),nx=-dy/L,ny=dx/L,p=[]
  for(let j=0;j<=24;j++){const u=j/24,o=A*L*sin(tau*u);p.push([x1+dx*u+nx*o,y1+dy*u+ny*o])}
  return p
}
function doDaiCong(A){const p=doanCong(0,0,1,0,A);let s=0;for(let i=1;i<p.length;i++)s+=hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return s}
function canhChungMinh(t){
  const s10=ST['Chứng minh'],s11=ST['Trở về'],nam=moc(13,'1999'),cong=L0(14),R0=118,l=t-s10
  const A=.16*S(cong+.2,cong+1.1,t)*S(L1(14)+.2,L1(14)-.6,t)
  nen2D(t,.5,.85)
  const rot=.03*sin(t*.2)-.025*S(cong,cong+1.4,t),sc=1+.07*S(s10,s11,t)
  const hx=(x,y)=>[540+(x*cos(rot)-y*sin(rot))*sc,1000+(x*sin(rot)+y*cos(rot))*sc]
  save(540,1000,rot,sc)
  // sóng giao thoa: các vòng đồng tâm toả ra từ ô giữa
  const gt=ramp(t,nam-.35,nam+.1,s11-.6,s11-.2)
  if(gt>0){save();fade(gt*.55);for(let i=0;i<16;i++){const r=mod(i*64+(t-nam)*110,1024);ring(0,0,r,i%2?'#ffd36e':'#ff9ab0',2.4*(1-r/1024)+.4)}end()}
  // lưới tổ ong bằng nét neon, hiện dần từ giữa ra
  const hien=out(sat(l/1.1))*1500
  const cells=[];for(let q=-5;q<=5;q++)for(let r=-6;r<=6;r++){const x=1.5*R0*q,y=sqrt(3)*R0*(r+q/2);if(abs(x)<=820&&abs(y)<=1250&&hypot(x,y)<hien)cells.push([q,r,x,y])}
  const veO=(x,y)=>{const pts=hexPts(x,y,R0);for(let k=0;k<6;k++){const a=pts[k],b=pts[(k+1)%6];doanCong(a[0],a[1],b[0],b[1],A).forEach((p,j)=>(k||j)?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]))}c.closePath()}
  const colL=mau('#ffc94a','#ff5f86',A/.16)
  for(const [q,r,x,y] of cells){if(q||r){save();fade(.1);c.beginPath();veO(x,y);fill(colL);end()}}
  neon(()=>{c.beginPath();for(const [q,r,x,y] of cells)if(q||r)veO(x,y)},colL,2.6,.62)
  // ô giữa: đầy mật, viền sáng hơn
  save();fade(sat(l/.4));c.beginPath();veO(0,0);fill(radial(-30,-40,170,P.mat0,P.mat1,P.mat2));end()
  neon(()=>{c.beginPath();veO(0,0)},A>.01?'#ff7d95':'#fff0a0',6,sat(l/.4))
  // xung sáng chạy dọc các cạnh
  {let R=rnd(73);for(let i=0;i<18;i++){const ce=cells[floor(R()*cells.length)];if(!ce)continue;const k=floor(R()*6),sp=.5+R()*.8,ph=R(),pts=hexPts(ce[2],ce[3],R0),a=pts[k],b=pts[(k+1)%6],seg=doanCong(a[0],a[1],b[0],b[1],A),v=mod(t*sp+ph,1),p=seg[round(v*24)]
    save();fade(sin(pi*v));glow(p[0],p[1],34,'#fff3c0',.9);dot(p[0],p[1],4.5,'#ffffff');end()}}
  end()
  // 1999 rực sáng
  const so=ramp(t,nam-.25,nam+.15,s11-.5,s11-.2)
  if(so>0){save(540,430,0,.75+.25*easeBack(sat((t-nam+.25)/.4)));fade(so);glow(0,-50,360,'#ffcf4a',.45);glow(0,-50,170,'#fff0c0',.35);vt('1999',0,0,200,P.sap1,'center',900,20);end()
    lapLanh(540-210,330,30*(.5+.5*sin(t*5)),so);lapLanh(540+230,420,24*(.5+.5*sin(t*4+2)),so)}
  xungKich(540,380,sat((t-nam+.1)/.7),'#ffd36e',520,10)
  nhan(540,560,'Thomas Hales chứng minh',ramp(t,moc(13,'chứng')-.1,moc(13,'chứng')+.2,s11-.5,s11-.2),P.kem,44)
  {const u=ramp(t,moc(13,'chứng')+.2,moc(13,'chứng')+.5,s11-.5,s11-.2);if(u>0){save(540,660);fade(u);vt('“GIẢ THUYẾT TỔ ONG”',0,0,34,P.bac,'center',800,7);end()}}
  // nhãn chỉ vào một cạnh cong của ô giữa
  {const pts=hexPts(0,0,R0),seg=doanCong(pts[0][0],pts[0][1],pts[1][0],pts[1][1],A),[px,py]=hx(seg[6][0],seg[6][1]);nhanDan(t,cong+.7,L1(14)-.4,px,py,830,1240,'CẠNH CONG',P.hong)}
  const per=6*doDaiCong(A)*SIDE.hex,u=ramp(t,cong-.2,cong+.1,s11-.5,s11-.2)
  if(u>0){save(540,1500);fade(u);vt('Tường mỗi ô: '+fmt(per)+' cm',0,0,58,A>.01?P.doo:P.bac,'center',800,10);vt(A>.01?'cạnh cong: tốn tường hơn':'lục giác đều: ít nhất',0,70,42,P.kem,'center',700,8);end()}
  // ong suy nghĩ → nghi ngờ khi cạnh cong → gật gù vui khi lục giác thắng
  const ngo=ramp(t,cong+.3,cong+.6,L1(14)-.7,L1(14)-.4),vui=S(L1(14)-.5,L1(14)-.2,t)
  ongLo(t,nam+.45,s11-.15,905,1700,.88,-1,l=>({nhin:ngo>.5?[.7,-.2]:[.2,-1],may:.8*(1-ngo)*(1-vui)-.5*ngo+.5*vui,ngac:.3*(1-ngo)*(1-vui),cuoi:-.4*ngo+vui,vui:vui>.5?1:0,dau:.14*(1-ngo)*(1-vui)-.06*vui*sin(t*9)}))
}

// ───────────────────────── cảnh 11 · Trở về ─────────────────────────
function bauTroi(t,y0){
  // trời hoàng hôn phía trên mép tổ (y0 = mép trên của tổ trên màn hình)
  if(y0<=1)return
  c.save();c.beginPath();c.rect(-500,-500,W+1000,y0+500);c.clip()
  rect(-500,-500,W+1000,y0+500,grad(0,y0-1500,0,y0,'#241048','#5e2470','#c8487a','#ff8a5e','#ffd38a'))
  troiSao(t,26,5,.7*sat(1-(y0-900)/600))
  const sy=y0-300
  glow(540,sy,760,'#ffb86a',.5);glow(540,sy,300,'#fff0c0',.6)
  dot(540,sy,135,radial(515,sy-35,160,'#fffbe0','#ffe39a','#ffb45a'))
  for(const [cx,cy,w,a] of [[190,y0-700,250,.55],[860,y0-840,320,.45],[760,y0-470,200,.4],[260,y0-420,170,.35]]){save(cx+14*sin(t*.4+cx),cy);fade(a);el(0,0,w,w*.2);fill('#ffc4c0');el(-w*.28,-w*.12,w*.42,w*.19);fill('#ffd8cc');end()}
  // đồi có hoa
  for(const [h,col,f,ph] of [[210,'#a8406e',.0055,0],[120,'#5c1f52',.008,2.1]]){
    c.beginPath();c.moveTo(-500,y0+20);for(let x=-500;x<=W+500;x+=20)c.lineTo(x,y0-h+34*sin(x*f+ph)+16*sin(x*f*2.3+ph));c.lineTo(W+500,y0+20);c.closePath();fill(col)}
  let R=rnd(15);for(let i=0;i<40;i++){const x=R()*(W+100)-50,y=y0-120+34*sin(x*.008+2.1)+16*sin(x*.0184+2.1)+20+R()*70;dot(x,y,5+5*R(),i%3?'#ffd36e':'#ff8aa0');dot(x,y,2.5,'#fff4d8')}
  // chim bay ngang trời
  for(let i=0;i<6;i++){const bx=mod(120+i*190+t*70,1500)-200,by=y0-1000+i*46+18*sin(t*.9+i),v=10*sin(t*8+i*1.7);c.beginPath();c.moveTo(bx-24,by-v);c.quadraticCurveTo(bx-10,by-7,bx,by);c.quadraticCurveTo(bx+10,by-7,bx+24,by-v);pen('#3a1640',5)}
  // đàn ong bay về tổ: chấm sáng có vệt
  R=rnd(33);for(let i=0;i<9;i++){const ph=R(),v=mod(t*.25+ph,1),x0=R()*W,x=mix(x0,540+(x0-540)*.3,v)+30*sin(t*3+i),y=mix(y0-900,y0+40,v);save();fade(sin(pi*v));c.beginPath();c.moveTo(x,y);c.lineTo(x-(x0-540)*.05,y-46);pen('#fff3c066',4);glow(x,y,22,'#ffe066',.8);dot(x,y,5,'#3b1640');dot(x,y-2,4,'#ffd34a');end()}
  c.restore()
  // mép tổ sáp lượn sóng
  c.beginPath();c.moveTo(-500,y0+60);for(let x=-500;x<=W+500;x+=16)c.lineTo(x,y0+14*sin(x*.018)+8*sin(x*.047));c.lineTo(W+500,y0+60);c.closePath();fill(grad(0,y0-14,0,y0+60,'#fff0b8','#f2b04a','#c46a1e'))
  c.beginPath();for(let x=-500;x<=W+500;x+=16){const y=y0+14*sin(x*.018)+8*sin(x*.047);x>-500?c.lineTo(x,y):c.moveTo(x,y)}pen('#fff8dc',5)
}
function canhTroVe(t){
  const s11=ST['Trở về'],l=t-s11,lam=moc(15,'làm'),nay=moc(15,'nay')
  const nghieng=out(sat(l/.9)),gan=S(lam-.25,lam+.5,t)
  const cam=mayQuay({tx:0,D:mix(10,6.9,nghieng)-1.3*gan,ty:.45+.25*gan,p:mix(.04,.8,nghieng),yaw:mix(.35,-.1,nghieng),roll:mix(-.14,0,nghieng)+.015*sin(l*.8),F:1500,cx:540,cy:1130})
  const pan=1150*S(nay+.55,nay+1.75,t)
  save(0,pan)
  const roiG=sat((t-lam)/.45),day=S(lam+.4,lam+1.6,t),cham=lam+.45
  toOng3D(cam,t,{matGiua:.62*day,sangGiua:.75*bell(t,lam+.6,.5)+.25*day})
  const [lx,ly,bs]=viTriOng(cam),pc=cam.pr(0,0,-SAU*.4)
  // giọt mật rơi xuống lòng ô, có vệt đuôi
  if(roiG>0&&roiG<1){const q=[lx+146*bs,ly-96*bs+66*bs];for(let j=4;j>=0;j--){const u=sat(roiG-j*.05),x=mix(q[0],pc[0],u),y=mix(q[1],pc[1],u*u),r=26*bs*(1-.3*u)*(1-j*.15);if(j)dot(x,y,r,'rgba(255,190,40,'+(.25-.04*j).toFixed(2)+')');else{glow(x,y,r*3,'#ffc22e',.5);dot(x,y,r,radial(x-r*.3,y-r*.4,r*1.5,P.mat0,P.mat1,P.mat2));dot(x-r*.3,y-r*.35,r*.28,'#fffbe8')}}}
  // tóe mật: vương miện giọt, sóng tròn, sao
  if(t>cham){
    const v=sat((t-cham)/.9)
    glow(pc[0],pc[1],220*bs/.6,'#ffd34a',.8*(1-v))
    xungKich(pc[0],pc[1],sat((t-cham)/.8),'#fff3c0',230*bs/.6,8,.42)
    noTung(pc[0],pc[1]-10,sat((t-cham)/.8),45,{n:18,R:150*bs/.6,ry:.9,g:220*bs/.6,cols:[P.mat1,P.mat2,P.mat0],co:.9*bs/.6,sao:5})
  }
  bongOng(lx-10,ly+6,bs,.35)
  const sau=S(cham,cham+.3,t)
  ong(lx,ly-96*bs,bs,{t,bay:0,nhin:t<lam?[.3,.8]:t<nay?[.2,1]:[.05,-.15],giot:1-sat((t-lam)/.15),tay:sat((t-lam+.25)/.25)*(1-sat((t-lam-.5)/.3)),
    nhay:t>nay+.25&&t<nay+.75?1:0,mieng:0,goc:(t>nay?-.06*S(nay,nay+.3,t):0)+cam.o.roll,
    ngac:.6*ramp(t,lam,lam+.15,cham,cham+.15),vui:t>cham+.1&&t<nay?1:0,cuoi:.3+.7*sau,may:.6*sau,ma:.45+.35*sau,bep:.4*bell(t,cham+.05,.08)})
  phanHoa(t,46,7)
  end()
  bauTroi(t,pan)
  // chữ kết trên nền trời
  const ket=S(nay+1.15,nay+1.7,t)
  tieuDe(['Lục giác:','ít tường, nhiều mật'],540,330,86,S(nay+1,nay+1.6,t))
  if(ket>0){save();fade(ket);vt('Nguyễn Hữu Nhân',540,590,40,P.kem,'center',800,8);end()}
}

// ───────────────────────── máy quay chung ─────────────────────────
// Rung tay nhẹ suốt phim, quất máy ở mỗi lần đổi cảnh, giật khi va chạm.
const CANH={'Tổ ong':canhToOng,'Sáp':canhSap,'Bài toán':canhTron,'Ô tròn':canhTron,'Bỏ phí':canhTron,'Ghép góc':canhGoc,'So tường':canhSo,'Lục giác':canhSo,'Dùng chung':canhChung,'Chứng minh':canhChungMinh,'Trở về':canhTroVe}
const QUAT=LOI.shots.filter(([t,n],i)=>i&&CANH[n]!==CANH[LOI.shots[i-1][1]]).map(([t])=>t)
// mỗi lần đổi cảnh: [dx, dy, xoay] — x/y là quất ngang/dọc, xoay là vặn máy
const KIEU=[[0,0,.1],[0,-1,.02],[1,0,.04],[-1,0,-.04],[1,0,.05],[0,1,-.03],[0,0,-.1]]
const VACHAM=[[LOI.impact,1],[moc(11,'3,72')+.35,.7]]
function mayQuay2D(t){
  let x=6*sin(t*.37)+3*sin(t*.93+1),y=5*sin(t*.29+2)+3*sin(t*1.13),r=.004*sin(t*.23+.5)+.002*sin(t*.71),s=1.04
  QUAT.forEach((b,i)=>{
    const u=(t-b)/.3;if(abs(u)>=1)return
    const g=u<0?-((1+u)**3):(1-u)**3,[dx,dy,dr]=KIEU[i%KIEU.length]
    x+=dx*380*g;y+=dy*420*g;r+=dr*g;s+=abs(dr)*1.6*abs(g)
  })
  for(const [m,k] of VACHAM){const l=t-m;if(l>0&&l<1.2){const e=exp(-l*6);r+=k*.025*e*sin(l*38);s+=k*.05*exp(-l*9);x+=k*14*e*sin(l*61);y+=k*10*e*sin(l*47)}}
  return {x,y,r,s}
}
const quayKhung=fn=>t=>{TT=t;const q=mayQuay2D(t);save(540+q.x,960+q.y,q.r,q.s);c.translate(-540,-960);fn(t);end()}

films.custom={
  title:'Vì sao tổ ong là hình lục giác?',duration:LOI.end,
  shots:LOI.shots.map(([t,n])=>[t,n,quayKhung(CANH[n])]),
  blur:LOI.blur,cues:LOI.cues
}
