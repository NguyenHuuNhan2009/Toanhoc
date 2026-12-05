// đầu mũi tên cho bảng biến thiên (tính theo pixel thực)
document.querySelectorAll('.cellwrap.v').forEach(w=>{
  const svg=w.querySelector('svg.arrows'); if(!svg) return;
  const W=w.clientWidth, H=w.clientHeight;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const lines=[...svg.querySelectorAll('line')];
  lines.forEach(l=>{
    const x1=+l.getAttribute('x1')*W/100, y1=+l.getAttribute('y1')*H/100, x2=+l.getAttribute('x2')*W/100, y2=+l.getAttribute('y2')*H/100;
    l.setAttribute('x1',x1);l.setAttribute('y1',y1);l.setAttribute('x2',x2);l.setAttribute('y2',y2);
    const a=Math.atan2(y2-y1,x2-x1), L=7, s=0.42;
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d',`M${x2},${y2} L${x2-L*Math.cos(a-s)},${y2-L*Math.sin(a-s)} L${x2-L*Math.cos(a+s)},${y2-L*Math.sin(a+s)} Z`);
    p.setAttribute('fill','#1864ab'); svg.appendChild(p);
  });
  svg.setAttribute('preserveAspectRatio','none');
});
