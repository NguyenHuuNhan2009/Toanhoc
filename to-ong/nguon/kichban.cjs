// LỜI DẪN "Vì sao tổ ong là hình lục giác?" — sửa câu chữ ở bảng LOI rồi chạy: node kichban.cjs
// Sinh ra:
//   loi.js                 mốc từng câu, từng chữ (episode.js bám theo các mốc này)
//   ../loi-dan-tts.txt     dán nguyên khối vào Vbee
//   ../moc-thoi-gian.txt   bảng mốc để đối chiếu khi nghe
//   ../to-ong.srt          phụ đề
// Khi đã có giọng Vbee thật: node kichban.cjs --giong voice.wav  → đo lại mốc từ chỗ ngắt nghỉ của giọng.
// Khi giọng ghép từng câu (VieNeu-TTS, xem ../giong/README.md): node kichban.cjs --moc moc.json
const fs=require('node:fs'),cp=require('node:child_process')
process.chdir(__dirname)

// [chữ hiện trên phụ đề, chữ cho Vbee đọc (bỏ trống = như phụ đề), nghỉ sau câu (giây)]
const LOI=[
 ['Một con ong đáp xuống tổ.','',.30],
 ['Ô nào cũng đúng sáu cạnh. Vì sao?','',.55],
 ['Tường tổ làm bằng sáp, mà sáp rất đắt:','',.20],
 ['ong phải ăn rất nhiều mật mới tiết ra được một chút.','Ong phải ăn rất nhiều mật mới tiết ra được một chút.',1.0],
 ['Bài toán của ong: chứa nhiều mật nhất, tốn ít tường nhất.','',.40],
 ['Thử ô tròn: tường ngắn, nhưng xếp cạnh nhau thì hở khe.','',.25],
 ['Gần một phần mười bị bỏ phí!','',.55],
 ['Muốn kín khít, các góc phải ghép đủ 360 độ.','Muốn kín khít, các góc phải ghép đủ ba trăm sáu mươi độ.',.30],
 ['Đa giác đều chỉ có ba hình làm được: tam giác, hình vuông, lục giác.','',.40],
 ['Cùng diện tích 1 cm²:','Cùng diện tích một xăng ti mét vuông:',.20],
 ['tam giác cần 4,56 cm tường, hình vuông cần 4,','Tam giác cần bốn phẩy năm sáu xăng ti mét tường, hình vuông cần bốn,',.15],
 ['lục giác chỉ 3,72!','lục giác chỉ ba phẩy bảy hai!',1.0],
 ['Mỗi bức tường lại dùng chung cho hai ô.','',.45],
 ['Mãi tới năm 1999, toán học mới chứng minh được:','Mãi tới năm một nghìn chín trăm chín mươi chín, toán học mới chứng minh được:',.20],
 ['không cách chia nào, kể cả hình cong, tốn ít tường hơn.','Không cách chia nào, kể cả hình cong, tốn ít tường hơn.',.60],
 ['Còn loài ong đã làm vậy từ hàng triệu năm nay.','',0],
]
const RATE=4.0,START=.35,TAIL=3.3 // âm tiết/giây (nhịp Vbee của kênh), lời bắt đầu ở 0,35 s, giữ hình cuối 3,3 s (đủ cho cảnh lia lên trời)

