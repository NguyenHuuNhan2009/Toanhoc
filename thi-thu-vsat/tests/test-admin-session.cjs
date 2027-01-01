const {test} = require('node:test');
const assert = require('node:assert/strict');
const watchAdminSession = require('../admin-session.js');
const minute = 60000;

function fixture() {
  function surface() {
    const listeners = new Map();
    return {
      hidden:false,
      addEventListener(name, listener, options) {
        if (!listeners.has(name)) listeners.set(name, new Set());
        listeners.get(name).add(listener);
        if (['pointerdown','keydown','touchstart'].includes(name))
          assert.equal(options.capture,true,'Expiry must run before application handlers.');
      },
      removeEventListener(name,listener) {listeners.get(name)?.delete(listener);},
      fire(name,isTrusted=false) {
        for (const listener of [...listeners.get(name)||[]]) listener({isTrusted});
      },
      count() {return [...listeners.values()].reduce((total,set)=>total+set.size,0);},
    };
  }
  const win=surface(), doc=surface(), timers=new Map(), reasons=[];
  let wall=1000, steady=1000, timerId=0;
  const environment={window:win,document:doc,Date:{now:()=>wall},performance:{now:()=>steady},
    setTimeout(fn,delay){timers.set(++timerId,{fn,at:steady+delay});return timerId;},
    clearTimeout(id){timers.delete(id);},
  };
  const stop=watchAdminSession(reason=>reasons.push(reason),environment);
  return {win,doc,timers,reasons,stop,
    advance(ms){wall+=ms;steady+=ms;},
    adjustWall(ms){wall+=ms;},
    runTimers(){
      for (const [id,timer] of [...timers]) if (timer.at<=steady) {timers.delete(id);timer.fn();}
    },
  };
}

test('An idle admin expires after thirty minutes and removes its timer and listeners',()=>{
  const f=fixture();
  f.advance(30*minute-1);f.runTimers();
  assert.deepEqual(f.reasons,[]);
  f.advance(1);f.runTimers();
  assert.deepEqual(f.reasons,['admin-idle']);
  assert.equal(f.timers.size,0);
  assert.equal(f.win.count()+f.doc.count(),0);
  f.win.fire('pointerdown',true);f.doc.fire('visibilitychange');
  assert.equal(f.reasons.length,1);
});

test('Synthetic inputs cannot extend a session and trusted late input cannot revive it',()=>{
  const f=fixture();
  f.advance(29*minute);f.win.fire('keydown',false);
  f.advance(minute);f.win.fire('pointerdown',true);
  assert.deepEqual(f.reasons,['admin-idle']);
  assert.equal(f.timers.size,0);
});

test('Trusted activity extends idle time but never the eight hour session maximum',()=>{
  const f=fixture();
  for (let n=0;n<23;n++) {
    f.advance(20*minute);f.win.fire(n%2?'keydown':'touchstart',true);f.runTimers();
    assert.deepEqual(f.reasons,[]);
  }
  f.advance(20*minute);f.win.fire('pointerdown',true);
  assert.deepEqual(f.reasons,['admin-absolute']);
  assert.equal(f.timers.size,0);
});

test('Hidden input and focus do not refresh idle time, and resume checks expired sessions',()=>{
  const f=fixture();
  f.advance(20*minute);f.doc.hidden=true;f.win.fire('pointerdown',true);
  f.doc.hidden=false;f.win.fire('focus');
  f.advance(10*minute);f.doc.fire('visibilitychange');
  assert.deepEqual(f.reasons,['admin-idle']);
  assert.equal(f.timers.size,0);
});

test('A clock rollback cannot extend the session and sleeping time counts on resume',()=>{
  const backward=fixture();
  backward.advance(29*minute);backward.adjustWall(-24*60*minute);
  backward.advance(minute);backward.win.fire('pageshow');
  assert.deepEqual(backward.reasons,['admin-idle']);
  const sleeping=fixture();
  sleeping.adjustWall(31*minute);sleeping.doc.fire('visibilitychange');
  assert.deepEqual(sleeping.reasons,['admin-idle']);
});

test('Manual logout disposes session tracking without a later expiration callback',()=>{
  const f=fixture();
  f.stop();f.stop();
  assert.equal(f.timers.size,0);
  assert.equal(f.win.count()+f.doc.count(),0);
  f.advance(9*60*minute);f.runTimers();f.win.fire('focus');
  assert.deepEqual(f.reasons,[]);
});
