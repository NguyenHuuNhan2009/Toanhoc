// ẢNH BÌA 3:4 (1080×1440) cho TikTok. Vẽ trên khung 1080×1920 rồi cắt lấy phần giữa (y 240 → 1680). Chạy: node bia.cjs
const BIA_Y=240
function vtVua(s,x,y,size,col,maxW,vien){ // chữ tự thu nhỏ cho vừa bề ngang
  const w=doRong(s,size,900);if(w>maxW)size*=maxW/w
  vt(s,x,y,size,col,'center',900,vien||size*.2);return size
}
function dauTich(x,y,r,ok){
  if(ok)neon(()=>{c.beginPath();c.moveTo(x-r*.5,y);c.lineTo(x-r*.12,y+r*.4);c.lineTo(x+r*.55,y-r*.42)},P.bac,r*.16)
  else neon(()=>{c.beginPath();c.moveTo(x-r*.42,y-r*.42);c.lineTo(x+r*.42,y+r*.42);c.moveTo(x+r*.42,y-r*.42);c.lineTo(x-r*.42,y+r*.42)},P.doo,r*.15)
}
function veBia(t){
  TT=t
  // tổ ong 3D, ô giữa đầy mật và sáu cạnh phát sáng
  const cam=mayQuay({tx:.2,ty:.15,D:7.3,p:.76,yaw:-.16,roll:-.035,F:1500,cx:560,cy:1080})
  toOng3D(cam,t,{matGiua:.72,sangGiua:.85,canh:6})
  const pc=cam.pr(0,0,-SAU*.3)
  glow(pc[0],pc[1],330,'#ffd34a',.45)
  for(const [dx,dy,r] of [[-150,-120,26],[170,-60,34],[120,130,20],[-190,90,18],[20,-200,22]])lapLanh(pc[0]+dx,pc[1]+dy,r,1)
  // lớp tối phía trên để chữ nổi
  rect(-200,BIA_Y-200,W+400,560,grad(0,BIA_Y,0,BIA_Y+520,'#2a0b26f2','#2a0b26aa','#2a0b2600'))
  rect(-200,1300,W+400,500,grad(0,1300,0,1700,'#2a0b2600','#2a0b26cc','#2a0b26f5'))
  phanHoa(t,40,7,.9)
  // chú ong ôm giọt mật, ngạc nhiên nhìn người xem
  const bx=290,by=1225,bs=1.05
  bongOng(bx-10,by+96*bs,bs*1.1,.45)
  ong(bx,by,bs,{t,bay:0,nhin:[.25,.15],giot:1,ngac:.55,may:.9,dau:.1,ma:.7,chop:0})
  // bong bóng dấu hỏi
  save(bx+180,by-270,.12,1.15);glow(0,0,130,'#fff3c0',.4);dot(0,0,58,'#fff6dc');poly([-24,44,-44,82,8,50],'#fff6dc');vt('?',0,30,84,P.tim,'center',900);end()
  // tiêu đề
  nhan(540,BIA_Y+72,'TOÁN HỌC TRONG TỰ NHIÊN',1,P.bac,36)
  glow(540,BIA_Y+250,520,'#ffb02e',.18)
  vtVua('VÌ SAO TỔ ONG',540,BIA_Y+272,118,P.kem,980,26)
  vtVua('LÀ HÌNH LỤC GIÁC?',540,BIA_Y+400,118,P.sap1,1000,26)
  // hàng so sánh: tròn ✗ · vuông ✗ · lục giác ✓
  const yh=1560,xs=[230,540,850]
  rect(70,yh-110,940,220,'#1c0b2ed9',44);c.beginPath();c.roundRect(70,yh-110,940,220,44);pen('#ffffff33',3)
  xs.forEach((x,i)=>{
    const r=64,cy=yh-8
    if(i===0)oSap(duongTron(x-30,cy,r*.9),{ww:9,mat:.95,cx:x-30,cy,r,day:5})
    if(i===1)oSap(duongDa([[x-30-r*.8,cy-r*.8],[x-30+r*.8,cy-r*.8],[x-30+r*.8,cy+r*.8],[x-30-r*.8,cy+r*.8]]),{ww:9,mat:.95,cx:x-30,cy,r,day:5})
    if(i===2){glow(x-30,cy,150,'#7ef2cf',.35);oSap(duongDa(hexPts(x-30,cy,r)),{ww:9,mat:.95,cx:x-30,cy,r,day:5,sang:.5})}
    dauTich(x+88,cy,64,i===2)
  })
  vignette()
}
function vignette(){rect(-200,-200,W+400,H+400,radial(540,960,1150,'#00000000','#00000000','#12051466'))}
films.bia={title:'Bìa TikTok',duration:1,shots:[[0,'Bìa',t=>veBia(t+2.3)]]}