const syl=s=>s.replace(/[.,:!?;²](?!\d)/g,' ').trim().split(/\s+/).filter(Boolean)
function plan(fit){
 let t=START,out=[]
 LOI.forEach(([show,say,gap],i)=>{
  say=say||show
  const words=syl(say),n=words.length
  let d=n/RATE
  if(fit)[t,d]=[fit[i][0],fit[i][1]-fit[i][0]]
  // Mốc từng chữ trên phụ đề: chia đều theo âm tiết của câu đọc, nên chữ số (1999) mang trọn cụm đọc của nó
  const shown=syl(show),k=d/n,map=[]
  let j=0
  for(const w of shown){
   let span=1
   if(/\d/.test(w)){const said=w.replace(/[^\d,]/g,'');span=({'360':4,'1':1,'4,56':4,'4':1,'3,72':4,'1999':7})[said]??1}
   if(w==='cm')span=3
   map.push([w.toLowerCase(),+(t+j*k).toFixed(2)]);j+=span
  }
  out.push({i,show,say,t0:+t.toFixed(2),t1:+(t+d).toFixed(2),words:map})
  t+=d+gap
 })
 return out
}
let fit=null
// Khi giọng được ghép từng câu (biết sẵn mốc đầu/cuối mỗi câu): node kichban.cjs --moc moc.json  (mảng 16 cặp [đầu, cuối], giây)
const mi=process.argv.indexOf('--moc')
if(mi>0){fit=JSON.parse(fs.readFileSync(process.argv[mi+1],'utf8'));if(fit.length!==LOI.length)throw Error('moc.json phải có '+LOI.length+' cặp mốc');console.log('Mốc từ file:',fit.map(f=>f.join('→')).join('  '))}
const gi=process.argv.indexOf('--giong')
if(gi>0){
 // Cắt giọng thành các câu theo chỗ lặng dài nhất, đúng số câu của bảng LOI
 const raw=cp.execFileSync('ffmpeg',['-v','error','-i',process.argv[gi+1],'-ac','1','-ar','16000','-f','s16le','-'],{maxBuffer:1<<28})
 const fr=160,env=[]
 for(let i=0;i+fr*2<=raw.length;i+=fr*2){let p=0;for(let j=i;j<i+fr*2;j+=2)p=Math.max(p,Math.abs(raw.readInt16LE(j)));env.push(p>500)}
 const gaps=[];let run=0
 env.forEach((on,i)=>{if(!on)run++;else{if(run>=12&&i-run>0)gaps.push([(i-run)/100,i/100,run]);run=0}})
 const first=env.indexOf(true)/100,last=(env.lastIndexOf(true)+1)/100
 const cuts=gaps.sort((a,b)=>b[2]-a[2]).slice(0,LOI.length-1).sort((a,b)=>a[0]-b[0])
 if(cuts.length<LOI.length-1)throw Error('Giọng có ít chỗ ngắt hơn số câu — kiểm tra lại file')
 fit=LOI.map((_,i)=>[i?cuts[i-1][1]:first,i<LOI.length-1?cuts[i][0]:last])
 console.log('Đo từ giọng:',fit.map(f=>f.map(x=>x.toFixed(2)).join('→')).join('  '))
}
const lines=plan(fit),end=+(Math.ceil((lines.at(-1).t1+TAIL)*30)/30).toFixed(4)
const L=i=>lines[i].t0,Wd=(i,w,k=0)=>{const m=lines[i].words.filter(x=>x[0].includes(w));if(!m.length)throw Error('Không thấy chữ '+w+' ở câu '+i);return m[Math.min(k,m.length-1)][1]}
const r2=x=>+x.toFixed(2)
// Các cảnh bám theo lời: mỗi cảnh bắt đầu ngay trước câu (hoặc chữ) mà nó minh hoạ
const shots=[
 [0,'Tổ ong'],[L(2)-.25,'Sáp'],[L(4)-.25,'Bài toán'],[L(5)-.2,'Ô tròn'],[Wd(5,'hở'),'Bỏ phí'],
 [L(7)-.2,'Ghép góc'],[L(9)-.2,'So tường'],[Wd(11,'lục'),'Lục giác'],[L(12)-.2,'Dùng chung'],
 [L(13)-.2,'Chứng minh'],[L(15)-.3,'Trở về']].map(([t,n])=>[r2(t),n])
const impact=r2(Wd(5,'hở')),resolve=r2(L(13)-.2),swell=r2(Wd(15,'triệu'))
// Hiệu ứng: [tên, mốc, đầu nguồn, cuối nguồn, dB, vào, ra] — tên có sẵn tiếng tổng hợp: pop whoosh riser boom beam crack
const fx=[
 ['whoosh',.15,0,1.9,-9,.2,.5],['pop',1.62,0,.27,-7,.005,.04],
 ['beam',Wd(1,'sáu')-.15,0,1.3,-13,.2,.5],['pop',Wd(1,'vì')+.05,0,.27,-9,.005,.04],
 ['whoosh',L(2)-.6,0,1.6,-8.5,.12,.4],['pop',Wd(3,'chút')+.05,0,.27,-6,.005,.04],
 ['whoosh',L(4)-.55,0,1.5,-9,.12,.4],['beam',Wd(4,'chứa'),0,1.4,-12,.3,.5],
 ['pop',Wd(5,'xếp')+.05,0,.27,-9,.005,.04],['pop',Wd(5,'cạnh',1)+.02,0,.27,-10,.005,.04],['pop',Wd(5,'nhau')+.05,0,.27,-10,.005,.04],
 ['riser',impact-2.1,0,2.1,-9,.4,.06],['boom',impact-.31,0,3,-3,.01,.6],
 ['crack',Wd(7,'360')+.75,0,1.6,-8,.01,.5],
 ['pop',Wd(8,'tam')-.05,0,.27,-7,.005,.04],['pop',Wd(8,'vuông')-.1,0,.27,-7,.005,.04],['pop',Wd(8,'lục')-.05,0,.27,-6,.005,.04],
 ['whoosh',L(9)-.5,0,1.5,-9,.12,.4],
 ['beam',Wd(10,'4,56')-.1,0,1.1,-12,.15,.4],['beam',Wd(10,'cần',1)-.1,0,1.1,-12,.15,.4],['beam',Wd(11,'3,72')-.15,0,1,-11,.15,.4],
 ['boom',Wd(11,'3,72')+.35-.31,0,2.6,-7,.01,.6],
 ['whoosh',L(12)-.45,0,1.5,-10,.12,.4],['pop',L(12)+.4,0,.27,-11,.005,.04],['pop',L(12)+.8,0,.27,-11,.005,.04],['pop',L(12)+1.2,0,.27,-11,.005,.04],
 ['whoosh',L(15)-.65,0,1.6,-10,.15,.5],['pop',Wd(15,'làm')+.1,0,.27,-7,.005,.04],['pop',Wd(15,'nay')+.25,0,.27,-9,.005,.04],
 // thêm cho bản hiệu ứng mới: quất máy, ong ló vào, sao bung, lia lên trời
 ['whoosh',L(7)-.55,0,1.5,-10,.12,.4],['whoosh',L(13)-.55,0,1.5,-10,.12,.4],
 ['pop',impact+.15,0,.27,-11,.005,.04],['pop',Wd(11,'3,72')+.5,0,.27,-9,.005,.04],['pop',Wd(11,'3,72')+.75,0,.27,-11,.005,.04],
 ['beam',Wd(13,'1999')-.3,0,1.3,-12,.2,.5],['pop',Wd(13,'1999')+.45,0,.27,-12,.005,.04],
 ['pop',Wd(15,'làm')+.45,0,.27,-9,.005,.04],['whoosh',Wd(15,'nay')+.45,0,1.8,-11,.2,.6],['beam',Wd(15,'nay')+1,0,1.4,-13,.25,.6],
].map(r=>[r[0],r2(r[1]),...r.slice(2)])
const cues=[[1.62,'ping'],[L(2)-.4,'sweep'],[Wd(3,'chút')+.05,'ping'],[L(4)-.4,'sweep'],[impact,'hit'],[Wd(8,'lục')-.05,'ping'],
 [L(9)-.4,'sweep'],[Wd(11,'3,72')+.35,'hit'],[L(12)-.3,'sweep'],[L(15)-.5,'sweep'],[Wd(15,'nay')+.25,'ping']].map(([t,k])=>[r2(t),k])
