const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../engine.js');
const pdf = require('../pdf-key.js');
const ctx = vm.createContext({window:{}});
const codes = ['01', '02', '17', '18', '19'];
for (const file of ['figures.js','de-07.js','data.js', ...codes.map(k => 'de-'+k+'.js')]) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),ctx);
}
const papers = Object.fromEntries(codes.map(k => [k,E.parseFileText(JSON.stringify(ctx.window['VSAT_'+k]),k+'.json')]));
const q = (paper,number) => papers[paper].questions[number-1];
const solutions = {
  '01': ['ĐSĐS SĐĐĐ SĐSĐ ĐĐSĐ ĐĐSĐ ĐSSĐ SĐSS ĐSSS ĐĐSS', 'DADABB', 'AEDC BFED ABEC BACF BBFA', '12 45 47 1375000 6'],
  '02': ['SSSĐ SĐĐĐ ĐĐSĐ SĐSS ĐĐSS SĐĐĐ SSĐĐ ĐSSĐ ĐSĐS', 'DACBBB', 'ABDE AFBD ABED DEAB DABF', '2.20 3 38/60 58 0'],
  '17': ['ĐĐĐĐ ĐĐĐĐ ĐĐĐĐ SĐĐĐ SĐSĐ ĐĐSĐ ĐĐSĐ ĐĐSĐ ĐĐSĐ', 'BCABAB', 'ABCD ABCD ABCD ABCD ABCD', '1-2/(x-1)^2 9 0 (e;+∞) 2'],
  '18': ['ĐSSĐ SĐĐĐ ĐSĐĐ ĐĐĐĐ ĐSĐS ĐĐSS ĐSĐS ĐSĐS ĐĐSĐ', 'CDCCCC', 'BAED CDAF BACF BEFD CABD', '1023 98 6 2812 6'],
  '19': ['ĐSSĐ ĐSSĐ ĐĐĐS ĐSSĐ ĐSĐS SĐSĐ ĐĐĐS ĐSĐS SSĐĐ', 'AAAAAA', 'CAEB EDFB BEAD BECD EBDA', '1.90 42.5 18.70 70.7 1/2'],
};
for(const k of codes) test('Đề '+k+' has 25 complete questions, 67 graded parts, and consistent explanations',()=>{
  const paper = papers[k];
  const [tf,choice,match,short]=solutions[k];
  const key=[...tf.split(' ').map(t=>[...t].map(v=>v==='Đ')), ...choice, ...match.split(' ').map(t=>[...t]), ...short.split(' ')];
  assert.equal(paper.duration,90);
  assert.equal(paper.subject,'Toán');
  assert.ok(paper.source && paper.edits.length);
  assert.doesNotMatch(JSON.stringify(paper),/hotline|https?:|@|data:image|\.pdf|\\Downloads|zalo|fanpage|qr code/i);
  assert.deepEqual(paper.questions.map(v=>v.type),[
    ...Array(9).fill('tf'), ...Array(6).fill('choice'), ...Array(5).fill('match'), ...Array(5).fill('short'),
  ]);
  let parts=0;
  for(const [i,item] of paper.questions.entries()){
    assert.ok(item.explanation.length>38, 'Câu '+(i+1));
    if(item.items) assert.equal(item.items.length,4);
    if(item.options) assert.equal(item.options.length,item.type==='match'?6:4);
    if(item.figure){
      const svg=ctx.window.EXAM_FIGURES[item.figure];
      assert.match(svg,/^<svg /);
      assert.doesNotMatch(svg,/<image|<script|href=|onload=|NaN|undefined/i);
      assert.ok(item.imageAlt.length>15);
    }
    parts+=E.grade(item,key[i]).possible;
    assert.equal(E.progress(item,key[i]),'done');
    assert.equal(E.grade(item,key[i]).correct,true,'Câu '+(i+1));
    assert.equal(E.grade(item,'').correct,false);
  }
  assert.equal(parts,67);
  assert.deepEqual(E.score(paper,key),{points:150,max:150,correct:25,wrong:0,empty:0});
  assert.equal(E.score(paper,[]).empty,25);
  key[0][0]=null;key[16][3]=null;
  assert.equal(E.score(paper,key).points,147);
  assert.deepEqual(E.missingParts(paper.questions[16],key[16]),[3]);
});

