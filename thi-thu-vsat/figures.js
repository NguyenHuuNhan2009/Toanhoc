// Static drawings for the exam library. Imported files can only refer to these by name.
(() => {
  'use strict';
  const ink = '#20364e', teal = '#007e78', sea = '#d7f5ef', blue = '#2265c9', line = '#b6cbd9';
  const draw = (width, height, contents) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" fill="none" stroke-linejoin="round" stroke-linecap="round">' + contents + '</svg>';
  const path = (d, color = ink, stroke = 1.6, more = '') =>
    '<path d="' + d + '" stroke="' + color + '" stroke-width="' + stroke + '" ' + more + '/>';
  const label = (x, y, text, size = 17, color = ink, italic = false) =>
    '<text x="' + x + '" y="' + y + '" fill="' + color + '" font-family="' + (italic ? 'Georgia, serif' : 'Arial, sans-serif') + '" font-size="' + size + '" font-style="' + (italic ? 'italic' : 'normal') + '" text-anchor="middle">' + text + '</text>';
  const dot = (x, y, color = ink, r = 3) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '"/>';
  function arrow(x, y, X, Y, color = teal, stroke = 2, head = 8) {
    const angle = Math.atan2(Y-y, X-x) * 180 / Math.PI;
    return path('M' + x + ' ' + y + 'L' + X + ' ' + Y, color, stroke) +
      '<path transform="translate(' + X + ' ' + Y + ') rotate(' + angle + ')" fill="' + color + '" d="M0 0L-' + head + ' -' + head*0.5 + 'V' + head*0.5 + 'Z"/>';
  }
  const dashed = 'stroke-dasharray="4 4"';
  function variation(split) {
    const points = split ? ['−∞', '1', '2', '+∞'] : ['−3', '−1', '2', '5'];
    const cols = [92, 214, 336, 458];
    const top = '<rect x="1" y="1" width="490" height="175" rx="8" fill="#fff" stroke="' + line + '"/>' +
      '<path fill="#f2f8fb" d="M1 36V9Q1 1 9 1H483Q491 1 491 9V36Z"/>' +
      path('M1 36H491M1 70H491M63 1V176', line, 1.3) +
      label(32, 25, 'x', 21, ink, true) + label(32, 59, 'f′(x)', 20, ink, true) + label(32, 129, 'f(x)', 20, ink, true) +
      cols.map((x, i) => label(x, 25, points[i], 19)).join('') +
      ['+', '−', '+'].map((s, i) => label(cols[i] + 61, 61, s, 21, teal)).join('');
    const mid = split
      ? path('M211.5 36V176M216.5 36V176', ink, 1.4) + label(336, 60, '0', 18) +
        label(92, 161, '−∞', 19) + arrow(111, 149, 185, 102) + label(196, 99, '2', 19) +
        label(232, 99, '4', 19) + arrow(243, 102, 317, 150)
      : label(214, 60, '0', 18) + label(92, 161, '−4', 19) + arrow(110, 149, 201, 102) +
        label(214, 99, '3', 19) + arrow(227, 102, 317, 150);
    return draw(492, 177, top + mid + label(336, 161, '−1', 19) + arrow(354, 149, 445, 102) + label(458, 99, '6', 19));
  }
  // Plot (x+1)(x−1)(x−2) with the three crossings and the intercept shown on the source graph.
  function derivative() {
    const X = t => 150 + t * 72, Y = y => 139 - y * 31;
    const points = Array.from({length: 241}, (_, i) => {
      const t = -1.32 + i * (3.98 / 240);
      return X(t).toFixed(2) + ' ' + Y((t+1)*(t-1)*(t-2)).toFixed(2);
    });
    return draw(392, 236,
      arrow(16, Y(0), 377, Y(0), ink, 1.65) + arrow(X(0), 225, X(0), 10, ink, 1.65) +
      label(371, 159, 'x', 19, ink, true) + label(134, 21, 'y', 19, ink, true) + label(136, 158, 'O', 17, ink, true) +
      path('M145 77H155M145 201H155', ink, 1.3) + label(167, 78, '2', 16) + label(129, 206, '−2', 16) +
      path('M' + points.join('L'), blue, 2.9) +
      [-1, 1, 2].map((t, j) => dot(X(t), Y(0), blue, 3.2) + label(X(t) + [-20, -10, 10][j], 158, ['−1', '1', '2'][j], 16)).join('') +
      label(255, 37, 'y = f′(x)', 19, blue, true));
  }
  function ladder() {
    // Choose HC for illustration only. The straight ladder passes through M.
    const top = 47 - (76 - 53) * (231 - 47) / (271.75 - 76);
    return draw(332, 276,
      '<path fill="#ecf4f9" d="M40 8H53V231H301V242H40Z"/>' +
      path('M53 8V231H302', ink, 2.4) + path('M54 218H66V230M77 218H89V230', line, 1.4) +
      path('M76 47V230', teal, 5) + path('M53 ' + top + 'L271.75 231', blue, 4.2) +
      path('M53 236V253M76 236V253M271.75 236V253', '#748b9f', 1.1) +
      path('M53 247H271.75', '#748b9f', 1.1) +
      dot(53,top) + dot(53,231) + dot(76,47,teal,4) + dot(76,231,teal) + dot(271.75,231) +
      label(37, 22, 'A', 17, ink, true) + label(30, 236, 'B', 17, ink, true) + label(290, 222, 'C', 17, ink, true) +
      label(97, 43, 'M', 17, ink, true) + label(90, 224, 'H', 17, ink, true) +
      label(102, 151, '4 m', 17, teal) + label(65, 270, '0,5 m', 16) + label(174, 268, 'x', 19, ink, true) +
      '<g transform="translate(191 123) rotate(43.23)">' + label(0, 0, 'Thang', 17, blue) + '</g>');
  }
  function core() {
    return draw(456, 217,
      '<circle cx="107" cy="106" r="91" fill="#f3f8fb" stroke="' + ink + '" stroke-width="1.7"/>' +
      '<path fill="' + sea + '" stroke="' + teal + '" stroke-width="1.8" d="M28.192 60.5H185.808A91 91 0 0 1 185.808 151.5H28.192A91 91 0 0 1 28.192 60.5Z"/>' +
      path('M7 106H208', '#7087a1', 1.2, dashed) + dot(107,106) + label(95, 124, 'O', 17, ink, true) +
      arrow(107,106,161.6,33.2,ink,1.35,7) + label(110, 47, '1 dm', 15) +
      path('M190 60.5H231M190 151.5H231', line,1.3) + arrow(219,94,219,60.5,teal,1.5,7) +
      arrow(219,118,219,151.5,teal,1.5,7) + label(220,111,'1 dm',15,teal) +
      arrow(248,106,273,106,'#758fa1',1.8,7) +
      '<path fill="' + sea + '" stroke="' + teal + '" stroke-width="1.8" d="M300.315 68H431.685A76 76 0 0 1 431.685 144H300.315A76 76 0 0 1 300.315 68Z"/>' +
      '<path fill="#a9e6dc" d="M431.685 68A76 76 0 0 1 431.685 144A8.5 38 0 0 1 431.685 68Z"/>' +
      path('M431.685 68A8.5 38 0 0 0 431.685 144M300.315 68A8.5 38 0 0 0 300.315 144',teal,1.5) +
      path('M431.685 68A8.5 38 0 0 1 431.685 144M300.315 68A8.5 38 0 0 1 300.315 144',teal,1.2,dashed) +
      label(365,174,'Lõi lấy ra',16,teal));
  }
  // Diagrams are generated only from fixed functions and coordinates in this file.
  function chart(w, h, ox, oy, dx, dy) {
    const X = x => +(ox + dx*x).toFixed(2), Y = y => +(oy - dy*y).toFixed(2);
    function points(f, a, b) {
      return Array.from({length: 161}, (_, i) => {
        const x = a + (b-a)*i/160;
        return X(x) + ' ' + Y(f(x));
      });
    }
    const axes = arrow(12,oy,w-19,oy,ink,1.45) + arrow(ox,h-12,ox,10,ink,1.45) +
      label(w-10,oy-8,'x',18,ink,true) + label(ox-14,17,'y',18,ink,true) + label(ox-13,oy+19,'O',16,ink,true);
    const curve = (f,a,b,color=blue) => path('M'+points(f,a,b).join('L'), color, 2.7);
    const shade = (f,g,a,b) => '<path d="M' + [...points(f,a,b),...points(g,b,a)].join('L') + 'Z" fill="'+sea+'"/>';
    const tick = (x,tx=0,ty=20) => path('M'+X(x)+' '+(oy-3)+'v6',ink,1.2) + label(X(x)+tx,oy+ty,(''+x).replace('-','−'),16);
    const ytick = (y,tx=-16,ty=5) => path('M'+(ox-3)+' '+Y(y)+'h6',ink,1.2) + label(ox+tx,Y(y)+ty,(''+y).replace('-','−'),16);
    const guide = (x,y) => path('M'+X(x)+' '+oy+'V'+Y(y)+'H'+ox,'#6b8798',1.2,dashed);
    const point = (x,y) => dot(X(x),Y(y),teal,3.4);
    return {axes,curve,shade,tick,ytick,guide,point,draw: body => draw(w,h,body)};
  }
  function hyperbola() {
    const c = chart(398,259,146,98,47,38);
    const f = x => 1/(x-1)-1;
    return c.draw(path('M193 12V248M13 136H374',teal,1.5,dashed) + c.axes +
      c.tick(1,-10) + c.tick(2,5,-10) + c.ytick(-1,17,17) + c.ytick(-2,-17,10) +
      c.curve(f,-2.7,0.65) + c.curve(f,1.32,4.74) + c.point(2,0) + c.point(0,-2));
  }
  function parabolicDerivative() {
    const c = chart(390,237,103,145,52,47);
    return c.draw(c.axes + c.guide(2,-1) + c.ytick(-1) + c.ytick(1) + c.tick(-1) + c.tick(2,0,-10) + c.tick(4) +
      c.curve(x => (x-2)**2/2-1,-0.72,4.72) + c.point(0,1) + c.point(2,-1) + label(216,41,'y = f′(x)',19,blue,true));
  }
  function threeRoots(second) {
    const c = second ? chart(406,258,133,118,46,8.1) : chart(400,252,243,115,76,41);
    const roots = second ? [-1,1,4] : [-2,-1,1];
    const f = x => roots.reduce((v,r) => v*(x-r),1);
    return c.draw(c.axes + c.curve(f,second?-1.88:-2.47,second?4.65:1.31) +
      roots.map((x,i) => c.tick(x,i===1?-8:9,21) + c.point(x,0)).join('') +
      (second ? label(280,51,'y = f′(x)',19,blue,true) : label(117,50,'y = f′(x)',19,blue,true)));
  }
  function quarticRegion() {
    const c = chart(385,274,218,154,75,38);
    const line = x => x+1, quartic = x => line(x)+1.3*(x+2)*(x+1)*x*(x-1);
    return c.draw(c.shade(quartic,line,-2,0) + c.axes + c.guide(-2,-1) + c.guide(1,2) +
      c.curve(line,-2.52,1.55,teal) + c.curve(quartic,-2.35,1.15) +
      [-2,-1,0,1].map(x => c.point(x,line(x))).join('') + c.tick(-2,5,-10) + c.tick(-1,12,24) + c.tick(1) +
      label(339,48,'d',18,teal,true) + label(182,69,'(C)',17,blue,true));
  }
  function stationaryCubic() {
    const c = chart(365,273,184,209,60,40);
    return c.draw(c.axes + c.guide(-1,4) + c.curve(x=>x**3-3*x+2,-2.12,2.17) + c.tick(-1) + c.tick(1) +
      c.ytick(2,-18,7) + c.ytick(4,14,5) + c.point(-1,4) + c.point(1,0) + c.point(0,2));
  }
  function trend(xs, ys, derivativeOnly = false) {
    const w = xs.length > 4 ? 589 : 444, h = derivativeOnly ? 145 : 177;
    const top = derivativeOnly ? 65 : 96, bottom = h-16;
    const at = i => 92+(w-124)*i/(xs.length-1);
    const val = i => i%2 === Number(derivativeOnly) ? bottom : top;
    let body = '<rect x="1" y="1" width="'+(w-2)+'" height="'+(h-2)+'" fill="#fff" stroke="'+line+'" rx="8"/>' +
      '<path fill="#f2f8fb" d="M1 35V9Q1 1 9 1H'+(w-9)+'Q'+(w-1)+' 1 '+(w-1)+' 9V35Z"/>' +
      path('M1 35H'+(w-1)+'M59 1V'+(h-1)+(derivativeOnly?'':'M1 68H'+(w-1)),line,1.3) +
      label(30,24,'x',20,ink,true) + label(30,derivativeOnly?93:58,'f′(x)',19,ink,true);
    if (!derivativeOnly) body += label(30,127,'f(x)',20,ink,true);
    xs.forEach((x,i) => {
      const x1 = at(i), y = val(i);
      body += label(x1,24,x,18) + label(x1,y,ys[i],18);
      if (!derivativeOnly && i && i<xs.length-1) body += label(x1,58,'0',17);
      if (i===xs.length-1) return;
      const x2=at(i+1), direction=val(i+1)>y?1:-1;
      if (!derivativeOnly) body += label((x1+x2)/2,59,direction===1?'−':'+',20,teal);
      body += arrow(x1+16,y-6+direction*7,x2-16,val(i+1)-6-direction*7,teal,2,7);
    });
    return draw(w,h,body);
  }
  function pyramid(longBase) {
    const bx=longBase?113:129, by=longBase?226:209, cy=longBase?146:150;
    return draw(303,256,
      '<path fill="#edf8fa" d="M48 24L48 '+cy+'L'+bx+' '+by+'L253 '+cy+'Z"/>' +
      path('M48 24V'+cy+'L'+bx+' '+by+'L253 '+cy+'L48 24L'+bx+' '+by,ink,2) +
      path('M48 '+cy+'H253',blue,1.6,dashed) + path('M48 '+(cy-11)+'h11v11',teal,1.5) +
      path('M'+(bx-8)+' '+(by-7)+'l11 -6 8 7',teal,1.45) +
      dot(48,24) + dot(48,cy) + dot(bx,by) + dot(253,cy) +
      label(36,20,'S',19,ink,true) + label(32,cy+7,'A',19,ink,true) + label(bx,by+21,'B',19,ink,true) + label(270,cy+6,'C',19,ink,true) +
      label(74,by-17,'a',19,blue,true) + (longBase ? label(34,90,'a',19,blue,true)+label(161,136,'a√3',18,blue,true) : ''));
  }
  function solid(cube) {
    const x=cube?193:228, y=cube?194:171, d=cube?74:85;
    const a=[46+d, y-44],b=[46,y],c=[x,y],e=[x+d,y-44];
    const top=([u,v])=>[u,v-(y-73)];
    const [A,B,C,D]=[a,b,c,e].map(top);
    const segment = points => 'M'+points.map(p=>p.join(' ')).join('L');
    const face=(points,fill)=>'<path d="'+segment(points)+'Z" fill="'+fill+'"/>';
    let s=face([b,c,C,B],'#eef7fc')+face([c,e,D,C],'#d9f3ef')+face([A,B,C,D],cube?'#f4fbff':'#ffffff')+
      path(segment([A,B,C,D,A])+' '+segment([B,b,c,e,D])+' '+segment([C,c]),ink,1.9)+
      path(segment([b,a,e])+' '+segment([a,A]),ink,1.5,dashed);
    if(cube) {
      s+=path(segment([b,e]),blue,1.6,dashed)+path(segment([B,D,c]),blue,1.9);
      const names=['A','B','C','D','A′','B′','C′','D′'];
      const offsets=[[-15,-6],[-12,16],[3,22],[14,4],[-8,-10],[-15,0],[9,19],[15,1]];
      [a,b,c,e,A,B,C,D].forEach(([u,v],i)=>{s+=dot(u,v,ink,2.4)+label(u+offsets[i][0],v+offsets[i][1],names[i],17,ink,true);});
    } else {
      s+=arrow(337,74,337,29,teal,1.45,6)+arrow(337,84,337,y-44,teal,1.45,6)+label(371,83,'1,5 m',16,teal);
    }
    return draw(cube?318:410,y+30,s);
  }
  function gateway() {
    return draw(306,245,'<path d="M43 207Q153 -153 263 207Z" fill="#eef8f6"/>'+
      '<rect x="98" y="72" width="110" height="135" fill="#b9e7de" stroke="'+teal+'" stroke-width="1.9"/>' +
      path('M43 207Q153 -153 263 207',blue,2.6)+path('M27 207H280',ink,1.8)+
      [[43,207,'A'],[98,207,'Q'],[208,207,'P'],[263,207,'B'],[98,72,'M'],[208,72,'N']].map(([x,y,name])=>
        dot(x,y,teal)+label(x+(y===72?(x<153?-17:17):0),y+(y===72?-6:22),name,18,ink,true)).join('')+
      label(153,94,'4 m',16,ink)+label(121,146,'6 m',16,ink));
  }
  function solarPanels() {
    function panel(x,y) {
      let grid='';
      for(let i=1;i<6;i++) grid+=path('M'+(i*24)+' 0v76','#b2d6f9',1);
      for(let i=1;i<4;i++) grid+=path('M0 '+(i*19)+'h144','#b2d6f9',1);
      return '<g transform="translate('+x+' '+y+')">'+path('M65 50V108M22 108H109M65 90L119 45','#697f8f',4)+
        '<g transform="matrix(1 0 -0.48 0.88 22 0)"><rect width="144" height="76" fill="#2875b2" stroke="'+ink+'" stroke-width="2.5"/>'+grid+'</g></g>';
    }
    return draw(440,194,'<rect x="2" y="2" width="436" height="190" rx="12" fill="#eff8fd"/>' +
      '<path d="M2 143Q94 105 210 134T438 130V180Q438 192 426 192H14Q2 192 2 180Z" fill="#d1efdf"/>' +
      dot(369,34,'#f5bc46',18)+panel(38,57)+panel(232,57)+label(115,43,'(P)',19,ink,true)+label(296,43,'(P′)',19,ink,true));
  }
  window.EXAM_FIGURES = Object.freeze({
    lh1q2: hyperbola(),
    lh1q8: pyramid(false),
    lh1q16: trend(['−∞','−2','−1','2','3','4','+∞'],['−∞','6','0','10','−26','19','−∞']),
    lh1q20: parabolicDerivative(),
    lh2q19: threeRoots(false),
    lh2q23: quarticRegion(),
    d18q8: pyramid(true),
    d18q17: solid(true),
    d18q20: threeRoots(true),
    d18q23: stationaryCubic(),
    d18q24: solid(false),
    d18q25: trend(['−∞','−2','2','+∞'],['+∞','−1','3','−∞'],true),
    d19q16: trend(['−2','−1','3','4'],['−1','6','−26','−19']),
    d19q18: solarPanels(),
    d19q23: gateway(),
    variation2: variation(true),
    variation16: variation(false),
    derivative: derivative(),
    ladder: ladder(),
    core: core(),
  });
})();