// làm nhoè chuyển động quanh mỗi lần quất máy (±0,3 s quanh chỗ đổi cảnh), lúc va chạm và lúc lia lên trời
const quat=[L(2)-.25,L(4)-.25,L(7)-.2,L(9)-.2,L(12)-.2,L(13)-.2,L(15)-.3]
const blur=[...quat.map(b=>[r2(b-.32),r2(b+.32)]),[r2(impact-.05),r2(impact+.35)],[r2(Wd(15,'nay')+.6),r2(Wd(15,'nay')+1.7)]].sort((a,b)=>a[0]-b[0])
fs.writeFileSync('production.json',JSON.stringify({duration:end,beats:shots.map(s=>s[0]),impact,resolve,swell,musicStart:0,musicReturn:null,bpm:96,effects:fx}).replace(/\],\[/g,'],\n  [').replace('"effects":[','"effects":[\n  ')+'\n')
fs.writeFileSync('loi.js','// Tự sinh bởi kichban.cjs — đừng sửa tay\nconst LOI='+JSON.stringify({end,impact,shots,cues,blur,lines})+'\n'+
 'function moc(i,w,k=0){const L=LOI.lines[i];if(w===undefined)return L.t0;const m=L.words.filter(x=>x[0].includes(w.toLowerCase()));if(!m.length)throw Error("Không thấy chữ "+w+" ở câu "+i);return m[min(k,m.length-1)][1]}\n')
const ts=s=>{const m=Math.floor(s/60),x=s-m*60;return `${m}:${x.toFixed(1).padStart(4,'0').replace('.',',')}`}
const srt=s=>{const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=Math.floor(s%60),ms=Math.round((s%1)*1000);return [h,m,x].map(v=>String(v).padStart(2,'0')).join(':')+','+String(ms).padStart(3,'0')}
fs.writeFileSync('../loi-dan-tts.txt',lines.map(l=>l.say).join('\n\n')+'\n')
fs.writeFileSync('../moc-thoi-gian.txt',`VÌ SAO TỔ ONG LÀ HÌNH LỤC GIÁC? — mốc lời dẫn (nhịp Vbee khoảng ${RATE} âm tiết/giây)
Dán cả file loi-dan-tts.txt vào Vbee thành MỘT file giọng. Mình sẽ đo chỗ ngắt của giọng thật và khớp lại hình.

`+lines.map(l=>`[${ts(l.t0)} → ${ts(l.t1)}] ${l.show}`).join('\n')+`\n\nTổng thời lượng: ${ts(end)}\n`)
fs.writeFileSync('../to-ong.srt',lines.map((l,i)=>`${i+1}\n${srt(l.t0)} --> ${srt(l.t1+.15)}\n${l.show}\n`).join('\n'))
console.log('Thời lượng',end,'s ·',lines.length,'câu ·',lines.reduce((a,l)=>a+syl(l.say).length,0),'âm tiết')
lines.forEach(l=>console.log(l.t0.toFixed(2),l.t1.toFixed(2),l.show))