test('Public papers and diagrams do not overwrite earlier exams',()=>{
  const ids=[ctx.window.SAMPLE_EXAM.id,ctx.window.VSAT_07.id,...Object.values(papers).map(e=>e.id)];
  assert.equal(new Set(ids).size,7);
  const items=Object.values(papers).flatMap(e=>e.questions);
  assert.equal(items.filter(item=>item.figure).length,15);
  assert.equal(items.filter(item=>item.table).length,10);
  assert.ok(papers['01'].keyNote && papers['02'].keyNote);
  for(const code of ['17','18','19']) assert.equal(papers[code].keyNote,undefined);
});

test('Rational answers use exact arithmetic and work for PDF answer keys',()=>{
  const area=q('02',23);
  for(const v of ['19/30','38 / 60','−19/−30','19⁄30','+57/90']) assert.ok(E.grade(area,v).correct,v);
  for(const v of ['19/0','19/','/30','a/b','1/2/3'])assert.equal(E.progress(area,v),'partial',v);
  for(const v of ['0.6333333333333333','-19/30','19/300','1930','0',''])assert.equal(E.grade(area,v).correct,false,v);
  assert.equal(E.grade(q('19',25),'1/2').correct,true);
  const sheet=E.normalizeExam(pdf.build('Đề có phân số',90,'1. 19/30'));
  assert.equal(E.score(sheet,['38/60']).points,150);
  assert.throws(()=>pdf.build('Mẫu bằng 0',90,'1. 19/00'),/không hợp lệ/);
});

test('The derivative accepts expanded, factored and quotient-rule answers without running student code',()=>{
  const item=q('17',21);
  for(const correct of ['(x²−2x−1)/(x−1)²','(2x(x-1)-(x^2+1))/(x-1)^2',"y' = 1 - 2/(x-1)^2",'1-2/(x²-2*x+1)','(x^2-1-2x)/((1-x)(1-x))','1-2*(x-1)^(-2)']){
    assert.equal(E.progress(item,correct),'done',correct);
    assert.ok(E.grade(item,correct).correct,correct);
  }
  for(const wrong of ['x^2-2x-1','1-2/x^2','1+2/(x-1)^2','x','0']){
    assert.equal(E.progress(item,wrong),'done',wrong);
    assert.equal(E.grade(item,wrong).correct,false,wrong);
  }
  for(const invalid of ['1/(x-x)','x^','(x+','1/0','x=1','x^99','++','1..3','<script>','foo()','x'.repeat(500)]){
    assert.equal(E.progress(item,invalid),'partial',invalid);
    assert.equal(E.grade(item,invalid).correct,false,invalid);
  }
});

test('Correct inequality and open interval forms are equivalent, while closed and reversed bounds fail',()=>{
  const item=q('17',24);
  for(const v of ['x > e','e < x','x>e^1','x>e^(1)','(e;+∞)','(e,+oo)','S = (e; +infty)','x ∈ (e;∞)',']e;+∞[','x>exp(1)'])assert.ok(E.grade(item,v).correct,v);
  for(const v of ['x ≥ e','x<e','[e;+∞)','x>1','(-∞;e)','x>2.718']){
    assert.equal(E.progress(item,v),'done',v);
    assert.equal(E.grade(item,v).correct,false,v);
  }
  for(const v of ['x>','e','(e;','(e;+∞]','abc','x>e^(1','x>e^1)','x>e^12','x>e^10'])assert.equal(E.progress(item,v),'partial',v);
});
